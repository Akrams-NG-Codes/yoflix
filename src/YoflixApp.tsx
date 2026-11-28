import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { BrowserRouter, Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { supabase } from './lib/supabase'
import { googleAuthErrorMessage } from './lib/google-auth-error'
import { CatalogueStatus } from './lib/CatalogueStatus'
import { titleGenre } from './lib/catalogue-data'
import { usePublishedTitles } from './lib/usePublishedTitles'
import type { PublishedTitle } from './lib/usePublishedTitles'
import { toggleWatchlist } from './lib/yoflixSupabase'
import { videoUploadError } from './lib/video-upload'
import { CheckoutPage, GiftCardPage, LegalPage, LiveEPGPage, LoyaltyPage, NotificationsPage, PartnerDirectoryPage, PlayerPage, RentalsPage, WatchPartyPage } from './RemainingPages'
import { AboutPage, AccountFeaturePage, CollectionPage, ContactPage, EmailVerificationPage, GenresPage, LiveEventsPage, PaymentResultPage, PersonProfilePage, ProfilesPage, SeriesDetailsPage } from './RemainingPages2'
import { AdvancedSearchPage, AdvertisingPage, AnalyticsPage, CopyrightPage, CreatorSubmissionPage, DataExportPage, DataUsagePage, EnterprisePage, OpsPage, PwaInstallPage, SupportTicketsPage } from './AllFeatures'
import {
  Bell, CircleHelp, CreditCard, Gift, Globe2, Heart, Home, LayoutDashboard,
  LogOut, Menu, Play, Plus, Search, Settings, ShieldCheck, Tv, Upload, User, X,
} from 'lucide-react'

function Logo({ compact = false }: { compact?: boolean }) {
  return <Link className={`logo ${compact ? 'compact' : ''}`} to="/"><span className="logo-mark"><span /></span><b>YOFLIX</b></Link>
}

function Shell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [search, setSearch] = useState('')
  const navigate = useNavigate()
  const { titles, loading, error, retry, unavailable } = usePublishedTitles()
  const results = useMemo(() => search ? titles.filter(item => item.title.toLowerCase().includes(search.toLowerCase())) : [], [search, titles])

  return <div className="app-shell">
    <header className="topbar">
      <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Menu"><Menu size={22}/></button>
      <Logo />
      <nav className={menuOpen ? 'nav open' : 'nav'}>
        <NavLink to="/" end>Home</NavLink><NavLink to="/browse/movies">Movies</NavLink><NavLink to="/browse/series">Series</NavLink><NavLink to="/browse/african">African</NavLink><NavLink to="/browse/uganda">Uganda</NavLink><NavLink to="/browse/vj">VJ Movies</NavLink><NavLink to="/genres">Genres</NavLink><NavLink to="/live">Live TV</NavLink><NavLink to="/live/events">Events</NavLink><NavLink to="/pricing">Subscribe</NavLink><NavLink to="/list">My List</NavLink>
      </nav>
      <div className="top-actions">
        <button className="icon-button" onClick={() => setSearchOpen(true)} aria-label="Search"><Search size={21}/></button>
        <button className="icon-button notification" onClick={() => navigate('/notifications')} aria-label="Notifications"><Bell size={20}/></button>
        <button className="profile-button" onClick={() => setProfileOpen(!profileOpen)} aria-label="Profile"><span className="avatar">Y</span></button>
        {profileOpen && <div className="profile-menu">
          <button onClick={() => navigate('/account')}><User size={16}/> Manage profiles</button>
          <button onClick={() => navigate('/account')}><Settings size={16}/> Account settings</button>
          <button onClick={() => navigate('/admin')}><ShieldCheck size={16}/> Admin dashboard</button>
          <button onClick={() => navigate('/support')}><CircleHelp size={16}/> Help centre</button>
          <button onClick={async () => { if (!supabase) { setProfileError('Supabase is not configured.'); return } const {error}=await supabase.auth.signOut(); if(error){setProfileError(error.message);return} navigate('/auth') }}><LogOut size={16}/> Sign out</button>
          {profileError&&<p role="alert">{profileError}</p>}
        </div>}
      </div>
    </header>

    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/browse/:category" element={<BrowsePage />} />
      <Route path="/browse/genre/:genre" element={<CollectionPage title="Genre Collection" />} />
      <Route path="/browse/african" element={<CollectionPage title="African Cinema" subtitle="Stories from across the continent" />} />
      <Route path="/browse/uganda" element={<CollectionPage title="Ugandan Entertainment" subtitle="Uganda's leading movies, series and originals" />} />
      <Route path="/browse/international" element={<CollectionPage title="International Movies" subtitle="Award-winning entertainment from around the world" />} />
      <Route path="/genres" element={<GenresPage />} />
      <Route path="/details/:title" element={<DetailsPage />} />
      <Route path="/series/:title" element={<SeriesDetailsPage />} />
      <Route path="/vj/:name" element={<PersonProfilePage kind="vj" />} />
      <Route path="/creator/:name" element={<PersonProfilePage kind="creator" />} />
      <Route path="/live" element={<LivePage />} />
      <Route path="/live/events" element={<LiveEventsPage />} />
      <Route path="/search" element={<AdvancedSearchPage />} />
      <Route path="/data-usage" element={<DataUsagePage />} />
      <Route path="/export-delete" element={<DataExportPage />} />
      <Route path="/analytics" element={<AnalyticsPage />} />
      <Route path="/advertising" element={<AdvertisingPage />} />
      <Route path="/enterprise" element={<EnterprisePage />} />
      <Route path="/tickets" element={<SupportTicketsPage />} />
      <Route path="/install" element={<PwaInstallPage />} />
      <Route path="/operations" element={<OpsPage />} />
      <Route path="/submit-title" element={<CreatorSubmissionPage />} />
      <Route path="/copyright" element={<CopyrightPage />} />
      <Route path="/pricing" element={<PricingPage />} />
      <Route path="/account" element={<AccountPage />} />
      <Route path="/profiles" element={<ProfilesPage />} />
      <Route path="/account/:feature" element={<AccountFeatureRoute />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/verify-email" element={<EmailVerificationPage />} />
      <Route path="/payment/success" element={<PaymentResultPage success />} />
      <Route path="/payment/cancelled" element={<PaymentResultPage success={false} />} />
      <Route path="/admin/*" element={<AdminPage />} />
      <Route path="/creator/*" element={<CreatorPage />} />
      <Route path="/support" element={<SupportPage />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/rentals" element={<RentalsPage />} />
      <Route path="/payment/checkout" element={<CheckoutPage />} />
      <Route path="/loyalty" element={<LoyaltyPage />} />
      <Route path="/gifts" element={<GiftCardPage />} />
      <Route path="/watch-party" element={<WatchPartyPage />} />
      <Route path="/epg" element={<LiveEPGPage />} />
      <Route path="/player" element={<PlayerPage />} />
      <Route path="/notifications" element={<NotificationsPage />} />
      <Route path="/partners" element={<PartnerDirectoryPage />} />
      <Route path="/legal/:type" element={<LegalRoute />} />
      <Route path="/list" element={<AccountFeaturePage type="watchlist" />} />
      <Route path="*" element={<BrowsePage />} />
    </Routes>

    <nav className="mobile-nav">
      <Link to="/"><Home size={20}/><span>Home</span></Link><button onClick={() => setSearchOpen(true)}><Search size={20}/><span>Search</span></button>
      <Link to="/live"><Tv size={20}/><span>Live</span></Link><Link to="/account"><User size={20}/><span>My YOFLIX</span></Link>
    </nav>

    {searchOpen && <div className="modal-backdrop" onMouseDown={() => setSearchOpen(false)}><div className="search-modal" onMouseDown={e => e.stopPropagation()}>
      <div className="search-bar"><Search size={21}/><input autoFocus value={search} onChange={e => setSearch(e.target.value)} placeholder="Titles, people, genres"/><button onClick={() => setSearchOpen(false)}><X size={20}/></button></div>
      {search && <div className="search-results">{results.length ? results.map(item => <button key={item.id} onClick={() => {setSearchOpen(false); navigate(`/details/${encodeURIComponent(item.slug)}`)}}>{item.poster_url && <img src={item.poster_url} alt=""/>}<span><b>{item.title}</b><small>{titleGenre(item)}{item.release_year ? ` · ${item.release_year}` : ''}</small></span></button>) : <CatalogueStatus loading={loading} error={error} unavailable={unavailable} retry={retry}/>}</div>}
    </div></div>}
  </div>
}

function MediaCard({ item, wide = false }: { item: PublishedTitle; wide?: boolean }) {
  const [saved, setSaved] = useState(false)
  const [message, setMessage] = useState('')
  const navigate = useNavigate()
  async function saveToList() {
    if (saved) return
    if (!supabase) { setMessage('Sign-in and catalogue services are not configured.'); return }
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error) { setMessage(error.message); return }
    if (!user) { navigate('/auth'); return }
    try {
      await toggleWatchlist(user.id, item.id, false)
      setSaved(true)
      setMessage('Added to My List.')
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : 'Could not update My List.')
    }
  }
  return <article className={`media-card ${wide ? 'wide' : ''}`}>
    <div className="poster">{item.poster_url && <img src={item.poster_url} alt={item.title}/>}<div className="card-overlay">
      <button className="round-play" onClick={() => navigate(`/details/${encodeURIComponent(item.slug)}`)} aria-label={`View ${item.title}`}><Play fill="currentColor" size={18}/></button>
      <button className={`round-add ${saved ? 'saved' : ''}`} onClick={saveToList} aria-label={`Add ${item.title} to My List`} disabled={saved}>{saved ? '✓' : <Plus size={17}/>}</button>
    </div></div>
    <div className="card-meta"><h3>{item.title}</h3><p>{[item.age_rating, item.release_year, titleGenre(item)].filter(Boolean).map(value => <span key={value}>{value}</span>)}</p>{message && <small role="status">{message}</small>}</div>
  </article>
}

