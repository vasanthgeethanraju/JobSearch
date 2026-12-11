// @vitest-environment jsdom
// Edge cases from real "Who is hiring?" posts, cut down to the part that matters
import { describe, expect, it } from 'vitest'
import { deobfuscate, extractEmails, parseJob } from './parseJob'

// HN separates paragraphs with a bare <p>
const post = (...paragraphs: string[]) =>
  parseJob({ id: 1, author: 'someone', created_at: '2026-12-01T16:00:00Z', text: paragraphs.join('<p>') })

describe('emails', () => {
  it.each([
    ['jobs [at] acme [dot] com', 'jobs@acme.com'],
    ['jobs (at) acme.com', 'jobs@acme.com'],
    ['jobs at acme dot com', 'jobs@acme.com'],
    ['engineers \\[at\\] tasig.ai', 'engineers@tasig.ai'], // markdown-escaped brackets
    ['Email: Alex@Pensa.com.', 'alex@pensa.com'], // lowercased, trailing period dropped
  ])('reads "%s" as %s', (text, email) => {
    expect(extractEmails(text)).toEqual([email])
  })

  it('does not invent an email from ordinary "at … dot" prose', () => {
    expect(deobfuscate('Apply at acme dot com')).toBe('Apply at acme dot com')
    expect(extractEmails('reach out at acme dot com or apply at our site.')).toEqual([])
  })

  it('reads mailto links and de-duplicates them against the text', () => {
    const job = post('Acme | Engineer | Remote', 'Email <a href="mailto:jobs@acme.com?subject=HN">jobs@acme.com</a>')
    expect(job?.emails).toEqual(['jobs@acme.com'])
  })
})

describe('header', () => {
  it('splits the usual "Company | Role | Location | Remote" header', () => {
    const job = post('Acme | Senior Frontend Engineer | New York, NY | REMOTE (US)')!
    expect(job.company).toBe('Acme')
    expect(job.roles).toEqual(['Senior Frontend Engineer'])
    expect(job.location).toBe('New York, NY')
    expect(job.remote).toBe(true)
  })

  it('handles headers that lead with the role', () => {
    const job = post('Full Stack Engineer | Ajax | NYC Onsite | $210K–$270K + Equity')!
    expect(job.company).toBe('Ajax')
    expect(job.roles).toEqual(['Full Stack Engineer'])
  })

  it('accepts " -- " as a separator', () => {
    expect(post('Acme -- Backend Engineer -- Berlin')!.company).toBe('Acme')
  })

  it('cleans "Is Hiring" and links out of the company name', () => {
    expect(post('*Thinkwell Is Hiring: AI Engineers* | Remote')!.company).toBe('Thinkwell')
    expect(post('Distru (https://www.distru.com) | Product Engineer | Remote')!.company).toBe('Distru')
  })

  it('finds the header on the second line when the title sits alone on top', () => {
    const job = post('Technical Sales Manager', 'Klara Systems | Remote (EST) | Full-time')!
    expect(job.company).toBe('Klara Systems')
    expect(job.roles).toEqual(['Technical Sales Manager'])
    expect(job.remote).toBe(true)
  })

  it('does not count "Contractor" as a CTO role', () => {
    expect(post('Acme | Contractor | Remote')!.roles).toEqual([])
  })
})

describe('work type', () => {
  it('reads "not remote" as onsite only', () => {
    const job = post('ClearWatt | Product Engineer | London, UK | ONSITE (in person, not remote)')!
    expect(job.remote).toBe(false)
    expect(job.onsite).toBe(true)
  })

  it('detects hybrid', () => {
    expect(post('Acme | Engineer | London (hybrid)')!.hybrid).toBe(true)
  })
})

describe('posts that are not jobs', () => {
  it('drops deleted posts', () => {
    expect(parseJob({ id: 1, author: null, created_at: '', text: null })).toBeNull()
  })

  it('drops a comment with no header fields and no way to apply', () => {
    expect(post('Hi all: sorry this didn’t hit the front page on the usual day.')).toBeNull()
    expect(post('Ghana,Ho')).toBeNull()
  })

  it('keeps a header-less post that still has a way to apply', () => {
    expect(post('We are hiring engineers.', 'Email jobs@acme.com')).not.toBeNull()
  })

  it('drops "Who wants to be hired?" templates posted in the wrong thread', () => {
    expect(post('Location: Austin, TX', 'Remote: Yes', 'Willing to relocate: No')).toBeNull()
    // The "Freelancer?" thread's template, from people looking for work
    expect(post('SEEKING WORK | 100% Remote (GMT+3) | Async-first', 'Odoo Backend, Python. Email me: someone@gmail.com')).toBeNull()
    expect(post('Seeking work - Remote (CET)', 'Python / Data Engineer')).toBeNull()
    // An application to a job, posted as a new comment instead of an email
    expect(post('Hi James,', 'I came across your Hacker News post. I’m a software engineer… me@gmail.com')).toBeNull()
    expect(post('Dear hiring team,', 'Please find my resume attached.')).toBeNull()
    // …but a company looking for a freelancer is hiring
    expect(post('SEEKING FREELANCER | Acme | Remote', 'React contract, 3 months. jobs@acme.com')).not.toBeNull()
  })

  it('does not crash on empty or odd HTML', () => {
    expect(post('')).toBeNull()
    expect(() => post('<i>unclosed | <a>no href</a> |')).not.toThrow()
  })
})

