'use strict';

const start = '<!-- daily-source-review:start -->';
const end = '<!-- daily-source-review:end -->';
function markReview(html, {date, sections}) {
  const first = html.indexOf(start), last = html.indexOf(end);
  if (first < 0 || last <= first || html.indexOf(start, first + 1) >= 0 ||
      html.indexOf(end, last + 1) >= 0) throw Error('Expected one daily source review placeholder');
  const valid = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Array.isArray(sections) && sections.length > 0;
  const done = valid ? sections.filter(row => row.reviewedOnDate &&
    ['changed','assessed-no-change'].includes(row.disposition)).length : 0;
  const label = valid ? 'Source review <time datetime="'+date+'">'+date+'</time> · ' +
    (done === sections.length ? 'Complete' : 'Partial') + ' · '+done+' of '+sections.length+' sections complete' :
    'Source review status unavailable';
  return html.slice(0,first+start.length) + '\n      <a class="daily-review-link" data-site-link href="?view=about#daily-section-reviews">' +
    label + '</a>\n      ' + html.slice(last);
}
module.exports = {markReview};