function CatalogueMessage({state}:{state:ReturnType<typeof usePublishedTitles>}) {
  return <CatalogueStatus loading={state.loading} error={state.error} unavailable={state.unavailable} retry={state.retry}/>
}

function HomePage() {
  const state = usePublishedTitles()
  const featured = state.titles[0]
  const artwork = featured?.artwork_url || featured?.poster_url
  const background = artwork ? { backgroundImage: `linear-gradient(90deg,rgba(8,8,12,.98) 0%,rgba(8,8,12,.72) 58%,rgba(8,8,12,.3)),url("${artwork}")` } : undefined
  return <><section className="hero-section" style={background}>
    {featured ? <div className="hero-content"><p className="hero-eyebrow"><span/> YOFLIX</p><h1>{featured.title}</h1>
      <div className="hero-facts">{featured.release_year && <span>{featured.release_year}</span>}{featured.age_rating && <span className="rating">{featured.age_rating}</span>}{featured.country && <span>{featured.country}</span>}</div>
      {featured.description && <p className="hero-description">{featured.description}</p>}<div className="hero-buttons"><Link className="primary-button" to={`/details/${encodeURIComponent(featured.slug)}`}><Play fill="currentColor" size={18}/> View title</Link></div>
    </div> : <div className="hero-content"><p className="hero-eyebrow"><span/> YOFLIX</p><h1>Your catalogue starts here</h1><CatalogueMessage state={state}/></div>}
  </section>
  {state.titles.length > 0 && <section className="catalogue"><h2>Published titles</h2><div className="content-grid">{state.titles.map(item => <MediaCard key={item.id} item={item}/>)}</div></section>}</>
}

