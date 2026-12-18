import { useEffect, useRef } from 'react'
import type { MouseEvent } from 'react'
import { Banknote, Briefcase, CircleCheck, ExternalLink, Eye, Mail, MapPin, ThumbsDown } from 'lucide-react'
import { snippetAround, splitByMatches } from '../hn/filters'
import { allText } from '../hn/duplicates'
import type { JobStatus } from '../hn/filters'
import type { HNJob } from '../hn/types'
import { Chip, Highlight, muted, surface } from './ui'
import { cardTitles, gmailComposeUrl, shortDate, workTypeLabel } from './format'

const MAX_CHIPS = 4

export function JobMeta({ job }: { job: HNJob }) {
  const workType = workTypeLabel(job)
  if (!job.location && !workType && !job.salary) return null
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${muted}`}>
      {job.location && <span className="flex items-center gap-1.5 min-w-0"><MapPin size={13} className="shrink-0" /><span className="truncate">{job.location}</span></span>}
      {workType && <span className="flex items-center gap-1.5"><Briefcase size={13} />{workType}</span>}
      {job.salary && <span className="flex items-center gap-1.5 font-mono"><Banknote size={13} />{job.salary}</span>}
    </div>
  )
}

// Buttons inside a clickable card mustn't also open the drawer
const stop = (e: MouseEvent) => e.stopPropagation()

interface CardProps {
  job: HNJob
  selected: boolean
  isNew: boolean
  status: JobStatus | undefined
  highlight: RegExp | null
  onOpen: () => void
  onToggleSeen: () => void
  onToggleApplied: () => void
  onToggleNotInterested: () => void
}

function JobCard({ job, selected, isNew, status, highlight, onOpen, onToggleSeen, onToggleApplied, onToggleNotInterested }: CardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const email = job.emails[0]
  const titles = cardTitles(job)
  // If the match isn't in the title, show where it is in the post
  const matchInTitles = highlight !== null && splitByMatches(`${titles.title}\n${titles.subtitle}`, highlight).some(part => part.match)
  const snippet = matchInTitles ? null : snippetAround(allText(job), highlight)

  // Keyboard focus follows the selection (so Enter opens the card j/k landed on) and keeps it in view
  useEffect(() => {
    if (!selected) return
    ref.current?.focus({ preventScroll: true })
    ref.current?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  return (
    <div
      ref={ref}
      data-job-id={job.id}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={e => e.key === 'Enter' && e.target === e.currentTarget && onOpen()}
      className={`group cursor-pointer rounded-xl border p-5 flex flex-col gap-3 outline-none transition-[border-color,box-shadow,opacity] ${
        status === 'not-interested' && !selected ? 'opacity-55 hover:opacity-100' : ''
      } ${
        selected
          ? 'border-brand ring-1 ring-brand bg-white dark:bg-zinc-900'
          : `${surface} hover:border-zinc-300 dark:hover:border-zinc-700 hover:shadow-sm focus-visible:border-brand`
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold truncate"><Highlight text={titles.title} pattern={highlight} /></h3>
          <p className={`text-sm line-clamp-1 ${job.company ? 'text-zinc-600 dark:text-zinc-300' : `italic ${muted}`}`}><Highlight text={titles.subtitle} pattern={highlight} /></p>
        </div>
        <span className={`shrink-0 flex items-center gap-1.5 font-mono text-xs ${muted}`}>
          {isNew && <span title="New since your last visit" className="size-2 rounded-full bg-brand-accent" />}
          {job.morePosts.length > 0 && (
            <span title={`${job.company} posted ${job.morePosts.length + 1} times in this thread — all shown when you open it`}>
              {job.morePosts.length + 1} posts ·
            </span>
          )}
          {shortDate(job.postedAt)}
        </span>
      </div>

      <JobMeta job={job} />

      {snippet && (
        <p className={`text-xs leading-relaxed line-clamp-2 ${muted}`}>
          <Highlight text={snippet} pattern={highlight} />
        </p>
      )}

      {job.tech.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {job.tech.slice(0, MAX_CHIPS).map(t => <Chip key={t}>{t}</Chip>)}
          {job.tech.length > MAX_CHIPS && <span className={`text-xs self-center ${muted}`}>+{job.tech.length - MAX_CHIPS}</span>}
        </div>
      )}

      <div className="mt-auto pt-1 flex items-center gap-2">
        {email ? (
          <a
            href={gmailComposeUrl(job, email)}
            target="_blank"
            rel="noreferrer"
            onClick={stop}
            title={`Email ${email} in Gmail`}
            className="inline-flex items-center gap-2 h-8 px-3 rounded-lg bg-brand text-brand-fg text-sm font-medium hover:bg-brand-hover transition-colors"
          >
            <Mail size={15} /> Email to apply
          </a>
        ) : job.careerLink && (
          <a
            href={job.careerLink}
            target="_blank"
            rel="noreferrer"
            onClick={stop}
            className="inline-flex items-center gap-2 h-8 px-3 rounded-lg bg-brand text-brand-fg text-sm font-medium hover:bg-brand-hover transition-colors"
          >
            Apply on site <ExternalLink size={14} />
          </a>
        )}

        <div className="ml-auto flex gap-1.5">
          {/* Icon only: the card has no room for a third label. The title and aria-label name it. */}
          <button
            onClick={e => { stop(e); onToggleNotInterested() }}
            title={status === 'not-interested' ? 'Undo not interested' : 'Not interested'}
            aria-label={status === 'not-interested' ? 'Undo not interested' : 'Not interested'}
            aria-pressed={status === 'not-interested'}
            className={`cursor-pointer grid place-items-center size-8 rounded-lg border transition-colors ${
              status === 'not-interested'
                ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300'
                : `border-zinc-200 dark:border-zinc-800 ${muted} hover:text-zinc-900 dark:hover:text-zinc-100 hover:border-zinc-400`
            }`}
          >
            <ThumbsDown size={14} />
          </button>
          <button
            onClick={e => { stop(e); onToggleSeen() }}
            title={status === 'seen' ? 'Mark as not seen' : 'Mark as seen'}
            className={`cursor-pointer inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors ${
              status === 'seen'
                ? 'bg-zinc-100 dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700'
                : `border-zinc-200 dark:border-zinc-800 ${muted} hover:text-zinc-900 dark:hover:text-zinc-100 hover:border-zinc-400`
            }`}
          >
            <Eye size={14} /> Seen
          </button>
          <button
            onClick={e => { stop(e); onToggleApplied() }}
            title={status === 'applied' ? 'Undo applied' : 'Mark as applied'}
            className={`cursor-pointer inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border text-xs font-medium transition-colors ${
              status === 'applied'
                ? 'bg-brand-soft border-brand-line text-brand-text'
                : `border-zinc-200 dark:border-zinc-800 ${muted} hover:text-zinc-900 dark:hover:text-zinc-100 hover:border-zinc-400`
            }`}
          >
            <CircleCheck size={14} /> Applied
          </button>
        </div>
      </div>
    </div>
  )
}

