"""VersionCompass lossless transport, v1. Never authorizes an export or a release.

A single sequential member contains a bounded canonical index then length-prefixed
zlib streams in first-use order. Every path has a size, SHA-256 and ordered recipe.
Back-references address hashed ranges of files already restored in a private staging
directory. We never execute or unpack arbitrary member names from a ZIP.
"""
import collections
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import struct
import time
import zlib

MEMBER = 'versioncompass-exports.vce'
MAGIC = b'VCEX\x00\x01\r\n'
LIMIT = 512 * 2**20
WARNING = 480 * 2**20
MAX_FILES = 10_000
MAX_TOTAL = 1024**3
MAX_MEMBER = 32 * 2**20
MAX_INDEX = 8 * 2**20
MAX_PARTS = 65_536
DIGEST = re.compile('[a-f0-9]{64}')
SAFE = re.compile('[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,199}')
RESERVED = re.compile(r'(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?', re.I)
U32 = struct.Struct('>I')


class Hold(ValueError):
    """Reject the entire input, including any partially restored files."""


def require(condition, why):
    if not condition:
        raise Hold(why)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def file_digest(path):
    with Path(path).open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def canonical(value):
    return json.dumps(value, separators=(',', ':'), ensure_ascii=False,
                      allow_nan=False).encode('utf-8')


def unique(pairs):
    d = dict(pairs)
    require(len(d) == len(pairs), 'duplicate JSON key')
    return d


def valid_digest(value):
    return type(value) is str and DIGEST.fullmatch(value) is not None


def check_paths(names):
    require(0 < len(names) <= MAX_FILES, 'file count')
    seen = set()
    folders = {}
    for name in names:
        require(type(name) is str and 0 < len(name) <= 512, 'path length')
        parts = name.split('/')
        require(len(parts) <= 12 and all(SAFE.fullmatch(p) and
                not p.endswith('.') and not RESERVED.fullmatch(p) for p in parts),
                'unsafe path')
        require(name.lower() not in seen, 'duplicate logical path')
        for i in range(1,len(parts)):
            parent = '/'.join(parts[:i])
            require(folders.setdefault(parent.lower(),parent)==parent, 'directory alias')
        seen.add(name.lower())
    for name in seen:
        parts = name.split('/')
        require(not any('/'.join(parts[:i]) in seen for i in range(1, len(parts))),
                'ancestor conflict')


def inventory(directory):
    """Reject links, special files, extras and ambiguous paths before hashing."""
    require(directory.is_dir() and not directory.is_symlink(), 'input directory')
    files = {}
    count = total = 0
    for path in directory.rglob('*'):
        count += 1
        require(count <= MAX_FILES * 3, 'entry count')
        info = path.lstat()
        if stat.S_ISDIR(info.st_mode):
            continue
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1, 'not a private regular file')
        require(0 <= info.st_size <= MAX_MEMBER, 'file size')
        total += info.st_size
        require(total <= MAX_TOTAL, 'expanded size')
        files[path.relative_to(directory).as_posix()] = info.st_size
    check_paths(files)
    return files


def read_file(directory, name, size, key):
    with open(directory/name,'rb', opener=lambda p, f: os.open(p, f | os.O_NOFOLLOW)) as f:
        info = os.fstat(f.fileno())
        require(stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_size == size,
                'file changed')
        data = f.read(size+1)
    require(len(data) == size and sha(data) == key, 'file digest')
    return data


def receipt_inventory(directory, receipt_sha):
    require(valid_digest(receipt_sha), 'trusted receipt required')
    sizes = inventory(directory)
    name = 'evidence.json'
    require(name in sizes, 'missing evidence')
    data = read_file(directory, name, sizes[name], receipt_sha)
    receipt = json.loads(data, object_pairs_hook=unique)
    require(type(receipt) is dict and receipt.get('publicationAllowed') is False
            and receipt.get('outcome') in ('passed','local-passed')
            and not receipt.get('error'), 'unusable evidence')
    obj = receipt.get('artifacts')
    require(type(obj) is list and 0 < len(obj) < MAX_FILES, 'artifact inventory')
    names = [x['file'] for x in obj]
    check_paths(names+[name])
    hashes = {x['file']: x['sha256'] for x in obj}
    hashes[name] = receipt_sha
    require(sizes.keys() == hashes.keys() and all(map(valid_digest, hashes.values())),
            'receipt inventory mismatch')
    rows = [[p, sizes[p], hashes[p]] for p in sorted(hashes)]
    return receipt, rows


def manifest(rows):
    return sha(canonical(dict(schemaVersion=1, files=[
        dict(path=p, size=n, sha256=k) for p, n, k, *_ in rows])))


def candidates(path, data):
    # These are byte offsets only. False boundaries can cost space, never change bytes.
    if path.endswith('.png'):
        for i in range(0, len(data)-4095, 16384):
            yield i, min(i+16384, len(data))
    elif path.endswith('.pdf'):
        start = 0
        while True:
            a = data.find(b'stream\n', start)
            if a < 0:
                break
            a += 7
            b = data.find(b'\nendstream', a)
            if b < 0:
                break
            if b-a >= 2048:
                yield a, b
            start = b+10


def parts(path, data, counts):
    pos = 0
    for start, end in candidates(path, data):
        chunk = data[start:end]
        if counts[sha(chunk)] > 1:
            if start > pos:
                yield data[pos:start]
            yield chunk
            pos = end
    if pos < len(data) or not pos:
        yield data[pos:]


