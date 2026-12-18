import { useState } from 'react'
import type { ReactNode } from 'react'
import { BellRing, ClipboardList, Copy, Check, Download, ExternalLink, FlaskConical, Mail, MailCheck, Trash2, UserRoundCheck } from 'lucide-react'
import { useStoredState } from '../hn/useStoredState'
import { STATUS_KEY, initialStatuses, needsFollowUp } from './statuses'
import type { JobSnapshot, Stage, StatusEntry } from './statuses'
import Header from './Header'
import Footer from './Footer'
import { NO_COMPANY, daysSince, hostname, relativeDays, shortDate } from './format'
import { Toggle, input, muted, secondaryButton, surface } from './ui'
import { toCsv } from './csv'
import { sampleStatuses } from './sampleApplications'

const STAGES: { id: Stage; label: string; dot: string }[] = [
  { id: 'applied', label: 'Applied', dot: 'bg-zinc-400' },
  { id: 'replied', label: 'Replied', dot: 'bg-sky-500' },
  { id: 'interviewing', label: 'Interviewing', dot: 'bg-brand-accent' },
  { id: 'offer', label: 'Offer', dot: 'bg-emerald-500' },
  { id: 'rejected', label: 'Rejected', dot: 'bg-rose-500' },
]

type Filter = 'all' | 'follow-up' | Stage

interface Application {
  id: number
  at: string
  stage: Stage
  notes: string
  linkedinAt?: string
  followedUpAt?: string
  job: JobSnapshot | undefined // missing for jobs applied to before details were saved, until their thread is opened
}

