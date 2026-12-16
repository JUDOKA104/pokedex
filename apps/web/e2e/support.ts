import { createHmac } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

/**
 * No accessibility fault that axe finds against WCAG 2.2 A and AA, on what the page shows now.
 */
export async function expectAccessible(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const faults = violations.map(
    (violation) =>
      `${violation.id} (${violation.impact}): ${violation.help}\n  ${violation.nodes
        .slice(0, 3)
        .map((node) => `${node.target.join(' ')}: ${node.any[0]?.message ?? node.failureSummary}`)
        .join('\n  ')}`,
  )

  expect(faults, faults.join('\n')).toEqual([])
}

/** Nothing wider than the screen: the page never scrolls sideways. */
export async function expectNoSideScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )

  expect(overflow, 'the page is wider than the screen').toBeLessThanOrEqual(0)
}

/**
 * Collects the errors of the page (scripts, refused by the security policy…). The status of the page
 * itself, such as the 404 of a missing address, is not an error of the app.
 */
export function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
      errors.push(message.text())
    }
  })

  return errors
}

/** An address that no one used before, for an account made by a test. */
export function uniqueEmail(): string {
  return `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`
}

/**
 * The code an authenticator app shows for this key (TOTP, RFC 6238: SHA-1, 30 seconds, six digits), now or
 * some periods later: each code is accepted once.
 */
export function totp(base32Key: string, periodsLater = 0): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const bits = [...base32Key.replace(/\s/g, '')]
    .map((character) => alphabet.indexOf(character).toString(2).padStart(5, '0'))
    .join('')
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + periodsLater))
  const hash = createHmac('sha1', key).update(counter).digest()
  const offset = hash[19]! & 15

  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

/**
 * What a visitor would see as a broken page, measured on what the page shows now:
 * - an element past the edges of the screen (outside a region that scrolls on purpose);
 * - two controls (links, buttons, fields) on top of each other;
 * - a text cut by its box, without the ellipsis that says so;
 * - cards of the same row that are not the same size;
 * - a header without its logo.
 */
