# Geethan's Job Search

[![CI](https://github.com/vasanthgeethanraju/JobSearch/actions/workflows/ci.yml/badge.svg)](https://github.com/vasanthgeethanraju/JobSearch/actions/workflows/ci.yml)

**Hacker News “Who is hiring?”, sifted.** Every month, hundreds of companies post jobs as free-text comments in one HN thread. This app turns that thread into clean, filterable job cards — salary, location and tech stack pulled out of the text — so you can find the roles you can apply to by email, apply in one click, and track every application.

**[Live app](https://jobs.vasanthgeethanraju.com)** · **[Tracker demo with sample data](https://jobs.vasanthgeethanraju.com/tracker?sample=1)** · **[Source](https://github.com/vasanthgeethanraju/JobSearch)**

| 188 job posts | 75 apply by email | 97–100% correct |
|---|---|---|
| in the December 2026 thread | 40% of posts, 12 with the address disguised | per field, on 33 hand-checked posts ([how it's measured](#how-accurate-is-it)) |

![Job cards for the December 2026 thread](docs/screenshots/jobs.png)

## The story

**1. It started as a better Google search.** Inspired by [Brian's Job Search](https://briansjobsearch.com/), the first version of Geethan's Job Search was a small page that turns a job title, location and “posted in the last 24 hours” into a targeted Google search across job boards like Greenhouse, Lever, Ashby and Remotive. I also tried pulling listings into the page through the JSearch API, then went back to the search approach. That version still lives at [`/gjs`](src/App.tsx), and I still use it when I want to apply through job boards.

**2. Then Hacker News became my best source.** HN's monthly “Who is hiring?” thread is full of real teams, often with a founder's email right in the post. But it's ~200 long comments with no filters, emails written as `jobs [at] acme [dot] com`, and nothing to remember what I'd already read or applied to. I was going through it by hand every day.

**3. So I rebuilt it around HN.** One page each morning: only what's new and relevant, apply by email in a click, and a tracker for everything after I hit send.

**4. Next: AI that does the legwork.** I've already tested scoring posts against my resume with a local LLM (results below). The goal is an agent that does the research and drafting for each application, with me approving every send — see the [roadmap](#roadmap).

## What it does

- **Always the latest thread** — finds the newest “Who is hiring?” post automatically; older months are one click away, or paste any thread link.
- **Structured cards from free text** — company, role, location, work type, salary range and tech stack, parsed from each post.
- **Filters that match how people apply** — email-only, Frontend / Full-stack / Backend presets plus your own keywords, Remote / Hybrid / Onsite, search, sort. Active filters show as removable chips, so the count always explains itself. New visitors start with every post; your choices are saved in your browser.
- **Shareable searches** — filters, search and month are kept in the URL, so a link like [`?q=python&work=remote&role=backend`](https://jobs.vasanthgeethanraju.com/?q=python&work=remote&role=backend) opens that exact view.
- **See why a job matched** — the words that matched your search, keywords or role filters are highlighted on the card and in the full post. When the match is only in the post's body, the card shows a short excerpt around it.
- **Only what's new** — a “new since your last visit” count, Seen / Applied states, and “mark all seen” to clear the day's list.
- **One-click apply** — “Email to apply” opens a pre-filled Gmail draft; the drawer also copies the address or opens the company's careers page.
- **Application tracker** — every job you mark applied, across months: stages (Applied → Replied → Interviewing → Offer / Rejected), notes, response rate, a follow-up nudge after 7 days of silence with a pre-filled follow-up email, and CSV export (safe to open in Excel or Sheets: cells that start like a formula are kept as text). New visitors can [try it with sample data](https://jobs.vasanthgeethanraju.com/tracker?sample=1): a made-up search a few weeks in, kept in memory so it never mixes with real applications.
- **Keyboard-first** — `j`/`k` to move, `Enter` to open, `c` copy email, `s` seen, `a` applied, `/` search, `Esc` close. The job drawer works as a proper dialog for keyboard and screen-reader users: focus moves into it, Tab stays inside, and focus returns to the card on close.
- **Errors you can recover from** — if HN is slow or down, the message says so in plain words with a **Try again** button, and the month you were on stays one click away.
- **Light, dark and mobile** layouts.

| Job drawer | Tracker |
|---|---|
| ![Full post in the side drawer](docs/screenshots/job-drawer.png) | ![Applications with stages, notes and stats](docs/screenshots/tracker.png) |

| Dark mode | Mobile |
|---|---|
| ![Dark mode](docs/screenshots/dark.png) | <img src="docs/screenshots/mobile.png" alt="Mobile layout" width="300" /> |

## How it works

No database and no accounts. One small cached endpoint fetches posts from the public Hacker News API; parsing, filtering and everything you do happen in your own browser.

```mermaid
flowchart LR
  H["HN Algolia API"] --> A["/api/jobs<br/>Vercel Function, cached on the CDN"]
  A --> B["Parser (in the browser)<br/>header fields · emails · salary · location · stack"]
  H -. "fallback if /api is unavailable" .-> B
  B --> C["Filters + sort"]
  C --> D["Card grid + drawer"]
  D -- "mark applied" --> E[("localStorage<br/>status + job snapshot")]
  E --> F["Tracker"]
```

- **One request per page load.** [`/api/jobs`](api/jobs.ts) returns the month list and the newest thread's job posts together; switching months is one more request. Only top-level comments are job posts, so replies are dropped on the server.
- **Applications keep a snapshot.** Marking a job applied saves its key details, so the tracker still works after that month's thread is gone. Older entries are back-filled automatically when their thread is opened.
- **Race-safe loading.** Only the most recent thread request may update the page, so switching months quickly never shows stale data.

## Making it load fast

After deploying, I noticed the first screen sat on “Loading this month's jobs…” for a few seconds. Measured on the live site, cards took **2.1–4.6 s** to appear. Parsing all 188 posts took about 20 ms, so the time was all network: two requests to the HN Algolia API, one after the other — first to find the latest “Who is hiring?” thread (1–2.7 s), then to download it (0.7–1.7 s, 366 KB, uncompressed).

The fix is a small [Vercel Function](api/jobs.ts) in front of HN:

- **One request instead of two in a row.** The function fetches the month list and the newest thread on the server and returns both.
- **Cached on Vercel's CDN** (`s-maxage=900, stale-while-revalidate`). Visitors get a copy from a nearby edge location instead of waiting on HN; after 15 minutes the CDN keeps serving it while refreshing in the background, so nobody waits for the refresh. Failures are never cached.
- **Smaller download.** Only top-level posts and the four fields the parser reads are sent, compressed: **366 KB → 94 KB**.
- **Still works if it doesn't.** If the endpoint is unavailable, the app falls back to calling HN directly, as before. It only serves “Who is hiring?” threads, so it isn't an open HN proxy; any other pasted thread link loads straight from HN.

Parsing stays in the browser, so the parser, its tests and the accuracy check are unchanged.

**Result on the live site:** the first screen's data now arrives in **0.13–0.28 s** from Vercel's cache, down from 2.1–4.6 s.

**Then switching months was slow.** Each month is cached separately, so the first person to open, say, August waited on HN: **3.9 s** on a cache miss, **0.2 s** for everyone after. Three changes:

- **Preload the two previous months** half a second after the cards appear, so switching to them is instant. A preload and a click on the same month share one request.
- **Keep loaded months in memory** for 15 minutes, so switching back makes no request at all.
- **Cache past months for a day** instead of 15 minutes. Once a newer thread is up, an old one barely changes, so most visitors never hit a miss. The current month stays at 15 minutes, so new posts still show up.

The known limit: an older month that nobody has opened in the last day still takes a few seconds the first time.

**Then the first screen still flashed a loading skeleton.** The data was fast, but the page asked for it one step at a time: download the page, then the app's code, then run the code, and only then request the jobs. The skeleton filled that gap and made the app look slower than it was. Two changes:

- **Request the jobs from the page's HTML.** A tiny script, [first-jobs.js](public/first-jobs.js), loaded first by the page, starts the request as soon as the page arrives, while the app's code is still downloading. The app uses that response instead of asking again, and makes a normal request if the early one failed.
- **Wait 400 ms before showing a skeleton.** On a normal load the page goes from the top bar to every card at once (about 0.4 s in a local test), with no skeleton. Only a slow connection sees one, and it now reads “This month's jobs” rather than “Loading…”.

## Turning free text into data

HN posts have no schema — the first line is usually `Company | Role | Location | Remote`, but not always.

**Coverage** — how often each field is found, across all 188 job posts in the December 2026 thread. This says something came back, not that it's right; accuracy is [below](#how-accurate-is-it).

| Field | Found in | Notes |
|---|---|---|
| Apply-by-email address | 75 (40%) | 12 of those disguise the address (`[at]`, `(at)`, `\[at\]`, `at … dot …`) |
| Location | 168 (89%) | from the header, skipping taglines, salaries, seniority and job types |
| Careers / apply link | 164 (87%) | prefers job-board links (Ashby, Greenhouse, Lever, `/careers`) over the homepage |
| Tech stack | 103 (55%) | ~30 technologies, shown in the order the post mentions them |
| Company name | 186 (99%) | the other 2 posts don't name one, and the card says “Company not named” instead of guessing |
| Role | 138 (73%) | from the header, else the first lines (“We're hiring a Senior Software Engineer…”); many of the rest say “Multiple roles” |
| Salary range | 47 (25%) | `$162,000 - $216,000`, `$180k–$225k`, `€100–140k`, `90k € to 105k €` → one format |

Edge cases the parser handles, each found in real posts and each covered by a test:

- headers that lead with the role (`Full Stack Engineer | Ajax | …`), use `--` instead of `|`, or sit on the second line under the job title
- `*Thinkwell Is Hiring: AI Engineers…*` → company **Thinkwell**
- a job title or a whole sentence where the company should be (`Software Engineer — Remote — US Only`, `Sphinx Defense builds software to…`): the role moves to the role line, and the company comes from the text (“**Kaveronix** is looking for…”) or the email domain. If neither is reliable, the card says **Company not named** rather than showing a job title as the company
- short role words matched as whole words, so “Contractor” isn't a CTO and “international” isn't an intern
- “ONSITE (in person, not remote)” isn't a remote job
- hardware “RF front-end” isn't a frontend job
- “Apply at acme dot com” isn't turned into a made-up address
- a list of five office cities is a location, not a tagline
- moderator notes, chat comments, “Who wants to be hired?” templates and `SEEKING WORK` posts (people looking for work, from the “Freelancer?” thread) are dropped. `SEEKING FREELANCER` stays: that's a company hiring
- a post that opens like a letter (“Hi James, I came across your post…”) is someone's application posted in the thread by mistake, and is dropped
- a company that posts twice in one thread (two people from Artificial Analysis, listing different roles) gets one card marked “2 posts”, with both posts in the drawer. Emails, links and tech from both are kept, so search and filters still find either one
- HN truncates long link text, so links are read from `href`, not the visible text
- no salary in the post means no salary on the card — never a guess

### How accurate is it?

I took every 6th post of the December 2026 thread (33 posts, picked by position so I couldn't cherry-pick), read each one, and wrote down the right answer for every field by hand. [`accuracy.test.ts`](src/hn/accuracy.test.ts) runs the parser on those posts and compares field by field:

| Field | First run | After fixes |
|---|---|---|
| Is it a job post? | 32 / 33 | 33 / 33 |
| Company | 31 / 32 | 32 / 32 |
| Emails | 30 / 32 | 31 / 32 |
| Location | 27 / 32 | 31 / 32 |
| Salary | 30 / 32 | 31 / 32 |
| Remote or not | 30 / 32 | 32 / 32 |

The first run exposed 8 parser bugs, and writing the unit tests found 2 more (capitalized “Go” wasn't detected; “apply at acme dot com” became a made-up email). The fixes are general rules, listed above, and I compared the parser's output on every post in the thread before and after to make sure nothing else changed.

A 33-post sample has limits: it scored company names 32 / 32, yet a review of the whole thread found 7 cards with a job title or a sentence as the company — about 4% of posts, which a sample this size can easily miss. Those are fixed and each one is now a test. The three misses that are left are rare formats I chose not to special-case: `(jobs-backend||jobs-elixir)@classic.com`, an Indian salary in lakhs (`₹12–22 LPA`), and a role named “Growth hackers / affiliates” read as a location.

Since the fixes were made while looking at these 33 posts, the “after” numbers are optimistic. The honest next check is a fresh sample from the January thread, labeled before running the parser. The test also fails if any field drops below today's score, so the parser can't quietly get worse.

## Experiment: matching jobs to a profile with a local LLM

I also built an AI match step that scores each post 0–10 against my resume, with a one-line reason and any dealbreakers (citizenship required, non-US only, wrong role type) — running fully on my laptop with Ollama, so the resume never leaves the machine. It isn't in the deployed app yet while I make it faster. What I learned testing it on real posts:

| | Qwen 3.5 9B | Qwen 3.5 27B |
|---|---|---|
| Speed (M4 Pro, thinking off) | ~2 s / post | ~6–10 s / post |
| Tricky location / visa cases (after prompt fixes) | wrong on 3 of 4 | right on 4 of 4 |
| Obvious mismatches (sales role, hardware, citizenship) | right | right |

- The 9B model read an onsite NYC role as “outside the US” and treated “we can't sponsor visas” as a problem for someone who doesn't need sponsorship; the 27B model got both right.
- Turning off “thinking” cut a test request from ~24 s to ~1 s. With thinking on, a single post took over a minute, too slow to score a month's posts locally.
- The model build I used doesn't support enforced JSON output, so the code asks for JSON in the prompt, validates it, and retries once with the error — which also makes it work with any OpenAI-compatible provider.

## Tech stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · lucide icons · Geist font · Vitest · Hacker News Algolia API · Vercel (static site + one CDN-cached function) · GitHub Actions.

## Run it locally

```bash
npm install
cp .env.example .env   # optional: only the AI tools on /admin need it
npm run dev     # http://localhost:5050; also runs the api/ functions, like Vercel does
npm test        # 146 tests: the AI client, admin password and AI endpoint, parser edge cases, duplicate posts, CSV export, filters, shareable URLs, highlighting, the accuracy check, the API endpoint, caching and fallback
```

GitHub Actions runs lint, tests and the production build on every push.

Routes: `/` jobs · `/tracker` applications · `/gjs` my older job-board search page · `/admin` my AI tools (password-protected, in progress).

**AI tools (in progress).** `/admin` talks to [`/api/ai`](api/ai.ts), which checks the password on the server and then calls Google Gemini (free tier). The model sits behind a small [interface](server/llm/types.ts), so Ollama or Claude can replace Gemini by adding one file, and tests use a fake model with no network. The plan, one step at a time: match jobs to my profile → write tailored emails → save them as Gmail drafts → a daily agent that prepares the best ones → hand-off to my [follow-up agent](https://github.com/vasanthgeethanraju/jobs-followup-agent). Drafts only; a person always presses Send.

## Privacy

There's no account and no database. Your filters, Seen / Applied states, notes and tracker live in your browser's localStorage. The only network requests are for public HN posts — through `/api/jobs`, which sees nothing about you, or straight from the HN API — plus Gmail when you click “Email to apply”. The font is bundled with the app, so there are no Google Fonts requests either.

## Security

Job posts are written by strangers, so the app treats them as untrusted:

- **Posts are shown as text, never as HTML,** so a post can't inject a script. Links are kept only if they start with `http`, so a `javascript:` link can't get through.
- **Strict security headers** ([vercel.json](vercel.json)): a Content-Security-Policy that only allows scripts from this site and requests to this site and the HN API, plus `nosniff`, `X-Frame-Options: DENY`, a referrer policy and a permissions policy. `npm run preview` sends the same headers, so the policy is tested locally before deploying.
- **CSV export is safe to open in Excel or Sheets:** a cell that starts like a formula (`=`, `+`, `-`, `@`) is kept as text.
- **The API endpoint can't be used to run up costs:** it only fetches “Who is hiring?” threads from its own month list, so a made-up id is turned away without calling HN. Those rejections are cached for an hour, and a slow HN request is cut off after 8 seconds.
- **Dependencies:** `npm audit` runs in CI and fails on high-severity issues, Dependabot opens weekly update PRs, and the CI job has read-only access to the repo.

## Roadmap

**AI**
- **AI match in the app** — score every post against my resume with a reason and dealbreakers (the experiment above), made fast enough for daily use: batch scoring, or a small model that only extracts facts while code applies the rules.
- **RAG over my own history** — retrieve from my resume, projects and past applications to write a tailored first draft for each email: which project to mention and why this company.
- **An application agent, with me in the loop** — for a promising post, it reads the company's careers page, checks fit, drafts the email and queues it for my review. I press send: many posts explicitly ask for no automated applications, so the agent prepares and a person applies.
- **MCP server** — expose the parsed jobs and my tracker as tools, so I can ask an assistant “what new frontend roles with email apply came in this week?”

**Product**
- Insights: which stacks are hiring, remote share and salary ranges month over month
- A fresh hand-labeled sample each month, so the accuracy numbers stay honest

---

Built by **Vasanth Geethan Raju** · [Portfolio](https://vasanthgeethanraju.com) · [LinkedIn](https://www.linkedin.com/in/vasanthgeethanraju)
