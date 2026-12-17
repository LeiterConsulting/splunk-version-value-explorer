import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

// An early render prerequisite, not a replacement for full feed validation.
export function requireFeedCheckpoint(index,id,readBytes){
  assert(typeof id==='string' && /^vci-[a-f0-9]{64}$/.test(id),'Missing or invalid feed checkpoint identity');
  const entries=[...index.publications,...(index.retainedForks || []).flatMap(f=>f.publications)];
  const matches=entries.filter(p=>p.publicationId===id);
  assert(matches.length,'Feed outcome checkpoint is not retained');
  const digest=id.slice(4), path='snapshots/'+digest+'.json';
  assert(matches.every(p=>p.sha256===digest && p.path===path && p.byteLength===matches[0].byteLength),'Feed checkpoint descriptor differs');
  const bytes=readBytes(path);
  assert(Buffer.isBuffer(bytes) && bytes.length===matches[0].byteLength &&
    createHash('sha256').update(bytes).digest('hex')===digest,'Feed checkpoint bytes differ');
}
