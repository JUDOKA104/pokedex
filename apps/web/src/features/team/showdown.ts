import type { Pokedex } from '@/features/pokedex/pokedex'
import type { PokemonSummary } from '@/shared/api/types'

/*
 * The team as Pokémon Showdown reads it ("Import from text"): one set per Pokémon, blank lines between.
 * Showdown finds a species by its English name with only letters and digits kept, so the name of
 * the species, then the form ("Charizard-Mega-X", "Mr. Mime-Galar"), is enough.
 */

/** Where the forms of PokéAPI and of Showdown are named differently. */
const FORM_NAMES: Record<string, string> = {
  female: 'F',
  male: 'M',
  dusk: 'Dusk-Mane',
  dawn: 'Dawn-Wings',
  'paldea-combat-breed': 'Paldea-Combat',
  'paldea-blaze-breed': 'Paldea-Blaze',
  'paldea-aqua-breed': 'Paldea-Aqua',
}

/** "Nidoran♀" is "Nidoran-F", and "Flabébé" "Flabebe": Showdown keeps only plain letters. */
function speciesName(name: string): string {
  return name
    .replace('♀', '-F')
    .replace('♂', '-M')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/’/g, "'")
}

const capitalize = (part: string) => part.charAt(0).toUpperCase() + part.slice(1)

export function showdownName(entry: PokemonSummary, pokedex: Pokedex): string {
  const base = pokedex.species.find((candidate) => candidate.species === entry.species) ?? entry
  const species = speciesName(base.names.en)
  if (entry.kind === 'default' || entry.id === base.id) {
    return species
  }
  // The form is what its slug adds to the slug the species shares ("deoxys-attack" from "deoxys-normal").
  const own = entry.slug.split('-')
  const shared = base.slug.split('-')
  let common = 0
  while (common < own.length - 1 && own[common] === shared[common]) common++
  const form = own.slice(common).join('-')

  return `${species}-${FORM_NAMES[form] ?? form.split('-').map(capitalize).join('-')}`
}

export function showdownTeam(members: PokemonSummary[], pokedex: Pokedex): string {
  return members.map((entry) => showdownName(entry, pokedex)).join('\n\n')
}
