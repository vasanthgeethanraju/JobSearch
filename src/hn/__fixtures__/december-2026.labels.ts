// Hand-checked answers for the posts in december-2026.posts.ts, written by reading each raw post,
// not by copying the parser's output. accuracy.test.ts compares the parser against these.
//
// location: a word the shown location must contain (case-insensitive), or null if the post names no place.
// salary:   the range as the app should display it, or null if the post gives no single range.
// remote:   whether the job can be done remotely, judged from the whole post.

export interface Label {
  id: number
  isJob: boolean // false = not a job post (e.g. a moderator note); the parser should drop it
  company?: string
  emails?: string[]
  location?: string | null
  salary?: string | null
  remote?: boolean
  note?: string
}

export const labels: Label[] = [
  { id: 50716612, isJob: true, company: 'Tasig', emails: ['engineers@tasig.ai'], location: 'US', salary: null, remote: true,
    note: 'email written as engineers \\[at\\] tasig.ai, with escaped brackets' },
  { id: 50716680, isJob: true, company: 'Pensa', emails: ['alex@pensatechnologies.com'], location: 'San Francisco', salary: null, remote: false },
  { id: 50716965, isJob: true, company: 'Mesmer (YC P25)', emails: [], location: 'Berlin', salary: '€100K – €140K', remote: false },
  { id: 50717068, isJob: true, company: 'ClearWatt', emails: [], location: 'London', salary: '£40K – £60K', remote: false },
  { id: 50717496, isJob: true, company: 'Klara Systems', emails: [], location: 'EST', salary: null, remote: true,
    note: 'the role is on its own first line; the "Company | … | Remote" header is the second line' },
  { id: 50717876, isJob: true, company: 'TrueBiz (YC S22)', emails: [], location: 'US', salary: '$180K – $210K', remote: true },
  { id: 50718432, isJob: true, company: 'Namespace', emails: [], location: 'San Francisco', salary: null, remote: true },
  { id: 50718897, isJob: true, company: 'Distru', emails: [], location: 'Americas', salary: null, remote: true },
  { id: 50720459, isJob: true, company: 'PostHog', emails: [], location: 'remote', salary: null, remote: true,
    note: '"REMOTE (all remote)" — no place, so showing the remote text is right' },
  { id: 50721824, isJob: true, company: 'Radar Labs', emails: ['tim@radar.com'], location: 'US', salary: null, remote: true },
  { id: 50722965, isJob: true, company: 'Sluicebox', emails: ['talent@sluicebox.ai'], location: 'US', salary: null, remote: true },
  { id: 50723810, isJob: true, company: 'Microcom', emails: ['careers@microcom.ca'], location: 'India', salary: '₹12 – ₹22 LPA', remote: true,
    note: 'Indian salary in lakhs per annum' },
  { id: 50724935, isJob: true, company: 'MONUMENTAL', emails: [], location: 'Amsterdam', salary: null, remote: false },
  { id: 50726835, isJob: true, company: 'Grafana Labs', emails: [], location: 'US', salary: null, remote: true },
  { id: 50728576, isJob: true, company: 'Tapelark', emails: ['support@tapelark.com'], location: 'worldwide', salary: null, remote: true,
    note: 'the role field ("Growth hackers / affiliates") has no usual job-title word' },
  { id: 50729452, isJob: true, company: 'Ajax', emails: ['mernaahmedemara13@gmail.com'], location: 'NYC', salary: '$210K – $270K', remote: false,
    note: 'header leads with the role' },
  { id: 50733378, isJob: false, note: 'moderator note about the thread, not a job' },
  { id: 50734621, isJob: true, company: 'Rangeview', emails: [], location: 'El Segundo', salary: '$85K – $145K', remote: false },
  { id: 50735329, isJob: true, company: '46elks', emails: ['johannes@46elks.com'], location: 'Uppsala', salary: null, remote: false },
  { id: 50737149, isJob: true, company: 'CLASSIC.COM', emails: ['jobs-backend@classic.com', 'jobs-elixir@classic.com'], location: 'US', salary: null, remote: true,
    note: 'two addresses written as (jobs-backend||jobs-elixir)@classic.com' },
  { id: 50738834, isJob: true, company: 'Artificial Analysis', emails: [], location: 'San Francisco', salary: null, remote: false },
  { id: 50740289, isJob: true, company: 'Artificial Analysis', emails: [], location: 'San Francisco', salary: null, remote: false },
  { id: 50742494, isJob: true, company: 'LINKIT', emails: [], location: 'Utrecht', salary: null, remote: false },
  { id: 50745014, isJob: true, company: 'Tandem Health', emails: ['john.moberg@tandemhealth.ai'], location: 'Stockholm', salary: null, remote: false },
  { id: 50748914, isJob: true, company: 'Somana', emails: [], location: 'NYC', salary: null, remote: false,
    note: 'location and job type share one field: "ONSITE (NYC+SF) Full-time"' },
  { id: 50753328, isJob: true, company: 'Nova Credit', emails: [], location: 'US', salary: null, remote: true },
  { id: 50757835, isJob: true, company: 'Axion Lab', emails: [], location: 'Europe', salary: null, remote: true },
  { id: 50766939, isJob: true, company: 'Braid Technologies', emails: ['tim@braidfi.com'], location: 'US', salary: '$110K – $135K', remote: true },
  { id: 50783625, isJob: true, company: 'REX', emails: [], location: 'Frankfurt', salary: '€90K – €105K', remote: true,
    note: 'salary written with the currency after the number: "90k € to 105k €"' },
  { id: 50797863, isJob: true, company: 'ZYAKU LLC', emails: ['careers.armenia@zyaku.com'], location: 'Yerevan', salary: null, remote: false,
    note: 'monthly salaries per role (AMD), no single range' },
  { id: 50800554, isJob: true, company: 'Veridue', emails: [], location: 'London', salary: null, remote: false },
  { id: 50806211, isJob: true, company: 'N26 SE', emails: ['dmitrii.sergeev@n26.com'], location: 'Berlin', salary: null, remote: false },
  { id: 50813488, isJob: true, company: 'TransCore', emails: [], location: 'Atlanta', salary: null, remote: false },
]
