import type { Locale, PokemonSummary } from '@/shared/api/types'
import { dexNumber, fold } from '@/shared/lib/text'
import type { Pokedex } from './pokedex'

export const SORTS = [
  'number',
  'numberDesc',
  'name',
  'total',
  'hp',
  'attack',
  'defense',
  'specialAttack',
  'specialDefense',
  'speed',
  'weight',
  'height',
] as const

export type Sort = (typeof SORTS)[number]

export interface Filters {
  query: string
  types: string[]
  generation: number | null
  sort: Sort
}

const STAT_INDEX: Partial<Record<Sort, number>> = {
  hp: 0,
  attack: 1,
  defense: 2,
  specialAttack: 3,
  specialDefense: 4,
  speed: 5,
}

export const total = (entry: PokemonSummary) => entry.stats.reduce((sum, value) => sum + value, 0)

/**
 * Does the form match what was typed? A number matches the national number ("25", "025", "#25");
 * words match a name in any language, or the slug ("mega", "alola").
 */
export function matches(entry: PokemonSummary, foldedQuery: string): boolean {
  if (foldedQuery === '') {
    return true
  }
  const number = foldedQuery.replace(/^(#|n°|no\.?)\s*/, '')
  if (/^\d+$/.test(number)) {
    return entry.species === Number(number) || dexNumber(entry.species).startsWith(number)
  }

  return [entry.names.fr, entry.names.en, entry.slug.replaceAll('-', ' ')].some((name) =>
    fold(name).includes(foldedQuery),
  )
}

/**
 * The forms to show. Without "forms", only the default form of each species shows, unless the search
 * names a form itself ("méga", "alola", "gigamax").
 */
export function search(
  pokedex: Pokedex,
  filters: Filters,
  withForms: boolean,
  locale: Locale,
): PokemonSummary[] {
  const query = fold(filters.query.trim())
  const results = pokedex.pokemon.filter((entry) => {
    if (filters.generation !== null && entry.generation !== filters.generation) {
      return false
    }
    if (!filters.types.every((type) => entry.types.includes(type))) {
      return false
    }
    if (!matches(entry, query)) {
      return false
    }
    if (entry.kind === 'default' || withForms) {
      return true
    }

    return query !== '' && namesTheForm(pokedex, entry, query)
  })

  return results.sort(comparator(filters.sort, locale))
}

/** "mega" names Mega Charizard X, not Charizard: the form shows even without "forms". */
function namesTheForm(pokedex: Pokedex, entry: PokemonSummary, query: string): boolean {
  const base = pokedex.species.find((candidate) => candidate.species === entry.species)
  const baseMatches =
    base !== undefined && [base.names.fr, base.names.en].some((name) => fold(name).includes(query))

  return !baseMatches && !/^[#\d]/.test(query)
}

function comparator(sort: Sort, locale: Locale) {
  const byNumber = (a: PokemonSummary, b: PokemonSummary) =>
    a.species - b.species ||
    Number(b.kind === 'default') - Number(a.kind === 'default') ||
    a.id - b.id
  const stat = STAT_INDEX[sort]
  if (stat !== undefined) {
    return (a: PokemonSummary, b: PokemonSummary) =>
      b.stats[stat]! - a.stats[stat]! || byNumber(a, b)
  }

  switch (sort) {
    case 'numberDesc':
      return (a: PokemonSummary, b: PokemonSummary) => -byNumber(a, b)
    case 'name':
      return (a: PokemonSummary, b: PokemonSummary) =>
        a.names[locale].localeCompare(b.names[locale], locale)
    case 'total':
      return (a: PokemonSummary, b: PokemonSummary) => total(b) - total(a) || byNumber(a, b)
    case 'weight':
      return (a: PokemonSummary, b: PokemonSummary) => b.weight - a.weight || byNumber(a, b)
    case 'height':
      return (a: PokemonSummary, b: PokemonSummary) => b.height - a.height || byNumber(a, b)
    default:
      return byNumber
  }
}

/** The filters of the list live in the address: shareable, and kept by the back button. */
export function readFilters(params: URLSearchParams, pokedex: Pokedex): Filters {
  const sort = params.get('sort')
  const generation = Number(params.get('gen'))
  const types = (params.get('types') ?? '')
    .split(',')
    .filter((type) => pokedex.typeBySlug.has(type))
    .slice(0, 2)

  return {
    query: params.get('q') ?? '',
    types,
    generation: pokedex.generations.includes(generation) ? generation : null,
    sort: SORTS.includes(sort as Sort) ? (sort as Sort) : 'number',
  }
}

export function writeFilters(filters: Filters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.query !== '') params.set('q', filters.query)
  if (filters.types.length > 0) params.set('types', filters.types.join(','))
  if (filters.generation !== null) params.set('gen', String(filters.generation))
  if (filters.sort !== 'number') params.set('sort', filters.sort)

  return params
}