function BrowsePage() {
  const { category = '' } = useParams()
  const state = usePublishedTitles()
  const categoryKey = category.toLowerCase()
  const title = categoryKey === 'series' ? 'Series' : categoryKey === 'vj' ? 'VJ titles' : categoryKey === 'african' ? 'African titles' : categoryKey === 'uganda' ? 'Ugandan titles' : categoryKey === 'movies' ? 'Movies' : categoryKey === 'list' ? 'Published titles' : 'Browse titles'
  const items = state.titles.filter(item => {
    if (categoryKey === 'series') return item.content_type === 'series'
    if (categoryKey === 'movies') return item.content_type === 'movie' || item.content_type === 'documentary'
    if (categoryKey === 'live') return item.content_type === 'live'
    if (categoryKey === 'events') return item.content_type === 'event'
    if (categoryKey === 'vj') return Boolean(item.metadata.vj_name)
    if (categoryKey === 'african') return String(item.metadata.region ?? '').toLowerCase() === 'africa'
    if (categoryKey === 'uganda') return item.country?.toLowerCase().includes('uganda') ?? false
    return true
  })
  return <main className="inner-page"><div className="page-heading"><p>EXPLORE YOFLIX</p><h1>{title}</h1></div>{items.length ? <div className="content-grid">{items.map(item => <MediaCard key={item.id} item={item}/>)}</div> : <CatalogueMessage state={state}/>}</main>
}

