"""Parse a single public HTML response. Never follow links or load installers."""
from html.parser import HTMLParser
from hashlib import sha256
import json
import sys

ARCHIVE = 'https://www.splunk.com/en_us/download/previous-releases.html'
BUILDS = {'10.6.2.5': 'b07ce3b48d58', '10.6.1.1': 'b2ae2962645c'}
PACKAGES = [('windows', '-windows-x64.msi'), ('linux', '-linux-amd64.deb'),
            ('linux', '-linux-amd64.tgz'), ('linux', '.x86_64.rpm'),
            ('osx', '-darwin-arm64.tgz'), ('osx', '-darwin-arm64.dmg')]


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.entries = []
        self.title = ''
        self.on = False
        self.ignore = []
        self.structure = []

    def handle_starttag(self, tag, attrs):
        if tag in ('template', 'noscript', 'textarea', 'script', 'style'):
            self.ignore.append(tag)
        if self.ignore:
            return
        if tag in ('html', 'head', 'title', 'body'):
            self.structure.append(tag)
        if tag == 'title':
            self.on = True
        if tag != 'a' or self.structure[-1:] != ['body']:
            return
        names = [v or '' for k, v in attrs if k == 'data-filename']
        links = [v or '' for k, v in attrs if k == 'data-link']
        if names or links:
            self.entries.append((names, links))

    def handle_endtag(self, tag):
        if self.ignore:
            if tag == self.ignore[-1]:
                self.ignore.pop()
            return
        if tag in ('html', 'head', 'title', 'body'):
            self.structure.append('/' + tag)
        if tag == 'title':
            self.on = False

    def handle_data(self, text):
        if self.on:
            self.title += text


def scan(data, url=ARCHIVE):
    if url != ARCHIVE or not 0 < len(data) <= 8388608:
        raise ValueError('unknown archive')
    page = Links()
    page.feed(data.decode('utf-8'))
    page.close()
    if (page.title.strip() != 'Splunk Enterprise Previous Releases | Splunk' or
            page.structure != ['html', 'head', 'title', '/title', '/head', 'body', '/body', '/html']):
        raise ValueError('incomplete or unrelated archive')
    results = []
    for version, build in BUILDS.items():
        prefix = 'splunk-' + version + '-'
        root = 'https://download.splunk.com/products/splunk/releases/' + version + '/'
        expected = {}
        for platform, suffix in PACKAGES:
            name = prefix + build + suffix
            expected[name] = root + platform + '/' + name
        found = set()
        conflict = False
        for names, links in page.entries:
            if not (any(n.startswith(prefix) for n in names) or
                    any('/' + prefix in link or link.startswith(root) for link in links)):
                continue
            if (len(names) != 1 or len(links) != 1 or expected.get(names[0]) != links[0]
                    or names[0] in found):
                conflict = True
                continue
            found.add(names[0])
        results.append(dict(version=version, build=build, matched=len(found),
                            conflictingBuild=conflict, eligibleForReview=not conflict and len(found)==6,
                            accepted=False, reviewCredit=0, authority='historical package identity only',
                            digest=sha256(data).hexdigest()))
    return results


def assess(data, url, rows):
    """Retain the offline comparison API. Refuse unregistered package sets."""
    by_version = {r['version']: r for r in scan(data, url)}
    output = []
    for row in rows:
        result = by_version[row['version']]
        names = [(os, 'splunk-' + result['version'] + '-' + result['build'] + suffix)
                 for os, suffix in PACKAGES]
        if row['build'] != result['build'] or sorted(map(tuple, row['entries'])) != sorted(names):
            raise ValueError('identity mismatch')
        output.append(dict(result, key=row['key'], binding=row['binding']))
    return output


if __name__ == '__main__':
    print(json.dumps(scan(sys.stdin.buffer.read(8388609))))
