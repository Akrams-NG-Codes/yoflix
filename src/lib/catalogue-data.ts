import type { PublishedTitle } from './usePublishedTitles'

export function titleGenre(title: PublishedTitle) {
  const genre = title.metadata.genre
  return typeof genre === 'string' ? genre : ''
}
