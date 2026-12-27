'use strict';
// Generation only drops unsupported historical bindings. It cannot promote a
// newly computed hash, clear an issue, grant authority or change review dates.
const fs=require('node:fs');
const {inputs,analyze,render}=require('./lib/technical-evidence.cjs');
function main(args){
  if(args.length>1||!['--check','--report',undefined].includes(args[0]))
    throw Error('Use --report, --check or run through maintenance:sync');
  const target='dist/comparison.js';
  const src=inputs(process.cwd());
  const {pins,report}=analyze(src);
  const body=render(src.reader,pins);
  const current=fs.existsSync(target)&&fs.readFileSync(target,'utf8')===body;
  if(args[0]==='--report')return {...report,current};
  if(!current){
    if(args[0]==='--check')throw Error('Technical evidence projection is stale. Run maintenance:sync and inspect held records.');
    // Write a sibling file exclusively. Never clobber another preparation.
    const temp=target+'.preparing';
    fs.writeFileSync(temp,body,{flag:'wx'});
    fs.renameSync(temp,target);
  }
  return {retained:report.retained,held:report.held.length,reviewCredit:0,publicationAllowed:false};
}
if(require.main===module)console.log(JSON.stringify(main(process.argv.slice(2))));
module.exports={main};