export async function expectCleanLayout(page: Page, where: string): Promise<void> {
  // The app drawn (not its start screen), its pictures and fonts loaded.
  await page.locator('main').waitFor()
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  const faults = await page.evaluate(() => {
    const found: string[] = []
    const width = document.documentElement.clientWidth
    const name = (element: Element) => {
      const text = (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30)
      const label = element.getAttribute('aria-label')
      return `<${element.tagName.toLowerCase()}${element.className && typeof element.className === 'string' ? `.${element.className.trim().split(/\s+/).join('.')}` : ''}> "${label ?? text}"`
    }
    const shown = (element: Element) => {
      const box = element.getBoundingClientRect()
      if (box.width <= 1 || box.height <= 1) return false
      const style = getComputedStyle(element)
      return style.visibility !== 'hidden' && style.opacity !== '0'
    }
    // Inside a region that scrolls on purpose, or a layer above the page (toasts, dialogs, menus).
    const exempt = (element: Element) => {
      for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent)
        if (
          /(auto|scroll)/.test(style.overflowX) &&
          parent !== document.documentElement &&
          parent !== document.body
        )
          return true
        if (style.position === 'fixed' || parent.tagName === 'DIALOG') return true
      }
      return false
    }

    if (document.documentElement.scrollWidth > width) {
      found.push(`the page scrolls sideways (${document.documentElement.scrollWidth} > ${width})`)
    }

    const everything = [...document.body.querySelectorAll('*')].filter(
      (element) => !['SCRIPT', 'STYLE', 'svg', 'path'].includes(element.tagName) && shown(element),
    )
    for (const element of everything) {
      const box = element.getBoundingClientRect()
      if (
        (box.right > width + 1 || box.left < -1) &&
        !exempt(element) &&
        element.className !== 'skip'
      ) {
        found.push(
          `${name(element)} goes past the edge (${Math.round(box.left)} → ${Math.round(box.right)})`,
        )
      }
      const style = getComputedStyle(element)
      const clips = ['hidden', 'clip'].includes(style.overflowX)
      if (
        clips &&
        style.textOverflow !== 'ellipsis' &&
        element.scrollWidth > element.clientWidth + 2 &&
        element.children.length === 0 &&
        (element.textContent ?? '').trim() !== ''
      ) {
        found.push(`${name(element)} cuts its text`)
      }
    }

    const controls = everything.filter(
      (element) =>
        element.matches('a[href], button, input, select, textarea, [role="button"]') &&
        !exempt(element),
    )
    // The layer a control is drawn in: the page, or a bar or menu that stays above it (the header).
    const layer = (element: Element) => {
      for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        if (['sticky', 'fixed'].includes(getComputedStyle(parent).position)) return parent
      }
      return document.body
    }
    for (let i = 0; i < controls.length; i++) {
      for (let j = i + 1; j < controls.length; j++) {
        const a = controls[i]!
        const b = controls[j]!
        if (a.contains(b) || b.contains(a) || layer(a) !== layer(b)) continue
        const one = a.getBoundingClientRect()
        const two = b.getBoundingClientRect()
        const across = Math.min(one.right, two.right) - Math.max(one.left, two.left)
        const down = Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top)
        // A control laid wholly on another one (the add button on a card) is a choice; half on it, a collision.
        const inside = (inner: DOMRect, outer: DOMRect) =>
          inner.left >= outer.left - 1 &&
          inner.right <= outer.right + 1 &&
          inner.top >= outer.top - 1 &&
          inner.bottom <= outer.bottom + 1
        if (across > 3 && down > 3 && !inside(one, two) && !inside(two, one)) {
          found.push(`${name(a)} and ${name(b)} overlap`)
        }
      }
    }

    // A grid of like items (cards, tabs, tiles) never leaves one alone under full rows.
    for (const element of everything) {
      const style = getComputedStyle(element)
      const wraps =
        style.display.includes('grid') ||
        (style.display.includes('flex') &&
          style.flexWrap === 'wrap' &&
          !style.flexDirection.startsWith('column'))
      if (!wraps || exempt(element)) continue
      const items = [...element.children].filter(
        (child) =>
          shown(child) && !['absolute', 'fixed'].includes(getComputedStyle(child).position),
      )
      if (items.length < 4) continue
      const rows = new Map<number, DOMRect[]>()
      for (const item of items) {
        const box = item.getBoundingClientRect()
        const top = Math.round(box.top / 6)
        rows.set(top, [...(rows.get(top) ?? []), box])
      }
      const lines = [...rows.values()]
      const widths = lines[0]!.map((box) => box.width)
      const alike = Math.max(...widths) / Math.min(...widths) < 1.25 && Math.min(...widths) > 40
      const last = lines.at(-1)!
      if (
        alike &&
        lines.length >= 2 &&
        lines[0]!.length >= 3 &&
        last.length === 1 &&
        last[0]!.width < element.getBoundingClientRect().width * 0.7
      ) {
        found.push(
          `${name(element)} leaves one alone on its last row (${lines.map((line) => line.length).join('+')})`,
        )
      }
    }

    // No word cut in two at the end of a line, unless on purpose: hyphenated, or a long address that may break anywhere.
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement
      if (
        !parent ||
        !shown(parent) ||
        parent.closest('script, style, .sr-only, svg, [aria-hidden="true"]') ||
        getComputedStyle(parent).hyphens === 'auto' ||
        getComputedStyle(parent).overflowWrap === 'anywhere'
      )
        continue
      for (const word of (node.textContent ?? '').matchAll(/[\p{L}\p{N}]{3,}/gu)) {
        range.setStart(node, word.index)
        range.setEnd(node, word.index + word[0].length)
        const lines = new Set(
          [...range.getClientRects()]
            .filter((box) => box.width > 0)
            .map((box) => Math.round(box.top)),
        )
        if (lines.size > 1) found.push(`"${word[0]}" is cut in two in ${name(parent)}`)
      }
    }

    // The cards of a row: the same size, and their names at the same height.
    for (const [selector, title] of [
      ['.card', '.card-name'],
      ['.slot:not(.add)', 'b'],
    ] as const) {
      const rows = new Map<number, { box: DOMRect; name: number | null }[]>()
      for (const card of document.querySelectorAll(selector)) {
        const box = card.getBoundingClientRect()
        if (box.height === 0) continue
        const heading = card.querySelector(title)
        const name = heading ? Math.round(heading.getBoundingClientRect().top - box.top) : null
        const top = Math.round(box.top)
        rows.set(top, [...(rows.get(top) ?? []), { box, name }])
      }
      for (const [top, cards] of rows) {
        const heights = new Set(cards.map(({ box }) => Math.round(box.height)))
        const widths = new Set(cards.map(({ box }) => Math.round(box.width)))
        const names = new Set(cards.map(({ name }) => name))
        if (heights.size > 1 || widths.size > 1) {
          found.push(
            `the ${selector} of the row at ${top}px differ: ${[...widths].join('/')} × ${[...heights].join('/')}`,
          )
        }
        if (names.size > 1) {
          found.push(
            `the names of the ${selector} of the row at ${top}px are not lined up: ${[...names].join('/')}`,
          )
        }
      }
    }

    const logo = document.querySelector('.top .brand-logo')
    if (!logo || !shown(logo)) {
      const box = logo?.getBoundingClientRect()
      found.push(
        `the logo is not shown (${box ? `${Math.round(box.width)}×${Math.round(box.height)} at ${Math.round(box.left)}` : 'missing'})`,
      )
    }

    return found
  })

  expect(faults, `${where}:\n${faults.join('\n')}`).toEqual([])
}
