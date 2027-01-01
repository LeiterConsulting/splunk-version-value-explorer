"""Pack validated exports, or materialize a digest-bound ZIP for downstream checks.

The format is chosen by the trusted checkout. Never fall back on decode errors.
Unpacking identifies bytes, and cannot authenticate a run or grant release credit.
"""
import argparse
import json
import os
from pathlib import Path
import stat
import struct
import subprocess
import sys
import tempfile
import zipfile

import compact_codec as codec
from compact_codec import MEMBER, LIMIT, file_digest, require, valid_digest
from attestation_zip import inspect


# ZIP local header, central directory, end of central directory, data descriptor.
STREAM_OVERHEAD = 30 + 46 + 22 + 16 + 2*len(MEMBER.encode())
ROOT = Path(__file__).resolve().parents[1]


def outer_profile(path):
    """One plain stored file. Hold all other profiles including ambiguous trailing data."""
    size = path.stat().st_size
    name = MEMBER.encode()
    with path.open('rb') as f:
        require(98+2*len(name)<size<=LIMIT,'ZIP bounds')
        f.seek(size-22)
        cd = size-22-46-len(name)
        require(f.read(22)==struct.pack('<4s4H2LH', b'PK\x05\x06',0,0,1,1,
                                         46+len(name),cd,0),'ZIP directory')
        f.seek(0)
        header = struct.unpack('<4s5H3L2H',f.read(30))
        require(header[0]==b'PK\x03\x04' and header[2] in (0,8,2048,2056)
                and header[3]==0 and header[-2:]==(len(name),0) and
                f.read(len(name))==name, 'ZIP header')
        f.seek(cd)
        row = struct.unpack('<4s6H3L5H2L',f.read(46))
        require(row[0]==b'PK\x01\x02' and row[2:7]==header[1:6] and row[8]==row[9]
                and row[10:14]==(len(name),0,0,0) and row[-1]==0
                and f.read(len(name))==name,'ZIP entry')
        if header[2] & 8:
            require(header[6:9]==(0,0,0) and 30+len(name)+row[9]+16==cd,'ZIP stream size')
            f.seek(cd-16)
            require(f.read(16)==struct.pack('<4s3L',b'PK\x07\x08',*row[7:10]),'ZIP descriptor')
        else:
            require(header[6:9]==row[7:10] and 30+len(name)+row[9]==cd,'ZIP payload size')


def compact_identity(stream):
    # Only called after checking the exact outer digest. Its physical member binds
    # the index, including the two inner digests. Neither digest authenticates itself.
    require(codec.exact(stream,len(codec.MAGIC))==codec.MAGIC,'transport magic')
    length = codec.U32.unpack(codec.exact(stream,4))[0]
    require(0 < length <= codec.MAX_INDEX,'index size')
    raw = codec.exact(stream,length)
    index = json.loads(raw,object_pairs_hook=codec.unique)
    require(type(index) is dict and codec.canonical(index)==raw,'transport index')
    receipt,logical = index.get('receipt'),index.get('logical')
    codec.validate(index,receipt,logical)
    return receipt,logical


def legacy(z, dest, manifest):
    # Older trees used one ZIP member per file. Enforce the old inspection bounds
    # and require the original receipt to remain at its original path.
    rows = manifest['files']
    names = [r['path'] for r in rows]
    codec.check_paths(names)
    require('evidence.json' in names and all(n.casefold()!=MEMBER for n in names),
            'legacy archive required')
    require(sum(r['size'] for r in rows)<=codec.MAX_TOTAL,'legacy total')
    dest.mkdir(mode=0o700)
    for r in rows:
        require(0<=r['size']<=codec.MAX_MEMBER,'legacy file size')
        path = dest/r['path']
        path.parent.mkdir(parents=True,mode=0o700,exist_ok=True)
        with z.open(r['path']) as f, path.open('xb') as w:
            data = codec.exact(f,r['size'])
            require(not f.read(1) and codec.sha(data)==r['sha256'],'legacy bytes')
            require(w.write(data)==len(data),'legacy write')
    return file_digest(dest/'evidence.json'),codec.sha(codec.canonical(manifest)),len(rows)


