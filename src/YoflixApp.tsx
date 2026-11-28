import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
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
  Bell, CircleHelp, CreditCard, FileVideo, Gift, Globe2, Heart, Home, LayoutDashboard,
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
  const location = useLocation()
  const [maintenanceStatus,setMaintenanceStatus]=useState<'checking'|'enabled'|'disabled'|'unavailable'>(supabase?'checking':'unavailable')
  const [maintenanceError,setMaintenanceError]=useState('')
  const { titles, loading, error, retry, unavailable } = usePublishedTitles()
  const results = useMemo(() => search ? titles.filter(item => item.title.toLowerCase().includes(search.toLowerCase())) : [], [search, titles])

  useEffect(()=>{
    if(!supabase)return
    let active=true
    async function checkMaintenance(){
      const {data,error:checkError}=await supabase!.rpc('is_maintenance_enabled')
      if(!active)return
      if(checkError){setMaintenanceError(checkError.message);setMaintenanceStatus('unavailable');return}
      setMaintenanceError('')
      setMaintenanceStatus(data===true?'enabled':'disabled')
    }
    const refresh=()=>void checkMaintenance()
    window.addEventListener('yoflix:maintenance-updated',refresh)
    void checkMaintenance()
    return()=>{active=false;window.removeEventListener('yoflix:maintenance-updated',refresh)}
  },[])

  const maintenanceExempt=['/admin','/auth'].some(path=>location.pathname===path||location.pathname.startsWith(`${path}/`))
  if(maintenanceStatus==='checking'&&!maintenanceExempt)return <main className="maintenance-page"><p role="status">Checking service availability…</p></main>
  if(maintenanceStatus==='enabled'&&!maintenanceExempt)return <main className="maintenance-page"><div><ShieldCheck size={38}/><p className="hero-eyebrow">YOFLIX MAINTENANCE</p><h1>We’ll be right back</h1><p>YOFLIX is temporarily unavailable while maintenance is in progress.</p><Link className="secondary-button" to="/auth">Administrator sign in</Link></div></main>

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

    {maintenanceError&&<p className="maintenance-warning" role="alert">Service availability could not be verified. Normal access continues, but maintenance mode may not be enforced.</p>}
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
  type Tab = 'overview' | 'content' | 'submissions' | 'support' | 'users' | 'operations'
  type Ticket = { id: string; profile_id: string | null; subject: string; body: string | null; status: string; priority: string; created_at: string }
  type AdminTitle = PublishedTitle & { created_at: string }
  type TicketMessage = { id: string; author_id: string | null; body: string; created_at: string }
  type AuditEntry = { id: string; action: string; entity_type: string; created_at: string; metadata: Record<string, unknown> | null }
  type AdminUser = { id: string; email: string | null; display_name: string | null; profile_role: string; assigned_roles: string[]; created_at: string; last_sign_in_at: string | null; banned_until: string | null; is_suspended: boolean; email_confirmed_at: string | null }
  const [authorized,setAuthorized]=useState(false)
  const [checking,setChecking]=useState(true)
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const [tab,setTab]=useState<Tab>('overview')
  const [titles,setTitles]=useState<AdminTitle[]>([])
  const [tickets,setTickets]=useState<Ticket[]>([])
  const [users,setUsers]=useState<AdminUser[]>([])
  const [userPage,setUserPage]=useState(1)
  const [userHasMore,setUserHasMore]=useState(false)
  const [userQuery,setUserQuery]=useState('')
  const [ticketMessages,setTicketMessages]=useState<TicketMessage[]>([])
  const [selectedTicket,setSelectedTicket]=useState('')
  const [reply,setReply]=useState('')
  const [ticketStatus,setTicketStatus]=useState('open')
  const [auditEntries,setAuditEntries]=useState<AuditEntry[]>([])
  const [maintenance,setMaintenance]=useState(false)
  const [counts,setCounts]=useState({titles:0,published:0,pending:0,tickets:0})
  const [loading,setLoading]=useState(false)
  const [submitting,setSubmitting]=useState(false)
  const [assetStatus,setAssetStatus]=useState<Record<string,string>>({})
  const [refreshCount,setRefreshCount]=useState(0)
  const [query,setQuery]=useState('')
  const [statusFilter,setStatusFilter]=useState('all')
  const [editingTitle,setEditingTitle]=useState<PublishedTitle|null>(null)

  useEffect(()=>{let active=true;async function check(){try{if(!supabase)throw new Error('Supabase is not configured.');const {data:{user},error:userError}=await supabase.auth.getUser();if(userError)throw userError;if(!user)throw new Error('Sign in with an administrator account.');const {data,error:roleError}=await supabase.rpc('has_admin_access');if(roleError)throw roleError;if(data!==true)throw new Error('Administrator access is required.');if(active)setAuthorized(true)}catch(reason){const detail=reason instanceof Error?reason.message:'Unable to verify administrator access.';if(active)setError(detail.includes('session missing')?'Sign in with an administrator account.':detail)}finally{if(active)setChecking(false)}}void check();return()=>{active=false}},[])

  useEffect(()=>{
    if(!authorized||!supabase)return
    let active=true
    async function load(){
      setLoading(true)
      setError('')
      try{
        if(tab==='overview'||tab==='content'||tab==='submissions'){
          const {data:rows,error:titlesError}=await supabase!.from('titles').select('*').order('created_at',{ascending:false})
          if(titlesError)throw titlesError
          if(active){
            const titleRows=(rows??[]) as AdminTitle[]
            setTitles(titleRows)
            setCounts(current=>({...current,titles:titleRows.length,published:titleRows.filter(item=>item.status==='published').length,pending:titleRows.filter(item=>item.status==='pending').length}))
            const ids=titleRows.map(item=>item.id)
            if(ids.length){
              const {data:assets,error:assetsError}=await supabase!.from('video_assets').select('title_id,status').in('title_id',ids).in('provider',['supabase_storage','cloudflare_stream']).order('created_at',{ascending:false})
              if(assetsError)throw assetsError
              const states:Record<string,string>={}
              for(const asset of assets??[])if(!states[asset.title_id])states[asset.title_id]=asset.status
              setAssetStatus(states)
            }else setAssetStatus({})
          }
        }
        if(tab==='overview'||tab==='support'){
          const {data:rows,error:ticketsError}=await supabase!.from('support_tickets').select('id,profile_id,subject,body,status,priority,created_at').order('created_at',{ascending:false}).limit(100)
          if(ticketsError)throw ticketsError
          if(active){setTickets((rows??[]) as Ticket[]);setCounts(current=>({...current,tickets:(rows??[]).filter(row=>!['closed','resolved'].includes(row.status)).length}))}
        }
        if(tab==='overview'||tab==='operations'){
          const [{data:state,error:stateError},{data:logs,error:logsError}]=await Promise.all([
            supabase!.from('maintenance_state').select('enabled').eq('id',true).maybeSingle(),
            supabase!.from('audit_logs').select('id,action,entity_type,created_at,metadata').order('created_at',{ascending:false}).limit(20),
          ])
          if(stateError)throw stateError
          if(logsError)throw logsError
          if(active){setMaintenance(state?.enabled??false);setAuditEntries((logs??[]) as AuditEntry[])}
        }
        if(tab==='users'){
          const {data,error:usersError}=await supabase!.functions.invoke('admin-action',{body:{action:'list_users',page:userPage}})
          if(usersError)throw usersError
          if(!Array.isArray(data?.users))throw new Error('The admin user service returned an invalid response.')
          if(active){setUsers(data.users as AdminUser[]);setUserHasMore(data.has_more===true)}
        }
      }catch(reason){if(active)setError(reason instanceof Error?reason.message:'Could not load admin data.')}
      finally{if(active)setLoading(false)}
    }
    void load()
    return()=>{active=false}
  },[authorized,tab,refreshCount,userPage])

  useEffect(()=>{
    if(!supabase||!selectedTicket)return
    let active=true
    async function loadMessages(){
      try{
        const [{data:rows,error:messagesError},{data:ticket,error:ticketError}]=await Promise.all([
          supabase!.from('support_messages').select('id,author_id,body,created_at').eq('ticket_id',selectedTicket).order('created_at',{ascending:true}),
          supabase!.from('support_tickets').select('status').eq('id',selectedTicket).single(),
        ])
        if(messagesError)throw messagesError
        if(ticketError)throw ticketError
        if(active){setTicketMessages((rows??[]) as TicketMessage[]);setTicketStatus(ticket.status)}
      }catch(reason){if(active)setError(reason instanceof Error?reason.message:'Could not load ticket conversation.')}
    }
    void loadMessages()
    return()=>{active=false}
  },[selectedTicket,refreshCount])

  const visibleTitles=titles.filter(item=>(statusFilter==='all'||item.status===statusFilter)&&(!query||item.title.toLowerCase().includes(query.toLowerCase())||item.slug.toLowerCase().includes(query.toLowerCase())))
  const pendingTitles=titles.filter(item=>item.status==='pending')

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

  async function runTitleAction(titleId:string,action:'publish_title'|'unpublish_title'|'archive_title'){
    if(!supabase)return
    setError('');setMessage('')
    try{
      const {error:actionError}=await supabase.functions.invoke('admin-action',{body:{action,target_id:titleId}})
      if(actionError)throw actionError
      setMessage(action==='publish_title'?'Title published.':action==='unpublish_title'?'Title returned to draft.':'Title archived.')
      setRefreshCount(value=>value+1)
    }catch(reason){setError(reason instanceof Error?reason.message:'Could not update title status.')}
  }

  async function saveTitle(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(!supabase||!editingTitle)return
    const values=new FormData(event.currentTarget)
    const title=String(values.get('title')??'').trim()
    const description=String(values.get('description')??'').trim()
    const releaseYear=String(values.get('release_year')??'')
    const country=String(values.get('country')??'').trim()
    const ageRating=String(values.get('age_rating')??'').trim()
    const genre=String(values.get('genre')??'').trim()
    if(!title){setError('Title is required.');return}
    setSubmitting(true);setError('')
    try{
      const {error:updateError}=await supabase.from('titles').update({
        title,description:description||null,release_year:releaseYear?Number(releaseYear):null,
        country:country||null,age_rating:ageRating||null,
        metadata:{...editingTitle.metadata,genre},
      }).eq('id',editingTitle.id)
      if(updateError)throw updateError
      setEditingTitle(null);setMessage('Title details saved.');setRefreshCount(value=>value+1)
    }catch(reason){setError(reason instanceof Error?reason.message:'Could not save title details.')}
    finally{setSubmitting(false)}
  }

  async function checkProcessing(titleId:string){
    if(!supabase)return
    setError('')
    try{
      const {data,error:statusError}=await supabase.functions.invoke('video-storage',{body:{action:'check_status',title_id:titleId}})
      if(statusError)throw statusError
      if(!data?.status)throw new Error('No video status was returned.')
      setAssetStatus(current=>({...current,[titleId]:data.status}))
    }catch(reason){setError(reason instanceof Error?reason.message:'Could not check video status.')}
  }

  async function openTicket(ticket:Ticket){
    setSelectedTicket(ticket.id)
    setError('')
  }

  async function saveTicketStatus(){
    if(!supabase||!selectedTicket)return
    setSubmitting(true);setError('')
    try{
      const {error:updateError}=await supabase.from('support_tickets').update({status:ticketStatus,updated_at:new Date().toISOString()}).eq('id',selectedTicket)
      if(updateError)throw updateError
      setMessage('Support ticket status updated.')
      setRefreshCount(value=>value+1)
    }catch(reason){setError(reason instanceof Error?reason.message:'Could not update ticket status.')}
    finally{setSubmitting(false)}
  }

  async function sendTicketReply(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(!supabase||!selectedTicket||!reply.trim())return
    setSubmitting(true);setError('')
    try{
      const {data:{user},error:userError}=await supabase.auth.getUser()
      if(userError)throw userError
      if(!user)throw new Error('Your session expired. Sign in again.')
      const {error:insertError}=await supabase.from('support_messages').insert({ticket_id:selectedTicket,author_id:user.id,body:reply.trim()})
      if(insertError)throw insertError
      setReply('');setMessage('Reply added to the ticket.');setRefreshCount(value=>value+1)
    }catch(reason){setError(reason instanceof Error?reason.message:'Could not send ticket reply.')}
    finally{setSubmitting(false)}
  }

  async function toggleMaintenance(){
    if(!supabase)return
    setSubmitting(true);setError('')
    const action=maintenance?'maintenance_off':'maintenance_on'
    try{
      const {error:actionError}=await supabase.functions.invoke('admin-action',{body:{action,target_id:'maintenance'}})
      if(actionError)throw actionError
      window.dispatchEvent(new Event('yoflix:maintenance-updated'))
      setMessage(maintenance?'Maintenance mode disabled.':'Maintenance mode enabled.')
      setRefreshCount(value=>value+1)
    }catch(reason){setError(reason instanceof Error?reason.message:'Could not update maintenance mode.')}
    finally{setSubmitting(false)}
  }

  async function updateUserRole(user:AdminUser,role:'customer'|'creator'|'vj'){
    if(!supabase)return
    setError('');setMessage('')
    try{
      const {error:actionError}=await supabase.functions.invoke('admin-action',{body:{action:'set_content_role',target_id:user.id,role}})
      if(actionError)throw actionError
      setMessage(`${user.email??'User'} now has the ${role} content role.`)
      setRefreshCount(value=>value+1)
    }catch(reason){setError(reason instanceof Error?reason.message:'Could not update user role.')}
  }

  async function setUserSuspended(user:AdminUser){
    if(!supabase)return
    const action=user.is_suspended?'restore_user':'suspend_user'
    setError('');setMessage('')
    try{
      const {error:actionError}=await supabase.functions.invoke('admin-action',{body:{action,target_id:user.id}})
      if(actionError)throw actionError
      setMessage(`${user.email??'User'} ${user.is_suspended?'restored':'suspended'}.`)
      setRefreshCount(value=>value+1)
    }catch(reason){setError(reason instanceof Error?reason.message:'Could not update user access.')}
  }

  if(checking)return <main className="inner-page"><p role="status">Verifying administrator access…</p></main>
  if(!authorized)return <main className="inner-page"><div className="page-heading"><p>ADMINISTRATION</p><h1>Admin dashboard</h1></div><p role="alert">{error||'Administrator access is required.'}</p><Link className="secondary-button" to="/auth">Sign in</Link></main>

  const tabItems:[Tab,string][]=[['overview','Overview'],['content','Content library'],['submissions',`Submissions${pendingTitles.length?` (${pendingTitles.length})`:''}`],['support','Support inbox'],['users','Users'],['operations','Operations']]
  const selectedTicketRow=tickets.find(ticket=>ticket.id===selectedTicket)
  return <main className="dashboard-page admin">
    <aside><Logo compact/><p className="side-label">YOFLIX ADMIN</p>{tabItems.map(([id,label])=><button key={id} className={tab===id?'selected':''} onClick={()=>{setTab(id);setError('');setMessage('')}}>{label}</button>)}<Link to="/">Back to storefront</Link></aside>
    <section className="dashboard-content">
      <div className="admin-toolbar"><div className="page-heading"><p>YOFLIX CONTROL ROOM</p><h1>{tabItems.find(([id])=>id===tab)?.[1]}</h1></div><button className="secondary-button" onClick={()=>setRefreshCount(value=>value+1)} disabled={loading}>Refresh data</button></div>
      {error&&<p role="alert" className="admin-alert">{error}</p>}{message&&<p role="status" className="admin-message">{message}</p>}
      {loading&&<p role="status">Loading admin data…</p>}
      {tab==='overview'&&<section>
        <div className="stat-grid"><article><span>Total titles</span><strong>{counts.titles}</strong></article><article><span>Published</span><strong>{counts.published}</strong></article><article><span>Awaiting review</span><strong>{counts.pending}</strong></article><article><span>Open support tickets</span><strong>{counts.tickets}</strong></article></div>
        <div className="admin-overview-grid"><article className="admin-panel"><div className="admin-section-heading"><div><h2>Review queue</h2><p>Pending creator submissions</p></div><button className="secondary-button" onClick={()=>setTab('submissions')}>Open queue</button></div>{pendingTitles.length?pendingTitles.slice(0,5).map(item=><div className="admin-list-row" key={item.id}><div><strong>{item.title}</strong><small>{item.content_type} · Video {assetStatus[item.id]??'not uploaded'}</small></div><button className="secondary-button" onClick={()=>{setTab('submissions');setEditingTitle(item)}}>Review</button></div>):<p className="admin-muted">No pending submissions.</p>}</article>
        <article className="admin-panel"><div className="admin-section-heading"><div><h2>Operations</h2><p>Playback, storage, and maintenance</p></div><button className="secondary-button" onClick={()=>setTab('operations')}>View details</button></div><p>Private Supabase video storage · MP4/WebM · 50 MiB maximum · No transcoding.</p><p>Maintenance mode: <strong>{maintenance?'Enabled':'Disabled'}</strong></p><p>Free playback: <strong>Enabled for signed-in users</strong></p></article></div>
        <article className="admin-panel admin-recent"><div className="admin-section-heading"><div><h2>Recent administrative activity</h2><p>Actions recorded in the audit log</p></div><button className="secondary-button" onClick={()=>setTab('operations')}>View activity</button></div>{auditEntries.length?auditEntries.slice(0,6).map(entry=><div className="admin-list-row" key={entry.id}><div><strong>{entry.action.replaceAll('_',' ')}</strong><small>{entry.entity_type} · {new Date(entry.created_at).toLocaleString()}</small></div></div>):<p className="admin-muted">No audit entries are recorded yet.</p>}</article>
      </section>}
      {tab==='content'&&<section>
        <article className="admin-panel"><div className="admin-section-heading"><div><h2>Upload original content</h2><p>Private Supabase Storage · MP4/WebM · 50 MiB max · no transcoding.</p></div></div><form className="submission-form admin-upload-form" onSubmit={submitTitle}><label>Title<input name="title" required maxLength={200}/></label><label>Content type<select name="content_type"><option value="movie">Movie</option><option value="series">Series</option><option value="documentary">Documentary</option><option value="live">Live channel/event</option><option value="event">Event</option></select></label><label>Description<textarea name="description" maxLength={5000}/></label><div className="admin-form-row"><label>Release year<input name="release_year" type="number" min="1888" max="2200"/></label><label>Age rating<input name="age_rating" maxLength={20}/></label><label>Country<input name="country" maxLength={100}/></label><label>Genre<input name="genre" maxLength={100}/></label></div><label>Poster / artwork (JPEG, PNG, WebP; max 10 MB)<input name="artwork" type="file" accept="image/jpeg,image/png,image/webp" required/></label><label>Video file (MP4 or WebM; max 50 MB)<input name="video" type="file" accept="video/mp4,video/webm" required/></label><button className="primary-button" type="submit" disabled={submitting}><Upload/>{submitting?'Uploading…':'Create draft and upload'}</button></form></article>
        <div className="admin-library-toolbar"><h2>Content library ({visibleTitles.length})</h2><div><label className="admin-search"><Search size={17}/><input aria-label="Search content" placeholder="Search title or slug" value={query} onChange={event=>setQuery(event.target.value)}/></label><select aria-label="Filter by status" value={statusFilter} onChange={event=>setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="draft">Draft</option><option value="pending">Pending</option><option value="published">Published</option><option value="archived">Archived</option></select></div></div>
        {visibleTitles.length?<div className="admin-content-list">{visibleTitles.map(item=><article className="admin-content-item" key={item.id}><div className="admin-content-main">{(item.poster_url||item.artwork_url)?<img src={item.poster_url||item.artwork_url||''} alt="" loading="lazy"/>:<div className="admin-art-placeholder"><FileVideo/></div>}<div><h3>{item.title}</h3><p>{item.content_type} · {item.release_year||'Year not set'} · {item.country||'Country not set'}</p><small>{item.slug} · {new Date(item.created_at).toLocaleDateString()}</small></div></div><div className="admin-item-controls"><span className={`admin-status status-${item.status}`}>{item.status}</span><span className="admin-media-status">Video: {assetStatus[item.id]??'missing'}</span><button className="secondary-button" onClick={()=>setEditingTitle(item)}>Edit details</button>{item.status!=='published'&&<button className="secondary-button" onClick={()=>void checkProcessing(item.id)}>Check video</button>}{item.status!=='published'&&<button className="primary-button" disabled={assetStatus[item.id]!=='ready'||submitting} onClick={()=>void runTitleAction(item.id,'publish_title')}>Publish</button>}{item.status==='published'&&<button className="secondary-button" onClick={()=>void runTitleAction(item.id,'unpublish_title')}>Unpublish</button>}{item.status!=='archived'&&<button className="danger-button" onClick={()=>void runTitleAction(item.id,'archive_title')}>Archive</button>}</div></article>)}</div>:<p className="admin-empty">No titles match this filter. Add original, rights-cleared content using the upload form above.</p>}
      </section>}
      {tab==='submissions'&&<section className="admin-panel"><div className="admin-section-heading"><div><h2>Creator review queue</h2><p>{pendingTitles.length} pending submission{pendingTitles.length===1?'':'s'}</p></div></div>{pendingTitles.length?pendingTitles.map(item=><article className="admin-submission" key={item.id}><div><span className="admin-status status-pending">pending</span><h3>{item.title}</h3><p>{item.description||'No synopsis provided.'}</p><small>{item.content_type} · {item.country||'Country not set'} · Submitted {new Date(item.created_at).toLocaleString()}</small><p>Video: <strong>{assetStatus[item.id]??'missing'}</strong></p>{item.poster_url&&<a href={item.poster_url} target="_blank" rel="noreferrer">View artwork</a>}</div><div><button className="secondary-button" onClick={()=>setEditingTitle(item)}>Edit metadata</button><button className="secondary-button" onClick={()=>void checkProcessing(item.id)}>Check video</button><button className="primary-button" disabled={assetStatus[item.id]!=='ready'||submitting} onClick={()=>void runTitleAction(item.id,'publish_title')}>Approve & publish</button><button className="danger-button" onClick={()=>void runTitleAction(item.id,'archive_title')}>Reject / archive</button></div></article>):<p className="admin-empty">Nothing is awaiting review.</p>}</section>}
      {tab==='support'&&<section className="admin-support-grid"><article className="admin-panel"><div className="admin-section-heading"><div><h2>Support inbox</h2><p>Latest 100 customer tickets</p></div></div>{tickets.length?tickets.map(ticket=><button className={`admin-ticket-row ${selectedTicket===ticket.id?'selected':''}`} key={ticket.id} onClick={()=>void openTicket(ticket)}><span className={`admin-status status-${ticket.status}`}>{ticket.status}</span><strong>{ticket.subject}</strong><small>{ticket.priority} priority · {new Date(ticket.created_at).toLocaleDateString()}</small></button>):<p className="admin-empty">No support tickets have been received.</p>}</article><article className="admin-panel admin-ticket-detail">{selectedTicketRow?<><div className="admin-section-heading"><div><h2>{selectedTicketRow.subject}</h2><p>{selectedTicketRow.priority} priority · {new Date(selectedTicketRow.created_at).toLocaleString()}</p></div></div><div className="admin-ticket-body">{selectedTicketRow.body||'No initial message was provided.'}</div><div className="admin-message-thread">{ticketMessages.map(item=><article key={item.id}><small>{item.author_id===selectedTicketRow.profile_id?'Customer':'YOFLIX staff'} · {new Date(item.created_at).toLocaleString()}</small><p>{item.body}</p></article>)}</div><label className="admin-field">Ticket status<select value={ticketStatus} onChange={event=>setTicketStatus(event.target.value)}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></label><button className="secondary-button" disabled={submitting} onClick={()=>void saveTicketStatus()}>Save status</button><form className="admin-reply-form" onSubmit={sendTicketReply}><label>Reply to customer<textarea value={reply} onChange={event=>setReply(event.target.value)} required maxLength={5000}/></label><button className="primary-button" disabled={submitting||!reply.trim()}>Send reply</button></form></>:<p className="admin-empty">Select a ticket to read and reply.</p>}</article></section>}
      {tab==='users'&&<section className="admin-panel"><div className="admin-section-heading"><div><h2>User management</h2><p>100 accounts per page. Assign creator access or suspend sign-in when required.</p></div><label className="admin-search"><Search size={17}/><input aria-label="Search users" placeholder="Search email or name" value={userQuery} onChange={event=>setUserQuery(event.target.value)}/></label></div>{users.length?<><div className="admin-user-list">{users.filter(user=>!userQuery||`${user.email??''} ${user.display_name??''}`.toLowerCase().includes(userQuery.toLowerCase())).map(user=>{const contentRole=user.assigned_roles.includes('creator')?'creator':user.assigned_roles.includes('vj')?'vj':'customer';return <article className="admin-user-row" key={user.id}><div className="admin-user-identity"><strong>{user.display_name||user.email||'Unnamed account'}</strong><small>{user.email||user.id}</small><small>Joined {new Date(user.created_at).toLocaleDateString()} · {user.last_sign_in_at?`Last active ${new Date(user.last_sign_in_at).toLocaleDateString()}`:'Never signed in'} · {user.email_confirmed_at?'Email confirmed':'Email unconfirmed'}</small></div><label className="admin-field">Content role<select aria-label={`Content role for ${user.email??user.id}`} value={contentRole} disabled={submitting} onChange={event=>void updateUserRole(user,event.target.value as 'customer'|'creator'|'vj')}><option value="customer">Customer</option><option value="creator">Creator</option><option value="vj">VJ</option></select></label><button className={user.is_suspended?'secondary-button':'danger-button'} disabled={submitting} onClick={()=>void setUserSuspended(user)}>{user.is_suspended?'Restore access':'Suspend access'}</button></article>})}</div><div className="admin-pagination"><button className="secondary-button" disabled={userPage<=1||loading} onClick={()=>setUserPage(value=>Math.max(1,value-1))}>Previous</button><span>Page {userPage}</span><button className="secondary-button" disabled={!userHasMore||loading} onClick={()=>setUserPage(value=>value+1)}>Next</button></div></>:<p className="admin-empty">No accounts are on this page.</p>}</section>}
      {tab==='operations'&&<section className="admin-operations-grid"><article className="admin-panel"><h2>Service configuration</h2><dl className="admin-config-list"><div><dt>Video storage</dt><dd>Private Supabase bucket</dd></div><div><dt>Accepted files</dt><dd>MP4 and WebM, up to 50 MiB</dd></div><div><dt>Video transcoding</dt><dd>Not configured</dd></div><div><dt>Playback access</dt><dd>Free for signed-in users</dd></div><div><dt>Payments</dt><dd>Not configured</dd></div><div><dt>Maintenance mode</dt><dd>{maintenance?'Enabled':'Disabled'}</dd></div></dl><button className={maintenance?'danger-button':'secondary-button'} disabled={submitting} onClick={()=>void toggleMaintenance()}>{maintenance?'Disable maintenance mode':'Enable maintenance mode'}</button><p className="admin-muted">When enabled, storefront routes are blocked. The admin dashboard and sign-in remain available so maintenance can be disabled.</p></article><article className="admin-panel"><div className="admin-section-heading"><div><h2>Audit log</h2><p>Most recent recorded administrative actions</p></div></div>{auditEntries.length?auditEntries.map(entry=><div className="admin-list-row" key={entry.id}><div><strong>{entry.action.replaceAll('_',' ')}</strong><small>{entry.entity_type} · {new Date(entry.created_at).toLocaleString()}</small></div></div>):<p className="admin-empty">No audit entries.</p>}</article></section>}
      {editingTitle&&<div className="modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setEditingTitle(null)}}><section className="auth-card admin-edit-modal" role="dialog" aria-modal="true" aria-labelledby="admin-edit-title"><button className="admin-modal-close" onClick={()=>setEditingTitle(null)} aria-label="Close">×</button><h2 id="admin-edit-title">Edit title details</h2><form className="submission-form" onSubmit={saveTitle}><label>Title<input name="title" required maxLength={200} defaultValue={editingTitle.title}/></label><label>Description<textarea name="description" maxLength={5000} defaultValue={editingTitle.description??''}/></label><div className="admin-form-row"><label>Release year<input name="release_year" type="number" min="1888" max="2200" defaultValue={editingTitle.release_year??''}/></label><label>Country<input name="country" maxLength={100} defaultValue={editingTitle.country??''}/></label><label>Age rating<input name="age_rating" maxLength={20} defaultValue={editingTitle.age_rating??''}/></label><label>Genre<input name="genre" maxLength={100} defaultValue={String(editingTitle.metadata?.genre??'')}/></label></div><button className="primary-button" disabled={submitting}>{submitting?'Saving…':'Save title details'}</button></form></section></div>}
    </section>
  </main>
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
