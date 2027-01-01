'use strict';
// Load both historical tests and their modules from the original draft.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const {after} = require('node:test');
module.exports = function historicalFixture(file) {
  const parent = '56e8ee4d05e491bccc1dd53a0f1f6ddbcfdd9f19';
  const root = process.cwd(), target = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'vc-historical-test-'));
  const git = (...args) => execFileSync('git',['--no-replace-objects',...args],{
    cwd:target, encoding:'utf8', stdio:['ignore','pipe','pipe'],
    env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:'file',GIT_TERMINAL_PROMPT:'0'}
  }).trim();
  after(()=>{process.chdir(root);fs.rmSync(target,{recursive:true,force:true});});
  git('clone','--shared','--quiet','--no-checkout','--template=','--config','core.hooksPath=/dev/null','--',root,'.');
  git('remote','remove','origin');
  git('checkout','-q','--detach',parent);
  assert.equal(git('rev-parse','HEAD^{tree}'),'69896747da7d2e2e4e56241e735e2809c4563aed');
  const original=path.join(target,path.relative(root,file));
  assert.equal(fs.readFileSync(file,'utf8'),"'use strict';\nrequire('./helpers/cloud-history.cjs')(__filename);\n");
  process.chdir(target);
  require(original);
};
