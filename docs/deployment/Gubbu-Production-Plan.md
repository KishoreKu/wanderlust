# Westley Labs production plan

**25 December 2026 · Microsoft architecture v4 · Private beta**

## Product roadmap

Step 5 passed for signed-in Ask, follow-up replies and Travel citations on Azure staging. Step 6 functional checks passed; cleanup and cost reconciliation remain open. Step 7 published Travel to production on Standard and verified the custom hostname. The sequence below replaces the earlier proposal to launch Travel at Step 13.

| Step | Deliverable | Completion criteria |
|---|---|---|
| 6 | Westley Labs Photos shared media pilot | Verify invited Microsoft sign-in, automatic private libraries, 5 GiB quotas, image and MP4 access, two-account isolation, logout and off-host recovery. |
| 7 | Independent Westley Labs Travel launch | Deploy the separate build at travel.westleylabs.com. Verify articles, partner redirects and the handoff to Gubbu before switching the sidebar. Keep Travel mode in the assistant. |
| 8 | Westley Labs Travel as AdPilot’s first client | Connect the published article feed, approved links and campaign attribution. Keep private Photos libraries outside the feed. |
| 9 | Blog promotion | Generate channel-specific drafts with disclosures. Require review of copy, destination, audience and schedule before publishing. |
| 10 | Westley Labs Studio | Connect Ghibli and TinyFish to selected, authorized media. Save finished videos privately and keep credentials separate per customer. |
| 11 | Promotional videos | Take one Travel article through rendering, preview and explicit publication approval. Stop if the approved file is missing. |
| 12 | Campaign analytics | Track visits and affiliate clicks separately from confirmed bookings and commissions reported by partners. |
| 13 | External AdPilot customers | Verify client isolation, onboarding, billing and account revocation before accepting outside campaigns. |
| 14 | Gubbu subscriptions | Define paid tiers and billing provider, then implement subscription lifecycle and entitlements on a fresh Azure schema. No Supabase data import. |

The core assistant backlog includes cloud history, web research, Outlook, calendar, OneDrive, SharePoint, speech and agent workflows. Release each connected service with its own consent and revocation checks.

### Step 6 status

The separate Photos registration is linked to the Microsoft staging sign-in flow and requires explicit user assignment. Azure validated the infrastructure template. The temporary staging deployment enabled the Photos gateway for two assigned testers.

The local pilot passed image upload, search, preview, MP4 retrieval, access denial for a second account and logout. A local recovery exercise restored two originals. On December 24, 2026 UTC, a private Azure VM rehearsal with synthetic accounts passed upload, metadata listing, previews, original retrieval, cross-account denial, quota enforcement and logout. An isolated restore from Azure Blob recovered two originals. Both downloaded originals matched the test files byte for byte.

The assigned Azure tester confirmed Microsoft sign-in on Mac and iPhone, viewing an iPhone photo on the Mac, playing a Mac video on the iPhone and persistence after signing out and back in. Entra denied an unassigned tester access to Gubbu Staging Photos (AADSTS50105). After assignment, the second account opened an empty gallery. The first account could not see the second account’s new photo or video after refresh. The tester confirmed gallery isolation in both directions.

Cleanup recheck on December 25, 2026 at 06:25 UTC: the `gubbu-staging-photos` VM is deallocated, but the VM resource, three disks, NIC, NSG, NAT gateway and shutdown schedule still exist. The scheduled cleanup did not remove them. Cost Management had not yet returned a current charge. Reconcile actual charges against the $10 target and confirm media/backup retention before deleting any remaining resources.

### Step 7 launch preparation

Westley Labs is the brand. Gubbu is the AI assistant. Westley Labs Travel, Photos and Studio have independent addresses. AdPilot keeps its existing site and API. The new launch does not depend on recovering the expired domain.

On December 24, 2026, both legacy custom domains were removed from gubbu-web. Azure verified gubbu.westleylabs.com and served the existing homepage over HTTPS. The new assistant build still needs deployment.

1. Publish the Node API and Gubbu builds to their reviewed Azure origins. Configure the dedicated hostnames and HTTPS. Register the assistant origin in the production Entra SPA. Keep staging credentials and callbacks separate.
2. Deploy Travel separately. Verify its deployment secret and bind the custom domain. Confirm direct article URLs, booking redirects and the handoff to Gubbu before changing the sidebar.
3. Enable Photos only after provisioning permanent storage, restoring a backup, replacing the temporary sign-in workaround and verifying both assigned and unassigned access. Keep the initial cohort invitation only.

