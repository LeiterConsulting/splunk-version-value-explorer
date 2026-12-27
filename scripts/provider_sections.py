"""Offline structural checks for five exact, registered HTML documents.

Caller binds original URL, transport result, content digest and capture time.
Returns historical section fingerprints only. Neither a claim judgment nor an
authorization signal. An unrecognized structure requires human inspection.
"""
from hashlib import sha256
from html.parser import HTMLParser
import json
import re

MARKET = "https://www.fedramp.gov/marketplace/products/"
OFFERINGS = {
    MARKET + "F1607197917/": ("Moderate", "F1607197917", "C", "10/11/2019"),
    MARKET + "FR2314156865/": ("High", "FR2314156865", "D", "9/13/2024"),
}
VENDOR = "https://www.splunk.com/en_us/"
COMPLIANCE = VENDOR + "about-splunk/splunk-data-security-and-privacy/compliance-at-splunk.html"
PRICING = VENDOR + "products/pricing.html"
UEBA = VENDOR + "products/user-and-entity-behavior-analytics.html"
TITLES = {
    COMPLIANCE: ("Compliance at Splunk", "Compliance at Splunk"),
    PRICING: ("Pricing", "Splunk pricing"),
    UEBA: ("Splunk User and Entity Behavior Analytics (UEBA)", "User and Entity Behavior Analytics (UEBA)"),
}
VOID = set("area base br col embed hr img input link meta param source track wbr".split())
SKIP = set("script style template noscript iframe object".split())


def need(test, reason):
    if not test:
        raise ValueError(reason)


def one(items, name):
    items = list(items)
    need(len(items) == 1, "missing or ambiguous " + name)
    return items[0]


