/** A legal page: sections with their paragraphs, a list, and links (a path of the app or an address). */
export interface LegalSection {
  id: string
  title: string
  body: string[]
  list?: string[]
  links?: { label: string; href: string }[]
}

export interface LegalDocument {
  title: string
  intro: string
  updated: string
  sections: LegalSection[]
}

export const REPOSITORY = 'https://github.com/JUDOKA104/pokedex'
