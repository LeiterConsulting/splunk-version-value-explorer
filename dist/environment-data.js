/* Generated from content/datasets/environment.json. Edit the JSON source, not this adapter. */
window.VersionCompassEnvironmentData = {
  "schemaVersion": 1,
  "checked": "2026-10-22",
  "providers": {
    "aws": "AWS",
    "azure": "Microsoft Azure",
    "gcp": "Google Cloud"
  },
  "regimes": {
    "commercial": "Commercial",
    "fr-m": "FR-M · FedRAMP Moderate",
    "fr-h": "FR-H · FedRAMP High"
  },
  "experiences": {
    "victoria": "Victoria",
    "classic": "Classic"
  },
  "regions": [
    {
      "id": "us-east-1",
      "label": "Virginia",
      "provider": "aws"
    },
    {
      "id": "us-west-2",
      "label": "Oregon",
      "provider": "aws"
    },
    {
      "id": "us-gov-east-1",
      "label": "GovCloud East",
      "provider": "aws"
    },
    {
      "id": "us-gov-west-1",
      "label": "GovCloud West",
      "provider": "aws"
    },
    {
      "id": "eu-west-1",
      "label": "Dublin",
      "provider": "aws"
    },
    {
      "id": "eu-west-2",
      "label": "London",
      "provider": "aws"
    },
    {
      "id": "eu-west-3",
      "label": "Paris",
      "provider": "aws"
    },
    {
      "id": "eu-central-1",
      "label": "Frankfurt",
      "provider": "aws"
    },
    {
      "id": "eu-south-1",
      "label": "Milan",
      "provider": "aws"
    },
    {
      "id": "eu-north-1",
      "label": "Stockholm",
      "provider": "aws"
    },
    {
      "id": "ap-southeast-1",
      "label": "Singapore",
      "provider": "aws"
    },
    {
      "id": "ap-southeast-2",
      "label": "Sydney",
      "provider": "aws"
    },
    {
      "id": "ap-southeast-3",
      "label": "Jakarta",
      "provider": "aws"
    },
    {
      "id": "ap-northeast-1",
      "label": "Tokyo",
      "provider": "aws"
    },
    {
      "id": "ap-northeast-2",
      "label": "Seoul",
      "provider": "aws"
    },
    {
      "id": "ap-south-1",
      "label": "Mumbai",
      "provider": "aws"
    },
    {
      "id": "ca-central-1",
      "label": "Canada Central",
      "provider": "aws"
    },
    {
      "id": "ca-west-1",
      "label": "Calgary",
      "provider": "aws"
    },
    {
      "id": "il-central-1",
      "label": "Israel (Tel Aviv)",
      "provider": "aws"
    },
    {
      "id": "sa-east-1",
      "label": "São Paulo",
      "provider": "aws"
    },
    {
      "id": "me-central-1",
      "label": "UAE",
      "provider": "aws"
    },
    {
      "id": "gcp-iowa",
      "label": "Iowa",
      "provider": "gcp"
    },
    {
      "id": "gcp-oregon",
      "label": "Oregon",
      "provider": "gcp"
    },
    {
      "id": "gcp-frankfurt",
      "label": "Frankfurt",
      "provider": "gcp"
    },
    {
      "id": "gcp-dammam",
      "label": "Dammam",
      "provider": "gcp"
    },
    {
      "id": "gcp-london",
      "label": "London",
      "provider": "gcp"
    },
    {
      "id": "gcp-belgium",
      "label": "Belgium",
      "provider": "gcp"
    },
    {
      "id": "gcp-singapore",
      "label": "Singapore",
      "provider": "gcp"
    },
    {
      "id": "gcp-sydney",
      "label": "Sydney",
      "provider": "gcp"
    },
    {
      "id": "gcp-montreal",
      "label": "Montreal",
      "provider": "gcp"
    },
    {
      "id": "azure-phoenix",
      "label": "Phoenix",
      "provider": "azure"
    },
    {
      "id": "azure-virginia",
      "label": "Virginia",
      "provider": "azure"
    },
    {
      "id": "azure-london",
      "label": "London",
      "provider": "azure"
    },
    {
      "id": "azure-tokyo",
      "label": "Tokyo",
      "provider": "azure"
    }
  ],
  "realms": {
    "us0": "us-east-1",
    "us1": "us-west-2",
    "us2": "gcp-oregon",
    "eu0": "eu-west-1",
    "eu1": "eu-central-1",
    "eu2": "eu-west-2",
    "au0": "ap-southeast-2",
    "jp0": "ap-northeast-1",
    "sg0": "ap-southeast-1"
  },
  "sources": {
    "ingest": {
      "title": "Ingest Processor experience and tenant prerequisites",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/process-data-at-ingest-time/use-ingest-processors/introduction/about-ingest-processor",
      "published": "2026-06-16",
      "scope": "Current product guide; page modification date; Victoria-only prerequisite, not regional or authorization evidence",
      "checked": "2026-10-10"
    },
    "service": {
      "title": "Cloud Platform 10.6 current subscription and forwarder tables",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.6/information-about-the-service/splunk-cloud-platform-service-details",
      "published": "2026-10-19",
      "scope": "Available regions and region differences; Machine Data Lake search; third-party federated-search limitations; current subscription table lists Cloud 10.6, ES 8.7 and ITSI 5.0; supported forwarder rows extend through 10.6; page modification date",
      "checked": "2026-10-21"
    },
    "changes": {
      "title": "Cloud service description change log",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.6/information-about-the-service/splunk-cloud-service-description-change-log",
      "published": "2026-10-06",
      "scope": "October 21, 2026 entry adds Cloud Activity Based Pricing across service-description sections for relevant Cloud 10.6 versions; October 6 regional/search/subscription history and April 8 version-scoped S3 guidance remain separate. Individual effective dates do not establish regional rollout, entitlement or authorization.",
      "checked": "2026-10-22"
    },
    "acs": {
      "title": "Admin Config Service requirements and compatibility matrix",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/administer/admin-config-service-manual/10.6/using-the-admin-config-service-acs--api/admin-config-service-acs-requirements-and-compatibility-matrix",
      "published": "2026-09-14",
      "scope": "Cloud 10.6 ACS prerequisites, separate Moderate and High endpoints, experience compatibility and documented operation exclusions; service support is not offering or customer authorization evidence",
      "checked": "2026-11-21"
    },
    "acsRelease": {
      "title": "Admin Configuration Service release notes",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.6/splunk-cloud-platform-release-notes/admin-configuration-service",
      "published": "2026-09-15",
      "scope": "September 15, 2026 ACS API v2 release entry for FedRAMP High; individual operations, versions, experiences, entitlement and authorization remain separate",
      "checked": "2026-11-21"
    },
    "acsMaintenance": {
      "title": "Manage maintenance windows with ACS",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/administer/admin-config-service-manual/10.6/administer-splunk-cloud-platform-using-the-admin-config-service-acs-api/manage-maintenance-windows-for-splunk-cloud-platform",
      "published": "2026-09-14",
      "scope": "Operation-specific prerequisites and explicit FedRAMP High exclusion for ACS maintenance-window operations",
      "checked": "2026-11-21"
    },
    "es": {
      "title": "ES 8.7 regional availability",
      "url": "https://help.splunk.com/en/splunk-enterprise-security-8/release-notes-and-resources/8.7/splunk-enterprise-security-release-notes/compatibility-and-regional-availability",
      "published": "2026-09-01",
      "scope": "ES 8.7; page modification date",
      "checked": "2026-10-22"
    },
    "compliance": {
      "title": "Splunk compliance scope matrix",
      "url": "https://www.splunk.com/en_us/about-splunk/splunk-data-security-and-privacy/compliance-at-splunk.html",
      "published": "2026-02",
      "scope": "Matrix explicitly dated February 2026; individual marks require direct visual verification",
      "checked": "2026-10-10"
    },
    "high": {
      "title": "FedRAMP Marketplace: Cloud Platform High",
      "url": "https://www.fedramp.gov/marketplace/products/FR2314156865/",
      "published": "2024-09-13",
      "scope": "Status and Certification Profile; exact FR2314156865 package certified_services field. On November 24 the High offering remains FedRAMP Certified, Class D, certified since September 13, 2024, but its current package contains no named certified services. The October 9 Platform, Private Connectivity, Enterprise Security and ITSI list is a historical observation; it does not establish the current component list, feature availability or customer authorization.",
      "checked": "2026-11-24"
    },
    "moderate": {
      "title": "FedRAMP Marketplace: Cloud Platform Moderate",
      "url": "https://www.fedramp.gov/marketplace/products/F1607197917/",
      "published": null,
      "scope": "Overview > offering status and Certified Services. The offering shows certified since October 11, 2019. On November 12 it remained FedRAMP Certified and displayed no certified services attested in the package JSON. The dated November 6 list and November 7 N/A display remain historical.",
      "checked": "2026-11-12"
    },
    "victoria": {
      "title": "Victoria Experience High announcement",
      "url": "https://www.splunk.com/en_us/blog/industries/splunk-victoria-experience-is-now-authorized-at-fedramp-high.html",
      "published": "2026-07-10",
      "scope": "Platform experience authorization announcement",
      "checked": "2026-10-10"
    },
    "esmoderate": {
      "title": "ES Premier Moderate announcement",
      "url": "https://www.splunk.com/en_us/blog/industries/splunk-enterprise-security-premier-achieves-fedramp-moderate-authorization.html",
      "published": "2026-06-25",
      "scope": "Premier Moderate announcement; not universal component authorization",
      "checked": "2026-10-10"
    },
    "o11y": {
      "title": "Observability service description and realms",
      "url": "https://help.splunk.com/en/splunk-observability-cloud/get-started/service-description/splunk-observability-cloud-service-description",
      "published": "2026-10-19",
      "scope": "Rolling service; page modification date",
      "checked": "2026-10-21"
    },
    "agentSaas": {
      "title": "Agent Observability SaaS regional and feature considerations",
      "url": "https://agent-observability-docs.splunk.com/saas/overview",
      "scope": "Current SaaS region and realm availability, access prerequisite and Luna-3 exception; no historical rollout or FedRAMP authorization established",
      "checked": "2026-10-21"
    },
    "highAnnouncement20261019": {
      "title": "October 19 processor and AI Assistant FedRAMP High announcement",
      "url": "https://www.splunk.com/en_us/blog/industries/edge-and-ingest-processors-with-spl2-and-splunk-ai-assistant-achieve-fedramp-high.html",
      "published": "2026-10-19",
      "checked": "2026-10-26",
      "scope": "Expanding Capabilities in AWS GovCloud with FedRAMP High; vendor announcement, eligible stacks and Ingest Essentials tier; exact tenant, feature-mode and customer authorization require separate evidence"
    },
    "assistantInstall": {
      "title": "AI Assistant 2.2 Cloud installation and limited FedRAMP support",
      "url": "https://help.splunk.com/en/splunk-enterprise/search/splunk-ai-assistant/2.2.0/install-and-configure-splunk-ai-assistant/install-splunk-ai-assistant-for-splunk-cloud-customers",
      "published": "2026-08-07",
      "scope": "Splunk AI Assistant for FedRAMP deployments and Supported regions; limited IL2 support for 2.0.0+, GovCloud rows and commercial-stack lead-in retained separately; no High or offering authorization inferred",
      "checked": "2026-10-21"
    },
    "service107": {
      "title": "Cloud Platform 10.7 Service Details",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.7/information-about-the-service/splunk-cloud-platform-service-details",
      "published": null,
      "scope": "Available regions and region differences > Edge Processor solution and Ingest Processor; both AWS GovCloud regions for High and Moderate. Current subscription table is separate.",
      "checked": "2026-11-07"
    },
    "changes107": {
      "title": "Cloud Platform 10.7 service description change log",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.7/information-about-the-service/splunk-cloud-service-description-change-log",
      "published": null,
      "scope": "November 6, 2026 > Available regions and region differences; applies to relevant Cloud 10.7 versions.",
      "checked": "2026-11-07"
    },
    "s3Service107": {
      "title": "Cloud Platform 10.7 regional table for Federated Search for Amazon S3",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.7/information-about-the-service/splunk-cloud-platform-service-details#ariaid-title4",
      "published": null,
      "scope": "Available regions and region differences > Federated search for Amazon S3; both AWS GovCloud regions; Moderate inclusion and High/IL5 exclusion in this table.",
      "checked": "2026-11-16"
    },
    "s3Changes103": {
      "title": "April 8 Cloud service-description change log for Federated Search for Amazon S3",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.7/information-about-the-service/splunk-cloud-service-description-change-log#8-april-2026-0",
      "published": "2026-04-08",
      "scope": "8 April 2026 > Available region and region differences; added High and DoD IL5 availability in both AWS GovCloud regions for relevant Cloud Platform 10.3 versions.",
      "checked": "2026-11-16"
    },
    "service107Israel": {
      "title": "Cloud Platform 10.7 new-stack regional availability",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.7/information-about-the-service/splunk-cloud-platform-service-details#id_599802a1_7358_493f_851f_15dfde0fbe0e--en__Available_regions_and_region_differences",
      "published": null,
      "scope": "Available regions and region differences > Victoria Experience > AWS > Middle East (Israel), for new stacks.",
      "checked": "2026-11-13"
    },
    "awsIsrael": {
      "title": "AWS Region name and identifier for Israel (Tel Aviv)",
      "url": "https://docs.aws.amazon.com/general/latest/gr/ec2-service.html",
      "published": null,
      "scope": "Service endpoints > Israel (Tel Aviv) and il-central-1. Provider naming only.",
      "checked": "2026-11-13"
    },
    "changes107Israel": {
      "title": "November 6 Cloud Platform 10.7 AWS Israel change entry",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.7/information-about-the-service/splunk-cloud-service-description-change-log#6-november-2026-0",
      "published": "2026-11-06",
      "scope": "6 November 2026 > Available regions and region differences > AWS Israel addition for relevant Cloud 10.7 versions.",
      "checked": "2026-11-13"
    },
    "o11yRealmUs2": {
      "title": "Observability Cloud realm-to-region mapping",
      "url": "https://help.splunk.com/en/splunk-observability-cloud/get-started/service-description/splunk-observability-cloud-service-description#realm-to-region-equivalence-0",
      "published": null,
      "scope": "Realm to region equivalence > us2 > Google Cloud Oregon (us-west1)",
      "checked": "2026-11-17"
    },
    "o11yDatabaseRegions": {
      "title": "Observability Cloud Database Monitoring component table",
      "url": "https://help.splunk.com/en/splunk-observability-cloud/get-started/service-description/splunk-observability-cloud-service-description#available-components-per-region-or-realm-0",
      "published": null,
      "scope": "Available components per region or realm > Database Monitoring > US realm and provider columns",
      "checked": "2026-11-17"
    },
    "assistantRelease240": {
      "title": "Splunk AI Assistant 2.4.0 release notes",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/search/splunk-ai-assistant/2.4.0/release-notes/whats-new-in-splunk-ai-assistant",
      "scope": "Version 2.4.0: core SPL generation and explanation in supported FedRAMP High environments; Agent Mode explicitly excluded",
      "checked": "2026-11-25"
    },
    "federationNotes108": {
      "title": "Cloud Platform 10.8 release notes",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/release-notes/10.8/splunk-cloud-platform-release-notes/whats-new#r80c971b9-ca3c-11f1-abda-1905bbdc93b1--en",
      "published": null,
      "scope": "Validation of cross-cloud support for Federated Search for Splunk",
      "checked": "2026-12-29"
    },
    "federationService108": {
      "title": "Cloud Platform 10.8 Service Details",
      "url": "https://help.splunk.com/en/splunk-cloud-platform/get-started/service-terms-and-policies/10.8/information-about-the-service/splunk-cloud-platform-service-details#id_599802a1_7358_493f_851f_15dfde0fbe0e--en__Available_regions_and_region_differences",
      "published": null,
      "scope": "Available regions and region differences, Federated Search for Splunk and topology",
      "checked": "2026-12-29"
    }
  },
  "records": [
    {
      "id": "victoria-aws",
      "product": "platform",
      "feature": "Victoria Experience",
      "provider": "aws",
      "regions": [
        "us-east-1",
        "us-west-2",
        "eu-west-1",
        "eu-west-2",
        "eu-west-3",
        "eu-central-1",
        "eu-south-1",
        "ap-southeast-1",
        "ap-southeast-2",
        "ap-southeast-3",
        "ap-northeast-1",
        "ap-northeast-2",
        "ap-south-1",
        "ca-central-1",
        "sa-east-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "available",
      "authorization": "not_established",
      "detail": "New-stack regions; existing-stack migration is separately scheduled.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-07",
      "scope": "Current service guidance; not a historical availability guarantee",
      "experience": "victoria"
    },
    {
      "id": "victoria-aws-israel",
      "product": "platform",
      "feature": "Victoria Experience",
      "provider": "aws",
      "regions": [
        "il-central-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "available",
      "authorization": "not_established",
      "detail": "The Cloud Platform 10.7 service table lists AWS Israel for new Victoria stacks. The November 6 change log scopes the addition to relevant 10.7 versions. Availability for earlier releases, existing-stack migration, other products and customer authorization remain unestablished by this row.",
      "sources": [
        "service107Israel",
        "changes107Israel",
        "awsIsrael"
      ],
      "checked": "2026-11-13",
      "scope": "New commercial Victoria stacks in AWS Israel, as listed for relevant Cloud Platform 10.7 versions.",
      "experience": "victoria"
    },
    {
      "id": "victoria-gcp",
      "product": "platform",
      "feature": "Victoria Experience",
      "provider": "gcp",
      "regions": [
        "gcp-iowa",
        "gcp-frankfurt",
        "gcp-dammam"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "available",
      "authorization": "not_established",
      "detail": "New-stack regions; existing-stack migration is separately scheduled.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "experience": "victoria"
    },
    {
      "id": "victoria-azure",
      "product": "platform",
      "feature": "Victoria Experience",
      "provider": "azure",
      "regions": [
        "azure-phoenix",
        "azure-virginia",
        "azure-london",
        "azure-tokyo"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "available",
      "authorization": "not_established",
      "detail": "New-stack regions; existing-stack migration is separately scheduled.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "experience": "victoria"
    },
    {
      "id": "classic-gcp",
      "product": "platform",
      "feature": "Classic Experience",
      "provider": "gcp",
      "regions": [
        "gcp-london",
        "gcp-belgium",
        "gcp-singapore",
        "gcp-sydney",
        "gcp-montreal"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "available",
      "authorization": "not_established",
      "detail": "New-stack region listing.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "experience": "classic"
    },
    {
      "id": "classic-aws",
      "product": "platform",
      "feature": "Classic Experience",
      "provider": "aws",
      "regions": [
        "eu-north-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "available",
      "authorization": "not_established",
      "detail": "New-stack region listing.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "experience": "classic"
    },
    {
      "id": "victoria-gov",
      "product": "platform",
      "feature": "Victoria Experience",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m",
        "fr-h"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "GovCloud offering; stack conversion depends on readiness.",
      "sources": [
        "service",
        "victoria"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "experience": "victoria"
    },
    {
      "id": "platform-fr-m",
      "product": "platform",
      "feature": "Cloud Platform offering",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m"
      ],
      "availability": "conditional",
      "authorization": "documented",
      "detail": "Named offering scope; feature authorization is separate.",
      "sources": [
        "service",
        "moderate"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee"
    },
    {
      "id": "platform-fr-h",
      "product": "platform",
      "feature": "Cloud Platform offering",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-h"
      ],
      "availability": "conditional",
      "authorization": "documented",
      "detail": "The High offering remains FedRAMP Certified. Its current package lists no named certified services; the earlier Platform, Private Connectivity, Enterprise Security and ITSI list is historical. Component scope, feature availability and customer authorization require separate evidence.",
      "sources": [
        "service",
        "high"
      ],
      "checked": "2026-11-24",
      "scope": "Current service guidance; not a historical availability guarantee"
    },
    {
      "id": "acs-fr-m",
      "product": "platform",
      "feature": "Admin Config Service (ACS)",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "ACS is supported for FedRAMP Moderate compliant Cloud versions through the Moderate endpoint. Common role and version prerequisites apply, and operation support still varies by experience, topology and feature. The restrictions apply to the ACS authentication-token endpoint, ACS CLI setup and login, and the limits UI. Check HEC token operations separately. This service-support record does not independently establish offering, feature, entitlement or customer authorization.",
      "sources": [
        "acs"
      ],
      "checked": "2026-10-10",
      "scope": "Current Cloud 10.6 ACS service guidance; not a universal operation, historical rollout, entitlement or authorization guarantee"
    },
    {
      "id": "acs-fr-h",
      "product": "platform",
      "feature": "Admin Config Service (ACS)",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-h"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "The 10.6 compatibility matrix and compliance guidance agree on ACS service support for Classic. The September 15 release introduced the High endpoint. Individual operation support still varies by experience and feature. Use the High endpoint with the required role, Cloud version and topology. The High environment excludes the ACS authentication-token endpoint, ACS CLI setup and login, ACS maintenance-window operations, maintenance-window visibility in CMC, and the limits UI.",
      "sources": [
        "acs",
        "acsRelease",
        "acsMaintenance"
      ],
      "checked": "2026-11-21",
      "scope": "FedRAMP High on Classic in AWS GovCloud. Service compatibility alone leaves feature entitlement and customer authorization unestablished.",
      "effective": "2026-09-15",
      "experience": "classic"
    },
    {
      "id": "acs-fr-h-victoria",
      "product": "platform",
      "feature": "Admin Config Service (ACS)",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-h"
      ],
      "availability": "conflicting",
      "authorization": "not_established",
      "detail": "Splunk’s 10.6 compatibility matrix lists FedRAMP High as unsupported on Victoria. The compliance guidance on the same page includes Victoria. Confirm support for the exact ACS operation before planning. Use the High endpoint with the required role, Cloud version and topology. The High environment excludes the ACS authentication-token endpoint, ACS CLI setup and login, ACS maintenance-window operations, maintenance-window visibility in CMC, and the limits UI.",
      "sources": [
        "acs",
        "acsRelease",
        "acsMaintenance"
      ],
      "checked": "2026-11-21",
      "scope": "FedRAMP High on Victoria in AWS GovCloud. The dated API v2 release establishes the service milestone. Victoria compatibility remains disputed and customer authorization remains unestablished.",
      "effective": "2026-09-15",
      "experience": "victoria"
    },
    {
      "id": "es-fr-m-offering",
      "product": "es",
      "feature": "Enterprise Security Moderate offering scope",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m"
      ],
      "availability": "not_established",
      "authorization": "not_established",
      "detail": "The November 6 Moderate Marketplace list named Splunk Enterprise Security. On November 7 Certified Services displayed N/A. The November 12 listing remains FedRAMP Certified and reports no certified services attested in the package JSON. Current named component scope remains unresolved. Edition, feature, entitlement, pairing, rollout and customer authorization remain separate.",
      "sources": [
        "moderate",
        "service"
      ],
      "checked": "2026-11-12",
      "scope": "Exact Moderate offering Overview and current Certified Services display, with dated November 6 and November 7 observations. Component scope remains unresolved."
    },
    {
      "id": "es-fr-h-offering",
      "product": "es",
      "feature": "Enterprise Security High offering scope",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-h"
      ],
      "availability": "not_established",
      "authorization": "not_established",
      "detail": "The October 9 High Marketplace observation named Enterprise Security. The November 24 package remains FedRAMP Certified but contains no named certified services. Current component scope remains unresolved. Splunk’s February 2026 US Public Sector matrix marks the base product for High audit scope. This is not a revocation or exclusion; edition, feature, entitlement, pairing, rollout and customer authorization remain separate.",
      "sources": [
        "high",
        "service",
        "compliance"
      ],
      "checked": "2026-11-24",
      "scope": "Exact High offering FR2314156865 current certified_services field, with the October 9 named-service observation retained as historical evidence."
    },
    {
      "id": "itsi-fr-m-offering",
      "product": "itsi",
      "feature": "IT Service Intelligence Moderate offering scope",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m"
      ],
      "availability": "not_established",
      "authorization": "not_established",
      "detail": "The November 6 Moderate Marketplace list named Splunk IT Service Intelligence. On November 7 Certified Services displayed N/A. The November 12 listing remains FedRAMP Certified and reports no certified services attested in the package JSON. Current named component scope remains unresolved. Edition, feature, entitlement, pairing, rollout and customer authorization remain separate.",
      "sources": [
        "moderate",
        "service"
      ],
      "checked": "2026-11-12",
      "scope": "Exact Moderate offering Overview and current Certified Services display, with dated November 6 and November 7 observations. Component scope remains unresolved."
    },
    {
      "id": "itsi-fr-h-offering",
      "product": "itsi",
      "feature": "IT Service Intelligence High offering scope",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-h"
      ],
      "availability": "not_established",
      "authorization": "not_established",
      "detail": "The October 9 High Marketplace observation named IT Service Intelligence. The November 24 package remains FedRAMP Certified but contains no named certified services. Current component scope remains unresolved. Splunk’s February 2026 US Public Sector matrix marks the base product for High audit scope. This is not a revocation or exclusion; edition, feature, entitlement, pairing, rollout and customer authorization remain separate.",
      "sources": [
        "high",
        "service",
        "compliance"
      ],
      "checked": "2026-11-24",
      "scope": "Exact High offering FR2314156865 current certified_services field, with the October 9 named-service observation retained as historical evidence."
    },
    {
      "id": "edge-aws",
      "product": "platform",
      "feature": "Edge Processor",
      "provider": "aws",
      "regions": [
        "us-east-1",
        "us-west-2",
        "eu-west-1",
        "eu-west-2",
        "eu-west-3",
        "eu-central-1",
        "eu-south-1",
        "ap-southeast-1",
        "ap-southeast-2",
        "ap-southeast-3",
        "ap-northeast-1",
        "ap-northeast-2",
        "ap-south-1",
        "ca-central-1",
        "sa-east-1",
        "ca-west-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Listed regions; service prerequisites apply.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee"
    },
    {
      "id": "edge-moderate",
      "product": "platform",
      "feature": "Edge Processor",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Moderate availability recorded May 22, 2026.",
      "sources": [
        "service",
        "changes"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "effective": "2026-05-22"
    },
    {
      "id": "edge-gcp",
      "product": "platform",
      "feature": "Edge Processor",
      "provider": "gcp",
      "regions": [
        "gcp-iowa",
        "gcp-oregon",
        "gcp-frankfurt",
        "gcp-dammam",
        "gcp-london",
        "gcp-belgium",
        "gcp-singapore",
        "gcp-sydney",
        "gcp-montreal"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "Not currently available.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee"
    },
    {
      "id": "edge-azure",
      "product": "platform",
      "feature": "Edge Processor",
      "provider": "azure",
      "regions": [
        "azure-phoenix",
        "azure-virginia",
        "azure-london",
        "azure-tokyo"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "Not currently available.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee"
    },
    {
      "id": "ingest-aws",
      "product": "platform",
      "feature": "Ingest Processor",
      "provider": "aws",
      "regions": [
        "us-east-1",
        "us-west-2",
        "eu-west-1",
        "eu-west-2",
        "eu-west-3",
        "eu-central-1",
        "eu-south-1",
        "ap-southeast-1",
        "ap-southeast-2",
        "ap-southeast-3",
        "ap-northeast-1",
        "ap-northeast-2",
        "ap-south-1",
        "ca-central-1",
        "sa-east-1",
        "ca-west-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Requires Victoria Experience and a tenant provisioned with Ingest Processor. Regional listing alone does not establish stack readiness or entitlement.",
      "sources": [
        "service",
        "ingest"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "experience": "victoria"
    },
    {
      "id": "ingest-moderate",
      "product": "platform",
      "feature": "Ingest Processor",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Moderate availability recorded May 22, 2026. Requires Victoria Experience and a provisioned tenant; this availability record does not independently establish feature authorization.",
      "sources": [
        "service",
        "changes",
        "ingest"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "effective": "2026-05-22",
      "experience": "victoria"
    },
    {
      "id": "ingest-classic-commercial",
      "product": "platform",
      "feature": "Ingest Processor",
      "provider": "aws",
      "regions": [
        "us-east-1",
        "us-west-2",
        "eu-west-1",
        "eu-west-2",
        "eu-west-3",
        "eu-central-1",
        "eu-south-1",
        "ap-southeast-1",
        "ap-southeast-2",
        "ap-southeast-3",
        "ap-northeast-1",
        "ap-northeast-2",
        "ap-south-1",
        "ca-central-1",
        "sa-east-1",
        "ca-west-1"
      ],
      "regimes": [
        "commercial"
      ],
      "experience": "classic",
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "Not available on Classic: the product guide requires Victoria Experience. The regional service listing does not override this prerequisite.",
      "sources": [
        "service",
        "ingest"
      ],
      "checked": "2026-10-06",
      "scope": "Current prerequisite applied to maintained regional service records; not a historical availability guarantee"
    },
    {
      "id": "ingest-classic-moderate",
      "product": "platform",
      "feature": "Ingest Processor",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m"
      ],
      "experience": "classic",
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "Not available on Classic: the product guide requires Victoria Experience. The Moderate regional listing is not a Classic exception or proof of feature authorization.",
      "sources": [
        "service",
        "changes",
        "ingest"
      ],
      "checked": "2026-10-06",
      "scope": "Current prerequisite applied to maintained Moderate service records; no inference of High coverage or historical availability"
    },
    {
      "id": "ingest-gcp",
      "product": "platform",
      "feature": "Ingest Processor",
      "provider": "gcp",
      "regions": [
        "gcp-iowa",
        "gcp-oregon",
        "gcp-frankfurt",
        "gcp-dammam",
        "gcp-london",
        "gcp-belgium",
        "gcp-singapore",
        "gcp-sydney",
        "gcp-montreal"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "Not currently available.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee"
    },
    {
      "id": "ingest-azure",
      "product": "platform",
      "feature": "Ingest Processor",
      "provider": "azure",
      "regions": [
        "azure-phoenix",
        "azure-virginia",
        "azure-london",
        "azure-tokyo"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "Not currently available.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee"
    },
    {
      "id": "s3-commercial",
      "product": "platform",
      "feature": "Federated Search for Amazon S3",
      "provider": "aws",
      "regions": [
        "us-east-1",
        "us-west-2",
        "eu-west-1",
        "eu-west-2",
        "eu-west-3",
        "eu-central-1",
        "eu-south-1",
        "ap-southeast-1",
        "ap-southeast-2",
        "ap-southeast-3",
        "ap-northeast-1",
        "ap-northeast-2",
        "ap-south-1",
        "ca-central-1",
        "sa-east-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Optional subscription.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee"
    },
    {
      "id": "s3-moderate",
      "product": "platform",
      "feature": "Federated Search for Amazon S3",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m"
      ],
      "availability": "conflicting",
      "authorization": "not_established",
      "detail": "The regional table includes Moderate in both GovCloud regions, while the third-party federated-search section excludes Moderate. The relationship between legacy S3 federation and the expanded third-party-search scope is not established; confirm before planning.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-09",
      "scope": "Current 10.6 service guidance; not a historical rollout, entitlement or authorization guarantee",
      "claims": [
        {
          "text": "The current availability table includes FedRAMP Moderate in both GovCloud regions.",
          "source": "service"
        },
        {
          "text": "The third-party federated-search section names Amazon S3 as a supported store but says that scope is not currently available in FedRAMP Moderate.",
          "source": "service"
        }
      ]
    },
    {
      "id": "s3-high",
      "product": "platform",
      "feature": "Federated Search for Amazon S3",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-h"
      ],
      "availability": "conflicting",
      "authorization": "not_established",
      "detail": "The Cloud Platform 10.6 and 10.7 service tables exclude High. The April 8, 2026 change log lists High for relevant 10.3 versions. Confirm the exact service scope before planning.",
      "sources": [
        "service",
        "s3Service107",
        "s3Changes103"
      ],
      "checked": "2026-11-16",
      "scope": "Both AWS GovCloud regions; separate Cloud Platform 10.6 and 10.7 service tables and version-scoped 10.3 history",
      "effective": "2026-04-08",
      "claims": [
        {
          "text": "The 10.6 Service Details page's current availability table excludes High.",
          "source": "service"
        },
        {
          "text": "The 10.7 regional service table also excludes High and DoD IL5 in both AWS GovCloud regions.",
          "source": "s3Service107"
        },
        {
          "text": "The April 8 change log adds High and DoD IL5 in both AWS GovCloud regions for relevant 10.3 versions.",
          "source": "s3Changes103"
        }
      ]
    },
    {
      "id": "s3-gcp",
      "product": "platform",
      "feature": "Federated Search for Amazon S3",
      "provider": "gcp",
      "regions": [
        "gcp-iowa",
        "gcp-oregon",
        "gcp-frankfurt",
        "gcp-dammam",
        "gcp-london",
        "gcp-belgium",
        "gcp-singapore",
        "gcp-sydney",
        "gcp-montreal"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "Not currently available.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee"
    },
    {
      "id": "s3-azure",
      "product": "platform",
      "feature": "Federated Search for Amazon S3",
      "provider": "azure",
      "regions": [
        "azure-phoenix",
        "azure-virginia",
        "azure-london",
        "azure-tokyo"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "Not currently available.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee"
    },
    {
      "id": "machine-data-lake-aws",
      "product": "platform",
      "feature": "Machine Data Lake",
      "provider": "aws",
      "regions": [
        "us-east-1",
        "us-west-2",
        "eu-west-1",
        "eu-west-2",
        "eu-west-3",
        "eu-central-1",
        "eu-south-1",
        "eu-north-1",
        "ap-southeast-1",
        "ap-southeast-2",
        "ap-southeast-3",
        "ap-northeast-1",
        "ap-northeast-2",
        "ap-south-1",
        "ca-central-1",
        "ca-west-1",
        "sa-east-1",
        "me-central-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Available on AWS outside GovCloud. Supported workflows still depend on provider, region, environment configuration and enabled services.",
      "sources": [
        "service",
        "changes"
      ],
      "checked": "2026-10-09",
      "scope": "Current 10.6 service guidance; not a historical rollout, entitlement or authorization guarantee",
      "effective": "2026-10-06"
    },
    {
      "id": "machine-data-lake-gov",
      "product": "platform",
      "feature": "Machine Data Lake",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m",
        "fr-h"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "The current service table excludes both GovCloud regions. This feature availability statement does not alter the authorization of the surrounding Platform offering.",
      "sources": [
        "service",
        "changes"
      ],
      "checked": "2026-10-09",
      "scope": "Current 10.6 service guidance; not a historical rollout or offering-authorization claim",
      "effective": "2026-10-06"
    },
    {
      "id": "machine-data-lake-gcp",
      "product": "platform",
      "feature": "Machine Data Lake",
      "provider": "gcp",
      "regions": [
        "gcp-iowa",
        "gcp-oregon",
        "gcp-frankfurt",
        "gcp-dammam",
        "gcp-london",
        "gcp-belgium",
        "gcp-singapore",
        "gcp-sydney",
        "gcp-montreal"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "Not currently available.",
      "sources": [
        "service",
        "changes"
      ],
      "checked": "2026-10-09",
      "scope": "Current 10.6 service guidance; not a historical rollout, entitlement or authorization guarantee",
      "effective": "2026-10-06"
    },
    {
      "id": "machine-data-lake-azure",
      "product": "platform",
      "feature": "Machine Data Lake",
      "provider": "azure",
      "regions": [
        "azure-phoenix",
        "azure-virginia",
        "azure-london",
        "azure-tokyo"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "Not currently available.",
      "sources": [
        "service",
        "changes"
      ],
      "checked": "2026-10-09",
      "scope": "Current 10.6 service guidance; not a historical rollout, entitlement or authorization guarantee",
      "effective": "2026-10-06"
    },
    {
      "id": "security-lake-gov",
      "product": "platform",
      "feature": "Federated Analytics for Amazon Security Lake",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m",
        "fr-h"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "GovCloud excluded.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee"
    },
    {
      "id": "federation-azure",
      "product": "platform",
      "feature": "Federated Search for Splunk",
      "provider": "azure",
      "regions": [
        "azure-phoenix",
        "azure-virginia",
        "azure-london",
        "azure-tokyo"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conflicting",
      "authorization": "not_established",
      "detail": "The 10.8 release notes and regional table disagree about transparent mode on Azure. Verify both endpoints, versions and search direction with Splunk before choosing a mode.",
      "sources": [
        "federationNotes108",
        "federationService108"
      ],
      "checked": "2026-10-06",
      "scope": "Azure commercial regions. The October 6 check applies to the historical 10.6 entry only. Confirm mode for the versions at both endpoints.",
      "claims": [
        {
          "source": "service",
          "text": "The October 6, 2026 record was for Cloud 10.6. It listed standard mode only."
        },
        {
          "source": "federationNotes108",
          "text": "The 10.8 release notes include both standard and transparent mode for Cloud-to-Cloud searches across AWS, Azure and Google Cloud."
        },
        {
          "source": "federationService108",
          "text": "The 10.8 regional table lists only standard mode for Azure. The topology section separately lists transparent searches from on-premises Enterprise into Azure. Contact Sales to enable transparent searches from Cloud to on-premises Enterprise."
        }
      ],
      "src": "service"
    },
    {
      "id": "maintenance-gov",
      "product": "platform",
      "feature": "Viewing scheduled maintenance windows via ACS and CMC",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m",
        "fr-h"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "The service table excludes viewing scheduled windows through ACS and CMC in both GovCloud regions. ACS maintenance operations are excluded on High. Check other operations separately. This viewing restriction does not settle Moderate operations, preferences or change freezes.",
      "sources": [
        "service",
        "acsMaintenance"
      ],
      "checked": "2026-10-06",
      "scope": "Scheduled maintenance visibility in AWS GovCloud. Check operation-specific limits and the exact stack."
    },
    {
      "id": "ingest-actions-gcp",
      "product": "platform",
      "feature": "Ingest Actions",
      "provider": "gcp",
      "regions": [
        "gcp-iowa",
        "gcp-oregon",
        "gcp-frankfurt",
        "gcp-dammam",
        "gcp-london",
        "gcp-belgium",
        "gcp-singapore",
        "gcp-sydney",
        "gcp-montreal"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Filtering and masking; routing is not listed.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee"
    },
    {
      "id": "ingest-actions-azure",
      "product": "platform",
      "feature": "Ingest Actions",
      "provider": "azure",
      "regions": [
        "azure-phoenix",
        "azure-virginia",
        "azure-london",
        "azure-tokyo"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Filtering and masking; routing is not listed.",
      "sources": [
        "service"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee"
    },
    {
      "id": "es-assistant-gov",
      "product": "es",
      "feature": "Security Assistant",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m",
        "fr-h"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "ES 8.7 regional exception; edition scope also applies.",
      "sources": [
        "es"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "release": "8.7"
    },
    {
      "id": "es-assistant-commercial",
      "product": "es",
      "feature": "Security Assistant",
      "provider": "aws",
      "regions": [
        "ca-west-1",
        "eu-north-1",
        "eu-south-1",
        "sa-east-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "ES 8.7 regional exception. Stockholm is listed for Essentials only; other listed exceptions cover both editions.",
      "sources": [
        "es"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "release": "8.7"
    },
    {
      "id": "es-agents-gov",
      "product": "es",
      "feature": "Agentic SOC",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m",
        "fr-h"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "ES 8.7 regional exception; edition scope also applies.",
      "sources": [
        "es"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "release": "8.7"
    },
    {
      "id": "es-agents-commercial",
      "product": "es",
      "feature": "Agentic SOC",
      "provider": "aws",
      "regions": [
        "ca-west-1",
        "eu-north-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "ES 8.7 regional exception. Stockholm is listed for Essentials only; other listed exceptions cover both editions.",
      "sources": [
        "es"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "release": "8.7"
    },
    {
      "id": "es-attack-gov",
      "product": "es",
      "feature": "Attack Analyzer",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m",
        "fr-h"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "ES 8.7 regional exception; edition scope also applies.",
      "sources": [
        "es"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "release": "8.7"
    },
    {
      "id": "es-attack-commercial",
      "product": "es",
      "feature": "Attack Analyzer",
      "provider": "aws",
      "regions": [
        "ap-northeast-1",
        "ap-northeast-2",
        "ap-southeast-1",
        "ap-southeast-3",
        "eu-south-1",
        "eu-west-1",
        "eu-west-3",
        "sa-east-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "The ES 8.7 Premier regional table lists Attack Analyzer exceptions in these regions, including São Paulo (sa-east-1). This is the Premier table's component scope; it does not establish another edition, Cloud Connect component scope or historical rollout.",
      "sources": [
        "es"
      ],
      "checked": "2026-10-22",
      "scope": "Current service guidance; not a historical availability guarantee",
      "release": "8.7"
    },
    {
      "id": "es-components-gcp",
      "product": "es",
      "feature": "ES components beyond SIEM and SOAR",
      "provider": "gcp",
      "regions": [
        "gcp-iowa",
        "gcp-oregon",
        "gcp-frankfurt",
        "gcp-dammam",
        "gcp-london",
        "gcp-belgium",
        "gcp-singapore",
        "gcp-sydney",
        "gcp-montreal"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "The ES 8.7 regional guide limits these providers to ES and SOAR.",
      "sources": [
        "es"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "release": "8.7"
    },
    {
      "id": "es-base-gcp",
      "product": "es",
      "feature": "ES and SOAR",
      "provider": "gcp",
      "regions": [
        "gcp-iowa",
        "gcp-frankfurt",
        "gcp-dammam",
        "gcp-london",
        "gcp-belgium",
        "gcp-singapore",
        "gcp-sydney",
        "gcp-montreal"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Listed regions; supported version pairing is required.",
      "sources": [
        "es"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "release": "8.7"
    },
    {
      "id": "es-components-azure",
      "product": "es",
      "feature": "ES components beyond SIEM and SOAR",
      "provider": "azure",
      "regions": [
        "azure-phoenix",
        "azure-virginia",
        "azure-london",
        "azure-tokyo"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "The ES 8.7 regional guide limits these providers to ES and SOAR.",
      "sources": [
        "es"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "release": "8.7"
    },
    {
      "id": "es-base-azure",
      "product": "es",
      "feature": "ES and SOAR",
      "provider": "azure",
      "regions": [
        "azure-phoenix",
        "azure-virginia",
        "azure-london",
        "azure-tokyo"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Listed regions; supported version pairing is required.",
      "sources": [
        "es"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "release": "8.7"
    },
    {
      "id": "soar-oregon",
      "product": "es",
      "feature": "SOAR",
      "provider": "gcp",
      "regions": [
        "gcp-oregon"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "SOAR exception in the ES regional table.",
      "sources": [
        "es"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "release": "8.7"
    },
    {
      "id": "es-hybrid-gov",
      "product": "es",
      "feature": "Hybrid SOAR pairing",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m",
        "fr-h"
      ],
      "availability": "not_established",
      "authorization": "not_established",
      "detail": "The ES 8.7 pairing table explicitly excludes hybrid pairing for Splunk Cloud IL5 environments. That IL5 restriction does not establish a blanket FedRAMP Moderate or High prohibition or permission. The selected regulated pairing remains unestablished; exact ES/SOAR versions, deployment, certificates, entitlement and customer authorization require separate evidence.",
      "sources": [
        "es"
      ],
      "checked": "2026-10-22",
      "scope": "ES 8.7 hybrid pairing: explicit IL5 exclusion; Moderate and High pairing scope not established by this source",
      "release": "8.7"
    },
    {
      "id": "es-premier-moderate",
      "product": "es",
      "feature": "ES Premier offering",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m"
      ],
      "availability": "conditional",
      "authorization": "documented",
      "detail": "Premier Moderate authorization announced June 25; individual components retain regional and pairing restrictions.",
      "sources": [
        "esmoderate",
        "es"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "effective": "2026-06-25"
    },
    {
      "id": "o11y-us0",
      "product": "observability",
      "feature": "APM / Infrastructure Monitoring",
      "provider": "aws",
      "regions": [
        "us-east-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Realm us0; hosting is independent of monitored workloads.",
      "sources": [
        "o11y"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "realm": "us0"
    },
    {
      "id": "o11y-us1",
      "product": "observability",
      "feature": "APM / Infrastructure Monitoring",
      "provider": "aws",
      "regions": [
        "us-west-2"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Realm us1; hosting is independent of monitored workloads.",
      "sources": [
        "o11y"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "realm": "us1"
    },
    {
      "id": "o11y-us2",
      "product": "observability",
      "feature": "APM / Infrastructure Monitoring",
      "provider": "gcp",
      "regions": [
        "gcp-oregon"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Realm us2; hosting is independent of monitored workloads.",
      "sources": [
        "o11y"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "realm": "us2"
    },
    {
      "id": "o11y-eu0",
      "product": "observability",
      "feature": "APM / Infrastructure Monitoring",
      "provider": "aws",
      "regions": [
        "eu-west-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Realm eu0; hosting is independent of monitored workloads.",
      "sources": [
        "o11y"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "realm": "eu0"
    },
    {
      "id": "o11y-eu1",
      "product": "observability",
      "feature": "APM / Infrastructure Monitoring",
      "provider": "aws",
      "regions": [
        "eu-central-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Realm eu1; hosting is independent of monitored workloads.",
      "sources": [
        "o11y"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "realm": "eu1"
    },
    {
      "id": "o11y-eu2",
      "product": "observability",
      "feature": "APM / Infrastructure Monitoring",
      "provider": "aws",
      "regions": [
        "eu-west-2"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Realm eu2; hosting is independent of monitored workloads.",
      "sources": [
        "o11y"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "realm": "eu2"
    },
    {
      "id": "o11y-au0",
      "product": "observability",
      "feature": "APM / Infrastructure Monitoring",
      "provider": "aws",
      "regions": [
        "ap-southeast-2"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Realm au0; hosting is independent of monitored workloads.",
      "sources": [
        "o11y"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "realm": "au0"
    },
    {
      "id": "o11y-jp0",
      "product": "observability",
      "feature": "APM / Infrastructure Monitoring",
      "provider": "aws",
      "regions": [
        "ap-northeast-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Realm jp0; hosting is independent of monitored workloads.",
      "sources": [
        "o11y"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "realm": "jp0"
    },
    {
      "id": "o11y-sg0",
      "product": "observability",
      "feature": "APM / Infrastructure Monitoring",
      "provider": "aws",
      "regions": [
        "ap-southeast-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Realm sg0; hosting is independent of monitored workloads.",
      "sources": [
        "o11y"
      ],
      "checked": "2026-10-06",
      "scope": "Current service guidance; not a historical availability guarantee",
      "realm": "sg0"
    },
    {
      "id": "o11y-db-us2",
      "product": "observability",
      "feature": "Database Monitoring",
      "provider": "gcp",
      "regions": [
        "gcp-oregon"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conflicting",
      "authorization": "not_established",
      "detail": "The Database Monitoring row lists us2 and says None for Google Cloud regions. The realm table maps us2 to Google Cloud Oregon. Confirm actual Database Monitoring availability for that realm before planning.",
      "sources": [
        "o11yDatabaseRegions",
        "o11yRealmUs2"
      ],
      "checked": "2026-11-17",
      "scope": "Current commercial Database Monitoring guidance in Google Cloud Oregon. Actual availability, entitlement and authorization remain unresolved.",
      "realm": "us2",
      "claims": [
        {
          "text": "The Database Monitoring US row includes us2 in the realm column and lists None under Google Cloud regions.",
          "source": "o11yDatabaseRegions"
        },
        {
          "text": "The realm equivalence table maps us2 to Google Cloud Oregon (us-west1).",
          "source": "o11yRealmUs2"
        }
      ]
    },
    {
      "id": "edge-high-unknown",
      "product": "platform",
      "feature": "Edge Processor",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-h"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Cloud 10.7 Service Details lists Edge Processor for FedRAMP High in both AWS GovCloud regions. The November 6 change log scopes this to relevant 10.7 versions. The 10.6 table lists Moderate only. The October 19 announcement limits automatic onboarding to eligible stacks. Confirm provisioning, enablement and customer authorization for the actual deployment.",
      "sources": [
        "service107",
        "changes107",
        "service",
        "compliance",
        "highAnnouncement20261019"
      ],
      "checked": "2026-11-07",
      "scope": "Cloud 10.7 service evidence in AWS GovCloud East and West; distinct from versioned 10.6 guidance and historical release or tenant availability"
    },
    {
      "id": "ingest-high-unknown",
      "product": "platform",
      "feature": "Ingest Processor",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-h"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Cloud 10.7 Service Details lists Ingest Processor for FedRAMP High in both AWS GovCloud regions. The November 6 change log scopes this to relevant 10.7 versions. The 10.6 table lists Moderate only. Ingest Processor requires Victoria and a provisioned tenant. The October 19 announcement scopes eligible-stack onboarding to the Essentials tier. Confirm tier entitlement, enablement and customer authorization for the actual deployment.",
      "sources": [
        "service107",
        "changes107",
        "service",
        "compliance",
        "ingest",
        "highAnnouncement20261019"
      ],
      "checked": "2026-11-07",
      "scope": "Cloud 10.7 service evidence in AWS GovCloud East and West; distinct from versioned 10.6 guidance and historical release or tenant availability",
      "experience": "victoria"
    },
    {
      "id": "ingest-classic-high",
      "product": "platform",
      "feature": "Ingest Processor",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-h"
      ],
      "experience": "classic",
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "Ingest Processor requires Victoria Experience. The Cloud 10.7 High listing in both GovCloud regions does not establish a Classic exception, tenant access or feature authorization.",
      "sources": [
        "service107",
        "ingest"
      ],
      "checked": "2026-11-07",
      "scope": "Current Victoria prerequisite applied to the High listing in relevant Cloud 10.7 versions; no historical availability inference"
    },
    {
      "id": "platform-ai-high-unknown",
      "product": "platform",
      "feature": "AI Assistant for SPL",
      "provider": "aws",
      "regions": [
        "us-gov-east-1",
        "us-gov-west-1"
      ],
      "regimes": [
        "fr-m",
        "fr-h"
      ],
      "availability": "not_established",
      "authorization": "not_established",
      "detail": "Splunk's October 19, 2026 announcement claims FedRAMP High authorization for Splunk AI Assistant's SPL authoring and explanation. The SAIA 2.4.0 release notes document core SPL generation and explanation in supported FedRAMP High environments and explicitly exclude Agent Mode. The older 2.2 and 2.3.6 installation guides document limited IL2 support for 2.0.0+. Each guide excludes Agent Mode there, turns training and fine-tuning off by default, and requires Splunk-hosted models. Their commercial-stack lead-in and GovCloud rows remain unreconciled. Exact High tenant eligibility, regional rollout, runtime routing, authorization scope, ES assistant coverage and ITSI subagent coverage remain open.",
      "sources": [
        "service",
        "compliance",
        "assistantInstall",
        "highAnnouncement20261019",
        "assistantRelease240"
      ],
      "checked": "2026-11-25",
      "scope": "High source scope in SAIA 2.4.0 with separate versioned IL2 evidence and unresolved tenant, routing and offering details"
    },
    {
      "id": "o11y-agent-us0",
      "product": "observability",
      "feature": "Agent Observability",
      "provider": "aws",
      "regions": [
        "us-east-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Agent Observability SaaS is listed in realm us0. Access must be confirmed with the Splunk team; region hosting does not establish subscription entitlement, enabled features or FedRAMP authorization.",
      "sources": [
        "o11y",
        "agentSaas"
      ],
      "checked": "2026-10-21",
      "scope": "Current service and SaaS guide; not historical rollout or universal component availability",
      "realm": "us0"
    },
    {
      "id": "o11y-agent-us1",
      "product": "observability",
      "feature": "Agent Observability",
      "provider": "aws",
      "regions": [
        "us-west-2"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Agent Observability SaaS is listed in realm us1. Access must be confirmed with the Splunk team; region hosting does not establish subscription entitlement, enabled features or FedRAMP authorization.",
      "sources": [
        "o11y",
        "agentSaas"
      ],
      "checked": "2026-10-21",
      "scope": "Current service and SaaS guide; not historical rollout or universal component availability",
      "realm": "us1"
    },
    {
      "id": "o11y-agent-eu0",
      "product": "observability",
      "feature": "Agent Observability",
      "provider": "aws",
      "regions": [
        "eu-west-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Agent Observability SaaS is listed in realm eu0. Access must be confirmed with the Splunk team; region hosting does not establish subscription entitlement, enabled features or FedRAMP authorization.",
      "sources": [
        "o11y",
        "agentSaas"
      ],
      "checked": "2026-10-21",
      "scope": "Current service and SaaS guide; not historical rollout or universal component availability",
      "realm": "eu0"
    },
    {
      "id": "o11y-agent-au0",
      "product": "observability",
      "feature": "Agent Observability",
      "provider": "aws",
      "regions": [
        "ap-southeast-2"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Agent Observability SaaS is listed in realm au0. Access must be confirmed with the Splunk team; region hosting does not establish subscription entitlement, enabled features or FedRAMP authorization.",
      "sources": [
        "o11y",
        "agentSaas"
      ],
      "checked": "2026-10-21",
      "scope": "Current service and SaaS guide; not historical rollout or universal component availability",
      "realm": "au0"
    },
    {
      "id": "o11y-agent-jp0",
      "product": "observability",
      "feature": "Agent Observability",
      "provider": "aws",
      "regions": [
        "ap-northeast-1"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "conditional",
      "authorization": "not_established",
      "detail": "Agent Observability SaaS is listed in realm jp0. Access must be confirmed with the Splunk team; region hosting does not establish subscription entitlement, enabled features or FedRAMP authorization. Luna-3 is explicitly unavailable in jp0; this does not exclude Agent Observability itself.",
      "sources": [
        "o11y",
        "agentSaas"
      ],
      "checked": "2026-10-21",
      "scope": "Current service and SaaS guide; not historical rollout or universal component availability",
      "realm": "jp0"
    },
    {
      "id": "o11y-agent-us2",
      "product": "observability",
      "feature": "Agent Observability",
      "provider": "gcp",
      "regions": [
        "gcp-oregon"
      ],
      "regimes": [
        "commercial"
      ],
      "availability": "unavailable",
      "authorization": "not_established",
      "detail": "The Agent Observability SaaS region table explicitly lists no Google Cloud region. APM availability in us2 does not establish Agent Observability availability there. Unlisted AWS realms remain unestablished rather than inferred exclusions.",
      "sources": [
        "o11y",
        "agentSaas"
      ],
      "checked": "2026-10-21",
      "scope": "Current Agent Observability SaaS table, independently of APM, monitored workloads and authorization",
      "realm": "us2"
    }
  ]
};
