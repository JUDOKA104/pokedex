// Audits the pages of a running site with Lighthouse, as a phone on a slow 4G network, and fails under the
// thresholds. Meant for the production image (docker/qa-production.mjs): the dev server of Vite is not fast.
//   npm run lighthouse -- http://localhost:8080
import { chromium } from '@playwright/test'
import lighthouse, { type Result } from 'lighthouse'

/**
 * The lowest score of each category, out of 100. Performance is measured on a phone four times slower than the
 * machine, on a slow network: its score moves from one run to the next, and the median of three is kept.
 */
const THRESHOLDS = {
  performance: 75,
  accessibility: 100,
  'best-practices': 100,
  seo: 100,
} as const

/** The home page, and a Pokémon page with its artwork, sprites and stats. */
const PAGES = ['/fr', '/en/pokemon/charizard']

const RUNS = 3

const PORT = 9333

const origin = process.argv[2] ?? 'http://localhost:8080'
const browser = await chromium.launch({ args: [`--remote-debugging-port=${PORT}`] })
const failures: string[] = []

try {
  for (const page of PAGES) {
    const report = await medianRun(`${origin}${page}`)
    const scores = Object.entries(THRESHOLDS).map(([id, threshold]) => {
      const category = report.categories[id]
      const score = Math.round((category.score ?? 0) * 100)
      if (score < threshold) {
        failures.push(`${page}: ${category.title} ${score} < ${threshold}\n${faults(report, id)}`)
      }
      return `${category.title} ${score}`
    })
    console.log(`${page}: ${scores.join(', ')}`)
  }
} finally {
  await browser.close()
}

if (failures.length > 0) {
  console.error(`\n${failures.join('\n')}`)
  process.exitCode = 1
}

/** The run whose performance is the median: the others are the luckiest and the unluckiest. */
async function medianRun(url: string): Promise<Result> {
  const reports: Result[] = []
  // One run at a time: in parallel, they would slow each other down.
  for (let run = 0; run < RUNS; run++) {
    const result = await lighthouse(url, {
      port: PORT,
      output: 'json',
      logLevel: 'error',
      onlyCategories: Object.keys(THRESHOLDS),
    })
    if (!result) {
      throw new Error(`Lighthouse did not audit ${url}.`)
    }
    reports.push(result.lhr)
  }
  reports.sort(
    (a, b) => (a.categories.performance.score ?? 0) - (b.categories.performance.score ?? 0),
  )

  return reports[Math.floor(RUNS / 2)]
}

/** What lowered the score of a category: its audits that did not pass. */
function faults(report: Result, category: string): string {
  return report.categories[category].auditRefs
    .map((ref) => report.audits[ref.id])
    .filter((audit) => audit.score !== null && audit.score < 1)
    .filter((audit) => audit.scoreDisplayMode !== 'informative')
    .map((audit) => `    ${audit.title}${audit.displayValue ? ` (${audit.displayValue})` : ''}`)
    .join('\n')
}
