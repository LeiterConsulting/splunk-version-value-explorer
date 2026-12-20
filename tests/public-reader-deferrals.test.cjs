const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');
const { reviewDigest } = require('../scripts/lib/automation-coverage.cjs');
const { inventory } = require('../scripts/lib/reader-review.cjs');
const { publicReaderDeferrals } = require('../scripts/lib/public-reader-deferrals.cjs');
const { isAffirmativeReaderPass } = require('../scripts/lib/public-host-evidence.cjs');

const root = path.join(__dirname,'..');
const checkedAt = '2026-12-20T15:00:00Z';
// Freeze the real retained receipts and Advisor inputs. Future legitimate
// source refreshes must leave this historical regression and its dates intact.
const historicalCommit = '62a353a5c0f61e5cb5e72138f09f91685a526c5e';
const git = (...args) => execFileSync('git',args,{cwd:root});
const bytes = new Map();
const readBytes = file => {
  if (!bytes.has(file)) bytes.set(file,git('show',historicalCommit + ':' + file));
  return bytes.get(file);
};
const auditFiles = git('ls-tree','--name-only','-z',historicalCommit + ':docs/audits').toString().split('\0').filter(Boolean);
const list = dir => {
  assert.equal(dir,'docs/audits');
  return auditFiles;
};
const original = inventory(root,{readBytes,list});
const agent = 'advisor-agent-gap', soc = 'advisor-conflict', itsi = 'advisor-prerequisites';
const plans = publicReaderDeferrals(original,checkedAt,{readBytes,list});
const agentReceipt = 'docs/audits/2026-12-13-version-release-watch-review-90319230103-coverage.json';

function changeBytes(file, mutate) {
  return name => {
    if (name !== file) return readBytes(name);
    const value = JSON.parse(readBytes(name));
    mutate(value);
    return Buffer.from(JSON.stringify(value));
  };
}

test('public overdue plans reuse bound historical receipts and leave daily inventory unchanged', () => {
  assert.deepEqual([...plans.keys()],[agent,soc]);
  assert.equal(plans.get(agent).deferral.receipt,agentReceipt);
  assert.equal(plans.get(agent).deferral.followUpReviewBy,'2026-12-13');
  assert.equal(plans.get(soc).deferral.followUpReviewBy,'2026-12-10');
  assert.deepEqual([...plans.values()].map(({deferral}) => deferral.reviewDue),['2026-12-04','2026-12-04']);
  for (const {deferral:{capabilityId}} of plans.values()) {
    const section = original.sections.find(row => row.id === capabilityId);
    assert.equal(section.disposition,'missing');
    assert.equal(section.reviewedOnDate,false);
  }
  assert.equal(plans.has(itsi),false);
});

test('broken provenance, recent approvals and substantive drift hold the exact scope', () => {
  const get = (readBytes, selected = original, fileList = list, at = checkedAt) =>
    publicReaderDeferrals(selected,at,{readBytes,list:fileList});
  for (const mutate of [
    run => { run.auditBindings = []; },
    run => { run.auditBindings[0].reviewDigest = '0'.repeat(64); },
    run => { run.execution.schedulerRunId = 'different-attempt'; },
    run => { run.coverage.find(row => row.capabilityId === 'advisor.agent-mode').followUp.owner = 'es-editions-watch'; },
    run => { run.coverage.find(row => row.capabilityId === 'advisor.agent-mode').followUp.reviewBy = '2026-12-26'; },
    run => { run.coverage.find(row => row.capabilityId === 'advisor.agent-mode').additionalReaderReviews = [{}]; },
  ]) {
    const changed = changeBytes(agentReceipt, run => { mutate(run); run.reviewDigest = reviewDigest(run); });
    assert.deepEqual([...get(changed).keys()],[soc]);
  }
  const wrongRoute = changeBytes('tools/export-verification/routes.json', routes => {
    routes.find(route => route.id === agent).query = 'view=advisor&goal=soc-workflow';
  });
  assert.equal(get(wrongRoute).has(agent),false);
  const currentProof = {...original,proofs:original.proofs.map(proof =>
    proof.routeId === agent ? {...proof,checkedAt:'2026-12-19T15:00:00Z'} : proof)};
  assert.equal(get(readBytes,currentProof).has(agent),false);
  const stillCurrentProof = {...original,proofs:original.proofs.map(proof =>
    proof.routeId === agent ? {...proof,checkedAt:'2026-12-12T15:00:00Z'} : proof)};
  assert.equal(get(readBytes,stillCurrentProof).has(agent),false);
  const independent = '2026-12-20-synthetic-independent-coverage.json';
  const withIndependent = name => name === 'docs/audits/' + independent ? Buffer.from(JSON.stringify({
    watchId:'version-guidance-audit',kind:'implementation-review',recordedAt:'2026-12-20T14:00:00Z',
    coverage:[{capabilityId:'advisor.agent-mode',readerReview:{routeId:agent}}],
  })) : readBytes(name);
  assert.equal(get(withIndependent,original,dir => [...list(dir),independent]).has(agent),false);
  const changedClaim = changeBytes('content/datasets/guidance.json', guidance => {
    guidance.aiAvailability.capabilities.find(row => row.id === 'ai-saia-agent').requirements[0] += ' UNASSESSED TEST';
  });
  assert.equal(get(changedClaim).has(agent),false);
  assert.equal(get(readBytes,original,list,'2026-12-13T14:00:00Z').has(agent),false);
});