export function JobGridSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className={`${surface} rounded-xl p-5 flex flex-col gap-3 animate-pulse`}>
          <div className="h-4 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-3 w-2/3 rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="flex gap-2">
            <div className="h-5 w-14 rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-5 w-16 rounded bg-zinc-100 dark:bg-zinc-800" />
          </div>
          <div className="h-8 w-32 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
        </div>
      ))}
    </div>
  )
}

interface Props {
  jobs: HNJob[]
  selectedId: number | undefined
  isNew: (job: HNJob) => boolean
  statusOf: (job: HNJob) => JobStatus | undefined
  highlight: RegExp | null
  onOpen: (id: number) => void
  onToggleStatus: (job: HNJob, status: JobStatus) => void
}

function JobGrid({ jobs, selectedId, isNew, statusOf, highlight, onOpen, onToggleStatus }: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {jobs.map(job => (
        <JobCard
          key={job.id}
          job={job}
          selected={job.id === selectedId}
          isNew={isNew(job)}
          status={statusOf(job)}
          highlight={highlight}
          onOpen={() => onOpen(job.id)}
          onToggleSeen={() => onToggleStatus(job, 'seen')}
          onToggleApplied={() => onToggleStatus(job, 'applied')}
          onToggleNotInterested={() => onToggleStatus(job, 'not-interested')}
        />
      ))}
    </div>
  )
}

export default JobGrid
