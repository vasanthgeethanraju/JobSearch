import type { HNJob } from './types'

// Is this job open to someone in the United States? Read from the header line only: the body is full of
// "join us" and "our US customers", which say nothing about where you'd work.

// "US" is case-sensitive, so the word "us" doesn't count. "US$ 5,000" is money, not a place.
const US_WORDS = /\b(?:US|USA)\b(?!\s?\$)|\bU\.S\.(?!\s?\$)/
const US_WORDS_ANY_CASE = /\bunited states\b|\bnorth america\b|\bamericas\b/i

// Cities that often appear without a state
const US_CITIES = /\b(?:NYC|New York|Brooklyn|SF|San Francisco|Bay Area|Silicon Valley|Palo Alto|Mountain View|Menlo Park|Sunnyvale|San Jose|Oakland|Berkeley|Los Angeles|Santa Monica|San Diego|Seattle|Bellevue|Redmond|Portland|Boston|Chicago|Austin|Dallas|Houston|Denver|Boulder|Atlanta|Miami|Washington,? DC|Philadelphia|Pittsburgh|Minneapolis|Salt Lake City|Phoenix|Nashville|Raleigh|Detroit)\b/i

// "Austin, TX" or "Remote - NY": a two-letter state code after a comma, dash or slash
const STATES = 'AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC'
const STATE_CODE = new RegExp(`[,/–-]\\s*(?:${STATES})\\b`)

// Places outside the US. On a remote job they mean "not open to the US" unless the US is named too.
const ELSEWHERE = /\b(?:EU|EMEA|APAC|LATAM|Europe|European|UK|United Kingdom|England|London|Ireland|Germany|Berlin|Munich|France|Paris|Spain|Portugal|Netherlands|Amsterdam|Switzerland|Zurich|Poland|Sweden|Stockholm|Denmark|Norway|Finland|Estonia|Czech|Austria|Italy|Israel|India|Bangalore|Bengaluru|Pakistan|Singapore|Japan|Tokyo|Korea|China|Australia|Sydney|New Zealand|Brazil|Argentina|Mexico|Africa|Nigeria|Kenya|Armenia|Yerevan|Ukraine|Turkey|Dubai|UAE|Canada|Toronto|Vancouver|Montreal)\b/i

export function inUnitedStates(job: HNJob): boolean {
  const { header } = job
  if (US_WORDS.test(header) || US_WORDS_ANY_CASE.test(header) || US_CITIES.test(header)) return true
  const elsewhere = ELSEWHERE.test(header)
  // Some state codes are also country codes ("Berlin, DE", "Toronto, CA"), so only trust one with no foreign place beside it
  if (STATE_CODE.test(header) && !elsewhere) return true
  // Remote with no place named counts: most HN remote posts hire in the US, and hiding them would hide good jobs
  return job.remote && !elsewhere
}
