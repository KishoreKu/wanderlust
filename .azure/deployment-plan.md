# Travel production release
Status: Deployed
Recipe: AZCLI
Subscription: Microsoft Azure Sponsorship ending 1171
Resource group: gubbu-rg
Location: eastus2

The user authorized the Travel launch on Standard. Publish the previewed static assets to the existing westley-labs-travel production environment with SWA CLI. Exclude legacy PHP, Apache configuration and social posting tools. No infrastructure changes or new resources. Check HTTPS, page routes and asset hashes on travel.westleylabs.com. If needed, redeploy the prior placeholder.

- [x] All validation checks pass
  - [x] Core validation (CLI, auth, build, validate, what-if)
  - [N/A] Docker build (if containerized)
  - [N/A] Azure Policy validation

## Section 7: Validation Proof
2026-12-25. az staticwebapp show and environment list confirmed the custom domain on Standard, default WaitingForDeployment and preview Ready. npm run build:travel passed with Node 22.23.2 and 23 posts. diff -qr confirmed identical release contents except the three intentional exclusions. HTTPS comparisons of index HTML, JS and CSS matched preview. Static content only, no server runtime, ARM template, role assignments, Docker image or infrastructure policy changes to validate or preview. Azure enforces upload permissions at publication.

SWA CLI production upload succeeded. Azure reports Ready. Four HTTPS routes, two JS files and CSS returned 200 and matched local release bytes.
