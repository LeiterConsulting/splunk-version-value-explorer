/* Generated from content/datasets/platform.json. Edit the JSON source, not this adapter. */
window.SPLUNK_DATA = {
  "categories": {
    "Search & AI": {
      "icon": "✦",
      "description": "Faster answers and new ways to build"
    },
    "Platform operations": {
      "icon": "⌁",
      "description": "Resilience, scale, and simpler administration"
    },
    "Data management": {
      "icon": "⇄",
      "description": "More control from ingest through archive"
    },
    "Security & compliance": {
      "icon": "◇",
      "description": "Stronger controls and modern cryptography"
    },
    "Dashboards & experience": {
      "icon": "▦",
      "description": "Clearer workflows and richer presentation"
    }
  },
  "enterprise": {
    "label": "Splunk Enterprise",
    "kind": "customer-managed upgrade",
    "latest": "10.6",
    "releases": [
      "8.1",
      "8.2",
      "9.0",
      "9.1",
      "9.2",
      "9.3",
      "9.4",
      "10.0",
      "10.2",
      "10.4",
      "10.6"
    ],
    "edges": {
      "8.1": [
        "8.2",
        "9.0"
      ],
      "8.2": [
        "9.0",
        "9.1"
      ],
      "9.0": [
        "9.1",
        "9.2"
      ],
      "9.1": [
        "9.2",
        "9.3",
        "9.4"
      ],
      "9.2": [
        "9.3",
        "9.4",
        "10.0"
      ],
      "9.3": [
        "9.4",
        "10.0"
      ],
      "9.4": [
        "10.0",
        "10.2"
      ],
      "10.0": [
        "10.2",
        "10.4",
        "10.6"
      ],
      "10.2": [
        "10.4",
        "10.6"
      ],
      "10.4": [
        "10.6"
      ]
    },
    "upgradeSource": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.4/upgrade-or-migrate-splunk-enterprise/how-to-upgrade-splunk-enterprise",
    "upgradeSources": {
      "10.4": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.4/upgrade-or-migrate-splunk-enterprise/how-to-upgrade-splunk-enterprise",
      "10.6": "https://help.splunk.com/en/splunk-enterprise/get-started/install-and-upgrade/10.6/upgrade-or-migrate-splunk-enterprise/how-to-upgrade-splunk-enterprise"
    },
    "releasesData": {
      "8.1": {
        "date": "October 2020",
        "source": "https://docs.splunk.com/Documentation/Splunk/8.1.14/ReleaseNotes/MeetSplunk",
        "features": [
          [
            "Python 3 becomes the default",
            "Platform operations",
            "Modernize app foundations",
            "Python 3 becomes the default runtime while Python 2.7 remains available for transition."
          ],
          [
            "SmartStore on Google Cloud Storage",
            "Data management",
            "Expand storage choice",
            "SmartStore adds support for GCS-backed remote object storage."
          ],
          [
            "Ingest-time lookups",
            "Data management",
            "Enrich earlier",
            "Apply lookup fields during ingestion so context is present before search time."
          ]
        ],
        "requirements": []
      },
      "8.2": {
        "date": "May 2021",
        "source": "https://docs.splunk.com/Documentation/Splunk/8.2.12/ReleaseNotes/MeetSplunk",
        "features": [
          [
            "Dashboard Studio reaches GA",
            "Dashboards & experience",
            "Tell a richer data story",
            "Create responsive, pixel-aware experiences with a modern dashboard framework."
          ],
          [
            "Python Upgrade Readiness",
            "Platform operations",
            "Reduce migration guesswork",
            "Find app and script dependencies that need attention before Python modernization."
          ],
          [
            "SmartStore adds IMDSv2",
            "Security & compliance",
            "Harden cloud metadata access",
            "Use AWS Instance Metadata Service v2 with SmartStore deployments."
          ]
        ],
        "technicalChanges": [
          {
            "component": "Inter-instance compression",
            "domain": "Protocol & connectivity",
            "changeType": "Default changed",
            "actionLevel": "Review",
            "from": "SSL compression enabled for eligible inter-instance traffic",
            "to": "HTTP compression becomes the default, except for SSL forwarding",
            "implication": "Mixed-version communications can negotiate different compression behavior, while forwarding remains an exception.",
            "action": "Validate inter-instance communications and throughput assumptions, especially where SSL forwarding or older peers remain.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.1/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.1-read-this-first"
          }
        ],
        "requirements": []
      },
      "9.0": {
        "date": "June 2022",
        "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/9.0/whats-new/welcome-to-splunk-enterprise-9.0",
        "features": [
          [
            "Ingest Actions",
            "Data management",
            "Control cost before indexing",
            "Route, filter, mask, and transform data on heavy forwarders before it reaches indexes."
          ],
          [
            "Federated Search experience",
            "Search & AI",
            "Search beyond one deployment",
            "Build federated searches with guided UI support across compatible Splunk environments."
          ],
          [
            "Configuration Change Tracker",
            "Platform operations",
            "Make change history visible",
            "Audit configuration changes and troubleshoot drift with clearer context."
          ],
          [
            "Splunk Assist",
            "Search & AI",
            "Bring cloud-powered guidance on premises",
            "Receive configuration insights and recommendations from a connected cloud service."
          ],
          [
            "SmartStore for Azure",
            "Data management",
            "Extend storage architecture",
            "Use Azure Blob Storage as a SmartStore remote object store."
          ]
        ],
        "technicalChanges": [
          {
            "component": "Python application runtime",
            "domain": "Runtime & apps",
            "changeType": "Removed",
            "actionLevel": "Review",
            "from": "Python 2 compatibility remains available",
            "to": "Python 3-compatible code is required",
            "implication": "Apps, scripted inputs, custom commands, and templates that still use Python 2 syntax can stop working.",
            "action": "Inventory Python-dependent apps and scripts, update them for Python 3, and validate them before the platform upgrade.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.0/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.0-read-this-first"
          },
          {
            "component": "KV Store",
            "domain": "Data & storage",
            "changeType": "Engine migration",
            "actionLevel": "Required",
            "from": "MongoDB 3.6 with the MMAP storage engine",
            "to": "MongoDB 4.2 with the WiredTiger storage engine",
            "implication": "KV Store collections used by apps must move to the supported database and storage-engine baseline.",
            "action": "Back up KV Store, complete the documented storage-engine and MongoDB migration, and validate dependent apps.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.0/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.0-read-this-first"
          },
          {
            "component": "Indexer file behavior",
            "domain": "Data & storage",
            "changeType": "Default changed",
            "actionLevel": "Review",
            "from": "Legacy journal compression and tsidx writing defaults",
            "to": "zstd journal compression and tsidx writing level 3 by default",
            "implication": "Newly written index artifacts use updated storage and search-performance optimizations.",
            "action": "Benchmark representative indexing and search workloads and account for mixed-version behavior during staged upgrades.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.1/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.1-read-this-first"
          },
          {
            "component": "Deployment server client floor",
            "domain": "Protocol & connectivity",
            "changeType": "Compatibility floor",
            "actionLevel": "Review",
            "from": "Deployment clients earlier than 7.0 can remain connected",
            "to": "Version 7.0 or later is required with the hardened 9.0 deployment server",
            "implication": "Older deployment clients can lose communication after the deployment-server security change.",
            "action": "Identify clients earlier than 7.0, upgrade them, and review whether the deployment server must be isolated before upgrading.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.0/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.0-read-this-first"
          }
        ],
        "requirements": [
          [
            "Migrate the KV Store engine",
            "Splunk Enterprise 9.0 moves KV Store from MongoDB 3.6 to 4.2. Complete the documented migration and validate apps that depend on KV Store.",
            "Plan",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.0/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.0-read-this-first",
            true
          ]
        ]
      },
      "9.1": {
        "date": "June 2023",
        "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/9.1/whats-new/welcome-to-splunk-enterprise-9.1",
        "features": [
          [
            "Search-head rolling upgrades",
            "Platform operations",
            "Protect search availability",
            "Automate rolling upgrades across a search head cluster with less manual orchestration."
          ],
          [
            "Parallel reduce",
            "Search & AI",
            "Accelerate high-cardinality work",
            "Distribute qualifying reduce-phase processing to improve demanding searches."
          ],
          [
            "Live preview for Ingest Actions",
            "Data management",
            "Validate before routing",
            "See the impact of rules on sample data before applying them."
          ],
          [
            "Cluster-wide search history",
            "Search & AI",
            "Keep work visible across nodes",
            "Access search history across search head cluster members."
          ],
          [
            "Redesigned home experience",
            "Dashboards & experience",
            "Reach work faster",
            "Navigate apps, recent objects, and learning resources from a cleaner starting point."
          ]
        ],
        "technicalChanges": [
          {
            "component": "Older jQuery libraries",
            "domain": "Runtime & apps",
            "changeType": "Restricted",
            "actionLevel": "Review",
            "from": "Older libraries remain broadly available",
            "to": "Libraries older than jQuery 3.5 are restricted by default",
            "implication": "Classic dashboards and custom apps that depend on older jQuery behavior can fail unless remediated or temporarily re-enabled.",
            "action": "Run the jQuery Upgrade Readiness checks and migrate app JavaScript to supported APIs.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.1/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.1-read-this-first"
          },
          {
            "component": "Windows Event Collector input",
            "domain": "Data & storage",
            "changeType": "Configuration added",
            "actionLevel": "Review",
            "from": "Event format inferred from the destination log name",
            "to": "The expected subscription format can be set with wec_event_format",
            "implication": "Subscriptions using RenderedText outside the conventional ForwardedEvents naming pattern can otherwise be parsed incorrectly.",
            "action": "Review Windows Event Collector subscriptions and explicitly set the format where destination naming does not convey it.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.2/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.2-read-this-first"
          },
          {
            "component": "Linux Universal Forwarder account",
            "domain": "Host & operations",
            "changeType": "Default changed",
            "actionLevel": "Review",
            "from": "New installations commonly use the splunk account",
            "to": "The installer creates a least-privileged splunkfwd account",
            "implication": "File ownership, protected-log access, service control, and deployment automation can depend on the operating-system identity.",
            "action": "Validate permissions and installation automation for new or rebuilt Linux forwarders.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.2/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.2-read-this-first"
          }
        ],
        "requirements": [
          [
            "Set UTF-8 before upgrading non-UTF-8 hosts",
            "An upgrade to 9.1 can fail—or leave Splunk Web blank—when the operating system does not use UTF-8. Apply Splunk's documented PYTHONUTF8 workaround before the upgrade.",
            "Blocker",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.1/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.1-read-this-first",
            true
          ],
          [
            "Test older deployment clients",
            "A 9.1 deployment server can have communication problems with deployment clients earlier than 7.0. Review topology and client versions before upgrading the server.",
            "Test",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.1/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.1-read-this-first",
            true
          ],
          [
            "Test apps against jQuery 3.5",
            "Older jQuery libraries are restricted by default. Review custom apps and dashboards for compatibility before production rollout.",
            "Test",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.1/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.1-read-this-first",
            true
          ]
        ]
      },
      "9.2": {
        "date": "January 2024",
        "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/9.2/whats-new/welcome-to-splunk-enterprise-9.2",
        "features": [
          [
            "Deployment server clustering",
            "Platform operations",
            "Remove a management bottleneck",
            "Add high availability and scale to deployment-server operations."
          ],
          [
            "HTTP Event Collector output",
            "Data management",
            "Route data more flexibly",
            "Send data from a heavy forwarder through HTTP Event Collector output."
          ],
          [
            "Operating-system trust store",
            "Security & compliance",
            "Simplify certificate governance",
            "Use trusted CA certificates supplied by the host operating system."
          ],
          [
            "Dashboard conversion report",
            "Dashboards & experience",
            "Plan modernization",
            "Identify Simple XML elements that need attention when moving to Dashboard Studio."
          ],
          [
            "Broader Ingest Actions scale",
            "Data management",
            "Apply policy at higher volume",
            "Scale Ingest Actions across large heavy-forwarder estates."
          ]
        ],
        "technicalChanges": [
          {
            "component": "Deployment server architecture",
            "domain": "Host & operations",
            "changeType": "Architecture changed",
            "actionLevel": "Review",
            "from": "Pre-9.2 deployment-server implementation",
            "to": "Redesigned deployment-server architecture and upgrade conversion",
            "implication": "Upgrades that cross 9.2 automatically apply architectural changes intended to improve performance and manageability.",
            "action": "Follow the pre-9.2 deployment-server upgrade procedure and validate client deployment after conversion.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.2/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.2-read-this-first"
          }
        ],
        "requirements": []
      },
      "9.3": {
        "date": "July 2024",
        "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/9.3/whats-new/welcome-to-splunk-enterprise-9.3",
        "features": [
          [
            "Indexer-cluster rolling upgrades",
            "Platform operations",
            "Keep data flowing through change",
            "Automate rolling upgrades for indexer clusters while preserving service continuity."
          ],
          [
            "Field filters",
            "Security & compliance",
            "Limit sensitive field exposure",
            "Apply search-time field restrictions for eligible roles and workflows."
          ],
          [
            "Usage-aware rebalancing",
            "Platform operations",
            "Balance storage more intelligently",
            "Rebalance indexer data using storage usage for more even utilization."
          ],
          [
            "Scheduled PDF and PNG export",
            "Dashboards & experience",
            "Deliver insight in familiar formats",
            "Schedule Dashboard Studio exports for offline distribution."
          ],
          [
            "Python 3.9 becomes default",
            "Platform operations",
            "Refresh the runtime baseline",
            "Move the embedded Python default to 3.9 for apps and integrations."
          ]
        ],
        "technicalChanges": [
          {
            "component": "Python application runtime",
            "domain": "Runtime & apps",
            "changeType": "Default changed",
            "actionLevel": "Review",
            "from": "Python 3.7 is the default interpreter",
            "to": "Python 3.9 is the default interpreter",
            "implication": "Private and third-party apps can expose library, syntax, or packaging assumptions tied to the older interpreter.",
            "action": "Update apps and add-ons to supported versions and test Python-dependent extensions with Python 3.9.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.3/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.3-read-this-first"
          }
        ],
        "requirements": [
          [
            "Validate field-filter roles",
            "Earlier role-based field filters are replaced by field filters in 9.3. Review rules and commands affected by field filtering before using it in production.",
            "Validate",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.3/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.3-read-this-first",
            true
          ]
        ]
      },
      "9.4": {
        "date": "December 2024",
        "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/9.4/whats-new/welcome-to-splunk-enterprise-9.4",
        "features": [
          [
            "Agent Management",
            "Platform operations",
            "Operate forwarders from one view",
            "Use a dedicated interface to manage supported agent estates and deployment activity."
          ],
          [
            "KV Store 7",
            "Platform operations",
            "Strengthen app-state services",
            "Adopt the newer KV Store engine with an automated migration path."
          ],
          [
            "SPL2-based applications",
            "Search & AI",
            "Build for the next search language",
            "Run applications designed around SPL2 pipelines and modules."
          ],
          [
            "Persistent queues for S2S",
            "Data management",
            "Increase delivery resilience",
            "Buffer Splunk-to-Splunk traffic through interruptions."
          ],
          [
            "Oversized lookup quarantine",
            "Platform operations",
            "Protect cluster stability",
            "Prevent oversized lookups from disrupting search head cluster replication."
          ]
        ],
        "technicalChanges": [
          {
            "component": "October 21 Enterprise security advisories",
            "domain": "Security & maintenance",
            "changeType": "Definitive advisories published",
            "actionLevel": "Review",
            "from": "The October 14 advance notice named 9.4.16 without CVE or affected-version detail",
            "to": "SVD-2026-1007, -1008 and -1009 publish the October 21 vulnerability, hardening and third-party package fixes; 9.4.16 is the fixed 9.4 version",
            "implication": "The definitive advisories establish affected versions and a Critical 9.9 hardening issue. They apply to customer-managed Splunk Enterprise and do not establish Splunk Cloud rollout, entitlement, region or authorization.",
            "action": "Upgrade maintained 9.4 deployments to 9.4.16 or later and review all three October 21 advisories for applicable component and package remediation.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1007"
          },
          {
            "component": "October 21 Enterprise security hardening",
            "domain": "Security & maintenance",
            "changeType": "Hardening fix published",
            "actionLevel": "Review",
            "from": "Splunk Enterprise 9.4.0 through 9.4.15",
            "to": "9.4.16 or later",
            "implication": "SVD-2026-1008 rates the disclosed hardening issue Critical, CVSS 9.9. This customer-managed Enterprise floor does not establish Cloud service remediation.",
            "action": "Upgrade maintained 9.4 deployments to 9.4.16 or later and retain the advisory in the security review record.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1008"
          },
          {
            "component": "October 21 Enterprise third-party package fixes",
            "domain": "Security & maintenance",
            "changeType": "Packages updated",
            "actionLevel": "Review",
            "from": "Splunk Enterprise 9.4.0 through 9.4.15",
            "to": "9.4.16 or later with the SVD-2026-1009 package updates",
            "implication": "The package advisory has component-specific applicability; it is not evidence for Cloud rollout or an independently installed package outside the listed Enterprise distribution.",
            "action": "Upgrade the affected Enterprise package and verify the advisory's applicable dependency rows in the deployment inventory.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1009"
          },
          {
            "component": "Enterprise 9.4 October security floor",
            "domain": "Security & maintenance",
            "changeType": "Minimum fixed version established",
            "actionLevel": "Required",
            "from": "Splunk Enterprise 9.4.0 through 9.4.15",
            "to": "9.4.16 is the October 21 fixed version",
            "implication": "The October 21 Enterprise advisories supersede the earlier 9.4.15 floor and include vulnerability-, hardening- and package-specific remediation. Selecting the 9.4 line alone does not establish a safe patch.",
            "action": "Upgrade maintained 9.4 deployments to 9.4.16 or later, review SVD-2026-1007, -1008 and -1009, and validate the exact maintenance build before rollout.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1007"
          },
          {
            "component": "KV Store",
            "domain": "Data & storage",
            "changeType": "Engine upgrade",
            "actionLevel": "Required",
            "from": "MongoDB 4.2 or later",
            "to": "MongoDB 7.0 becomes the preferred and automatically upgraded engine",
            "implication": "The newer engine changes the supported host baseline and the database version used for app collections.",
            "action": "Back up KV Store, ensure the existing engine is at least 4.2, verify host processor support, and validate collections after migration.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.4-read-this-first"
          },
          {
            "component": "Processor instruction baseline",
            "domain": "Host & operations",
            "changeType": "Compatibility floor",
            "actionLevel": "Required",
            "from": "Older x86-64 processors may remain usable",
            "to": "AVX, SSE4.2, and AES-NI support is required for the KV Store 7 baseline",
            "implication": "Unsupported processors can prevent Splunk Enterprise from running or cause an upgrade to fail.",
            "action": "Verify every physical and virtual host exposes the required CPU instructions before scheduling the upgrade.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.4-read-this-first"
          },
          {
            "component": "Older jQuery controls",
            "domain": "Runtime & apps",
            "changeType": "Removed",
            "actionLevel": "Review",
            "from": "Admins can temporarily re-enable older jQuery libraries",
            "to": "Older-library controls and the Internal Library Settings page are removed",
            "implication": "The self-service compatibility escape hatch for older app and dashboard JavaScript is no longer available.",
            "action": "Remediate apps and dashboards that use unsupported or hot-linked libraries before upgrading.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.4-read-this-first"
          },
          {
            "component": "Sidecar configuration",
            "domain": "Host & operations",
            "changeType": "Runtime behavior",
            "actionLevel": "Review",
            "from": "web.conf and restmap.conf are treated as externally controlled static files",
            "to": "Splunk sidecars can update both files dynamically under system/local",
            "implication": "Configuration-management tools that automatically revert these writes can trigger instability or restart loops.",
            "action": "Allow Splunk-managed portions of these files to change asynchronously and test configuration-management reconciliation.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.4-read-this-first"
          }
        ],
        "requirements": [
          [
            "Reach the October 21 9.4 security floor",
            "Splunk identifies 9.4.0 through 9.4.15 as affected and 9.4.16 as the fixed version. Upgrade to 9.4.16 or later and complete the applicable vulnerability, hardening and third-party package remediation in SVD-2026-1007, -1008 and -1009.",
            "Blocker",
            "https://advisory.splunk.com/advisories/SVD-2026-1007",
            true
          ],
          [
            "Confirm CPU instruction support",
            "Hosts require AVX, SSE4.2, and AES-NI processor support. Verify every target host—not only a representative node.",
            "Blocker",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.4-read-this-first",
            true
          ],
          [
            "Account for sidecar configuration",
            "New sidecar processes can write web.conf and restmap.conf under system/local. Configuration-management tools that revert those changes can cause instability or restart loops.",
            "Plan",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/9.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-9.4-read-this-first",
            true
          ]
        ]
      },
      "10.0": {
        "date": "July 2025",
        "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.0/whats-new/welcome-to-splunk-enterprise-10.0",
        "features": [
          [
            "Edge Processor",
            "Data management",
            "Shape data closer to its source",
            "Centrally author pipelines that filter, mask, transform, and route data at the edge."
          ],
          [
            "FIPS 140-3 and mutual TLS",
            "Security & compliance",
            "Raise the cryptographic baseline",
            "Use stronger validated cryptography and mutual authentication patterns."
          ],
          [
            "OpenTelemetry collectors",
            "Data management",
            "Bring in open-standard telemetry",
            "Manage supported OTel collection paths alongside Splunk data flows."
          ],
          [
            "Fine-grained knowledge permissions",
            "Security & compliance",
            "Delegate access more precisely",
            "Apply more granular control to shared knowledge objects."
          ],
          [
            "Audit Trail dashboards",
            "Dashboards & experience",
            "See administrative activity",
            "Explore security and platform audit events through purpose-built dashboards."
          ]
        ],
        "technicalChanges": [
          {
            "component": "October 21 Enterprise security advisories",
            "domain": "Security & maintenance",
            "changeType": "Definitive advisories published",
            "actionLevel": "Review",
            "from": "The October 14 advance notice named 10.0.11 without CVE or affected-version detail",
            "to": "SVD-2026-1007, -1008 and -1009 publish the October 21 vulnerability, hardening and third-party package fixes; 10.0.11 is the fixed 10.0 version",
            "implication": "The definitive advisories establish affected versions and a Critical 9.9 hardening issue. They apply to customer-managed Splunk Enterprise and do not establish Splunk Cloud rollout, entitlement, region or authorization.",
            "action": "Upgrade maintained 10.0 deployments to 10.0.11 or later; if Edge Processor package downloads are used, prepare existing instances, enable package-download authentication and restart Splunk Enterprise after upgrade. Review all three advisories for other applicable remediation.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1007"
          },
          {
            "component": "October 21 Enterprise security hardening",
            "domain": "Security & maintenance",
            "changeType": "Hardening fix published",
            "actionLevel": "Review",
            "from": "Splunk Enterprise 10.0.0 through 10.0.10",
            "to": "10.0.11 or later",
            "implication": "SVD-2026-1008 rates the disclosed hardening issue Critical, CVSS 9.9. This customer-managed Enterprise floor does not establish Cloud service remediation.",
            "action": "Upgrade maintained 10.0 deployments to 10.0.11 or later and retain the advisory in the security review record.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1008"
          },
          {
            "component": "October 21 Enterprise third-party package fixes",
            "domain": "Security & maintenance",
            "changeType": "Packages updated",
            "actionLevel": "Review",
            "from": "Splunk Enterprise 10.0.0 through 10.0.10",
            "to": "10.0.11 or later with the SVD-2026-1009 package updates",
            "implication": "The package advisory has component-specific applicability; it is not evidence for Cloud rollout or an independently installed package outside the listed Enterprise distribution.",
            "action": "Upgrade the affected Enterprise package and verify the advisory's applicable dependency rows in the deployment inventory.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1009"
          },
          {
            "component": "Enterprise 10.0 October security floor",
            "domain": "Security & maintenance",
            "changeType": "Minimum fixed version established",
            "actionLevel": "Required",
            "from": "Splunk Enterprise 10.0.0 through 10.0.10",
            "to": "10.0.11 is the October 21 fixed version",
            "implication": "The October 21 Enterprise advisories supersede the earlier 10.0.10 floor and include vulnerability-, hardening- and package-specific remediation.",
            "action": "Upgrade maintained 10.0 deployments to 10.0.11 or later, review SVD-2026-1007, -1008 and -1009, and complete the named component configuration and restart steps.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1007"
          },
          {
            "component": "Python application runtime",
            "domain": "Runtime & apps",
            "changeType": "Removed",
            "actionLevel": "Review",
            "from": "Python 3.7 remains supported alongside the newer default",
            "to": "Python 3.7 support is removed; Python 3.9 is the default interpreter",
            "implication": "Apps and add-ons tied to Python 3.7 can break even when they previously worked on a 9.x release.",
            "action": "Confirm every Python-dependent app and integration supports Python 3.9 before upgrading.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.0/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.0-read-this-first"
          },
          {
            "component": "FIPS cryptographic module",
            "domain": "Security & cryptography",
            "changeType": "Baseline added",
            "actionLevel": "Review",
            "from": "Existing FIPS 140-2 deployment baseline",
            "to": "A FIPS 140-3-compliant module is available through a documented migration path",
            "implication": "FIPS-mode deployments have module-specific prerequisites and sequencing rather than a transparent in-place switch.",
            "action": "Use Splunk's dedicated FIPS-mode upgrade and migration procedure and validate every participating component.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.0/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.0-read-this-first"
          },
          {
            "component": "Legacy TLS protocols",
            "domain": "Security & cryptography",
            "changeType": "Deprecated",
            "actionLevel": "Review",
            "from": "SSLv3 and TLS 1.0/1.1 remain supported",
            "to": "Legacy protocols remain available but are deprecated and generate warnings",
            "implication": "Existing endpoints may still connect, but the deployment is on a path toward mandatory TLS 1.2 or later.",
            "action": "Inventory every Splunk-to-Splunk and integration endpoint and begin certificate and protocol modernization before 10.4.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.0/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.0-read-this-first"
          }
        ],
        "requirements": [
          [
            "Reach Enterprise 10.0.11 for the October 21 advisories",
            "Splunk identifies 10.0.0 through 10.0.10 as affected. Upgrade to 10.0.11 or later and complete applicable component-specific remediation, including the documented Edge Processor package-download authentication and restart sequence when that path is used.",
            "Blocker",
            "https://advisory.splunk.com/advisories/SVD-2026-1007",
            true
          ],
          [
            "Move Python 3.7 dependencies to 3.9",
            "Python 3.7 support is removed in 10.0. Confirm that apps and add-ons using Python work with the 3.9 interpreter before upgrading.",
            "Blocker",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.0/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.0-read-this-first",
            true
          ],
          [
            "Replace Hadoop Data Roll",
            "Hadoop Data Roll is no longer supported and is turned off by default. Plan another archive destination for aged index data.",
            "Plan",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.0/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.0-read-this-first",
            true
          ],
          [
            "Test OpenSSL 3 compatibility",
            "Review custom apps, certificates, and integrations for the OpenSSL 3 baseline and updated cryptographic defaults.",
            "Test",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.0/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.0-read-this-first",
            true
          ]
        ]
      },
      "10.2": {
        "date": "January 2026",
        "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.2/whats-new/welcome-to-splunk-enterprise-10.2",
        "features": [
          [
            "SPL2 in Search",
            "Search & AI",
            "Create reusable search logic",
            "Use SPL2 pipelines, functions, and modules in supported Search experiences."
          ],
          [
            "AI Assistant for SPL",
            "Search & AI",
            "Shorten the path from question to search",
            "Translate natural-language intent into SPL and receive guided explanations."
          ],
          [
            "Parquet from Edge Processor",
            "Data management",
            "Open new downstream analytics paths",
            "Route supported data from edge pipelines into Parquet-based destinations."
          ],
          [
            "OAuth 2.0 expansion",
            "Security & compliance",
            "Use modern delegated access",
            "Apply OAuth-based authentication across more supported interfaces."
          ],
          [
            "Field filters become the default",
            "Security & compliance",
            "Operationalize least privilege",
            "Enable field filters by default and extend their behavior to accelerated searches."
          ]
        ],
        "technicalChanges": [
          {
            "component": "October 21 Enterprise security advisories",
            "domain": "Security & maintenance",
            "changeType": "Definitive advisories published",
            "actionLevel": "Review",
            "from": "The October 14 advance notice named 10.2.8 without CVE or affected-version detail",
            "to": "SVD-2026-1007, -1008 and -1009 publish the October 21 vulnerability, hardening and third-party package fixes; 10.2.8 is the fixed 10.2 version",
            "implication": "The definitive advisories establish affected versions and a Critical 9.9 hardening issue. They apply to customer-managed Splunk Enterprise and do not establish Splunk Cloud rollout, entitlement, region or authorization.",
            "action": "Upgrade maintained 10.2 deployments to 10.2.8 or later; if Edge Processor package downloads are used, prepare existing instances, enable package-download authentication and restart Splunk Enterprise after upgrade. Review all three advisories for other applicable remediation.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1007"
          },
          {
            "component": "October 21 Enterprise security hardening",
            "domain": "Security & maintenance",
            "changeType": "Hardening fix published",
            "actionLevel": "Review",
            "from": "Splunk Enterprise 10.2.0 through 10.2.7",
            "to": "10.2.8 or later",
            "implication": "SVD-2026-1008 rates the disclosed hardening issue Critical, CVSS 9.9. This customer-managed Enterprise floor does not establish Cloud service remediation.",
            "action": "Upgrade maintained 10.2 deployments to 10.2.8 or later and retain the advisory in the security review record.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1008"
          },
          {
            "component": "October 21 Enterprise third-party package fixes",
            "domain": "Security & maintenance",
            "changeType": "Packages updated",
            "actionLevel": "Review",
            "from": "Splunk Enterprise 10.2.0 through 10.2.7",
            "to": "10.2.8 or later with the SVD-2026-1009 package updates",
            "implication": "The package advisory has component-specific applicability; it is not evidence for Cloud rollout or an independently installed package outside the listed Enterprise distribution.",
            "action": "Upgrade the affected Enterprise package and verify the advisory's applicable dependency rows in the deployment inventory.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1009"
          },
          {
            "component": "Enterprise 10.2 October security floor",
            "domain": "Security & maintenance",
            "changeType": "Minimum fixed version established",
            "actionLevel": "Required",
            "from": "Splunk Enterprise 10.2.0 through 10.2.7",
            "to": "10.2.8 is the October 21 fixed version",
            "implication": "The October 21 Enterprise advisories supersede the earlier 10.2.7 floor and include vulnerability-, hardening- and package-specific remediation.",
            "action": "Upgrade maintained 10.2 deployments to 10.2.8 or later, review SVD-2026-1007, -1008 and -1009, and complete the named component configuration and restart steps.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1007"
          },
          {
            "component": "Python runtimes",
            "domain": "Runtime & apps",
            "changeType": "Runtime added",
            "actionLevel": "Review",
            "from": "Python 3.9 handles platform and Splunk Web functions",
            "to": "Splunk Web uses Python 3.13; splunkd keeps Python 3.9 by default with Python 3.13 opt-in",
            "implication": "The Web runtime and the application-extension runtime no longer have one simple version label.",
            "action": "Test Splunk Web integrations separately and use Splunk's Python compatibility guidance before opting splunkd extensions into 3.13.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.2/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.2-read-this-first"
          },
          {
            "component": "Embedded Node.js runtime",
            "domain": "Runtime & apps",
            "changeType": "Removed",
            "actionLevel": "Review",
            "from": "A deprecated Node.js runtime is bundled with Splunk Enterprise",
            "to": "The bundled Node.js runtime is removed",
            "implication": "Apps that assume Node.js is supplied by the platform will no longer run.",
            "action": "Identify Node.js-dependent apps and redesign them or package a supported application-owned runtime.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.2/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.2-read-this-first"
          },
          {
            "component": "Unix service identity",
            "domain": "Host & operations",
            "changeType": "Default restricted",
            "actionLevel": "Review",
            "from": "Splunk Enterprise can start as root by default",
            "to": "Running as root is blocked by default",
            "implication": "Startup, file ownership, privileged ports, boot integration, and scripted administration can depend on the service identity.",
            "action": "Move to a least-privileged service account and validate file access, ports, startup, and operational automation.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.2/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.2-read-this-first"
          },
          {
            "component": "Fishbucket checkpoint store",
            "domain": "Data & storage",
            "changeType": "Backend replaced",
            "actionLevel": "Awareness",
            "from": "Legacy Fishbucket database backend",
            "to": "A more reliable checkpoint backend writes new file-monitoring state",
            "implication": "The upgrade is automatic, but an unsupported downgrade can lose newer checkpoints and re-ingest data.",
            "action": "No migration is required; preserve recovery planning and avoid treating a downgrade as a supported rollback.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.2/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.2-read-this-first"
          },
          {
            "component": "Edge Processor host baseline",
            "domain": "Host & operations",
            "changeType": "Compatibility floor",
            "actionLevel": "Review",
            "from": "Older Linux distributions may host Edge Processor",
            "to": "Security updates require a currently supported Linux distribution",
            "implication": "Unsupported Edge Processor hosts can crash after the control plane upgrade and cause data loss.",
            "action": "Upgrade every affected management and Edge Processor host operating system before moving the control plane to 10.2.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.2/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.2-read-this-first"
          }
        ],
        "requirements": [
          [
            "Reach Enterprise 10.2.8 for the October 21 advisories",
            "Splunk identifies 10.2.0 through 10.2.7 as affected. Upgrade to 10.2.8 or later and complete applicable component-specific remediation, including the documented Edge Processor package-download authentication and restart sequence when that path is used.",
            "Blocker",
            "https://advisory.splunk.com/advisories/SVD-2026-1007",
            true
          ],
          [
            "Replace embedded Node.js dependencies",
            "The embedded Node.js runtime is removed. Apps that require Node.js must ship their own runtime or be redesigned.",
            "Blocker",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.2/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.2-read-this-first",
            true
          ],
          [
            "Review service identity and Edge Processor hosts",
            "Splunk no longer runs as root by default. Unsupported Linux versions can also make Edge Processor crash and cause data loss; validate service accounts, file access, and every edge node.",
            "Blocker",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.2/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.2-read-this-first",
            true
          ],
          [
            "Check federated provider names",
            "Federated provider names become case-insensitive. Resolve names that differ only by capitalization.",
            "Test",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.2/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.2-read-this-first",
            true
          ]
        ]
      },
      "10.4": {
        "date": "May 2026",
        "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.4/whats-new/welcome-to-splunk-enterprise-10.4",
        "features": [
          [
            "Post-quantum cryptography",
            "Security & compliance",
            "Prepare protected traffic for the future",
            "Use supported algorithms aligned to FIPS 203, 204, and 205 alongside TLS 1.3."
          ],
          [
            "Configuration validation API",
            "Platform operations",
            "Catch defects before rollout",
            "Programmatically validate configuration changes earlier in the delivery lifecycle."
          ],
          [
            "Indexing and replication split",
            "Platform operations",
            "Scale cluster work independently",
            "Separate indexing and replication responsibilities to improve architectural flexibility."
          ],
          [
            "Modern navigation reaches GA",
            "Dashboards & experience",
            "Reduce friction across workflows",
            "Use a refreshed navigation model designed around faster access to work."
          ],
          [
            "Topology API",
            "Platform operations",
            "Automate infrastructure awareness",
            "Query deployment topology to power operations, inventory, and orchestration."
          ],
          [
            "Dashboard Studio framework",
            "Dashboards & experience",
            "Build more expressive experiences",
            "Add custom visualizations, improved token management, network graphs, and accelerated lines."
          ],
          [
            "Bulk data movement",
            "Data management",
            "Move indexed data with less manual work",
            "Orchestrate supported bulk data movement between locations."
          ],
          [
            "HTTP/2 and targeted federation",
            "Search & AI",
            "Connect and search more efficiently",
            "Use newer transport and more selective targeting for federated workflows."
          ]
        ],
        "technicalChanges": [
          {
            "component": "October 21 Enterprise security advisories",
            "domain": "Security & maintenance",
            "changeType": "Definitive advisories published",
            "actionLevel": "Review",
            "from": "The October 14 advance notice named 10.4.4 without CVE or affected-version detail",
            "to": "SVD-2026-1007, -1008 and -1009 publish the October 21 vulnerability, hardening and third-party package fixes; 10.4.4 is the fixed 10.4 version",
            "implication": "The definitive advisories establish affected versions and a Critical 9.9 hardening issue. They apply to customer-managed Splunk Enterprise and do not establish Splunk Cloud rollout, entitlement, region or authorization.",
            "action": "Upgrade maintained 10.4 deployments to 10.4.4 or later; if Edge Processor package downloads are used, prepare existing instances, enable package-download authentication and restart Splunk Enterprise after upgrade. Review all three advisories for other applicable remediation.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1007"
          },
          {
            "component": "October 21 Enterprise security hardening",
            "domain": "Security & maintenance",
            "changeType": "Hardening fix published",
            "actionLevel": "Review",
            "from": "Splunk Enterprise 10.4.0 through 10.4.3",
            "to": "10.4.4 or later",
            "implication": "SVD-2026-1008 rates the disclosed hardening issue Critical, CVSS 9.9. This customer-managed Enterprise floor does not establish Cloud service remediation.",
            "action": "Upgrade maintained 10.4 deployments to 10.4.4 or later and retain the advisory in the security review record.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1008"
          },
          {
            "component": "October 21 Enterprise third-party package fixes",
            "domain": "Security & maintenance",
            "changeType": "Packages updated",
            "actionLevel": "Review",
            "from": "Splunk Enterprise 10.4.0 through 10.4.3",
            "to": "10.4.4 or later with the SVD-2026-1009 package updates",
            "implication": "The package advisory has component-specific applicability; it is not evidence for Cloud rollout or an independently installed package outside the listed Enterprise distribution.",
            "action": "Upgrade the affected Enterprise package and verify the advisory's applicable dependency rows in the deployment inventory.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1009"
          },
          {
            "component": "Enterprise 10.4 October security floor",
            "domain": "Security & maintenance",
            "changeType": "Minimum fixed version established",
            "actionLevel": "Required",
            "from": "Splunk Enterprise 10.4.0 through 10.4.3",
            "to": "10.4.4 is the October 21 advisory-specific fixed version",
            "implication": "SVD-2026-1007 lists Enterprise 10.4.0 through 10.4.3 as affected. Check the individual advisory conditions for your deployment.",
            "action": "For SVD-2026-1007, review Enterprise 10.4.4 or a later applicable maintenance release. Check the remediation steps for each affected component.",
            "source": "https://advisory.splunk.com/advisories/SVD-2026-1007"
          },
          {
            "component": "Enterprise 10.4 maintenance target",
            "domain": "Platform operations",
            "changeType": "Maintenance target updated",
            "actionLevel": "Required",
            "from": "Splunk Enterprise 10.4.2",
            "to": "Splunk lists Enterprise 10.4.6 (build 9074c80013a8) in its download catalog as checked December 8, 2026. Version 10.4.4 remains the October 21 advisory-specific floor.",
            "implication": "The October 21 advisory SVD-2026-1007 covers Enterprise 10.4.0 through 10.4.3. Check its applicability to your deployment before selecting a maintenance release.",
            "action": "Check for a newer applicable 10.4 patch, validate the exact Enterprise package, apps and receiving requirements, and complete the applicable October advisory actions. Assess Universal Forwarder updates separately in the Forwarder guide.",
            "source": "https://www.splunk.com/en_us/download/previous-releases.html",
            "supportingSource": "https://advisory.splunk.com/advisories/SVD-2026-1007"
          },
          {
            "component": "Python application runtime",
            "domain": "Runtime & apps",
            "changeType": "Default changed",
            "actionLevel": "Review",
            "from": "splunkd uses Python 3.9 by default with Python 3.13 opt-in; Splunk Web already uses Python 3.13",
            "to": "Python 3.13 becomes the default interpreter with Python 3.9 available as a fallback",
            "implication": "Private apps, custom search commands, REST endpoints, scripted or modular inputs, and packaged libraries can expose Python-version assumptions when the default changes.",
            "action": "Inventory Python-dependent extensions, confirm supported app releases, and test representative workflows with the 3.13 default before production rollout.",
            "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.4/whats-new/welcome-to-splunk-enterprise-10.4"
          },
          {
            "component": "Legacy TLS protocols",
            "domain": "Security & cryptography",
            "changeType": "Conflicting guidance",
            "actionLevel": "Required",
            "from": "TLS 1.0 and 1.1 are deprecated but available",
            "to": "The 10.4 upgrade notice says support was removed. The 10.4 configuration guide describes a temporary opt-in.",
            "implication": "The two 10.4 documents disagree. Do not rely on the legacy option or apply this interpretation to another release.",
            "action": "Move every endpoint to TLS 1.2 or later and validate the complete trust path before upgrading.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.4-read-this-first",
            "supportingSource": "https://help.splunk.com/en/splunk-enterprise/administer/manage-users-and-security/10.4/secure-splunk-platform-communications-with-transport-layer-security-certificates/configure-tls-protocol-version-support-for-secure-connections-between-splunk-platform-instances"
          },
          {
            "component": "Certificate signatures",
            "domain": "Security & cryptography",
            "changeType": "Removed",
            "actionLevel": "Review",
            "from": "SHA-1-signed certificates are deprecated",
            "to": "SHA-1 certificate signatures are rejected; SHA-256 or stronger is required",
            "implication": "Internal and external connections can fail even when the protocol version itself is acceptable.",
            "action": "Inventory and reissue SHA-1-signed certificates, then validate trust chains and mutual-authentication paths.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.4-read-this-first"
          },
          {
            "component": "KV Store binaries",
            "domain": "Data & storage",
            "changeType": "Removed",
            "actionLevel": "Required",
            "from": "Install media retains older MongoDB engine binaries",
            "to": "Unsupported MongoDB binaries are removed; engine 7 or later is required",
            "implication": "A deployment still using an older KV Store engine cannot rely on the 10.4 package to perform that older transition.",
            "action": "Upgrade KV Store to MongoDB engine 7 or later and verify app collections before starting the 10.4 upgrade.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.4-read-this-first"
          },
          {
            "component": "KV Store database engine",
            "domain": "Data & storage",
            "changeType": "Engine upgrade",
            "actionLevel": "Review",
            "from": "MongoDB 7 is the supported pre-upgrade KV Store baseline",
            "to": "MongoDB 8.0, upgraded automatically from a supported 10.x path",
            "implication": "MongoDB 4.x and 6.x cannot move directly to the 10.4 engine, so older deployments need a supported bridge release and a validated KV Store backup.",
            "action": "Reach the documented MongoDB 7 floor before 10.4, retain a validated KV Store backup, and verify app collections after the automatic engine upgrade.",
            "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.4/whats-new/welcome-to-splunk-enterprise-10.4"
          },
          {
            "component": "KV Store TLS configuration",
            "domain": "Security & cryptography",
            "changeType": "Precedence changed",
            "actionLevel": "Review",
            "from": "Overlapping kvstore settings can be ignored in favor of sslConfig",
            "to": "TLS settings in the kvstore stanza take precedence",
            "implication": "Conflicting protocol settings can produce unexpected KV Store connection failures after the upgrade.",
            "action": "Compare both server.conf stanzas and remove unused or conflicting TLS settings before upgrading.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.4-read-this-first"
          },
          {
            "component": "Windows service identity",
            "domain": "Host & operations",
            "changeType": "Privilege removed",
            "actionLevel": "Review",
            "from": "Splunk Enterprise can run under an administrator-level account",
            "to": "Local service or non-administrator domain accounts are required",
            "implication": "The installer can reconfigure a local-system deployment or halt when a domain service account remains an administrator.",
            "action": "Choose and validate the target service account, file permissions, service control, and domain policy before upgrading.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.4-read-this-first"
          },
          {
            "component": "jQuery application baseline",
            "domain": "Runtime & apps",
            "changeType": "Removed",
            "actionLevel": "Review",
            "from": "jQuery 2 compatibility artifacts can remain",
            "to": "jQuery 2, related feature flags, and the quarantine framework are removed",
            "implication": "Apps that hotlink jQuery 2 or depend on version-specific APIs no longer function.",
            "action": "Run AppInspect, migrate classic dashboards where required, and move custom JavaScript to jQuery 3-compatible APIs.",
            "source": "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.4-read-this-first"
          }
        ],
        "requirements": [
          [
            "Apply the October 21 10.4 security remediation",
            "Splunk identifies 10.4.0 through 10.4.3 as affected and 10.4.4 as the fixed version. Upgrade to 10.4.4 or later and complete applicable component-specific remediation, including the documented Edge Processor package-download authentication and restart sequence when that path is used.",
            "Blocker",
            "https://advisory.splunk.com/advisories/SVD-2026-1007",
            true
          ],
          [
            "Target Enterprise 10.4.4",
            "SVD-2026-1007 lists Enterprise 10.4.0 through 10.4.3 as affected and 10.4.4 as the fixed release for this branch. Review later maintenance releases separately.",
            "Blocker",
            "https://advisory.splunk.com/advisories/SVD-2026-1007",
            true
          ],
          [
            "Reach KV Store 7 before upgrading",
            "All deployments must use KV Store 7. Complete the migration and verify app collections before moving to 10.4.",
            "Blocker",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.4-read-this-first",
            true
          ],
          [
            "Modernize TLS and certificates",
            "TLS 1.0/1.1 and SHA-1-signed certificates are removed. Inventory every internal and external connection and replace incompatible endpoints.",
            "Blocker",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.4-read-this-first",
            true
          ],
          [
            "Move away from privileged services",
            "Root and administrator service identities are no longer supported. Confirm file ownership, ports, boot configuration, and service accounts.",
            "Blocker",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.4-read-this-first",
            true
          ],
          [
            "Validate apps and classic dashboards",
            "Run AppInspect, remove jQuery 2 dependencies, and plan migration for classic Simple XML dashboards affected by current lifecycle guidance.",
            "Test",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.4-read-this-first",
            true
          ],
          [
            "Review dashboard refresh permissions",
            "The auto_refresh_dashboards capability governs automatic dashboard refresh. Confirm roles retain intended behavior.",
            "Validate",
            "https://help.splunk.com/en/splunk-enterprise/administer/install-and-upgrade/10.4/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.4-read-this-first",
            true
          ]
        ]
      },
      "10.6": {
        "date": "September 30, 2026",
        "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.6/whats-new/welcome-to-splunk-enterprise-10.6",
        "features": [
          [
            "Cohosted PostgreSQL KV Store",
            "Platform operations",
            "Modernize application state",
            "Begin the documented transition from MongoDB-backed KV Store to a cohosted PostgreSQL architecture."
          ],
          [
            "$8 encrypted-secret format",
            "Security & compliance",
            "Modernize stored-secret encryption",
            "New encryptions use $8$; existing $7$ secrets remain readable and require explicit re-encryption to migrate."
          ],
          [
            "Federated Search verification",
            "Search & AI",
            "Reduce remote-provider surprises",
            "Validate provider versions and connectivity with stronger preflight checks."
          ],
          [
            "Four-segment version identifiers",
            "Platform operations",
            "Represent maintenance builds precisely",
            "Accommodate the new four-segment version format in inventory, automation, and policy logic."
          ],
          [
            "Universal Forwarder 10.6 certification",
            "Data management",
            "Plan current forwarder packages",
            "Use the newly certified Universal Forwarder line after validating its distinct upgrade, OS, and receiver evidence."
          ]
        ],
        "technicalChanges": [
          {
            "component": "Enterprise 10.6 upgrade route",
            "domain": "Platform operations",
            "changeType": "Route evidence published",
            "actionLevel": "Review",
            "from": "The versioned page did not expose an explicit 10.6 upgrade-path table",
            "to": "The published table names supported 10.6 paths from 9.4.x, 10.0.x, 10.2.x and 10.4.x",
            "implication": "Enterprise and Heavy Forwarder planning can use the documented release-line edges, while exact maintenance, app, OS, topology and receiver checks remain separate.",
            "action": "Use 10.0.x or 10.2.x as the first step from 9.4.x; 10.0.x, 10.2.x and 10.4.x can then move to 10.6.x as listed. Validate exact maintenance releases before execution.",
            "source": "https://help.splunk.com/en/splunk-enterprise/get-started/install-and-upgrade/10.6/upgrade-or-migrate-splunk-enterprise/how-to-upgrade-splunk-enterprise"
          },
          {
            "component": "KV Store database engine",
            "domain": "Data & storage",
            "changeType": "Architecture transition",
            "actionLevel": "Required",
            "from": "MongoDB-backed KV Store",
            "to": "Cohosted PostgreSQL KV Store begins in 10.6",
            "implication": "Migration starts automatically unless postponed. KV Store writes are impaired during migration; the current guide requires ITSI 5.0.x and lower to postpone and separately describes degraded premium-app functionality during migration. ES incompatibility remains a separate matrix warning.",
            "action": "Verify KV Store 7.0+, more than 50% free disk space, healthy cluster and parallel backup. For ITSI 5.0.x and lower, set postgresMigrateOnStartup=false before upgrading and verify every member; also retain the separate ES matrix warning.",
            "source": "https://help.splunk.com/en/data-management/splunk-enterprise-admin-manual/10.6/administer-the-app-key-value-store/upgrade-to-a-cohosted-kv-store",
            "verified": "2026-10-17"
          },
          {
            "component": "KV Store source-version prerequisite",
            "domain": "Data & storage",
            "changeType": "Conflicting source-version guidance",
            "actionLevel": "Required",
            "from": "The general Enterprise 10.6 upgrade table lists a direct path from 10.0.x",
            "to": "The KV Store guide requires Enterprise 10.2 or higher first when starting at 10.0 or lower",
            "implication": "General release-line upgrade support does not settle the KV Store prerequisite. The two published instructions differ for a direct 10.0-to-10.6 move with KV Store.",
            "action": "For KV Store deployments starting at 10.0 or lower, use the documented 10.2-or-higher bridge and verify KV Store 7.0+; retain the general table separately and seek authoritative scope clarification before relying on its direct 10.0 path.",
            "source": "https://help.splunk.com/en/data-management/splunk-enterprise-admin-manual/10.6/administer-the-app-key-value-store/upgrade-the-kv-store-server-version",
            "verified": "2026-10-12"
          },
          {
            "component": "Legacy TLS protocols",
            "domain": "Security & cryptography",
            "changeType": "Removed",
            "actionLevel": "Required",
            "from": "Earlier documentation differs on removal versus temporary enablement",
            "to": "Enterprise 10.6 READ THIS FIRST says the temporary TLS 1.0/1.1 option was removed",
            "implication": "The versioned 10.6 TLS configuration guide still documents the earlier switch. The published instructions conflict. Plan the upgrade without relying on the legacy override.",
            "action": "Validate TLS 1.2 or 1.3 on each inter-Splunk connection before upgrading. Resolve any legacy dependency with Splunk before proceeding.",
            "source": "https://help.splunk.com/en/splunk-enterprise/get-started/install-and-upgrade/10.6/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.6-read-this-first",
            "supportingSource": "https://help.splunk.com/en/splunk-enterprise/administer/manage-users-and-security/10.6/secure-splunk-platform-communications-with-transport-layer-security-certificates/configure-tls-protocol-version-support-for-secure-connections-between-splunk-platform-instances"
          },
          {
            "component": "Federated Search provider floor",
            "domain": "Search & federation",
            "changeType": "Minimum version raised",
            "actionLevel": "Required",
            "from": "Remote providers can run older Enterprise release lines",
            "to": "Remote Splunk Enterprise providers must be 10.4 or later",
            "implication": "A 10.6 search head cannot rely on older remote providers for a supported federated-search topology.",
            "action": "Inventory every remote provider and upgrade any provider below 10.4 before moving the federated-search head to 10.6.",
            "source": "https://help.splunk.com/en/splunk-enterprise/get-started/install-and-upgrade/10.6/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.6-read-this-first"
          },
          {
            "component": "Public TLS certificate EKU",
            "domain": "Security & cryptography",
            "changeType": "Issuer practice changed",
            "actionLevel": "Required",
            "from": "Some public certificates include both serverAuth and clientAuth EKUs",
            "to": "Public issuers are expected to stop issuing dual-use certificates by March 1, 2027",
            "implication": "Using a server-only public certificate for mutual TLS or KV Store client authentication can cause service disruption after renewal.",
            "action": "Inventory certificates by component. Keep Splunk Web certificates serverAuth-only and use a suitable private PKI or client-auth chain for mutual-TLS and KV Store component certificates.",
            "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.6/known-issues-for-this-release/third-party-certificate-authorities-cease-issuing-certificates-with-serverauth-and-clientauth-eku-extensions"
          },
          {
            "component": "Release version format",
            "domain": "Platform operations",
            "changeType": "Identifier changed",
            "actionLevel": "Review",
            "from": "Three-segment release identifiers",
            "to": "Four-segment release identifiers can be published",
            "implication": "Strict parsers, deployment rules, CMDB fields, and comparison scripts can reject or misorder valid releases.",
            "action": "Test version parsing and ordering in automation, deployment tooling, reports, and asset inventories.",
            "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.6/whats-new/welcome-to-splunk-enterprise-10.6"
          },
          {
            "component": "Classic dashboard custom visualizations",
            "domain": "Dashboards & experience",
            "changeType": "Deprecated",
            "actionLevel": "Review",
            "from": "Supported custom visualizations in Classic dashboards",
            "to": "Custom Visualizations support in Classic dashboards is deprecated",
            "implication": "Existing dashboards are not described as removed in 10.6, but new investment increases future migration risk.",
            "action": "Inventory affected Classic dashboards and plan supported replacements without treating deprecation as immediate removal.",
            "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.6/deprecated-features/deprecated-and-removed-in-version-10.6"
          },
          {
            "component": "ES cohosted KV Store boundary",
            "domain": "Data & storage",
            "changeType": "Patch-qualified compatibility",
            "actionLevel": "Required",
            "from": "The platform pairing alone does not establish database-engine compatibility",
            "to": "Enterprise 10.6.0 lists ES 8.4.1, 8.5.1, 8.7.x and 8.8. ES 8.7 and lower cannot use cohosted KV Store 1.0. Splunk excludes 10.6.1 and 10.6.2. The matrix gives no separate ruling for 10.6.1.0 or 10.6.1.1.",
            "implication": "The three-segment 10.6.1 and 10.6.2 values name maintenance releases. No patch exception is listed. Hold packages such as 10.6.1.1 and 10.6.2.5 unless Splunk confirms support. ES 8.6 is absent from the 10.6.0 row.",
            "action": "Before the platform upgrade, check the host package and ES version. Retain postponement for ES 8.7 and lower. Stop if migration has already started or the current engine is unknown.",
            "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/compatibility-matrix/splunk-products-version-compatibility/splunk-products-version-compatibility-matrix",
            "supportingSource": "https://help.splunk.com/en/splunk-enterprise/administer/admin-manual/10.6/administer-the-app-key-value-store/upgrade-to-a-cohosted-kv-store"
          },
          {
            "component": "Enterprise 10.6 maintenance release",
            "domain": "Platform operations",
            "changeType": "Maintenance release published",
            "actionLevel": "Review",
            "from": "Enterprise 10.6 initial release on September 30, 2026",
            "to": "Enterprise 10.6.1 released October 16, 2026",
            "implication": "The dated release-note statement identifies 10.6.1, not the distinct four-segment 10.6.1.1 download. It does not establish a universal security floor, Cloud rollout or a new upgrade edge.",
            "action": "Match the exact package identifier to its release, fixed and known-issue evidence before deployment; retain the existing 10.6 line-level prerequisites.",
            "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.6/whats-new/welcome-to-splunk-enterprise-10.6",
            "verified": "2026-10-20"
          },
          {
            "component": "Enterprise 10.6 current maintenance release",
            "domain": "Platform operations",
            "changeType": "Maintenance release published",
            "actionLevel": "Review",
            "from": "Enterprise 10.6.1 released October 16, 2026",
            "to": "Enterprise 10.6.2 released November 19, 2026",
            "implication": "This November milestone does not date a four-segment package, set a universal security floor, change upgrade routes or establish Cloud rollout.",
            "action": "Review the exact package's fixed and known issues before selecting it. Retain the existing KV Store, premium-app, OS, certificate and receiver prerequisites; a newer release statement does not clear them.",
            "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.6/whats-new/welcome-to-splunk-enterprise-10.6",
            "verified": "2026-11-21",
            "displayName": "Enterprise 10.6.2 maintenance history"
          },
          {
            "component": "10.6.2 forwarding fix",
            "domain": "Platform operations",
            "changeType": "Fixed issue",
            "actionLevel": "Review",
            "from": "A TCP output pipeline could block with acknowledgments enabled.",
            "to": "Enterprise 10.6.2 lists a fix for TCP output blockage with useACK enabled.",
            "implication": "Splunk lists SPL-312665, SPL-312663 and SPL-312664 together in the 10.6.2 fixed-issues table. Version Compass confirmed these three rows on November 24, 2026, at 2:28 p.m. Eastern. A later check that day could read the article heading only.",
            "action": "Confirm the installed Enterprise package when evaluating the fix. Universal Forwarder and Splunk Cloud packages have separate release guidance.",
            "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.6/fixed-issues/fixed-issues/splunk-enterprise-10.6.2-fixed-issues",
            "verified": "2026-11-24"
          },
          {
            "component": "10.6.2 Windows Python SSL",
            "domain": "Platform operations",
            "changeType": "Known issue",
            "actionLevel": "Review",
            "from": "Windows installations using the bundled Python runtime.",
            "to": "Enterprise 10.6.2 lists a Windows issue affecting SSL in bundled Python 3.9.",
            "implication": "Splunk lists SPL-313522 for an ASN.1 decoding error with OpenSSL 3 on Windows. Version Compass last confirmed this row on November 24, 2026, at 2:28 p.m. Eastern. A later check that day could read the article heading only.",
            "action": "Review this issue for Windows workloads that use the bundled runtime before selecting the patch.",
            "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.6/known-issues-for-this-release/known-issues/splunk-enterprise-10.6.2-known-issues",
            "verified": "2026-11-24"
          }
        ],
        "requirements": [
          [
            "Prepare or postpone the automatic KV Store transition",
            "Verify KV Store 7.0+, more than 50% free disk space, healthy cluster and parallel backup. The current KV guide requires ITSI 5.0.x and lower to postpone. Preserve the separate ES matrix warning and source discrepancy; verify every cluster member before migration.",
            "Blocker",
            "https://help.splunk.com/en/data-management/splunk-enterprise-admin-manual/10.6/administer-the-app-key-value-store/upgrade-to-a-cohosted-kv-store",
            true
          ],
          [
            "Reconcile the KV Store source-version floor",
            "The general upgrade table lists 10.0.x to 10.6.x directly, but KV Store guidance requires 10.2 or higher first for 10.0 or lower. For a deployment using KV Store, follow that prerequisite and verify KV Store 7.0+; the scope conflict remains unresolved.",
            "Blocker",
            "https://help.splunk.com/en/data-management/splunk-enterprise-admin-manual/10.6/administer-the-app-key-value-store/upgrade-the-kv-store-server-version",
            true
          ],
          [
            "Migrate inter-Splunk connections to TLS 1.2+",
            "READ THIS FIRST says the temporary option was removed; the versioned TLS configuration guide still documents it. Validate TLS 1.2 or 1.3 on every component connection before upgrading and plan without relying on the override.",
            "Blocker",
            "https://help.splunk.com/en/splunk-enterprise/get-started/install-and-upgrade/10.6/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.6-read-this-first",
            true
          ],
          [
            "Raise Federated Search providers to 10.4+",
            "Inventory all remote providers and resolve any release below the documented minimum before upgrading the search head.",
            "Blocker",
            "https://help.splunk.com/en/splunk-enterprise/get-started/install-and-upgrade/10.6/upgrade-or-migrate-splunk-enterprise/about-upgrading-to-10.6-read-this-first",
            true
          ],
          [
            "Audit certificate EKUs by component",
            "Separate serverAuth-only web certificates from client-auth and mutual-TLS certificate requirements before public-CA renewal practices change.",
            "Blocker",
            "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.6/known-issues-for-this-release/third-party-certificate-authorities-cease-issuing-certificates-with-serverauth-and-clientauth-eku-extensions",
            true
          ],
          [
            "Validate apps, add-ons, and version parsers",
            "Confirm exact 10.6 compatibility for every deployed extension and test automation against four-segment release identifiers.",
            "Test",
            "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.6/whats-new/welcome-to-splunk-enterprise-10.6",
            true
          ],
          [
            "Retain the ES cohosted KV Store warning",
            "Enterprise 10.6.0 lists ES 8.8. Splunk excludes 10.6.1 and 10.6.2. The matrix gives no separate ruling for 10.6.1.0 or 10.6.1.1. No patch exception is listed. Hold packages such as 10.6.1.1 and 10.6.2.5 unless Splunk confirms support. Check the current KV Store engine. ES 8.7 and lower cannot use cohosted KV Store 1.0.",
            "Blocker",
            "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/compatibility-matrix/splunk-products-version-compatibility/splunk-products-version-compatibility-matrix",
            true
          ],
          [
            "Match the exact Enterprise maintenance package",
            "As of November 24, 2026, the Enterprise download page lists 10.6.2.5 build b07ce3b48d58. Match the operating system and architecture on the package. The November 19 release-note date applies to 10.6.2. Earlier packages include 10.6.1.1 build b2ae2962645c and 10.6.0.5 build 86587d4e3b27.",
            "Review",
            "https://www.splunk.com/en_us/download/splunk-enterprise.html?locale=en_us",
            false
          ],
          [
            "Resolve the 10.6.1 fixed-issue retrieval gap",
            "The exact 10.6.1 fixed-issues page was retrieved on October 20, but no issue rows were available in the retrieved body. Do not interpret the gap as zero issues, a complete fix list or security clearance.",
            "Review",
            "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.6/fixed-issues/fixed-issues/splunk-enterprise-10.6.1-fixed-issues",
            false
          ],
          [
            "Plan for ES 8.8 migration impact",
            "The default cohosted KV Store migration can degrade ES 8.8 functionality. Plan the engine transition separately from the ES application migration. On an existing self-managed 10.6 host, confirm retention obligations first. If reduction is unsafe, hold the upgrade. Only if permitted, reduce the mc_incidents collection size and plan an extended maintenance window before upgrading ES to 8.8.",
            "Blocker",
            "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.8/splunk-enterprise-security-release-notes/limitations",
            true
          ]
        ]
      }
    },
    "coverageUpdate": {
      "detail": "This guide covers upgrade routes through Enterprise 10.6. Splunk released 10.6.3 on December 23, 2026. The separate 10.9 line, released December 18, is outside these routes. Confirm the exact build, compatibility and issue list before selecting a package.",
      "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.6/whats-new/welcome-to-splunk-enterprise-10.6",
      "related": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/release-notes/10.9/whats-new/welcome-to-splunk-enterprise-10.9",
      "section": "10.6.3 and 10.9 release milestones only"
    }
  },
  "cloud": {
    "label": "Splunk Cloud Platform",
    "kind": "Splunk-managed release",
    "latest": "10.8",
    "releases": [
      "9.2.2406",
      "9.3.2408",
      "10.0.2503",
      "10.1.2507",
      "10.2.2510",
      "10.4.2604",
      "10.5.2605",
      "10.6",
      "10.7",
      "10.8"
    ],
    "releasesData": {
      "9.2.2406": {
        "date": "2024",
        "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/9.2.2406/splunk-cloud-platform-release-notes/whats-new",
        "features": [
          [
            "Federated metric indexes",
            "Search & AI",
            "Analyze metrics across boundaries",
            "Search supported metric indexes through federated connections."
          ],
          [
            "Dashboard Studio tabs",
            "Dashboards & experience",
            "Organize dense experiences",
            "Group related dashboard content into navigable tabs."
          ],
          [
            "IPv6 administration",
            "Platform operations",
            "Support modern network estates",
            "Use expanded IPv6 controls for supported administrative access."
          ]
        ],
        "requirements": []
      },
      "9.3.2408": {
        "date": "2024",
        "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/9.3.2408/splunk-cloud-platform-release-notes/whats-new",
        "features": [
          [
            "Amazon Security Lake federation",
            "Search & AI",
            "Investigate without copying first",
            "Use Federated Analytics to reach supported Amazon Security Lake data."
          ],
          [
            "SPL2 app development",
            "Search & AI",
            "Start building modular search experiences",
            "Develop compatible apps using early SPL2 capabilities."
          ],
          [
            "CloudTrail catalog automation",
            "Data management",
            "Reduce federation setup work",
            "Use AWS Glue automation for supported CloudTrail datasets."
          ],
          [
            "Search-head resilience",
            "Platform operations",
            "Improve continuity",
            "Benefit from platform enhancements for search head cluster resilience."
          ]
        ],
        "requirements": []
      },
      "10.0.2503": {
        "date": "2025",
        "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.0.2503/splunk-cloud-platform-release-notes/whats-new",
        "features": [
          [
            "Email domain controls",
            "Security & compliance",
            "Govern outbound sharing",
            "Constrain scheduled email delivery to approved domains."
          ],
          [
            "Field-filter processing improvements",
            "Security & compliance",
            "Enforce data visibility more consistently",
            "Refine how field filters interact with the search pipeline."
          ],
          [
            "API modernization",
            "Platform operations",
            "Move integrations to a current contract",
            "Adopt Search API v2 as v1 becomes disabled by default."
          ]
        ],
        "technicalChanges": [
          {
            "component": "Search REST API",
            "domain": "API & integrations",
            "changeType": "Default changed",
            "actionLevel": "Review",
            "from": "Search API version 1 is enabled",
            "to": "Search API version 1 is disabled by default; version 2 is the current contract",
            "implication": "External clients that still call the older API can fail when the new default reaches the stack.",
            "action": "Inventory API consumers, migrate them to version 2, and validate authentication, request, and response handling.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.0.2503/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Federated saved-search naming",
            "domain": "API & integrations",
            "changeType": "Namespace changed",
            "actionLevel": "Review",
            "from": "Local saved searches can use the federated: prefix",
            "to": "The prefix can conflict with federated-search naming behavior",
            "implication": "Existing knowledge objects can resolve differently or collide with the platform namespace.",
            "action": "Find locally defined saved searches using the prefix, rename them where necessary, and retest dependent content.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.0.2503/splunk-cloud-platform-release-notes/whats-new"
          }
        ],
        "requirements": [
          [
            "Move Search API clients to v2",
            "Search API v1 is disabled by default. Inventory integrations and validate them against API v2.",
            "Test",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.0.2503/splunk-cloud-platform-release-notes/whats-new",
            true
          ],
          [
            "Check federated saved-search names",
            "Local saved searches beginning with “federated:” can conflict with updated naming behavior.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.0.2503/splunk-cloud-platform-release-notes/whats-new",
            true
          ]
        ]
      },
      "10.1.2507": {
        "date": "2025",
        "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.1.2507/splunk-cloud-platform-release-notes/whats-new",
        "features": [
          [
            "Field filters by default",
            "Security & compliance",
            "Advance least-privilege search",
            "Use field filters by default, including expanded accelerated-search support."
          ],
          [
            "Audit Trail v2",
            "Platform operations",
            "Normalize audit visibility",
            "Work with JSON-formatted, CIM-aligned administrative audit events."
          ],
          [
            "AI Assistant maturation",
            "Search & AI",
            "Build and understand SPL faster",
            "Use updated natural-language search guidance through the supported app."
          ],
          [
            "Password network allow list",
            "Security & compliance",
            "Constrain credential use",
            "Limit password authentication to approved networks."
          ]
        ],
        "technicalChanges": [
          {
            "component": "Field filters",
            "domain": "Permissions & security",
            "changeType": "Default changed",
            "actionLevel": "Review",
            "from": "Field filters require deliberate enablement",
            "to": "Field filters are enabled by default with broader accelerated-search behavior",
            "implication": "Search commands, data models, and security applications can interact differently with protected fields.",
            "action": "Review restricted commands, protected-field rules, accelerated searches, and dependent premium applications.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.1.2507/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Audit Trail events",
            "domain": "Data contracts",
            "changeType": "Schema modernized",
            "actionLevel": "Review",
            "from": "Legacy administrative audit-event representation",
            "to": "JSON-formatted, Common Information Model-aligned Audit Trail v2 events",
            "implication": "Detections, reports, and downstream consumers can depend on field names or event shape.",
            "action": "Validate searches, alerts, dashboards, and exports that consume administrative audit data.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.1.2507/splunk-cloud-platform-release-notes/whats-new"
          }
        ],
        "requirements": [
          [
            "Align the AI Assistant app",
            "AI Assistant in Search requires a supported app version; release 1.3.2 or later is cited for this platform line.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.1.2507/splunk-cloud-platform-release-notes/whats-new",
            false
          ]
        ]
      },
      "10.2.2510": {
        "date": "2025",
        "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.2.2510/splunk-cloud-platform-release-notes/whats-new",
        "features": [
          [
            "SPL2 search experiences",
            "Search & AI",
            "Compose reusable data pipelines",
            "Use supported SPL2 functionality in Search and Dashboard Studio."
          ],
          [
            "Azure data access expansion",
            "Data management",
            "Reach more cloud data in place",
            "Extend Dynamic Data Active Archive capabilities to supported Azure data."
          ],
          [
            "Targeted app installation",
            "Platform operations",
            "Reduce app rollout scope",
            "Install compatible apps onto selected Victoria Experience search heads."
          ],
          [
            "TLS sidecar verification",
            "Security & compliance",
            "Strengthen service-to-service trust",
            "Apply additional verification to platform sidecar connections."
          ]
        ],
        "technicalChanges": [
          {
            "component": "Federated provider names",
            "domain": "API & integrations",
            "changeType": "Matching changed",
            "actionLevel": "Review",
            "from": "Provider names are case-sensitive",
            "to": "Provider names are case-insensitive",
            "implication": "Providers whose names differ only by capitalization can collide under the new matching behavior.",
            "action": "Resolve case-only duplicates and test federated searches and automation that references provider names.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.2.2510/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Platform sidecar trust",
            "domain": "Permissions & security",
            "changeType": "Verification strengthened",
            "actionLevel": "Awareness",
            "from": "Earlier service-to-service verification baseline",
            "to": "Additional TLS verification protects platform sidecar connections",
            "implication": "The managed service gains a stronger internal trust posture without exposing backend component administration to customers.",
            "action": "No routine platform action is expected; validate customer-managed integrations separately when release guidance identifies them.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.2.2510/splunk-cloud-platform-release-notes/whats-new"
          }
        ],
        "requirements": [
          [
            "Check federated provider names",
            "Provider names become case-insensitive. Resolve any names that differ only by capitalization.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.2.2510/splunk-cloud-platform-release-notes/whats-new",
            true
          ]
        ]
      },
      "10.4.2604": {
        "date": "2026",
        "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.4.2604/splunk-cloud-platform-release-notes/whats-new",
        "features": [
          [
            "Dashboard Studio framework",
            "Dashboards & experience",
            "Create richer operational views",
            "Use custom visualizations, token management, network graphs, and accelerated line charts."
          ],
          [
            "AI Canvas beta",
            "Search & AI",
            "Explore investigations visually",
            "For customers accepted into the beta and through its onboarding requirements, compose AI-assisted analytical workflows on a connected canvas."
          ],
          [
            "Modern navigation reaches GA",
            "Dashboards & experience",
            "Move through the platform faster",
            "Use a production-ready navigation experience centered on common work."
          ],
          [
            "Azure data self-service",
            "Data management",
            "Activate remote data sooner",
            "Extend Dynamic Data Self-Storage workflows to supported Azure storage."
          ],
          [
            "Unified federation",
            "Search & AI",
            "Simplify cross-environment access",
            "Use a more consistent foundation for supported federated data sources."
          ]
        ],
        "technicalChanges": [
          {
            "component": "Certificate signatures",
            "domain": "Permissions & security",
            "changeType": "Removed",
            "actionLevel": "Review",
            "from": "SHA-1-signed certificates can remain in applicable trust paths",
            "to": "SHA-1 certificate signatures are removed from supported trust paths",
            "implication": "Private integrations can fail when their certificate chain still uses SHA-1.",
            "action": "Reissue affected certificates with SHA-256 or stronger signatures and validate integration trust chains.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.4.2604/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Dashboard auto-refresh authorization",
            "domain": "Permissions & security",
            "changeType": "Capability required",
            "actionLevel": "Review",
            "from": "Eligible dashboard viewers can receive automatic refresh without a dedicated capability",
            "to": "Non-administrator viewers need auto_refresh_dashboards",
            "implication": "Operational dashboards can stop refreshing for roles that do not receive the new capability.",
            "action": "Identify auto-refresh dashboards and grant the capability only to intended roles before validating behavior.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.4.2604/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Legacy TLS protocols",
            "domain": "Security & cryptography",
            "changeType": "Default disabled",
            "actionLevel": "Review",
            "from": "TLS 1.0 and 1.1 remain enabled for applicable connections",
            "to": "TLS 1.0 and 1.1 are disabled by default but remain available for documented migration use",
            "implication": "Customer-managed integrations that still negotiate only a legacy protocol can fail when the managed release reaches the stack.",
            "action": "Inventory integration endpoints, move them to TLS 1.2 or later, and use the release communication to validate timing for the affected stack.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.4.2604/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Python application runtime",
            "domain": "Apps & experience",
            "changeType": "Default changed",
            "actionLevel": "Review",
            "from": "Python 3.9 is the default interpreter",
            "to": "Python 3.13 becomes the default interpreter with Python 3.9 available as a fallback",
            "implication": "Private apps and integrations with Python-version assumptions can behave differently even though Splunk manages the platform release.",
            "action": "Confirm Cloud-compatible app versions and test private Python extensions against the 3.13 default for the scheduled stack release.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.4.2604/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Cloud 10.4 maintenance build",
            "domain": "Cloud operations",
            "changeType": "Maintenance release published",
            "actionLevel": "Review",
            "from": "Cloud 10.4.2604.14",
            "to": "The Cloud maintenance feed lists 10.4.2604.15, published October 12, 2026",
            "implication": "The maintenance build fixes Universal Forwarder package shutdown during upgrade and lists additional indexer, SAML, authentication-observability, and Google Cloud KMS corrections. Publication does not prove that a selected stack has received the build or that every listed issue applies to it.",
            "action": "Confirm the selected stack's exact four-segment version before relying on a 10.4.2604.15 fix, then retest the affected workflow after rollout.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information"
          },
          {
            "component": "Cloud 10.4.2604.18 maintenance patch",
            "domain": "Cloud operations",
            "changeType": "Maintenance release published",
            "actionLevel": "Review",
            "from": "Cloud 10.4.2604.15, published October 12, remains a distinct maintenance build.",
            "to": "The Cloud maintenance feed lists 10.4.2604.18, published November 6, 2026.",
            "implication": "The exact 10.4.2604.18 row lists three preliminary Medium security fixes. Its listed fixes include SPL-314840 for mass app uninstall, SPL-316497 for RFS bundle replication timing, and SPL-316559 for stale KV Store configuration. The SPL-314840 description references Enterprise 10.4.2 and UF clients. This Cloud row leaves selected-stack rollout and customer-managed Enterprise or Forwarder package applicability unestablished.",
            "action": "Confirm the stack runs 10.4.2604.18 before relying on these fixes. Check the applicable app distribution and KV Store workflows. Use Splunk Product Security for definitive advisory scope.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information#10.4.2604.18-0",
            "verified": "2026-11-12"
          }
        ],
        "requirements": [
          [
            "Replace SHA-1 certificates",
            "SHA-1-signed certificates are removed from supported trust paths. Confirm private integrations use modern signatures.",
            "Blocker",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.4.2604/splunk-cloud-platform-release-notes/whats-new",
            true
          ],
          [
            "Review automatic refresh roles",
            "Automatic dashboard refresh now requires the auto_refresh_dashboards capability. Confirm intended roles retain this behavior after the release.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.4.2604/splunk-cloud-platform-release-notes/whats-new",
            true
          ],
          [
            "Treat AI Canvas as beta-only",
            "The app can be deployed but is inaccessible by default. Only customers participating in the beta and completing its onboarding requirements can use it.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.4.2604/splunk-cloud-platform-release-notes/whats-new",
            false
          ],
          [
            "Modernize legacy-protocol integrations",
            "TLS 1.0 and 1.1 are disabled by default for this Cloud line. Move customer-managed integration endpoints to TLS 1.2 or later before the scheduled stack release.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.4.2604/splunk-cloud-platform-release-notes/whats-new",
            true
          ],
          [
            "Confirm Cloud 10.4.2604.15 before relying on its fixes",
            "The maintenance feed lists 10.4.2604.15 and its fixed issues, but Cloud rollout remains Splunk-managed and stack-specific. Verify the exact four-segment stack version and reproduce the affected Universal Forwarder or platform workflow before closing an issue based on this release.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information",
            false
          ]
        ]
      },
      "10.5.2605": {
        "date": "2026",
        "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.5.2605/splunk-cloud-platform-release-notes/whats-new",
        "features": [
          [
            "Machine Data Lake",
            "Data management",
            "Expand the economics of data retention",
            "Use an integrated lake-oriented tier for supported machine-data workflows."
          ],
          [
            "Federation expands",
            "Search & AI",
            "Query more data where it lives",
            "Extend supported federated access across Snowflake, Azure, Databricks, and self-storage sources."
          ],
          [
            "Catalog experience",
            "Data management",
            "Discover distributed data faster",
            "Browse and understand eligible datasets through a centralized catalog."
          ],
          [
            "OAuth 2.1 with PKCE",
            "Security & compliance",
            "Modernize user authorization",
            "Use current authorization patterns with Proof Key for Code Exchange."
          ],
          [
            "OpenAPI configuration management",
            "Platform operations",
            "Automate changes against a defined contract",
            "Build supported configuration workflows from an OpenAPI-described interface."
          ],
          [
            "Targeted app installation on Victoria Experience",
            "Platform operations",
            "Control where apps land",
            "Deploy supported apps to selected search heads where the documented cloud-provider, stack-version, and role prerequisites are met."
          ],
          [
            "Fine-grained field extraction access",
            "Security & compliance",
            "Delegate knowledge creation safely",
            "Separate field-extraction privileges with more precise access controls."
          ],
          [
            "Cisco Cloud Control integration (Controlled Availability)",
            "Search & AI",
            "Connect a broader AI operations experience",
            "For enrolled customers, integrate supported Splunk workflows with Cisco Cloud Control and AI Canvas within the documented Controlled Availability scope."
          ]
        ],
        "technicalChanges": [
          {
            "component": "OAuth authorization",
            "domain": "API & integrations",
            "changeType": "Protocol added",
            "actionLevel": "Review",
            "from": "Earlier OAuth client patterns",
            "to": "OAuth 2.1 authorization with Proof Key for Code Exchange is available",
            "implication": "Interactive integrations can adopt a more current authorization flow with stronger protection for authorization codes.",
            "action": "Review supported client patterns and plan migration for applications that benefit from the newer flow.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.5.2605/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Configuration management interface",
            "domain": "API & integrations",
            "changeType": "API contract added",
            "actionLevel": "Awareness",
            "from": "Configuration automation depends on feature-specific interfaces",
            "to": "An OpenAPI-described configuration-management interface is available",
            "implication": "Automation can be built against a discoverable and defined interface rather than undocumented implementation details.",
            "action": "Evaluate the supported API surface for repeatable configuration workflows and keep automation within documented contracts.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.5.2605/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Scheduled-search frequency",
            "domain": "Workload controls",
            "changeType": "Controlled Availability policy added",
            "actionLevel": "Review",
            "from": "Scheduling frequency is not constrained by the new minimum-interval policy",
            "to": "Where the Controlled Availability feature is enabled, minimum schedule intervals can be set by role or trigger action",
            "implication": "The control is not universally available. On an enabled stack, aggressive saved-search schedules can be governed, but critical workflows can also be delayed if limits are applied without inventory.",
            "action": "Confirm feature availability with Splunk, inventory high-frequency searches, and validate service-level expectations before enabling or tightening interval limits.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.5.2605/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Cloud 10.5.2605.17 maintenance patch",
            "domain": "Managed-service maintenance",
            "changeType": "Patch published",
            "actionLevel": "Review",
            "from": "Cloud 10.5.2605.16 remains a separate maintenance build.",
            "to": "Cloud 10.5.2605.17 was published November 12, 2026.",
            "implication": "The row lists preliminary security counts of one High and one Medium. Selected fixes include SPL-313132 for host names missing from a certificate-authority alert, SPL-320054 for recurring Blackbox Exporter Web authentication errors, and SPL-321107 for KVService collection-cache preparation. Selected-stack rollout and customer-managed Enterprise or Forwarder package applicability remain unestablished.",
            "action": "Check the selected stack build before relying on the alert, Web authentication or KVService changes. Use definitive Splunk Product Security advisories for security applicability.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information#10.5.2605.17-0",
            "verified": "2026-11-13"
          },
          {
            "component": "Cloud 10.5.2605.16 maintenance patch",
            "domain": "Managed-service maintenance",
            "changeType": "Patch published",
            "actionLevel": "Review",
            "from": "Cloud 10.5.2605.15 remains the October 28 Canadian time-zone correction",
            "to": "Cloud 10.5.2605.16 was published November 6, 2026",
            "implication": "The exact row lists SPL-319852 for REST SPL serialization, SPL-318579 for longer-than-expected holds under high disk pressure, and SPL-319572 for a false clock warning and possible session deletion during a slow sweep. The row provides no preliminary security counts. Publication leaves selected-stack rollout and customer-managed Enterprise or Forwarder package applicability unestablished.",
            "action": "Check the selected stack’s full build and validate the relevant REST, disk-pressure or session behavior before relying on a fix. Use the exact advisory and affected-build list for security applicability.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information#10.5.2605.16-0",
            "verified": "2026-11-12"
          },
          {
            "component": "Cloud 10.5 maintenance build",
            "domain": "Managed-service maintenance",
            "changeType": "Patch published",
            "actionLevel": "Review",
            "from": "Cloud 10.5.2605.14, published October 27, lists the preceding tstats source-field fix",
            "to": "Cloud 10.5.2605.15 was published October 28, 2026",
            "implication": "The 10.5.2605.15 row lists SPL-319104 for missing Canadian time-zone options; the preceding 10.5.2605.14 row remains the exact source for SPL-274754. Publication does not prove that a selected stack has received either build or that a customer-managed Enterprise or Forwarder package has the same fix.",
            "action": "Confirm the selected stack's exact four-segment build and reproduce the affected time-zone workflow before relying on the new fix. Keep the tstats fix scoped to 10.5.2605.14 or a verified superseding build; do not transfer either row to customer-managed packages.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information",
            "verified": "2026-11-01"
          }
        ],
        "requirements": [
          [
            "Validate targeted-app prerequisites",
            "Targeted app installation on Victoria Experience requires sc_admin. The documented minimum is 10.2.2510 on AWS and 10.5.2605.0 on GCP or Azure; confirm the actual cloud provider and stack before relying on the feature.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/administer/admin-manual/10.5.2605/manage-apps-and-add-ons-in-splunk-cloud-platform/targeted-app-installation-on-victoria-experience",
            false
          ],
          [
            "Confirm and plan scheduled-search frequency limits",
            "This control is published as Controlled Availability. Confirm it is enabled for the stack, then inventory high-volume workloads and validate critical schedules before applying minimum intervals.",
            "Plan",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.5.2605/splunk-cloud-platform-release-notes/whats-new",
            false
          ],
          [
            "Review password ACLs",
            "Password settings are restrictive by default in the new Credentials page. Review ACLs for app and data-input credentials, and validate intended administrative and operational access.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.5.2605/splunk-cloud-platform-release-notes/whats-new",
            true
          ],
          [
            "Confirm Cloud 10.5.2605.15 on the selected stack",
            "Publication of the October 28 maintenance notes is not tenant rollout. Verify the exact stack build and reproduce the affected time-zone workflow; retain the prior tstats fix as its own historical row and do not transfer either Cloud row to a customer-managed UF/Enterprise package.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information",
            false
          ]
        ]
      },
      "10.6": {
        "date": "Published September 2026",
        "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/whats-new",
        "features": [
          [
            "Secure Forwarder Bootstrap certificate rotation",
            "Security & compliance",
            "Reduce certificate-renewal toil",
            "Use automatic certificate rotation where the exact stack, provider, region, topology, and forwarder prerequisites are satisfied."
          ],
          [
            "S3 schema templates",
            "Data management",
            "Simplify federated-dataset setup",
            "Use CloudTrail and VPC Flow Log schema templates for Amazon S3 federated datasets; this is search-in-place setup, not ingestion."
          ],
          [
            "Federated Search verification",
            "Search & AI",
            "Catch provider mismatches earlier",
            "Use stronger verification for eligible federated-search configurations."
          ],
          [
            "Four-segment version identifiers",
            "Platform operations",
            "Track maintenance builds precisely",
            "Update tooling that assumes Cloud release identifiers always contain three segments."
          ]
        ],
        "technicalChanges": [
          {
            "component": "Cloud 10.6.3.0 maintenance patch",
            "domain": "Managed-service maintenance",
            "changeType": "Patch published",
            "actionLevel": "Review",
            "from": "Cloud 10.6.2.5 remains a separate maintenance build.",
            "to": "Cloud 10.6.3.0 was published December 2, 2026.",
            "implication": "Splunk lists preliminary counts of 26 High and 2 Medium security fixes. The exact maintenance row includes SPL-310603 for audit logging after search dispatch. Publication does not establish selected-stack rollout or customer-managed Enterprise or Forwarder applicability.",
            "action": "Confirm the stack version and retest the affected workflow. Use published Splunk Product Security advisories for definitive security scope.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information#10.6.3.0-0",
            "verified": "2026-12-04"
          },
          {
            "component": "Legacy TLS protocols",
            "domain": "Security & cryptography",
            "changeType": "Removed",
            "actionLevel": "Required",
            "from": "Cloud 10.4 documentation disables TLS 1.0/1.1 by default",
            "to": "Cloud 10.6 removes TLS 1.0/1.1 support",
            "implication": "Older client connections require modern TLS before the applicable stack update.",
            "action": "Validate TLS 1.2 or 1.3 with every affected client; confirm the actual stack rollout.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Federated Search remote provider floor",
            "domain": "Search & federation",
            "changeType": "Minimum version raised",
            "actionLevel": "Required",
            "from": "Remote providers below Enterprise 10.4",
            "to": "Remote Enterprise search heads must run 10.4 or higher",
            "implication": "Federated searches fail against older remote providers after the applicable Cloud 10.6 change.",
            "action": "Upgrade remote providers and validate federated searches before the stack update.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Cloud 10.6 publication versus stack availability",
            "domain": "Cloud operations",
            "changeType": "Historical service pairing",
            "actionLevel": "Required",
            "from": "Cloud 10.6 release notes were published before the current service table changed",
            "to": "The 10.6-version Service Details listed Cloud 10.6 as the subscription line",
            "implication": "The historical 10.6 service pairing describes that subscription line; it does not establish the current service pairing or prove that every selected stack, feature, provider, region or regulated environment has the same rollout or entitlement.",
            "action": "Treat the 10.6 pairing as historical context and check the current service table, then confirm the exact stack, provider, region, feature, entitlement and regulated-environment scope before planning.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.6/information-about-the-service/splunk-cloud-platform-service-details"
          },
          {
            "component": "Release version format",
            "domain": "Cloud operations",
            "changeType": "Identifier changed",
            "actionLevel": "Review",
            "from": "Three-segment release identifiers",
            "to": "Four-segment release identifiers can be published",
            "implication": "Strict stack-version parsers and policy rules can reject or misorder a valid maintenance build.",
            "action": "Test automation, reports, and inventory integrations against four-segment identifiers.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Cloud 10.6 maintenance build",
            "domain": "Cloud operations",
            "changeType": "Maintenance release published",
            "actionLevel": "Review",
            "from": "Cloud 10.6.2.1, published October 27, follows 10.6.2.0 and its stack-specific SPL-312665 useACK fix",
            "to": "The Cloud maintenance feed lists 10.6.2.2, published October 30, 2026",
            "implication": "The 10.6.2.2 row lists preliminary counts of one Critical and one Medium security fix plus SPL-319104 for missing Canadian time zones and SPL-319575 for a false clock warning followed by session deletion. Publication does not prove selected-stack rollout, issue applicability, or a customer-managed Enterprise or Forwarder fix.",
            "action": "Confirm the selected stack's exact four-segment version before relying on a 10.6.2.2 fix, then retest the affected time-zone and session workflows. Keep preceding 10.6.2.1 and 10.6.2.0 fixes scoped to exact or verified superseding builds.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information",
            "verified": "2026-11-01"
          },
          {
            "component": "Classic dashboard custom visualizations",
            "domain": "Dashboards & experience",
            "changeType": "Deprecated",
            "actionLevel": "Review",
            "from": "Supported custom visualizations in Classic dashboards",
            "to": "Custom Visualizations support in Classic dashboards is deprecated",
            "implication": "Deprecation is not removal, but continuing investment increases future migration work.",
            "action": "Inventory affected dashboards and plan supported replacements while retaining current behavior until Splunk documents removal.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Cloud 10.6.2.5 maintenance patch",
            "domain": "Managed-service maintenance",
            "changeType": "Patch published",
            "actionLevel": "Review",
            "from": "Cloud 10.6.2.4 remains a separate maintenance build.",
            "to": "Cloud 10.6.2.5 was published November 18, 2026.",
            "implication": "Splunk lists preliminary counts of 2 High and 2 Medium security fixes. The exact maintenance row includes SPL-282838 for KV Store backup timeouts affecting restores. Publication does not establish selected-stack rollout or customer-managed Enterprise or Forwarder applicability.",
            "action": "Confirm the stack version and retest the affected workflow. Use published Splunk Product Security advisories for definitive security scope.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information#10.6.2.5-0",
            "verified": "2026-12-04"
          },
          {
            "component": "Cloud 10.6.2.4 maintenance patch",
            "domain": "Managed-service maintenance",
            "changeType": "Patch published",
            "actionLevel": "Review",
            "from": "Cloud 10.6.2.3 remains a separate maintenance build.",
            "to": "Cloud 10.6.2.4 was published November 12, 2026.",
            "implication": "The row lists preliminary security counts of two High and one Medium. Selected fixes include SPL-320966 for Manage Apps UI assets, SPL-320991 for field extraction permissions, and SPL-321109 for KVService collection-cache preparation. Selected-stack rollout and customer-managed Enterprise or Forwarder package applicability remain unestablished.",
            "action": "Check the selected stack build and retest the applicable app-management or field-extraction workflow. Use definitive Splunk Product Security advisories for security applicability.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information#10.6.2.4-0",
            "verified": "2026-11-13"
          },
          {
            "component": "Cloud 10.6.2.3 maintenance patch",
            "domain": "Cloud operations",
            "changeType": "Maintenance release published",
            "actionLevel": "Review",
            "from": "Cloud 10.6.2.2, published October 30, remains a distinct patch.",
            "to": "The Cloud maintenance feed lists 10.6.2.3, published November 6, 2026.",
            "implication": "The exact 10.6.2.3 row lists three preliminary Medium security fixes. Its listed fixes include SPL-319855 for REST SPL serialization, SPL-318579 for high disk pressure, and SPL-320209 for search startup after the 10.6 upgrade. Publication leaves selected-stack rollout and Enterprise or Forwarder applicability unestablished.",
            "action": "Confirm the stack runs 10.6.2.3 before relying on these fixes. Recheck search startup and disk-pressure behavior where applicable. Consult Splunk Product Security for definitive advisory scope.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information#10.6.2.3-0",
            "verified": "2026-11-11"
          }
        ],
        "requirements": [
          [
            "Raise Cloud federated remote providers to 10.4+",
            "Remote Enterprise search heads below 10.4 cause federated searches to fail after the Cloud 10.6 change. Resolve provider versions before the stack update.",
            "Blocker",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/whats-new",
            true
          ],
          [
            "Plan field filters before production use",
            "Field-filter restrictions affect accelerated data models, ES detections, search-time extractions, mpreview and mstats. Plan the documented downstream workarounds before production use.",
            "Blocker",
            "https://help.splunk.com/en/splunk-cloud-platform/administer/manage-users-and-security/10.6/use-field-filters-to-protect-sensitive-data/plan-for-field-filters-in-your-organization",
            true
          ],
          [
            "Replace legacy TLS connections",
            "Cloud 10.6 no longer supports TLS 1.0/1.1. Validate TLS 1.2 or 1.3 on affected customer connections.",
            "Blocker",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/whats-new",
            true
          ],
          [
            "Confirm selected stack and feature scope",
            "The 10.6 Service Details recorded Cloud 10.6 as the subscription version for that historical observation. Check the current service table and confirm the selected stack, provider, region, feature, entitlement and regulated-environment scope before treating a service pairing as universal availability.",
            "Blocker",
            "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.6/information-about-the-service/splunk-cloud-platform-service-details",
            true
          ],
          [
            "Verify Forwarder Bootstrap prerequisites",
            "Confirm the direct-forwarding topology, eligible commercial provider and region, stack version, forwarder version, and explicit certificate-rotation configuration.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/whats-new",
            false
          ],
          [
            "Retest version-aware automation",
            "Update parsers and policy logic that assume every stack version has three segments.",
            "Test",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/whats-new",
            true
          ],
          [
            "Confirm Cloud 10.6.2.2 before relying on its fixes",
            "The maintenance feed lists 10.6.2.2 and its preliminary security/fixed-issue rows; 10.6.2.1 and the 10.6.2.0 SPL-312665 row remain separate historical fix scope. Verify the exact four-segment stack version and reproduce the affected workflow before closing an issue; do not transfer a Cloud fix to customer-managed Enterprise or Forwarder packages.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information",
            false
          ]
        ]
      },
      "10.7": {
        "date": "Official release notes available October 2026",
        "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.7/splunk-cloud-platform-release-notes/whats-new",
        "features": [
          [
            "Machine Data Lake multi-search-head workflows",
            "Data management",
            "Operate promotions across search heads",
            "Keep the selected scope and permissions across supported search heads. For a running streaming promotion to a Splunk index, you can edit supported processing settings without replacing the job."
          ],
          [
            "Continuous Machine Data Lake promotions",
            "Data management",
            "Keep eligible data moving",
            "Continuously promote selected Machine Data Lake data into an Analytics Table for recurring analysis, scheduled alerts or longer retention."
          ],
          [
            "Catalog-managed datasets and connections",
            "Data management",
            "Centralize eligible data definitions",
            "Manage supported datasets and connections through the catalog experience."
          ],
          [
            "Custom SMTP",
            "Platform operations",
            "Use a selected mail relay",
            "Configure custom SMTP for supported standard-search-head email workflows with the documented no-fallback boundary."
          ],
          [
            "Application-layer forwarder authentication",
            "Security & compliance",
            "Add an indexer trust control",
            "Use the new forwarder-to-indexer application authentication feature in audit mode or an explicitly validated enforcement plan."
          ]
        ],
        "technicalChanges": [
          {
            "component": "Federated provider names",
            "domain": "Search & federation",
            "changeType": "Matching rule changed",
            "actionLevel": "Required",
            "from": "Provider names can differ only by letter case",
            "to": "Provider-name handling is fully case-insensitive",
            "implication": "Case-only duplicate provider names collide after the 10.7 change.",
            "action": "Inventory and rename case-only duplicates before the selected stack receives the change, then retest federated searches.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.7/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Cloud app Python runtime",
            "domain": "Apps & runtime",
            "changeType": "Default runtime changed",
            "actionLevel": "Required",
            "from": "Python 3.9 remains available as a normal app runtime",
            "to": "Python 3.13 is the default, Python 3.14 is opt-in, and Python 3.9 is disabled by default",
            "implication": "Incompatible apps can be forced to Python 3.13; a temporary Python 3.9 exception requires Splunk Support and is not a durable compatibility path.",
            "action": "Test every app on Python 3.13, validate any deliberate 3.14 opt-in, and use temporary 3.9 only within an explicitly confirmed exception and migration plan.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.7/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Forwarder-to-indexer application authentication",
            "domain": "Connectivity & trust",
            "changeType": "Authentication control added",
            "actionLevel": "Review",
            "from": "Existing forwarding trust and transport controls",
            "to": "Application-layer authentication is available with audit mode as the default",
            "implication": "The control adds a trust layer but does not establish receiver-version compatibility, direct-to-Cloud eligibility, topology, certificates, tenant rollout or authorization.",
            "action": "Inventory identities in audit mode and verify receiver, topology, certificate and Cloud-direct requirements separately before enforcement.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.7/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Custom SMTP delivery",
            "domain": "Platform operations",
            "changeType": "Delivery path added",
            "actionLevel": "Review",
            "from": "Default platform mail delivery",
            "to": "Standard search heads can use custom SMTP; SOAR continues to use default mail",
            "implication": "If custom SMTP fails, the platform does not fall back to the default mail server.",
            "action": "Test delivery, failure alerting and recovery for each supported standard search head; keep SOAR mail behavior separate.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.7/splunk-cloud-platform-release-notes/whats-new"
          },
          {
            "component": "Cloud 10.7 release documentation versus current service pairing",
            "domain": "Cloud operations",
            "changeType": "Service pairing documented; rollout unconfirmed",
            "actionLevel": "Required",
            "from": "The earlier Service Details table listed Cloud 10.6 with Enterprise Security 8.7 and ITSI 5.0",
            "to": "The current Service Details table lists Cloud 10.7, Enterprise Security 8.7 and ITSI 5.0",
            "implication": "The versioned table establishes subscription service lines. It does not establish a selected-stack rollout, exact premium app patch, provider or regional availability, feature entitlement, or regulated authorization.",
            "action": "Use the documented 10.7 release route and confirm the actual stack, premium app patch, maintenance timing, and feature prerequisites before planning work.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.7/information-about-the-service/splunk-cloud-platform-service-details"
          },
          {
            "component": "Cloud 10.7.0.7 maintenance patch",
            "domain": "Managed-service maintenance",
            "changeType": "Patch published",
            "actionLevel": "Review",
            "from": "Cloud 10.7.0.6 remains a separate maintenance build.",
            "to": "Cloud 10.7.0.7 was published November 24, 2026.",
            "implication": "Splunk lists preliminary counts of 5 High and 3 Medium security fixes. The exact maintenance row includes SPL-320515 for interrupted streaming-replication crashes. Publication does not establish selected-stack rollout or customer-managed Enterprise or Forwarder applicability.",
            "action": "Confirm the stack version and retest the affected workflow. Use published Splunk Product Security advisories for definitive security scope.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information#10.7.0.7-0",
            "verified": "2026-12-04"
          },
          {
            "component": "Cloud 10.7.0.6 maintenance patch",
            "domain": "Managed-service maintenance",
            "changeType": "Patch published",
            "actionLevel": "Review",
            "from": "Cloud 10.7.0.5 remains a separate maintenance build.",
            "to": "Cloud 10.7.0.6 was published November 12, 2026.",
            "implication": "The row lists preliminary security counts of three Medium. Selected fixes include SPL-320989 for private search macro owner URL encoding, SPL-320210 for search startup, and SPL-320992 for field extraction permissions. Selected-stack rollout and customer-managed Enterprise or Forwarder package applicability remain unestablished.",
            "action": "Check the selected stack build and retest the applicable macro, search startup or field-extraction workflow. Use definitive Splunk Product Security advisories for security applicability.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information#10.7.0.6-0",
            "verified": "2026-11-13"
          },
          {
            "component": "Cloud 10.7.0.5 maintenance patch",
            "domain": "Cloud operations",
            "changeType": "Maintenance release published",
            "actionLevel": "Review",
            "from": "The 10.7 feature and Service Details documents describe the release line.",
            "to": "The Cloud maintenance feed lists 10.7.0.5, published November 4, 2026.",
            "implication": "The exact 10.7.0.5 row lists one preliminary Critical and one preliminary Medium security fix. Its listed fixes include SPL-319104 for Canadian time zones, SPL-319853 for REST SPL serialization, SPL-318579 for high disk pressure, and SPL-319573 for a false clock warning and session deletion. Publication leaves selected-stack rollout and Enterprise or Forwarder applicability unestablished.",
            "action": "Confirm the stack runs 10.7.0.5 before relying on these fixes. Recheck the affected time-zone and session workflows. Consult Splunk Product Security for definitive advisory scope.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information#10.7.0.5-0",
            "verified": "2026-11-11"
          }
        ],
        "requirements": [
          [
            "Resolve case-only federated provider names",
            "Provider names are fully case-insensitive in 10.7. Rename case-only duplicates and validate federated searches before the selected stack receives the change.",
            "Blocker",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.7/splunk-cloud-platform-release-notes/whats-new",
            true
          ],
          [
            "Validate Cloud app Python runtimes",
            "Python 3.13 is the default and Python 3.14 is opt-in; Python 3.9 is disabled by default and only a temporary Support exception. Test apps and dependencies before rollout.",
            "Blocker",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.7/splunk-cloud-platform-release-notes/whats-new",
            true
          ],
          [
            "Keep application authentication separate from receiver compatibility",
            "Audit-mode identities do not prove receiver/version support, direct-to-Cloud eligibility, topology, certificates or authorization. Validate each boundary independently before enforcement.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.7/splunk-cloud-platform-release-notes/whats-new",
            true
          ],
          [
            "Test custom SMTP without fallback",
            "Custom SMTP is scoped to supported standard search heads and does not fall back to default mail after failure. Prove delivery, alerting and recovery; keep SOAR mail behavior separate.",
            "Validate",
            "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.7/splunk-cloud-platform-release-notes/whats-new",
            false
          ],
          [
            "Confirm the selected stack before using Cloud 10.7 guidance",
            "The current Service Details table lists Cloud 10.7, Enterprise Security 8.7 and ITSI 5.0. Confirm the exact stack, product patch, provider, region, feature, entitlement and regulated scope before treating 10.7 as deployed or available.",
            "Blocker",
            "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.7/information-about-the-service/splunk-cloud-platform-service-details",
            true
          ]
        ]
      },
      "10.8": {
        "date": "Official release notes available November 2026",
        "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.8/splunk-cloud-platform-release-notes/whats-new",
        "features": [
          [
            "Data model definition upload",
            "Data management",
            "Align a definition across search heads",
            "An administrator can replace an existing data model definition with JSON using Upload Definition in Splunk Web."
          ],
          [
            "Machine Data Lake promotion preview",
            "Data management",
            "Inspect a proposed Analytics Table",
            "Preview a bounded sample of the data and schema before submitting the full promotion."
          ],
          [
            "Federated search workload admission",
            "Search & AI",
            "Protect remote search capacity",
            "For supported standard and transparent federations, an administrator can apply rules on the remote search head based on whether the originating search was scheduled or ad hoc. For Azure, confirm the endpoints and mode first. The 10.8 release notes include transparent Cloud-to-Cloud searches across providers. The 10.8 Service Details regional table lists only standard mode for Azure."
          ],
          [
            "Delegated DDAA restore permissions",
            "Platform operations",
            "Delegate monitoring and execution",
            "Restore monitoring and execution can be delegated separately from index administration. On Azure Victoria, allow more than two hours before restoring the same buckets after clearing a restore. See SPL-292559 under technical changes."
          ]
        ],
        "technicalChanges": [
          {
            "component": "Cloud 10.8.0.2 maintenance patch",
            "domain": "Managed-service maintenance",
            "changeType": "Patch published",
            "actionLevel": "Review",
            "from": "The Cloud 10.8 quarterly release notes are separate from this patch.",
            "to": "Cloud 10.8.0.2 was published November 25, 2026.",
            "implication": "Splunk lists preliminary counts of 3 High and 3 Medium security fixes. The exact maintenance row includes SPL-320990 for private search macro owner URL encoding. Publication does not establish selected-stack rollout or customer-managed Enterprise or Forwarder applicability.",
            "action": "Confirm the stack version and retest the affected workflow. Use published Splunk Product Security advisories for definitive security scope.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/splunk-cloud-platform-maintenance-patch-release-information#10.8.0.2-0",
            "verified": "2026-12-04"
          },
          {
            "component": "10.8 release and managed service versions",
            "domain": "Cloud operations",
            "changeType": "Version scope",
            "actionLevel": "Review",
            "from": "Service Details lists Cloud Platform 10.7 with ES 8.7 and ITSI 5.0.",
            "to": "The Cloud release notes describe 10.8. The current subscriptions table in the 10.8 edition of Service Details still lists those earlier service versions.",
            "implication": "A published milestone alone does not establish which build, premium app or feature an individual stack has.",
            "action": "Check the stack and deployment details before planning around a 10.8 capability.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.8/information-about-the-service/splunk-cloud-platform-service-details",
            "verified": "2026-11-21"
          },
          {
            "component": "Federated knowledge bundle delivery",
            "domain": "Search & federation",
            "changeType": "Documented known issue",
            "actionLevel": "Review",
            "from": "Some configurations change infrequently.",
            "to": "SPL-313801 documents a missing full knowledge bundle on some deployments.",
            "implication": "Federated searches of third-party data that depend on search-time field extractions can fail or return incomplete results.",
            "action": "Check the affected searches. Contact Splunk Support with SPL-313801 if the documented conditions match.",
            "source": "https://help.splunk.com/splunk-cloud-platform/release-notes/10.8/splunk-cloud-platform-release-notes/known-and-fixed-issues-for-splunk-cloud-platform",
            "verified": "2026-11-21"
          },
          {
            "component": "Azure Victoria DDAA repeat restores",
            "domain": "Cloud data restoration",
            "changeType": "Known issue SPL-292559",
            "actionLevel": "Required",
            "from": "Clearing a restore can leave remote freeze operations in progress.",
            "to": "On Azure Victoria, a repeat restore can report success with buckets missing from search results.",
            "implication": "SPL-292559 affects restored search results. The original archive remains intact.",
            "action": "Wait more than two hours before restoring the same buckets after clearing the earlier restore.",
            "source": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.8/splunk-cloud-platform-release-notes/known-and-fixed-issues-for-splunk-cloud-platform"
          }
        ],
        "requirements": [
          [
            "Confirm the selected stack before using Cloud 10.8 guidance",
            "The 10.8 notes describe the milestone. Service Details still lists Cloud 10.7, ES 8.7 and ITSI 5.0. Confirm the specific stack, feature, entitlement and region.",
            "Blocker",
            "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.8/information-about-the-service/splunk-cloud-platform-service-details",
            true
          ]
        ]
      }
    }
  },
  "migration": {
    "label": "Splunk Enterprise → Splunk Cloud Platform",
    "latest": "10.6",
    "scmaMinimum": "9.1",
    "sources": {
      "overview": "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Overview",
      "readiness": "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Readiness",
      "prepare": "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare",
      "validate": "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Validate",
      "approaches": "https://lantern.splunk.com/Manage_Performance_and_Health/Selecting_the_best_cloud_migration_approach",
      "scma": "https://splunkbase.splunk.com/app/4974"
    },
    "technicalChanges": [
      {
        "component": "Platform administration boundary",
        "domain": "Operating model",
        "changeType": "Responsibility changed",
        "actionLevel": "Review",
        "from": "Customer controls operating systems, services, local files, backups, capacity, and platform upgrades",
        "to": "Splunk operates the Cloud Platform backend; customers use supported cloud administration surfaces",
        "implication": "Runbooks and automation that depend on shell, filesystem, or unrestricted configuration access do not transfer directly.",
        "action": "Inventory administrative procedures and redesign them around supported Cloud interfaces, APIs, and service-request boundaries.",
        "source": "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Overview"
      },
      {
        "component": "Application execution model",
        "domain": "Apps & experience",
        "changeType": "Compatibility boundary",
        "actionLevel": "Required",
        "from": "Enterprise apps can depend on locally available libraries, binaries, filesystem access, and private integrations",
        "to": "Cloud apps must be Cloud-compatible, vetted, and remain within supported runtime and access boundaries",
        "implication": "A functionally important app can require an updated package, AppInspect remediation, redesign, or replacement.",
        "action": "Build an app compatibility matrix, update supported packages, run AppInspect, and prove every critical workflow in the target.",
        "source": "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare"
      },
      {
        "component": "Forwarding trust",
        "domain": "Connectivity & trust",
        "changeType": "Credential model changed",
        "actionLevel": "Required",
        "from": "Enterprise receivers can use customer-designed mutual TLS settings such as requireClientCert",
        "to": "Forwarders use the Splunk Cloud credentials package and supported forwarding configuration",
        "implication": "Splunk Lantern gives conflicting instructions about requireClientCert in server.conf. Confirm the supported design with Splunk before migration execution begins.",
        "action": "Validate the Cloud credentials package on each tier that forwards directly to Splunk Cloud. Do not change certificate requirements based on this guide.",
        "source": "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare"
      },
      {
        "component": "Network path",
        "domain": "Connectivity & trust",
        "changeType": "Traffic path changed",
        "actionLevel": "Required",
        "from": "Data and integrations reach customer-operated Enterprise endpoints",
        "to": "Forwarders, HTTP Event Collector clients, identity systems, and integrations must reach approved Cloud endpoints",
        "implication": "Blocked egress, proxy behavior, inspection, name resolution, or unproven intermediate tiers can become migration showstoppers.",
        "action": "Prove every required port, hostname, certificate path, proxy, and on-premises integration before migration execution.",
        "source": "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare"
      },
      {
        "component": "Forwarder compatibility",
        "domain": "Connectivity & trust",
        "changeType": "Compatibility floor",
        "actionLevel": "Required",
        "from": "Older supported-by-Enterprise forwarders may remain deployed",
        "to": "Forwarders must meet the Cloud destination's supported-version requirements",
        "implication": "A large legacy forwarder estate can delay final cutover even when the Cloud stack itself is ready.",
        "action": "Inventory forwarders by version and role, remediate unsupported lines early, and validate end-to-end acknowledgment where used.",
        "source": "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare"
      },
      {
        "component": "Identity and authorization",
        "domain": "Permissions & security",
        "changeType": "Control plane changed",
        "actionLevel": "Review",
        "from": "Enterprise-local authentication, roles, and inherited administrative practices",
        "to": "Cloud identity integration and a reconciled role-based access-control model",
        "implication": "Equivalent role names do not guarantee equivalent access to data, knowledge objects, or cloud administration.",
        "action": "Rebuild identity deliberately, simplify inherited roles where possible, and test personas during system and user acceptance.",
        "source": "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare"
      },
      {
        "component": "Indexed history",
        "domain": "Data & storage",
        "changeType": "Migration decision",
        "actionLevel": "Review",
        "from": "Historical buckets remain on customer-managed storage",
        "to": "History is migrated, dual-written and aged out, or retained behind according to the selected migration motion",
        "implication": "Retention, outage tolerance, transfer time, duplicate ingestion, and temporary capacity vary materially by approach.",
        "action": "Choose the migration motion from measured data volume, history requirements, cutover deadline, and production-load validation needs.",
        "source": "https://lantern.splunk.com/Manage_Performance_and_Health/Selecting_the_best_cloud_migration_approach"
      }
    ],
    "operatingBenefits": [
      [
        "Splunk-managed platform operations",
        "Platform operations",
        "Return time to higher-value work",
        "Splunk takes on most infrastructure, operating-system, backup, capacity, maintenance, and platform-upgrade responsibilities.",
        "Cloud operating model",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Overview"
      ],
      [
        "Cloud Monitoring Console",
        "Platform operations",
        "Operate from service-level signals",
        "Monitor ingestion, data quality, forwarder connections, workload, license usage, and upgrade readiness from the managed Cloud Monitoring Console.",
        "Cloud operating model",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Overview"
      ],
      [
        "Continuous managed releases",
        "Platform operations",
        "Reach innovation without platform projects",
        "Splunk manages recurring Cloud Platform releases and communicates maintenance and upgrade events to designated operational contacts.",
        "Cloud operating model",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Overview"
      ],
      [
        "Familiar platform capabilities",
        "Search & AI",
        "Preserve the value already built",
        "Splunk documents greater than 95% feature overlap while noting that some capabilities and administrative interactions are implemented differently in Cloud Platform.",
        "Migration foundation",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Overview"
      ],
      [
        "Self-service cloud administration",
        "Platform operations",
        "Move routine change closer to administrators",
        "Create indexes, manage retention, administer users and roles, configure supported inputs, and install eligible apps through cloud interfaces.",
        "Cloud operating model",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Overview"
      ],
      [
        "Cloud-vetted application model",
        "Security & compliance",
        "Reduce extension risk",
        "Splunkbase and private apps follow Cloud compatibility and vetting paths, with AppInspect available to validate custom packages before installation.",
        "Migration foundation",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Overview"
      ],
      [
        "Flexible data onboarding",
        "Data management",
        "Keep proven collection patterns",
        "Supported forwarders, HTTP Event Collector, modular inputs, and intermediate tiers remain available, with cloud-specific credentials and connectivity requirements.",
        "Migration foundation",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Overview"
      ],
      [
        "Outcome-focused operating model",
        "Dashboards & experience",
        "Shift effort from upkeep to adoption",
        "Teams can redirect time from backend maintenance toward data governance, onboarding, workload performance, use cases, and measurable business value.",
        "Cloud operating model",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Readiness"
      ]
    ],
    "approaches": [
      {
        "title": "Greenfield",
        "signal": "Clean start",
        "fit": "Best when historical data can remain behind or age out and the priority is a clean, no-outage cutover.",
        "strengths": [
          "No migration outage",
          "Easy to align to current best practices",
          "Immediate user switchover after validation"
        ],
        "tradeoff": "Historical data is not copied, and load testing is limited before redirection."
      },
      {
        "title": "Dual running",
        "signal": "Lowest cutover risk",
        "fit": "Best when the target must be validated with real production load and data can be sent to both environments temporarily.",
        "strengths": [
          "No migration outage",
          "Full validation under load",
          "Historical access can age out naturally"
        ],
        "tradeoff": "Requires parallel capacity and usually creates the longest migration window."
      },
      {
        "title": "Full migration",
        "signal": "History moves too",
        "fit": "Best when historical data must move and the on-premises environment has a firm retirement deadline.",
        "strengths": [
          "Historical data is migrated",
          "Configuration can be prepared first",
          "Clear final-state cutover"
        ],
        "tradeoff": "Requires an outage sized to data volume and offers the least forgiving rollback path."
      }
    ],
    "breakingChanges": [
      [
        "Open every required data and integration path",
        "Splunk lists blocked data-forwarding routes and blocked connections to on-premises services as migration showstoppers. Prove firewall egress and any ES, SOAR, UBA, HEC, or heavy-forwarder path before execution.",
        "Blocker",
        "Network gate",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare"
      ],
      [
        "Verify the forwarding certificate design",
        "The forwarding certificate checklist contradicts itself about requireClientCert in server.conf. Before migration execution begins, confirm the supported configuration with Splunk and validate the Cloud credentials package on the tiers that send directly to Cloud. Do not change this setting based on the checklist alone.",
        "Blocker",
        "Forwarding security",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare"
      ],
      [
        "Remediate incompatible and custom apps",
        "Only Cloud-compatible, vetted apps can run in Splunk Cloud Platform. Custom apps and third-party apps that depend on unsupported or insecure access can require material redesign and can block a critical workflow.",
        "Delay risk",
        "App compatibility",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare"
      ],
      [
        "Upgrade unsupported forwarders before cutover",
        "Splunk identifies unsupported forwarder versions as a blocker to the final forwarding step. Large forwarder estates can take months to remediate, so start this work in parallel with migration planning.",
        "Cutover blocker",
        "Data flow",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare"
      ],
      [
        "Rework backend and administrative procedures",
        "Enterprise and Cloud Platform have substantial feature overlap, but some features and administrative interactions work differently and customers do not operate the backend. Validate operational procedures, permissions, and critical workflows in SAT and UAT.",
        "Behavior change",
        "Operating model",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Overview"
      ]
    ],
    "steps": [
      [
        "Define value, owners, and decision rights",
        "Align the migration value proposition to measurable pain points, establish the delivery team, and clarify post-migration roles before technical execution begins.",
        "First",
        "Mobilize",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Readiness"
      ],
      [
        "Run the Cloud Migration Assessment App",
        "Splunk recommends the Monitoring Console for the current Splunk-supported SCMA. If you have no Monitoring Console, install it on the search head with the widest access to indexes and peers. Check that the account can reach every source in Pre-Flight and run the required commands. Review the directional KPI results and share an export with Splunk only if you choose to.",
        "First",
        "Assess",
        "https://splunkbase.splunk.com/app/4974"
      ],
      [
        "Choose the migration motion",
        "Decide between greenfield, dual running, and full historical migration using retention needs, outage tolerance, parallel cost, deadline, and production-load testing requirements.",
        "Decision",
        "Plan",
        "https://lantern.splunk.com/Manage_Performance_and_Health/Selecting_the_best_cloud_migration_approach"
      ],
      [
        "Inventory and remediate apps",
        "Build a compatibility matrix for Splunkbase, premium, private, and custom apps. Update cloud-compatible versions and use AppInspect for private packages before installation.",
        "Blocker",
        "Prepare",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare"
      ],
      [
        "Rationalize data, searches, and retention",
        "Measure daily ingest and retention, identify costly searches, remove unused knowledge objects and accelerations, correct data-quality issues, and avoid copying obsolete complexity.",
        "Plan",
        "Prepare",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare"
      ],
      [
        "Prove network and forwarding paths",
        "Validate firewall egress, on-premises integrations, supported forwarder versions, the Cloud credentials package, HTTP Event Collector paths, and any intermediate tier required for syslog or restricted systems.",
        "Blocker",
        "Prepare",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare"
      ],
      [
        "Rebuild identity and access deliberately",
        "Audit roles and permission patterns, simplify role-based access control where possible, and configure the target identity integration as part of migration—not after cutover.",
        "Validate",
        "Prepare",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Prepare"
      ],
      [
        "Build, pilot, and reconcile",
        "Install approved apps, migrate supported configuration, send representative data, compare hosts, sources, source types, searches, alerts, dashboards, and performance, then resolve differences before user transition.",
        "Test",
        "Migrate",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Validate"
      ],
      [
        "Complete SAT before UAT",
        "Have administrators complete System Acceptance Testing before subject-matter experts begin User Acceptance Testing across navigation, features, workflows, performance, and cloud administration.",
        "Test",
        "Validate",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Validate"
      ],
      [
        "Cut over, monitor, and retire safely",
        "Confirm forwarding and critical workloads, monitor the Cloud stack, retain rollback options for the agreed period, and retire on-premises components only after acceptance and retention obligations are satisfied.",
        "Operate",
        "Transition",
        "https://lantern.splunk.com/Splunk_Cloud_Platform_Migration/Overview"
      ]
    ]
  }
};