function followUpUrl(job: JobSnapshot): string {
  const subject = `Following up: ${job.role}${job.company ? ` at ${job.company}` : ''}`
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(job.email ?? '')}&su=${encodeURIComponent(subject)}`
}

function downloadCsv(apps: Application[]) {
  const header = ['Company', 'Role', 'Stage', 'Applied', 'LinkedIn', 'Followed up', 'Email', 'Location', 'Salary', 'Posting', 'Notes']
  const day = (iso?: string) => iso ? iso.slice(0, 10) : ''
  const rows = apps.map(app => [
    app.job?.company ?? '', app.job?.role ?? '', app.stage, day(app.at), day(app.linkedinAt), day(app.followedUpAt),
    app.job?.email ?? '', app.job?.location ?? '', app.job?.salary ?? '',
    app.job?.hnUrl ?? `https://news.ycombinator.com/item?id=${app.id}`, app.notes,
  ])
  const csv = toCsv([header, ...rows])
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  link.download = `applications-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(link.href)
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className={`${surface} rounded-xl px-4 py-3`}>
      <p className={`text-xs ${muted}`}>{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      {hint && <p className={`text-xs ${muted}`}>{hint}</p>}
    </div>
  )
}

interface RowProps {
  app: Application
  onStage: (stage: Stage) => void
  onNotes: (notes: string) => void
  onOutreach: (patch: Pick<StatusEntry, 'linkedinAt' | 'followedUpAt'>) => void
  onRemove: () => void
}

// A checkbox that remembers when it was ticked, e.g. "Messaged on LinkedIn · Dec 12"
function OutreachCheck({ icon, label, at, onChange }: { icon: ReactNode; label: string; at: string | undefined; onChange: (at: string | undefined) => void }) {
  return (
    <label className={`cursor-pointer inline-flex items-center gap-2 h-8 px-3 rounded-lg border text-sm transition-colors ${
      at
        ? 'bg-brand-soft border-brand-line text-brand-text'
        : `border-zinc-200 dark:border-zinc-800 ${muted} hover:text-zinc-900 dark:hover:text-zinc-100 hover:border-zinc-400`
    }`}>
      <input
        type="checkbox"
        checked={!!at}
        onChange={e => onChange(e.target.checked ? new Date().toISOString() : undefined)}
        className="size-3.5 accent-brand cursor-pointer"
      />
      {icon}
      {label}
      {at && <span className="text-xs opacity-80">· {shortDate(at)}</span>}
    </label>
  )
}

function ApplicationRow({ app, onStage, onNotes, onOutreach, onRemove }: RowProps) {
  const [copied, setCopied] = useState(false)
  const { job } = app
  const days = daysSince(app.at)
  const stage = STAGES.find(s => s.id === app.stage)!

  async function copy(email: string) {
    try {
      await navigator.clipboard.writeText(email)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard blocked — the address is still visible in the title
    }
  }

  return (
    <div className={`${surface} rounded-xl p-4 sm:p-5 flex flex-col gap-3`}>
      <div className="flex flex-col sm:flex-row sm:items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold">{job ? (job.company ?? NO_COMPANY) : `HN post #${app.id}`}</h3>
            {needsFollowUp(app) && (
              <span className="inline-flex items-center gap-1 h-5 px-2 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 text-xs font-medium">
                <BellRing size={12} /> Follow up
              </span>
            )}
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            {job?.role ?? 'Open this job’s month on the Jobs page to load its details'}
          </p>
          <p className={`mt-1 text-xs ${muted}`}>
            {app.at ? `Applied ${shortDate(app.at)} · ${relativeDays(days!)}` : 'Applied (date not recorded)'}
            {job?.month && ` · ${job.month}`}
            {job?.location && ` · ${job.location}`}
            {job?.salary && ` · ${job.salary}`}
          </p>
        </div>

        <label className="relative shrink-0">
          <span className={`absolute left-3 top-1/2 -translate-y-1/2 size-2 rounded-full ${stage.dot}`} />
          <select
            value={app.stage}
            onChange={e => onStage(e.target.value as Stage)}
            className={`${input} cursor-pointer pl-7 w-full sm:w-40`}
          >
            {STAGES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
      </div>

      <textarea
        value={app.notes}
        onChange={e => onNotes(e.target.value)}
        rows={app.notes ? 2 : 1}
        placeholder="Notes — who replied, next steps, interview dates…"
        className={`${input} h-auto py-2 resize-y`}
      />

      <div className="flex flex-wrap items-center gap-2">
        <OutreachCheck
          icon={<UserRoundCheck size={14} />}
          label="Messaged on LinkedIn"
          at={app.linkedinAt}
          onChange={linkedinAt => onOutreach({ linkedinAt })}
        />
        <OutreachCheck
          icon={<MailCheck size={14} />}
          label="Follow-up sent"
          at={app.followedUpAt}
          onChange={followedUpAt => onOutreach({ followedUpAt })}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {job?.email && (
          <>
            <button onClick={() => copy(job.email!)} title={job.email} className={secondaryButton}>
              {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied!' : 'Copy email'}
            </button>
            {needsFollowUp(app) && (
              <a href={followUpUrl(job)} target="_blank" rel="noreferrer" className={secondaryButton}>
                <Mail size={15} /> Write follow-up
              </a>
            )}
          </>
        )}
        {job?.careerLink && (
          <a href={job.careerLink} target="_blank" rel="noreferrer" className={secondaryButton}>
            {hostname(job.careerLink)} <ExternalLink size={14} />
          </a>
        )}
        {job?.hnUrl !== '' && ( // sample applications have no HN post
          <a
            href={job?.hnUrl ?? `https://news.ycombinator.com/item?id=${app.id}`}
            target="_blank"
            rel="noreferrer"
            className={secondaryButton}
          >
            HN post <ExternalLink size={14} />
          </a>
        )}
        <button
          onClick={onRemove}
          title="Remove from tracker"
          className={`cursor-pointer ml-auto grid place-items-center size-9 rounded-lg ${muted} hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10`}
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  )
}

