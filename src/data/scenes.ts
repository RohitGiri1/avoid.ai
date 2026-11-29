export interface SceneMeta {
  id: SceneId
  title: string
}

export type SceneId =
  | 'hook'
  | 'scale'
  | 'problem'
  | 'why-now'
  | 'reinvent'
  | 'product'
  | 'ladder'
  | 'trust'
  | 'wedge'
  | 'business'
  | 'landscape'
  | 'validation'
  | 'ask'

export const scenes: readonly SceneMeta[] = [
  { id: 'hook', title: 'Hook' },
  { id: 'scale', title: 'Scale' },
  { id: 'problem', title: 'Problem' },
  { id: 'why-now', title: 'Why Now' },
  { id: 'reinvent', title: 'Reinvent' },
  { id: 'product', title: 'Product' },
  { id: 'ladder', title: 'Ladder' },
  { id: 'trust', title: 'Trust' },
  { id: 'wedge', title: 'Wedge' },
  { id: 'business', title: 'Business' },
  { id: 'landscape', title: 'Landscape' },
  { id: 'validation', title: 'Validation' },
  { id: 'ask', title: 'Ask' },
] as const
