// Best-effort extraction of card details from a post. All of these can come back empty.

const NUM = String.raw`\d{2,3}(?:[.,]\d{3})?(?:\.\d+)?\s?[kK]?`
const SALARY = new RegExp(String.raw`[$€£]\s?${NUM}\s*(?:-|–|—|to)\s*[$€£]?\s?${NUM}`)

// "$162,000 - $216,000" -> "$162K – $216K"
export function extractSalary(text: string): string | null {
  const match = text.match(SALARY)?.[0]
  if (!match) return null
  const currency = match.match(/[$€£]/)![0]
  const [low, high] = match.split(/\s*(?:-|–|—|to)\s*/).map(part => {
    const digits = part.replace(/[$€£\s]/g, '')
    if (/[kK]$/.test(digits)) return digits.slice(0, -1).toUpperCase() + 'K'
    const value = Number(digits.replace(/,/g, ''))
    return value >= 1000 ? `${Math.round(value / 1000)}K` : `${digits}K` // "€100–140k" means 100K
  })
  return `${currency}${low} – ${currency}${high}`
}

const WORK_TERMS = /^(full[- ]?time|part[- ]?time|contract(or)?|intern(ship)?|equity|visa.*|remote|onsite|on-site|hybrid|in[- ]office|w-?2)$/i

// First header part that reads like a place, e.g. "San Francisco, CA (Hybrid)" or "REMOTE (US only)"
export function extractLocation(parts: string[], roles: string[]): string | null {
  const place = parts.find(part => {
    const p = part.trim()
    return p.length > 1 && p.length < 70 &&
      !roles.includes(part) &&
      !/https?:|www\.|\.(com|io|ai|co|dev)\b/i.test(p) &&
      !SALARY.test(p) &&
      !/[$€£¥]|\b(usd|eur|gbp|cad)\b|\/\s?(mo|month|yr|year|hr|hour)\b|per (month|year|hour)|salary|equity/i.test(p) &&
      !WORK_TERMS.test(p) &&
      !/^multiple roles|^various|^several|hiring|^contract|^freelance|^trainee|^(full|part)[- ]?time/i.test(p) &&
      !/\.$/.test(p) &&                 // taglines end in a period
      p.split(/\s+/).length <= 9
  })
  return place?.replace(/^\*|\*$/g, '').trim() ?? null
}

// Display name -> pattern. Order doesn't matter; chips follow the order they appear in the post.
const TECH: [string, RegExp][] = [
  ['React', /\breact(?:\.js)?\b(?!\s*native)/i],
  ['React Native', /\breact native\b/i],
  ['TypeScript', /\btypescript\b/i],
  ['JavaScript', /\bjavascript\b/i],
  ['Next.js', /\bnext\.?js\b/i],
  ['Vue', /\bvue(?:\.js)?\b/i],
  ['Angular', /\bangular\b/i],
  ['Svelte', /\bsvelte(?:kit)?\b/i],
  ['Tailwind', /\btailwind\b/i],
  ['Node.js', /\bnode(?:\.js|js)?\b(?![-\s]?(?:red|level))/i],
  ['Python', /\bpython\b/i],
  ['Go', /\bgolang\b|\bgo\b(?=\s*[,/)]|\s+(?:and|backend|services))/],
  ['Rust', /\brust\b/i],
  ['Java', /\bjava\b(?!script)/i],
  ['Kotlin', /\bkotlin\b/i],
  ['Swift', /\bswift\b/i],
  ['Ruby', /\bruby\b|\brails\b/i],
  ['Elixir', /\belixir\b/i],
  ['C++', /\bc\+\+/i],
  ['C#', /\bc#|\.net\b/i],
  ['Django', /\bdjango\b/i],
  ['GraphQL', /\bgraphql\b/i],
  ['PostgreSQL', /\bpostgres(?:ql)?\b/i],
  ['MongoDB', /\bmongo(?:db)?\b/i],
  ['Redis', /\bredis\b/i],
  ['AWS', /\baws\b/i],
  ['GCP', /\bgcp\b|google cloud/i],
  ['Kubernetes', /\bkubernetes\b|\bk8s\b/i],
  ['LLMs', /\bllms?\b/i],
]

export function extractTech(text: string): string[] {
  return TECH
    .map(([name, pattern]) => ({ name, index: text.search(pattern) }))
    .filter(t => t.index !== -1)
    .sort((a, b) => a.index - b.index)
    .map(t => t.name)
}