function DetailsPage() {
  const { title: slug = '' } = useParams()
  const state = usePublishedTitles()
  const navigate = useNavigate()
  const item = state.titles.find(entry => entry.slug === slug || entry.id === slug)
  const artwork = item?.artwork_url || item?.poster_url
  if (!item) return <main className="inner-page"><CatalogueMessage state={state}/></main>
  return <main className="details-page" style={artwork ? {backgroundImage:`linear-gradient(90deg,#09090d 5%,rgba(9,9,13,.9) 48%,rgba(9,9,13,.25)),url("${artwork}")`} : undefined}><div className="details-content"><p className="hero-eyebrow"><span/> {item.content_type.toUpperCase()}</p><h1>{item.title}</h1><div className="hero-facts">{item.release_year && <span>{item.release_year}</span>}{item.age_rating && <span className="rating">{item.age_rating}</span>}{item.country && <span>{item.country}</span>}</div>{item.description && <p>{item.description}</p>}<div className="hero-buttons"><button className="primary-button" onClick={()=>navigate(`/player?title=${encodeURIComponent(item.id)}`)}><Play fill="currentColor"/> Play</button></div>{titleGenre(item) && <div className="detail-grid"><span><b>Genre</b> {titleGenre(item)}</span></div>}</div></main>
}

function LivePage() {
  const state = usePublishedTitles()
  const live = state.titles.filter(item => item.content_type === 'live')
  return <main className="inner-page"><div className="page-heading"><p>LIVE</p><h1>Live TV & Events</h1></div>{live.length ? <div className="content-grid">{live.map(item => <MediaCard key={item.id} item={item}/>)}</div> : <CatalogueMessage state={state}/>}</main>
}

