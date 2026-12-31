"""Offline codec and envelope tests. The small byte streams are not release evidence."""
from copy import deepcopy
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile
import zlib

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import compact_codec as c
import compact_exports as exports


def framed(data):
    return c.U32.pack(len(data)) + data


class TransportTests(unittest.TestCase):
    def setUp(self):
        sandbox = tempfile.TemporaryDirectory()
        self.addCleanup(sandbox.cleanup)
        self.work = Path(sandbox.name)
        self.src = self.work / 'exports'
        self.src.mkdir()
        self.serial = 0
        self.block = bytes(range(256)) * 64
        stream = b'stream\n' + self.block + b'\nendstream\n'
        pdf = b'%PDF\n' + stream * 2 + b'EOF'
        self.files = {'a/one.pdf':pdf, 'b/two.pdf':pdf, 'b/three.pdf':b'%PDF3\n' + stream,
                      'c/left.png':self.block * 2 + b'tail', 'c/right.png':self.block + b'other',
                      'e/empty.txt':b'', 'e/empty-again.txt':b''}
        artifacts = [dict(file=k,sha256=c.sha(v)) for k,v in self.files.items()]
        receipt = dict(outcome='local-passed', publicationAllowed=False, artifacts=artifacts)
        self.files['evidence.json'] = c.canonical(receipt)
        self.pin = c.sha(self.files['evidence.json'])
        for name,data in self.files.items():
            path = self.src / name
            path.parent.mkdir(exist_ok=True)
            path.write_bytes(data)
        self.index = c.build_index(self.src,self.pin)
        self.logical = self.index['logical']
        dest = io.BytesIO()
        n = c.write_payload(dest,self.src,self.index)
        self.payload = dest.getvalue()
        self.assertEqual(n,len(self.payload))
        self.body = self.payload[len(c.MAGIC)+4+len(c.canonical(self.index)):]

    def restore(self, data, *, pin=None, logical=None):
        self.serial += 1
        folder = self.work / ('restored-' + str(self.serial))
        stats = c.restore(io.BytesIO(data),folder,pin if pin is not None else self.pin,
                          logical if logical is not None else self.logical)
        return stats,folder

    def test_range_sharing_and_lossless_roundtrip(self):
        stats,folder = self.restore(self.payload)
        actual = {p.relative_to(folder).as_posix():p.read_bytes()
                  for p in folder.rglob('*') if p.is_file()}
        self.assertEqual(actual,self.files)
        self.assertEqual(stats['files'],len(self.files))
        self.assertEqual(stats['uniqueFiles'],len(set(self.files.values())))
        self.assertEqual(stats['expandedBytes'],sum(map(len,self.files.values())))
        pieces = [part[0] for row in self.index['files'] for part in row[3]]
        self.assertEqual(pieces.count(c.sha(self.block)),8)
        self.assertEqual(stats['uniqueObjects'],len(set(pieces)))
        # Count physical objects independently, including the zero-byte case.
        objects = []
        stream = io.BytesIO(self.body)
        while stream.tell() < len(self.body):
            size, = c.U32.unpack(stream.read(4))
            objects.append(c.sha(zlib.decompress(stream.read(size))))
        self.assertEqual(objects,list(dict.fromkeys(pieces)))
        self.assertEqual(c.build_index(folder,self.pin),self.index)

    def test_rejects_reuse_of_existing_staging(self):
        with self.assertRaises((FileExistsError,c.Hold)):
            c.restore(io.BytesIO(self.payload),self.src,self.pin,self.logical)
        self.assertEqual(c.file_digest(self.src/'evidence.json'),self.pin)

    def test_bad_anchors(self):
        for bad in ('',None,'0'*64,True):
            for kind in ('receipt','logical'):
                with self.subTest(kind=kind,bad=bad), self.assertRaises(c.Hold):
                    c.restore(io.BytesIO(self.payload),self.work/'never',
                              bad if kind=='receipt' else self.pin,
                              bad if kind=='logical' else self.logical)
        self.assertFalse((self.work/'never').exists())

    def test_path_validation(self):
        for names in (['../escape'], ['/absolute'], ['d\\evil'], ['dir/./file'],
                      ['x//y'], ['x/..'], ['aux.pdf'], ['com1'], ['file.'], ['.hidden'],
                      ['X','x'], ['A/B','a/b'], ['abc','ABC/item'], ['a/b','a'],
                      ['a\x00.txt'], ['a:b'], ['a'*201], ['s/'*12+'end']):
            with self.subTest(names=names), self.assertRaises(c.Hold):
                c.check_paths(names)

    def test_nonregular_inputs(self):
        for kind in ('symlink','hardlink','fifo'):
            directory = self.work/kind
            directory.mkdir()
            target = directory/'member'
            if kind=='symlink':
                target.symlink_to(self.src/'evidence.json')
            elif kind=='hardlink':
                original = self.work/'original'
                original.write_bytes(b'fixture')
                os.link(original,target)
            else:
                os.mkfifo(target)
            with self.subTest(kind=kind), self.assertRaises(c.Hold):
                c.inventory(directory)

    def test_extra_missing_and_mutated_files(self):
        path = self.src/'a/one.pdf'
        path.rename(self.work/'removed')
        with self.assertRaises(c.Hold):
            c.build_index(self.src,self.pin)
        path.write_bytes(b'x'*len(self.files['a/one.pdf']))
        with self.assertRaises(c.Hold):
            c.build_index(self.src,self.pin)
        with self.assertRaises(c.Hold):
            c.write_payload(io.BytesIO(),self.src,self.index)
        path.write_bytes(self.files['a/one.pdf'])
        (self.src/'extra').write_bytes(b'')
        with self.assertRaises(c.Hold):
            c.build_index(self.src,self.pin)

    def test_invalid_receipt_with_matching_digest(self):
        original = json.loads(self.files['evidence.json'])
        for change in (dict(publicationAllowed=True),dict(outcome='failed'),dict(error='bad'),
                       dict(artifacts=original['artifacts']*2),dict(artifacts=[])):
            data = c.canonical({**original,**change})
            (self.src/'evidence.json').write_bytes(data)
            with self.subTest(fields=list(change)), self.assertRaises(c.Hold):
                c.build_index(self.src,c.sha(data))

    def test_corrupt_or_ambiguous_transport(self):
        meta = c.canonical(self.index)
        invalid = {'bad magic':b'!' + self.payload[1:], 'truncated':self.payload[:-1],
                   'trailing':self.payload+b'\0', 'overlarge':c.MAGIC+c.U32.pack(c.MAX_INDEX+1),
                   'noncanonical':c.MAGIC+framed(b' '+meta)+self.body,
                   'duplicate key':c.MAGIC+framed(b'{"version":1,'+meta[1:])+self.body}
        for reason,payload in invalid.items():
            with self.subTest(reason=reason), self.assertRaises(c.Hold):
                self.restore(payload)

    def test_recipe_validation(self):
        mutations = {
            'noninteger version':lambda d:d.update(version=True),
            'unknown key':lambda d:d.update(extra=1),
            'size limit':lambda d:d['files'][0].__setitem__(1,c.MAX_MEMBER+1),
            'piece type':lambda d:d['files'][0][3][0].__setitem__(1,True),
            'missing piece':lambda d:d['files'][0][3].pop(),
            'wrong object':lambda d:d['files'][0][3][0].__setitem__(0,'f'*64),
            'bad file digest':lambda d:d['files'][0].__setitem__(2,'0'*64),
            'reordered':lambda d:d['files'].reverse(),
            'duplicate':lambda d:d['files'].append(d['files'][0]),
            'path traversal':lambda d:d['files'][0].__setitem__(0,'../outside'),
            'excessive recipe':lambda d:d['files'][0].__setitem__(3,[['0'*64,1]]*4097),
        }
        for reason,mutate in mutations.items():
            value = deepcopy(self.index)
            mutate(value)
            with self.subTest(reason=reason), self.assertRaises(c.Hold):
                self.restore(c.MAGIC+framed(c.canonical(value))+self.body)
        self.assertFalse((self.work/'outside').exists())

    def test_receipt_reconciled_even_if_index_and_manifest_agree(self):
        # Drop a whole duplicate without changing the physical object stream.
        value = deepcopy(self.index)
        value['files'] = [r for r in value['files'] if r[0]!='b/two.pdf']
        value['logical'] = c.manifest(value['files'])
        with self.assertRaisesRegex(c.Hold,'receipt inventory'):
            self.restore(c.MAGIC+framed(c.canonical(value))+self.body,logical=value['logical'])

    def test_valid_zlib_with_wrong_bytes(self):
        first = c.U32.unpack(self.body[:4])[0]
        n = self.index['files'][0][3][0][1]
        body = framed(zlib.compress(b'!'*n)) + self.body[first+4:]
        with self.assertRaisesRegex(c.Hold,'object digest'):
            self.restore(c.MAGIC+framed(c.canonical(self.index))+body)

    def test_compression_and_resource_limits(self):
        ok = zlib.compress(b'x')
        for data in (ok[:-1],ok+b'\x00',ok+ok,zlib.compress(self.block),b'bad'):
            with self.subTest(length=len(data)), self.assertRaises((c.Hold,zlib.error)):
                c.inflate(io.BytesIO(framed(data)),1)
        with self.assertRaises(c.Hold):
            c.inflate(io.BytesIO(c.U32.pack(65538)),1)
        for key in ('MAX_TOTAL','MAX_FILES','MAX_PARTS'):
            with self.subTest(limit=key), patch.object(c,key,1), self.assertRaises(c.Hold):
                c.validate(self.index,self.pin,self.logical)
        with patch.object(c,'LIMIT',1), self.assertRaises(c.Hold):
            c.write_payload(io.BytesIO(),self.src,self.index)


