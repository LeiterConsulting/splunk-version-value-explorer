// Append a UTC transition only in a separately authorized cutover or rollback.
// The same history ships in the Worker, the collectors and the diagnostic.
const transitions = [];
const apex = 'https://versioncompass.com';
const www = 'https://www.versioncompass.com';

function redirectStatusAt(time, history = transitions) {
  if (!Number.isFinite(time)) throw Error('Public host policy requires an observation time');
  let status = null, previous = -Infinity;
  for (const entry of history) {
    const at = Date.parse(entry.at);
    if (!(at > previous) || !entry.at.endsWith('Z') || ![null,307,308].includes(entry.status)) {
      throw Error('Invalid public host transition');
    }
    previous = at;
    if (time >= at) status = entry.status;
  }
  return status;
}

function wwwRedirect(request, status = redirectStatusAt(Date.now())) {
  if (status === null) return null;
  const url = new URL(request.url);
  if (url.origin !== www && url.origin !== 'http://www.versioncompass.com') return null;
  // Keep the serialized path and query, including their original parameter order and escapes.
  return new Response(null, {status, headers:{
    Location: apex + url.href.slice(url.origin.length).split('#')[0], 'Cache-Control':'no-store',
  }});
}

module.exports = {apex,www,redirectStatusAt,wwwRedirect};
