import type { Pokedex } from '@/features/pokedex/pokedex'
import type { EvolutionLink, PokemonDetails, PokemonSummary } from '@/shared/api/types'

export interface EvolutionNode {
  entry: PokemonSummary
  /** How it evolves from the previous stage: one link per way (Raichu: by stone, or Alolan by stone in Alola). */
  from: EvolutionLink[]
}

/**
 * The evolution family as columns, stage by stage. A link may name the forms it joins (Alolan Meowth
 * into Alolan Persian, Galarian Meowth into Perrserker): the node is then that form, not the species.
 */
export function evolutionColumns(details: PokemonDetails, pokedex: Pokedex): EvolutionNode[][] {
  const { species, links } = details.evolution
  const defaultForm = (id: number) =>
    pokedex.byId.get(species.find((candidate) => candidate.id === id)?.pokemon ?? id)
  const formOf = (slug: unknown, fallback: number) =>
    (typeof slug === 'string' ? pokedex.bySlug.get(slug) : undefined) ?? defaultForm(fallback)

  const nodes = new Map<string, EvolutionNode>()
  const parents = new Map<string, string[]>()
  for (const candidate of species) {
    const entry = pokedex.byId.get(candidate.pokemon)
    if (entry) nodes.set(entry.slug, { entry, from: [] })
  }
  for (const link of links) {
    const from = formOf(link.conditions.required_pokemon_form, link.from)
    const to = formOf(link.conditions.evolved_pokemon_form, link.to)
    if (!from || !to) continue
    if (!nodes.has(from.slug)) nodes.set(from.slug, { entry: from, from: [] })
    const node = nodes.get(to.slug) ?? { entry: to, from: [] }
    nodes.set(to.slug, { ...node, from: [...node.from, link] })
    parents.set(to.slug, [...(parents.get(to.slug) ?? []), from.slug])
  }

  const depths = new Map<string, number>()
  const depth = (slug: string, seen: Set<string>): number => {
    const known = depths.get(slug)
    if (known !== undefined) return known
    if (seen.has(slug)) return 0
    seen.add(slug)
    const value = Math.max(0, ...(parents.get(slug) ?? []).map((parent) => depth(parent, seen) + 1))
    depths.set(slug, value)
    return value
  }

  const columns: EvolutionNode[][] = []
  for (const [slug, node] of nodes) {
    const column = depth(slug, new Set())
    columns[column] = [...(columns[column] ?? []), node]
  }

  return columns
    .filter((column) => column !== undefined)
    .map((column) =>
      column.sort((a, b) => a.entry.species - b.entry.species || a.entry.id - b.entry.id),
    )
}