function Tracker() {
  const [saved, setSaved] = useStoredState<Record<number, StatusEntry>>(STATUS_KEY, initialStatuses())
  const [filter, setFilter] = useState<Filter>('all')
  // Sample mode shows made-up applications kept only in memory, so trying the tracker never touches your own.
  // /tracker?sample=1 opens it directly (linked from the README).
  const [sampleOn, setSampleOn] = useState(() => new URLSearchParams(window.location.search).has('sample'))
  const [sample, setSample] = useState(() => sampleStatuses())
  const statuses = sampleOn ? sample : saved
  const setStatuses = sampleOn ? setSample : setSaved

  function showSample(on: boolean) {
    setSampleOn(on)
    setFilter('all')
    if (on) setSample(sampleStatuses()) // start fresh each time
    history.replaceState(history.state, '', on ? '/tracker?sample=1' : '/tracker')
  }

  const apps: Application[] = Object.entries(statuses)
    .filter(([, entry]) => entry.status === 'applied')
    .map(([id, entry]) => ({
      id: Number(id), at: entry.at, stage: entry.stage ?? 'applied', notes: entry.notes ?? '',
      linkedinAt: entry.linkedinAt, followedUpAt: entry.followedUpAt, job: entry.job,
    }))
    .sort((a, b) => b.at.localeCompare(a.at))

  const count = (f: Filter) => apps.filter(app => f === 'all' || (f === 'follow-up' ? needsFollowUp(app) : app.stage === f)).length
  const shown = apps.filter(app => filter === 'all' || (filter === 'follow-up' ? needsFollowUp(app) : app.stage === filter))
  const heardBack = apps.filter(app => app.stage !== 'applied').length
  const responseRate = apps.length ? Math.round((heardBack / apps.length) * 100) : 0

  function update(id: number, patch: Partial<StatusEntry>) {
    setStatuses(prev => ({ ...prev, [id]: { ...prev[id], ...patch } }))
  }

  function remove(app: Application) {
    if (!window.confirm(`Remove ${app.job?.company ?? 'this application'} from your tracker? Its notes and outreach will be deleted.`)) return
    setStatuses(prev => {
      const next = { ...prev }
      delete next[app.id]
      return next
    })
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <Header active="tracker" appliedCount={apps.length} />

      <main className="mx-auto max-w-5xl px-4 py-6 sm:py-8 flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Applications</h1>
            <p className={`mt-1 text-sm ${muted}`}>Everything you’ve marked as applied, from every month.</p>
          </div>
          {apps.length > 0 && (
            <button onClick={() => downloadCsv(apps)} className={secondaryButton}>
              <Download size={15} /> Export CSV
            </button>
          )}
        </div>

        {sampleOn && (
          <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-brand-line bg-brand-soft px-4 py-3 text-sm text-brand-text">
            <FlaskConical size={16} className="shrink-0" />
            <p className="flex-1 min-w-48">
              <span className="font-medium">Sample data.</span> A made-up job search a few weeks in. Change stages and notes to try it; nothing is saved.
            </p>
            <button onClick={() => showSample(false)} className="cursor-pointer font-medium underline underline-offset-2 hover:no-underline">
              Back to my applications
            </button>
          </div>
        )}

        {apps.length === 0 ? (
          <div className={`${surface} rounded-xl p-10 flex flex-col items-center gap-2 text-center`}>
            <ClipboardList size={28} className={muted} />
            <p className="font-medium">No applications yet</p>
            <p className={`text-sm ${muted}`}>
              Mark a job as <span className="font-medium text-zinc-900 dark:text-zinc-100">Applied</span> on the{' '}
              <a href="/" className="text-brand-text hover:underline">Jobs page</a> and it shows up here.
            </p>
            {!sampleOn && (
              <button onClick={() => showSample(true)} className={`${secondaryButton} mt-3`}>
                <FlaskConical size={15} /> Try it with sample data
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat label="Applications" value={apps.length} />
              <Stat label="Response rate" value={`${responseRate}%`} hint={`${heardBack} heard back`} />
              <Stat label="Interviewing" value={count('interviewing')} />
              <Stat label="Offers" value={count('offer')} />
            </div>

            <div className="flex flex-wrap gap-2">
              <Toggle active={filter === 'all'} onClick={() => setFilter('all')}>All · {apps.length}</Toggle>
              {/* Hidden when nothing needs it, but kept while selected so ticking "Follow-up sent" doesn't strand you */}
              {(count('follow-up') > 0 || filter === 'follow-up') && (
                <Toggle active={filter === 'follow-up'} onClick={() => setFilter('follow-up')}>Follow up · {count('follow-up')}</Toggle>
              )}
              {STAGES.map(s => (
                <Toggle key={s.id} active={filter === s.id} onClick={() => setFilter(s.id)}>
                  {s.label} · {count(s.id)}
                </Toggle>
              ))}
            </div>

            <div className="flex flex-col gap-3">
              {shown.map(app => (
                <ApplicationRow
                  key={app.id}
                  app={app}
                  onStage={stage => update(app.id, { stage })}
                  onNotes={notes => update(app.id, { notes })}
                  onOutreach={patch => update(app.id, patch)}
                  onRemove={() => remove(app)}
                />
              ))}
              {shown.length === 0 && (
                <p className={`text-sm ${muted}`}>
                  {filter === 'follow-up' ? 'All caught up: every quiet application has a follow-up.' : 'Nothing in this stage.'}
                </p>
              )}
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default Tracker
