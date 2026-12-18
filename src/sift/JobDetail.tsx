import { Building2, Check, CircleCheck, Clock, Copy, ExternalLink, Eye, Mail, ThumbsDown, X } from 'lucide-react'
import type { StatusEntry } from './statuses'
import type { HNJob } from '../hn/types'
import { JobMeta } from './JobGrid'
import { Chip, Highlight, Kbd, muted, primaryButton, secondaryButton } from './ui'
import { NO_COMPANY, gmailComposeUrl, hostname, roleLabel, shortDate } from './format'

// Copy is the main action; Gmail opens a pre-filled compose window
function EmailButton({ job, email, copied, onCopy }: { job: HNJob; email: string; copied: boolean; onCopy: () => void }) {
  return (
    <div className="inline-flex rounded-lg overflow-hidden bg-brand text-brand-fg text-sm font-medium max-w-full">
      <button onClick={onCopy} title="Copy email" className="cursor-pointer flex items-center gap-2 h-9 px-3 min-w-0 hover:bg-brand-hover transition-colors">
        {copied ? <Check size={16} className="shrink-0" /> : <Copy size={16} className="shrink-0" />}
        <span className="truncate">{copied ? 'Copied!' : email}</span>
      </button>
      <a
        href={gmailComposeUrl(job, email)}
        target="_blank"
        rel="noreferrer"
        title="Open in Gmail"
        className="flex items-center gap-1.5 h-9 px-3 border-l border-brand-fg/25 hover:bg-brand-hover transition-colors shrink-0"
      >
        <Mail size={16} /> Gmail
      </a>
    </div>
  )
}

interface Props {
  job: HNJob
  status: StatusEntry | undefined
  copiedEmail: string | null
  highlight: RegExp | null
  onCopy: (email: string) => void
  onToggleSeen: () => void
  onToggleApplied: () => void
  onToggleNotInterested: () => void
  onClose: () => void
}