See [DNS records and release settings](../travel-service.md). Confirm region, data residency, monthly spend limit and recovery targets before buying capacity.

```mermaid
flowchart LR
  Travel["Westley Labs Travel"] -->|Trip questions| Gubbu["Gubbu AI assistant"]
  Gubbu -->|Private library| Photos["Westley Labs Photos"]
  Travel -->|Public article feed| AdPilot
  Travel --> API["Gubbu API"]
  Gubbu --> API
  API --> Foundry["Microsoft Foundry"]
  API --> DB["Azure PostgreSQL"]
  Photos --> Gateway["Photos gateway"] --> Immich["Private Immich"] --> Backup["Azure Blob backup"]
  Gubbu --> Entra["Microsoft Entra External ID"]
  Gateway --> Entra
```

The earlier Visio and PNG files are historical v3 snapshots. Use the domain table below for deployment.

## Microsoft service choices and readiness checks

This is the production readiness status as of December 25, 2026. The Gubbu Cloud Run service was reported deleted from `us-central1`; its URL returned 404, the project’s service list was empty, and project billing was disabled. The legacy GitHub Cloud Run workflow was removed from `KishoreKu/gubbu-api` `main`. That remote branch still has the Python 3.12 Dockerfile and no Azure API workflow; the local workflow is verification-only because the root API Dockerfile would omit the combined frontend.

Azure production Container App revision `gubbu-api--0000008` is still the Python/FastAPI image. Its health endpoint returned HTTP 200 and four synthetic production affiliate routes returned HTTP 302 with source attribution in their redirects. The app still has Google and Supabase settings. No Gubbu production PostgreSQL server was found in `gubbu-rg`; production Entra configuration still needs verification in the customer tenant. The legacy `api.gubbu.io` binding remains. The new `gubbu-api.westleylabs.com` CNAME and ownership TXT resolve publicly, Azure issued and SNI-bound a managed certificate, `/health` returned 200, and synthetic flights and Barometer redirects returned 302 through the new hostname.

Azure staging is now on healthy Node 22 combined web/API revision `gubbu-staging--0000005`, with the one-replica Photos pilot configuration preserved. Health, home, Photos, and unauthenticated `/me` checks returned 200, 200, 200, and 401. Flights, hotels, activities, and Amazon staging redirects return 302, and a count-only query confirmed four synthetic source records. The staging rollout used image `step7-consent-1224-01` and added the existing public affiliate base URLs to the staging Bicep configuration. The previous revision remains available at 0% traffic.

The main `gubbu-web` Static Web App is on the Free plan and its `gubbu.westleylabs.com` hostname resolves and returns HTTP 200. The separate `westley-labs-travel` Static Web App is Standard in East US 2, at `agreeable-sea-0f416a90f.3.azurestaticapps.net`. The current Travel build is deployed to its preview environment at `https://agreeable-sea-0f416a90f-preview.eastus2.3.azurestaticapps.net`; the home page, `/blog`, `/travel-essentials`, and `/blog/christmas-2025` returned HTTP 200. The custom hostname `travel.westleylabs.com` is Ready. Production HTTPS returned 200 for all four routes above. HTML, entry scripts and CSS matched the release byte for byte. Its API hostname `gubbu-api.westleylabs.com` is resolving, SNI-bound to the legacy API, and returned HTTP 200 for `/health` and 302 for flights and Barometer redirects. Production Travel still needs route verification against the future Node API. The Travel workflow and current local changes are not on GitHub `main`. Partner approval evidence and verified social publishing access were not found. A healthy API response does not establish production readiness.

The owner has explicitly opted out of all Supabase data migration. Supabase source data, including account, entitlement, affiliate and document content, remains untouched and has no inventory, transfer, parity or data-import gate in this plan. Azure chat will start independently of that source data.