class Streaming(io.BytesIO):
    def seek(self,*args):
        raise io.UnsupportedOperation('stream')


class EnvelopeTests(unittest.TestCase):
    def setUp(self):
        sandbox = tempfile.TemporaryDirectory()
        self.addCleanup(sandbox.cleanup)
        self.path = Path(sandbox.name)/'archive.zip'

    def make(self, stream=False, method=zipfile.ZIP_STORED, extra=False):
        buf = Streaming() if stream else io.BytesIO()
        with zipfile.ZipFile(buf,'w',compression=method,allowZip64=False) as z:
            z.writestr(c.MEMBER,b'placeholder'*50)
            if extra:
                z.writestr('extra',b'additional file')
        return buf.getvalue()

    def test_single_stored_member_both_profiles(self):
        for stream in (False,True):
            self.path.write_bytes(self.make(stream))
            exports.outer_profile(self.path)

    def test_rejects_conflicting_metadata_and_unsupported_profiles(self):
        data = self.make()
        stream = self.make(True)
        def flip(source,i):
            return source[:i]+bytes([source[i]^1])+source[i+1:]
        cases = dict(truncated=data[:-1], trailing=data+b'X', extra=self.make(extra=True),
                     compressed=self.make(method=zipfile.ZIP_DEFLATED), encrypted=flip(data,6),
                     crc=flip(data,14), size=flip(data,18), name=flip(data,30),
                     both_names=data.replace(c.MEMBER.encode(),b'x'*len(c.MEMBER)),
                     descriptor=flip(stream,stream.index(b'PK\x07\x08')+8),
                     offset=flip(data,data.index(b'PK\x01\x02')+42))
        for reason,raw in cases.items():
            self.path.write_bytes(raw)
            with self.subTest(reason=reason), self.assertRaises(c.Hold):
                exports.outer_profile(self.path)



