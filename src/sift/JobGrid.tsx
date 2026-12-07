import { useEffect, useRef } from 'react'
import type { MouseEvent } from 'react'
import { Banknote, Briefcase, CircleCheck, ExternalLink, Eye, Mail, MapPin } from 'lucide-react'
import type { JobStatus } from '../hn/filters'
import type { HNJob } from '../hn/types'
import { Chip, muted, surface } from './ui'
import { gmailComposeUrl, roleLabel, shortDate, workTypeLabel } from './format'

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
  onOpen: () => void
  onToggleSeen: () => void
  onToggleApplied: () => void
}

function JobCard({ job, selected, isNew, status, onOpen, onToggleSeen, onToggleApplied }: CardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const email = job.emails[0]

  // Keyboard focus follows the selection (so Enter opens the card j/k landed on) and keeps it in view
  useEffect(() => {
    if (!selected) return
    ref.current?.focus({ preventScroll: true })
    ref.current?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={e => e.key === 'Enter' && e.target === e.currentTarget && onOpen()}
      className={`group cursor-pointer rounded-xl border p-5 flex flex-col gap-3 outline-none transition-[border-color,box-shadow] ${
        selected
          ? 'border-indigo-500 ring-1 ring-indigo-500 bg-white dark:bg-zinc-900'
          : `${surface} hover:border-zinc-300 dark:hover:border-zinc-700 hover:shadow-sm focus-visible:border-indigo-500`
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold truncate">{job.company}</h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-300 line-clamp-1">{roleLabel(job)}</p>
        </div>
        <span className={`shrink-0 flex items-center gap-1.5 font-mono text-xs ${muted}`}>
          {isNew && <span title="New since your last visit" className="size-2 rounded-full bg-indigo-500" />}
          {shortDate(job.postedAt)}
        </span>
      </div>

      <JobMeta job={job} />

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
            className="inline-flex items-center gap-2 h-8 px-3 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 transition-colors"
          >
            <Mail size={15} /> Email to apply
          </a>
        ) : job.careerLink && (
          <a
            href={job.careerLink}
            target="_blank"
            rel="noreferrer"
            onClick={stop}
            className="inline-flex items-center gap-2 h-8 px-3 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500 transition-colors"
          >
            Apply on site <ExternalLink size={14} />
          </a>
        )}

        <div className="ml-auto flex gap-1.5">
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
                ? 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300'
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
  onOpen: (id: number) => void
  onToggleStatus: (job: HNJob, status: JobStatus) => void
}

function JobGrid({ jobs, selectedId, isNew, statusOf, onOpen, onToggleStatus }: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {jobs.map(job => (
        <JobCard
          key={job.id}
          job={job}
          selected={job.id === selectedId}
          isNew={isNew(job)}
          status={statusOf(job)}
          onOpen={() => onOpen(job.id)}
          onToggleSeen={() => onToggleStatus(job, 'seen')}
          onToggleApplied={() => onToggleStatus(job, 'applied')}
        />
      ))}
    </div>
  )
}

export default JobGrid
