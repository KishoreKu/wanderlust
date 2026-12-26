# Westley Labs Travel release

Westley Labs is the brand. Gubbu is the AI assistant. Preserve the existing AdPilot records at the apex, www and api. DNS is external to the Azure subscription. Use the registrar’s existing zone and retain unrelated records.

## Production DNS

| Host under westleylabs.com | Target or dependency |
|---|---|
| gubbu | Live CNAME to blue-grass-060e9570f.7.azurestaticapps.net. Azure reports Ready. The existing gubbu-web release is still deployed. |
| travel | CNAME to `agreeable-sea-0f416a90f.3.azurestaticapps.net` (Standard Static Web App `westley-labs-travel`, East US 2). Namecheap CNAME `travel` → `agreeable-sea-0f416a90f.3.azurestaticapps.net` is now publicly resolving. Azure now reports the hostname `Ready`, and HTTPS is working. Production is Ready. On December 25, 2026, the homepage, blog, Travel Essentials and a sample article returned HTTP 200 with matching release HTML. Its API hostname resolves and is SNI-bound to the production Node API. The current build is also available in preview at `https://agreeable-sea-0f416a90f-preview.eastus2.3.azurestaticapps.net`. |
| gubbu-api | `gubbu-api.westleylabs.com` is now CNAME-bound with Azure managed TLS to the current Container App origin `gubbu-api.proudwater-f3417084.eastus2.azurecontainerapps.io`. The production runtime is Node 22 as of December 26, 2026 UTC. |
| photos | Use the permanent Photos gateway edge hostname after storage and recovery approval. |
| accounts | Reserve for Entra custom sign-in after tenant validation. |
| studio | Reserve for the Studio release. |

Use the verification records Azure issues for each host. Confirm ownership, managed certificates and HTTPS before publishing links. Confirm hello@westleylabs.com can receive mail before publishing contact pages.

## Deployment settings

- Set API_BASE_URL and VITE_API_BASE_URL to https://gubbu-api.westleylabs.com and APP_BASE_URL and VITE_MAIN_ORIGIN to https://gubbu.westleylabs.com.
- Register https://gubbu.westleylabs.com as the production SPA redirect. Use the production tenant for the client ID, authority and scope. Configure the Photos web callback and VITE_PHOTOS_URL as https://photos.westleylabs.com/photos.html when its gateway is ready.
- Build with Node 22. Run npm run build for the assistant and npm run build:travel for Travel. Publish dist-travel separately with the manual Deploy Westley Labs Travel workflow and AZURE_TRAVEL_DEPLOYMENT_TOKEN. Keep Photos and assistant sign-in out of the Travel bundle.
- Verify an article deep link, partner redirects, newsletter and a trip question opening Gubbu in Travel mode. Set VITE_TRAVEL_ORIGIN to https://travel.westleylabs.com and rebuild the assistant. To roll back the sidebar, unset the variable and rebuild to use /travel.
- Local services use ports 5173 for Gubbu, 5174 for Travel and 3000 for the API. Staging uses the combined app and /api-proxy.
