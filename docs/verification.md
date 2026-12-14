# How Khabar verifies news

Most "verified" badges just count sources. Five sister sites repeating one wire report look like five confirmations, but they are really one voice. I built Khabar's trust engine around a different idea, borrowed from X's **Community Notes**. Community Notes only shows a note when people who *usually disagree* both rate it helpful. Khabar does the same with sources: a story earns trust when sources that are **independent and different from each other** agree on it.

The engine lives in `src/lib/trust/`. It is deterministic, cheap, and re-runs on every ingest (every 15 minutes) for the stories that changed, and for every active story once an hour. Every rating comes with a **"Why this rating"** breakdown on the story page.

## The labels

| Label | What it means |
|---|---|
| **Verified** | Score ≥ 78 and confirmed by ≥ 3 independent newsroom groups, or 2 groups including a top-tier wire or an official source |
| **Likely true** | Score ≥ 60 with ≥ 2 independent groups, still waiting for wider confirmation |
| **Developing** | Less than 3 hours old. Too early for independent pickup, so it isn't penalised for that yet |
| **Unverified** | A single source, or sister outlets only, past the developing window |
| **Disputed** | Independent outlets materially disagree on the facts (numbers, names, outcomes) |
| **Likely false** | A fact-checker disputes a matching claim, *or* credible outlets contradict the core claim, *or* a sensational claim has circulated only on social media for more than 8 hours with no newsroom pickup |
| **False** | An IFCN fact-checker (via Google Fact Check Tools) rated a closely matching claim false |

## The eight signals

Each signal is scored from 0 to 1. The signals are combined in a logistic model, `score = 100 · σ(z)`, and each one's contribution to `z` is shown in the UI.

| # | Signal | How it's measured | Weight in z |
|---|---|---|---|
| 1 | **Independent corroboration** | Outlets are grouped by *ownership* (Times of India + Economic Times = Bennett Coleman, HT + Mint = HT Media, News18 + Moneycontrol + Firstpost = Network18…). Syndicated copies (identical normalised headlines) count once. `1 − e^(−Σ best credibility per group / 1.6)` | +3.0 |
| 2 | **Bridging diversity** | Agreement across outlet *types* (wire, official, broadcaster, national daily, digital, international) and *geographies* (Indian and international) | +0.9 |
| 3 | **Primary evidence** | An official source (PIB, RBI, `.gov.in`), a wire agency, or the LLM finding an on-record statement, document, court order or data release | +0.8 |
| 4 | **Cross-source consistency** | During summarisation the LLM extracts the 1–3 central claims and counts how many reports support or contradict each one: `support / (support + 1.5 · contradict)` | ±1.4 |
| 5 | **Sensational language** | The LLM's sensationalism rating, plus lexical markers ("shocking", "viral", "reportedly"…). It only hurts when corroboration is weak: `−1.6 · S · (1 − corroboration)` | − up to 1.6 |
| 6 | **Origin risk** | Social or community-only stories, growing with age. Posts from the newsroom and official X accounts I follow (ANI, PTI, PIB…) are treated as lower risk than anonymous social posts | − up to 2.2 |
| 7 | **Fact-checker match** | Google Fact Check Tools API (ClaimReview data from Alt News, BOOM, PIB Fact Check, Reuters, AFP…). Ratings are normalised to −1, −0.5, 0, +0.5 or +1 and weighted by how closely the claim matches the story | ±3.0 |
| 8 | **Recency allowance** | `max(0, 1 − age/3h)`, so a story that broke 20 minutes ago isn't marked as weak just because nobody has caught up yet | + up to 0.6 |

Intercept: −1.6. Fact-check lookups run for the most important stories, at most every 6 hours per story. If the API isn't enabled the engine backs off and skips that signal, so the site keeps working without it.

## Example outcomes (from the test scenarios I ran)

| Scenario | Result |
|---|---|
| The Hindu, TOI, Reuters, NDTV and ET report a rate decision, with a cited RBI statement | **Verified**, 95 |
| Only TOI + Economic Times (same owner) | **Unverified**, 46. Two logos, one voice |
| ANI posts a breaking fire on X, 20 minutes ago | **Developing**, 59 |
| "SHOCKING viral video claims minister arrested", only on Reddit and Bluesky for 10 hours | **Likely false**, 1 |
| The Hindu, Al Jazeera and NDTV disagree on the death toll | **Disputed**, 80 |
| A matching claim rated "False" by BOOM | **False**, 2 |

## Limitations
- Ownership groups and credibility weights are a hand-curated table (`src/lib/trust/outlets.ts`). They are opinionated and should be open to review.
- Claim extraction relies on the LLM reading headlines and snippets, not full articles.
- "Likely false" for social-only rumours is a statement about *missing evidence*, not proof that a claim is untrue. The UI wording reflects that.
- No image or video forensics yet. Reverse-image checks are the obvious next signal.
