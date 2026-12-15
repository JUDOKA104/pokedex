/** Lower case, without accents: "Évoli" and "evoli" match. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

/** The national number, as the games show it: 0025. */
export function dexNumber(species: number): string {
  return String(species).padStart(4, '0')
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']

export function roman(value: number): string {
  return ROMAN[value] ?? String(value)
}
