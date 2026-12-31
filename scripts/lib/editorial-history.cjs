// Evidence for completed, non-delivering independent assessments only.
// Never infer acceptance from the candidate's index, HEAD or user-supplied timestamps.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {isDeepStrictEqual: equal} = require('node:util');
const anchor = 'beb90c15415d241de90db8fbf12cbfd6a0364e6b';
const history = new Map([
  ['238750020653654', 'ad6946c8d960ecedaca908eb4673846b5deaaa32'],
  ['92070270219091', 'e7945f11efab8a36583fd6ae71e4eaa20c395008'],
  ['86106599308364', 'dd0f4c6188c2ae329dd0cea4ae76ec0868e42f7f']
].map(([id,revision]) => ['docs/audits/2026-12-20-version-guidance-audit-review-' + id + '-coverage.json',revision]));
const requireMatch = (ok, why) => { if (!ok) throw Error('Editorial history: ' + why); };
const git = (root,...args) => execFileSync('git',['--no-replace-objects',...args],{cwd:root,stdio:['ignore','pipe','pipe'],maxBuffer:16000000});
const at = (root,rev,file) => git(root,'show',rev+':'+file);
const bytes = (root,file) => {
  const target = path.join(root,file);
  requireMatch(fs.lstatSync(target).isFile(), 'expected regular file ' + file);
  return fs.readFileSync(target);
};
const digest = data => createHash('sha256').update(data).digest('hex');
function retained(root, file) {
  const revision = history.get(file);
  if (!revision) return null;
  git(root,'merge-base','--is-ancestor',anchor,'HEAD');
  git(root,'merge-base','--is-ancestor',revision,anchor);
  const original = name => {
    const data = at(root,revision,name);
    requireMatch(data.equals(bytes(root,name)), 'changed retained bytes ' + name);
    return JSON.parse(data);
  };
  const run = original(file);
  const source = file.replace(/-coverage\.json$/, '-sources.json');
  const audit = original(source);
  const registry = original('content/automation-registries/'+run.registryVersion+'.json');
  requireMatch(run.auditBindings.length === 1 && run.auditBindings[0].file === source &&
    audit.automationCoverage.runFile === file, 'wrong binding');
  const base = audit.editorialAssessment.engineeringBase;
  requireMatch(git(root,'show','-s','--format=%P',revision).toString().trim() === base, 'unproven parent');
  const families = registry.capabilities.flatMap(cap => cap.claimFamilies.filter(f =>
    cap.sources.some(s => s.exactReview && f.sourceIds.includes(s.id))));
  requireMatch(families.length === 1, 'ambiguous family');
  const [family] = families;
  const dataset = 'content/datasets/'+family.dataset+'.json';
  const approved = at(root,revision,dataset);
  requireMatch(approved.equals(at(root,base,dataset)), 'acceptance changed the reviewed dataset');
  const routes = JSON.parse(at(root,revision,'tools/export-verification/routes.json'));
  const current = bytes(root,dataset);
  return {run,audit,registry,approved,routes,summary:{file,revision,base,claim:family.id,
    dataset,approvedSha256:digest(approved),currentSha256:digest(current),
    datasetMatches:approved.equals(current),historicalOnly:true,currentApproval:false}};
}
function inventory(root, files, version) {
  // A pre-transition registry with neither an exact-review snapshot nor any
  // retained assessment predates these records. Never retroactively require them.
  const earlier = /^1[.](?:[0-4][.]\d+|5[.][0-3])$/.test(version);
  if (earlier && ![...history.keys()].some(file => files.has(file)) &&
      !['1.5.5','1.5.6'].some(v => fs.existsSync(path.join(root,'content/automation-registries',v+'.json')))) return [];
  for (const file of history.keys()) requireMatch(files.has(file), 'missing retained assessment ' + file);
  return [...history.keys()].map(file => retained(root,file));
}
// Only compare the affected surfaces with the frozen reference. Historical approval
// never transfers. This list detects review debt and cannot grant approval.
function outstanding(root) {
  const differences = [];
  function compare(file,project) {
    const prior = at(root,anchor,file), current = bytes(root,file);
    if (prior.equals(current)) return;
    if (!project || !equal(project(JSON.parse(prior)),project(JSON.parse(current)))) differences.push(file);
  }
  compare('content/datasets/editions.json', d => d.history['8.9']);
  compare('content/datasets/products.json', d => d.productTracks.es);
  compare('content/datasets/platform.json', d => d.enterprise.releasesData['10.6']);
  compare('dist/comparison.js');
  compare('dist/decision-support.js');
  compare('dist/app.js');
  compare('content/datasets/forwarders.json', d => d.sources.esKv106);
  compare('docs/forwarder-source-mappings.json', d => d.claims.filter(c => c.component === 'ES cohosted KV Store boundary'));
  compare('docs/source-annotations.json', d => Object.entries(d).filter(([url]) => url.endsWith('/splunk-products-version-compatibility-matrix') || url.includes('/8.8/splunk-enterprise-security-release-notes/')));
  const routes = new Set(['editions-history-es89','es-89-investigation-retention','es-88-controlled-availability-enterprise','es-88-controlled-availability-cloud','hf-inherited-runtime','hf-hybrid']);
  compare('tools/export-verification/routes.json', a => a.filter(r => routes.has(r.id)));
  compare('tools/export-verification/owner-questions.json', a => a.filter(r => routes.has(r.routeId)));
  return differences;
}
// Keep the historical delta observable, including after a qualified review.
function reviewStatus(root = process.cwd()) {
  const differences = outstanding(root);
  const rc2 = require('./rc2-review.cjs');
  if (!fs.existsSync(path.join(root,rc2.record))) return {pending:differences,assessment:null};
  try {
    const c2 = require('./c2-review.cjs');
    const enterprise = require('./enterprise-104-review.cjs');
    const milestone=require('./milestone-b-review.cjs');
    if (fs.existsSync(path.join(root,milestone.record)) || fs.existsSync(path.join(root,milestone.gate))) {
      return {pending:[],assessment:milestone.recognize(root,differences)};
    }
    const qualified=require('./qualified-review.cjs');
    if (fs.existsSync(path.join(root,qualified.record))) {
      return {pending:[],assessment:qualified.recognize(root,differences)};
    }
    const successor=require('./stage2-review.cjs');
    if (fs.existsSync(path.join(root,successor.record))) {
      return {pending:[],assessment:successor.recognize(root,differences)};
    }
    const stage=require('./stage1-review.cjs');
    if (fs.existsSync(path.join(root,stage.record))) {
      return {pending:[],assessment:stage.recognize(root,differences)};
    }
    if (fs.existsSync(path.join(root,enterprise.record))) {
      return {pending:[],assessment:enterprise.recognize(root,differences)};
    }
    if (fs.existsSync(path.join(root,c2.record))) {
      return {pending:[],assessment:c2.recognize(root,differences)};
    }
    return {pending:[],assessment:rc2.recognize(root,differences)};
  } catch {
    return {pending:differences.length ? differences : [rc2.record],assessment:null};
  }
}
function requireIndependentReview(root = process.cwd()) {
  const {pending,assessment} = reviewStatus(root);
  requireMatch(!pending.length, 'fresh independent assessment required for ' + pending.join(', '));
  return assessment;
}
module.exports = {retained,inventory,outstanding,reviewStatus,requireIndependentReview};
