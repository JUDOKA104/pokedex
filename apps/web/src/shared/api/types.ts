/*
 * The data of the API (docs/architecture.md, section API), as the web app reads it.
 */

export type Locale = 'fr' | 'en'

export type Localized = Record<Locale, string>

export type FormKind = 'default' | 'regional' | 'mega' | 'gigantamax' | 'other'

export type Tag = 'legendary' | 'mythical' | 'baby'

/** HP, Attack, Defense, Special Attack, Special Defense, Speed: the order of the games. */
export type StatValues = readonly [number, number, number, number, number, number]

export interface TypeInfo {
  slug: string
  names: Localized
  icon: string | null
}

/** Damage of an attacking type against a defending type, in percent, when it is not 100. */
export type Efficacy = Partial<Record<string, Partial<Record<string, number>>>>

/** A form, as the index of the Pokédex lists it. */
export interface PokemonSummary {
  id: number
  species: number
  slug: string
  names: Localized
  kind: FormKind
  types: string[]
  generation: number
  tags: Tag[]
  /** In decimetres. */
  height: number
  /** In hectograms. */
  weight: number
  stats: StatValues
  sprite: string | null
  spriteShiny?: string | null
  animated?: string | null
  animatedShiny?: string | null
}

export interface PokedexIndex {
  types: TypeInfo[]
  efficacy: Efficacy
  pokemon: PokemonSummary[]
}

export interface Picture {
  src: string
  width: number | null
  height: number | null
}

export type StatKey = 'hp' | 'attack' | 'defense' | 'specialAttack' | 'specialDefense' | 'speed'

export type SpriteKey =
  | 'artwork'
  | 'artworkShiny'
  | 'home'
  | 'homeShiny'
  | 'animated'
  | 'animatedBack'
  | 'animatedShiny'
  | 'animatedBackShiny'
  | 'pixel'

export interface Ability {
  slug: string
  name: string
  description: string | null
  hidden: boolean
}

export interface FormSummary {
  id: number
  slug: string
  name: string
  formName: string | null
  kind: FormKind
  types: string[]
  sprite: string | null
  /** The item the form needs in battle: a Mega Stone, an orb. */
  item: NamedItem | null
}

/** The default form of the species, to compare another form with. */
export interface DefaultForm {
  id: number
  slug: string
  name: string
  height: number
  weight: number
  stats: Record<StatKey, number>
}

export interface EvolutionSpecies {
  id: number
  /** The default form of the species. */
  pokemon: number
  name: string
  types: string[]
  sprite: string | null
  /** Its Mega Evolutions, Gigantamax and Primal forms, with the item or the move each one needs. */
  battleForms: BattleForm[]
}

export interface BattleForm {
  id: number
  item: NamedItem | null
  move: NamedItem | null
}

export interface NamedItem {
  slug: string
  name: string
  sprite?: string | null
}

export interface EvolutionLink {
  from: number
  to: number
  trigger: string
  minLevel: number | null
  item: NamedItem | null
  heldItem: NamedItem | null
  knownMove: NamedItem | null
  /** The rare conditions, as PokéAPI names them: time_of_day, min_happiness, region… */
  conditions: Record<string, unknown>
}

export type MoveCategory = 'physical' | 'special' | 'status'

export type LearnMethod = 'level-up' | 'machine' | 'egg' | 'tutor' | 'other'

export interface LearnedMove {
  slug: string
  name: string
  description: string | null
  type: string
  category: MoveCategory
  power: number | null
  accuracy: number | null
  pp: number | null
  priority: number
  method: LearnMethod
  /** 0 when learned on evolution. */
  level: number | null
}

export interface Neighbour {
  id: number
  slug: string
  name: string
}

/** The page of a form, in one language. */
export interface PokemonDetails {
  id: number
  species: number
  slug: string
  name: string
  formName: string | null
  kind: FormKind
  battleOnly: boolean
  /** What makes the form appear in battle: the item it holds (Mega Stone, orb)… */
  formItem: NamedItem | null
  /** …or the move it knows (Mega Rayquaza). */
  formMove: NamedItem | null
  /** Null on the default form itself. */
  defaultForm: DefaultForm | null
  genus: string | null
  description: string | null
  generation: number
  color: string | null
  growthRate: string | null
  /** Share of females, in eighths: null or negative for a genderless species. */
  genderRate: number | null
  captureRate: number | null
  baseHappiness: number | null
  hatchCounter: number | null
  tags: Tag[]
  height: number
  weight: number
  baseExperience: number | null
  types: string[]
  stats: Record<StatKey, number>
  effort: Record<StatKey, number>
  sprites: Partial<Record<SpriteKey, Picture | null>>
  cries: { latest: string | null; legacy: string | null }
  abilities: Ability[]
  eggGroups: { slug: string; name: string }[]
  forms: FormSummary[]
  evolution: { species: EvolutionSpecies[]; links: EvolutionLink[] }
  /** from: the form whose moves these are, when this one has none of its own (Gigantamax). */
  moves: { game: string | null; from: string | null; list: LearnedMove[] }
  previous: Neighbour | null
  next: Neighbour | null
}

export interface Account {
  email: string
  locale: Locale
  createdAt: string
  twoFactor: boolean
  /** The backup codes not used yet, while two-factor sign-in is on. */
  backupCodes: number
  /** Shows the administration; the API checks the role on each of its requests. */
  admin: boolean
}

/** A first step of two-factor sign-in: the key, to type into the app, and the address its QR code holds. */
export interface TwoFactorSetUp {
  secret: string
  uri: string
}

/** A page of a list of the administration, the latest first. */
export interface AdminPage<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface AdminStats {
  accounts: number
  newThisWeek: number
  activeThisWeek: number
  twoFactor: number
  suspended: number
  admins: number
  teams: number
  sharedTeams: number
}

export interface AdminAccount {
  id: number
  email: string
  createdAt: string
  lastSignedInAt: string | null
  admin: boolean
  twoFactor: boolean
  suspended: boolean
  teams: number
}

export interface AdminSharedTeam {
  id: string
  name: string
  owner: string
  ownerSuspended: boolean
  members: number[]
  shareToken: string
  updatedAt: string
}

export interface AdminAction {
  /** The email of the administrator, or "console". */
  admin: string
  kind: string
  /** The email of the account, or of the owner of the team. */
  target: string
  /** The name of the team, for a link taken down. */
  detail: string | null
  createdAt: string
}

export interface Team {
  id: string
  name: string
  members: number[]
  shareToken: string | null
  createdAt: string
  updatedAt: string
}

export interface SharedTeam {
  name: string
  members: number[]
  updatedAt: string
}