function PricingPage() {const [plans,setPlans]=useState<{id:string;name:string;currency:string;amount:number;interval:string}[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState<string|null>(null);useEffect(()=>{let active=true;async function load(){try{if(!supabase)throw new Error('Supabase is not configured.');const {data,error:queryError}=await supabase.from('subscription_plans').select('id,name,currency,amount,interval').eq('active',true);if(queryError)throw queryError;if(active)setPlans(data??[])}catch(reason){if(active)setError(reason instanceof Error?reason.message:'Could not load subscription plans.')}finally{if(active)setLoading(false)}}void load();return()=>{active=false}},[]);return <main className="pricing-page"><div className="page-heading"><p>SUBSCRIPTION</p><h1>Plans</h1></div>{loading?<p role="status">Loading available plans…</p>:error?<p role="alert">{error}</p>:plans.length?<div className="plan-grid">{plans.map(plan=><article className="plan-card" key={plan.id}><h2>{plan.name}</h2><strong>{new Intl.NumberFormat(undefined,{style:'currency',currency:plan.currency,maximumFractionDigits:0}).format(plan.amount)}</strong><small>/ {plan.interval}</small><Link className="primary-button" to={`/payment/checkout?plan=${encodeURIComponent(plan.id)}`}>Continue</Link></article>)}</div>:<p>No subscription plans are available yet.</p>}</main>}

function AccountPage() {
  const [displayName,setDisplayName]=useState('')
  const [message,setMessage]=useState('')
  useEffect(()=>{let active=true;async function load(){if(!supabase){setMessage('Supabase is not configured.');return}try{const {data:{user},error:userError}=await supabase.auth.getUser();if(userError)throw userError;if(!user){setMessage('Sign in to see account details.');return}const {data,error}=await supabase.from('profiles').select('display_name').eq('id',user.id).maybeSingle();if(error)throw error;if(active)setDisplayName(data?.display_name||user.email||'')}catch(reason){if(active)setMessage(reason instanceof Error?reason.message:'Could not load account details.')}}void load();return()=>{active=false}},[])
  return <main className="dashboard-page"><aside><Logo compact/><Link className="selected" to="/account"><LayoutDashboard/>Overview</Link><Link to="/list"><Heart/>My List</Link><Link to="/pricing"><CreditCard/>Subscriptions</Link><Link to="/gifts"><Gift/>Gift cards</Link><Link to="/account/security"><ShieldCheck/>Security</Link></aside><section className="dashboard-content"><div className="page-heading"><p>CUSTOMER ACCOUNT</p><h1>{displayName ? `Account: ${displayName}` : 'Account'}</h1></div>{message&&<p role="status">{message}</p>}<div className="account-cards"><Link to="/list"><Heart/><div><h3>My List</h3><p>View saved titles</p></div></Link><Link to="/pricing"><CreditCard/><div><h3>Subscription</h3><p>View available plans</p></div></Link><Link to="/account/security"><ShieldCheck/><div><h3>Security</h3><p>Manage account security</p></div></Link></div></section></main>}

function AdminPage() {
  const [authorized,setAuthorized]=useState(false)
  const [checking,setChecking]=useState(true)
  const [error,setError]=useState('')
  const [titles,setTitles]=useState<PublishedTitle[]>([])
  const [loadingTitles,setLoadingTitles]=useState(false)
  const [submitting,setSubmitting]=useState(false)
  const [message,setMessage]=useState('')
  const [assetStatus,setAssetStatus]=useState<Record<string,string>>({})
  const [refreshCount,setRefreshCount]=useState(0)
  useEffect(()=>{let active=true;async function check(){try{if(!supabase)throw new Error('Supabase is not configured.');const {data:{user},error:userError}=await supabase.auth.getUser();if(!user)throw new Error('Sign in with an administrator account.');if(userError)throw userError;const {data,error:roleError}=await supabase.rpc('has_admin_access');if(roleError)throw roleError;if(data!==true)throw new Error('Administrator access is required.');if(active)setAuthorized(true)}catch(reason){const detail=reason instanceof Error?reason.message:'Unable to verify administrator access.';if(active)setError(detail.includes('session missing')?'Sign in with an administrator account.':detail)}finally{if(active)setChecking(false)}}void check();return()=>{active=false}},[])
  useEffect(()=>{if(!authorized)return;let active=true;async function load(){setLoadingTitles(true);try{const {data,error:queryError}=await supabase!.from('titles').select('*').order('created_at',{ascending:false});if(queryError)throw queryError;if(active)setTitles(data??[])}catch(reason){if(active)setError(reason instanceof Error?reason.message:'Could not load content records.')}finally{if(active)setLoadingTitles(false)}}void load();return()=>{active=false}},[authorized,refreshCount])
  async function submitTitle(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(!supabase)return
    setSubmitting(true);setError('');setMessage('')
    const form=event.currentTarget
    const values=new FormData(form)
    const title=String(values.get('title')??'').trim()
    const description=String(values.get('description')??'').trim()
    const contentType=String(values.get('content_type')??'movie')
    const country=String(values.get('country')??'').trim()
    const genre=String(values.get('genre')??'').trim()
    const year=String(values.get('release_year')??'')
    const ageRating=String(values.get('age_rating')??'').trim()
    const artwork=values.get('artwork')
    const video=values.get('video')
    if(!(artwork instanceof File)||artwork.size===0){setError('Select artwork to upload.');setSubmitting(false);return}
    if(!(video instanceof File)){setError('Select a video to upload.');setSubmitting(false);return}
    if(artwork.size>10*1024*1024){setError('Artwork must be 10 MB or smaller.');setSubmitting(false);return}
    if(!['image/jpeg','image/png','image/webp'].includes(artwork.type)){setError('Artwork must be a JPEG, PNG, or WebP image.');setSubmitting(false);return}
    const videoError=videoUploadError(video)
    if(videoError){setError(videoError);setSubmitting(false);return}
    let titleId=''
    try{
      const {data:{user},error:userError}=await supabase.auth.getUser()
      if(userError)throw userError
      if(!user)throw new Error('Your session expired. Sign in again.')
      const slug=`${title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}-${crypto.randomUUID().slice(0,8)}`
      const {data:created,error:createError}=await supabase.from('titles').insert({slug,title,description:description||null,content_type:contentType,status:'draft',release_year:year?Number(year):null,age_rating:ageRating||null,country:country||null,owner_id:user.id,metadata:{genre}}).select('id').single()
      if(createError)throw createError
      titleId=created.id
      const artworkPath=`${created.id}/${crypto.randomUUID()}-${artwork.name.replace(/[^a-zA-Z0-9._-]/g,'-')}`
      const {error:artworkError}=await supabase.storage.from('public-artwork').upload(artworkPath,artwork,{contentType:artwork.type,upsert:false})
      if(artworkError)throw new Error(`Title draft was created, but artwork upload failed: ${artworkError.message}`)
      const {data:publicUrl}=supabase.storage.from('public-artwork').getPublicUrl(artworkPath)
      const {error:updateError}=await supabase.from('titles').update({poster_url:publicUrl.publicUrl,artwork_url:publicUrl.publicUrl}).eq('id',created.id)
      if(updateError)throw new Error(`Artwork uploaded, but title artwork could not be linked: ${updateError.message}`)
      const {data:upload,error:uploadError}=await supabase.functions.invoke('video-storage',{body:{action:'create_upload',title_id:created.id,content_type:video.type}})
      if(uploadError)throw new Error(`Draft and artwork saved, but video upload could not be created: ${uploadError.message}`)
      if(!upload?.path||!upload?.token)throw new Error('Draft and artwork saved, but no secure video upload token was returned.')
      const {error:videoError}=await supabase.storage.from('creator-submissions').uploadToSignedUrl(upload.path,upload.token,video,{contentType:video.type,upsert:false})
      if(videoError)throw new Error(`Draft and artwork saved, but video upload failed: ${videoError.message}`)
      const {data:completed,error:completeError}=await supabase.functions.invoke('video-storage',{body:{action:'complete_upload',title_id:created.id,path:upload.path,content_type:video.type}})
      if(completeError)throw new Error(`Video uploaded but could not be registered: ${completeError.message}`)
      if(completed?.status!=='ready')throw new Error('Video uploaded but is not ready to review.')
      setAssetStatus(current=>({...current,[created.id]:'ready'}))
      setMessage('Title draft, artwork, and private video file were saved. The video is ready for review and publication.')
      form.reset()
      setRefreshCount(value=>value+1)
    }catch(reason){
      const detail=reason instanceof Error?reason.message:'Content upload failed.'
      setError(titleId?`${detail} Draft title ID: ${titleId}`:detail)
      if(titleId)setRefreshCount(value=>value+1)
    }finally{setSubmitting(false)}
  }
  async function checkProcessing(titleId:string){
    if(!supabase)return
    setError('')
    try{
      const {data,error:statusError}=await supabase.functions.invoke('video-storage',{body:{action:'check_status',title_id:titleId}})
      if(statusError)throw statusError
      if(!data?.status)throw new Error('No processing status was returned.')
      setAssetStatus(current=>({...current,[titleId]:data.status}))
    }catch(reason){setError(reason instanceof Error?reason.message:'Could not check video processing status.')}
  }
  async function publish(titleId:string){
    if(!supabase)return
    setError('')
    try{
      const {data:assets,error:assetError}=await supabase.from('video_assets').select('status').eq('title_id',titleId).in('provider',['cloudflare_stream','supabase_storage']).eq('status','ready').limit(1)
      if(assetError)throw assetError
      if(!assets?.length)throw new Error('Cannot publish until a video asset is ready.')
      const {error:actionError}=await supabase.functions.invoke('admin-action',{body:{action:'publish_title',target_id:titleId}})
      if(actionError)throw actionError
      setMessage('Title published.')
      setRefreshCount(value=>value+1)
    }catch(reason){setError(reason instanceof Error?reason.message:'Could not publish title.')}
  }
  if(checking)return <main className="inner-page"><p role="status">Verifying administrator access…</p></main>
  if(!authorized)return <main className="inner-page"><div className="page-heading"><p>ADMINISTRATION</p><h1>Admin dashboard</h1></div><p role="alert">{error||'Administrator access is required.'}</p><Link className="secondary-button" to="/auth">Sign in</Link></main>
  return <main className="dashboard-page admin"><aside><Logo compact/><p className="side-label">ADMINISTRATION</p><Link className="selected" to="/admin">Content</Link><Link to="/analytics">Analytics</Link><Link to="/tickets">Support tickets</Link><Link to="/operations">Operations</Link></aside><section className="dashboard-content"><div className="page-heading"><p>YOFLIX CONTROL ROOM</p><h1>Content management</h1></div><section className="auth-card"><h2>Upload original content</h2><p>Videos are stored privately in Supabase as MP4 or WebM files (max 50 MB); they are not transcoded. Titles remain drafts until an administrator publishes them.</p><form className="submission-form" onSubmit={submitTitle}><label>Title<input name="title" required maxLength={200}/></label><label>Content type<select name="content_type"><option value="movie">Movie</option><option value="series">Series</option><option value="documentary">Documentary</option><option value="live">Live channel/event</option><option value="event">Event</option></select></label><label>Description<textarea name="description" maxLength={5000}/></label><label>Release year<input name="release_year" type="number" min="1888" max="2200"/></label><label>Age rating<input name="age_rating" maxLength={20}/></label><label>Country<input name="country" maxLength={100}/></label><label>Genre<input name="genre" maxLength={100}/></label><label>Poster / artwork (JPEG, PNG, WebP; max 10 MB)<input name="artwork" type="file" accept="image/jpeg,image/png,image/webp" required/></label><label>Video file (MP4 or WebM; max 50 MB)<input name="video" type="file" accept="video/mp4,video/webm" required/></label><button className="primary-button" type="submit" disabled={submitting}><Upload/> {submitting?'Uploading…':'Create draft and upload'}</button></form></section>{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}<h2>Content records</h2>{loadingTitles?<p role="status">Loading content…</p>:titles.length?titles.map(item=><article className="ticket-card" key={item.id}><div><h3>{item.title}</h3><p>{item.status} · {item.content_type}{item.release_year?` · ${item.release_year}`:''}</p>{assetStatus[item.id]&&<p>Video: {assetStatus[item.id]}</p>}</div><div>{item.status!=='published'&&<button className="secondary-button" onClick={()=>void checkProcessing(item.id)}>Check video status</button>}{item.status!=='published'&&<button className="primary-button" disabled={assetStatus[item.id]!=='ready'} onClick={()=>void publish(item.id)}>Publish</button>}</div></article>):<p>No titles have been uploaded.</p>}</section></main>
}

function CreatorPage() {
  const [titles, setTitles] = useState<PublishedTitle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [assetStatus, setAssetStatus] = useState<Record<string, string>>({})
  useEffect(() => {
    let active = true
    async function load() {
      try {
        if (!supabase) throw new Error('Supabase is not configured.')
        const { data: { user }, error: userError } = await supabase.auth.getUser()
        if (userError) throw userError
        if (!user) throw new Error('Sign in with a creator account to view your submissions.')
        const { data, error: queryError } = await supabase.from('titles').select('*').eq('owner_id', user.id).order('created_at', { ascending: false })
        if (queryError) throw queryError
        if (active) setTitles(data ?? [])
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not load creator titles.')
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => { active = false }
  }, [])

  async function checkProcessing(titleId: string) {
    if (!supabase) return
    setError('')
    try {
      const { data, error: statusError } = await supabase.functions.invoke('video-storage', { body: { action: 'check_status', title_id: titleId } })
      if (statusError) throw statusError
      if (!data?.status) throw new Error('No processing status was returned.')
      setAssetStatus(current => ({ ...current, [titleId]: data.status }))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not check video processing status.')
    }
  }

  return <main className="dashboard-page creator"><aside><Logo compact/><p className="side-label">PARTNER PORTAL</p><Link to="/creator">Overview</Link><Link to="/submit-title">Submit title</Link><Link to="/analytics">Analytics</Link><Link to="/account">Account</Link></aside><section className="dashboard-content"><div className="page-heading"><p>CREATOR STUDIO</p><h1>Creator portal</h1></div><Link className="primary-button" to="/submit-title">Submit title</Link><h2>Your submissions</h2>{loading?<p role="status">Loading submissions…</p>:error?<p role="alert">{error}</p>:titles.length?<div className="partner-table">{titles.map(item=><article key={item.id}><h3>{item.title}</h3><span>{item.status}</span><p>{item.description}</p>{assetStatus[item.id]&&<p role="status">Video: {assetStatus[item.id]}</p>}{item.status!=='published'&&<button className="secondary-button" onClick={()=>void checkProcessing(item.id)}>Check video status</button>}</article>)}</div>:<p>You have not submitted any titles yet.</p>}</section></main>
}

function SupportPage() {return <main className="support-page"><div className="page-heading"><p>YOFLIX SUPPORT</p><h1>How can we help?</h1></div><p>Browse account and privacy options or submit a support request.</p><div className="account-cards"><Link to="/contact"><CircleHelp/><div><h3>Contact support</h3><p>Open a support request</p></div></Link><Link to="/tickets"><ShieldCheck/><div><h3>Support tickets</h3><p>View your submitted requests</p></div></Link><Link to="/export-delete"><ShieldCheck/><div><h3>Privacy requests</h3><p>Export or delete account data</p></div></Link></div></main>}

function AuthPage() {
  const client=supabase
  const [mode,setMode]=useState<'login'|'register'|'recover'>('login')
  const [message,setMessage]=useState('')
  async function submit(e:FormEvent){e.preventDefault(); const form=e.currentTarget as HTMLFormElement; const data=new FormData(form); const email=String(data.get('email')); if(!client){setMessage('Supabase credentials are not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable authentication.');return}try{const result=mode==='register'?await client.auth.signUp({email,password:String(data.get('password')),options:{emailRedirectTo:window.location.origin+'/verify-email'}}):mode==='recover'?await client.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/auth'}):await client.auth.signInWithPassword({email,password:String(data.get('password'))});if(result.error)throw result.error;setMessage(mode==='recover'?'Password recovery email requested.':mode==='register'?'Check your email to verify your account.':'Authentication completed.')}catch(error){setMessage(error instanceof Error?error.message:'Authentication failed.')}}
  async function googleSignIn(){if(!client)return;try{const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin}});if(error)throw error}catch(reason){setMessage(googleAuthErrorMessage(reason))}}
  return <main className="auth-page"><section className="auth-card"><Logo/><h1>{mode==='login'?'Welcome back':mode==='register'?'Create account':'Recover account'}</h1><p>{mode==='login'?'Sign in to continue watching':'Enter your details to continue'}</p>{!client&&<div className="form-message" role="alert">Authentication is not connected yet. The site owner must set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel, then redeploy.</div>}<form onSubmit={submit}><label>Email address<input name="email" type="email" required placeholder="you@example.com"/></label>{mode!=='recover'&&<label>Password<input name="password" type="password" required minLength={8} placeholder="Minimum 8 characters"/></label>}<button className="primary-button" type="submit">{mode==='login'?'Sign in':mode==='register'?'Create account':'Send recovery link'}</button></form>{message&&<div className="form-message" role="status">{message}</div>}<div className="auth-links">{mode==='login'?<><button onClick={()=>setMode('register')}>Create account</button><button onClick={()=>setMode('recover')}>Forgot password?</button></>:<button onClick={()=>setMode('login')}>Back to sign in</button>}</div>{client&&<button className="google-button" onClick={()=>void googleSignIn()}><Globe2/> Continue with Google</button>}</section></main>
}

function AccountFeatureRoute(){const {feature='settings'}=useParams();return <AccountFeaturePage type={feature}/>}

function LegalRoute(){const {type='terms'}=useParams();return <LegalPage type={type}/>}

export default function YoflixApp(){return <BrowserRouter><Shell/></BrowserRouter>}
