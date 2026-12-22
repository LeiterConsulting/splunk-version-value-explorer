// The full text and body digests remain available. Exclude only the bounded
// list of rotating recommendations on the 10.6 announcement. Track metadata
// omitted by the normal visible-text extraction on three package pages.
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
function hash(t){return createHash('sha256').update(t).digest('hex')}
export function focus(i,text,bytes,symbols){
  let material=text;
  if(i===91){
    // Text alone loses the meaning of this specific icon table. Unknown shapes stay held.
    assert(symbols?.length===44 && symbols.every(cells=>cells.length===7));
    assert(symbols.some(row=>row[1][0]==='Admin Config Service' && row[4][1].includes('icon-check')));
    material+=JSON.stringify(symbols);
  }
  if(i===93){
    const before='\nSort Category Shuffle Order\ntrue\nRelated Articles\n';
    const after='\n/en_us/blog/fragments/about-splunk\n';
    const [prefix,tail,...more]=text.split(before);
    assert(tail && !more.length && prefix.includes('Keep Apps and Integrations Ready for Updated Versioning'));
    const [cards,suffix,...extra]=tail.split(after);
    assert(cards && suffix && !extra.length && cards.length<6000);
    assert.equal(cards.split('\n').filter(x=>/^\d+ Minute Read$/.test(x)).length,3);
    material=prefix+before+after+suffix;
  }
  if(i===87||i===88){
    const found=[...bytes.toString('utf8').matchAll(/Platform Version: <!-- -->([0-9., ]+)<\/p>/g)];
    assert.equal(found.length,1);
    material+=JSON.stringify(found[0][1]);
  }
  if(i===94){
    const packages=[...new Set([...bytes.toString('utf8').matchAll(/splunk-(\d+(?:\.\d+){2,3}-[a-f0-9]{12})/g)].map(m=>m[1]))].sort();
    assert(packages.length);
    material+=JSON.stringify(packages);
  }
  return hash(material);
}
