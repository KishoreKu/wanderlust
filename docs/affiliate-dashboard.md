# Amazon click dashboard

Run `npm run analytics` from the website repository with Node 20+ and an Azure CLI session that can query the Gubbu Log Analytics workspace. Visit http://127.0.0.1:5198/ on the same computer. Stop the process with Ctrl+C. The service only listens on loopback. Anyone with access to the same computer may be able to view it. Keep it off public networks and avoid port forwarding.

The report uses Azure Container Apps console logs from gubbu-api. It groups GET requests to /go/amazon by UTC date, HTTP status, source and ASIN in Azure. It does not depend on Supabase. Results are cached for one minute. Choose a period or source and click Update. The current UTC day is partial. Missing logs, retention and ingestion delays can affect totals.

- Sent counts 302 redirects. Bots and repeated requests can contribute. Use Amazon Associates to verify attributed clicks, orders and commissions.
- Failed counts other responses, such as 404 or 503. Requests labeled deployment-check are excluded from both totals.
- Set source to the article slug or travel-essentials. Older links labeled blog cannot identify individual articles. Only product links with an ASIN are attributed to specific items. Product names come from src/data/travelProducts.js.
- The dashboard reads logs without following Amazon links. No dashboard route or Azure credentials are added to the public website.