def unpack(archive, output, trusted_zip, policy, expected_physical=None):
    """Materialize validated logical files. Caller must still verify their semantics."""
    archive,output = Path(archive).absolute(),Path(output).absolute()
    require(policy in ('compact','legacy') and valid_digest(trusted_zip),'archive policy')
    require(expected_physical is None or valid_digest(expected_physical),'physical pin')
    require(not output.exists() and not output.is_symlink(),'fresh output required')
    info = archive.lstat()
    cap = LIMIT if policy=='compact' else codec.MAX_TOTAL
    require(stat.S_ISREG(info.st_mode) and 0<info.st_size<=cap,'archive size')
    require(file_digest(archive)==trusted_zip,'outer digest')
    if policy=='compact':
        outer_profile(archive)
    physical,raw = inspect(archive)
    require(physical['zipSha256']==trusted_zip and physical['zipBytes']==info.st_size,
            'archive changed')
    if expected_physical is not None:
        require(physical['payloadManifestSha256']==expected_physical,'physical manifest')
    entries = json.loads(raw)
    with tempfile.TemporaryDirectory(dir=output.parent,prefix='.vc-restore-') as work:
        staged = Path(work)/'files'
        with zipfile.ZipFile(archive) as z:
            if policy=='compact':
                require(len(z.infolist())==1 and entries['files'][0]['path']==MEMBER,
                        'compact member')
                with z.open(MEMBER) as f:
                    receipt,logical = compact_identity(f)
                with z.open(MEMBER) as f:
                    stats = codec.restore(f,staged,receipt,logical)
                count = stats['files']
            else:
                receipt,logical,count = legacy(z,staged,entries)
                require(logical==physical['payloadManifestSha256'],'legacy manifest')
        require(file_digest(archive)==trusted_zip,'archive changed during restore')
        require(not output.exists() and not output.is_symlink(),'output collision')
        staged.rename(output)
    return dict(format='compact-v1' if policy=='compact' else 'legacy',
                logicalManifestSha256=logical,receiptSha256=receipt,files=count)


def validate_source(folder,root,local):
    # Select the diagnostic path from the reviewed checkout, never the upload.
    # Ordinary main evidence must still have release checks. No fallback.
    code = """
    const a = require('node:assert/strict'), api = require('./scripts/export-evidence.cjs');
    const [dir,mode] = process.argv.slice(1);
    const local = mode==='local';
    const push = process.env.GITHUB_EVENT_NAME==='push';
    const milestone = require('./scripts/lib/milestone-b-review.cjs');
    const diagnostic = !local && (!push || api.reviewedInputs().editorial.decision===milestone.guidance);
    const result = local ? api.verifyLocal(dir) : diagnostic ? api.verifyFollowup(dir) : api.verify(dir);
    const r = result.receipt;
    a.equal(r.publicationAllowed,false);
    if(local){
      a.equal(result.localOnly,true);a.equal(result.publicationAllowed,false);
      a.equal(r.outcome,'local-passed');a.equal(r.runId,null);
    }else{
      a.equal(r.outcome,'passed');a.equal(r.runId,process.env.GITHUB_RUN_ID);
      a.equal(r.commit,process.env.GITHUB_SHA);
      if(diagnostic){
        a.equal(result.execution.phase,push?'main':'draft');
        a.equal(result.diagnosticOnly,true);a.equal(result.publicationAllowed,false);
        a.equal(result.checks,undefined);
      }else a.ok(push && result.checks);
    }
    require('./scripts/lib/milestone-b-cloud.cjs').frames(r,dir);
    require('./scripts/lib/milestone-b-pr.cjs').keyboard(r.cases);
    """
    subprocess.run(['node','-e',code,str(folder),'local' if local else 'hosted'],
                   cwd=root,check=True,timeout=180,stdin=subprocess.DEVNULL)


