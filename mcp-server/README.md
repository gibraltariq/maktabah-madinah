# Maktabah MCP server

Read-only search over the typed texts in `../output/`. The PDFs are never read.

## Deploy (once)
1. Create a free account at dash.cloudflare.com.
2. Workers & Pages > Create > import a Git repository, and pick this repo (or your copy of it).
3. Project name: `maktabah-madinah`. Root directory (path): `mcp-server`. Build command: leave empty. Deploy command: `npx wrangler deploy`.
4. In Claude: Settings > Connectors > add a custom connector with `https://<your-worker>.workers.dev/mcp`.

Every push to main redeploys, so new pages appear on their own. There is no login: anyone with the URL can read the texts.

## Test locally
`node build.mjs`, then `npx wrangler dev`.