class IntegratedTests(unittest.TestCase):
    setUp = TransportTests.setUp
    # Explicitly isolate just the upstream Node gate for the producer tests.
    def _prepare(self, output):
        with patch.dict(os.environ,{},clear=True),patch.object(exports,'validate_source') as gate:
            record = exports.pack(self.src,output,local_root=self.work)
            gate.assert_called_once()
            folder,root,local=gate.call_args.args
            self.assertEqual((folder.name,root,local),('roundtrip',self.work.resolve(),True))
            self.assertNotEqual(folder,self.src)
            return record

    def test_streaming_handoff(self):
        upload = self.work/'upload'
        result = self._prepare(upload)
        self.assertFalse(result['publicationAllowed'])
        self.assertEqual([f.name for f in upload.iterdir()],[c.MEMBER])
        buf = Streaming()
        with zipfile.ZipFile(buf,'w',compression=zipfile.ZIP_STORED) as z:
            z.write(upload/c.MEMBER,c.MEMBER)
        p = self.work/'received.zip'
        p.write_bytes(buf.getvalue())
        self.assertEqual(p.stat().st_size,result['maxProfileZipBytes'])
        binding,_ = exports.inspect(p)
        out = self.work/'received'
        for key,manifest,policy in [('0'*64,None,'compact'),(c.file_digest(p),'1'*64,'compact'),
                                    (c.file_digest(p),None,'legacy')]:
            with self.assertRaises(ValueError):
                exports.unpack(p,out,key,policy,manifest)
            self.assertFalse(out.exists())
        receipt = exports.unpack(p,out,binding['zipSha256'],'compact',binding['payloadManifestSha256'])
        self.assertEqual(receipt['logicalManifestSha256'],self.logical)
        self.assertEqual(receipt['receiptSha256'],self.pin)
        self.assertEqual({k:(out/k).read_bytes() for k in self.files},self.files)
        with self.assertRaises(ValueError):
            exports.unpack(p,out,binding['zipSha256'],'compact')

    def test_failed_matrix_never_prepares_file(self):
        out = self.work/'failed'
        with patch.dict(os.environ,{},clear=True),patch.object(exports,'validate_source',side_effect=ValueError('held')):
            with self.assertRaisesRegex(ValueError,'held'):
                exports.pack(self.src,out,local_root=self.work)
        self.assertFalse(out.exists())

    def test_missing_context_and_crossed_lanes(self):
        out = self.work/'overlap'
        with patch.dict(os.environ,{},clear=True),self.assertRaisesRegex(c.Hold,'validation context'):
            exports.pack(self.src,out)
        with patch.dict(os.environ,{'GITHUB_ACTIONS':'true'}),self.assertRaisesRegex(c.Hold,'local only'):
            exports.pack(self.src,out,local_root=self.work)
        with patch.dict(os.environ,{},clear=True),self.assertRaisesRegex(c.Hold,'overlapping paths'):
            exports.pack(self.src,self.src/'inner',local_root=self.work)
        self.assertFalse(out.exists())

    def test_stream_budget_includes_header(self):
        out = self.work/'budget'
        with patch.object(exports,'LIMIT',len(self.payload)+exports.STREAM_OVERHEAD-1):
            with self.assertRaisesRegex(c.Hold,'publisher-archive-budget'):
                self._prepare(out)
        self.assertFalse(out.exists())

    def test_changed_after_matrix_verification(self):
        out = self.work/'unstable'
        def modify(*_):
            (self.src/'unrecorded.log').write_bytes(b'extra')
        with patch.dict(os.environ,{},clear=True),patch.object(exports,'validate_source',side_effect=modify):
            with self.assertRaisesRegex(c.Hold,'inventory changed'):
                exports.pack(self.src,out,local_root=self.work)
        self.assertFalse(out.exists())


if __name__=='__main__':
    unittest.main()
