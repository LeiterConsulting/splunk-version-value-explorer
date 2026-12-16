'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const wrapper=path.join(__dirname,'../scripts/ci-install-playwright.sh');
const size='E: Failed to fetch https://archive.ubuntu.com/ubuntu/dists/noble-updates/main/binary-amd64/Packages.xz  File has unexpected size (1549324 != 1549340). Mirror sync in progress? [IP: 91.189.91.83 443]';
const old='E: Failed to fetch https://security.ubuntu.com/ubuntu/pool/main/l/libcups2t64.deb  404 Not Found';
function run(line,{variant=wrapper,apt=0,second=0,first=100}={}){
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'vc-index-control-'));
 const file=(n,s)=>fs.writeFileSync(path.join(d,n),s,{mode:0o700});
 try {
   file('setup',['#!/bin/bash','echo setup >> "$TRACE"','if [ "$(grep -c setup "$TRACE")" = 1 ]; then printf "%s\\n" "$REPLAY"; exit "$FIRST"; fi','exit "$SECOND"'].join('\n'));
   file('sudo',['#!/bin/bash','printf "%s\\n" "$*" >> "$TRACE"','exit "$APT"'].join('\n'));
   fs.writeFileSync(path.join(d,'trace'),'');
   const out=spawnSync('bash',[variant,path.join(d,'setup')],{encoding:'utf8',env:{PATH:d+':'+process.env.PATH,TRACE:path.join(d,'trace'),REPLAY:line,FIRST:String(first),SECOND:String(second),APT:String(apt)}});
   return {status:out.status,events:fs.readFileSync(path.join(d,'trace'),'utf8').trim().split('\n')};
 } finally {fs.rmSync(d,{force:true,recursive:true});}
}
const refresh='apt-get -o Acquire::http::No-Cache=true -o Acquire::https::No-Cache=true -o APT::Update::Error-Mode=any update';
test('exact first-main mismatch and earlier Ubuntu 404 recover once with strict signed-index refresh',()=>{for(const line of [size,old])assert.deepEqual(run(line),{status:0,events:['setup',refresh,'setup']});});
test('third-party, authentication and unrelated package errors do not retry',()=>{for(const line of [size.replace('archive.ubuntu.com','packages.example.com'),size.replace('Mirror sync in progress?','Public key is not available'),old.replace('404','401'),'No package candidate'])assert.deepEqual(run(line),{status:100,events:['setup']});});
test('runs once on success and does not retry after a failed signed refresh',()=>{assert.deepEqual(run('',{first:0}),{status:0,events:['setup']});assert.deepEqual(run(size,{apt:7}),{status:7,events:['setup',refresh]});});
test('second setup failure cannot start a third attempt',()=>{assert.deepEqual(run(size,{second:17}),{status:17,events:['setup',refresh,'setup']});});
