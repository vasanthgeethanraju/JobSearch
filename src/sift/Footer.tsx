import { muted } from './ui'
import { APP_NAME } from './brand'

const link = 'hover:text-zinc-900 dark:hover:text-zinc-100 underline-offset-2 hover:underline'

function Footer() {
  return (
    <footer className={`mx-auto max-w-7xl px-4 py-8 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs ${muted}`}>
      <span>{APP_NAME} · built by Vasanth Geethan Raju</span>
      <a href="https://github.com/vasanthgeethanraju/JobSearch" target="_blank" rel="noreferrer" className={link}>Source</a>
      <a href="https://github.com/vasanthgeethanraju" target="_blank" rel="noreferrer" className={link}>GitHub</a>
      <a href="https://www.linkedin.com/in/vasanthgeethanraju" target="_blank" rel="noreferrer" className={link}>LinkedIn</a>
      <span>Data from the Hacker News API · nothing leaves your browser</span>
    </footer>
  )
}

export default Footer
