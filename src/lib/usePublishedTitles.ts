import { useCallback, useEffect, useState } from 'react'
import { fetchPublishedTitles } from './yoflixSupabase'
import { isSupabaseConfigured } from './supabase'

export type PublishedTitle = {
  id: string
  slug: string
  title: string
  description: string | null
  status: 'draft' | 'pending' | 'published' | 'archived'
  content_type: 'movie' | 'series' | 'live' | 'event' | 'documentary'
  release_year: number | null
  age_rating: string | null
  country: string | null
  poster_url: string | null
  artwork_url: string | null
  metadata: Record<string, unknown>
}

export function usePublishedTitles() {
  const [titles, setTitles] = useState<PublishedTitle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    fetchPublishedTitles()
      .then(data => {
        if (active) setTitles(data as PublishedTitle[])
      })
      .catch(reason => {
        const message = reason instanceof Error
          ? reason.message
          : typeof reason === 'object' && reason !== null && 'message' in reason && typeof reason.message === 'string'
            ? reason.message
            : 'Unable to load published titles.'
        if (active) setError(message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [attempt])

  const retry = useCallback(() => {
    setLoading(true)
    setError(null)
    setAttempt(value => value + 1)
  }, [])
  const unavailable = !isSupabaseConfigured()
  return { titles, loading, error, retry, unavailable }
}
