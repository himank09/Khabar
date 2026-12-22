<div align="center">

# Kha · aa · bar

### ख़बर, *news*: one story per event, checked, in your language.

**Live:** [khabar-coral.vercel.app](https://khabar-coral.vercel.app) · **Download:** [latest release](https://github.com/himank09/Khabar/releases/latest) · **No sign-in, no ads, ₹0 to run**

<img src="docs/screenshots/home-today.png" alt="Khabar home page: today in one line and what's special today" width="900" />

</div>

---

## Contents
1. [What Khabar does](#1-what-khabar-does)
2. [A tour of the app](#2-a-tour-of-the-app)
3. [How it works](#3-how-it-works)
4. [Problems I hit and how I solved them](#4-problems-i-hit-and-how-i-solved-them)
5. [How the design evolved](#5-how-the-design-evolved)
6. [Run it on your own computer](#6-run-it-on-your-own-computer)
7. [Trade-offs and what's still rough](#7-trade-offs-and-whats-still-rough)

---

## 1. What Khabar does

| Feature | What it does |
|---|---|
| **Always fresh** | Pulls new reports **every 15 minutes**, and refreshes in the background whenever someone opens a page and the data is over 20 minutes old. Every page shows "Updated X min ago". |
| **X and 30+ other sources, free** | Newsroom and official X accounts without the paid API, plus newsroom RSS, Google News India, Hacker News and Bluesky. |
| **One card per event** | Gemini embeddings and headline matching merge every outlet and X post about the same event into one story, with a timeline of who reported what and when. |
| **Clear summaries** | *What we know / Still unclear / Why it matters*, an "Explain like I'm 12" version, and a catchy headline next to a neutral one. Every source is one tap away. |
| **Trust engine** | Each story is rated Verified, Likely true, Developing, Unverified, Disputed, Likely false or False. It gets a 0–100 score and a plain-words "Why this rating" panel. |
| **50 languages** | All 22 scheduled Indian languages plus 27 world languages. The news itself is translated, not just the buttons. |
| **Accessible to everyone** | WCAG 2.1 AA, a talkback-style **voice mode** that speaks and takes commands in your language, read-aloud, text size, contrast, an easy-read font and reduced motion. |
| **Today** | The day in one line, what's special today with pictures, weather for any city on earth, air quality, markets and live scores. |
| **Ask the news** | Questions answered from the stored stories, with citations. |
| **A picture for every story** | The article's photo; otherwise the Wikipedia picture of the person or place; otherwise a clearly labelled AI illustration. |
| **Your location** | Exact GPS location or any city you search, used for weather, Near you and local news. |
| **Operator dashboard** | Visitors, live users, sessions, clicks to sources, read time per story, scroll depth, searches and Ask questions, plus ingestion health for every run and source. |

## 2. A tour of the app

### One card per event, with a trust rating you can see
When ANI posts something on X, The Hindu writes it up and Reuters follows, you see **one card with three sources**, not three cards. Every card carries a ring gauge with its trust score and a thin edge line in its trust colour.

<p>
<img src="docs/screenshots/home-hero.png" alt="Top stories carousel" width="49%" />
<img src="docs/screenshots/home-sections.png" alt="Vertical section grids with the sticky sidebar" width="49%" />
</p>

### The trust engine: "Why this rating"

<img src="docs/screenshots/story-trust.png" alt="Why this rating panel with the trust score and every signal" width="820" />

Most "verified" badges just count sources, but five sister sites repeating one wire report are really one voice. I borrowed the core idea of X's **Community Notes**: trust comes from agreement between sources that are *independent and different*. The engine combines eight explainable signals:
1. corroboration, deduplicated by **ownership group**;
2. diversity across outlet types and countries;
3. primary evidence;
4. an LLM claim-by-claim contradiction check;
5. sensational language;
6. origin risk (for example, only on X);
7. **Google Fact Check** matches from IFCN fact-checkers;
8. a grace period for breaking news.

The full methodology, with weights and label rules, is in [docs/verification.md](docs/verification.md).

### Stories that are easy to read

<p>
<img src="docs/screenshots/story-top.png" alt="Story page header" width="49%" />
<img src="docs/screenshots/story-body.png" alt="Story summary with what we know, still unclear and why it matters" width="49%" />
</p>

- **Two headlines.** The feed shows a punchy headline with the key word in *italics*, written by the LLM under strict rules: still accurate, no questions, no exaggeration. The story page also shows the plain, neutral headline and the original outlet headline, so you can see exactly how the framing changed.
- **A structured summary.** *What we know* lists the facts the sources agree on. *Still unclear* is left empty rather than invented. *Why it matters* is one line on the impact for Indian readers, and **Explain like I'm 12** gives the simple version.
- **A coverage bar and a timeline** show whether a story broke on X first or in print.

### Today, at the top of the page
- **Today, in one line**: one sentence written from the day's top stories.
- **What's special today**: events, births and observances for this date from Wikipedia, as a picture grid with a detail sheet for each.
- **Weather for anywhere.** It starts on your exact location. You can search any city on earth, with suggestions as you type. It shows the next hours, 5 days, wind, UV, humidity, rain, sunrise and sunset, and **air quality**. Every value links to its source.
- **Markets** (Nifty 50, Sensex, USD/INR, gold, Brent, Bitcoin) and **live scores**.

<p>
<img src="docs/screenshots/home-weather-world.png" alt="Weather card for a searched city" width="49%" />
<img src="docs/screenshots/home-today-detail.png" alt="What's special today detail sheet" width="49%" />
</p>

### 50 languages, including the news itself
English, **all 22 scheduled languages of India** and 27 world languages, each shown in its own script, with a searchable picker. Headlines and summaries are translated in batches of 20 stories per Gemini call and cached per story and language, so a story is re-translated only when its summary changes. Right-to-left scripts work, and Noto fonts load only for scripts that are actually on the page.

<p>
<img src="docs/screenshots/language-picker.png" alt="Searchable language picker" width="32%" />
<img src="docs/screenshots/hindi-home.png" alt="Khabar home page in Hindi" width="32%" />
<img src="docs/screenshots/hindi-story.png" alt="A story translated into Hindi" width="32%" />
</p>

### Built for blind, deaf, low-vision and dyslexic readers
- **Voice mode** (Alt+V) is built-in talkback. It speaks whatever gets focus, for example "Story 3 of 40. Verified, trust 87. Headline…". J and K move between stories, Enter opens one and R reads the whole story. You can also **speak commands**: "next", "sports", "weather in Paris", "change language to Hindi", or "ask" followed by a question. A caption box shows what it heard and what it's saying.
- **Listen** on every story, and **Listen to the top stories** as a briefing.
- An **accessibility panel** on every page offers text size up to 160%, high contrast, an easy-read font (Atkinson Hyperlegible), wider spacing, reduced motion and simple language. Settings apply before the first paint.
- Real landmarks, a skip link, labelled controls, alt text, `aria-live` updates and a consistent focus ring. Everything is text-first, so nothing depends on audio. Checked with axe-core against WCAG 2.1 AA.

<p>
<img src="docs/screenshots/voice-mode.png" alt="Voice mode with its caption box" width="49%" />
<img src="docs/screenshots/a11y-panel.png" alt="Accessibility panel" width="49%" />
</p>

### Ask the news
`/ask` is a small RAG over the last 72 hours of stories. Retrieval is hybrid: embedding similarity, keyword overlap and an importance and recency prior. Every factual sentence is cited as `[n]`, and only the stories it actually cites are shown. If the news doesn't cover the question, it says so.

<img src="docs/screenshots/ask-answer.png" alt="Ask the news with cited answers" width="820" />

### Personal without a login, and Near you
**For you** learns from how long you actually read each topic. Dwell time only counts while the tab is visible. You can also mute a source or say "show less of this". The profile lives only in your browser. **Near you** uses your exact or searched location for local stories and a local Google News panel.

### Light, dark and system themes, and phones

<p>
<img src="docs/screenshots/home-dark.png" alt="Home page in dark mode" width="49%" />
<img src="docs/screenshots/story-dark.png" alt="Story page in dark mode" width="49%" />
</p>
<p>
<img src="docs/screenshots/mobile-home.png" alt="Khabar on a phone" width="24%" />
<img src="docs/screenshots/mobile-hero.png" alt="Top stories on a phone" width="24%" />
<img src="docs/screenshots/mobile-story.png" alt="A story on a phone" width="24%" />
<img src="docs/screenshots/mobile-weather.png" alt="Weather on a phone" width="24%" />
</p>

### The operator dashboard (`/admin`)
The analytics are first-party, with no third-party trackers. The browser keeps an anonymous ID and sends batched events with `sendBeacon`, and bots are filtered out. The dashboard shows:
- unique visitors (new and returning), **live users right now**, sessions and page views;
- average session time, **time on each story**, scroll depth and bounce rate;
- feed click-through rate and **clicks out to sources** by outlet, plus the top stories with readers and read time;
- categories, tabs, searches, Ask questions and reader feedback;
- countries, cities, devices and referrers;
- **ingestion health**: every run with items fetched, new items, stories created, duration and warnings, items per source, the X strategy used, and LLM calls in the last 24 hours.

---

## 3. How it works

```mermaid
flowchart LR
  subgraph Sources
    RSS[Newsroom RSS feeds]
    GN[Google News India]
    X[X: 14 newsroom and official accounts]
    COM[Hacker News · Bluesky]
  end
  LOOP[GitHub Actions loop<br/>every 15 min] --> ING
  VISIT[Page visit, data older<br/>than 10 min] -. after() .-> ING
  Sources --> ING[/api/cron/ingest/]
  ING --> EMB[Gemini embeddings]
  EMB --> CL[Clustering]
  CL --> SUM[Batched summaries, headlines, claims]
  CL --> TR[Trust engine + fact-checks]
  CL --> IMG[Pictures: og:image, Wikipedia, AI]
  SUM & TR & IMG --> DB[(Aiven Free Postgres)]
  DB --> WEB[Next.js 16 on Vercel]
  WEB --> ASK[/api/ask/]
  WEB --> TRK[/api/track/] --> DB
  DB --> ADM[/admin/]
```

**The ingestion pipeline** (`src/lib/ingest.ts`):
1. **Fetch** every source in parallel with per-source timeouts. One failing feed never sinks a run, and every failure is logged.
2. **Filter and dedupe.** Drop items older than 48 hours, repeated URLs, and the same headline from the same outlet appearing in two of its feeds.
3. **Embed** new items with `gemini-embedding-001` (256 dimensions), batched 100 per call.
4. **Cluster** each item against every active story. An exact normalised-headline match catches syndicated PTI/ANI copy. Otherwise an item joins a story when its cosine similarity to the story's centroid is **≥ 0.86**, or **≥ 0.80** if the headlines also share words. A lexical fallback takes over when no LLM key is set.
5. **Summarise** only the stories that changed, 6 per LLM call, with Gemini model fallback and Groq as a backup.
6. **Score trust** for every active story, and look up fact-checks for important ones.
7. **Fill pictures** and pre-translate the top stories into Hindi.

**Ranking** decays like Hacker News, but it rewards stories that keep getting new coverage:
```
score = (importance + 1.6·ln(1+outlets) + 0.5·ln(1+X+community) + 0.4·min(credibility, 4))
        / (0.6·hours_since_update + 0.4·hours_since_first_seen + 2) ^ 1.3
```

**Stack (all free tiers):**
- **App:** Next.js 16 App Router on Vercel Hobby.
- **Database:** Aiven Free PostgreSQL (1 GB disk, no monthly egress cap; drop-in compatible with any Postgres), with embeddings stored as `real[]` (no pgvector needed).
- **LLM:** Gemini free tier, with Groq as a fallback.
- **Scheduler:** GitHub Actions.
- **Free public APIs:** Open-Meteo, BigDataCloud, Wikimedia, Yahoo Finance and ESPN.
- **In the browser:** the Web Speech API for voice, plus `motion` and Lenis for animation.

---

## 4. Problems I hit and how I solved them

| Problem | What I did |
|---|---|
| **X's API is paid** | Three free strategies tried in order per account, with dead mirrors backed off for 30 minutes. The strategy that worked is recorded per run and shown in the admin dashboard. |
| **GitHub cron stalled for hours** (I measured gaps of up to 7 hours overnight) | One long-running Actions job ingests on a fixed beat and re-dispatches itself before it times out, with a `*/15` cron as a safety net. Measured gaps since then: exactly on schedule. |
| **Free database transfer ran low** (Neon's free tier hard-stops compute at 5 GB/month egress) | Switched to Aiven Free PostgreSQL (no monthly egress cap, 1 GB disk, tight pool `max: 1` per serverless instance for its 20-connection cap, read-only schema probe to avoid cold-start DDL locks), added shared Next.js + LRU L1 memory caching across feed, translations, and `kv_cache` reads, trimmed heavy JSONB fields from feed cards, switched browser polling and translation warming to IDs-only queries, narrowed hourly trust sweeps, stopped storing unread `items.embedding`, and pruned `translations`, `events`, `ingest_runs`, and `kv_cache` by prefix TTL. |
| **Gemini free-tier rate limits** | Batched calls (6 summaries or 20 translations per call), summarising only when a story gains reports, runtime model discovery with fallback on 429 and 5xx errors, Groq as a backup, and extractive text when both are busy. |
| **"Verified" badges that just count copies** | Corroboration is counted per *ownership group*, so sister outlets count once, with diversity, claim consistency and fact-checks on top. |
| **Many stories had no picture** (Google News links carry none) | The article's own photo first, then the Wikipedia image of the story's main person or place, then a labelled AI illustration. Illustrations are never passed off as photos. |
| **Faces cut off in photos** | Fixed frames (16:9, 3:2, square) cropped from the top, where faces are. A photo whose shape is too different is shown whole over a blurred copy of itself. |
| **Wrong default location** (the IP pointed to the ISP's city) | Exact GPS or a searched city is saved in a cookie and used by the server everywhere. When location fails, the site explains why: the browser blocked it, Windows Location is off, or it timed out. |
| **Translating the news, not just the UI, on a free tier** | Batched translation, cached per story, language and summary version, and rendered straight into the page with no flash of English. |
| **Reddit returns 403 to Vercel's IPs** | Community signal comes from Hacker News and Bluesky instead. |
| **Choppy scrolling** | Removed animated blurs and grain, animate only `transform` and `opacity`, and use Lenis for inertial scroll. All motion turns off with reduce motion. |

---

## 5. How the design evolved

I treated the visual design like a product decision and changed it each time it didn't feel right:
- **Colour.** My first version gave every section its own colour, and it looked busy, almost childish. I moved to one palette, *Newsprint*: warm paper, ink-black text and one deep red. Green, amber and red appear only where they carry meaning (trust, markets, air quality). Light, Dark and System themes are applied before the first paint.
- **Layout.** Horizontal carousels looked cut off at the screen edge, so everything is now vertical. There's a sticky section sidebar on desktop, a dropdown on phones, and 2–3 column grids.
- **Masthead.** The name is written the way the word breaks down, *Kha · aa · bar*, like a sandhi-viched, with ख़बर beside it.
- **Weather.** It started too empty, then got too big. It ended up compact, with every value tappable through to its source and a search that works for any city.
- **Polish.** One focus ring that follows each control's shape, a hand cursor on everything clickable, and no clipped content at any width.

---

## 6. Run it on your own computer

### Option A: Docker (one command, everything included)
You need [Docker Desktop](https://www.docker.com/products/docker-desktop/).
```bash
git clone https://github.com/himank09/Khabar.git && cd Khabar
cp .env.example .env          # optional: add GEMINI_API_KEY for summaries, clustering and translation
docker compose up --build
```
This starts Postgres, the site at **http://localhost:3000**, and a small scheduler that pulls fresh news every 5 minutes. The first ingest starts about 20 seconds after the site is up. The admin dashboard is at `/admin`, with the password `khabar-admin` unless you set `ADMIN_PASSWORD` in `.env`.

### Option B: Node.js
You need Node.js 20+ and a Postgres database (a free [Aiven](https://aiven.io) PostgreSQL instance works with no credit card and no monthly egress cap).
```bash
git clone https://github.com/himank09/Khabar.git && cd Khabar
cp .env.example .env.local    # fill in DATABASE_URL, ADMIN_PASSWORD, CRON_SECRET, and ideally GEMINI_API_KEY
npm install
npm run build && npm start    # or: npm run dev
# first ingest (the tables create themselves):
curl -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:3000/api/cron/ingest
```

### Deploy your own copy for free
1. Import the repo into Vercel.
2. Create a free PostgreSQL service on [Aiven](https://aiven.io) (no credit card, no egress cap) and set the variables from `.env.example` (`DATABASE_URL`, and optionally `DATABASE_CA_CERT` from Aiven's CA certificate).
3. Add `CRON_SECRET` and `KHABAR_URL` as GitHub Actions secrets so the 15-minute loop can run.

Every key is free: Gemini from [AI Studio](https://aistudio.google.com), and optionally Groq and a Google Cloud key for Fact Check Tools.

---

## 7. Trade-offs and what's still rough

**Trade-offs I made on purpose**
- **Cosine similarity in JavaScript instead of pgvector.** It's portable to any Postgres, and fast enough for 1–2k active stories.
- **LLM work is batched and change-driven**, so the free quotas hold.
- **Everything degrades gracefully.** With no LLM key, the site still clusters lexically and shows extractive text. If a widget's API is down, the widget hides.

**What's still rough**
- **X coverage varies from run to run**, because the free embed timeline gets rate-limited. A throwaway account's cookies make it much steadier.
- **Clustering thresholds were tuned on a small sample.** Sometimes one event splits into two stories, or two related events merge.
- **When Gemini is overloaded**, a few new summaries or translations stay in English until the next run.
- **The free AI image service is slow** (about one picture every 45 seconds), so a fresh story can show its designed cover for a few minutes.
- **Translations are machine-made.** They're labelled "Translated by AI", with the original one tap away. Read-aloud voices depend on the device.

**Roadmap**
- Alerts when a story you follow becomes Verified.
- A side-by-side comparison of how different outlets frame the same story.
- Offline reading and an installable app.
- More regional sources in every Indian language.

Issues and ideas are welcome.

---

<sub>Khabar began as a 24-hour build challenge (a live news site with X ingestion, deduplication and an analytics dashboard), and I'm continuing to grow it from there. MIT licensed · Built by Himank</sub>