test('selected package deferrals require exact host, package, inventory and export binding and earn zero daily credit', async () => {
  const { summarizeSelectedPackageReaderHealth, summarizeReaderDelivery } = await import('../scripts/pipeline-status.mjs');
  const sha = 'a'.repeat(40), date = checkedAt.slice(0,10);
  const deployedAt = '2026-12-20T14:00:00Z', completedAt = '2026-12-20T15:02:00Z';
  const now = Date.parse('2026-12-20T15:03:00Z');
  const publication = {revision:'content-a', engineRevision:'engine-b'};
  const readerPublication = {delivery:'bundled',...publication};
  const siteBinding = {sourceCommit:sha, projectId:'fixture-project',versionId:'fixture-version', deploymentId:'fixture-deployment',
    validationRunId:1,validationRunAttempt:1,revision:publication.revision};
  const selectedInventory = {...original,date,sections:original.sections.filter(section =>
    ['advisor.itsi-versions','advisor.agent-mode','advisor.soc-workflow'].includes(section.id)),
    proofs:original.proofs.filter(proof => [agent,soc,itsi].includes(proof.routeId))};
  const proofs = selectedInventory.proofs;
  const report = {sha,date,receiptDate:date,registered:selectedInventory.sections.length,checkedAt,completedAt,
    releaseBinding:structuredClone(siteBinding),hosts:['https://versioncompass.com','https://www.versioncompass.com'].map(host => ({
      host,aboutPublication:readerPublication,currentSections:1,issues:['Incomplete daily coverage'],
      checks:[agent,soc,itsi].map(routeId => {
        const deferral = plans.get(routeId)?.deferral;
        return {routeId,sections:proofs.filter(proof => proof.routeId === routeId),checkedAt,screen:'passed',
          offlineHtml:'passed',pdf:'passed',htmlSha256:'b'.repeat(64),pdfSha256:'c'.repeat(64),
          readerPublication,status:'passed',
          ...(deferral ? {status:'deferred',scopeOutcome:'overdue-deferral',sourceReviewCredit:false,host,
            deferral:structuredClone(deferral)} : {})};
      }),
    }))};
  const options = {sourceCommit:sha,deployedAt,selectedInventory,selectedDeferrals:plans,siteBinding,publication,today:date,now};
  const health = data => summarizeSelectedPackageReaderHealth(data,options);
  assert.equal(health(report).status,'passed-with-verified-deferrals');
  assert.deepEqual(health(report).hosts.map(host => [host.passedRoutes,host.verifiedDeferrals]),[[1,2],[1,2]]);
  assert.equal(summarizeSelectedPackageReaderHealth(report,{...options,selectedDeferrals:new Map()}).status,'incomplete');
  assert.equal(summarizeSelectedPackageReaderHealth(report,{...options,siteBinding:null}).status,'unverified');
  const daily = {date,registered:3,sections:proofs.map(proof => ({capabilityId:proof.capabilityId,history:[{
    receipt:proof.receipt, reviewedToday:true, matchesNativeAttempt:true, freshSources:true, readerCheckedDuringAttempt:true,
    readerChecks:[{routeId:proof.routeId,id:proof.proofId,checkedAt:proof.checkedAt}],
  }]}))};
  const site = {status:'readback-matched',sourceCommit:sha,publishedAt:deployedAt};
  const dailyResult = summarizeReaderDelivery(report,site,daily,now);
  assert.equal(dailyResult.status,'partial');
  assert.equal(dailyResult.scheduledVerifiedSections,1);
  for (const fail of [
    report => { report.releaseBinding.deploymentId = 'other'; },
    report => { report.sha = 'f'.repeat(40); },
    report => { delete report.completedAt; },
    report => { report.hosts[1].host = report.hosts[0].host; },
    report => { report.hosts[1].checks[0].host = report.hosts[0].host; },
    report => { report.hosts[1].checks[0].routeId = 'other'; },
    report => { report.hosts[1].checks[0].deferral.receipt = 'unbound'; },
    report => { report.hosts[1].checks[0].deferral.reviewDue = date; },
    report => { report.hosts[1].checks[0].pdf = 'failed'; },
    report => { report.hosts[1].checks[0].offlineHtml = 'failed'; },
    report => { report.hosts[1].checks[0].status = 'passed'; assert.equal(isAffirmativeReaderPass(report.hosts[1].checks[0]),false); },
    report => { report.hosts[1].checks[2].status = 'deferred'; },
    report => { report.hosts[1].checks[2].readerPublication.delivery = 'database'; },
    report => { report.hosts[1].aboutPublication.engineRevision = 'engine-wrong'; },
    report => { report.hosts[1].issues.push('Published manifest differs from the selected commit'); },
  ]) {
    const rejected = structuredClone(report);
    fail(rejected);
    assert(['incomplete','unverified'].includes(health(rejected).status));
  }
});
