const test=require('node:test'), assert=require('node:assert/strict');
const {markReview}=require('../scripts/lib/review-marker.cjs');
const html='Site updated 2026-12-09 <!-- daily-source-review:start --><!-- daily-source-review:end -->';
test('marks source review date and exact eligible count independently of publication',()=>{
  const result=markReview(html,{date:'2026-12-08',sections:[{reviewedOnDate:true,disposition:'assessed-no-change'},{reviewedOnDate:true,disposition:'deferred'},{reviewedOnDate:false,disposition:'changed'}]});
  assert.match(result,/Site updated 2026-12-09/);
  assert.match(result,/<time datetime="2026-12-08">2026-12-08<\/time> · Partial · 1 of 3/);
  assert.match(result,/view=about#daily-section-reviews/);
});
test('zero and absent review are not full or fresh',()=>{
   assert.match(markReview(html,{date:'2026-12-09',sections:[{reviewedOnDate:false,disposition:'changed'}]}),/Partial · 0 of 1/);
   assert.match(markReview(html,{}),/status unavailable/);
   assert.throws(()=>markReview('<main/>',{}),/placeholder/);
});
