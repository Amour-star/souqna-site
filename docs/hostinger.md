# Deploying to Hostinger from GitHub

Needs a Business or Cloud plan (Node.js apps). `hosting/server.ts` does on Node what `vercel.json` does on Vercel; change routes in both.

1. hPanel → Websites → Add website → Node.js app → Import Git repository, and authorize GitHub.
2. Pick `Amour-star/souqna-site` and the branch to deploy.
3. Settings: Node 22 or newer, package manager npm, build command `npm run build:hostinger`, entry file `build/start.js`, start command `npm start`.
4. Environment variables: copy from Vercel whichever are set: `CRON_SECRET`, `SEO_ADMIN_TOKEN`, `SEO_PING_SECRET`, `INDEXNOW_KEY`, every `VITE_*`, and the `SEO_*` values.
5. Test on the temporary Hostinger domain, then point souqna.net and www.souqna.net at Hostinger.
6. Cron Jobs, daily (replaces the Vercel cron):

       curl -fsS -H "Authorization: Bearer YOUR_CRON_SECRET" "https://www.souqna.net/api/ops?op=cron"

Notes:

- Vercel's CDN cached pages; here every page request reaches the Node app and the backend API. If you enable a CDN, check it keys on `Accept`, or it may serve Markdown to browsers.
- Vercel Analytics does not collect data outside Vercel.