| Area | Microsoft target | What must change before launch |
|---|---|---|
| Text generation | GPT-5 mini 2025-08-07 on GlobalStandard in Central US, through a dedicated Microsoft Foundry account | Production ACA still has Google AI settings. Configure a dedicated Foundry account, use system identity inference, confirm the active Node 22 image and deployment, and disable cross-provider fallback. The staging Phi-4 deployment is available for staging only and retires January 17, 2027. |
| Guide search | A new Azure OpenAI embedding deployment and fresh Azure Database for PostgreSQL schema | Keep database-dependent search disabled until a fresh Azure schema and new public article index are ready. Do not import or copy Supabase data. Build and validate the index only from approved public article source content. |
| Customer identity | Entra External ID | Start with email codes. Use dedicated app registrations for the workspace and Photos. Retain Immich admin recovery access. |
| Hosting and builds | Azure Static Web Apps, Container Apps, Container Registry and GitHub Actions | The gubbu-api Dockerfile builds the Node 22 API. The production ACA health endpoint responds, but this alone does not verify application behavior or provider settings. Align GitHub `main` with the Azure deployment workflow; remove or disable its legacy Cloud Run workflow. Validate streaming, attachments, partner redirects and photo routes on Azure. |
| Product analytics | Azure Monitor Application Insights | Replace GoogleAnalytics.jsx with consent-aware, minimal event tracking. Strip query strings, prompts, user identifiers and filenames before collection. Keep all third-party tracking off Photos. |
| Frontend fonts | Local system font stack | Remove the Google Fonts import in src/index.css. Prefer Segoe UI when installed and use system-ui elsewhere. Verify layout on macOS and mobile. |
| Travel maps | Azure Maps | Replace Mapbox suggestions in Hotels.jsx and the build-time token in both web workflows. Test international city names, airport matches and partner URL formatting. |
| Voice | Azure AI Speech | Replace browser-dependent cloud dictation and read-aloud providers. Issue short-lived credentials through the API and test opt-in, cancellation and text fallback. |
| Email | Azure Communication Services Email | Replace Mailchimp delivery only after migrating consent, opt-out, bounce handling and suppression lists. Validate the sender domain. |
| Secrets and operations | Managed identities, Key Vault, Azure Monitor, Log Analytics and Azure Blob Storage | Replace cloud service keys with scoped identities where supported. Test rotation and backup recovery. |
| Future mail, calendar and files | Microsoft Graph for Outlook, OneDrive and SharePoint | Require separate delegated consent for connected accounts. Signing in to Gubbu does not grant mailbox or file access. |

**Retained dependencies.** React and Node.js remain the application frameworks. Immich, Docker, PostgreSQL with VectorChord and Valkey stay together on the Azure photo VM for compatibility. Travel booking partners still provide inventory and fulfill purchases. Azure hosting does not change ownership of these products.

### Azure chat rollout

1. In production Foundry, use the dedicated account, GPT-5 mini 2025-08-07, GlobalStandard, Central US and system identity inference. Confirm quota, model lifecycle, context limits and signed-in streaming. Keep all provider credentials off the frontend.
2. Start Azure chat independently of Azure PostgreSQL and Supabase. Use public Travel content and approved product context only; keep account history, entitlements and other database-dependent features disabled until their own fresh Azure implementations are ready.
3. Test normal chat, Travel prompts, long histories, cancellation, throttling and timeouts using synthetic inputs. Confirm that database-dependent routes fail closed rather than exposing legacy or unavailable data. If the model lacks image support, disable image submission until a compatible Microsoft deployment passes review.
4. Use Phi-4 only as the staging model reference until its January 17, 2027 retirement. Verify no Google model or Supabase request is made. If the new deployment fails, revert to a tested Azure revision or pause generation while keeping public Travel and Photos available.

## Decisions before deployment

