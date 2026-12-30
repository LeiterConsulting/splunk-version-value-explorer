/* Generated from content/datasets/products.json. Edit the JSON source, not this adapter. */
Object.assign(window.SPLUNK_DATA.categories, {
  "Detection & analytics": {
    "icon": "⌖",
    "description": "Find, tune, and explain threats"
  },
  "Investigation & response": {
    "icon": "◎",
    "description": "Move from signal to coordinated action"
  },
  "Automation & AI": {
    "icon": "✦",
    "description": "Accelerate expert workflows with automation"
  },
  "Risk & exposure": {
    "icon": "◇",
    "description": "Prioritize the risk that matters"
  },
  "Service health": {
    "icon": "◉",
    "description": "Understand service impact and health"
  },
  "Event operations": {
    "icon": "⇥",
    "description": "Group, enrich, and resolve operational events"
  },
  "Integrations & content": {
    "icon": "⌁",
    "description": "Connect tools and reusable content"
  },
  "APM & troubleshooting": {
    "icon": "⌕",
    "description": "Trace behavior and isolate root cause"
  },
  "Infrastructure & Kubernetes": {
    "icon": "⬡",
    "description": "Navigate infrastructure in context"
  },
  "Digital experience": {
    "icon": "◫",
    "description": "Understand real user and synthetic journeys"
  },
  "Telemetry & OpenTelemetry": {
    "icon": "⇄",
    "description": "Collect and govern telemetry"
  },
  "Usage & governance": {
    "icon": "▦",
    "description": "Control access, cost, and consumption"
  }
});
Object.assign(window.SPLUNK_DATA, {
  "products": {
    "platform": {
      "label": "Splunk Platform",
      "short": "Splunk",
      "description": "Enterprise, Cloud, and migration"
    },
    "es": {
      "label": "Splunk Enterprise Security",
      "short": "Enterprise Security",
      "description": "SIEM, investigation, and response"
    },
    "itsi": {
      "label": "Splunk IT Service Intelligence",
      "short": "ITSI",
      "description": "Service health and event operations"
    },
    "observability": {
      "label": "Splunk Observability Cloud",
      "short": "Observability Cloud",
      "description": "APM, infrastructure, and digital experience"
    }
  },
  "productTracks": {
    "es": {
      "label": "Splunk Enterprise Security",
      "latest": "8.8",
      "releases": [
        "7.3",
        "8.0",
        "8.1",
        "8.2",
        "8.3",
        "8.4",
        "8.5",
        "8.6",
        "8.7",
        "8.8",
        "8.9"
      ],
      "compatibilitySource": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/compatibility-matrix/splunk-products-version-compatibility/splunk-products-version-compatibility-matrix",
      "cloudServiceSource": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.7/information-about-the-service/splunk-cloud-platform-service-details",
      "cloudCurrent": {
        "platform": "10.7",
        "product": "8.7"
      },
      "compatibility": {
        "enterprise": {
          "7.3": [
            "9.2",
            "9.3",
            "9.4",
            "10.0",
            "10.2"
          ],
          "8.0": [
            "9.2",
            "9.3",
            "9.4"
          ],
          "8.1": [
            "9.3",
            "9.4",
            "10.0",
            "10.2"
          ],
          "8.2": [
            "9.3",
            "9.4",
            "10.0",
            "10.2"
          ],
          "8.3": [
            "9.3",
            "9.4",
            "10.0",
            "10.2",
            "10.4"
          ],
          "8.4": [
            "9.3",
            "9.4",
            "10.0",
            "10.2",
            "10.4"
          ],
          "8.5": [
            "9.3",
            "9.4",
            "10.0",
            "10.2",
            "10.4"
          ],
          "8.6": [
            "10.0",
            "10.2",
            "10.4"
          ],
          "8.7": [
            "10.2",
            "10.4"
          ],
          "8.8": [
            "10.2",
            "10.4"
          ]
        }
      },
      "releasesData": {
        "7.3": {
          "date": "Baseline line",
          "source": "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.7/upgrading/upgrade-splunk-enterprise-security",
          "features": [],
          "requirements": []
        },
        "8.0": {
          "date": "2025",
          "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.0/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
          "features": [
            [
              "Unified TDIR workspace",
              "Investigation & response",
              "Work one incident story",
              "Bring findings, investigations, cases, and response activity into the unified Enterprise Security experience."
            ],
            [
              "Finding-based detections",
              "Detection & analytics",
              "Preserve more risk context",
              "Create findings that can be grouped and investigated instead of relying only on the legacy notable-event workflow."
            ],
            [
              "SOAR Cloud pairing",
              "Automation & AI",
              "Launch automation in context",
              "Pair Enterprise Security with Splunk SOAR Cloud so analysts can run actions and playbooks while working an investigation."
            ]
          ],
          "technicalChanges": [
            {
              "component": "Security investigation data model",
              "domain": "Findings & cases",
              "changeType": "Architecture changed",
              "actionLevel": "Required",
              "from": "Legacy notable events and investigations",
              "to": "Findings, finding groups, and unified investigations",
              "implication": "Saved searches, custom fields, dashboards, and procedures built around legacy notable-event objects do not automatically become equivalent finding workflows.",
              "action": "Inventory custom correlation-search stanzas and downstream consumers, preserve required legacy investigation history, and validate the new finding pipeline before cutover.",
              "source": "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.7/upgrading/upgrade-splunk-enterprise-security"
            },
            {
              "component": "Index and technology-add-on layout",
              "domain": "Data model & storage",
              "changeType": "New dependencies",
              "actionLevel": "Required",
              "from": "Enterprise Security 7.x index and add-on baseline",
              "to": "Enterprise Security 8.x indexes and updated supporting technology add-ons",
              "implication": "An application-only install can leave indexers without the supporting package required by the new security data path.",
              "action": "Deploy the documented indexer technology add-on before installing Enterprise Security 8 on the search tier.",
              "source": "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.7/upgrading/upgrade-splunk-enterprise-security"
            }
          ],
          "requirements": [
            [
              "Use 7.3.2 as the bridge from 6.x or earlier",
              "Splunk requires environments on Enterprise Security 6.x or earlier to upgrade to 7.3.2 before moving to any 8.x release.",
              "Blocker",
              "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.7/upgrading/upgrade-splunk-enterprise-security",
              true
            ],
            [
              "Back up the search tier and KV Store",
              "The move to Enterprise Security 8 is one-way. Take the documented full search-head and KV Store backups and retain the restoration path before installation.",
              "Blocker",
              "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.7/upgrading/upgrade-splunk-enterprise-security",
              true
            ],
            [
              "Preserve required legacy investigations",
              "Legacy investigations are not available in the new interface after the upgrade unless they are preserved through Splunk's documented process.",
              "Plan",
              "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.7/upgrading/upgrade-splunk-enterprise-security",
              true
            ]
          ]
        },
        "8.1": {
          "date": "June 2025",
          "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.1/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
          "features": [
            [
              "Detection version comparison",
              "Detection & analytics",
              "Review change with context",
              "Compare detection revisions before promoting or troubleshooting a change."
            ],
            [
              "On-premises SOAR pairing",
              "Automation & AI",
              "Extend response choice",
              "Pair an on-premises Splunk SOAR deployment with the unified Enterprise Security workflow."
            ],
            [
              "Saved Analyst Queue views",
              "Investigation & response",
              "Return to the right work",
              "Save queue filters and views for repeatable analyst workflows."
            ]
          ],
          "requirements": []
        },
        "8.2": {
          "date": "September 2025",
          "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.2/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
          "features": [
            [
              "AI-assisted investigation",
              "Automation & AI",
              "Accelerate initial analysis",
              "Use AI assistance to summarize findings and support investigation workflows where the feature is entitled and available."
            ],
            [
              "Detection test and validation",
              "Detection & analytics",
              "Ship safer detections",
              "Test, validate, and audit detection changes with a clearer version history."
            ],
            [
              "Hybrid SOAR pairing",
              "Automation & AI",
              "Coordinate response across deployment models",
              "Pair supported SOAR deployments with Enterprise Security investigation workflows."
            ]
          ],
          "requirements": []
        },
        "8.3": {
          "date": "November 2025",
          "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.3/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
          "features": [
            [
              "Detection version management",
              "Detection & analytics",
              "Govern the detection lifecycle",
              "Manage detection versions and review activity from the product interface."
            ],
            [
              "Entity risk scoring",
              "Risk & exposure",
              "Prioritize the riskiest entities",
              "Use entity-centered risk scoring to focus investigation and response."
            ],
            [
              "Pinned and nested findings",
              "Investigation & response",
              "Keep complex evidence organized",
              "Pin important findings and use nested groupings while working an investigation."
            ]
          ],
          "technicalChanges": [
            {
              "component": "Analyst Queue storage",
              "domain": "Search & KV Store",
              "changeType": "Performance changed",
              "actionLevel": "Review",
              "from": "Earlier queue storage and query behavior",
              "to": "KV Store performance improvements for Analyst Queue workloads",
              "implication": "Large queues benefit from the new implementation, but custom searches or operational baselines should be re-measured.",
              "action": "Re-run queue performance and search-concurrency checks with production-like volumes.",
              "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.3/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security"
            }
          ],
          "requirements": []
        },
        "8.4": {
          "date": "February 2026",
          "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.4/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
          "features": [
            [
              "Detection Studio",
              "Detection & analytics",
              "Build detections with clearer guidance",
              "Create and refine detections in a purpose-built authoring experience."
            ],
            [
              "Simplified findings and investigations",
              "Investigation & response",
              "Reduce analyst friction",
              "Work findings and investigations through a more focused interface."
            ],
            [
              "Detection version controls",
              "Detection & analytics",
              "Make changes auditable",
              "Use version controls while accounting for the maintenance-release status documented by Splunk."
            ]
          ],
          "technicalChanges": [
            {
              "component": "Detection versioning",
              "domain": "Detection content",
              "changeType": "Maintenance behavior",
              "actionLevel": "Review",
              "from": "Versioning enabled by default in 8.4.0",
              "to": "Versioning disabled in the 8.4.1 maintenance release",
              "implication": "Behavior differs inside the same minor line; treating 8.4 as a single undifferentiated target can produce the wrong expectation.",
              "action": "Target the supported maintenance release and verify the documented versioning state before rollout.",
              "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.4/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security"
            }
          ],
          "requirements": [
            [
              "Replace older finding-based detections",
              "Splunk warns that some finding-based detections created in earlier releases can stop working after the 8.4 transition. Inventory, update, and test them before production.",
              "Blocker",
              "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.7/upgrading/upgrade-splunk-enterprise-security",
              true
            ],
            [
              "Use the supported 8.4 maintenance release",
              "Splunk directs customers to 8.4.1 rather than 8.4.0. Reconcile maintenance-level guidance before scheduling the change.",
              "Validate",
              "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.4/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
              false
            ]
          ]
        },
        "8.5": {
          "date": "April 2026",
          "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.5/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
          "features": [
            [
              "Detection tuning and promotion",
              "Detection & analytics",
              "Separate test from production",
              "Tune and validate detection content before promoting it into production use."
            ],
            [
              "Exposure Analytics",
              "Risk & exposure",
              "Connect exposures to security work",
              "Bring exposure context into prioritization and investigation."
            ],
            [
              "SOAR app administration in ES",
              "Automation & AI",
              "Manage automation closer to analysts",
              "Configure supported SOAR apps from the Enterprise Security experience."
            ],
            [
              "Built-in response plans",
              "Investigation & response",
              "Standardize common investigations",
              "Apply reusable response plans to guide consistent analyst action."
            ]
          ],
          "technicalChanges": [
            {
              "component": "Enterprise Security workload placement",
              "domain": "Search workload",
              "changeType": "Control added",
              "actionLevel": "Review",
              "from": "Shared search workload defaults",
              "to": "Enterprise Security workload-pool configuration support",
              "implication": "The capability can isolate security workloads, but poor pool sizing can move rather than remove contention.",
              "action": "Baseline scheduled-search demand and validate workload-pool policy under representative detection volume.",
              "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.5/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security"
            }
          ],
          "requirements": []
        },
        "8.6": {
          "date": "July 2026",
          "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.6/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
          "features": [
            [
              "Agentic SOC capabilities",
              "Automation & AI",
              "Compress repetitive investigation work",
              "Use supported detection, triage, malware, phishing, guided-response, and automation agents when entitled and available."
            ],
            [
              "Team Queue and activity history",
              "Investigation & response",
              "Coordinate analyst ownership",
              "Use team-aware work queues and activity history to make handoffs and changes visible."
            ],
            [
              "UEBA-connected cloud detections",
              "Risk & exposure",
              "Broaden behavioral context",
              "Use documented behavioral-analytics capabilities for eligible cloud-connected deployments."
            ],
            [
              "Detection Studio improvements",
              "Detection & analytics",
              "Refine content faster",
              "Build, preview, and manage detections through the expanded authoring workflow."
            ]
          ],
          "technicalChanges": [
            {
              "component": "AI model runtime",
              "domain": "Data boundary & AI",
              "changeType": "Service dependency",
              "actionLevel": "Review",
              "from": "Local security analytics workflows",
              "to": "Eligible AI features can use Splunk-hosted or Azure OpenAI model services",
              "implication": "Model choice, regional availability, entitlement, and the documented data boundary matter before sensitive security workflows are enabled.",
              "action": "Confirm edition, region, model runtime, data-handling terms, and approved use cases with the Splunk team.",
              "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.6/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security"
            },
            {
              "component": "Enterprise Security 8.6 maintenance level",
              "domain": "Security hardening",
              "changeType": "Security fix floor",
              "actionLevel": "Required",
              "from": "Enterprise Security versions below 8.6.1",
              "to": "Enterprise Security 8.6.1 or higher",
              "implication": "Earlier 8.6 maintenance levels are affected by documented Analyst Queue SPL injection and UEBA search-macro permission vulnerabilities.",
              "action": "Use Enterprise Security 8.6.1 or higher and verify the installed maintenance release rather than treating 8.6 as an undifferentiated target.",
              "source": "https://advisory.splunk.com/advisories/SVD-2026-0807"
            }
          ],
          "requirements": [
            [
              "Use Enterprise Security 8.6.1 or higher",
              "Splunk's August 19, 2026 security advisory identifies releases below 8.6.1 as affected and sets 8.6.1 as the fixed version.",
              "Blocker",
              "https://advisory.splunk.com/advisories/SVD-2026-0807",
              true
            ],
            [
              "Check the platform requirement for updated navigation",
              "Splunk documents the updated Enterprise Security navigation experience with Enterprise Security 8.6 and Splunk Platform 10.4. Do not promise the same navigation on an older host.",
              "Validate",
              "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.6/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
              false
            ],
            [
              "Replace deprecated threat-intelligence feeds",
              "URLHaus and the Abuse SSL IP Blacklist are deprecated in this line. The replacement URLHaus source requires an API key.",
              "Plan",
              "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.6/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
              true
            ]
          ]
        },
        "8.7": {
          "date": "September–October 2026",
          "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.7/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
          "features": [
            [
              "AI SOC Analyst",
              "Automation & AI",
              "Advance investigations with guided analysis",
              "Use the Premier-edition AI SOC Analyst after Splunk enables access for the entitled deployment."
            ],
            [
              "Connector and Automation Builder agents",
              "Automation & AI",
              "Create integrations and workflows faster",
              "Use Connector Builder in Premier; starting with Enterprise Security 8.7.1 it is turned on for all eligible users. Automation Builder remains listed for Essentials and Premier."
            ],
            [
              "Enterprise Security on MCP",
              "Integrations & content",
              "Expose governed security tools",
              "Use the Essentials-edition MCP capability—also included in Premier—to connect Enterprise Security context to supported AI clients."
            ],
            [
              "Detection Builder improvements",
              "Detection & analytics",
              "Move from idea to tested logic",
              "Use the Essentials-edition Detection Builder enhancements, which are also included in Premier, to create and refine detections."
            ]
          ],
          "technicalChanges": [
            {
              "component": "Custom secondary navigation",
              "domain": "UI configuration",
              "changeType": "Customization conflict",
              "actionLevel": "Required",
              "from": "Customized secondary-navigation default.xml",
              "to": "Enterprise Security 8.7 navigation baseline",
              "implication": "Existing navigation customization can conflict with the new default layout.",
              "action": "Back up default.xml, restore the Enterprise Security default, then deliberately reapply and test required customization.",
              "source": "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.7/upgrading/upgrade-splunk-enterprise-security"
            }
          ],
          "requirements": [
            [
              "Install from the CLI on Splunk Enterprise 10.x",
              "Splunk documents that Enterprise Security 8 cannot be uploaded through the Splunk Web app manager on Splunk Enterprise 10.x; use the supported CLI installation path.",
              "Blocker",
              "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.7/upgrading/upgrade-splunk-enterprise-security",
              true,
              "enterprise",
              [
                "10.0",
                "10.2",
                "10.4",
                "10.6"
              ]
            ],
            [
              "Confirm Enterprise Security 8.7 edition and eligibility",
              "Enterprise Security 8.7.1 turns on Connector Builder Agent for all eligible users and continues to list it as Premier. AI SOC Analyst still requires Splunk enablement. Automation Builder is listed for Essentials and Premier; Enterprise Security on MCP and Detection Builder are listed for Essentials and are also included in Premier.",
              "Validate",
              "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.7/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
              false
            ],
            [
              "Grant model-listing capability where AITK is used",
              "Enterprise Security 8.7 with AI Toolkit 6.0.2 requires the list_models capability for users who need to list models.",
              "Validate",
              "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.7/upgrading/upgrade-splunk-enterprise-security",
              false
            ],
            [
              "Reapply custom secondary navigation",
              "Back up the existing navigation configuration, restore the 8.7 default, and reapply only the customization that still passes validation.",
              "Plan",
              "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.7/upgrading/upgrade-splunk-enterprise-security",
              true
            ]
          ]
        },
        "8.8": {
          "date": "November 4, 2026 · General Availability",
          "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.8/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
          "features": [
            [
              "Investigation aggregation",
              "Investigation & response",
              "Connect related security work",
              "Route related findings and finding groups into configurable cross-domain investigations. Confirm feature access and the applicable edition before planning adoption."
            ],
            [
              "Detection rerun",
              "Detection & analytics",
              "Recover missed detection windows",
              "Rerun detections that were skipped or failed during an outage or error so historical search windows can be recovered."
            ],
            [
              "Quick search and advanced filtering",
              "Investigation & response",
              "Narrow analyst work faster",
              "Use the 8.8 queue search and filter changes to find relevant work while preserving role and access checks."
            ],
            [
              "Exposure Analytics for assets and users",
              "Risk & exposure",
              "Prioritize gaps in security controls",
              "ES 8.8 adds Entity posture metrics, Entity profile rules and Entity actions. Entity analysis shows posture and profile context during investigations. The release notes list these additions under Essentials, which Premier includes. Check configuration and availability for your deployment."
            ]
          ],
          "technicalChanges": [
            {
              "component": "ES 8.8 Mission Control migration window",
              "domain": "Upgrade sequencing",
              "changeType": "Maintenance planning",
              "actionLevel": "Review",
              "from": "In the on-premises search-head upgrade guide, this migration does not extend the ES 8.8 upgrade window on Platform 10.5 or lower.",
              "to": "On a self-managed search head, if Platform 10.6 or later is already installed, upgrading ES to 8.8 extends the maintenance window for the Mission Control incidents migration from KV Store to PostgreSQL.",
              "implication": "For on-premises planning only, Splunk estimates about five additional minutes per GB for the missioncontrol.mc_incidents collection. Volume, record count and environment can extend the estimate. Expect analyst queue interruptions and possible intermittent ES unavailability. If Platform is upgraded to 10.6 or later after ES 8.8, the guide says this migration runs in the background.",
              "action": "For self-managed search heads only. On an existing Platform 10.6 or later host, reduce the mc_incidents collection size and plan an extended maintenance window before upgrading ES to 8.8. Confirm retention obligations first. For the documented retention reduction, change the findings and investigations policy at least 24 hours before the upgrade, then recheck the collection size. If reduction is unsafe, hold the upgrade. Splunk coordinates managed Cloud upgrades.",
              "source": "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.8/upgrading/upgrade-splunk-enterprise-security",
              "supportingSource": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.8/splunk-enterprise-security-release-notes/limitations",
              "cloudImplication": "The on-premises migration estimate does not predict a managed Cloud maintenance window. Ask Splunk Support about expected analyst impact for this stack.",
              "cloudAction": "Splunk coordinates managed Cloud upgrades. Confirm the maintenance window, migration plan and retention requirements with Splunk Support. The self-managed search-head procedure does not apply to your Cloud stack."
            },
            {
              "component": "ES-SOAR hybrid certificate trust",
              "domain": "SOAR pairing & certificates",
              "changeType": "Trust option expanded",
              "actionLevel": "Review",
              "from": "Cloud ES 8.2.x through 8.7.x paired with on-premises SOAR uses certificates signed by a public certificate authority",
              "to": "Cloud ES 8.8.0 and higher can use certificates signed by a private or public certificate authority for the documented hybrid pairing",
              "implication": "The new private-CA path is scoped to the listed ES-SOAR hybrid pairing. It does not establish a platform pairing, SOAR release, region, entitlement or authorization.",
              "action": "Validate the exact ES and SOAR deployment pair, certificate chain, trust distribution, bidirectional HTTPS and rotation procedure before changing the hybrid connection.",
              "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.8/splunk-enterprise-security-release-notes/compatibility-and-regional-availability",
              "verified": "2026-10-22"
            }
          ],
          "requirements": [
            [
              "Confirm ES 8.8 feature access",
              "Splunk documents General Availability on November 4, 2026 after October 21 Controlled Availability. Confirm feature stage, tenant rollout, entitlement and regional authorization separately.",
              "Blocker",
              "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.8/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
              true
            ],
            [
              "Match an exact supported Splunk Enterprise host",
              "The matrix lists ES 8.8 for Enterprise 10.2.x and 10.4.x. Enterprise 10.6.0 lists ES 8.8. Splunk excludes 10.6.1 and 10.6.2. The matrix gives no separate ruling for 10.6.1.0 or 10.6.1.1. No patch exception is listed. Hold packages such as 10.6.1.1 and 10.6.2.5 unless Splunk confirms support.",
              "Blocker",
              "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/compatibility-matrix/splunk-products-version-compatibility/splunk-products-version-compatibility-matrix",
              true,
              "enterprise"
            ],
            [
              "Install from the CLI on Splunk Enterprise 10.x",
              "Splunk documents that Enterprise Security 8.x cannot be uploaded through Splunk Web on an on-premises Splunk Enterprise 10.x deployment; use the supported command-line path.",
              "Blocker",
              "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.8/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
              true,
              "enterprise",
              [
                "10.0",
                "10.2",
                "10.4",
                "10.6"
              ]
            ],
            [
              "Back up the search tier and KV Store",
              "The Enterprise Security 8.x upgrade is one-way and does not automatically back up app content or data. Retain the documented full backup and restoration path before proceeding.",
              "Blocker",
              "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.8/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
              true,
              "enterprise"
            ],
            [
              "Review the listed ES 8.8.0 fixes",
              "Splunk lists BLUERIDGE-26142 for adding a search to a response plan task and ARI-619 for the world-map watermark in Entity Analysis. BLUERIDGE-26180 covers the retention issue affecting findings added automatically to investigations.",
              "Review",
              "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.8/splunk-enterprise-security-release-notes/fixed-issues",
              false
            ],
            [
              "Check the ES 8.8.0 known-issues list",
              "The public article yielded no itemized known issues on November 24. Issue coverage remains unknown.",
              "Validate",
              "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.8/splunk-enterprise-security-release-notes/known-issues",
              true
            ],
            [
              "Check the SECA input after an on-premises ES 8.8 upgrade",
              "For on-premises AI triage, enable Send SH Metadata to SECA under Settings > Data inputs after the upgrade. Splunk disables this input during the upgrade. Coordinate managed Cloud changes with Splunk.",
              "Validate",
              "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.8/upgrading/upgrade-splunk-enterprise-security",
              true,
              "enterprise"
            ],
            [
              "Plan for ES 8.8 migration impact",
              "The default cohosted KV Store migration can degrade ES 8.8 functionality. Confirm the engine and migration state first. On an existing self-managed 10.6 host, confirm retention obligations first. If reduction is unsafe, hold the upgrade. Only if permitted, reduce the mc_incidents collection size and plan an extended maintenance window before upgrading ES to 8.8.",
              "Blocker",
              "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.8/splunk-enterprise-security-release-notes/limitations",
              true,
              "enterprise",
              "10.6"
            ]
          ]
        },
        "8.9": {
          "date": "December 14, 2026 · General Availability",
          "source": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.9/splunk-enterprise-security-release-notes/release-notes-for-splunk-enterprise-security",
          "comparisonOnly": true,
          "features": [],
          "technicalChanges": [
            {
              "component": "ES investigation retention",
              "domain": "Data & storage",
              "changeType": "Shipped default changed",
              "actionLevel": "Review",
              "from": "ES 8.8.0 ships with the global KV Store retention input for investigations enabled.",
              "to": "ES 8.9.0 ships with that global input disabled.",
              "implication": "With retention enabled and the default 90-day age limit, closed investigations in the default Analyst Queue become eligible for archiving after 90 days without an update. A team queue can have a different period. Archiving moves eligible records out of the active KV Store and Mission Control queue into kvcollection_retention_archive. That index has its own retention settings.",
              "action": "Check the effective investigation retention input and each team queue override before and after the change. On a self-managed deployment, check missioncontrol.investigations under KV Store Collection Retention in Splunk Web. For a managed Cloud deployment, confirm the effective settings and maintenance plan with Splunk.",
              "source": "https://help.splunk.com/en/splunk-enterprise-security-8/administer/8.9/investigations/review-retention-policy-for-investigations-in-splunk-enterprise-security",
              "supportingSource": "https://help.splunk.com/en/splunk-enterprise-security-8/administer/8.8/investigations/review-retention-policy-for-investigations-in-splunk-enterprise-security"
            }
          ],
          "requirements": [
            [
              "Review investigation retention before upgrading",
              "The 8.9 upgrade guide gives broader 90-day wording in its version-specific notes and separately calls out the disabled 8.9.0 default in its pre-upgrade guidance. Use the versioned retention policy and your effective settings to determine which investigations are eligible and how long archives are retained.",
              "Review",
              "https://help.splunk.com/en/splunk-enterprise-security-8/install/8.9/upgrading/upgrade-splunk-enterprise-security",
              false
            ]
          ]
        }
      },
      "hostRequirements": {
        "enterprise": {
          "10.6": {
            "releases": [
              "7.3",
              "8.0",
              "8.1",
              "8.2",
              "8.3",
              "8.4",
              "8.5",
              "8.6",
              "8.7"
            ],
            "title": "Verify the current KV Store engine",
            "detail": "ES 8.7 and lower cannot use cohosted KV Store 1.0. Check the current engine first. Stop if already migrated or uncertain. The upgrade guide names ITSI separately and does not clear ES.",
            "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/compatibility-matrix/splunk-products-version-compatibility/splunk-products-version-compatibility-matrix"
          }
        }
      },
      "enterprisePatchChecks": {
        "10.6": {
          "title": "Check the exact Enterprise 10.6 build",
          "byTarget": {
            "8.4": "Enterprise 10.6.0 lists ES 8.4.1 specifically.",
            "8.5": "Enterprise 10.6.0 lists ES 8.5.1 specifically.",
            "8.6": "Enterprise 10.6.0 does not list ES 8.6. Hold this pairing for confirmation.",
            "8.7": "Enterprise 10.6.0 lists ES 8.7.x.",
            "8.8": "Enterprise 10.6.0 lists ES 8.8.",
            "7.3": "Enterprise 10.6.0 does not list ES 7.3. Do not select a later ES line without checking the exact versions.",
            "8.0": "Enterprise 10.6.0 does not list ES 8.0. Do not select a later ES line without checking the exact versions.",
            "8.1": "Enterprise 10.6.0 does not list ES 8.1. Do not select a later ES line without checking the exact versions.",
            "8.2": "Enterprise 10.6.0 does not list ES 8.2. Do not select a later ES line without checking the exact versions.",
            "8.3": "Enterprise 10.6.0 does not list ES 8.3. Do not select a later ES line without checking the exact versions."
          },
          "detail": "Splunk excludes 10.6.1 and 10.6.2. The matrix gives no separate ruling for 10.6.1.0 or 10.6.1.1. No patch exception is listed. Hold packages such as 10.6.1.1 and 10.6.2.5 unless Splunk confirms support. A generic 10.6 selection cannot establish compatibility.",
          "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/compatibility-matrix/splunk-products-version-compatibility/splunk-products-version-compatibility-matrix",
          "deployments": [
            "customer-managed Enterprise 10.6"
          ],
          "engineCheck": "Check the current KV Store engine first. Stop if already migrated or uncertain and confirm the supported sequence with Splunk. The postponement procedure applies before upgrading the platform from 10.2 or 10.4. It does not reverse a completed migration.",
          "engineSource": "https://help.splunk.com/en/splunk-enterprise/administer/admin-manual/10.6/administer-the-app-key-value-store/upgrade-to-a-cohosted-kv-store"
        }
      },
      "enterpriseRows": {
        "10.6": {
          "row": "10.6.0",
          "entries": [
            "8.4.1",
            "8.5.1",
            "8.7.x",
            "8.8"
          ]
        },
        "10.4": {
          "row": "10.4.x",
          "entries": [
            "8.3.0",
            "8.4.1",
            "8.5.1",
            "8.6",
            "8.7",
            "8.8",
            "8.9"
          ]
        },
        "10.2": {
          "row": "10.2.x",
          "entries": [
            "7.3.4",
            "8.1.1",
            "8.2.0",
            "8.2.3",
            "8.3.0",
            "8.4.0",
            "8.4.1",
            "8.5.0",
            "8.5.1",
            "8.6",
            "8.7",
            "8.8",
            "8.9"
          ]
        },
        "10.0": {
          "row": "10.0.x",
          "entries": [
            "7.3.4",
            "8.1.1",
            "8.2.0",
            "8.2.3",
            "8.3.0",
            "8.4.0",
            "8.4.1",
            "8.5.0",
            "8.5.1",
            "8.6"
          ]
        },
        "9.4": {
          "row": "9.4.x",
          "entries": [
            "7.3.2",
            "7.3.3",
            "7.3.4",
            "8.0.2",
            "8.0.3",
            "8.0.40",
            "8.1.0",
            "8.1.1",
            "8.2.0",
            "8.2.3",
            "8.3.0",
            "8.4.0",
            "8.4.1",
            "8.5.0",
            "8.5.1"
          ]
        },
        "9.3": {
          "row": "9.3.x",
          "entries": [
            "7.3.2",
            "7.3.3",
            "7.3.1",
            "8.0.2",
            "8.0.3",
            "8.0.40",
            "8.1.0",
            "8.1.1",
            "8.2.0",
            "8.2.3",
            "8.3.0",
            "8.4.0",
            "8.5.0"
          ],
          "requires": {
            "7.3.1": "Python 3.9"
          }
        },
        "9.2": {
          "row": "9.2.x",
          "entries": [
            "7.3.0",
            "7.3.1",
            "7.3.2",
            "7.3.3",
            "8.0.2",
            "8.0.3",
            "8.0.40"
          ]
        }
      }
    },
    "itsi": {
      "label": "Splunk IT Service Intelligence",
      "latest": "5.0.3",
      "releases": [
        "4.15",
        "4.17",
        "4.18",
        "4.19",
        "4.20",
        "4.21",
        "5.0",
        "5.0.1",
        "5.0.2",
        "5.0.3"
      ],
      "compatibilitySource": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/compatibility-matrix/splunk-products-version-compatibility/splunk-products-version-compatibility-matrix",
      "hostRequirements": {
        "enterprise": {
          "10.6": {
            "releases": [
              "4.21",
              "5.0",
              "5.0.1",
              "5.0.2",
              "5.0.3"
            ],
            "title": "Postpone cohosted KV Store migration for ITSI",
            "detail": "The Enterprise 10.6.0 row lists ITSI 4.21.x and 5.0.x in KV Store mode. It does not establish an exact build pairing for 10.6.1.0, 10.6.1.1 or 10.6.2.5. Check the exact build. ITSI 5.0.x and lower cannot use cohosted KV Store 1.0. Check the engine first. Stop if migration has started or the current state is unknown. Before upgrading from Enterprise 10.2 or 10.4 to 10.6, set postgresMigrateOnStartup=false. In a cluster, verify every member. This cannot reverse a completed migration. Platform pairing does not establish database-engine compatibility.",
            "source": "https://help.splunk.com/en/data-management/splunk-enterprise-admin-manual/10.6/administer-the-app-key-value-store/upgrade-to-a-cohosted-kv-store"
          },
          "10.2": {
            "releases": [
              "5.0.3"
            ],
            "title": "Confirm the exact ITSI 5.0.3 pairing on Enterprise 10.2",
            "detail": "The December 23, 2026 UTC Splunkbase capture lists platform lines 10.4, 10.5, 10.6, 10.7, 10.8 and 10.9 for ITSI 5.0.3. Independent review pending. This listing cannot establish an exact host pairing. The November 25 capture also listed 10.2 and 10.3. Splunk Help lists ITSI 5.0 for Enterprise 10.2.x without an explicit 5.0.x range. Confirm the exact app and Enterprise patches before relying on this pairing.",
            "source": "https://splunkbase.splunk.com/app/1841"
          }
        }
      },
      "relatedAppsSource": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/install-and-upgrade/5.0/planning/itsi-compatibility-with-related-apps-and-add-ons",
      "cloudServiceSource": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.7/information-about-the-service/splunk-cloud-platform-service-details",
      "cloudCurrent": {
        "platform": "10.7",
        "product": "5.0"
      },
      "compatibility": {
        "enterprise": {
          "4.15": [
            "9.2"
          ],
          "4.17": [
            "9.2"
          ],
          "4.18": [
            "9.2",
            "9.3"
          ],
          "4.19": [
            "9.2",
            "9.3",
            "9.4"
          ],
          "4.20": [
            "9.2",
            "9.3",
            "9.4",
            "10.0"
          ],
          "4.21": [
            "9.3",
            "9.4",
            "10.0",
            "10.2",
            "10.4",
            "10.6"
          ],
          "5.0": [
            "10.2",
            "10.4",
            "10.6"
          ],
          "5.0.1": [
            "10.4",
            "10.6"
          ],
          "5.0.2": [
            "10.4",
            "10.6"
          ],
          "5.0.3": [
            "10.4",
            "10.6"
          ]
        }
      },
      "releasesData": {
        "4.15": {
          "date": "Baseline line",
          "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/compatibility-matrix/splunk-products-version-compatibility/splunk-products-version-compatibility-matrix",
          "features": [],
          "requirements": []
        },
        "4.17": {
          "date": "Compatibility milestone",
          "source": "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/compatibility-matrix/splunk-products-version-compatibility/splunk-products-version-compatibility-matrix",
          "features": [],
          "requirements": []
        },
        "4.18": {
          "date": "2024",
          "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/4.18/release-notes/new-features-in-splunk-it-service-intelligence",
          "features": [
            [
              "ML-assisted KPI thresholds",
              "Service health",
              "Set better thresholds faster",
              "Generate threshold recommendations from KPI history and use them as a starting point for adaptive service monitoring."
            ],
            [
              "Entity status remediation",
              "Service health",
              "Trace unhealthy entities to configuration",
              "Navigate from entity status to the discovery search that contributes to the result."
            ],
            [
              "Collapsible service trees",
              "Service health",
              "Focus on the affected dependency",
              "Filter and collapse service trees by severity and depth during root-cause work."
            ],
            [
              "Expanded upgrade prechecks",
              "Platform operations",
              "Find configuration blockers earlier",
              "Detect entity, filtering, and base-search issues before the version change."
            ]
          ],
          "requirements": []
        },
        "4.19": {
          "date": "2025",
          "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/4.19/release-notes/new-features-in-splunk-it-service-intelligence",
          "features": [
            [
              "Service Sandbox",
              "Service health",
              "Model before publishing",
              "Map, simulate, and validate service relationships in a demo environment before production publication."
            ],
            [
              "Configuration Assistant",
              "Platform operations",
              "Turn configuration health into action",
              "Find and remediate issues across services, KPIs, and entities from one dashboard."
            ],
            [
              "Service impact analysis",
              "Service health",
              "Explain a degraded health score",
              "See the KPIs and entities contributing to service-health degradation."
            ],
            [
              "Webhook, Jira, and PagerDuty integrations",
              "Integrations & content",
              "Connect episode work",
              "Send and correlate alert or incident activity through supported integrations."
            ]
          ],
          "requirements": [
            [
              "Run the new upgrade-readiness prechecks",
              "Splunk added checks that run when moving to the next ITSI version, including automatic remediation for documented object issues.",
              "Validate",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/4.19/release-notes/new-features-in-splunk-it-service-intelligence",
              false
            ]
          ]
        },
        "4.20": {
          "date": "2025",
          "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/4.20/release-notes/new-features-in-splunk-it-service-intelligence",
          "features": [
            [
              "KPI drift detection",
              "Service health",
              "Catch slow degradation",
              "Identify gradual or sudden KPI drift so teams can remediate before it becomes a service problem."
            ],
            [
              "Scaled adaptive thresholding",
              "Service health",
              "Apply ML at larger scale",
              "Apply adaptive thresholds to as many as 100,000 KPIs in supported deployments."
            ],
            [
              "Guided alert onboarding",
              "Event operations",
              "Normalize third-party alerts faster",
              "Use a guided workflow to ingest and normalize alert data from external monitoring tools."
            ],
            [
              "Rules Engine queue mode",
              "Event operations",
              "Process bursts more predictably",
              "Use the default queue-processing system to reduce notable-event processing latency."
            ]
          ],
          "technicalChanges": [
            {
              "component": "Rules Engine",
              "domain": "Event processing",
              "changeType": "Default changed",
              "actionLevel": "Review",
              "from": "Earlier notable-event processing mode",
              "to": "Queue mode enabled by default",
              "implication": "Throughput and backlog behavior change, and NATS becomes an operational component to monitor.",
              "action": "Baseline alert volume, validate aggregation latency, and add the NATS Monitoring Dashboard to operating procedures.",
              "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/4.20/release-notes/new-features-in-splunk-it-service-intelligence"
            }
          ],
          "requirements": [
            [
              "Align AI Toolkit and scientific Python",
              "The linked table covers ITSI 5.0.x only. For ITSI 4.20, the AI Toolkit and Python for Scientific Computing pairing is unverified here. Confirm the exact versions and exclusions with Splunk before installation.",
              "Blocker",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/install-and-upgrade/5.0/planning/itsi-compatibility-with-related-apps-and-add-ons",
              true
            ]
          ]
        },
        "4.21": {
          "date": "2025–2026",
          "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/4.21/release-notes/new-features-in-splunk-it-service-intelligence",
          "features": [
            [
              "Event iQ grouping",
              "Event operations",
              "Reduce manual alert correlation",
              "Use machine learning to group alerts and surface actionable episode insights."
            ],
            [
              "Adaptive entity thresholds",
              "Service health",
              "Detect entity-level anomalies",
              "Apply AI-assisted adaptive thresholding to entity data."
            ],
            [
              "Recurring maintenance windows",
              "Event operations",
              "Keep planned work out of the noise",
              "Schedule daily, weekly, monthly, or annual maintenance windows."
            ],
            [
              "Cisco network content pack",
              "Integrations & content",
              "See network health in service context",
              "Ingest and aggregate Catalyst Center and Meraki data into ITSI service views."
            ]
          ],
          "technicalChanges": [
            {
              "component": "Splunk platform APIs",
              "domain": "Custom integrations",
              "changeType": "API version changed",
              "actionLevel": "Required",
              "from": "Custom scripts can depend on Splunk v1 APIs",
              "to": "Splunk 10 and ITSI 4.21 support Splunk v2 APIs",
              "implication": "Custom applications that keep calling disabled or superseded v1 endpoints can fail after the platform transition.",
              "action": "Inventory custom API clients, move them to v2 endpoints, and test authentication and response handling.",
              "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/4.21/release-notes/new-features-in-splunk-it-service-intelligence"
            },
            {
              "component": "Rules Engine Java runtime",
              "domain": "Runtime",
              "changeType": "Runtime floor",
              "actionLevel": "Required",
              "from": "ITSI 4.21.2 and earlier can use Java 8, 11, or 17",
              "to": "ITSI 4.21.3 requires Java 17 and supports through Java 21",
              "implication": "Java 8 and 11 are no longer supported for the 4.21.3 Rules Engine.",
              "action": "Install and validate a supported Java 17–21 runtime before updating to ITSI 4.21.3 or later.",
              "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/4.21/release-notes/new-features-in-splunk-it-service-intelligence"
            }
          ],
          "requirements": [
            [
              "Move custom clients to Splunk v2 APIs",
              "ITSI 4.21 and Splunk 10 support v2 APIs. Splunk says custom scripts and applications must be updated.",
              "Blocker",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/4.21/release-notes/new-features-in-splunk-it-service-intelligence",
              true
            ],
            [
              "Match Python mode to the platform",
              "The linked table covers ITSI 5.0.x only. It does not establish the Python version for ITSI 4.21 on your host. Verify the Python mode for the exact ITSI and platform patches with Splunk before upgrading.",
              "Validate",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/install-and-upgrade/5.0/planning/itsi-compatibility-with-related-apps-and-add-ons",
              true
            ],
            [
              "Upgrade Java for ITSI 4.21.3+",
              "Java 17 is the minimum supported runtime and Java 21 is supported; Java 8 and 11 are no longer supported for this maintenance level.",
              "Blocker",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/4.21/release-notes/new-features-in-splunk-it-service-intelligence",
              true
            ]
          ]
        },
        "5.0": {
          "date": "2026",
          "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence",
          "features": [
            [
              "Event iQ Detect and Diagnose",
              "Automation & AI",
              "Move from episode to likely cause",
              "Use AI-assisted summarization and root-cause context for eligible episode workflows."
            ],
            [
              "Redesigned Episode Review",
              "Event operations",
              "Triage with more context",
              "Use enhanced summaries, flexible aggregation, and a refreshed review experience."
            ],
            [
              "Expanded monitoring integrations",
              "Integrations & content",
              "Onboard more operational signals",
              "Use documented integrations for Dynatrace, Zabbix, Oracle Enterprise Manager, and Datadog."
            ],
            [
              "Team-aware ownership and sharing",
              "Service health",
              "Make operational ownership explicit",
              "Apply team RBAC, service sharing, and ownership to service-intelligence work."
            ]
          ],
          "technicalChanges": [
            {
              "component": "ITSI Python runtime",
              "domain": "Runtime & apps",
              "changeType": "Runtime changed",
              "actionLevel": "Required",
              "from": "Verify the installed Python runtime for the exact ITSI 4.x and platform patches",
              "to": "Python 3.13 for the ITSI 5.0 release line",
              "implication": "Private apps, algorithms, scripts, and packaged dependencies that are not Python 3.13-compatible can fail.",
              "action": "Run the documented Python migration assessment, update code and dependencies, and test every ITSI extension on the target platform.",
              "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/install-and-upgrade/5.0/planning/itsi-compatibility-with-related-apps-and-add-ons"
            },
            {
              "component": "Related apps and add-ons",
              "domain": "Dependency stack",
              "changeType": "Compatibility set changed",
              "actionLevel": "Required",
              "from": "ITSI 4.x-era CIM, content packs, ticketing add-ons, and AI Toolkit",
              "to": "Documented compatibility for dependencies used with ITSI 5.0.x. Verify each installed integration against your exact patch.",
              "implication": "Updating only the ITSI package can leave required or optional integrations on an incompatible dependency line.",
              "action": "Check the apps you use against the version-specific table. The Cloud Connect 1.1.0 row names ITSI 5.0 and 5.0.1. Verify 5.0.2 and 5.0.3 separately.",
              "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/install-and-upgrade/5.0/planning/itsi-compatibility-with-related-apps-and-add-ons"
            }
          ],
          "requirements": [
            [
              "Complete the Python 3.13 migration",
              "ITSI 5.0 uses Python 3.13. Validate private apps, custom scripts, algorithms, and their packaged libraries before the upgrade.",
              "Blocker",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/install-and-upgrade/5.0/planning/itsi-compatibility-with-related-apps-and-add-ons",
              true
            ],
            [
              "Reconcile the complete dependency matrix",
              "CIM, AI Toolkit, scientific Python, Content Packs, ServiceNow, Jira, AI Assistant, Cloud Connect, MCP, and SAP components are conditional but version-specific when used.",
              "Blocker",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/install-and-upgrade/5.0/planning/itsi-compatibility-with-related-apps-and-add-ons",
              true
            ],
            [
              "Validate TLS and certificate integrations",
              "ITSI inherits the target platform's TLS 1.3 and OpenSSL changes. Test outbound integrations, compiled extensions, certificates, and cipher compatibility.",
              "Validate",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence",
              true
            ]
          ]
        },
        "5.0.1": {
          "date": "August 2026",
          "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence",
          "features": [
            [
              "ITSI MCP tools",
              "Integrations & content",
              "Connect approved assistants to ITSI",
              "Use documented MCP tools to expose governed ITSI functions to supported AI clients."
            ],
            [
              "Security hardening",
              "Platform operations",
              "Reduce application attack surface",
              "Apply security improvements across Event Analytics, data integrations, Glass Tables, Entity Detail, Service Sandbox, and RBAC."
            ],
            [
              "Prioritized episode policies",
              "Event operations",
              "Apply deterministic aggregation order",
              "Use the always-enabled policy-prioritization model for episode aggregation."
            ]
          ],
          "technicalChanges": [
            {
              "component": "Notable Event Aggregation Policy order",
              "domain": "Event processing",
              "changeType": "Behavior enforced",
              "actionLevel": "Required",
              "from": "Policy prioritization can be disabled",
              "to": "Policy prioritization is always enabled; opt-out is removed",
              "implication": "Overlapping aggregation policies can group alerts differently when explicit priority was not previously part of the design.",
              "action": "Review policy order and overlapping match criteria, then replay representative alert traffic before rollout.",
              "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence"
            },
            {
              "component": "ServiceNow alert action",
              "domain": "Ticketing integration",
              "changeType": "Parameter renamed",
              "actionLevel": "Required",
              "from": "worknotes parameter",
              "to": "work_notes parameter",
              "implication": "Custom actions or automation that keep the earlier parameter name can stop populating work notes.",
              "action": "Update saved actions and custom integration code to use work_notes, then test create/update flows.",
              "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence"
            }
          ],
          "requirements": [
            [
              "Rehearse the enforced episode-policy order",
              "ITSI 5.0.1 removes the opt-out for NEAP prioritization. Validate overlapping policies and expected episode grouping with production-like alerts.",
              "Blocker",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence",
              true
            ],
            [
              "Update ServiceNow work-note parameters",
              "Change custom uses of worknotes to work_notes and validate both create and update actions.",
              "Blocker",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence",
              true
            ],
            [
              "Use Java 17 or 21",
              "ITSI 5.0.1 requires Java 17 at minimum and supports Java 21. Java 8 and Java 11 are not supported.",
              "Blocker",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence",
              true
            ]
          ]
        },
        "5.0.2": {
          "date": "September 17, 2026",
          "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence",
          "features": [
            [
              "Paginated ITSI MCP results",
              "Integrations & content",
              "Work through larger investigation results",
              "Use stateless count and offset parameters with the documented episodes, impacted-objects, and external-links tools."
            ],
            [
              "Event-action reliability fixes",
              "Event operations",
              "Reduce manual recovery and rework",
              "Apply fixes for episode-policy actions, timeline column order, multiline comments, NATS worker recovery, and HTTPS webhook certificate verification."
            ]
          ],
          "technicalChanges": [
            {
              "component": "ITSI MCP result retrieval",
              "domain": "APIs & integrations",
              "changeType": "Pagination added",
              "actionLevel": "Review",
              "from": "The three documented MCP investigation tools return results without count and offset controls",
              "to": "SA-ITOA_get_episodes, SA-ITOA_get_impacted_objects, and SA-ITOA_get_external_links support stateless count and offset pagination",
              "implication": "Clients can retrieve large result sets in pages, but custom consumers must deliberately continue until all required results have been collected.",
              "action": "Review approved MCP clients and automations, set suitable page sizes, and test multi-page result handling where large investigations are expected.",
              "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence"
            },
            {
              "component": "ITSI-bundled third-party libraries",
              "domain": "Dependency stack",
              "changeType": "Libraries updated",
              "actionLevel": "Review",
              "from": "The ITSI 5.0.1 bundled dependency baseline",
              "to": "ITSI 5.0.2 bundles ip-address 10.1.1, svgo 3.3.3, postcss 8.5.15, Bouncy Castle LTS 2.73.7, nanoid 3.3.8, Log4j API 2.25.4, DOMPurify 3.4.12, pip 26.1.2, and decode-uri-component 0.2.2",
              "implication": "The product-owned runtime and library baseline changes even when customer-owned apps and packages are unchanged.",
              "action": "Re-run security and compatibility validation for private extensions that interact with ITSI, and do not replace Splunk-bundled packages independently.",
              "source": "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence"
            }
          ],
          "requirements": [
            [
              "Validate MCP pagination where used",
              "ITSI 5.0.2 adds count and offset parameters to three MCP tools. Test approved clients against large result sets and confirm that multi-page retrieval is complete.",
              "Validate",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence",
              false
            ],
            [
              "Retest affected event and integration flows",
              "If the deployment uses NEAP actions, custom Episode Event Timeline columns, multiline comments, NATS processing, or HTTPS webhooks, verify the documented 5.0.2 fixes in a representative environment.",
              "Validate",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/fixed-issues-in-splunk-it-service-intelligence",
              false
            ]
          ]
        },
        "5.0.3": {
          "date": "October 28, 2026",
          "source": "https://splunkbase.splunk.com/app/1841",
          "features": [
            [
              "Cloud Service Discovery and KPI base-search preview",
              "Service health",
              "Review a draft service model from indexed data",
              "The ITSI 5.0 release notes document Cloud Service Discovery for 5.0.3. KPI base search is a preview, off by default, and requires Splunk enablement.",
              "ITSI Cloud 5.0.3 · KPI base-search preview",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence"
            ]
          ],
          "requirements": [
            [
              "Check the ITSI 5.0.3 package listing",
              "The December 23, 2026 UTC Splunkbase capture lists platform lines 10.4, 10.5, 10.6, 10.7, 10.8 and 10.9 for ITSI 5.0.3. Independent review pending. This listing cannot establish an exact host pairing. The November 25 capture of this same package recorded the broader listing: “Splunkbase lists platform lines 10.2, 10.3, 10.4, 10.5, 10.6, 10.7 and 10.8 for the 5.0.3 package.” Splunk Help lists ITSI 5.0 on Enterprise 10.2.x without a patch range. Confirm the exact pairing and the managed Cloud stack separately.",
              "Validate",
              "https://splunkbase.splunk.com/app/1841",
              false
            ],
            [
              "Validate the exact host and managed stack",
              "Independent review pending. The customer-managed matrix lists ITSI 5.0.x on the 10.4.x and 10.6.0 rows. Its 10.6.x note specifies KV Store mode. The note does not list 10.6.1.0 or 10.6.1.1 as separate rows. Verify the exact maintenance package and storage mode. Its Enterprise 10.2.x row lists 5.0 without an explicit patch range. Verify that exact pairing separately. Cloud Service Details list a service line. Confirm the exact stack patch and feature enablement.",
              "Validate",
              "https://help.splunk.com/en/splunk-enterprise/release-notes-and-updates/compatibility-matrix/splunk-products-version-compatibility/splunk-products-version-compatibility-matrix",
              false
            ],
            [
              "Review Service Discovery inputs and draft recommendations",
              "ITSI-46607 can omit Content Pack context when the catalog returns HTTP 503. ITSI-46608 can prevent index metadata when the selected indexes have no searchable data in the lookback window. Review context before publishing and allow the eligible summarization run to complete.",
              "Validate",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/known-issues-in-splunk-it-service-intelligence",
              false
            ],
            [
              "Confirm preview enablement before using KPI base searches",
              "The Cloud 5.0.3 KPI base-search preview is off by default and must be enabled by Splunk. Verify applicable availability and review the draft before publishing.",
              "Validate",
              "https://help.splunk.com/en/splunk-it-service-intelligence/splunk-it-service-intelligence/release-notes-and-resources/5.0/release-notes/new-features-in-splunk-it-service-intelligence",
              false
            ]
          ]
        }
      },
      "enterpriseRows": {
        "10.6": {
          "row": "10.6.0",
          "entries": [
            "4.21.x",
            "5.0.x"
          ]
        },
        "10.4": {
          "row": "10.4.x",
          "entries": [
            "4.21.x",
            "5.0.x"
          ]
        },
        "10.2": {
          "row": "10.2.x",
          "entries": [
            "4.21.1",
            "5.0"
          ],
          "requires": {
            "4.21.1": "Python 3.9"
          }
        },
        "10.0": {
          "row": "10.0.x",
          "entries": [
            "4.21.x",
            "4.20.1"
          ]
        },
        "9.4": {
          "row": "9.4.x",
          "entries": [
            "4.21.x",
            "4.20.x",
            "4.19.x"
          ]
        },
        "9.3": {
          "row": "9.3.x",
          "entries": [
            "4.21.x",
            "4.20.x",
            "4.19.x",
            "4.18.x"
          ],
          "requires": {
            "4.18.x": "Python 3.9"
          }
        },
        "9.2": {
          "row": "9.2.x",
          "entries": [
            "4.20.x",
            "4.19.x",
            "4.18.x",
            "4.17.x",
            "4.15.x"
          ]
        }
      }
    },
    "observability": {
      "label": "Splunk Observability Cloud",
      "latest": "Nov 2026",
      "releases": [
        "Nov 2024",
        "Mar 2025",
        "Sep 2025",
        "Jan 2026",
        "Apr 2026",
        "Jul 2026",
        "Sep 2026",
        "Oct 2026",
        "Nov 2026"
      ],
      "releaseOverview": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/release-notes-overview",
      "collectorSource": "https://help.splunk.com/en/splunk-observability-cloud/manage-data/splunk-distribution-of-the-opentelemetry-collector/get-started-with-the-splunk-distribution-of-the-opentelemetry-collector",
      "releasesData": {
        "Nov 2024": {
          "date": "November 2024",
          "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/november-2024",
          "features": [],
          "requirements": []
        },
        "Mar 2025": {
          "date": "March 2025",
          "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/march-2025",
          "features": [
            [
              "Service-centric APM",
              "APM & troubleshooting",
              "Reach unhealthy services faster",
              "Use the redesigned service map, service-first navigation, and error-based troubleshooting to isolate likely causes."
            ],
            [
              "AI context inside Splunk Cloud search",
              "Automation & AI",
              "Bring observability into investigations",
              "Use the Observability AI Assistant tab in Splunk Cloud Related Content when AI Assistant and Unified Identity are enabled."
            ],
            [
              "Recurring Synthetics downtime",
              "Digital experience",
              "Protect SLAs from planned work",
              "Align synthetic monitoring downtime with recurring maintenance windows."
            ],
            [
              "MFA-enabled synthetic tests",
              "Digital experience",
              "Test protected journeys",
              "Run supported synthetic journeys that require time-based one-time passwords."
            ]
          ],
          "requirements": [
            [
              "Confirm Unified Identity for cross-product AI context",
              "The Observability AI Assistant experience in Splunk Cloud Related Content requires both AI Assistant entitlement and Unified Identity.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/march-2025",
              false
            ]
          ]
        },
        "Sep 2025": {
          "date": "September 2025",
          "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2025",
          "features": [
            [
              "Call Graph Profiling",
              "APM & troubleshooting",
              "See code-level execution",
              "Collect call stacks and inspect method execution while troubleshooting application performance."
            ],
            [
              "Business transaction view",
              "APM & troubleshooting",
              "Follow critical transactions",
              "Monitor transaction performance and preserve context through service-map drilldowns."
            ],
            [
              "Unified workflow navigation",
              "Dashboards & experience",
              "Find work by task",
              "Use the Digital Experience section, clearer terminology, recents, and favorites."
            ],
            [
              "Alert enrichment for Synthetics",
              "Digital experience",
              "Send more useful alerts",
              "Add detector context through alert-enrichment variables."
            ]
          ],
          "technicalChanges": [
            {
              "component": "Browser RUM Core Web Vitals",
              "domain": "RUM data model",
              "changeType": "Metric removed",
              "actionLevel": "Required",
              "from": "rum.webvitals.fid",
              "to": "Interaction to Next Paint metrics",
              "implication": "Charts, detectors, and exports that still query First Input Delay can lose data after the documented removal date.",
              "action": "Replace FID queries and thresholds with the documented INP metric names before November 15, 2025.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2025"
            },
            {
              "component": "Observability navigation vocabulary",
              "domain": "UI & runbooks",
              "changeType": "Names changed",
              "actionLevel": "Review",
              "from": "Detectors and SLOs, Log Observer, Metric Finder",
              "to": "Alerts, Logs, Metrics",
              "implication": "Training, runbooks, deep links, and support procedures can use labels that no longer match the interface.",
              "action": "Update operating documentation and validate saved links used by responders.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2025"
            }
          ],
          "requirements": [
            [
              "Move Browser RUM from FID to INP",
              "Splunk removed the FID field from the RUM data model after documenting INP as the replacement. Update every chart, detector, API consumer, and export that references FID.",
              "Blocker",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2025",
              true
            ],
            [
              "Upgrade and validate the RUM browser agent",
              "The release includes Browser RUM agent 1.0.0. Follow the documented agent-upgrade path and test data shape, session continuity, and dashboards.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2025",
              false
            ]
          ]
        },
        "Jan 2026": {
          "date": "January 2026",
          "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/january-2026",
          "features": [
            [
              "New Kubernetes experience",
              "Infrastructure & Kubernetes",
              "Troubleshoot without losing context",
              "Use denser tables, OTel tags, related entities, YAML comparison, HPA entities, and an in-context detail flyout."
            ],
            [
              "Histogram archive and restore",
              "Usage & governance",
              "Retain history at lower real-time cost",
              "Archive histogram metrics and restore them on demand through Metrics Pipeline Management."
            ],
            [
              "Multi-dimension APM MetricSets",
              "APM & troubleshooting",
              "Filter services with more precision",
              "Create Monitoring MetricSets with as many as five custom dimensions."
            ],
            [
              "PostgreSQL Database Monitoring",
              "APM & troubleshooting",
              "Connect queries to applications",
              "Correlate PostgreSQL query behavior with the Java applications that originate it."
            ]
          ],
          "technicalChanges": [
            {
              "component": "Kubernetes experience",
              "domain": "Collector & UI",
              "changeType": "Version floor",
              "actionLevel": "Required",
              "from": "Classic Kubernetes navigator and earlier Collector",
              "to": "New Kubernetes experience with Collector 0.138.1 or later for full functionality",
              "implication": "Opening the new interface does not create the entity properties and telemetry required by every feature.",
              "action": "Upgrade the Splunk OpenTelemetry Collector for Kubernetes to 0.138.1 or later, validate pipelines, then opt in to the new experience.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/january-2026"
            }
          ],
          "requirements": [
            [
              "Upgrade Kubernetes Collectors to 0.138.1+",
              "Splunk requires Collector 0.138.1 or later for access to all features in the new Kubernetes experience.",
              "Blocker",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/january-2026",
              true
            ],
            [
              "Move runbooks off the classic navigator",
              "The classic Kubernetes navigator was scheduled for deprecation by February 2026. Validate replacement views, filters, dashboards, and responder training.",
              "Plan",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/january-2026",
              true
            ]
          ]
        },
        "Apr 2026": {
          "date": "April 2026",
          "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/april-2026",
          "features": [
            [
              "Metric Explorer",
              "Usage & governance",
              "Find coverage before building",
              "Explore metrics by entity or name, filter by dimensions, and inspect population coverage before creating charts or alerts."
            ],
            [
              "Automatic APM–infrastructure context",
              "APM & troubleshooting",
              "Correlate services and hosts with less setup",
              "Populate Related Content on APM views for OpenTelemetry users without requiring the SignalFx exporter."
            ],
            [
              "Secure Application",
              "Risk & exposure",
              "Prioritize live runtime risk",
              "Use the existing Splunk OpenTelemetry distribution for runtime attack detection alongside vulnerability monitoring."
            ],
            [
              "Subscription usage 2.0",
              "Usage & governance",
              "See entitlement consumption together",
              "Monitor usage across infrastructure, APM, Synthetics, and RUM in one view."
            ]
          ],
          "technicalChanges": [
            {
              "component": "APM to infrastructure correlation",
              "domain": "Collector configuration",
              "changeType": "Configuration simplified",
              "actionLevel": "Review",
              "from": "SignalFx exporter configuration required for Related Content",
              "to": "Related Content auto-populates for OpenTelemetry users without that exporter",
              "implication": "Existing configurations can remain, but teams should understand which pipeline elements are still required for their broader telemetry design.",
              "action": "Validate correlation, then simplify only after confirming no other pipeline depends on the exporter.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/april-2026"
            },
            {
              "component": "RUM Monitoring MetricSet dimensions",
              "domain": "RUM data model",
              "changeType": "Defaults reduced",
              "actionLevel": "Required",
              "from": "Broader page-level dimension set",
              "to": "Most page-level MMS dimensions deactivated by default; used dimensions retained for existing users",
              "implication": "New and existing organizations can see a different metric-dimension footprint, affecting coverage, cardinality, charts, and detectors.",
              "action": "Inventory required dimensions, compare cardinality and coverage, and explicitly enable only those justified by analysis needs.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/april-2026"
            }
          ],
          "requirements": [
            [
              "Validate RUM dimension coverage",
              "Splunk deactivated most page-level RUM MMS dimensions by default for new users and retained only used dimensions for existing users. Confirm critical charts and detectors still have the dimensions they need.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/april-2026",
              true
            ]
          ]
        },
        "Jul 2026": {
          "date": "July 2026",
          "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/july-2026",
          "features": [
            [
              "AI troubleshooting agent",
              "Automation & AI",
              "Move from error to remediation plan",
              "Identify likely causes of APM business-transaction errors and review a suggested remediation plan."
            ],
            [
              "Application overview and trace flowmap",
              "APM & troubleshooting",
              "Keep application context while drilling down",
              "See application health, related instances, service relationships, and the high-level path of a trace."
            ],
            [
              "APM and database correlation",
              "APM & troubleshooting",
              "Connect slow code to database work",
              "Navigate from services and trace waterfalls to correlated database instances and normalized queries."
            ],
            [
              "OpenTelemetry Fleet Management",
              "Telemetry & OpenTelemetry",
              "See collector drift at fleet scale",
              "Track health, status, version, and effective configuration for collectors and instrumentation agents."
            ],
            [
              "Incident grouping",
              "Event operations",
              "Respond to one issue, not isolated alerts",
              "View related alerts as an incident and route them through notification rules where the controlled-availability feature is offered."
            ]
          ],
          "requirements": [
            [
              "Treat incidents as availability-bound",
              "The July release notes identify the incident experience as Controlled Availability and initially limited to the us1 realm. Confirm realm and entitlement before planning adoption.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/july-2026",
              false
            ],
            [
              "Enroll collectors before relying on fleet posture",
              "Fleet Management reports the health, version, and effective configuration of managed collectors and agents; establish enrollment and ownership before using it as an operational control.",
              "Plan",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/july-2026",
              false
            ]
          ]
        },
        "Sep 2026": {
          "date": "September 2026",
          "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2026",
          "features": [
            [
              "Agent Observability",
              "Automation & AI",
              "Evaluate GenAI and agent behavior",
              "Use the integrated SaaS offering to observe, evaluate, and apply guardrails to eligible generative-AI and agentic applications."
            ],
            [
              "AI token and cost monitoring",
              "Usage & governance",
              "Connect AI activity to spend",
              "Monitor and alert on token use and cost across supported AI agents and infrastructure providers."
            ],
            [
              "Delegated APM rule management",
              "APM & troubleshooting",
              "Tune transaction coverage without broad admin access",
              "Use a custom role to let selected non-admin users create, update, or delete business transaction and endpoint rules."
            ],
            [
              "Richer APM endpoint and instance evidence",
              "APM & troubleshooting",
              "Move from a symptom to representative traces",
              "Inspect RED metrics plus the six highest-error and six longest traces from enhanced endpoint, application-instance, and service-instance detail panels."
            ],
            [
              "RUM Business Journeys",
              "Digital experience",
              "Analyze customer processes as complete journeys",
              "Create linear or nonlinear journeys with AI-assisted prompts and classify attributes for business-process analysis."
            ],
            [
              "RUM workflow links and latency split",
              "Digital experience",
              "Separate page-load and client-route behavior",
              "Open Tag Spotlight or Session Search from RUM and compare base-page-load latency with route-change latency for single-page applications."
            ],
            [
              "Synthetics private runner updates",
              "Digital experience",
              "Keep private test execution current",
              "Review the published 1.44.0 runtime with Chrome and Chromium 151 and the 1.39.0 restoration of NTLM authentication for HTTP tests."
            ],
            [
              "Observability Logs",
              "Dashboards & experience",
              "Investigate logs beside metrics and traces",
              "Use the cloud-only integrated logs experience with a Splunk Cloud stack, Unified Identity, centralized RBAC, data-level access control, and OpenTelemetry or Data Manager onboarding where available."
            ],
            [
              "Cloud 10.6 free-edition onboarding",
              "Dashboards & experience",
              "Start an Observability trial from a documented Cloud stack",
              "On Splunk Cloud Platform 10.6, eligible admin or sc_admin users can request a trial organization from the Discover app and inspect paired indexes for OpenTelemetry-compliant log sources."
            ],
            [
              "Quieter Kubernetes Autodetect",
              "Infrastructure & Kubernetes",
              "Reduce noisy infrastructure alerts",
              "Use the revised Kubernetes readiness, memory, and CPU Autodetect definitions that Splunk documents as reducing false positives and alert noise."
            ],
            [
              "Detector Optimization",
              "Usage & governance",
              "Review detector improvements before applying them",
              "In Controlled Availability, review weekly recommendations for noisy, inactive, or muted detectors, preview expected impact, and apply, dismiss, disable, or delete deliberately; recommendations are not applied automatically."
            ],
            [
              "Collector 0.162 migration controls",
              "Telemetry & OpenTelemetry",
              "Replace retired inputs before the next Collector rollout",
              "Move off removed Smart Agent and Telegraf monitors, rename queuebatch processors, and review the fresh-install Windows service identity before adopting Collector 0.162.",
              "Separately versioned Collector · released October 7, 2026",
              "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.162.0"
            ],
            [
              "Kubernetes chart 0.162",
              "Infrastructure & Kubernetes",
              "Keep the chart and Collector baseline together",
              "Use the chart that packages Collector 0.162, Target Allocator 0.160, Operator 0.124.1, current instrumentation agents, and the documented CRD and IPv6 fixes.",
              "Separately versioned Kubernetes chart · released October 8, 2026",
              "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.162.0"
            ],
            [
              "Collector 0.161 pipeline controls",
              "Telemetry & OpenTelemetry",
              "Upgrade with clearer configuration and input lifecycle behavior",
              "Use hot reload for Splunk outputs and independent TA input reconciliation after validating the release's changed semantic conventions and metric defaults."
            ],
            [
              "Kubernetes chart 0.161",
              "Infrastructure & Kubernetes",
              "Bring the supported chart to Collector 0.161",
              "Adopt the chart that packages Collector 0.161, Target Allocator 0.159, and Operator 0.123 after migrating Kubernetes attributes and CPU-metric expectations."
            ],
            [
              "Collector lookup processor",
              "Telemetry & OpenTelemetry",
              "Enrich telemetry in the pipeline",
              "Use the lookup processor added in Splunk OpenTelemetry Collector 0.160.1 where its documented component scope fits the pipeline."
            ],
            [
              ".NET instrumentation 1.16",
              "Telemetry & OpenTelemetry",
              "Verify instrumentation packages before install",
              "Use immutable, attested release assets and inspect snapshot-selection probability in effective configuration after satisfying the installer verification prerequisite."
            ],
            [
              "Node.js instrumentation 4.12",
              "Telemetry & OpenTelemetry",
              "Extend database tracing on the current agent",
              "Adopt OpenTelemetry 2.11/0.222 with Couchbase SDK 4.7+ instrumentation, vendored MySQL2 instrumentation, and an installation fallback that skips native-extension compilation when no prebuilt binary is available."
            ],
            [
              "Java instrumentation 2.31.3",
              "Telemetry & OpenTelemetry",
              "Keep remote profiling control and images aligned",
              "Use the 2.31.3 re-release of 2.31.2, which preserves the fix for turning off CPU profiling through remote configuration and corrects Docker image publishing."
            ],
            [
              "Python instrumentation 2.13",
              "Telemetry & OpenTelemetry",
              "Use declarative configuration and ARM64 init images",
              "Adopt the 2.13.1 upstream patch after validating the 2.13.0 configuration-precedence, wrapt 2.5.0, and architecture-specific image requirements; the patch does not add a new declared Splunk feature.",
              "Separately versioned Python instrumentation · patch released October 7, 2026",
              "https://github.com/signalfx/splunk-otel-python/releases/tag/v2.13.1"
            ],
            [
              "Browser RUM 3.2",
              "Digital experience",
              "Measure application-defined page readiness",
              "Use manual page-load registration and optional blocking-element spans for application work that ordinary network and resource monitoring cannot observe; new configuration should use navigationMetrics while the spaMetrics alias remains deprecated but functional."
            ]
          ],
          "technicalChanges": [
            {
              "component": "APM transaction and endpoint rule permissions",
              "domain": "Roles & permissions",
              "changeType": "Delegated role available",
              "actionLevel": "Review",
              "from": "Rule administration requires an administrator",
              "to": "A custom role can grant non-admin users create, update, and delete access for business transaction and endpoint rules",
              "implication": "APM rule ownership can be delegated without giving broad administrative access, but an over-broad custom role can still change monitored transaction and endpoint scope.",
              "action": "Define the smallest rule-management role, assign it to the intended operators, and validate create, update, and delete behavior against change-control expectations.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2026"
            },
            {
              "component": "Synthetics private runner",
              "domain": "Customer-managed test runtime",
              "changeType": "Versions published",
              "actionLevel": "Review",
              "from": "Earlier applicable private-runner browser and HTTP-test behavior",
              "to": "Runner 1.44.0 uses Chrome and Chromium 151 with refreshed security and maintenance components; runner 1.39.0 restores NTLM authentication for HTTP tests",
              "implication": "Browser execution or NTLM-authenticated HTTP tests can behave differently depending on the private-runner line deployed; the two published version notes must not be treated as one universal SaaS backend change.",
              "action": "Identify the runner version used by each private location, validate critical journeys against its documented browser runtime, and retest NTLM HTTP tests where that 1.39.0 correction applies.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2026"
            },
            {
              "component": "Observability Logs operating boundary",
              "domain": "Cloud integration & access",
              "changeType": "Cloud-only integration introduced",
              "actionLevel": "Review",
              "from": "Logs handled outside the new integrated Observability Logs experience",
              "to": "A cloud-only logs experience backed by a Splunk Cloud stack, Unified Identity, centralized RBAC, data-level access control, and OpenTelemetry or Data Manager onboarding",
              "implication": "Access and data visibility depend on the paired Splunk Cloud environment, identities, roles, data-level controls, and onboarding path; this is not a customer-managed log service or proof of availability on every stack.",
              "action": "Confirm the eligible stack and organization pairing, map identities and data access, then validate the supported onboarding path and MELT workflow before adoption.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2026"
            },
            {
              "component": "Observability free-edition provisioning from Splunk Cloud",
              "domain": "Cross-product onboarding",
              "changeType": "Stack-specific self-service added",
              "actionLevel": "Review",
              "from": "Observability trial onboarding outside the documented Splunk Cloud self-service flow",
              "to": "Splunk Cloud Platform 10.6 admin or sc_admin users can request a trial organization in the Discover app and enumerate paired indexes for OpenTelemetry-compliant logs",
              "implication": "The release-note entry is scoped to a 10.6 Cloud environment and privileged roles. It does not establish a generally available 10.6 platform route, premium-app pairing, regional schedule, or entitlement in Version Compass.",
              "action": "Verify the actual Cloud stack version, Discover app, role, pairing, region, entitlement, and trial availability before using this onboarding path.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2026"
            },
            {
              "component": "Kubernetes resource attributes",
              "domain": "Semantic conventions",
              "changeType": "Defaults changed",
              "actionLevel": "Required",
              "from": "Legacy plural k8s.pod.labels.* attributes remain available while stable names are opt-in",
              "to": "Collector 0.161 emits stable singular k8s.pod.label.* names and disables the legacy names by default",
              "implication": "Dashboards, detectors, MetricSets, routing, and exports that still query legacy Kubernetes label attributes can stop matching after a standalone Collector or chart upgrade.",
              "action": "Use Splunk's documented dual-emission feature-gate combination during migration, update dependent content to the stable names, then retire the legacy attributes deliberately.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.161.0"
            },
            {
              "component": "Kubelet CPU usage metrics",
              "domain": "Kubernetes metrics",
              "changeType": "Calculation changed",
              "actionLevel": "Required",
              "from": "container, pod, and node CPU usage are read from kubelet UsageNanoCores",
              "to": "Collector 0.161 calculates CPU usage and utilization from the rate of cumulative cpu.time counters by default",
              "implication": "The affected metrics are absent on the first scrape after startup and can shift alert or dashboard baselines compared with the kubelet-provided value.",
              "action": "Compare representative CPU series and detector thresholds before rollout; temporarily disable receiver.kubeletstats.cpuUsageScrapeBased only when the prior calculation must be retained.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.161.0"
            },
            {
              "component": "Kubernetes chart package baseline",
              "domain": "Collector & operators",
              "changeType": "Bundled versions updated",
              "actionLevel": "Required",
              "from": "Chart 0.160.0 packages Collector 0.160.1, Target Allocator 0.158.0, and Operator 0.122.1",
              "to": "Chart 0.161.0 packages Collector 0.161.0, Target Allocator 0.159.0, and Operator 0.123.0",
              "implication": "The supported chart now inherits Collector 0.161's stable Kubernetes attribute names and scrape-rate CPU behavior; chart users no longer remain on the earlier 0.160.1 Collector baseline.",
              "action": "Treat the Helm update as a Collector 0.161 rollout, migrate dependent content, rebaseline CPU signals, and validate the updated allocator and operator in a representative cluster.",
              "source": "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.161.0"
            },
            {
              "component": "Collector 0.162 retired receivers and processor names",
              "domain": "Collector configuration",
              "changeType": "Components removed and renamed",
              "actionLevel": "Required",
              "from": "Deprecated Smart Agent and Telegraf monitors remain available and the queuebatch processor name is accepted",
              "to": "Collector 0.162 removes the listed deprecated monitors, including telegraf/snmp, and renames queuebatch to queue_batch",
              "implication": "Configurations that still declare a removed monitor or the old processor name can fail or lose the intended telemetry path after upgrade.",
              "action": "Inventory active receiver and processor identifiers, migrate each retired monitor to the release-note replacement where one is named, rename queuebatch, and validate configuration loading plus representative telemetry before rollout.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.162.0"
            },
            {
              "component": "Collector Windows service identity",
              "domain": "Host & operations",
              "changeType": "Fresh-install default changed",
              "actionLevel": "Review",
              "from": "Fresh MSI installations run the Collector as LocalSystem",
              "to": "Fresh Collector 0.162 MSI installations use NT SERVICE\\splunk-otel-collector; upgrades preserve the existing account by default and provide an explicit migration command",
              "implication": "A fresh installation and an upgraded installation can run with different privileges, affecting custom file paths, event logs, checkpoints, performance counters, and locally secured resources.",
              "action": "Test required receiver access with the virtual service account, grant only documented permissions, and decide separately whether existing LocalSystem installations should use the explicit migration path.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.162.0"
            },
            {
              "component": "Kubernetes chart 0.162 package baseline",
              "domain": "Collector & operators",
              "changeType": "Bundled versions updated",
              "actionLevel": "Required",
              "from": "Chart 0.161.0 packages Collector 0.161.0, Target Allocator 0.159.0, and Operator 0.123.0",
              "to": "Chart 0.162.0 packages Collector 0.162.0, Target Allocator 0.160.0, Operator 0.124.1, refreshed instrumentation agents, and CRD subchart 0.0.8",
              "implication": "The Helm update inherits Collector 0.162 breaking configuration changes and changes the allocator, operator, agents, and optional CRD installation together.",
              "action": "Rehearse the Collector migrations, follow the linked CRD upgrade instructions when operatorcrds.install is used, and validate allocation, injection, IPv6 receiver-creator endpoints, and the realm-derived OpAMP Bridge endpoint.",
              "source": "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.162.0"
            },
            {
              "component": "Light Prometheus Receiver feature gate",
              "domain": "Kubernetes chart configuration",
              "changeType": "Deprecated",
              "actionLevel": "Plan",
              "from": "featureGates.useLightPrometheusReceiver remains an available chart path",
              "to": "The light-receiver gate is deprecated in chart 0.161.0 and scheduled for removal in a future release",
              "implication": "Deployments that retain the light receiver need a planned transition before a later chart removes the feature gate.",
              "action": "Set featureGates.useLightPrometheusReceiver=false in a test deployment, validate standard Prometheus receiver collection and resource use, then schedule production migration.",
              "source": "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.161.0"
            },
            {
              "component": "Google Cloud audit-log RPC attributes",
              "domain": "Semantic conventions",
              "changeType": "Legacy attributes disabled",
              "actionLevel": "Review",
              "from": "The audit-log parser emits rpc.jsonrpc.error_code and rpc.jsonrpc.error_message",
              "to": "Collector 0.161 enables the feature gate that stops emitting the deprecated v1.38.0 RPC attributes",
              "implication": "Content that filters or enriches Google Cloud audit logs with the retired attribute names can lose matches.",
              "action": "Inventory queries and processors that use the legacy RPC fields, migrate them to the current semantic convention, or temporarily disable the documented feature gate during transition.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.161.0"
            },
            {
              "component": "SQL Server top-query endpoint attributes",
              "domain": "Log data contract",
              "changeType": "Attribute scope changed",
              "actionLevel": "Required",
              "from": "server.address and server.port appear on db.server.top_query log records",
              "to": "Collector 0.161 removes the duplicate log attributes and emits them as resource attributes by default",
              "implication": "Queries, transforms, or exports that address these values only as log-record attributes can stop resolving the monitored endpoint.",
              "action": "Update affected content to read the resource attributes and remove reliance on the retired receiver.sqlserver.RemoveServerResourceAttribute feature gate.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.161.0"
            },
            {
              "component": "Custom Collector service extensions",
              "domain": "Collector extension API",
              "changeType": "Deprecated API removed",
              "actionLevel": "Review",
              "from": "Custom components can still compile against the deprecated pkg/service ZapOptions API",
              "to": "OpenTelemetry Collector 0.161 removes ZapOptions from the service package",
              "implication": "The packaged Splunk distribution is not affected by customer configuration alone, but custom Collector builds or extensions using that API can fail to compile or initialize.",
              "action": "Review custom Collector source dependencies before rebasing on 0.161 and migrate off ZapOptions where applicable.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.161.0"
            },
            {
              "component": "Linux auto-instrumentation injector",
              "domain": "Collector installation",
              "changeType": "Configuration path changed",
              "actionLevel": "Required",
              "from": "Custom injector configuration under /etc/splunk/zeroconfig with runtime-specific files",
              "to": "Official OpenTelemetry injector configuration under /etc/opentelemetry/injector with a shared default_env.conf",
              "implication": "Existing custom values are not migrated automatically. Runtime variables outside the documented OTEL_* and SPLUNK_* set are ignored by the shared file, and instrumented services must be restarted after the preload or configuration change.",
              "action": "Inventory the legacy java.conf, node.conf, and dotnet.conf values, migrate supported variables before upgrading, move runtime-specific settings to each service environment, and plan the documented restart or reboot.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.160.0"
            },
            {
              "component": "Scripted inputs receiver",
              "domain": "Collector pipeline",
              "changeType": "Removed",
              "actionLevel": "Required",
              "from": "Deprecated scripted_inputs receiver remains available",
              "to": "scripted_inputs is removed; splunk_inputs is the replacement behind the enableTArunner feature gate",
              "implication": "A Collector configuration that still declares scripted_inputs cannot preserve that collection path after the 0.160 upgrade.",
              "action": "Replace scripted_inputs with the documented splunk_inputs configuration, enable and validate the required feature gate, and test Linux or Windows scripts before rollout.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.160.0"
            },
            {
              "component": "Kubernetes attributes processor",
              "domain": "Collector configuration",
              "changeType": "Option removed",
              "actionLevel": "Required",
              "from": "deployment_name_from_replicaset can remain in k8sattributes configuration",
              "to": "The option is removed and its presence causes a hard Collector startup failure",
              "implication": "Helm values or generated configurations that retain the key can prevent the Collector from starting. Old-format k8sattributes internal metrics are also disabled by default in this line.",
              "action": "Remove deployment_name_from_replicaset, validate the documented ReplicaSet-derived behavior, and migrate dashboards or alerts that rely on the old processor self-telemetry format.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.160.0"
            },
            {
              "component": "Linux log sourcetypes",
              "domain": "Log data contract",
              "changeType": "Defaults changed",
              "actionLevel": "Review",
              "from": "Hardcoded linux:varlog and linux:bash_history assignments in the packaged Linux configuration",
              "to": "Filename-based Splunk TA-style assignments, including bash_history, syslog, linux_secure, linux_audit, and config_file",
              "implication": "Saved searches, routing, field extraction, retention, and billing assumptions keyed to the earlier sourcetypes can change after the package upgrade.",
              "action": "Compare representative Linux events before and after the upgrade and update downstream content only after confirming the new sourcetype contract.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.160.0"
            },
            {
              "component": ".NET instrumentation installer verification",
              "domain": "Instrumentation supply chain",
              "changeType": "Default prerequisite added",
              "actionLevel": "Required",
              "from": "PowerShell and shell installation or update without the new immutable-release attestation check",
              "to": "Splunk OpenTelemetry .NET 1.16 verifies immutable release assets and requires GitHub CLI by default for the PowerShell commands and shell installer",
              "implication": "Customer-managed .NET instrumentation installation or update can stop before deployment when GitHub CLI is unavailable; explicit skip options bypass the new verification rather than satisfying it.",
              "action": "Install and authorize GitHub CLI in the deployment path, validate artifact-attestation verification in a representative host or image, and treat any decision to use the documented skip option as a security exception.",
              "source": "https://github.com/signalfx/splunk-otel-dotnet/releases/tag/v1.16.0"
            },
            {
              "component": "Node.js instrumentation attributes",
              "domain": "Semantic conventions",
              "changeType": "Attribute names changed",
              "actionLevel": "Required",
              "from": "Pre-stable OpenTelemetry HTTP and database semantic-convention attribute names",
              "to": "Stable semantic conventions in Splunk OpenTelemetry Node.js 4.11.0",
              "implication": "Detectors, dashboards, MetricSets, routing, and API consumers that query renamed HTTP or database attributes can lose matches when the agent changes.",
              "action": "Diff the documented HTTP and database attribute migrations, update queries and rules, and validate dual-version traffic during the agent rollout.",
              "source": "https://github.com/signalfx/splunk-otel-js/releases/tag/v4.11.0"
            },
            {
              "component": "Node.js instrumentation baseline",
              "domain": "Instrumentation runtime",
              "changeType": "Dependencies and coverage updated",
              "actionLevel": "Review",
              "from": "Splunk OpenTelemetry Node.js 4.11.0 with the prior OpenTelemetry SDK and database instrumentation set",
              "to": "Version 4.12.0 with OpenTelemetry 2.11.0 / instrumentation 0.222.0, Couchbase SDK 4.7+ coverage and vendored MySQL2 instrumentation",
              "implication": "Database span coverage and dependency behavior can change, while installation now skips native-extension compilation when the release has no matching prebuilt binary.",
              "action": "Validate representative Couchbase and MySQL2 spans, existing HTTP/database attributes, and installation logs on every supported architecture before broad rollout.",
              "source": "https://github.com/signalfx/splunk-otel-js/releases/tag/v4.12.0"
            },
            {
              "component": "Java CPU profiling remote control",
              "domain": "Instrumentation runtime",
              "changeType": "Patch behavior corrected",
              "actionLevel": "Review",
              "from": "Java instrumentation 2.31.0/2.31.1 can fail to turn off CPU profiling through remote configuration",
              "to": "Version 2.31.3 re-releases the 2.31.2 fix and repairs Docker image publishing",
              "implication": "Deployments that rely on remote configuration need the corrected agent and matching image before treating the profiling-off control as effective.",
              "action": "Roll out the 2.31.3 agent or image in a representative service and verify that remote configuration stops CPU profiling without changing unrelated telemetry.",
              "source": "https://github.com/signalfx/splunk-otel-java/releases/tag/v2.31.3"
            },
            {
              "component": "Python instrumentation declarative configuration",
              "domain": "Instrumentation configuration",
              "changeType": "Declarative configuration added",
              "actionLevel": "Review",
              "from": "Splunk distribution defaults and customer settings are applied through environment-variable configuration",
              "to": "Version 2.13.0 accepts standard OpenTelemetry declarative configuration through OTEL_CONFIG_FILE, avoids applying the distribution's environment-variable defaults when that file is set, and applies Splunk resource information and the distribution.splunk trace-response-header option",
              "implication": "Configuration precedence changes when OTEL_CONFIG_FILE is present. Profiling and callgraphs remain environment-variable-only, so a file-only migration can omit intended Splunk behavior if those boundaries are not retained.",
              "action": "Test the same service with the intended declarative file and environment variables, verify effective resources and trace-response-header behavior, and keep profiling and callgraph variables explicit until Splunk documents declarative equivalents.",
              "source": "https://github.com/signalfx/splunk-otel-python/pull/793"
            },
            {
              "component": "Python system metrics configuration",
              "domain": "Instrumentation configuration",
              "changeType": "Ineffective setting removed",
              "actionLevel": "Review",
              "from": "Generated distribution metadata advertises SPLUNK_OTEL_SYSTEM_METRICS_ENABLED even though the runtime does not read it",
              "to": "Version 2.13.0 removes the unsupported variable from generated metadata; system metrics remain enabled through auto-instrumentation and can be disabled with OTEL_PYTHON_DISABLED_INSTRUMENTATIONS=system_metrics",
              "implication": "Deployments that set the obsolete variable never controlled runtime system metrics, so retaining it can create a false belief that collection is disabled.",
              "action": "Remove the ineffective setting from templates and use the documented disabled-instrumentations value when system metrics must be turned off; no runtime behavior change is implied by the metadata correction itself.",
              "source": "https://github.com/signalfx/splunk-otel-python/pull/785"
            },
            {
              "component": "Python init image architecture",
              "domain": "Instrumentation deployment",
              "changeType": "ARM64 images added",
              "actionLevel": "Review",
              "from": "Published Python init images target AMD64",
              "to": "Version 2.13.0 publishes AMD64 and ARM64 variants for both standard and SecureApp init images",
              "implication": "ARM64 Kubernetes workloads can use a matching init image instead of relying on an incompatible architecture, while standard and SecureApp images remain distinct deployment choices.",
              "action": "Select the exact standard or SecureApp image for the workload, pin the intended 2.13.0 tag or digest, and validate injection and startup on representative ARM64 nodes before rollout.",
              "source": "https://github.com/signalfx/splunk-otel-python/pull/795"
            },
            {
              "component": "Python wrapt dependency floor",
              "domain": "Instrumentation runtime",
              "changeType": "Dependency minimum increased",
              "actionLevel": "Review",
              "from": "The distribution permits wrapt 2.2.2 or later",
              "to": "Version 2.13.0 requires wrapt 2.5.0 or later",
              "implication": "Application lock files, constraints, or base images pinned below wrapt 2.5.0 can conflict with installation or produce a different resolved environment during the agent upgrade.",
              "action": "Resolve the 2.13.0 agent in the application's locked dependency set, rebuild the deployment artifact, and run instrumentation smoke tests before broad rollout.",
              "source": "https://github.com/signalfx/splunk-otel-python/pull/799"
            },
            {
              "component": "Python instrumentation 2.13 patch baseline",
              "domain": "Instrumentation runtime",
              "changeType": "Upstream patch adopted",
              "actionLevel": "Review",
              "from": "Splunk OpenTelemetry Python 2.13.0",
              "to": "Version 2.13.1 adopts the corresponding upstream OpenTelemetry Python patch release",
              "implication": "The latest patch changes the upstream runtime baseline without adding a separately declared Splunk capability; the 2.13.0 configuration, dependency, and image qualifications still apply.",
              "action": "Use 2.13.1 for the 2.13 line, retain the documented 2.13.0 rollout checks, and run representative instrumentation smoke tests against the resolved application dependencies.",
              "source": "https://github.com/signalfx/splunk-otel-python/releases/tag/v2.13.1"
            },
            {
              "component": "Browser RUM 3.1 defaults",
              "domain": "RUM behavior",
              "changeType": "Defaults changed",
              "actionLevel": "Review",
              "from": "Rage clicks enabled by default, a five-second page-completion quiet window, and 2 MB localStorage retry persistence",
              "to": "Four frustration signals enabled, a one-second quiet window, and up to 100 MB IndexedDB persistence for failed Session Replay uploads",
              "implication": "Interaction volume, Page Completion Time baselines, client storage, privacy review, and replay retry behavior can differ without an application-code change.",
              "action": "Review consent and storage policy, compare Page Completion Time baselines, and explicitly retain or disable earlier behaviors where the application requires them.",
              "source": "https://github.com/signalfx/splunk-otel-js-web/releases/tag/v3.1.0"
            },
            {
              "component": "Browser RUM navigation configuration",
              "domain": "RUM configuration",
              "changeType": "Configuration key deprecated",
              "actionLevel": "Review",
              "from": "spaMetrics is the configuration name used for single-page application navigation and page-completion settings",
              "to": "Browser RUM 3.2 renames the configuration to navigationMetrics; spaMetrics remains supported as a deprecated alias",
              "implication": "Existing deployments continue to work, but leaving the alias in templates or generated configuration creates future removal debt and can obscure where new manual page-load and blocking-element settings belong.",
              "action": "Use navigationMetrics in new configuration, migrate maintained templates from spaMetrics during the normal rollout, and validate manual page-load registrations against the default 180-second maximum wait when adopted.",
              "source": "https://github.com/signalfx/splunk-otel-js-web/releases/tag/v3.2.0"
            }
          ],
          "requirements": [
            [
              "Confirm access to Agent Observability",
              "Splunk directs customers to contact their Splunk team for access to the Agent Observability SaaS deployment. Treat it as availability-bound, not universally enabled.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2026",
              false
            ],
            [
              "Scope delegated APM rule permissions",
              "Use a custom role only for the non-admin users who should manage business transaction and endpoint rules, and validate create, update, and delete behavior under normal change controls.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2026",
              false
            ],
            [
              "Confirm Observability Logs pairing and access",
              "Observability Logs is cloud-only and uses a Splunk Cloud stack, Unified Identity, centralized RBAC, data-level access control, and a supported OpenTelemetry or Data Manager onboarding path. Confirm each boundary before adoption.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2026",
              false
            ],
            [
              "Validate the applicable Synthetics private-runner line",
              "Review private locations individually: runner 1.44.0 updates Chrome and Chromium to 151 and refreshes runtime components, while 1.39.0 restores NTLM authentication for HTTP tests.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2026",
              false
            ],
            [
              "Treat Cloud 10.6 trial onboarding as stack-specific",
              "The documented free-edition flow requires Splunk Cloud Platform 10.6, the Discover Splunk Observability Cloud app, and an admin or sc_admin role. This is the documented onboarding prerequisite, not a statement of the current service pairing. Confirm stack, region, entitlement, schedule, pairing, and trial availability rather than inferring them from the platform line alone.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2026",
              false
            ],
            [
              "Confirm Detector Optimization availability",
              "Detector Optimization is Controlled Availability. Confirm realm and access with Splunk, review each recommendation and its expected impact, and keep change approval with the customer because recommendations are not applied automatically.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/september-2026",
              false
            ],
            [
              "Migrate Kubernetes semantic conventions for Collector and chart 0.161",
              "Standalone Collector 0.161 and Kubernetes chart 0.161.0 use stable singular label and annotation attributes plus container.image.tags. Migrate dashboards, detectors, MetricSets, routing, and exports before rollout.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.161.0",
              true
            ],
            [
              "Migrate removed Collector 0.162 monitors and queue processor names",
              "Collector 0.162 removes the listed deprecated Smart Agent and Telegraf monitors and renames queuebatch to queue_batch. Replace each active declaration and validate configuration loading plus representative telemetry before rollout.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.162.0",
              true
            ],
            [
              "Treat chart 0.162.0 as a Collector 0.162 upgrade",
              "The chart packages Collector 0.162 and also advances Target Allocator, Operator, instrumentation agents, and the optional CRD subchart. Apply the documented CRD instructions when applicable and verify the full cluster control path.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.162.0",
              true
            ],
            [
              "Rebaseline kubelet CPU metrics for Collector and chart 0.161",
              "CPU usage and derived utilization now come from cpu.time rates by default and are absent on the first scrape after startup. Validate series behavior and thresholds before production rollout.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.161.0",
              true
            ],
            [
              "Move SQL Server endpoint lookups to resource attributes",
              "Collector 0.161 removes server.address and server.port from db.server.top_query log attributes and makes them resource attributes by default.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.161.0",
              true
            ],
            [
              "Treat chart 0.161.0 as a Collector 0.161 upgrade",
              "The Kubernetes chart published September 21, 2026 packages Collector 0.161.0 and its breaking Kubernetes semantic-convention and CPU-calculation defaults. Rehearse the Collector changes instead of treating the Helm update as an isolated chart change.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.161.0",
              true
            ],
            [
              "Plan migration to the standard Prometheus receiver",
              "Chart 0.161.0 deprecates featureGates.useLightPrometheusReceiver. Validate the standard receiver with the gate set to false before a future chart removes the light-receiver path.",
              "Plan",
              "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.161.0",
              false
            ],
            [
              "Validate the updated chart control plane",
              "Chart 0.161.0 updates Target Allocator to 0.159.0 and Operator to 0.123.0. Validate allocation, reconciliation, and operator-managed instrumentation behavior in a representative cluster.",
              "Validate",
              "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.161.0",
              false
            ],
            [
              "Migrate injector configuration before Collector 0.160",
              "The 0.160 line replaces the custom injector shim and does not automatically migrate existing values into the new configuration files.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.160.0",
              true
            ],
            [
              "Replace removed scripted_inputs pipelines",
              "Collector 0.160 removes scripted_inputs. Convert to the splunk_inputs receiver and validate the required enableTArunner feature gate before production.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.160.0",
              true
            ],
            [
              "Remove the retired Kubernetes processor option",
              "Any k8sattributes configuration that still includes deployment_name_from_replicaset fails hard at startup in Collector 0.160.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.160.0",
              true
            ],
            [
              "Provide GitHub CLI for .NET 1.16 installer verification",
              "Splunk OpenTelemetry .NET 1.16 requires GitHub CLI by default when its PowerShell installation/update commands or shell installer verify immutable release attestations. Validate the tool and network path before rollout; skipping verification is an explicit exception, not the default readiness path.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-dotnet/releases/tag/v1.16.0",
              true
            ],
            [
              "Reconcile Node.js semantic conventions",
              "Splunk OpenTelemetry Node.js 4.11.0 adopts stable OpenTelemetry HTTP and database semantic conventions with renamed attributes.",
              "Validate",
              "https://github.com/signalfx/splunk-otel-js/releases/tag/v4.11.0",
              true
            ],
            [
              "Validate Node.js 4.12 database instrumentation",
              "Splunk OpenTelemetry Node.js 4.12.0 upgrades the OpenTelemetry SDK and instrumentation packages, adds Couchbase SDK 4.7+ coverage, vendors MySQL2 instrumentation, and skips native compilation when no prebuilt binary is available. Validate span shape and installation behavior before broad rollout.",
              "Validate",
              "https://github.com/signalfx/splunk-otel-js/releases/tag/v4.12.0",
              false
            ],
            [
              "Verify Java 2.31.3 remote profiling control",
              "Java instrumentation 2.31.3 re-releases the 2.31.2 CPU-profiling remote-configuration fix and corrects Docker image publishing. Validate the profiling-off control against the exact agent or image deployed.",
              "Validate",
              "https://github.com/signalfx/splunk-otel-java/releases/tag/v2.31.3",
              false
            ],
            [
              "Validate Python 2.13 configuration precedence",
              "When OTEL_CONFIG_FILE is set, Splunk OpenTelemetry Python 2.13.0 does not apply the distribution's environment-variable defaults. Verify the declarative file, Splunk resource information and trace-response-header setting while retaining explicit environment variables for profiling and callgraphs.",
              "Validate",
              "https://github.com/signalfx/splunk-otel-python/releases/tag/v2.13.0",
              false
            ],
            [
              "Rebuild Python 2.13 dependency and image baselines",
              "Python instrumentation 2.13.0 raises the wrapt minimum to 2.5.0 and publishes standard and SecureApp init images for ARM64. Resolve locked dependencies and validate the exact architecture-specific image before rollout.",
              "Validate",
              "https://github.com/signalfx/splunk-otel-python/releases/tag/v2.13.0",
              false
            ],
            [
              "Baseline Browser RUM 3.1 defaults",
              "Browser RUM 3.1 changes frustration-signal collection, Page Completion Time quiet-window behavior, and failed-replay storage defaults. Confirm privacy, storage, and detector assumptions before broad rollout.",
              "Validate",
              "https://github.com/signalfx/splunk-otel-js-web/releases/tag/v3.1.0",
              true
            ],
            [
              "Adopt the Browser RUM 3.2 navigationMetrics name",
              "Browser RUM 3.2 keeps spaMetrics working as a deprecated alias, so no mandatory code or configuration change is required for this release. Use navigationMetrics for new configuration and migrate maintained templates before a future removal.",
              "Plan",
              "https://github.com/signalfx/splunk-otel-js-web/releases/tag/v3.2.0",
              false
            ]
          ]
        },
        "Oct 2026": {
          "date": "October 2026",
          "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026",
          "features": [
            [
              "Stricter APM not-equal tag filtering",
              "APM & troubleshooting",
              "Make negative filters explicit",
              "APM filters that use != now exclude data when the tag is absent, so existing searches can return fewer results than before."
            ],
            [
              "Java instrumentation 2.33",
              "Telemetry & OpenTelemetry",
              "Keep the Java agent dependency baseline current",
              "Adopt Java instrumentation 2.33.1, the October 28 patch for 2.33.0 that advances OpenTelemetry Java instrumentation to 2.33.1. The separately versioned component release does not establish a new Observability Cloud rollout or capability.",
              "Separately versioned Java instrumentation · released October 28, 2026",
              "https://github.com/signalfx/splunk-otel-java/releases/tag/v2.33.1"
            ],
            [
              "Node.js instrumentation 4.12.1",
              "Telemetry & OpenTelemetry",
              "Reduce native-profiler memory growth",
              "Use the patch that reuses native-profiler arena pages across resets and refreshes gRPC, protobuf, YAML, nan, and development dependencies.",
              "Separately versioned Node.js instrumentation · released October 12, 2026",
              "https://github.com/signalfx/splunk-otel-js/releases/tag/v4.12.1"
            ],
            [
              "Kubernetes chart 0.162.1",
              "Infrastructure & Kubernetes",
              "Complete the Prometheus receiver transition",
              "Adopt the chart patch that packages Collector 0.162.0, removes the Light Prometheus Receiver and its feature gate, and updates the OpAMP Bridge for cluster-unique standalone-agent identities.",
              "Separately versioned Kubernetes chart · released October 13, 2026",
              "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.162.1"
            ],
            [
              "Kubernetes chart 0.163.1",
              "Infrastructure & Kubernetes",
              "Adopt the Collector 0.163 baseline deliberately",
              "Chart 0.163.1 packages Collector 0.163.1, Operator 0.126.1, Target Allocator 0.161.2 and OBI 0.15.2. Review the Collector security/input patch, the existing 0.163 migration controls and rendered chart configuration; this customer-managed component release is not a SaaS rollout.",
              "Separately versioned Kubernetes chart · released October 22, 2026",
              "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.163.1"
            ],
            [
              "Python instrumentation 2.13.3",
              "Telemetry & OpenTelemetry",
              "Repair auto-instrumentation images and tighten dependency baselines",
              "Use the patch that bundles dependencies for CPython 3.10 through 3.14 in standard and SecureApp images on AMD64 and ARM64, signs and verifies both image variants, adds PostgreSQL query-to-trace correlation, and raises the Requests and wrapt minimums. The separately versioned component release does not establish a new Observability Cloud rollout, realm, entitlement or universal application compatibility.",
              "Separately versioned Python instrumentation · released October 29, 2026",
              "https://github.com/signalfx/splunk-otel-python/releases/tag/v2.13.3"
            ],
            [
              "Collector 0.163 migration controls",
              "Telemetry & OpenTelemetry",
              "Preserve collection through breaking changes",
              "Review removed Debian 11 support, receiver and feature-gate removals, TLS settings, metric/resource identity and chained redaction changes before adopting Collector 0.163. Chart 0.163.1 now packages the 0.163.1 security/input patch; chart 0.162.1 remains on Collector 0.162.0.",
              "Separately versioned Collector · released October 16, 2026",
              "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.0"
            ],
            [
              "Collector 0.163.1 security and input patch",
              "Telemetry & OpenTelemetry",
              "Close the current Collector patch gap",
              "Adopt the October 22 patch after validating removal of lightprometheus, the Splunk modular-input output path and index-authorization behavior. Chart 0.163.1 packages this Collector patch; standalone and chart rollouts remain separately validated and neither establishes a SaaS rollout.",
              "Separately versioned Collector · released October 22, 2026",
              "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.1"
            ],
            [
              "Collector 0.164 migration controls",
              "Telemetry & OpenTelemetry",
              "Migrate Splunk configuration and telemetry identities deliberately",
              "Collector 0.164 removes the splunk_inputs receiver and splunk_outputs exporter in favor of the splunkconf configuration provider, removes fluent_forward from default configurations while retaining the component for custom use, and introduces additional monitor, checkpoint and telemetry-identity transitions. This standalone customer-managed component release is not a Kubernetes chart update, SaaS rollout, realm, entitlement or authorization claim.",
              "Separately versioned Collector · released October 30, 2026",
              "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.164.0"
            ],
            [
              "Kubernetes Collector remote configuration",
              "Infrastructure & Kubernetes",
              "Apply versioned pipeline templates to groups",
              "The October 15 Fleet Management milestone adds Kubernetes Collector configuration through templates and groups. Enable the OpAMP Bridge with the documented chart, realm and access-token prerequisites; configuration updates can roll out managed workloads.",
              "Rolling-service milestone · October 15, 2026",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026"
            ],
            [
              "Application-scoped call graph exclusions",
              "APM & troubleshooting",
              "Tune call graphs per application",
              "Configure package exclusions for individual applications instead of applying one global exclusion list.",
              "Rolling-service milestone · October 21, 2026",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026"
            ],
            [
              "Broader parentless-span MetricSets",
              "APM & troubleshooting",
              "Include every parentless span kind when enabled",
              "Controlled Availability expands Monitoring MetricSet creation from parentless SERVER or CONSUMER spans to parentless spans of any span.kind. Metric values, charts, detectors and cardinality can change.",
              "Controlled Availability · October 21, 2026",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026"
            ],
            [
              "Metric chart baselines",
              "APM & troubleshooting",
              "Compare current service behavior with a baseline",
              "Controlled Availability adds baselines to metric charts in service, business-transaction and application-instance views.",
              "Controlled Availability · October 21, 2026",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026"
            ],
            [
              "IBM MQ built-in dashboards",
              "Infrastructure & Kubernetes",
              "Start IBM MQ monitoring from maintained views",
              "Infrastructure Monitoring adds built-in dashboards for IBM MQ. Validate the selected integration and emitted data before relying on the dashboards.",
              "Rolling-service milestone · October 21, 2026",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026"
            ],
            [
              "Log-based alerting phased rollout",
              "Alerting & logs",
              "Create count-based detectors from scheduled SPL searches",
              "Run periodic SPL searches against connected log data, preview events, configure count-based firing and clearing, and use existing notification destinations. Access is limited to select accounts in specific realms during a phased rollout; do not infer universal availability.",
              "Phased rollout · October 21, 2026",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026"
            ],
            [
              "Multi-trace AI comparisons",
              "APM & troubleshooting",
              "Compare two to five traces with generated context",
              "Investigate two to five traces in the multi-trace view and trigger AI-generated comparisons for performance, errors, and differences. The release milestone does not establish tenant access, entitlement, regional scope, or customer authorization.",
              "Rolling-service milestone · October 26, 2026",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026"
            ]
          ],
          "technicalChanges": [
            {
              "component": "Kubernetes chart 0.163 package baseline",
              "domain": "Customer-managed collection",
              "changeType": "Packaged versions updated",
              "actionLevel": "Review",
              "from": "Chart 0.163.0 packages Collector 0.163.0, Operator 0.126.0 and Target Allocator 0.161.1",
              "to": "Chart 0.163.1 packages Collector 0.163.1, Operator 0.126.1, Target Allocator 0.161.2 and OBI 0.15.2",
              "implication": "Chart adoption now includes both the Collector 0.163 migration controls and the 0.163.1 security/input patch. Optional dependencies remain controlled by their enablement values.",
              "action": "Review the rendered values, installed dependency versions, Collector migration controls, trust chains and allowed/denied index behavior before rolling workloads.",
              "source": "https://github.com/signalfx/splunk-otel-collector-chart/blob/splunk-otel-collector-0.163.1/helm-charts/splunk-otel-collector/Chart.yaml"
            },
            {
              "component": "Kubernetes persistent-volume metric defaults",
              "domain": "Telemetry semantics",
              "changeType": "Default collection expanded",
              "actionLevel": "Review",
              "from": "Chart 0.162.1 does not explicitly enable these five metrics in its default cluster receiver",
              "to": "Chart 0.163.0 enables k8s.persistentvolume.status.phase, k8s.persistentvolume.storage.capacity, k8s.persistentvolumeclaim.status.phase, k8s.persistentvolumeclaim.storage.capacity and k8s.persistentvolumeclaim.storage.request",
              "implication": "With Observability metrics enabled, default cluster-metric collection can add storage telemetry; custom metrics and receiver overrides still require review.",
              "action": "Compare the rendered cluster-receiver configuration and expected metric volume before rollout.",
              "source": "https://github.com/signalfx/splunk-otel-collector-chart/blob/splunk-otel-collector-0.163.0/helm-charts/splunk-otel-collector/templates/config/_otel-k8s-cluster-receiver-config.tpl"
            },
            {
              "component": "Kubernetes histogram bucket merging",
              "domain": "Telemetry semantics",
              "changeType": "Conditional bucket aggregation added",
              "actionLevel": "Review",
              "from": "Earlier chart pipelines do not add transform/limit_histogram_buckets",
              "to": "Chart 0.163.0 merges histogram buckets as needed to the 32-bucket ingest limit: agent control-plane pipeline with useControlPlaneMetricsHistogramData and metrics enabled; EKS API-server pipeline with enableEKSApiServerMetrics and Observability metrics enabled",
              "implication": "Affected histogram bucket boundaries can change. Both gates default to true in this tag, but a disabled gate, pipeline or non-EKS distribution does not acquire the corresponding pipeline behavior.",
              "action": "Inspect the rendered pipeline and bucket-dependent queries; do not apply this rule to every histogram or distribution.",
              "source": "https://github.com/signalfx/splunk-otel-collector-chart/pull/2606"
            },
            {
              "component": "APM not-equal tag filters",
              "domain": "Search semantics",
              "changeType": "Missing-tag behavior changed",
              "actionLevel": "Required",
              "from": "A != filter can retain data that does not contain the selected tag",
              "to": "A != filter excludes data when the selected tag is absent",
              "implication": "Saved searches, dashboards, detectors, links, and runbooks that rely on the earlier missing-tag behavior can return fewer results and change operational conclusions.",
              "action": "Inventory APM searches that use !=, compare representative results, and add explicit missing-tag handling where the intended population includes data without the tag.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026"
            },
            {
              "component": "APM call graph package exclusions",
              "domain": "Call graph configuration",
              "changeType": "Scope expanded",
              "actionLevel": "Review",
              "from": "Package exclusions apply globally across call graphs",
              "to": "Package exclusions can be configured for individual applications",
              "implication": "An application-specific exclusion can change call-graph shape without changing another application's graph. Existing global exclusions do not establish the intended per-application result.",
              "action": "Review global exclusions, define application-specific exceptions deliberately and compare representative call graphs before broad use.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026",
              "verified": "2026-10-22"
            },
            {
              "component": "APM parentless-span Monitoring MetricSets",
              "domain": "Metric semantics & cardinality",
              "changeType": "Conditional coverage expanded",
              "actionLevel": "Validate",
              "from": "When the Controlled Availability feature is enabled, Monitoring MetricSets are created for parentless spans with span.kind SERVER or CONSUMER",
              "to": "When enabled, Monitoring MetricSets are created for parentless spans of any span.kind",
              "implication": "Metric values, charts and detectors can change, and the additional time series can increase cardinality. The behavior remains Controlled Availability and is not inferred for every realm or tenant.",
              "action": "Confirm feature access, baseline MetricSet values and cardinality, and validate affected charts and detectors before relying on the expanded coverage.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026",
              "verified": "2026-10-22"
            },
            {
              "component": "Java instrumentation baseline",
              "domain": "Customer-managed instrumentation",
              "changeType": "Patch dependency updated",
              "actionLevel": "Review",
              "from": "Splunk Java instrumentation 2.33.0 with OpenTelemetry Java instrumentation 2.33.0",
              "to": "Splunk Java instrumentation 2.33.1 with OpenTelemetry Java instrumentation 2.33.1",
              "implication": "The customer-managed agent follows the upstream Java instrumentation patch. The release does not claim a new SaaS capability or selected-tenant rollout.",
              "action": "Validate representative traces, call graphs, profiling controls, and agent/image packaging before broad rollout.",
              "source": "https://github.com/signalfx/splunk-otel-java/releases/tag/v2.33.1"
            },
            {
              "component": "Node.js native profiler memory management",
              "domain": "Customer-managed instrumentation",
              "changeType": "Patch and dependencies updated",
              "actionLevel": "Review",
              "from": "Node.js instrumentation 4.12.0 can repeatedly allocate profiler arena pages across resets",
              "to": "Node.js instrumentation 4.12.1 retains and reuses arena pages and refreshes listed runtime dependencies",
              "implication": "Long-running native-profiling processes can avoid the documented potential memory growth, while the dependency refresh still warrants normal patch validation.",
              "action": "Monitor representative profiler memory behavior and validate tracing plus dependency compatibility before broad rollout.",
              "source": "https://github.com/signalfx/splunk-otel-js/releases/tag/v4.12.1"
            },
            {
              "component": "Light Prometheus Receiver feature gate",
              "domain": "Kubernetes chart configuration",
              "changeType": "Removed",
              "actionLevel": "Required",
              "from": "Chart 0.162.0 still accepts featureGates.useLightPrometheusReceiver after its earlier deprecation",
              "to": "Chart 0.162.1 removes the Light Prometheus Receiver and its feature gate; autodetected Prometheus endpoints always use the standard Prometheus receiver",
              "implication": "A values file that still relies on the removed gate no longer controls receiver selection, and resource use or collection behavior can change with the standard receiver.",
              "action": "Remove the obsolete feature gate, compare representative endpoint discovery, collection completeness and resource use, and update operating thresholds before broad rollout.",
              "source": "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.162.1"
            },
            {
              "component": "Kubernetes OpAMP Bridge identity",
              "domain": "Collector management",
              "changeType": "Bridge version and permissions updated",
              "actionLevel": "Review",
              "from": "The prior chart packages an earlier OpAMP Bridge without the new cluster-ID-based standalone-agent identity path",
              "to": "Chart 0.162.1 updates the OpAMP Bridge image to 0.161.0 and grants it read access to the kube-system namespace so the Kubernetes cluster ID can produce unique standalone-agent instance IDs",
              "implication": "Restricted clusters can block the new lookup, while management views can identify standalone agents differently after the patch.",
              "action": "Review the added namespace permission, validate bridge startup and cluster-ID resolution, and confirm expected standalone-agent identity continuity in Fleet Management.",
              "source": "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.162.1"
            },
            {
              "component": "Python OpAMP client dependency",
              "domain": "Customer-managed instrumentation",
              "changeType": "Patch dependency updated",
              "actionLevel": "Review",
              "from": "Python instrumentation 2.13.1 uses the preceding OpAMP client and a direct requests-dependency workaround",
              "to": "Python instrumentation 2.13.2 uses OpAMP client 0.4b0 and removes the direct requests workaround",
              "implication": "Remote-management initialization and resolved dependency behavior can change even though the patch does not declare a new instrumentation capability.",
              "action": "Resolve dependencies in the target environment and validate startup, configuration delivery, traces, profiling and call graphs before broad rollout.",
              "source": "https://github.com/signalfx/splunk-otel-python/releases/tag/v2.13.2"
            },
            {
              "component": "Python 2.13.3 auto-instrumentation images and dependency floors",
              "domain": "Customer-managed instrumentation",
              "changeType": "Patch packaging and dependencies updated",
              "actionLevel": "Validate",
              "from": "Python instrumentation 2.13.2 retains the preceding auto-instrumentation image dependency layout and dependency floors",
              "to": "Python instrumentation 2.13.3 bundles dependencies for CPython 3.10 through 3.14 in standard and SecureApp AMD64/ARM64 images, signs and verifies both variants, requires Requests 2.33.0+ and wrapt 2.5.1+, and loads declarative-configuration dependencies only when file configuration is used",
              "implication": "The patch repairs documented image startup behavior and strengthens release integrity, but dependency resolution, architecture-specific image selection and declarative configuration startup can still change in a customer-managed deployment.",
              "action": "Resolve the new dependency floors, verify the exact signed image and architecture, and test startup, declarative configuration, traces, profiling and call graphs before broad rollout.",
              "source": "https://github.com/signalfx/splunk-otel-python/releases/tag/v2.13.3"
            },
            {
              "component": "Python PostgreSQL query-to-trace correlation",
              "domain": "Customer-managed instrumentation",
              "changeType": "Coverage added",
              "actionLevel": "Review",
              "from": "The maintained Python 2.13.2 baseline does not declare PostgreSQL query-to-trace correlation",
              "to": "Python instrumentation 2.13.3 adds PostgreSQL query-to-trace correlation",
              "implication": "PostgreSQL spans can gain correlation context after the agent patch; this component capability does not establish a rolling-service feature, tenant rollout or application-wide compatibility.",
              "action": "Validate representative PostgreSQL traces, query attribution, data volume and sensitive-data handling before relying on the new correlation in production.",
              "source": "https://github.com/signalfx/splunk-otel-python/releases/tag/v2.13.3"
            },
            {
              "component": "Collector 0.163 OS and removed components",
              "domain": "Collector host & configuration",
              "changeType": "Removed",
              "actionLevel": "Required",
              "from": "Earlier distributions support Debian 11, the cook feature gate and the deprecated SignalFx Gateway Prometheus remote write receiver",
              "to": "Collector 0.163 drops Debian 11 support, removes cook and removes signalfxgatewayprometheusremotewrite",
              "implication": "Unsupported hosts and removed component declarations can prevent a working collection deployment. splunk_* receivers always apply props.conf but remain gated by enableTARunner.",
              "action": "Migrate affected Debian hosts to a separately supported OS, remove +cook and replace the removed receiver with a documented supported pipeline; validate configuration and telemetry before rollout.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.0",
              "verified": "2026-10-17"
            },
            {
              "component": "Collector 0.163 Prometheus TLS configuration",
              "domain": "Collector transport security",
              "changeType": "Removed",
              "actionLevel": "Required",
              "from": "prometheus_simple accepts deprecated tls_enabled and tls_config alongside tls",
              "to": "Collector 0.163 removes tls_enabled and tls_config; use the standard tls block",
              "implication": "Legacy TLS declarations no longer configure the receiver. Certificate validation and trust must survive the migration.",
              "action": "Move ca_file, cert_file, key_file and applicable validation settings under tls; validate authenticated collection without weakening TLS.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.0",
              "verified": "2026-10-17"
            },
            {
              "component": "Collector 0.163 metric and database resource identity",
              "domain": "Metrics & resource identity",
              "changeType": "Defaults changed",
              "actionLevel": "Required",
              "from": "The SignalFx exporter emits container_cpu_utilization; database receivers use their earlier labels and aggregate series",
              "to": "Collector 0.163 excludes generated container_cpu_utilization by default in favor of container.cpu.usage; MongoDB loopback server.address/service.instance.id change and server.port becomes enabled; direct SQL Server counters gain sqlserver.database.name and lose the unlabeled total",
              "implication": "Queries, dashboards, detectors and series cardinality can change. These are Collector receiver/exporter contracts, not a Cloud Platform or tenant version.",
              "action": "Rebaseline affected metrics and resource identity; explicitly include container_cpu_utilization only when required, aggregate SQL Server counters across the database attribute, and verify alert continuity.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.0",
              "verified": "2026-10-17"
            },
            {
              "component": "Collector 0.163 PostgreSQL scrape timeout",
              "domain": "Database collection",
              "changeType": "Default changed",
              "actionLevel": "Review",
              "from": "PostgreSQL receiver scrapes can remain unbounded",
              "to": "Collector 0.163 defaults PostgreSQL scrape timeout to 60 seconds",
              "implication": "Slow or blocked queries now terminate at the configured timeout and may alter collection completeness.",
              "action": "Measure representative scrape durations and increase timeout when justified; timeout: 0 explicitly restores unbounded behavior.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.0",
              "verified": "2026-10-17"
            },
            {
              "component": "Collector 0.163 chained redaction summaries",
              "domain": "Telemetry privacy & audit",
              "changeType": "Behavior changed",
              "actionLevel": "Required",
              "from": "Chained redaction processors can delete, mask or double-count summary bookkeeping inconsistently",
              "to": "Collector 0.163 preserves and accumulates owned summary attributes, but a downstream processor with summary unset or silent applies its ordinary allow list and can strip upstream summaries",
              "implication": "An existing chained pipeline can lose audit summaries or handle body keys differently. No privacy guarantee follows from a version upgrade.",
              "action": "Test chained redaction with representative non-sensitive fixtures and explicit summary/allowed_keys policy; verify both protected values and the intended audit trail before rollout.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.0",
              "verified": "2026-10-17"
            },
            {
              "component": "Collector 0.163 SQL Server receiver alias",
              "domain": "Collector configuration",
              "changeType": "Deprecated",
              "actionLevel": "Review",
              "from": "The receiver type is sqlserver",
              "to": "The preferred type is sql_server; sqlserver remains a deprecated alias",
              "implication": "Existing sqlserver configuration remains functional; deprecation is not removal or a mandatory immediate migration.",
              "action": "Use sql_server in new configuration and plan maintained-template migration before any separately announced removal.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.0",
              "verified": "2026-10-17"
            },
            {
              "component": "Collector 0.163.1 Light Prometheus Receiver removal",
              "domain": "Collector configuration",
              "changeType": "Removed",
              "actionLevel": "Required",
              "from": "The deprecated lightprometheus receiver remains available in standalone Collector 0.163.0",
              "to": "Collector 0.163.1 removes lightprometheus; use prometheus or prometheus_simple",
              "implication": "A configuration that still declares lightprometheus no longer has a valid receiver after the patch. The earlier chart-level removal and this standalone Collector removal are distinct package boundaries.",
              "action": "Replace the receiver, compare discovery, scrape completeness and resource use, then validate the exact standalone or chart package actually deployed.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.1",
              "verified": "2026-10-22"
            },
            {
              "component": "Collector 0.163.1 Splunk input authorization boundary",
              "domain": "Splunk ingestion & authorization",
              "changeType": "Security and behavior fixes",
              "actionLevel": "Required",
              "from": "The Splunk Connect for OpenTelemetry path can ignore configured source/sourcetype or token default index, reject every explicit index for unrestricted tokens, retry permanent authorization failures and permit a span index to bypass a denied resource index",
              "to": "Collector 0.163.1 applies HEC metadata/default-index behavior, treats denied indexes as permanent errors and prevents the span-index bypass; the new splunk_modinput exporter writes newline-delimited HEC JSON to stdout but does not perform index authorization",
              "implication": "Output identity, retry behavior and accepted indexes can change. Using splunk_modinput does not inherit the Splunk OTLP input's token-index authorization checks.",
              "action": "Patch the affected Collector path, test allowed and denied resource/span indexes, confirm default-index and metadata behavior, and enforce authorization at the correct input boundary when using splunk_modinput.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.1",
              "verified": "2026-10-22"
            },
            {
              "component": "Collector 0.163.1 Go and CA security refresh",
              "domain": "Collector runtime security",
              "changeType": "Security fix",
              "actionLevel": "Required",
              "from": "Collector 0.163.0 uses the preceding Go runtime and container CA bundle",
              "to": "Collector 0.163.1 uses Go 1.26.10 and refreshed container CA certificates to mitigate CVE-2026-111943 and block trust in affected CA certificates",
              "implication": "The runtime and trust bundle change is security-relevant and can also alter certificate-chain acceptance. It does not establish a platform, chart or SaaS release.",
              "action": "Prioritize the patch for affected standalone deployments and validate required private/public trust chains plus telemetry delivery before broad rollout.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.1",
              "verified": "2026-10-22"
            },
            {
              "component": "Collector 0.164 Splunk configuration path",
              "domain": "Collector configuration & Splunk ingestion",
              "changeType": "Components removed and defaults changed",
              "actionLevel": "Required",
              "from": "Default configurations can include fluent_forward, and the splunk_inputs receiver plus splunk_outputs exporter read Splunk configuration trees directly",
              "to": "Collector 0.164 removes fluent_forward from the default configurations while retaining it in the distribution, removes splunk_inputs and splunk_outputs, and uses the splunkconf config provider to read the .conf tree and outputs.conf destination",
              "implication": "A configuration that declares either removed component is invalid after upgrade. A deployment that depended on the old fluent_forward default also stops collecting that path unless the receiver is added explicitly. This does not change a Splunk Platform forwarder route or certify a Cloud receiver pairing.",
              "action": "Inventory explicit and inherited receiver/exporter declarations, migrate Splunk configuration loading to the splunkconf provider, add fluent_forward explicitly only when required, and validate configuration plus end-to-end telemetry delivery before rollout.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.164.0",
              "verified": "2026-11-02"
            },
            {
              "component": "Collector 0.164 Smart Agent monitor lifecycle",
              "domain": "Collector integrations",
              "changeType": "Deprecated with conditional validation gate",
              "actionLevel": "Required",
              "from": "The selected Smart Agent host, container, IIS, Kubernetes-event and Elasticsearch monitors remain available without the new TelegrafExec validation gate",
              "to": "Ten monitors are deprecated in favor of host_metrics, docker_stats, iis, k8s_events and elasticsearch receivers; telegraf/exec now fails validation unless receiver.smartagentreceiver.TelegrafExec is enabled, and the monitor set is planned for removal on or after December 2026",
              "implication": "Existing telegraf/exec configurations can fail immediately after upgrade, while the other named monitors retain a finite migration window. Deprecation is not removal and does not prove an exact removal release.",
              "action": "Inventory the named monitors, migrate to the documented replacement receivers, use the TelegrafExec gate only as a bounded bridge when necessary, and validate equivalent telemetry before the announced removal window.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.164.0",
              "verified": "2026-11-02"
            },
            {
              "component": "Collector 0.164 telemetry identity changes",
              "domain": "Metrics, logs & semantic conventions",
              "changeType": "Defaults and resource identities changed",
              "actionLevel": "Required",
              "from": "Earlier releases can emit deprecated kubelet resource attributes, legacy Azure and Zipkin semantic-convention names, permissively sanitized Prometheus labels and a single SQL Server tempdb used state",
              "to": "Collector 0.164 removes the listed deprecated kubelet attributes, defaults Azure and Zipkin translation to newer semantic-convention names, preserves leading and consecutive Prometheus label underscores, and replaces tempdb.state=used with user_objects, internal_objects, version_store and mixed_extents for the enabled sqlserver.database.tempdb.space metric",
              "implication": "Queries, dashboards, detectors, routing rules and cardinality assumptions can change even when collection remains healthy. The SQL Server state change applies only where the development metric is enabled.",
              "action": "Compare representative resource attributes, label names and metric dimensions before and after upgrade; update queries and dashboards deliberately and sum the replacement SQL Server states when total used space is required.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.164.0",
              "verified": "2026-11-02"
            },
            {
              "component": "Collector 0.164 filelog checkpoints",
              "domain": "Log collection state",
              "changeType": "Checkpoint encoding made mandatory",
              "actionLevel": "Review",
              "from": "filelog can write JSON checkpoints when the protobuf checkpoint feature is disabled",
              "to": "Collector 0.164 always writes protobuf checkpoints; existing JSON checkpoints are still read and are rewritten as protobuf on the next save",
              "implication": "Forward collection is designed to retain existing JSON state, but the persisted checkpoint representation changes. The source does not establish downgrade behavior or a need to delete checkpoints.",
              "action": "Preserve storage, exercise restart and resume behavior with representative files, and validate duplicate/loss boundaries before broad rollout; do not delete or recreate checkpoint state without separate evidence.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.164.0",
              "verified": "2026-11-02"
            },
            {
              "component": "Collector 0.164 exporter retry classification",
              "domain": "Telemetry delivery & back pressure",
              "changeType": "Retry behavior corrected",
              "actionLevel": "Validate",
              "from": "SignalFx and Splunk HEC exporters can retry non-transient 4xx responses indefinitely, while Prometheus remote write can bound the entire retry loop by one request timeout and retry at the initial interval",
              "to": "Collector 0.164 treats non-transient 4xx responses as permanent except 408, 409 and 429; Prometheus remote write applies timeout per attempt, grows delay to max_interval and bounds the batch by max_elapsed_time and shutdown deadline",
              "implication": "Invalid payloads stop retrying, transient delivery gets the documented retry budget, and queue/back-pressure behavior can change. This is Collector exporter behavior, not proof that a backend or tenant accepts the payload.",
              "action": "Exercise representative permanent, transient, throttled and outage responses; confirm queue sizing, retry budgets, data-loss alerts and shutdown flushing before rollout.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.164.0",
              "verified": "2026-11-02"
            },
            {
              "component": "Fleet Management Kubernetes configuration",
              "domain": "Collector management",
              "changeType": "Opt-in capability",
              "actionLevel": "Review",
              "from": "Kubernetes Collector pipeline configuration is managed through existing Helm and ConfigMap workflows",
              "to": "Helm chart 0.162.1 or later supplies the OpAMP Bridge setup for templates and groups",
              "implication": "The bridge updates ConfigMaps and restarts enabled agent, gateway and cluster-receiver workloads. This is not automatic enrollment, universal entitlement or regulated-environment authorization.",
              "action": "Confirm realm, access token and permissions; enable remoteManagement.enabled=true deliberately, test group/template assignment and validate controlled workload rollouts.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/manage-data/manage-otel-agents-and-collectors/remote-configuration-of-opentelemetry-collectors/opamp-bridge-for-collectors-on-kubernetes/enable-the-opamp-bridge-for-kubernetes",
              "verified": "2026-10-17"
            },
            {
              "component": "Log-based alerting",
              "domain": "Alerting and connected logs",
              "changeType": "Phased service rollout",
              "actionLevel": "Confirm",
              "from": "No universal availability established for scheduled SPL-based log detectors",
              "to": "Select accounts in specific realms can create count-based detectors from periodic SPL searches; expansion is gradual",
              "implication": "A documented feature announcement does not establish access for a particular account or realm. Search execution also depends on connected log data and notification configuration.",
              "action": "Confirm account and realm access, validate the scheduled SPL search and event preview, then test firing, clearing and notifications before operational reliance.",
              "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026",
              "verified": "2026-10-24"
            }
          ],
          "requirements": [
            [
              "Retest APM searches that use !=",
              "The October 12 APM change excludes data without the filtered tag. Compare representative searches, dashboards, detectors, and deep links before relying on prior result counts or populations.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026",
              true
            ],
            [
              "Review application-specific call graph exclusions",
              "The October 21 change permits per-application exclusions instead of only global exclusions. Compare representative call graphs and retain intentional global behavior before introducing application-specific rules.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026",
              false
            ],
            [
              "Confirm and validate broader parentless-span MetricSets",
              "The broader Monitoring MetricSet coverage is Controlled Availability. Confirm access, then baseline metric values and cardinality and retest affected charts and detectors before relying on it.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/release-notes/october-2026",
              true
            ],
            [
              "Validate the Java 2.33 dependency baseline",
              "Java instrumentation 2.33.1 follows the upstream OpenTelemetry Java instrumentation 2.33.1 patch. Confirm representative application traces, call graphs, profiling controls, and packaging before rollout.",
              "Validate",
              "https://github.com/signalfx/splunk-otel-java/releases/tag/v2.33.1",
              false
            ],
            [
              "Validate Node.js 4.12.1 profiler memory behavior",
              "Node.js instrumentation 4.12.1 fixes potential native-profiler memory growth by reusing arena pages and updates runtime dependencies. Monitor a representative long-running process and verify trace behavior before rollout.",
              "Validate",
              "https://github.com/signalfx/splunk-otel-js/releases/tag/v4.12.1",
              false
            ],
            [
              "Migrate off the Light Prometheus Receiver before chart 0.162.1",
              "Chart 0.162.1 removes the Light Prometheus Receiver and featureGates.useLightPrometheusReceiver; autodetected endpoints always use the standard receiver. Remove the gate and validate endpoint discovery, telemetry completeness and resource use before rollout.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.162.1",
              true
            ],
            [
              "Validate chart 0.162.1 OpAMP Bridge permissions and identity",
              "The updated bridge reads the kube-system namespace to derive the Kubernetes cluster ID for unique standalone-agent instance IDs. Review the permission and validate bridge startup plus Fleet Management identity continuity.",
              "Validate",
              "https://github.com/signalfx/splunk-otel-collector-chart/releases/tag/splunk-otel-collector-0.162.1",
              false
            ],
            [
              "Validate Python 2.13.3 images, dependencies and PostgreSQL correlation",
              "Python instrumentation 2.13.3 repairs auto-instrumentation image startup across CPython 3.10–3.14 and AMD64/ARM64, signs and verifies standard and SecureApp images, raises Requests and wrapt minimums, and adds PostgreSQL query-to-trace correlation. Validate dependency resolution, image provenance, startup, declarative configuration, representative PostgreSQL traces, profiling and call graphs while retaining the documented 2.13.0 configuration boundaries and 2.13.2 OpAMP history.",
              "Validate",
              "https://github.com/signalfx/splunk-otel-python/releases/tag/v2.13.3",
              false
            ],
            [
              "Migrate removed Collector 0.163 configuration",
              "Debian 11 support, cook, signalfxgatewayprometheusremotewrite and prometheus_simple tls_enabled/tls_config are removed. Migrate affected hosts and declarations, validate TLS and prove telemetry delivery before upgrading.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.0",
              true
            ],
            [
              "Rebaseline Collector 0.163 metrics and redaction",
              "Check missing container_cpu_utilization, changed database resource labels/aggregates, the PostgreSQL timeout and chained redaction summaries against operational and privacy expectations.",
              "Validate",
              "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.0",
              true
            ],
            [
              "Patch and validate Collector 0.163.1",
              "Collector 0.163.1 removes lightprometheus, refreshes Go and CA certificates for CVE-2026-111943, and repairs Splunk input metadata and index-authorization behavior. Replace removed configuration and test allowed/denied index paths, trust chains and telemetry delivery. Chart 0.163.1 now packages this patch; validate the exact standalone or chart rollout independently.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.163.1",
              true
            ],
            [
              "Migrate and validate Collector 0.164",
              "Collector 0.164 removes splunk_inputs and splunk_outputs, changes the Splunk configuration-loading path, drops fluent_forward from defaults, requires a gate for Smart Agent telegraf/exec, begins the named monitor migration window, changes selected telemetry identities and checkpoint encoding, and corrects exporter retry behavior. Migrate configuration and validate representative collection, identity, restart and delivery paths before rollout. The Kubernetes chart remains separately versioned at 0.163.1 until its own release evidence changes.",
              "Blocker",
              "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.164.0",
              true
            ],
            [
              "Enable and validate Kubernetes remote configuration deliberately",
              "Use chart 0.162.1 or later and the documented OpAMP Bridge enablement, realm and access-token setup. Templates/groups can update ConfigMaps and roll workloads; verify permissions, scope and staged rollout. Chart 0.163.1 packages Collector 0.163.1; validate its separate migration and security/input changes before adopting that package.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/manage-data/manage-otel-agents-and-collectors/remote-configuration-of-opentelemetry-collectors/opamp-bridge-for-collectors-on-kubernetes/enable-the-opamp-bridge-for-kubernetes",
              false
            ]
          ]
        },
        "Nov 2026": {
          "date": "November 2026",
          "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/november-2026",
          "features": [
            [
              "Span analyzer",
              "APM & troubleshooting",
              "Compare individual span latency and errors",
              "Search, filter and group spans in Trace data explorer, including historical comparisons and live incoming spans.",
              "Rolling-service milestone · November 12, 2026",
              "https://help.splunk.com/en/splunk-observability-cloud/monitor-application-performance/manage-services-spans-and-traces-in-splunk-apm/search-spans-with-span-analyzer-in-splunk-apm"
            ],
            [
              "APM operation grouping",
              "APM & troubleshooting",
              "Control operation cardinality",
              "Administrators can group operation names by prefix across APM views. The default limit is 100 rules per organization; check the actual organization limit.",
              "Rolling-service milestone · November 12, 2026",
              "https://help.splunk.com/en/splunk-observability-cloud/monitor-application-performance/manage-services-spans-and-traces-in-splunk-apm/create-operation-rules-to-group-related-requests"
            ],
            [
              "Resolved alert history",
              "Alerting & logs",
              "Review recurring alerts and resolution time",
              "Controlled Availability adds resolved-alert history and MTTR in us0, us1, au0, jp0, eu0, eu1 and eu2. Confirm access and current realm scope.",
              "Controlled Availability · November 12, 2026",
              "https://help.splunk.com/en/splunk-observability-cloud/create-alerts-detectors-and-service-level-objectives/create-alerts-and-detectors/resolved-alerts"
            ],
            [
              "A2A investigation access",
              "Automation & AI",
              "Delegate an enabled investigation workflow",
              "Select customers can connect an A2A 1.0 client to the Observability AI Assistant. Organization access, AI Assistant entitlement and token authentication are required. Initial scope is an APM service-alert investigation.",
              "Select-customer service milestone · November 12, 2026",
              "https://help.splunk.com/en/splunk-observability-cloud/splunk-ai-assistant/connect-your-agent-to-the-observability-ai-assistant/use-a2a-with-the-splunk-observability-ai-assistant"
            ],
            [
              "Observability host-based editions",
              "Observability service",
              "Compare Essentials and Premier for the service subscription",
              "Both host-based editions include Observability Logs, AI-assisted troubleshooting, and Agent Observability. Premier adds Database Monitoring, Secure Application, Synthetic Monitoring, RUM, Digital Experience Analytics, Business Journeys, and AI Agent Evaluation, with a higher monthly Agent Observability span allowance. Check the edition and contract for your organization. The edition announcement does not establish tenant enablement, realm availability, or an instrumentation upgrade. Splunk’s edition comparison also lists Remediation Agent for Premier.",
              "Rolling-service milestone · November 20, 2026",
              "https://help.splunk.com/en/splunk-observability-cloud/get-started/splunk-observability-cloud-overview/choose-an-edition-essentials-and-premier"
            ]
          ],
          "technicalChanges": [
            {
              "component": ".NET instrumentation 1.18.0 runtime support",
              "domain": "Customer-managed instrumentation",
              "changeType": "Runtime support removed",
              "actionLevel": "Required",
              "from": "Instrumentation 1.17.0 is the last Splunk release for .NET 8 and .NET 9.",
              "to": "Splunk .NET instrumentation 1.18.0 drops support for .NET 8 and .NET 9.",
              "implication": "Services staying on either runtime need instrumentation 1.17.0 or earlier. Splunk limits best-effort support through May 10, 2027 to runtime patches 8.0.34 and 9.0.23.",
              "action": "Inventory each service runtime before upgrading its instrumentation. Check the separate AppDynamics .NET Agent requirements when using that product.",
              "source": "https://github.com/signalfx/splunk-otel-dotnet/releases/tag/v1.18.0"
            },
            {
              "component": "Collector 0.165.1 TA runner removal",
              "domain": "Customer-managed collection",
              "changeType": "Experimental components removed",
              "actionLevel": "Required",
              "from": "Earlier Collector releases exposed an experimental TA runner and the enableTARunner feature gate.",
              "to": "Collector 0.165.1 removes enableTARunner, the splunkconf provider, the TA runner receivers and the splunk_hecout exporter.",
              "implication": "Configurations referencing these components need changes before adopting the new Collector.",
              "action": "Check effective configuration and remove or replace affected inputs and exporters before rollout.",
              "source": "https://github.com/signalfx/splunk-otel-collector/releases/tag/v0.165.1"
            }
          ],
          "requirements": [
            [
              "Check service and telemetry prerequisites",
              "These are rolling SaaS changes. Validate the selected realm, access and collected telemetry separately from customer-managed Collector, chart and instrumentation versions. A Platform host selection does not establish feature entitlement.",
              "Validate",
              "https://help.splunk.com/en/splunk-observability-cloud/manage-data/splunk-distribution-of-the-opentelemetry-collector/get-started-with-the-splunk-distribution-of-the-opentelemetry-collector",
              false
            ],
            [
              "Configure operation grouping with administrator access",
              "The operation-grouping guide requires the admin role. Review the organization limit and changed operation names across APM views before relying on grouped metrics.",
              "Review",
              "https://help.splunk.com/en/splunk-observability-cloud/monitor-application-performance/manage-services-spans-and-traces-in-splunk-apm/create-operation-rules-to-group-related-requests",
              false
            ],
            [
              "Confirm resolved-alert access",
              "Resolved alerts remains Controlled Availability in the listed realms. General Assistant or Platform hosting coverage does not establish this feature.",
              "Review",
              "https://help.splunk.com/en/splunk-observability-cloud/create-alerts-detectors-and-service-level-objectives/create-alerts-and-detectors/resolved-alerts",
              false
            ],
            [
              "Confirm A2A access and request limits",
              "Confirm select-customer access and AI Assistant entitlement, use an A2A 1.0 client with tenant Agent Card and X-SF-TOKEN authentication, and send a single nonempty text part. Supported workflows are organization-specific. Results are text; files, images, structured citations and webhooks are unsupported.",
              "Review",
              "https://help.splunk.com/en/splunk-observability-cloud/splunk-ai-assistant/connect-your-agent-to-the-observability-ai-assistant/use-a2a-with-the-splunk-observability-ai-assistant",
              false
            ],
            [
              "Check .NET 8 and .NET 9 before upgrading instrumentation",
              "Use Splunk .NET instrumentation 1.17.0 or earlier for services staying on .NET 8 or .NET 9. Best-effort support through May 10, 2027 applies only to .NET 8.0.34 and 9.0.23.",
              "Required",
              "https://github.com/signalfx/splunk-otel-dotnet/releases/tag/v1.18.0"
            ]
          ]
        }
      },
      "coverageUpdate": {
        "detail": "This comparison covers milestones through November 2026. The December table lists sampled Java thread contention in us3 on December 10 and APM intelligent alerting on December 17. The latter row names no realm. Both are under Controlled Availability. The introduction still says November. Check access and realm before planning rollout.",
        "source": "https://help.splunk.com/en/splunk-observability-cloud/release-notes/december-2026",
        "section": "December 10 and 17 rows, availability notes and conflicting introduction"
      }
    }
  }
});
