const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {transform}=require('../scripts/ci-ubuntu-transport.cjs');
test('list rewrites only official mirror transport, preserving options/suites/components/comments',()=>{
 const before='deb [arch=amd64 signed-by=/usr/share/keyrings/ubuntu.gpg] mirror+file:/etc/apt/apt-mirrors.txt noble main universe # note\n' +
 'deb-src http://azure.archive.ubuntu.com/ubuntu/ noble-security main\n'+
 'deb https://packages.microsoft.com/ubuntu/24.04/prod noble main\n# deb http://azure.archive.ubuntu.com/ubuntu noble main\n';
 const out=transform(before,'.list');
 assert.equal(out,before.replace('mirror+file:/etc/apt/apt-mirrors.txt','https://archive.ubuntu.com/ubuntu').replace('http://azure.archive.ubuntu.com/ubuntu/','https://security.ubuntu.com/ubuntu'));
 assert.equal(transform(out,'.list'),out);
});
test('deb822 preserves trust fields and suites, uses security for dedicated security stanza',()=>{
 const before='Types: deb\nURIs: mirror+file:/etc/apt/apt-mirrors.txt\nSuites: noble noble-updates noble-backports\nComponents: main universe\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\n\nTypes: deb\nURIs: mirror+file:/etc/apt/apt-mirrors-security.txt\nSuites: noble-security\nComponents: main\nSigned-By: /usr/share/keyrings/ubuntu-archive-keyring.gpg\n';
 assert.equal(transform(before,'.sources'),before.replace('mirror+file:/etc/apt/apt-mirrors.txt','https://archive.ubuntu.com/ubuntu').replace('mirror+file:/etc/apt/apt-mirrors-security.txt','https://security.ubuntu.com/ubuntu'));
});
test('combined suites stay unchanged and use official archive hosting security pocket',()=>{
 const x='URIs: http://azure.archive.ubuntu.com/ubuntu\nSuites: noble noble-security\nSigned-By: key\n';
 assert.equal(transform(x,'.sources'),x.replace('http://azure.archive.ubuntu.com/ubuntu','https://archive.ubuntu.com/ubuntu'));
});
test('unrelated, mixed and multiline source fields are untouched',()=>{
 for(const x of [
 'URIs: https://packages.microsoft.com/ubuntu/24.04/prod\nSuites: noble\n',
 'URIs: mirror+file:/etc/apt/apt-mirrors.txt https://example.org\nSuites: noble\n',
 'URIs: mirror+file:/etc/apt/apt-mirrors.txt\n https://example.org\nSuites: noble\n',
 'URIs: mirror+file:/etc/apt/apt-mirrors.txt\nSuites: noble\n noble-security\n',
 'URIs: mirror+file:/unapproved/file\nSuites: noble\n',
 ]) assert.equal(transform(x,'.sources'),x);
});
test('workflow keeps full browser dependencies, renderer and export gates',()=>{
 const y=fs.readFileSync('.github/workflows/validate.yml','utf8');
 assert(y.includes('playwright install --with-deps chromium'));
 assert(y.includes('sudo apt-get update && sudo apt-get install -y poppler-utils'));
 assert(y.includes('node tools/export-verification/verify.mjs'));
 assert(y.includes('node scripts/check-soak.cjs'));
 assert(y.indexOf('ci-ubuntu-transport.cjs --apply')<y.indexOf('playwright install --with-deps'));
});
test('Linux browser setup retries only an official package rollover and fails closed',()=>{
 const cp=require('node:child_process'), os=require('node:os'), path=require('node:path');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vc-ci-browser-'));
 try {
  fs.writeFileSync(path.join(dir,'sudo'),'#!/bin/sh\necho refresh >> "$EVENTS"\nexit "${REFRESH_RC:-0}"\n',{mode:0o755});
  fs.writeFileSync(path.join(dir,'install'),'#!/bin/sh\necho install >> "$EVENTS"\ncase "$(grep -c install "$EVENTS")" in\n1) echo "$MESSAGE"; exit 100;;\n*) exit "${SECOND_RC:-0}";;\nesac\n',{mode:0o755});
  const official='E: Failed to fetch https://security.ubuntu.com/ubuntu/pool/main/c/cups/libcups.deb  404 Not Found';
  for(const [message,refresh,second,status,expected] of [
   [official,0,0,0,'install\nrefresh\ninstall\n'],
   [official,0,42,42,'install\nrefresh\ninstall\n'],
   [official,43,0,43,'install\nrefresh\n'],
   [official.replace('security.ubuntu.com','example.com'),0,0,100,'install\n'],
   ['Failed to install browsers: mount permission denied',0,0,100,'install\n']
  ]){
   const events=path.join(dir,'events');fs.writeFileSync(events,'');
   const out=cp.spawnSync('bash',['scripts/ci-install-playwright.sh','install'],{env:{...process.env,PATH:dir+':'+process.env.PATH,EVENTS:events,MESSAGE:message,REFRESH_RC:String(refresh),SECOND_RC:String(second)},encoding:'utf8'});
   assert.equal(out.status,status,out.stdout+out.stderr);
   assert.equal(fs.readFileSync(events,'utf8'),expected);
  }
 } finally {fs.rmSync(dir,{recursive:true,force:true});}
});

test('owner browser preflight gates reader evidence but not independent source retrieval or main exports', () => {
  const fs = require('node:fs');
  const {join} = require('node:path');
  const workflows = join(__dirname, '..', '.github', 'workflows');
  const owner = fs.readFileSync(join(workflows, 'owner-review.yml'), 'utf8');
  const main = fs.readFileSync(join(workflows, 'validate.yml'), 'utf8');
  assert.match(owner, /install --with-deps --only-shell chromium/);
  assert.match(owner, /Preflight Linux browser[\s\S]*?Retrieve registered public sources\s+id: sources\s+if: "!cancelled\(\) && steps\.handoff\.outputs\.selected == 'true'"/);
  assert.match(owner, /Verify scoped exports on the exact PR preview[\s\S]*?steps\.sources\.outcome == 'success' && steps\.reader_preflight\.outcome == 'success'/);
  assert.match(owner, /Observe both public hosts and exports[\s\S]*?steps\.reader_preflight\.outcome == 'success'/);
  assert.doesNotMatch(main, /owner-preflight/);
});