| Decision | Recommendation | Evidence needed to proceed |
|---|---|---|
| Production API | Update the existing Azure Container App to the reviewed Node 22 API. Keep one release owner. | Revision `gubbu-api--0000008` is already hosted in Azure, but it is still the Python/FastAPI image with Google AI and Supabase settings. Replace the application image in a controlled revision, configure GPT-5 mini 2025-08-07 on GlobalStandard Central US through the dedicated Foundry account with system identity inference, and remove cross-provider fallback after verification. The `gubbu-api.westleylabs.com` DNS, managed certificate, SNI binding and legacy API routes are now verified. Re-run these checks after the Node revision is deployed. Cloud Run is deleted and is not a rollback target. |
| Existing Travel links | Use travel.westleylabs.com as the canonical host for Travel and its articles. | Check a sample of search landing pages, attribution and partner redirects. Audit hard-coded Azure affiliate URLs separately from the assistant API hostname. |
| Account provider | Use a Microsoft Entra External ID external tenant for customer accounts. Start with Entra email one-time passcodes. Validate federation separately before enabling additional providers. | Prove the Immich OpenID Connect flow, account linking, logout and revocation in staging. Hold Photos invitations if these tests fail. |
| Photo hosting | One private Linux VM with the pinned Immich Compose stack, separate durable data and database disks, and independent backup storage. | Benchmark uploads, indexing and restores. A single VM is a failure point. Photos can be unavailable during recovery. |
| Capacity | Start with 25 invited users at 5 GiB each. | 125 GiB is the maximum allocation for originals. Add measured headroom for thumbnails, metadata, indexes, growth and separate backups. Confirm a budget before expanding. |

## Domain and data boundaries

