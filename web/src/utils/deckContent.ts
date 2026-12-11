export type DeckStatus = 'draft' | 'published' | 'archived' | 'withdrawn'

type CatalogItem = { id: string; name: string; name_en?: string | null }

export type DeckForm = {
  title: string
  title_en: string
  description: string
  description_en: string
  level_id: string
  topic_id: string
}

export type Deck = {
  [Key in keyof DeckForm]: DeckForm[Key] | null
} & { id: string; cover_asset_id: string | null; status: DeckStatus; row_version: number }

export type DeckSummary = Pick<Deck, 'id' | 'status' | 'title_en' | 'cover_asset_id'> & {
  title: string
  updated_at: string
  card_count: number
  level_name: string | null
  topic_name: string | null
  topic_name_en: string | null
}

export type Overview = {
  official_count: number
  draft_count: number
  published_count: number
  card_count: number
  recent: DeckSummary[]
}

export type DeckList = { rows: DeckSummary[]; total: number }
export type DeckDetail = { deck: Deck | null; levels: CatalogItem[]; topics: CatalogItem[] }
export type SavedDeck = { id: string; row_version: number }
