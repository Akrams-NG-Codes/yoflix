import { Link } from 'react-router-dom'
import type { PublishedTitle } from './usePublishedTitles'
import { titleGenre } from './catalogue-data'

export function PublishedTitleGrid({ titles }: { titles: PublishedTitle[] }) {
  return <div className="content-grid">{titles.map(item => <Link className="catalog-card" key={item.id} to={`/details/${encodeURIComponent(item.slug)}`}>
    {item.poster_url && <img src={item.poster_url} alt={item.title}/>}
    <b>{item.title}</b>
    <span>{[titleGenre(item), item.release_year, item.country].filter(Boolean).join(' · ')}</span>
  </Link>)}</div>
}
