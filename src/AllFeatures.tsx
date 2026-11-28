import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Download, Search, Tv } from 'lucide-react'
import { supabase } from './lib/supabase'
import { CatalogueStatus } from './lib/CatalogueStatus'
import { titleGenre } from './lib/catalogue-data'
import { usePublishedTitles } from './lib/usePublishedTitles'
import { PublishedTitleGrid } from './lib/PublishedTitleGrid'
import { createSupportTicket, requestAccountDeletion, requestDataExport } from './lib/yoflixSupabase'
import { videoUploadError } from './lib/video-upload'

export function AdvancedSearchPage() {
  const state = usePublishedTitles()
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [filter, setFilter] = useState('All')
  const results = useMemo(() => state.titles.filter(item => {
    const text = `${item.title} ${item.description ?? ''} ${item.country ?? ''} ${titleGenre(item)}`.toLowerCase()
    if (submittedQuery.trim() && !text.includes(submittedQuery.trim().toLowerCase())) return false
    if (filter === 'Movies') return item.content_type === 'movie' || item.content_type === 'documentary'
    if (filter === 'Series') return item.content_type === 'series'
    if (filter === 'VJ') return Boolean(item.metadata.vj_name)
    if (filter === 'Uganda') return item.country?.toLowerCase().includes('uganda') ?? false
    if (filter === 'Africa') return String(item.metadata.region ?? '').toLowerCase() === 'africa'
    return true
  }), [filter, submittedQuery, state.titles])
  return <main className="inner-page"><div className="page-heading"><p>DISCOVER YOFLIX</p><h1>Search</h1></div><form className="advanced-search" onSubmit={event => {event.preventDefault();setSubmittedQuery(query)}}><Search/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search published titles"/><button type="submit">Search</button></form><div className="filter-row">{['All','Movies','Series','VJ','Uganda','Africa'].map(value=><button type="button" key={value} className={filter===value?'selected':''} onClick={()=>setFilter(value)}>{value}</button>)}</div>{results.length?<PublishedTitleGrid titles={results}/>:<CatalogueStatus loading={state.loading} error={state.error} unavailable={state.unavailable} retry={state.retry}/>}</main>
}

export function DataUsagePage() {
  return <main className="inner-page"><div className="page-heading"><p>LOW-DATA MODE</p><h1>Data usage</h1></div><p>Usage reporting and saved playback preferences are not available until usage tracking is configured. No estimates or unsaved toggles are shown.</p></main>
}

export function DataExportPage() {
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  async function run(action: 'export' | 'delete') {
    setBusy(true)
    setMessage('')
    try {
      const result = action === 'export' ? await requestDataExport() : await requestAccountDeletion()
      setMessage(`${action === 'export' ? 'Export' : 'Deletion'} request submitted${result ? `: ${JSON.stringify(result)}` : '.'}`)
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : `Could not submit ${action} request.`)
    } finally {
      setBusy(false)
    }
  }
  return <main className="inner-page"><div className="page-heading"><p>PRIVACY</p><h1>Export or delete account</h1></div><div className="danger-grid"><article><b>Export personal data</b><p>Request an account data export.</p><button className="secondary-button" disabled={busy} onClick={()=>void run('export')}><Download/> Request export</button></article><article><b>Delete account</b><p>Submit an account deletion request for server-side processing.</p><button className="danger-button" disabled={busy} onClick={()=>void run('delete')}>Request deletion</button></article></div>{message&&<p role="status">{message}</p>}</main>
}

export function AnalyticsPage() {
  return <main className="inner-page"><div className="page-heading"><p>BUSINESS INTELLIGENCE</p><h1>Analytics</h1></div><p>No analytics are displayed until real event and financial data sources are connected.</p></main>
}

export function AdvertisingPage() {
  const [rows,setRows] = useState<{id:string;name:string;status:string;budget:number|null;currency:string}[]>([])
  const [error,setError] = useState('')
  useEffect(()=>{let active=true;async function load(){try{if(!supabase)throw new Error('Supabase is not configured.');const {data,error:queryError}=await supabase.from('ad_campaigns').select('id,name,status,budget,currency').order('created_at',{ascending:false});if(queryError)throw queryError;if(active)setRows(data??[])}catch(reason){if(active)setError(reason instanceof Error?reason.message:'Could not load advertising campaigns.')}}void load();return()=>{active=false}},[])
  return <main className="inner-page"><div className="page-heading"><p>ADVERTISING MARKETPLACE</p><h1>Advertising</h1></div>{error?<p role="alert">{error}</p>:rows.length?<div className="admin-table"><div className="table-head"><b>Campaign</b><b>Status</b><b>Budget</b></div>{rows.map(row=><div className="table-row" key={row.id}><span>{row.name}</span><span>{row.status}</span><span>{row.budget===null?'':`${row.currency} ${row.budget}`}</span></div>)}</div>:<p>No advertising campaigns have been created.</p>}</main>
}

