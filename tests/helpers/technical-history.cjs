'use strict';
// Four test files exercise #453 and its predecessors against their actual
// reader. Keep their assertions intact. The new reader must reject those gates.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const {after} = require('node:test');
module.exports = function historicalFixture(file) {
  const parent = '93dd195a0deddcd80af0ea0153be86120b19ed2e';
  const root = process.cwd(), target = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'vc-historical-test-'));
  const git = (...args) => execFileSync('git',['--no-replace-objects',...args],{
    cwd:target, encoding:'utf8', stdio:['ignore','pipe','pipe'],
    env:{...process.env,GIT_NO_LAZY_FETCH:'1',GIT_ALLOW_PROTOCOL:'file',GIT_TERMINAL_PROMPT:'0'}
  }).trim();
  after(()=>{process.chdir(root);fs.rmSync(target,{recursive:true,force:true});});
  git('clone','--shared','--quiet','--no-checkout','--template=','--config','core.hooksPath=/dev/null','--',root,'.');
  git('remote','remove','origin');
  git('checkout','-q','--detach',parent);
  assert.equal(git('rev-parse','HEAD^{tree}'),'fda6797214aefa0425b3a834a58e93ddb0724904');
  const old = fs.readFileSync(path.join(target,path.relative(root,file)),'utf8');
  assert.equal(fs.readFileSync(file,'utf8'),"'use strict';\nrequire('./helpers/technical-history.cjs')(__filename);\n"+old);
  process.chdir(target);
};
