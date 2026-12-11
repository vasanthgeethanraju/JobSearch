// Ask for this month's jobs now, while the app's code downloads, instead of after it runs.
// src/hn/hnApi.ts picks this up (window.firstJobs) and makes a normal request if it's missing.
// A separate file rather than an inline script, so the Content-Security-Policy can forbid inline scripts.
if (!/^\/(tracker|gjs|admin)/.test(location.pathname)) window.firstJobs = fetch('/api/jobs').catch(() => null)