function JobDetail({ job, status, copiedEmail, highlight, onCopy, onToggleSeen, onToggleApplied, onToggleNotInterested, onClose }: Props) {
  const [primaryEmail, ...otherEmails] = job.emails
  const applied = status?.status === 'applied'
  const seen = status?.status === 'seen'
  const notInterested = status?.status === 'not-interested'

  return (
    <article className="min-h-full flex flex-col">
      <div className="p-5 sm:p-6 flex flex-col gap-4 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className={`flex items-center gap-1.5 text-sm ${muted}`}>
              <Building2 size={14} className="shrink-0" />
              <span className={`truncate ${job.company ? '' : 'italic'}`}>{job.company ?? NO_COMPANY}</span>
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">{job.roles.length > 1 ? job.roles.join(' · ') : roleLabel(job)}</h2>
          </div>
          <div className="shrink-0 flex items-center gap-1">
            <a
              href={job.hnUrl}
              target="_blank"
              rel="noreferrer"
              title="View on Hacker News"
              className={`flex items-center gap-1 h-8 px-2 rounded-md text-xs ${muted} hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100`}
            >
              HN <ExternalLink size={12} />
            </a>
            <button
              onClick={onClose}
              title="Close (Esc)"
              className={`cursor-pointer grid place-items-center size-8 rounded-md ${muted} hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-zinc-100`}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <JobMeta job={job} />
          <p className={`flex items-center gap-1.5 text-xs ${muted}`}>
            <Clock size={13} /> Posted {shortDate(job.postedAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {primaryEmail && (
            <EmailButton job={job} email={primaryEmail} copied={copiedEmail === primaryEmail} onCopy={() => onCopy(primaryEmail)} />
          )}
          {job.careerLink && (
            <a
              href={job.careerLink}
              target="_blank"
              rel="noreferrer"
              className={primaryEmail ? secondaryButton : primaryButton}
            >
              {hostname(job.careerLink)} <ExternalLink size={14} />
            </a>
          )}

          <div className="flex flex-wrap gap-2 sm:ml-auto">
            <button
              onClick={onToggleNotInterested}
              title={notInterested ? 'Undo not interested' : 'Hide this job from New'}
              aria-pressed={notInterested}
              className={`${secondaryButton} ${notInterested ? 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300' : ''}`}
            >
              <ThumbsDown size={16} /> Not interested
            </button>
            <button
              onClick={onToggleSeen}
              title={seen ? 'Mark as not seen' : 'Mark as seen'}
              className={`${secondaryButton} ${seen ? 'bg-zinc-100 dark:bg-zinc-800' : ''}`}
            >
              <Eye size={16} /> {seen ? 'Seen' : 'Mark seen'}
            </button>
            <button
              onClick={onToggleApplied}
              title={applied ? 'Undo applied' : 'Mark as applied'}
              className={applied
                ? 'cursor-pointer inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-brand-soft text-brand-text text-sm font-medium border border-brand-line'
                : secondaryButton}
            >
              <CircleCheck size={16} />
              {applied ? `Applied${status?.at ? ` ${shortDate(status.at)}` : ''}` : 'Mark applied'}
            </button>
          </div>
        </div>

        {otherEmails.length > 0 && (
          <p className={`text-xs ${muted}`}>
            Also:{' '}
            {otherEmails.map((email, i) => (
              <span key={email}>
                {i > 0 && ', '}
                <button onClick={() => onCopy(email)} title="Copy" className="cursor-pointer underline underline-offset-2 hover:text-zinc-900 dark:hover:text-zinc-100">
                  {copiedEmail === email ? 'Copied!' : email}
                </button>
              </span>
            ))}
          </p>
        )}
      </div>

      <div className="p-5 sm:p-6 flex flex-col gap-5">
        {job.tech.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {job.tech.map(t => <Chip key={t}>{t}</Chip>)}
          </div>
        )}

        <div className="whitespace-pre-line text-sm leading-relaxed text-zinc-700 dark:text-zinc-300 break-words">
          <Highlight text={job.text} pattern={highlight} />
        </div>

        {job.morePosts.map(post => (
          <section key={post.id} className="flex flex-col gap-2 border-t border-zinc-200 dark:border-zinc-800 pt-5">
            <h3 className={`flex flex-wrap items-center gap-x-2 text-xs font-medium uppercase tracking-wide ${muted}`}>
              Also posted by {post.author || 'someone'} · {shortDate(post.postedAt)}
              <a href={post.hnUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 normal-case tracking-normal hover:text-zinc-900 dark:hover:text-zinc-100">
                HN <ExternalLink size={11} />
              </a>
            </h3>
            <div className="whitespace-pre-line text-sm leading-relaxed text-zinc-700 dark:text-zinc-300 break-words">
              <Highlight text={post.text} pattern={highlight} />
            </div>
          </section>
        ))}

        {job.links.length > 0 && (
          <section className="flex flex-col gap-1.5">
            <h3 className={`text-xs font-medium uppercase tracking-wide ${muted}`}>Links in this post</h3>
            {job.links.map(link => (
              <a key={link} href={link} target="_blank" rel="noreferrer" className="text-sm text-brand-text hover:underline truncate">
                {link.replace(/^https?:\/\/(www\.)?/, '')}
              </a>
            ))}
          </section>
        )}
      </div>

      <footer className={`hidden lg:flex flex-wrap gap-x-4 gap-y-1 mt-auto px-6 py-3 border-t border-zinc-200 dark:border-zinc-800 text-xs ${muted}`}>
        <span><Kbd>j</Kbd> <Kbd>k</Kbd> next / prev</span>
        <span><Kbd>esc</Kbd> close</span>
        <span><Kbd>c</Kbd> copy email</span>
        <span><Kbd>s</Kbd> seen</span>
        <span><Kbd>a</Kbd> applied</span>
        <span><Kbd>x</Kbd> not interested</span>
        <span><Kbd>/</Kbd> search</span>
      </footer>
    </article>
  )
}

export default JobDetail
