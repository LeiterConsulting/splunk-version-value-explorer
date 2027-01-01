'use strict';
// Load both historical tests and their modules from the original #454 main.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const {after} = require('node:test');
module.exports = function historicalFixture(file) {
  const parent = '1fac39ed85a22aa0d8dce62afa883bae2b32388a';
  const root = process.cwd(), target = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'vc-historical-test-'));
  const git = (...args) => execFileSync('git',['--no-replace-objects',...args],{
    cwd:target, encoding:'utf8', stdio:['ignore','pipe','pipe'],
    env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:'file',GIT_TERMINAL_PROMPT:'0'}
  }).trim();
  after(()=>{process.chdir(root);fs.rmSync(target,{recursive:true,force:true});});
  git('clone','--shared','--quiet','--no-checkout','--template=','--config','core.hooksPath=/dev/null','--',root,'.');
  git('remote','remove','origin');
  git('checkout','-q','--detach',parent);
  assert.equal(git('rev-parse','HEAD^{tree}'),'363fe0184f9fbeb2b34112a70ee4e28ef3e07934');
  const original=path.join(target,path.relative(root,file));
  assert.equal(fs.readFileSync(file,'utf8'),"'use strict';\nrequire('./helpers/links-history.cjs')(__filename);\n");
  process.chdir(target);
  // Only this detached historical fixture uses the fixed historical time.
  // Always exercise the original gate's refusal at its own expiry first.
  const gate=require(path.join(target,'scripts/lib/cloud-technical-draft.cjs'));
  const at=Date.parse('2027-01-01T16:00:00.000Z');
  const end=Date.parse('2027-01-02T06:26:21Z');
  const originalNow=Date.now;
  const clock=require('node:test').mock.method(Date,'now',()=>end);
  after(()=>{clock.mock.restore();assert.equal(Date.now,originalNow);});
  assert.throws(()=>gate.load(target),/Outside local technical review window/);
  clock.mock.mockImplementation(()=>at);
  const {s,a}=gate.load(target);
  assert.equal(Date.parse(s.expiresAt),end);
  assert(Date.parse(a.checkedAt)<=at&&at<end);
  require(original);
};
