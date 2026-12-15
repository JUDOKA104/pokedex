/** The colour of each type, close to the games': it tints cards, badges and the page of a Pokémon. */
const TYPE_COLORS: Record<string, string> = {
  normal: '#9ea19d',
  fighting: '#ff7f00',
  flying: '#82b9ef',
  poison: '#9141cc',
  ground: '#915020',
  rock: '#adab80',
  bug: '#92a118',
  ghost: '#704271',
  steel: '#61a1b9',
  fire: '#e72728',
  water: '#2a80f0',
  grass: '#3fa029',
  electric: '#fbbf00',
  psychic: '#ed4279',
  ice: '#3fd8ff',
  dragon: '#5060e1',
  dark: '#514142',
  fairy: '#ee70ef',
  stellar: '#40b5a5',
}

export function typeColor(slug: string | undefined): string {
  return (slug && TYPE_COLORS[slug]) || '#888888'
}