def pack(folder, output, *, local_root=None):
    """Write only one upload member. Never upload the parent evidence directory."""
    folder,output = Path(folder).absolute(),Path(output).absolute()
    local = local_root is not None
    root = Path(local_root).resolve(strict=True) if local else ROOT
    env = os.environ
    if local:
        require(not any(env.get(k) for k in ('CI','GITHUB_ACTIONS','GITHUB_RUN_ID',
                                              'GITHUB_EVENT_NAME')), 'local only')
    else:
        require(env.get('GITHUB_ACTIONS')=='true' and env.get('GITHUB_RUN_ATTEMPT')=='1'
                and env.get('GITHUB_REPOSITORY')=='LeiterConsulting/splunk-version-value-explorer'
                and env.get('GITHUB_EVENT_NAME') in ('pull_request','push')
                and (env['GITHUB_EVENT_NAME']!='push' or env.get('GITHUB_REF')=='refs/heads/main')
                and env.get('GITHUB_RUN_ID','').isdigit(),'validation context')
        require(folder==root/'export-artifacts' and Path.cwd()==root,'checkout path')
    require(not output.resolve().is_relative_to(folder.resolve()),'overlapping paths')
    require(not output.exists() and not output.is_symlink(),'new output required')
    sizes = codec.inventory(folder)
    require('evidence.json' in sizes,'missing receipt')
    receipt = file_digest(folder/'evidence.json')
    index = codec.build_index(folder,receipt)
    logical = index['logical']
    stats = codec.validate(index,receipt,logical)
    with tempfile.TemporaryDirectory(dir=output.parent,prefix='.vc-pack-') as work:
        staged = Path(work)/'upload'
        staged.mkdir(mode=0o700)
        payload = staged/MEMBER
        with payload.open('xb') as f:
            length = codec.write_payload(f,folder,index)
        require(payload.stat().st_size==length and length+STREAM_OVERHEAD<=LIMIT,
                'publisher-archive-budget')
        restored = Path(work)/'roundtrip'
        with payload.open('rb') as f:
            require(codec.restore(f,restored,receipt,logical)==stats,'round trip')
        # The proof must cover exactly the bytes inside the member.
        validate_source(restored,root,local)
        require(codec.inventory(folder)==sizes,'inventory changed')
        for path,size,digest,_ in index['files']:
            codec.read_file(folder,path,size,digest)
        member_hash = file_digest(payload)
        require(not output.exists() and not output.is_symlink(),'output collision')
        staged.rename(output)
    return dict(format='compact-v1',logicalManifestSha256=logical,receiptSha256=receipt,
                files=stats['files'],expandedBytes=stats['expandedBytes'],memberSha256=member_hash,
                memberBytes=length,maxProfileZipBytes=length+STREAM_OVERHEAD,localOnly=local,
                publicationAllowed=False)


def main():
    os.umask(0o077)
    p = argparse.ArgumentParser(allow_abbrev=False)
    actions = p.add_subparsers(dest='action',required=True)
    for name in ('pack','unpack'):
        q = actions.add_parser(name,allow_abbrev=False)
        q.add_argument('--output',type=Path,required=True)
        if name=='pack':
            q.add_argument('--exports',type=Path,required=True)
            q.add_argument('--local-root',type=Path,help='Local diagnostics only')
        else:
            q.add_argument('--archive',type=Path,required=True)
            q.add_argument('--trust-zip',required=True)
            q.add_argument('--policy',choices=['compact','legacy'],required=True)
    args = p.parse_args()
    if args.action=='pack':
        result = pack(args.exports,args.output,local_root=args.local_root)
    else:
        result = unpack(args.archive,args.output,args.trust_zip,args.policy)
    print(json.dumps(result,sort_keys=True))


if __name__=='__main__':
    try:
        main()
    except (OSError,ValueError,KeyError,TypeError,RecursionError,zipfile.BadZipFile,
            subprocess.SubprocessError) as error:
        print('Export held:',str(error) if isinstance(error,codec.Hold) else type(error).__name__,
              file=sys.stderr)
        sys.exit(2)
