# Deploy guide (GitHub + Vercel)

How to publish Solana Trenches Terminal under your own GitHub and Vercel accounts.

## 0. What this repository contains
- The full source. No API key is included: you need your own CoinGecko API key (Pro API, header `x-cg-pro-api-key`).
- `node_modules`, `.next` and other build output are not included; they are rebuilt by `npm install` / the build.

## 1. Copy the code into a new repository of your own
Do not use the Fork button (a fork keeps a "forked from" link). Instead:
1. Create an empty repository on your GitHub account (no README, no license).
2. Run:
```powershell
git clone <this-repository-url> solana-trenches-terminal
cd solana-trenches-terminal
git remote set-url origin https://github.com/<your-user>/<your-repo>.git
git push -u origin main
```

## 2. Run it locally (optional)
```powershell
copy .env.example .env.local
```
Put your key after `COINGECKO_API_KEY=` in `.env.local` (this file is git-ignored and never pushed), then:
```powershell
npm install
npm run dev
```
Open http://localhost:3000.

## 3. Deploy on Vercel
1. Go to https://vercel.com/new and import your repository.
2. Framework is detected as Next.js. Keep the defaults.
3. Before pressing Deploy, open Environment Variables and add `COINGECKO_API_KEY` with your CoinGecko key (Production).
4. Deploy. Open the production URL and check that the Narrative Radar shows data.

If the radar is empty, the key is missing or wrong: fix it in Project, Settings, Environment Variables, then Redeploy.

## 4. Add the live demo link to the README
Add this line near the top of `README.md`, right under the paragraph that starts with "Built for the CoinGecko":

```
**Live demo: https://<your-project>.vercel.app**
```

Use the short production URL. When the demo video is ready, add `**Demo video: <link>**` under it. Commit and push; Vercel redeploys automatically.

## 5. Submit
Submit on Superteam Earn before 15 Dec 2026, 23:59 UTC: repository link, live demo link, and a demo video under 3 minutes.
