const fs = require('node:fs');
const { inventory } = require('./lib/reader-review.cjs');
const {markReview} = require('./lib/review-marker.cjs');
const file = 'dist/daily-reviews.js', index = 'dist/index.html';
const {date, sections} = inventory();
const bytes = 'window.VersionCompassDailyReviews = ' + JSON.stringify({date, sections}, null, 2) + ';\n';
const html = fs.readFileSync(index,'utf8');
const marked = markReview(html,{date,sections});
if (process.argv.includes('--check')) {
  if (marked !== html) throw Error('Daily public review marker is stale');
  if (!fs.existsSync(file) || fs.readFileSync(file,'utf8') !== bytes) throw Error('Daily public review status is stale');
} else {
  fs.writeFileSync(file,bytes);
  if (marked !== html) fs.writeFileSync(index,marked);
}
