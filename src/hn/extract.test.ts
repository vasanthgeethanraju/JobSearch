import { describe, expect, it } from 'vitest'
import { extractLocation, extractSalary, extractTech } from './extract'

describe('extractSalary', () => {
  it.each([
    ['$150k–$200k', '$150K – $200K'],
    ['$162,000 - $216,000', '$162K – $216K'],
    ['$180K to $225K + equity', '$180K – $225K'],
    ['€100–140k + 0.5–1% equity', '€100K – €140K'], // "100" means 100K when the high end has the k
    ['£40k–£60k', '£40K – £60K'],
    ['90k € to 105k €', '€90K – €105K'], // currency after the number
  ])('normalizes "%s" to %s', (text, expected) => {
    expect(extractSalary(text)).toBe(expected)
  })

  it.each([
    'Competitive salary + equity',
    'We raised $4M led by Episode 1 Ventures',
    '0.5–1% equity',
    '',
  ])('returns null rather than inventing a range: "%s"', text => {
    expect(extractSalary(text)).toBeNull()
  })
})

describe('extractLocation', () => {
  const location = (header: string, roles: string[] = []) =>
    extractLocation(header.split('|').map(p => p.trim()), roles)

  it('takes the first part that reads like a place', () => {
    expect(location('Senior Engineer | San Francisco, CA (Hybrid) | Full-time', ['Senior Engineer'])).toBe('San Francisco, CA (Hybrid)')
  })

  it('keeps a list of several places', () => {
    expect(location('San Francisco, CA / New York, NY / Zurich, Switzerland / Germany / United Kingdom | Full-time'))
      .toBe('San Francisco, CA / New York, NY / Zurich, Switzerland / Germany / United Kingdom')
  })

  it.each([
    'Full-time',
    'Full-time (Contractor)',
    'Trainee',
    '$180k–$210k + equity',
    'AMD 1,500,000/month',
    'Sr-Staff',
    'Making hardware easier to build.',
    'https://acme.com',
    'Multiple roles',
  ])('skips "%s"', part => {
    expect(location(part)).toBeNull()
  })

  it('returns null when the header names no place', () => {
    expect(location('Engineer | Full-time', ['Engineer'])).toBeNull()
  })
})

describe('extractTech', () => {
  it('lists technologies in the order the post mentions them', () => {
    expect(extractTech('Stack: TypeScript, React, Node.js and PostgreSQL on AWS')).toEqual(['TypeScript', 'React', 'Node.js', 'PostgreSQL', 'AWS'])
  })

  it.each([
    ['JavaScript developers', ['JavaScript']],
    ['Java and Kotlin', ['Java', 'Kotlin']],
    ['React Native apps', ['React Native']],
    ['Node-RED flows', []],
    ['we go fast', []],
    ['Go, Rust and Python', ['Go', 'Rust', 'Python']],
  ])('tells apart look-alikes: "%s"', (text, expected) => {
    expect(extractTech(text)).toEqual(expected)
  })
})
