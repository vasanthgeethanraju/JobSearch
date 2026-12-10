export interface HNThread {
  id: number
  title: string
  createdAt: string
}

// Another post from the same company in the same thread
export interface HNPost {
  id: number
  author: string
  postedAt: string
  hnUrl: string
  text: string
}

export interface HNJob {
  id: number
  author: string
  postedAt: string
  hnUrl: string
  header: string          // first line, e.g. "Acme | Senior Frontend Engineer | NYC | REMOTE"
  headerParts: string[]   // header split on "|"
  company: string | null  // null when the post doesn't clearly name the company
  roles: string[]         // header parts that look like job titles
  remote: boolean
  onsite: boolean
  hybrid: boolean
  emails: string[]
  links: string[]
  careerLink: string | null // best guess at the apply / careers page
  location: string | null   // e.g. "San Francisco, CA (Hybrid)" — from the header
  salary: string | null     // e.g. "$160K – $200K"
  tech: string[]            // known technologies, in the order the post mentions them
  text: string            // full post as plain text
  morePosts: HNPost[]     // the company's other posts in this thread, merged into this card (see duplicates.ts)
}
