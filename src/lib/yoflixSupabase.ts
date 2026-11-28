import { supabase } from './supabase'

export async function fetchPublishedTitles(category?: string) {
  if (!supabase) return []
  let query = supabase.from('titles').select('*').eq('status', 'published').order('created_at', { ascending: false })
  if (category) query = query.contains('metadata', { category })
  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

export async function getWatchProgress(profileId: string) {
  if (!supabase) return []
  const { data, error } = await supabase.from('watch_progress').select('*').eq('profile_id', profileId).order('updated_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function saveWatchProgress(profileId: string, titleId: string, versionId: string | null, episodeId: string | null, position: number, duration: number, completed = false) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data, error } = await supabase.rpc('record_watch_progress', {
    p_profile: profileId, p_title: titleId, p_version: versionId, p_episode: episodeId,
    p_position: position, p_duration: duration, p_completed: completed,
  })
  if (error) throw error
  return data
}

export async function toggleWatchlist(profileId: string, titleId: string, saved: boolean) {
  if (!supabase) throw new Error('Supabase is not configured')
  if (saved) {
    const { error } = await supabase.from('profiles_watchlist').delete().match({ profile_id: profileId, title_id: titleId })
    if (error) throw error
  } else {
    const { error } = await supabase.from('profiles_watchlist').upsert(
      { profile_id: profileId, title_id: titleId },
      { onConflict: 'profile_id,title_id', ignoreDuplicates: true },
    )
    if (error) throw error
  }
}

export async function createSupportTicket(subject: string, body: string, category = 'customer_support') {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) throw new Error('Authentication required')
  const { data, error } = await supabase.from('support_tickets').insert({ profile_id: userData.user.id, subject, body, category }).select().single()
  if (error) throw error
  return data
}

export async function requestDataExport() {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data, error } = await supabase.rpc('request_account_export')
  if (error) throw error
  return data
}

export async function requestAccountDeletion() {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data, error } = await supabase.rpc('request_account_deletion')
  if (error) throw error
  return data
}
