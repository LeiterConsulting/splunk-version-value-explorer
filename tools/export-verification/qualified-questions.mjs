import assert from 'node:assert/strict';

export function citedQuestions(proofs) {
  return proofs.flatMap(p=>p.previousSourceUrl && p.previousSourceUrl!==p.sourceUrl
    ? [p,{...p,sourceUrl:p.previousSourceUrl}]:[p]);
}

export function rejectWithdrawn(text,proofs) {
  const compact=s=>s.normalize('NFKC').toLowerCase().replace(/\s/g,'');
  const value=compact(text);
  for(const proof of proofs)for(const old of proof.forbid||[])
    assert(!value.includes(compact(old)),'Withdrawn guidance on '+proof.routeId);
}
