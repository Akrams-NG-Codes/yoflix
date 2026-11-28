export function CatalogueStatus({
  loading,
  error,
  unavailable,
  retry,
}: {
  loading: boolean
  error: string | null
  unavailable: boolean
  retry: () => void
}) {
  if (loading) return <p className="catalogue-status" role="status">Loading published titles…</p>
  if (unavailable) return <p className="catalogue-status" role="status">Catalogue is not connected yet. Your titles will appear here after Supabase is configured.</p>
  if (error) return <div className="catalogue-status" role="alert"><p>Could not load the catalogue: {error}</p><button className="secondary-button" onClick={retry}>Try again</button></div>
  return <p className="catalogue-status" role="status">No titles have been published yet. Your original content will appear here when it is ready.</p>
}