def build_index(directory, receipt_sha):
    _, rows = receipt_inventory(directory, receipt_sha)
    counts = collections.Counter()
    seen = set()
    for path, n, key in rows:
        data = read_file(directory, path, n, key)
        if key not in seen:
            counts.update(sha(data[a:b]) for a,b in candidates(path, data))
            seen.add(key)
    recipes = {}
    index = []
    total = 0
    for path, n, key in rows:
        if key not in recipes:
            data = read_file(directory, path, n, key)
            recipes[key] = [[sha(chunk), len(chunk)] for chunk in parts(path, data, counts)]
        total += len(recipes[key])
        require(total <= MAX_PARTS, 'recipe complexity')
        index.append([path, n, key, recipes[key]])
    return dict(version=1, receipt=receipt_sha, logical=manifest(rows), files=index)


def validate(index, receipt_sha, expected_manifest):
    require(type(index) is dict and set(index)=={'version','receipt','logical','files'}
            and type(index['version']) is int and index['version']==1, 'unsupported transport')
    require(valid_digest(receipt_sha) and valid_digest(expected_manifest)
            and index['receipt']==receipt_sha and index['logical']==expected_manifest, 'identity')
    rows = index['files']
    require(type(rows) is list and 0 < len(rows) <= MAX_FILES, 'inventory')
    names = []
    objects = {}
    total = references = 0
    for row in rows:
        require(type(row) is list and len(row)==4, 'file record')
        path,n,key,recipe = row
        names.append(path)
        require(type(n) is int and 0 <= n <= MAX_MEMBER and valid_digest(key), 'file record')
        total += n
        require(total <= MAX_TOTAL, 'expanded size')
        require(type(recipe) is list and 0 < len(recipe) <= 4096, 'recipe length')
        references += len(recipe)
        require(references <= MAX_PARTS, 'recipe complexity')
        count = 0
        for piece in recipe:
            require(type(piece) is list and len(piece)==2, 'piece record')
            oid, size = piece
            require(valid_digest(oid) and type(size) is int and 0 <= size <= n
                    and (size or (not n and len(recipe)==1)), 'object bounds')
            require(objects.setdefault(oid,size)==size, 'inconsistent object size')
            count += size
        require(n==count, 'recipe size')
    check_paths(names)
    require(names==sorted(names) and any(r[0]=='evidence.json' and r[2]==receipt_sha
                                         for r in rows), 'ordered receipt')
    require(manifest(rows)==expected_manifest, 'logical manifest')
    return dict(files=len(rows), expandedBytes=total, uniqueObjects=len(objects),
                uniqueFiles=len({r[2] for r in rows}), references=references)


def write_payload(out, directory, index):
    meta = canonical(index)
    require(len(meta) <= MAX_INDEX, 'index size')
    out.write(MAGIC+U32.pack(len(meta))+meta)
    used = set()
    length = len(MAGIC)+4+len(meta)
    for path,n,key,recipe in index['files']:
        data = read_file(directory, path, n, key)
        offset = 0
        for oid,size in recipe:
            if oid not in used:
                used.add(oid)
                raw = data[offset:offset+size]
                require(sha(raw)==oid, 'recipe drift')
                packed = zlib.compress(raw,9)
                length += 4+len(packed)
                require(length <= LIMIT, 'payload exceeds budget')
                out.write(U32.pack(len(packed)))
                out.write(packed)
            offset += size
    return length


def exact(stream, size):
    value = stream.read(size)
    require(len(value)==size, 'short transport')
    return value


def inflate(stream, size):
    length = U32.unpack(exact(stream,4))[0]
    require(0 < length <= size + 65536, 'compressed bounds')
    obj = zlib.decompressobj()
    try:
        data = obj.decompress(exact(stream,length),size+1)
    except zlib.error as error:
        raise Hold('invalid compressed object') from error
    require(obj.eof and not obj.unused_data and not obj.unconsumed_tail
            and len(data)==size, 'invalid compressed object')
    return data


def restore(stream, directory, receipt_sha, expected_manifest):
    deadline = time.monotonic()+300
    require(exact(stream,len(MAGIC))==MAGIC, 'transport magic')
    length = U32.unpack(exact(stream,4))[0]
    require(0 < length <= MAX_INDEX, 'index size')
    raw = exact(stream,length)
    index = json.loads(raw,object_pairs_hook=unique)
    require(canonical(index)==raw, 'noncanonical index')
    stats = validate(index, receipt_sha, expected_manifest)
    # A new private directory only. Completion is reported separately after all checks.
    directory.mkdir(mode=0o700)
    locations = {}
    for path,n,key,recipe in index['files']:
        dst = directory/path
        dst.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
        require(dst.resolve().is_relative_to(directory.resolve()), 'staging boundary')
        with dst.open('xb',buffering=0) as w:
            h = hashlib.sha256()
            for oid,size in recipe:
                require(time.monotonic() < deadline, 'restore timeout')
                if oid in locations:
                    other,pos = locations[oid]
                    with open(other,'rb',opener=lambda p,f:os.open(p,f|os.O_NOFOLLOW)) as f:
                        f.seek(pos)
                        data = exact(f,size)
                else:
                    data = inflate(stream,size)
                    locations[oid] = (dst,w.tell())
                require(sha(data)==oid, 'object digest')
                require(w.write(data)==size, 'short write')
                h.update(data)
            require(w.tell()==n and h.hexdigest()==key, 'restored bytes')
    require(not stream.read(1), 'trailing transport data')
    _, rows = receipt_inventory(directory,receipt_sha)
    require(manifest(rows)==expected_manifest, 'receipt differs from index')
    for path,size,key in rows:
        read_file(directory,path,size,key)
    return stats
