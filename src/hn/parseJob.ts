import type { HNJob } from './types'
import { extractLocation, extractSalary, extractTech } from './extract'

export interface AlgoliaComment {
  id: number
  author: string | null
  created_at: string
  text: string | null
}

// Short words need \b so "Contractor" isn't a CTO and "international" isn't an intern
const ROLE_WORDS = /engineer|\bengs?\b|\beng's|developer|coder|sysadmin|designer|scientist|manager|architect|\blead\b|head of|director|analyst|researcher|\bsre\b|devops|\bintern(s|ship)?\b|recruiter|specialist|founding|\bcto\b|\bvp\b/i
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi

// Words that come before "at" in a sentence rather than in an address
const PROSE_BEFORE_AT = /^(apply|applying|us|me|out|look|available|based|work|working|meet|reach|visit|email|contact)$/i

// "jobs [at] acme [dot] com", "jobs (at) acme.com", "jobs at acme dot com" -> "jobs@acme.com"
export function deobfuscate(text: string): string {
  return text
    .replace(/\\([[\](){}<>])/g, '$1') // markdown-escaped brackets: "\[at\]"
    .replace(/\s*[[({<]\s*(?:at|@)\s*[\])}>]\s*/gi, '@')
    .replace(/\s*[[({<]\s*(?:dot|\.)\s*[\])}>]\s*/gi, '.')
    .replace(
      /\b([\w.+-]+)\s+at\s+([\w-]+(?:\s+dot\s+[\w-]+)+)\b/gi,
      (match, user: string, domain: string) => {
        const parts = domain.split(/\s+dot\s+/i)
        // only treat as an email if it ends in something TLD-shaped, and not "apply at acme dot com"
        const looksLikeEmail = /^[a-z]{2,6}$/i.test(parts[parts.length - 1]) && !PROSE_BEFORE_AT.test(user)
        return looksLikeEmail ? `${user}@${parts.join('.')}` : match
      }
    )
}

export function extractEmails(text: string): string[] {
  const found = deobfuscate(text).match(EMAIL) ?? []
  return [...new Set(found.map(e => e.replace(/\.+$/, '').toLowerCase()))]
}

const CAREER_LINK = /career|jobs|apply|hiring|greenhouse|lever\.co|ashbyhq|workable|bamboohr|recruitee|wellfound|ycombinator\.com\/companies|grnh\.se/i

// Bare domains like "meetyogi.com" (HN only auto-links text starting with http); skips email domains
const BARE_DOMAIN = /(?<![@\w.-])((?:[a-z0-9-]+\.)+(?:com|io|ai|co|dev|app|xyz|org|net|so|tech|us|eu|de|uk))\b/i

// Prefer links that look like a job page, else the first link, else a domain named in the header
function pickCareerLink(links: string[], header: string): string | null {
  const external = links.filter(l => !l.includes('news.ycombinator.com'))
  const headerDomain = header.match(BARE_DOMAIN)?.[1]
  return external.find(l => CAREER_LINK.test(l)) ?? external[0] ??
    (headerDomain ? `https://${headerDomain.toLowerCase()}` : null)
}

// "*Acme Is Hiring*" / "Acme (https://acme.com)" / "https://acme.com/" -> "Acme" / "Acme" / "acme.com"
function cleanCompany(raw: string): string {
  const name = raw
    .replace(/\(\s*https?:\/\/[^)]*\)/gi, '')
    .replace(/^[*\s]+|[*\s]+$/g, '')
    .replace(/\s+(is|are) hiring\b.*$/i, '')
    .trim()
  const url = name.match(/^(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+)\/?$/i)
  return url ? url[1] : name
}

// A job title ends in one of these: "Software Engineer, Platform", "AI Integration Engineer".
// ("Fortech Engineering" is a company, so "engineering" doesn't count.)
const ROLE_NOUN = /\b(engineer|developer|designer|scientist|manager|architect|recruiter|analyst|researcher)s?\b/i