def section(label, data, **counts):
    digest = sha256(json.dumps([label, data], ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()
    return dict(label=label, digest=digest, **counts)


class Node:
    def __init__(self, tag, attrs, parent, index):
        self.tag, self.attrs, self.parent, self.index = tag, attrs, parent, index
        self.parts = []
        self.classes = set((attrs.get("class") or "").split())
        style = re.sub(r"\s+", "", attrs.get("style") or "").lower()
        self.hidden = (tag in SKIP or "hidden" in attrs or attrs.get("aria-hidden") == "true"
                       or "display:none" in style or "visibility:hidden" in style
                       or bool(parent and parent.hidden))

    def text(self):
        return " ".join(" ".join(x.text() if isinstance(x, Node) else x for x in self.parts
                                   if isinstance(x, str) or x.tag not in SKIP).split())

    def children(self):
        return [x for x in self.parts if isinstance(x, Node)]

    def inside(self, tag):
        for node in self.children():
            if node.tag == tag:
                yield node
            yield from node.inside(tag)

    def visible(self):
        need(not self.hidden, "concealed section")
        return self


class Page(HTMLParser):
    def __init__(self, raw, vendor):
        super().__init__()
        self.opened = []
        self.nodes = []
        self.vendor = vendor
        self.feed(raw.decode("utf-8"))
        self.close()
        need(not self.opened, "truncated HTML")
        doc = one(self.all("html"), "html")
        self.head = one(self.all("head"), "head")
        self.body = one(self.all("body"), "body").visible()
        need(doc.parent is None and doc.children() == [self.head, self.body], "document structure")
        self.h1 = one(self.all("h1"), "H1").visible()
        need(self.h1.index > self.body.index, "heading outside product")
        need(not self.all("base"), "unexpected base URL")
        need(not any((n.attrs.get("http-equiv") or "").lower() == "refresh" for n in self.all("meta")), "refresh")
        need(not re.search(r"\b(access denied|checking your browser|verify you are human)\b",
                           self.body.text(), re.I), "interstitial")

    def handle_starttag(self, tag, attrs):
        need(len(attrs) == len(dict(attrs)), "duplicate attribute")
        need(len(self.opened) < 128 and len(self.nodes) < 60000, "excess structure")
        parent = self.opened[-1] if self.opened else None
        node = Node(tag, dict(attrs), parent, len(self.nodes))
        if parent:
            parent.parts.append(node)
        else:
            need(tag == "html", "unexpected top-level element")
        self.nodes.append(node)
        if tag not in VOID:
            self.opened.append(node)

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        # The three retained vendor pages have one unclosed layout div at
        # </body>. Never repair a heading, section, card, row or table.
        if (self.vendor and tag == "body" and len(self.opened) == 3
                and self.opened[-1].tag == "div"):
            self.opened.pop()
        need(self.opened and self.opened[-1].tag == tag, "unbalanced markup")
        self.opened.pop()

    def handle_data(self, text):
        if self.opened:
            self.opened[-1].parts.append(text)
        else:
            need(not text.strip(), "unbound text")

    def all(self, tag):
        return [n for n in self.nodes if n.tag == tag]

    def named(self, tag, text):
        return one((n for n in self.all(tag) if n.text() == text), text).visible()

    def between(self, start, end, tag):
        return [n.visible() for n in self.nodes[start.index+1:end.index] if n.tag == tag]

    def identity(self, url):
        title = one(self.head.inside("title"), "title")
        og = one((n for n in self.all("meta") if n.attrs.get("property") == "og:url"), "page identity")
        canonical = [n for n in self.all("link") if "canonical" in (n.attrs.get("rel") or "").lower().split()]
        need(og.parent is self.head and title.parent is self.head, "identity outside head")
        if url in OFFERINGS:
            level, pid, _, _ = OFFERINGS[url]
            product = "Splunk Cloud Platform for FedRAMP " + level
            # These saved static pages omit rel=canonical. The prerender
            # placeholder is only a path check. It is never a destination.
            expected = "http://sveltekit-prerender/marketplace/products/" + pid + "/"
            need(not canonical and og.attrs.get("content") == expected, "marketplace product path")
            expected_title = product + " | FedRAMP Marketplace"
        else:
            name, product = TITLES[url]
            link = one(canonical, "canonical")
            need(link.parent is self.head and link.attrs.get("href") == og.attrs.get("content") == url,
                 "canonical mismatch")
            expected_title = name + " | Splunk"
        need(title.text() == expected_title and self.h1.text() == product, "product identity")


def marketplace(page, url):
    level, pid, cls, start = OFFERINGS[url]
    labels = ["Phase", "Status", "Authorizations", "Certification Profile", "Certified Since"]
    heads = [page.named("h2", x) for x in labels]
    need(heads == page.all("h2")[:5] and page.h1.index < heads[0].index, "profile order")
    fields = [n for n in page.nodes[page.h1.index+1:] if n.tag in ("p", "dt", "dd")][:13]
    for field in fields:
        field.visible()
    values = [n.text() for n in fields]
    need(len(values) == 13 and re.fullmatch(r"[1-9][0-9]{0,5}", values[5]), "authorization count")
    need(values == ["Package ID", pid, "Ongoing Certification", "FedRAMP Certified", "As of " + start,
                    values[5], "Type", "Rev5", "Path", "Agency", "Class", f"Class {cls} ({level})", start],
         "offering attributes")
    need([n.tag for n in fields] == ["p"] * 6 + ["dt", "dd"] * 3 + ["p"], "field structure")
    need(fields[0].parent is fields[1].parent and page.body.text().count(pid) == 1, "package identity")
    for head, segment in zip(heads, (fields[2:3], fields[3:5], fields[5:6], fields[6:12], fields[12:])):
        parent = head.parent.parent
        seen = sorted((n for name in ("p", "dt", "dd") for n in parent.inside(name)), key=lambda n: n.index)
        need(seen == segment and head.index < segment[0].index, "unbound profile field")
    status_icon = one(fields[3].inside("use"), "certification symbol")
    need(status_icon.attrs.get("href") == "/marketplace-icons/marketplace-approved.svg", "status symbol")
    return [section("FedRAMP " + level + " product listing and certification profile", [url, labels, values])]


def grid(table, width, head):
    need([n.tag for n in table.visible().children()] == ["thead", "tbody"], "table structure")
    title, body = table.children()
    need(len(title.children()) == 1 and body.children(), "table groups")
    rows = []
    for row in title.children() + body.children():
        cells = row.visible().children()
        need(row.tag == "tr" and len(cells) == width and all(c.visible().tag == (head if not rows else "td")
             and not {"rowspan","colspan"} & c.attrs.keys() for c in cells), "ambiguous cells")
        rows.append(cells)
    return rows


def compliance(page):
    table = one((t for t in page.all("table") if "FedRAMP Moderate" in t.text()
                 or "FedRAMP High" in t.text()), "public-sector table")
    header, *rows = grid(table, 7, "th")
    titles = [x.text() for x in header]
    need(titles == ["Product", "Feature", "DoD CC SRG IL5", "FedRAMP Moderate", "FedRAMP High", "GovRAMP", "TX-RAMP"],
         "wrong compliance columns")
    boundary = next((t for t in page.all("table") if t.index > table.index), None)
    need(boundary is not None, "missing table boundary")
    legend = one((n for n in page.between(table, boundary, "p")
                  if n.text() == "✓= This product is currently in scope of Splunk’s third party audit/attestation reports."),
                 "local check legend")
    need(page.h1.index < table.index < legend.index, "missing symbol legend")
    product = "Splunk® Cloud Platform"
    cells = one((r for r in rows if r[0].text() == product and not r[1].text()), "unqualified product row")
    need(not cells[0].children() and [x.tag for x in cells[1].children()] == ["p"]
         and not cells[1].children()[0].children(), "unexpected feature qualifier")
    levels = ["FedRAMP Moderate", "FedRAMP High"]
    for label in levels:
        cell = cells[titles.index(label)]
        mark = one(cell.children(), "platform symbol").visible()
        need(mark.tag == "span" and not cell.text() and not mark.children()
             and set(mark.attrs) == {"class"} and mark.classes == {"splunk-icon","splunk-color","splunk-black","icon-check"},
             "ambiguous platform symbol")
    return [section("Cloud Platform audit scope only, Moderate and High",
                    [titles, product, levels, legend.text()], columns=2)]


def pricing(page):
    es = page.named("h4", "Splunk Enterprise Security")
    soar = page.named("h4", "Splunk SOAR")
    other = page.named("h4", "Splunk Attack Analyzer")
    need(page.h1.index < es.index < soar.index < other.index, "pricing order")
    table = one(page.between(es, soar, "table"), "ES comparison")
    descriptions = [p.text() for p in page.between(es, table, "p") if p.text()]
    need(len(descriptions) == 1 and "Choose between two editions – Essentials or Premier –" in descriptions[0],
         "ES edition boundary")
    model = one((n for n in page.between(es, table, "li")
                 if n.text() == "Choose from activity-based, workload, or ingest pricing"), "ES pricing model")
    need(es.index < model.index < table.index, "ES pricing models")
    header, *rows = grid(table, 3, "td")
    titles = [c.text() for c in header]
    need(titles == ["", "Essentials Edition Core agentic operations. Get a quote",
                    "Premier Edition Advanced agentic operations at scale. Get a quote"], "edition columns")
    expected = ["Artificial Intelligence","SIEM","Threat Intelligence","Detection Studio","Exposure Analytics",
                "Agentic SOAR","Automated Threat Analysis","User and Entity Behavior Analytics (UEBA)"]
    need([r[0].text() for r in rows] == expected, "edition rows")
    symbols = []
    for j, row in enumerate(rows):
        for col, cell in enumerate(row[1:]):
            mark = one(cell.children(), "edition symbol").visible()
            dash = j == len(rows) - 1 and col == 0
            token = "fa-dash" if dash else "fa-check-green"
            need(mark.tag == "span" and not mark.children() and mark.classes == {"fal",token}
                 and set(mark.attrs) == {"class"} and cell.text() == mark.text() == ("" if dash else "✓"),
                 "ambiguous edition symbol")
            symbols.append(token)
    desc = [x.text() for x in page.between(soar, other, "p") if x.text()]
    need(len(desc) == 1 and desc[0].startswith("A dedicated security, orchestration, automation, and response (SOAR) solution"),
         "SOAR pricing card")
    quote = one((x for x in page.between(soar, other, "a") if x.text()=="Get a quote"), "SOAR quote")
    need(quote.attrs.get("href")=="#form","quote target")
    return [section("Enterprise Security pricing models and edition comparison",
                    [descriptions, model.text(), titles, expected, symbols], rows=len(rows)),
            section("Standalone SOAR quote option only", [desc, quote.text()])]


def ueba(page):
    product = page.named("h3", "UEBA is now a native capability within Splunk Enterprise Security")
    faq = page.named("h2", "UEBA FAQs")
    need(page.h1.index < product.index < faq.index, "UEBA context")
    def answer(question):
        title = one((n for n in page.all("div") if "card-title" in n.classes and n.text() == question),
                    "FAQ question").visible()
        need("card-title" in title.classes and title.index > faq.index, "unbound question")
        target = title.parent.attrs.get("data-target") or ""
        need(title.parent.tag == "a" and target.startswith("#collapseOne_"), "accordion link")
        panel = one((n for n in page.all("div") if n.attrs.get("id")==target[1:]),"accordion answer").visible()
        need("card-content" in panel.classes and title.parent.parent.parent is panel.parent and
             "card" in panel.parent.classes and panel.index > title.index, "unpaired answer")
        return panel
    access = answer("How do I get UEBA for Splunk Enterprise Security?")
    text = access.text()
    need(text.startswith("UEBA is included as a feature within the Splunk Enterprise Security Premier edition. "
                         "It is not available as a standalone product or as an add-on to Splunk Enterprise Security Essentials.")
         and "acquire or upgrade to the ES Premier edition" in text, "edition prerequisites")
    mode = answer("Is there a difference between UEBA for ES Premier for Cloud vs. On-premises?")
    need(mode.text().startswith("Yes, there is a difference, especially when it comes to detection availability."),
         "deployment constraints")
    prefix = ("https://help.splunk.com/en/splunk-enterprise-security-8/administer/8.6/"
              "user-and-entity-behavior-analytics/ueba-detections-in-splunk-enterprise-security/ueba-detection-reference-for-ueba-")
    targets = []
    for label, slug in (("Cloud","cloud"),("On-Premises","on-premises")):
        a = one((x for x in mode.inside("a") if x.text() == "UEBA "+label+" Detections"), "detection link").visible()
        need(a.attrs.get("href")==prefix+slug, "deployment target")
        targets.append(a.attrs["href"])
    return [section("UEBA integration and edition prerequisites", [product.text(), text]),
            section("UEBA Cloud and on-premises detection differences", [mode.text(), targets])]


def extract(url: str, raw: bytes):
    if url not in OFFERINGS and url not in TITLES:
        return None
    need(type(raw) is bytes and 0 < len(raw) <= 8 * 1024 * 1024 and b"\0" not in raw, "invalid document")
    try:
        page = Page(raw, url in TITLES)
        page.identity(url)
        if url in OFFERINGS:
            kind, sections = "marketplace", marketplace(page, url)
        elif url == COMPLIANCE:
            kind, sections = "compliance", compliance(page)
        elif url == PRICING:
            kind, sections = "pricing", pricing(page)
        else:
            kind, sections = "ueba", ueba(page)
        return dict(kind=kind, sections=sections, credit=0, accepted=False)
    except (IndexError, AttributeError, RecursionError, AssertionError) as exc:
        raise ValueError("malformed provider structure") from exc
