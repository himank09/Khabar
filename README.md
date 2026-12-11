<div align="center">

# Kha · aa · bar

### ख़बर, *news*: deduplicated, verified, in your language.

**Live:** [khabar-coral.vercel.app](https://khabar-coral.vercel.app)

<img src="docs/screenshots/home-today.png" alt="Khabar home page: today in one line and what's special today" width="900" />

</div>

---

## The brief, and what I built

**What was asked:** a live news site that pulls X and other sources at least every 15 minutes, removes duplicates, clusters reports of the same event, summarises each story with links to every source, and has an analytics dashboard for the operator.

**What I built on top of that:**

| Area | What it does |
|---|---|
| Freshness | Ingestion every **5 minutes** (a self-restarting GitHub Actions loop, plus a refresh whenever a page opens and the data is over 10 minutes old). "Updated X min ago" on every page. |
| Clustering | Embeddings + lexical matching merge every outlet and X post about one event into one card. |
| Trust engine | A score and label (Verified, Developing, Unverified, False) from independent outlet groups, track records, X and community signal and fact-check matches, with "Why this rating" in plain words. |
| Pictures | Missing photos are filled with the Wikipedia image of the story's main person or place, otherwise a clearly labelled **AI illustration**. Fixed frames that keep faces in. |
| Languages | 50 languages (all 22 scheduled Indian languages), translating the news itself, with a searchable picker and right-to-left support. |
| Accessibility | WCAG 2.1 AA (axe: 0 violations, light and dark), voice mode, read-aloud, text size, contrast, easy-read font, reduced motion. |
| Location | Exact location (GPS, with a clear message if it's blocked) or any city by search, saved for weather, Near you and local news. |
| Today | One-line summary of the day, What's special today, weather with clickable sources, markets, live scores. |
| Themes | Newsprint light and dark, plus a Light / Dark / System switch. |
| Ask | Questions answered from the stored stories, with citations. |
| Admin | Readers, clicks, read time, searches, ingestion health per run and source, LLM usage. |

```mermaid
flowchart LR
  A[GitHub Actions loop, every 5 min] --> B[/api/cron/ingest/]
  V[Page visit, data > 10 min old] --> B
  B --> C[Fetch 40+ RSS feeds, Google News, X, HN, Bluesky]
  C --> D[Embed + cluster]
  D --> E[Gemini: summaries, headlines, translations]
  D --> F[Trust engine + fact-checks]
  D --> G[Pictures: og:image, Wikipedia, AI]
  E & F & G --> H[(Neon Postgres)]
  H --> I[Next.js on Vercel: home, story, Ask, admin]
```

### Problems I hit and how I solved them
- **X without the paid API:** public embed timelines and Nitter mirrors, with optional throwaway-account cookies for steadier coverage.
- **Cron stalls:** GitHub's scheduler went quiet for hours (I measured gaps of up to 7 hours). One long-running Actions job now ingests every 5 minutes and starts the next run of itself; measured gaps since: exactly 5 minutes.
- **Gemini free-tier limits:** batched calls (20 stories per translation call), summaries only when a story changes, Groq as a fallback, and graceful extractive text when both are busy.
- **Faces cut off in photos:** fixed aspect frames cropped from the top, and pictures with a very different shape shown whole over a blurred copy.
- **Wrong location:** the network guess is the ISP's city, so the reader's GPS or searched city is saved in a cookie and used by the server everywhere.
- **Reddit 403 from Vercel:** community signal comes from Hacker News and Bluesky instead.
- **Pictures missing for Google News items:** their links carry no image, so I fill them from Wikipedia or a labelled AI illustration, never passing an illustration off as a photo.

## Install and run it on your own computer

You need Node.js 20+, a free Neon Postgres database and a free Gemini API key.

```bash
git clone https://github.com/himank09/Khabar.git && cd Khabar
cp .env.example .env.local      # fill in DATABASE_URL, GEMINI_API_KEY, ADMIN_PASSWORD, CRON_SECRET
npm install
npm run build && npm start      # or: npm run dev
# first ingest (the database tables create themselves):
curl -H "Authorization: Bearer YOUR_CRON_SECRET" http://localhost:3000/api/cron/ingest
```
Open http://localhost:3000. The admin dashboard is at /admin.

---

## Why I built this

Most news apps hand you an endless stream of links. The same story shows up from ten outlets, wrapped in ten clickbait headlines, and nothing tells you which parts are actually confirmed. In India this gets worse, because a lot of news breaks first on X as a one-line post from ANI or PTI, and it can be hours before a newsroom writes it up properly.

I wanted Khabar to answer three questions for every story, at a glance:

1. **What actually happened?** One card per event, with one clear summary.
2. **How sure can I be?** A verification meter that counts independent outlets.
3. **Where did this come from?** Every outlet and X post, in order, one tap away.

The site is India-first and trust-first, it needs no sign-in, it works in 50 languages, it is built to be usable by blind, deaf, low-vision and dyslexic readers, and it runs entirely on free tiers.

---

## What Khabar does differently

### 1. One card per event, not one card per link
Every 10 minutes I pull from Indian and global newsroom RSS feeds, Google News (India edition, every topic section), 14 newsroom and official X accounts, Hacker News, Reddit and Bluesky. Reports about the same event are **clustered into a single story**. So when ANI tweets something, The Hindu writes it up and Reuters follows, you see one card with three sources, not three cards.

### 2. A trust engine, not a source counter

<img src="docs/screenshots/story-trust.png" alt="Why this rating panel with the trust score and every signal" width="820" />

Every story gets a label: **Verified**, **Likely true**, **Developing**, **Unverified**, **Disputed**, **Likely false** or **False**. Each label comes with a 0–100 trust score and a **"Why this rating"** panel. The model borrows the core idea of X's Community Notes: trust comes from agreement between sources that are *independent and different*, not from how many sites repeat a story. It combines eight explainable signals: ownership-deduplicated corroboration, bridging diversity across outlet types and geographies, primary evidence, an LLM claim-by-claim contradiction check, sensational language, origin risk (for example, only on X), Google Fact Check Tools matches from IFCN fact-checkers, and a recency allowance for breaking news. The full methodology is in [docs/verification.md](docs/verification.md).

### 3. Two headlines: one to catch you, one to keep me honest
The feed shows a **punchy, magazine-style headline** with the key word set in *italics*, generated by the LLM under strict rules: still 100% accurate, no questions, no exaggeration. The story page also shows the **plain, neutral headline**, plus the original outlet headline, so you can see exactly how the framing was changed.

### 4. Summaries with a structure
Every story gets:
- **What we know**: facts the sources agree on
- **Still unclear**: where reports conflict or haven't been confirmed (left empty rather than invented)
- **Why it matters**: one line on the impact for Indian readers
- **Explain like I'm 12**: a toggle for the simple version

### 5. A coverage bar and a timeline
A thin bar on every card shows the mix of **newsrooms, X and community** coverage. On the story page, a timeline lists every report in IST, in the order it appeared. You can see whether something broke on X first or in print.

### 6. A "Today" section that is actually about today
The top of the home page tells you what today is like:
- **Today, in one line**: a single sentence the LLM writes from the day's top stories, refreshed hourly.
- **What's special today**: events, births and observances for this date from Wikipedia, as a picture grid with year badges. Tabs switch between them, **Surprise me** shuffles, and any card opens a detail sheet with the image, the backstory and a link to Wikipedia.
- **Weather for anywhere**: it starts on your city (from your IP), and you can search any place on earth, tap **Use my location**, or jump between recent places. It shows the next 12 hours, the next 5 days, sunrise and sunset, wind, UV, humidity and rain chance, and **air quality with PM2.5 and PM10** on a colour scale. A one-line tip turns that into advice ("carry an umbrella", "mask up outside").
- **A live markets ticker**: Nifty 50, Sensex, USD/INR, gold, Brent and Bitcoin, with sparklines.
- **Live scores** from cricket, football and basketball.

<p>
<img src="docs/screenshots/home-weather-world.png" alt="Weather card showing a searched city with hourly, 5-day and air quality" width="49%" />
<img src="docs/screenshots/home-today-detail.png" alt="On this day detail sheet with picture and Wikipedia link" width="49%" />
</p>

### 7. Ask the news, with citations
`/ask` is a small RAG system over the last 72 hours of stories. Retrieval is hybrid: embedding similarity against story centroids, plus keyword overlap, plus a prior for importance and recency. The answer must cite every factual sentence as `[n]`, and only the stories it actually cites are shown under it. If the news doesn't cover your question, it says so instead of guessing.

### 8. Personalised without a login
**For you** learns from how long you actually read each topic (dwell time, counted only while the tab is visible), not from clicks. You can also say "show less of this", mute a source or hide a story. The profile lives in your browser's localStorage, and nothing about you leaves the device except anonymous analytics events.

### 9. Near you
Uses Vercel's IP geolocation (city and state) to show stories about your area, plus a live local Google News panel.

---

## Design

My first version used a different colour for every section. It looked busy, almost childish, so I threw that out. The current design follows Google's Material 3 "expressive" ideas, seeded from one palette:
- **Newsprint, light or dark**: warm paper, ink-black text and one deep red, with a warm-charcoal dark version. A Light / Dark / System switch sits in the top bar (and in the accessibility panel). System follows your device live, the choice is remembered, and it is applied before the first paint, so there is no flash. Green, amber, grey and red appear only where they carry meaning (trust levels, markets, air quality), in a darker shade on paper and a lighter one in the dark, so both pass WCAG AA.
- **The masthead is written the way the word breaks down**: *Kha · aa · bar*, like a sandhi-viched, with a small ख़बर gloss next to it.
- **Everything is vertical.** Sections are listed in a sticky sidebar on desktop and a dropdown on phones. Stories sit in 2–3 column grids, so nothing is cut off at the edge of the screen.
- **Trust you can see from across the room.** Every story picture carries a ring gauge with the trust score and an icon (✓ verified, clock for developing, ? unverified, warning for false), and every card has a thin edge line in its trust colour.
- **Photos keep their faces.** Every picture sits in a fixed frame (16:9 hero, 3:2 cards, square thumbnails). Cropping is biased towards the top, where faces are. If a photo's shape is too different from its frame (a tall portrait, say), it is shown whole over a blurred copy of itself instead of being cut. There is no zooming on the hero.
- **Fluid motion.** Inertial smooth scrolling (Lenis), a card's picture and headline morph into the story page (View Transitions), tabs and pages crossfade, buttons change shape a little when pressed, and the hero slides on springs. Only `transform` and `opacity` are animated, and there are no animated blurs, so scrolling stays at 60 fps. All of it switches off with reduce motion.

<p>
<img src="docs/screenshots/home-hero.png" alt="Top stories carousel" width="49%" />
<img src="docs/screenshots/home-sections.png" alt="Vertical section grids with the sticky sidebar" width="49%" />
</p>

---

## Languages

Khabar speaks **50 languages**, each shown in its own script: English, **all 22 scheduled languages of India** (Assamese, Bengali, Bodo, Dogri, Gujarati, Hindi, Kannada, Kashmiri, Konkani, Maithili, Malayalam, Manipuri, Marathi, Nepali, Odia, Punjabi, Sanskrit, Santali, Sindhi, Tamil, Telugu and Urdu) and 27 world languages, from Spanish, Arabic and Persian to Japanese, Korean, Swahili, Burmese and Khmer.

The language button opens a searchable list: type a name in English or in its own script, move with the arrow keys and press Enter. Recent languages come first, then Indian and world languages. Switching re-renders the page in place, with no full reload.

- **The interface**: I wrote the Hindi strings by hand. Every other language is translated once by Gemini from the English dictionary and cached in Postgres for a month, so nobody waits for it twice.
- **The news itself**: every headline and one-line summary on the page is translated **at once**, in batches of 20 stories per Gemini call, not story by story. Translations are cached in a `translations` table keyed by story, language and summary version, so a story is re-translated only when its summary changes, and cached ones are rendered straight into the page with no flash of English. Hindi is translated ahead of time for the top 60 stories after every ingest. On a story page, the full summary, the ELI5 version and "why it matters" are translated, each report's title gets a translated line under it, and the trust explanation is translated too. The original English is one tap away.
- **Today**: the one-line summary of the day and the Wikipedia entries are translated once per day per language. **Ask** answers in your language.
- **Script and direction**: the page sets `lang` and `dir` (Urdu, Kashmiri, Sindhi, Arabic, Persian and Hebrew read right to left). Noto fonts for 20 scripts, from Devanagari, Ol Chiki and Meetei Mayek to Sinhala, Myanmar and Khmer, load only when that script is actually on the page.
- Your choice is saved in a cookie (for server rendering) and in localStorage.

<p>
<img src="docs/screenshots/language-picker.png" alt="Searchable language picker" width="49%" />
<img src="docs/screenshots/hindi-home.png" alt="Khabar home page in Hindi" width="49%" />
<img src="docs/screenshots/hindi-story.png" alt="A story translated into Hindi" width="49%" />
</p>

---

## Accessibility

News should work for everyone, so accessibility is built in from the start, not added as a filter on top.

**For blind and low-vision readers**
- A **Listen** button on every story reads the headline and summary aloud in your chosen language, using the browser's own speech engine (free, no server). It has pause, stop and speed controls.
- **Listen to the top stories** reads a briefing of the day's eight biggest stories, one after another.
- **Voice mode** (Alt+V, or the switch in the accessibility panel) is a built-in talkback for people who don't use a screen reader:
  - It speaks whatever gets focus. A card reads as "Story 3 of 40. Verified, trust 87. Headline. First sentence. Press Enter to open."
  - J and K (or the arrow keys) move between stories, Enter opens, R reads the whole story, S stops and B goes back.
  - Press M or the microphone button to speak a command: "next", "open", "read this", "go back", "sports", "weather", "weather in Paris", "change language to Hindi", "stop", or "ask" followed by a question. The answer is read out with its sources.
  - A small caption box shows what it heard and what it is saying, so deaf-blind and low-vision readers get the same thing as text.
  - It speaks in your chosen language where the browser has that voice. When it is off it does nothing at all, so screen readers like TalkBack, VoiceOver and NVDA work on the page's own semantics.
- Real landmarks and headings, a skip-to-content link, labelled controls, alt text on every image (the headline for cover art), visible focus rings, and a carousel that only reacts to arrow keys when it has focus.
- `aria-live` announcements when new stories arrive, when the weather changes place, and when Ask answers.

**For deaf and hard-of-hearing readers**
- Everything is text-first. Nothing on Khabar depends on audio, and the read-aloud feature is an extra, never the only way in.

**For everyone else who needs it**, a floating accessibility panel (bottom corner, every page) offers:
- **Text size** from 90% to 160%
- **High contrast**
- **Easy-read font** (Atkinson Hyperlegible, designed for low-vision readers and also helpful with dyslexia)
- **Wider line spacing**
- **Reduce motion**
- **Simple language**: every story opens in its "Explain like I'm 12" version

The settings are saved in your browser and applied before the first paint, so the page never flashes back to the defaults. I check the live home, story and Ask pages with axe-core against WCAG 2.1 AA, and colour contrast passes on all three.

<p>
<img src="docs/screenshots/voice-mode.png" alt="Voice mode speaking the focused story, with its caption box" width="49%" />
<img src="docs/screenshots/a11y-panel.png" alt="The accessibility panel with language, text size and reading options" width="49%" />
<img src="docs/screenshots/mobile-a11y.png" alt="Accessibility panel on a phone" width="24%" />
<img src="docs/screenshots/mobile-home.png" alt="Khabar on a phone" width="24%" />
</p>

---

## More screenshots

<p>
<img src="docs/screenshots/story-top.png" alt="Story page header, light" width="49%" />
<img src="docs/screenshots/story-dark.png" alt="Story page header, dark" width="49%" />
<img src="docs/screenshots/home-dark.png" alt="Home page in dark mode" width="49%" />
<img src="docs/screenshots/story-body.png" alt="Story summary with what we know, still unclear and why it matters" width="49%" />
<img src="docs/screenshots/ask-answer.png" alt="Ask the news with cited answers" width="49%" />
<img src="docs/screenshots/home-weather.png" alt="Weather card for your city" width="49%" />
</p>
<p>
<img src="docs/screenshots/mobile-weather.png" alt="Weather on a phone" width="24%" />
<img src="docs/screenshots/mobile-hero.png" alt="Top stories on a phone" width="24%" />
<img src="docs/screenshots/mobile-story.png" alt="A story on a phone" width="24%" />
</p>

---

## Architecture

```mermaid
flowchart LR
  subgraph Sources
    RSS[Newsroom RSS]:::s
    GN[Google News]:::s
    X[X accounts]:::s
    COM[HN · Reddit · Bluesky]:::s
  end
  CRON[GitHub Actions<br/>every 10 min] --> ING
  VISIT[Page visit when data<br/>is older than 14 min] -. after() .-> ING
  Sources --> ING[/api/cron/ingest/]
  ING --> EMB[Gemini embeddings]
  EMB --> CL[Clustering]
  CL --> SUM[Batched Gemini summaries]
  SUM --> DB[(Neon Postgres)]
  DB --> WEB[Next.js 16 site]
  WEB --> ASK[/api/ask RAG/]
  WEB --> TRK[/api/track/] --> DB
  DB --> ADM[/admin dashboard/]
  classDef s fill:#222,stroke:#555,color:#fff
```

### Ingestion pipeline (`src/lib/ingest.ts`)
1. **Fetch** every source in parallel with per-source timeouts. One feed failing never sinks the run, and every failure is logged in the run record.
2. **Filter and dedupe the batch.** Drop items older than 48 hours, drop repeated URLs, and drop the same headline from the same outlet appearing in two of its feeds.
3. **Embed** new items with `gemini-embedding-001` (256 dimensions, `CLUSTERING` task), batched 100 per call.
4. **Cluster** each item against every story active in the last 48 hours:
   - Exact match on a normalised headline key catches syndicated PTI/ANI copy.
   - Otherwise cosine similarity to the story's running centroid: **≥ 0.86** joins the story, and **0.80 to 0.86** joins only if the headlines also share at least 2 content words.
   - Without an embedding key it falls back to lexical overlap: at least 3 shared content words and a high enough Jaccard or overlap score.
5. **Summarise** only the stories that changed, **6 stories per LLM call**. Multi-source stories go first, within a time budget, and Gemini models fall back on 429 or 5xx errors. Each story is re-summarised only when it gains new reports, which keeps me well inside the free tier.
6. **Housekeeping**: anything older than 7 days is dropped.

A simple DB lock stops two runs from overlapping. If GitHub delays the cron, the first visitor to find data older than 14 minutes triggers a background ingest with Next's `after()`.

### Getting X for free (`src/lib/fetchers/x.ts`)
The official API is paid, so each account tries three free strategies in order and stops at the first that returns posts:
1. **Web GraphQL** with cookies from a throwaway account (`X_AUTH_TOKEN`, `X_CT0`)
2. **Nitter-compatible RSS mirrors**, with a 30-minute back-off for dead instances
3. **X's public embed (syndication) timeline**, which is what currently runs in production

The strategy that worked is recorded for every run and shown in the admin dashboard.

### Ranking
```
score = (importance + 1.6·ln(1+outlets) + 0.5·ln(1+X+community) + 0.4·min(credibility, 4))
        / (0.6·hours_since_update + 0.4·hours_since_first_seen + 2) ^ 1.3
```
`importance` (0–10) comes from the LLM, with explicit guidance for what counts as major and what counts as trivia. The decay is Hacker News style, but it rewards stories that keep getting new coverage.

---

## Analytics and the operator dashboard

The analytics are first-party, with no third-party trackers. The browser keeps an anonymous visitor ID in localStorage and a session ID in sessionStorage, batches events, and sends them with `sendBeacon`. Dwell time only counts while the tab is visible, with a 30-second heartbeat. Bots are filtered by user agent, and country, city and device come from Vercel's edge headers.

`/admin` (password protected) shows:
- Unique visitors (new and returning), sessions, page views, **live users right now**
- Average session time, **average time on a story**, scroll depth, bounce rate
- Feed click-through rate and **clicks out to sources**, by outlet
- **What readers clicked**: top stories with readers, views, average read time and source clicks
- Views by category, tabs opened, searches, **Ask questions**, and reader feedback (show less, mute, hide)
- Countries, cities, devices and referrers
- **Ingestion health**: every run with fetched, new, stories created, summarised, duration and warnings; items per source; X strategy; LLM calls in the last 24 hours

---

## Stack (all free)

| Layer | Choice | Why |
|---|---|---|
| App | Next.js 16 App Router on Vercel Hobby | Server components, `after()` for background work, edge geo headers |
| DB | Neon Postgres (Free, Singapore) | Close to Indian readers. Embeddings stored as `real[]`, so no pgvector dependency |
| LLM | Gemini free tier, with Groq as a fallback | Embeddings, summaries, headlines, importance, Ask |
| Scheduler | GitHub Actions cron, every 10 min | Vercel Hobby cron only runs daily |
| Today section | Open-Meteo (forecast, air quality, geocoding), BigDataCloud reverse geocoding, Wikimedia On This Day, Yahoo Finance, ESPN | No keys needed. Cached in Postgres for 10–15 min |
| Read-aloud | Web Speech API | Runs in the browser, in the reader's language |
| Motion | `motion` | Layout and shared-element animation |

### Trade-offs I made on purpose
- **Cosine similarity in JS instead of pgvector.** It's portable to any Postgres, and fast enough for about 1–2k active stories.
- **The LLM is batched and change-driven.** I re-summarise only when a story gains reports, so free-tier quotas hold up.
- **Everything degrades gracefully.** With no LLM key the site still clusters lexically and shows extractive text. With a widget's API down, the widget just hides.

---

## Run it yourself

```bash
git clone https://github.com/himank09/khabar && cd khabar
cp .env.example .env.local   # DATABASE_URL, GEMINI_API_KEY, ADMIN_PASSWORD, CRON_SECRET
npm install && npm run dev
curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/ingest
```
The schema creates itself on first use. To deploy, import the repo into Vercel, add Neon from the Storage tab, set the env vars, and add `CRON_SECRET` and `KHABAR_URL` as GitHub Actions secrets.

---

## Known limitations and next steps
- **X is fragile by nature.** The embed timeline gets rate-limited, so X coverage varies by run. Turning on a throwaway account's cookies makes it much steadier.
- **Reddit blocks Vercel's IPs**, so community signal mostly comes from Hacker News and Bluesky.
- **Clustering thresholds** were tuned on a small sample. Occasionally one event is split into two stories, or two related events are merged.
- **Translations come from an LLM.** They are good, but I always show "Translated by AI" with the original one tap away. Speech voices depend on your device: some phones don't ship a Tamil or Punjabi voice, for example.
- **Next steps**: push alerts when a story moves to "Verified", a per-outlet framing comparison, and offline reading.