export function EnterprisePage() {
  return <main className="inner-page"><div className="page-heading"><p>YOFLIX FOR BUSINESS</p><h1>Enterprise distribution</h1></div><p>Contact the YOFLIX team to discuss distribution requirements.</p><Link className="secondary-button" to="/contact">Request information</Link></main>
}

export function SupportTicketsPage() {
  const [rows,setRows] = useState<{id:string;subject:string;status:string;priority:string;created_at:string}[]>([])
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  useEffect(()=>{let active=true;async function load(){try{if(!supabase)throw new Error('Supabase is not configured.');const {data:{user},error:userError}=await supabase.auth.getUser();if(userError)throw userError;if(!user)throw new Error('Sign in to view your tickets.');const {data,error:queryError}=await supabase.from('support_tickets').select('id,subject,status,priority,created_at').eq('profile_id',user.id).order('created_at',{ascending:false});if(queryError)throw queryError;if(active)setRows(data??[])}catch(reason){if(active)setError(reason instanceof Error?reason.message:'Could not load support tickets.')}finally{if(active)setLoading(false)}}void load();return()=>{active=false}},[])
  return <main className="inner-page"><div className="page-heading"><p>CUSTOMER SUPPORT</p><h1>Support tickets</h1></div>{loading?<p role="status">Loading your tickets…</p>:error?<p role="alert">{error}</p>:rows.length?rows.map(ticket=><article className="ticket-card" key={ticket.id}><div><h3>{ticket.subject}</h3><p>{new Date(ticket.created_at).toLocaleString()} · {ticket.priority}</p></div><span className="ticket-status">{ticket.status}</span></article>):<p>You have no support tickets. <Link to="/contact">Contact support</Link>.</p>}</main>
}

export function PwaInstallPage() {
  const [instructions,setInstructions] = useState('')
  return <main className="inner-page"><div className="page-heading"><p>INSTALL YOFLIX</p><h1>Install YOFLIX</h1></div><div className="device-grid"><article><Tv/><h3>Android</h3><button className="secondary-button" onClick={()=>setInstructions('In Chrome, open the browser menu and select Install app or Add to Home screen.')}>Show install steps</button></article><article><Tv/><h3>iPhone / iPad</h3><button className="secondary-button" onClick={()=>setInstructions('In Safari, tap Share, then Add to Home Screen.')}>Show install steps</button></article><article><Tv/><h3>Desktop</h3><p>Use your browser’s install control when available.</p></article></div>{instructions&&<p role="status">{instructions}</p>}</main>
}

export function OpsPage() {
  return <main className="inner-page"><div className="page-heading"><p>SYSTEM OPERATIONS</p><h1>Platform health</h1></div><p>Live health checks and maintenance controls require the production operations service. No status is inferred from configuration alone.</p></main>
}

