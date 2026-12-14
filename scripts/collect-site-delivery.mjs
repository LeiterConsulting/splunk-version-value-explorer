// Read-only producer for --sites-evidence. Run from the steward-selected checkout.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {diagnoseContent} = require('./diagnose-content.cjs');
const {collectorRelease,redirectStatusAt,fullHosts,collectRedirect,matchesRedirect} = require('./lib/public-host-evidence.cjs');
const [file,...extra] = process.argv.slice(2);
assert(file && !extra.length,'Usage: node scripts/collect-site-delivery.mjs STEWARD-AND-DEPLOYMENT.json');
const {steward,deployment} = JSON.parse(fs.readFileSync(file));
const sha = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.equal(execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim(),'','Use a clean selected checkout');
const expected = require('../content/publication.json');
const release = collectorRelease({steward,deployment},sha,require('../.openai/hosting.json').project_id,expected);
const status = redirectStatusAt(release.time);
assert.equal(status,redirectStatusAt(Date.now()),'Reconcile the steward outcome across the host policy change');
const result = {steward,deployment,publicChecks:[]};
for (const baseUrl of fullHosts(status)) {
  const report = await diagnoseContent({baseUrl,expected,expectedStorage:'bundled'});
  result.publicChecks.push(report);
  if (report.status !== 'delivery-checks-passed') process.exitCode=1;
}
if (status !== null) {
  result.redirectEvidence = await collectRedirect('delivery',release.binding);
  if (!matchesRedirect(result.redirectEvidence,'delivery',release.binding,status,release.time,Date.now())) process.exitCode=1;
}
if (status !== redirectStatusAt(Date.now())) process.exitCode=1;
console.log(JSON.stringify(result,null,2));