// The company's own name at the start of a sentence or clause:
// "Kaveronix is looking for…", "Sphinx Defense builds…", "Backed by Sequoia, Peregrine is the…"
const COMPANY_IN_TEXT = /(?:^|[.!?,]\s+|\n\s*)([A-Z][\w&'.-]*(?:\s+[A-Z][\w&'.-]*){0,3})\s+(?:(?:is|are)\s+(?:looking|hiring|seeking|building|an?|the)|builds|makes|helps|develops)\b/g
const NOT_A_NAME = /^(we|we're|our|i|i'm|this|the|it|you|they|that|there|here|who|what|if|my|a|an)\b/i

// Personal mail providers say nothing about the company
const PERSONAL_MAIL = /@(gmail|googlemail|outlook|hotmail|live|yahoo|icloud|me|proton|protonmail|pm|hey|fastmail)\./i

function companyFromText(text: string): string | null {
  for (const match of text.slice(0, 800).matchAll(COMPANY_IN_TEXT)) {
    const name = match[1].trim()
    if (!NOT_A_NAME.test(name)) return name
  }
  return null
}

// When the header's company field is really a job title or a sentence, look for the name elsewhere.
// If nothing is reliable, return null and let the card say so, rather than showing a title as the company.
function resolveCompany(field: string, text: string, emails: string[]): { company: string | null; role: string | null } {
  // "We are hiring for…" is cut to "We" by cleanCompany, so a lone pronoun counts as a sentence too
  const isSentence = field.split(/\s+/).length > 7 || /^(hiring|we're|we are|we have|we need|looking)\b/i.test(field) ||
    /^(we|i|our|this)$/i.test(field)
  const isRole = !isSentence && ROLE_NOUN.test(field)
  if (field && !isSentence && !isRole) return { company: field, role: null }
  // "DuckDuckGo - we are looking for…" / "Coders Collective [doc.] - Remote (US/EU) - Contract"
  const lead = field.split(/\s+-\s+|:\s+/)[0].replace(/\s*\[[^\]]*\]/g, '').trim()
  if (isSentence && lead !== field && lead.split(/\s+/).length <= 4 && /^[A-Z0-9]/.test(lead) && !NOT_A_NAME.test(lead) && !ROLE_NOUN.test(lead)) {
    return { company: lead, role: null }
  }
  const emailDomain = emails.find(e => !PERSONAL_MAIL.test(e))?.split('@')[1] ?? null
  return { company: companyFromText(text) ?? emailDomain, role: isRole ? field : null }
}

// When the header names no role, the first lines often do: "We're hiring a Senior Software Engineer…"
const ROLE_IN_TEXT = /\b(?:hiring|looking for|seeking)[:\s]\s*(?:an?\s+|our\s+(?:first\s+)?)?((?:[\w/+.-]+\s+){0,4}?(?:engineer|developer|designer|scientist|manager|architect)s?)\b/i

function roleFromText(text: string): string | null {
  const role = text.slice(0, 600).match(ROLE_IN_TEXT)?.[1]
  return role ? role[0].toUpperCase() + role.slice(1) : null
}

// Most headers start with the company, but some lead with the role: "Full Stack Engineer | Ajax | …"
function companyIndex(parts: string[]): number {
  const leadsWithRole = ROLE_WORDS.test(parts[0]) && !/\b(is|are) hiring\b/i.test(parts[0])
  const secondIsCompany = parts.length > 1 && !ROLE_WORDS.test(parts[1]) && !/remote|onsite|on-site|hybrid|hiring/i.test(parts[1])
  return leadsWithRole && secondIsCompany ? 1 : 0
}

// People sometimes post the "Who wants to be hired?" or "Freelancer?" templates here by mistake.
// "SEEKING WORK" is a person looking for work; "SEEKING FREELANCER" is a company hiring one, so it stays.
// A post that opens like a letter ("Hi James,") is someone's application, posted as a new comment by mistake.
const LETTER_OPENING = /^(?:hi|hello|hey|dear)\b[^\n|]{0,40},/i
function isCandidatePost(header: string, text: string): boolean {
  return /^location\s*:/i.test(header) || /willing to relocate\s*:/i.test(text) || /^seeking work\b/i.test(text) ||
    LETTER_OPENING.test(text)
}