describe('apply link', () => {
  it('prefers a careers link over the homepage', () => {
    const job = post(
      'Acme | Engineer | Remote',
      '<a href="https://acme.com">acme.com</a> <a href="https://jobs.ashbyhq.com/acme">jobs</a>',
    )!
    expect(job.careerLink).toBe('https://jobs.ashbyhq.com/acme')
  })

  it('reads the full URL from href, since HN truncates long link text', () => {
    const job = post('Acme | Engineer', '<a href="https://acme.com/careers/senior-engineer-2026">https://acme.com/careers/sen...</a>')!
    expect(job.careerLink).toBe('https://acme.com/careers/senior-engineer-2026')
  })

  it('falls back to a domain named in the header', () => {
    expect(post('Yogi | meetyogi.com | Engineer | Remote')!.careerLink).toBe('https://meetyogi.com')
  })

  it('is null when the post has no link at all, rather than guessing', () => {
    expect(post('Acme | Engineer | Remote', 'Email jobs@acme.com')!.careerLink).toBeNull()
  })

  it('ignores links back to Hacker News', () => {
    expect(post('Acme | Engineer', '<a href="https://news.ycombinator.com/item?id=1">thread</a>')!.careerLink).toBeNull()
  })
})

// Real headers where the company field holds a job title or a whole sentence
describe('company and role fallbacks', () => {
  it('moves a job title out of the company field and finds the company in the text', () => {
    const job = post('Software Engineer — Remote — US Only — US Work Authorization Required', 'Kaveronix is looking for experienced Software Engineers.')!
    expect(job.company).toBe('Kaveronix')
    expect(job.roles).toEqual(['Software Engineer'])
  })

  it('says the company is unknown rather than showing a job title as the company', () => {
    const job = post('AI Integration Engineer', 'New York, NY or San Francisco Bay Area', 'Apply: <a href="https://forms.example.com/x">form</a>')!
    expect(job.company).toBeNull()
    expect(job.roles).toEqual(['AI Integration Engineer'])
  })

  it('finds the company named at the start of a sentence header', () => {
    expect(post('Sphinx Defense builds software to solve complex national security problems for America and its allies.', '<a href="https://sphinx.com">jobs</a>')!.company)
      .toBe('Sphinx Defense')
    expect(post('Backed by Sequoia Capital, Peregrine is the operational AI platform SF / NYC / DC | In-office 4 days')!.company)
      .toBe('Peregrine')
  })

  it('takes the name before " - " when the rest is a sentence', () => {
    expect(post('DuckDuckGo - we are looking for candidates that are excited to join us on a mission.', 'Email jobs@duckduckgo.com')!.company).toBe('DuckDuckGo')
  })

  it('falls back to the email domain, but never a personal one', () => {
    expect(post('Hiring a part-time Remote Backend Engineer into buzzabout to help marketing teams.', 'Send your CV to viktor@buzzabout.ai')!.company)
      .toBe('buzzabout.ai')
    expect(post('Hiring a part-time Remote Backend Engineer to help marketing teams with data.', 'Send your CV to viktor@gmail.com')!.company)
      .toBeNull()
  })

  it('keeps real company names that look like sentences or roles', () => {
    expect(post('We The Flywheel | Agentic QA Engineer | REMOTE (worldwide)')!.company).toBe('We The Flywheel')
    expect(post('Fortech Engineering | Full-Stack Software Developer | Remote')!.company).toBe('Fortech Engineering')
  })

  it('finds the role in the first lines when the header has none', () => {
    expect(post('Order Editing (Shopify app) <> orderediting.com <> Hiring a Senior Software Engineer', 'Email jobs@orderediting.com')!.roles)
      .toEqual(['Senior Software Engineer'])
  })

  it('does not guess a role when the header says "Multiple roles"', () => {
    expect(post('Tutor Intelligence | Multiple Roles | Boston, MA | ONSITE', "I'm hiring a platform engineer here.")!.roles).toEqual([])
  })

  it('drops a chat comment that names no company or role', () => {
    expect(post('Interesting to see that two-thirds of the companies have some AI angle', '<a href="https://docs.google.com/x">sheet</a>')).toBeNull()
  })
})
