import type { Pokedex } from '@/features/pokedex/pokedex'
import type { EvolutionLink, Locale, NamedItem } from '@/shared/api/types'
import type { Messages } from '@/shared/i18n/messages/fr'

export type ConditionPart = { text: string } | { item: NamedItem }

/** What it takes to evolve, in words and item pictures: "Level 36", "Water Stone", "High friendship, at night". */
export function describeEvolution(
  link: EvolutionLink,
  t: Messages,
  locale: Locale,
  pokedex: Pokedex,
): ConditionPart[] {
  const e = t.evolution
  const c = link.conditions
  const parts: ConditionPart[] = []
  const text = (value: string) => parts.push({ text: value })
  const typeName = (slug: unknown) =>
    (typeof slug === 'string' && pokedex.typeBySlug.get(slug)?.names[locale]) || String(slug)
  const speciesName = (slug: unknown) =>
    (typeof slug === 'string' && pokedex.bySlug.get(slug)?.names[locale]) || String(slug)

  switch (link.trigger) {
    case 'level-up':
      if (link.minLevel) text(e.level(link.minLevel))
      if (c.min_happiness) text(e.friendship)
      if (link.knownMove) text(e.knowing(link.knownMove.name))
      if (c.known_move_type) text(e.knowingType(typeName(c.known_move_type)))
      if (link.heldItem) parts.push({ item: link.heldItem })
      if (parts.length === 0 && c.relative_physical_stats === undefined) text(e.levelUp)
      break
    case 'use-item':
      if (link.item) parts.push({ item: link.item })
      break
    case 'trade':
      text(c.trade_species ? e.tradeWith(speciesName(c.trade_species)) : e.trade)
      if (link.heldItem) parts.push({ item: link.heldItem })
      break
    case 'use-move':
      text(e.useMove(String(c.used_move ?? ''), Number(c.min_move_count ?? 0)))
      break
    case 'three-critical-hits':
      text(e.crits)
      break
    default:
      if (link.minLevel) text(e.level(link.minLevel))
      if (link.item) parts.push({ item: link.item })
      if (parts.length === 0) text(e.other)
  }

  if (typeof c.relative_physical_stats === 'number') {
    text(e.physical[String(c.relative_physical_stats)] ?? '')
  }
  if (c.time_of_day === 'day' || c.time_of_day === 'night' || c.time_of_day === 'dusk') {
    text(e[c.time_of_day])
  }
  if (c.gender === 1) text(e.female)
  if (c.gender === 2) text(e.male)
  if (c.needs_overworld_rain) text(e.rain)
  if (c.turn_upside_down) text(e.upsideDown)
  if (typeof c.region === 'string') {
    text(e.inRegion(t.regions[c.region] ?? c.region))
  }

  return parts.filter((part) => !('text' in part) || part.text !== '')
}