// Most posts separate header fields with "|"; a few use " -- " or " — " instead
const DASH_SEPARATOR = /\s+(?:--|—|–)\s+/
const hasFields = (line: string) => line.includes('|') || DASH_SEPARATOR.test(line)

// The header is usually the first line, but some posts put the job title alone on top:
// "Technical Sales Manager" / "Klara Systems | https://… | Remote (EST) | Full-time"
function findHeader(lines: string[]): { header: string; titleLine: string | null } {
  const [first = '', second] = lines
  if (!hasFields(first) && second && hasFields(second) && first.length < 80) return { header: second, titleLine: first }
  return { header: first, titleLine: null }
}

export function parseJob(comment: AlgoliaComment): HNJob | null {
  if (!comment.text) return null // deleted / dead

  // HN separates paragraphs with a bare <p>
  const doc = new DOMParser().parseFromString(comment.text.replace(/<p>/gi, '\n\n'), 'text/html')
  const text = doc.body.textContent?.trim() ?? ''
  const { header, titleLine } = findHeader(text.split('\n').map(line => line.trim()).filter(Boolean))
  if (isCandidatePost(header, text)) return null

  // HN truncates long link text, so read the real URL from href
  const hrefs = [...doc.querySelectorAll('a[href]')].map(a => a.getAttribute('href')!)
  const links = [...new Set(hrefs.filter(h => h.startsWith('http')))]
  const hrefEmails = hrefs
    .filter(h => /^mailto:/i.test(h))
    .map(h => h.replace(/^mailto:/i, '').split('?')[0].toLowerCase())
  const emails = [...new Set([...hrefEmails, ...extractEmails(text)])]

  // A post with no header fields and no way to apply isn't a job, e.g. a moderator's note about the thread
  if (!hasFields(header) && links.length === 0 && emails.length === 0) return null

  const headerParts = header.split(header.includes('|') ? '|' : DASH_SEPARATOR).map(p => p.trim()).filter(Boolean)
  const companyAt = companyIndex(headerParts)
  const otherParts = headerParts.filter((_, i) => i !== companyAt)
  const roles = otherParts.filter(p => ROLE_WORDS.test(p) && !/https?:\/\//.test(p))
  if (titleLine && ROLE_WORDS.test(titleLine)) roles.unshift(titleLine)
  const { company, role: roleInCompanyField } = resolveCompany(cleanCompany(headerParts[companyAt] ?? ''), text, emails)
  if (roleInCompanyField) roles.unshift(roleInCompanyField)
  const multipleRoles = headerParts.some(part => /^(multiple|various|several|many|all) (roles|positions|openings)/i.test(part))
  if (roles.length === 0 && !multipleRoles) {
    const role = roleFromText(text)
    if (role) roles.push(role)
  }
  // "ONSITE (in person, not remote)" is not a remote job
  const workMode = header.replace(/\b(?:not|no)\s+remote\b/gi, '')
  // A header-less post that names neither a company nor a role is chat, e.g. "Interesting to see that…"
  if (!hasFields(header) && !company && roles.length === 0) return null

  return {
    id: comment.id,
    author: comment.author ?? '',
    postedAt: comment.created_at,
    hnUrl: `https://news.ycombinator.com/item?id=${comment.id}`,
    header,
    headerParts,
    company,
    roles,
    remote: /\bremote\b/i.test(workMode),
    onsite: /\bon-?site\b|\bin[- ]office\b/i.test(workMode),
    hybrid: /\bhybrid\b/i.test(workMode),
    emails,
    links,
    careerLink: pickCareerLink(links, header),
    location: extractLocation(otherParts, roles),
    salary: extractSalary(text),
    tech: extractTech(text),
    text,
    morePosts: [],
  }
}