| Address | Production responsibility |
|---|---|
| westleylabs.com and www.westleylabs.com | Existing AdPilot site under the Westley Labs brand. |
| api.westleylabs.com | Existing AdPilot API. |
| studio.westleylabs.com | Planned Westley Labs Studio. |
| gubbu.westleylabs.com | Main React workspace on Azure Static Web Apps. Preserve legacy Travel paths. Point Photos links at the dedicated host after validation. |
| travel.westleylabs.com | Independent static build and release token. Public guides, booking partner links and travel analytics. Trip questions open the assistant in Travel mode. |
| gubbu-api.westleylabs.com | Front Door and web application firewall in front of the Node API. Require production Entra for authenticated streaming, enforce per-user usage limits and retain existing public affiliate redirects. Route text requests to GPT-5 mini 2025-08-07 in the dedicated Foundry account. Keep database-backed guide search and public article search disabled until a fresh Azure schema and new public article index are ready. |
| photos.westleylabs.com | Front Door routes the Photos UI and /api-proxy/photos/* to a single origin. Serve the UI from a dedicated gateway and rewrite the API prefix to /photos/*. Disable caching for authenticated responses. Keep Immich and database ports private. |
| accounts.westleylabs.com | Proposed branded sign-in entry backed by Microsoft Entra External ID. Register exact redirect URLs per environment. Verify provider support before publishing this hostname. |

**New user journey.** An invited customer signs in once. On first use of Photos, the gateway checks the invitation, resolves the verified issuer and subject, and links the user to one Immich account. Enforce unique user and library IDs, retry provisioning safely and reconcile partial failures. Set a 5 GiB limit in Immich before allowing uploads. Keep administrative access in a separate provisioning process. Require an explicit verified linking flow for existing libraries.

**Photo access.** Replace the local password form and in-memory session map. Use short-lived server sessions, secure host-only cookies, CSRF protection and revocation on logout. Use a user-scoped Immich session for every read and write. Check ownership on originals, thumbnails, search results and exports. Do not forward library images or search terms to the text model. Keep chat attachments a separate, explicit user choice. Review Immich metadata, sharing, face recognition, retention and deletion defaults before accepting customer data.

**Operations.** Separate staging and production credentials, databases, domains and storage. Use workload identities for deployments, managed identity for Key Vault access, and private access to origins. Keep passwords, tokens, raw questions, image content and filenames out of logs. Monitor request failures, latency, disk space, queue age, indexing errors, backup age and model spend. Page the on-call owner for isolation failures or failed backups. Pause uploads at critical disk pressure.

## Fresh Azure data setup and database-dependent features

Azure chat may start without Azure PostgreSQL. No Supabase data migration is authorized; the source Supabase database and all source data remain untouched. Do not inventory or transfer Supabase records, compare source and Azure data, or add data-import gates for this release.

Use Azure Database for PostgreSQL Flexible Server only for a fresh Gubbu implementation. Before account history, entitlements, reporting or guide search is enabled, provision and verify a fresh Azure schema, least-privilege roles, Microsoft Entra workload authentication and recovery procedures. Keep Immich’s PostgreSQL, Valkey and image indexing on the private photo VM.

Build a new public article index only from approved public article source content. Use a separate Azure OpenAI embedding deployment, create an explicitly new index and validate its version and dimensions before enabling article search. The old or Supabase-backed index is not reused or imported.

Until the fresh schema and new public article index are ready, disable Azure database-backed chat history, entitlements, guide search, article ranking and reporting. Public Travel remains independent, and Azure chat uses only public, database-free context.

## Production release checks and rollback

These checks apply to production releases. The local Photos pilot can proceed before Travel launches.

| Gate | Work and acceptance test | Rollback |
|---|---|---|
| 1 · Establish a baseline | Record live DNS, API revisions, secrets inventory, analytics and current traffic. Confirm Cloud Run is unavailable, the legacy Cloud Run workflow is disabled and it is not a rollback option. Build both sites, test deep links and validate staging API behavior with synthetic data. | Leave current DNS routing in place until the Azure chat revision and recovery procedure are verified. |
| 2 · Update production chat in Azure | Deploy the reviewed Node 22 API as a controlled revision of the existing Azure Container App. Verify the dedicated Foundry account, GPT-5 mini 2025-08-07 on GlobalStandard Central US, system identity inference and provider settings. Verify production Entra sign-in, signed-in streaming, TLS, cancellation and no database dependency. Set VITE_TRAVEL_ORIGIN only after acceptance. | Before switching traffic, rehearse rollback to the last verified Azure revision and keep prior DNS values available. If rollback is not proven, do not switch traffic. Do not rely on the deleted Cloud Run service. |
| 3 · Pilot accounts | Validate sign-in, duplicate callbacks, session expiry, account recovery, consent and sign-out across services. Test two different users and a disabled account. | Disable new registrations and revoke test sessions. Leave public Travel available. |
| 4 · Invite Photos users | Deploy the dedicated gateway and private VM. Test simultaneous uploads, invalid files, quota enforcement, search, cross-account denial, export and deletion. Restore a backup into an isolated environment before sending invitations. | Stop new uploads and invitations. Keep data disks intact. Restore the previous compatible application and database together if an application/database mismatch prevents rollback. |
| 5 · Expand in cohorts | Review a week of metrics, support issues and actual cost per active user. Require successful recovery and no unresolved access-control failures. | Keep the cohort capped until the limiting issue is resolved. |

## Recovery and cost controls

Proposed pilot targets are at most 24 hours of data loss and recovery within 8 hours. Confirm these with the product owner. Take coordinated database dumps and media backups at least daily, copy them to a separate protected Azure Storage account, and verify completion. Keep an independent off-site copy. Restore monthly and after major upgrades. Check asset counts, sample checksums, owner mappings and search results. Record the actual restore time. Include Azure PostgreSQL account mappings in recovery tests.

Estimate monthly spend from VM hours, disks, backup retention, network egress, Front Door, application compute, Entra External ID, Azure PostgreSQL, model tokens and logs. Alert at 50%, 80% and 100% of the approved budget. Apply hard application quotas for expensive requests. Defer multi-region replication, paid plans and autonomous bookings until the pilot establishes demand and operating costs.

## Implementation references

- [Travel release guide](../travel-service.md) and [manual deployment workflow](../../.github/workflows/deploy-travel.yml)
- [Microsoft Foundry endpoints](https://learn.microsoft.com/en-us/azure/foundry/how-to/develop/sdk-overview), [Azure Maps coverage](https://learn.microsoft.com/en-us/azure/azure-maps/autocomplete-coverage) and [Application Insights](https://learn.microsoft.com/azure/azure-monitor/app/javascript-sdk)
- [Microsoft Entra External ID customer sign-in](https://learn.microsoft.com/en-us/entra/external-id/customers/concept-authentication-methods-customers), [Azure PostgreSQL vector search](https://learn.microsoft.com/en-us/azure/postgresql/extensions/how-to-use-pgvector) and [Immich OIDC configuration](https://docs.immich.app/administration/oauth/)
- [Immich backup and restore](https://docs.immich.app/administration/backup-and-restore/) and [user management](https://docs.immich.app/administration/user-management/)
- [Microsoft Azure architecture icons](https://learn.microsoft.com/en-us/azure/architecture/icons/), [Devicon](https://github.com/devicons/devicon) and [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons). Logos belong to their respective owners.
- [Open and edit a VSDX file in Visio for the web](https://support.microsoft.com/en-us/visio/view-create-and-edit-a-diagram-in-visio-for-the-web)
