# Khabar

**News, deduplicated. Every claim linked.** An India-first, trust-first news site that pulls from newsrooms, X, Google News, Reddit, Hacker News and Bluesky every 10 minutes, merges overlapping coverage into one story, and summarises it with AI. Every summary links back to the original reports.

## Features
- **One card per event.** Reports from different outlets and X posts about the same event are clustered using Gemini embeddings, with a lexical fallback when no key is set.
- **Structured AI summaries.** Each story has *What we know*, *Still unclear*, *Why it matters*, an "Explain like I'm 12" toggle, and a neutral headline rewrite with the original headline shown below it.
- **Verification meter.** Unverified, Developing or Confirmed, based on how many independent outlets reported the story and how credible they are. Stories seen only on X are marked "Only on X".
- **Coverage bar and timeline.** Shows the mix of newsrooms, X and community coverage, plus every source in time order.
- **Ranking.** Combines an AI importance score (0–10), the number of sources and credibility, with time decay.
- **Ask the news.** Hybrid retrieval over the last 72 hours of stories, with numbered citations that link to each story.
- **For you without a login.** Learns from how long you read each topic. The profile stays in the browser. Use "show less", "mute source" or "hide" to tune it.
- **Near you.** Uses Vercel IP geolocation to show stories about your city or state, plus a live local Google News panel.
- **Operator dashboard** at `/admin`: visitors (new and returning), sessions, session time and time per story, scroll depth, click-through rate, outbound clicks by source, bounce rate, top stories, tabs, searches, Ask questions, reader feedback, geography, devices, referrers, live users, and ingestion health per run and per source.

## Stack (everything free tier)
Next.js 16 (App Router) on Vercel · Postgres (Neon) · Gemini API free tier (with Groq as a fallback) · GitHub Actions cron every 10 minutes, plus a lazy refresh when a visitor arrives and the data is stale.

### X without the paid API
`src/lib/fetchers/x.ts` tries three free strategies for each account, in this order:
1. Web GraphQL using the cookies of a throwaway account (`X_AUTH_TOKEN`, `X_CT0`).
2. Nitter-compatible RSS mirrors.
3. X's public embed (syndication) timeline.

Whichever strategy works is recorded in the admin dashboard for each run.

## Run locally
```bash
cp .env.example .env.local   # set DATABASE_URL, GEMINI_API_KEY, ADMIN_PASSWORD, CRON_SECRET
npm install && npm run dev
curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/ingest
```
The schema is created automatically on first use.

## Deploy
1. Import the repo into Vercel and add the environment variables from `.env.example`.
2. In the GitHub repo, add the Actions secrets `KHABAR_URL` (your deployment URL) and `CRON_SECRET`.