export function CreatorSubmissionPage() {
  const [message,setMessage] = useState('')
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    setError('')
    const form = event.currentTarget
    const values = new FormData(event.currentTarget)
    const title = String(values.get('title') ?? '').trim()
    const description = String(values.get('description') ?? '').trim()
    const type = String(values.get('type') ?? 'movie')
    const country = String(values.get('country') ?? '').trim()
    const genre = String(values.get('genre') ?? '').trim()
    const artwork = values.get('artwork')
    const video = values.get('video')
    if (!(artwork instanceof File) || artwork.size === 0) {
      setError('Select artwork to upload.')
      setBusy(false)
      return
    }
    if (!(video instanceof File)) {
      setError('Select a video to upload.')
      setBusy(false)
      return
    }
    if (artwork.size > 10 * 1024 * 1024) {
      setError('Artwork must be 10 MB or smaller.')
      setBusy(false)
      return
    }
    if (!['image/jpeg','image/png','image/webp'].includes(artwork.type)) {
      setError('Artwork must be a JPEG, PNG, or WebP image.')
      setBusy(false)
      return
    }
    const videoError = videoUploadError(video)
    if (videoError) {
      setError(videoError)
      setBusy(false)
      return
    }
    let titleId = ''
    try {
      if(!supabase)throw new Error('Supabase is not configured.')
      const {data:{user},error:userError}=await supabase.auth.getUser()
      if(userError)throw userError
      if(!user)throw new Error('Sign in with a creator account before submitting a title.')
      const slug=`${title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}-${crypto.randomUUID().slice(0,8)}`
      const {data:created,error:createError}=await supabase.from('titles').insert({slug,title,description,content_type:type,status:'pending',owner_id:user.id,country:country||null,metadata:{genre}}).select('id').single()
      if(createError)throw createError
      titleId=created.id
      const artworkPath=`${created.id}/${crypto.randomUUID()}-${artwork.name.replace(/[^a-zA-Z0-9._-]/g,'-')}`
      const {error:artworkError}=await supabase.storage.from('public-artwork').upload(artworkPath,artwork,{contentType:artwork.type,upsert:false})
      if(artworkError)throw new Error(`Submission was saved, but artwork upload failed: ${artworkError.message}`)
      const {data:publicUrl}=supabase.storage.from('public-artwork').getPublicUrl(artworkPath)
      const {error:updateError}=await supabase.from('titles').update({poster_url:publicUrl.publicUrl,artwork_url:publicUrl.publicUrl}).eq('id',created.id)
      if(updateError)throw new Error(`Artwork uploaded, but could not be linked to the submission: ${updateError.message}`)
      const {data:upload,error:uploadError}=await supabase.functions.invoke('video-storage',{body:{action:'create_upload',title_id:created.id,content_type:video.type}})
      if(uploadError)throw new Error(`Submission and artwork saved, but video upload could not be created: ${uploadError.message}`)
      if(!upload?.path||!upload?.token)throw new Error('Submission and artwork saved, but no secure video upload token was returned.')
      const {error:videoError}=await supabase.storage.from('creator-submissions').uploadToSignedUrl(upload.path,upload.token,video,{contentType:video.type,upsert:false})
      if(videoError)throw new Error(`Submission and artwork saved, but video upload failed: ${videoError.message}`)
      const {data:completed,error:completeError}=await supabase.functions.invoke('video-storage',{body:{action:'complete_upload',title_id:created.id,path:upload.path,content_type:video.type}})
      if(completeError)throw new Error(`Video uploaded but could not be registered: ${completeError.message}`)
      if(completed?.status!=='ready')throw new Error('Video uploaded but is not ready to review.')
      setMessage('Title, artwork, and video were submitted. The private video file is ready for administrator review and publication.')
      form.reset()
    } catch(reason) {
      const detail=reason instanceof Error?reason.message:'Could not submit this title.'
      setError(titleId?`${detail} Submission ID: ${titleId}`:detail)
    } finally {
      setBusy(false)
    }
  }
  return <main className="inner-page"><div className="page-heading"><p>CREATOR STUDIO</p><h1>Submit a title</h1></div><p>Submit original content you are authorized to distribute. Videos are stored privately in Supabase as MP4 or WebM files (max 50 MB); no transcoding is performed. An administrator reviews and publishes submissions.</p><form className="submission-form" onSubmit={submit}><label>Title<input name="title" required maxLength={200}/></label><label>Type<select name="type"><option value="movie">Movie</option><option value="series">Series</option><option value="documentary">Documentary</option></select></label><label>Synopsis<textarea name="description" required maxLength={5000}/></label><label>Country<input name="country" maxLength={100}/></label><label>Genre<input name="genre" maxLength={100}/></label><label>Poster / artwork (JPEG, PNG, WebP; max 10 MB)<input name="artwork" type="file" accept="image/jpeg,image/png,image/webp" required/></label><label>Video file (MP4 or WebM; max 50 MB)<input name="video" type="file" accept="video/mp4,video/webm" required/></label><button className="primary-button" type="submit" disabled={busy}>{busy?'Submitting…':'Submit for review'}</button></form>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}</main>
}

export function CopyrightPage() {
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const values = new FormData(event.currentTarget)
    try {
      await createSupportTicket(String(values.get('subject')??'Copyright complaint'),[
        `Rights holder: ${String(values.get('rightsHolder')??'')}`,
        `Contact: ${String(values.get('email')??'')}`,
        `Disputed title or URL: ${String(values.get('dispute')??'')}`,
        `Statement: ${String(values.get('statement')??'')}`,
      ].join('\n'),'copyright')
      setMessage('Copyright complaint submitted for review.')
      event.currentTarget.reset()
    } catch(reason) {
      setMessage(reason instanceof Error?reason.message:'Could not submit the complaint.')
    } finally {
      setBusy(false)
    }
  }
  return <main className="inner-page"><div className="page-heading"><p>RIGHTS & SAFETY</p><h1>Copyright complaints</h1></div><form className="submission-form" onSubmit={submit}><label>Rights holder name<input name="rightsHolder" required/></label><label>Contact email<input name="email" type="email" required/></label><label>Title or URL in dispute<input name="dispute" required/></label><label>Good-faith statement<textarea name="statement" required/></label><label>Supporting document<input type="file" accept=".pdf,.jpg,.png" disabled/></label><small>File upload is unavailable; include relevant evidence in the statement.</small><button className="primary-button" type="submit" disabled={busy}>Submit complaint</button></form>{message&&<p role="status">{message}</p>}</main>
}
