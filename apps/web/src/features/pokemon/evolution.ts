import type { Pokedex } from '@/features/pokedex/pokedex'
import type { EvolutionLink, PokemonDetails, PokemonSummary } from '@/shared/api/types'

export interface EvolutionNode {
  entry: PokemonSummary
  /** How it evolves from the previous stage: one link per way (Raichu: by stone, or Alolan by stone in Alola). */
  from: EvolutionLink[]
}

/**
 * A stage of the family drawn as a tree: its column (the stage) and its rows. A Pokémon spans the rows of
 * the branches that come from it, so that each arrow joins a Pokémon to what it evolves into, on its row:
 * Silcoon → Beautifly and Cascoon → Dustox, not both cocoons to both moths.
 */
export interface EvolutionStep {
  node: EvolutionNode
  stage: number
  row: number
  span: number
}

/** The family as a tree, in reading order: each Pokémon, then each of its branches in turn. */
export function evolutionTree(
  details: PokemonDetails,
  pokedex: Pokedex,
): { steps: EvolutionStep[]; stages: number; rows: number } {
  const { nodes, parents } = family(details, pokedex)
  const children = new Map<string, string[]>()
  for (const [child, from] of parents) {
    for (const parent of from) children.set(parent, [...(children.get(parent) ?? []), child])
  }
  const order = (slugs: string[]) =>
    slugs
      .map((slug) => nodes.get(slug)!)
      .sort((a, b) => a.entry.species - b.entry.species || a.entry.id - b.entry.id)
      .map((node) => node.entry.slug)

  // The rows a Pokémon spans: one per branch that ends below it. A Pokémon reached twice counts once.
  const leaves = new Map<string, number>()
  const count = (slug: string, seen: Set<string>): number => {
    if (seen.has(slug)) return 0
    seen.add(slug)
    const below = (children.get(slug) ?? []).map((child) => count(child, seen))
    const value = Math.max(
      1,
      below.reduce((sum, rows) => sum + rows, 0),
    )
    leaves.set(slug, value)
    return value
  }
  const roots = order([...nodes.keys()].filter((slug) => (parents.get(slug) ?? []).length === 0))
  const counted = new Set<string>()
  for (const root of roots) count(root, counted)

  const steps: EvolutionStep[] = []
  const placed = new Set<string>()
  const place = (slug: string, stage: number, row: number) => {
    if (placed.has(slug)) return
    placed.add(slug)
    steps.push({ node: nodes.get(slug)!, stage, row, span: leaves.get(slug) ?? 1 })
    let next = row
    for (const child of order(children.get(slug) ?? [])) {
      if (placed.has(child)) continue
      place(child, stage + 1, next)
      next += leaves.get(child) ?? 1
    }
  }
  let row = 0
  for (const root of roots) {
    place(root, 0, row)
    row += leaves.get(root) ?? 1
  }

  return {
    steps,
    stages: Math.max(1, ...steps.map((step) => step.stage + 1)),
    rows: Math.max(1, row),
  }
}

/**
 * The evolution family as columns, stage by stage. A link may name the forms it joins (Alolan Meowth
 * into Alolan Persian, Galarian Meowth into Perrserker): the node is then that form, not the species.
 */
export function evolutionColumns(details: PokemonDetails, pokedex: Pokedex): EvolutionNode[][] {
  const { nodes, parents } = family(details, pokedex)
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

/** Every Pokémon of the family, and the ones each evolves from. */
function family(
  details: PokemonDetails,
  pokedex: Pokedex,
): { nodes: Map<string, EvolutionNode>; parents: Map<string, string[]> } {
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

  return { nodes, parents }
}
