# Geethan's Job Search

**Hacker News “Who is hiring?”, sifted.** Every month, hundreds of companies post jobs as free-text comments in one HN thread. This app turns that thread into clean, filterable job cards — salary, location and tech stack pulled out of the text — so you can find the roles you can apply to by email, apply in one click, and track every application.

**Live:** [job-search-ebon-omega.vercel.app](https://job-search-ebon-omega.vercel.app)

![Job cards for the December 2026 thread](docs/screenshots/jobs.png)

## The story

**1. It started as a better Google search.** Inspired by [Brian's Job Search](https://briansjobsearch.com/), the first version of Geethan's Job Search was a small page that turns a job title, location and “posted in the last 24 hours” into a targeted Google search across job boards like Greenhouse, Lever, Ashby and Remotive. I also tried pulling listings into the page through the JSearch API, then went back to the search approach. That version still lives at [`/gjs`](src/App.tsx), and I still use it when I want to apply through job boards.

**2. Then Hacker News became my best source.** HN's monthly “Who is hiring?” thread is full of real teams, often with a founder's email right in the post. But it's ~200 long comments with no filters, emails written as `jobs [at] acme [dot] com`, and nothing to remember what I'd already read or applied to. I was going through it by hand every day.

**3. So I rebuilt it around HN.** One page each morning: only what's new and relevant, apply by email in a click, and a tracker for everything after I hit send.

**4. Next: AI that does the legwork.** I've already tested scoring posts against my resume with a local LLM (results below). The goal is an agent that does the research and drafting for each application, with me approving every send — see the [roadmap](#roadmap).

## What it does

- **Always the latest thread** — finds the newest “Who is hiring?” post automatically; older months are one click away, or paste any thread link.
- **Structured cards from free text** — company, role, location, work type, salary range and tech stack, parsed from each post.
- **Filters that match how people apply** — email-only (on by default), Frontend / Full-stack / Backend presets plus your own keywords, Remote / Hybrid / Onsite, search, sort.
- **Only what's new** — a “new since your last visit” count, Seen / Applied states, and “mark all seen” to clear the day's list.
- **One-click apply** — “Email to apply” opens a pre-filled Gmail draft; the drawer also copies the address or opens the company's careers page.
- **Application tracker** — every job you mark applied, across months: stages (Applied → Replied → Interviewing → Offer / Rejected), notes, response rate, a follow-up nudge after 7 days of silence with a pre-filled follow-up email, and CSV export.
- **Keyboard-first** — `j`/`k` to move, `Enter` to open, `c` copy email, `o` open site, `s` seen, `a` applied, `/` search, `Esc` close.
- **Light, dark and mobile** layouts.

| Job drawer | Tracker |
|---|---|
| ![Full post in the side drawer](docs/screenshots/job-drawer.png) | ![Applications with stages, notes and stats](docs/screenshots/tracker.png) |

| Dark mode | Mobile |
|---|---|
| ![Dark mode](docs/screenshots/dark.png) | <img src="docs/screenshots/mobile.png" alt="Mobile layout" width="300" /> |

## How it works

No backend. The browser talks to the public Hacker News Algolia API, and everything you do is stored in your own browser.

```mermaid
flowchart LR
  A["HN Algolia API<br/>one request per thread"] --> B["Parser<br/>header fields · emails · salary · location · stack"]
  B --> C["Filters + sort"]
  C --> D["Card grid + drawer"]
  D -- "mark applied" --> E[("localStorage<br/>status + job snapshot")]
  E --> F["Tracker"]
```

- **One request per month.** `hn.algolia.com/api/v1/items/<id>` returns the whole comment tree; only top-level comments are job posts.
- **Applications keep a snapshot.** Marking a job applied saves its key details, so the tracker still works after that month's thread is gone. Older entries are back-filled automatically when their thread is opened.
- **Race-safe loading.** Only the most recent thread request may update the page, so switching months quickly never shows stale data.

## Turning free text into data

HN posts have no schema — the first line is usually `Company | Role | Location | Remote`, but not always. Results on the December 2026 thread:

| Field | Found in | Notes |
|---|---|---|
| Apply-by-email address | 71 of 185 posts (38%) | 11 of those disguise the address (`[at]`, `(at)`, `at … dot …`) |
| Location | 163 (88%) | from the header, skipping taglines, salaries and job types |
| Careers / apply link | 160 (86%) | prefers job-board links (Ashby, Greenhouse, Lever, `/careers`) over the homepage |
| Tech stack | 101 (55%) | ~30 technologies, shown in the order the post mentions them |
| Salary range | 44 (24%) | `$162,000 - $216,000`, `$180k–$225k`, `€100–140k` → `$162K – $216K` |

Edge cases the parser handles, each found in real posts:

- headers that lead with the role (`Full Stack Engineer | Ajax | …`) or use `--` instead of `|`
- `*Thinkwell Is Hiring: AI Engineers…*` → company **Thinkwell**
- short role words matched as whole words, so “Contractor” isn't a CTO and “international” isn't an intern
- hardware “RF front-end” isn't a frontend job
- job seekers who post the “Who wants to be hired?” template in the hiring thread by mistake are dropped
- HN truncates long link text, so links are read from `href`, not the visible text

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

React 19 · TypeScript · Vite · Tailwind CSS v4 · lucide icons · Geist font · Hacker News Algolia API · deployed on Vercel.

## Run it locally

```bash
npm install
npm run dev     # http://localhost:5173
```

Routes: `/` jobs · `/tracker` applications · `/gjs` my older job-board search page.

## Privacy

There's no server and no account. Your filters, Seen / Applied states, notes and tracker live in your browser's localStorage, and the only network requests go to the public HN API (plus Gmail when you click “Email to apply”).

## Roadmap

**AI**
- **AI match in the app** — score every post against my resume with a reason and dealbreakers (the experiment above), made fast enough for daily use: batch scoring, or a small model that only extracts facts while code applies the rules.
- **RAG over my own history** — retrieve from my resume, projects and past applications to write a tailored first draft for each email: which project to mention and why this company.
- **An application agent, with me in the loop** — for a promising post, it reads the company's careers page, checks fit, drafts the email and queues it for my review. I press send: many posts explicitly ask for no automated applications, so the agent prepares and a person applies.
- **MCP server** — expose the parsed jobs and my tracker as tools, so I can ask an assistant “what new frontend roles with email apply came in this week?”

**Product**
- Insights: which stacks are hiring, remote share and salary ranges month over month
- Parser test suite built from real posts, plus an extraction-accuracy page

---

Built by **Vasanth Geethan Raju** · [Portfolio](https://vasanthgeethanraju.com) · [LinkedIn](https://www.linkedin.com/in/vasanthgeethanraju)
