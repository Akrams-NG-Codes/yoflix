import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import type Hls from 'hls.js'
import { supabase } from './lib/supabase'
import { CatalogueStatus } from './lib/CatalogueStatus'
import { usePublishedTitles } from './lib/usePublishedTitles'
import { PublishedTitleGrid } from './lib/PublishedTitleGrid'

export function RentalsPage(){const state=usePublishedTitles();const items=state.titles.filter(item=>typeof item.metadata.rental_price==='number'||typeof item.metadata.purchase_price==='number');return <main className="inner-page"><div className="page-heading"><p>WATCH YOUR WAY</p><h1>Rentals & Purchases</h1></div>{items.length?<PublishedTitleGrid titles={items}/>:<><CatalogueStatus loading={state.loading} error={state.error} unavailable={state.unavailable} retry={state.retry}/>{!state.loading&&!state.error&&<p>Titles will appear here only after rental or purchase terms are configured.</p>}</>}</main>}

export function CheckoutPage(){const navigate=useNavigate();const [params]=useSearchParams();const plan=params.get('plan');return <main className="auth-page"><section className="auth-card"><h1>Checkout unavailable</h1><p>{plan?'The selected plan has been noted, but':' '}Payment providers are not configured. No payment details or transaction have been collected.</p><p>Return after payment integration is enabled.</p><button className="secondary-button full" onClick={()=>navigate('/pricing')}>Back to plans</button></section></main>}

export function LoyaltyPage(){const [balance,setBalance]=useState<number|null>(null);const [tier,setTier]=useState('');const [error,setError]=useState('');useEffect(()=>{let active=true;async function load(){try{if(!supabase)throw new Error('Supabase is not configured.');const {data:{user},error:userError}=await supabase.auth.getUser();if(userError)throw userError;if(!user)throw new Error('Sign in to view loyalty details.');const {data,error:queryError}=await supabase.from('loyalty_accounts').select('balance,tier').eq('profile_id',user.id).maybeSingle();if(queryError)throw queryError;if(active&&data){setBalance(data.balance);setTier(data.tier)}}catch(reason){if(active)setError(reason instanceof Error?reason.message:'Could not load loyalty details.')}}void load();return()=>{active=false}},[]);return <main className="inner-page"><div className="page-heading"><p>YOFLIX REWARDS</p><h1>My loyalty</h1></div>{error?<p role="alert">{error}</p>:balance===null?<p>No loyalty balance is available.</p>:<div className="loyalty-banner"><div><small>{tier}</small><h2>{balance} points</h2></div></div>}<p>Reward redemption is unavailable until reward rules are configured.</p></main>}

export function GiftCardPage(){return <main className="inner-page"><div className="page-heading"><p>GIFT YOFLIX</p><h1>Gift cards & vouchers</h1></div><p>Gift card issue and redemption are not enabled. No gift codes or amounts are displayed until the service is configured.</p></main>}

export function WatchPartyPage(){return <main className="inner-page"><div className="page-heading"><p>WATCH TOGETHER</p><h1>Watch parties</h1></div><p>Watch-party creation, invitations, synchronization, and chat are unavailable until the real-time service is configured.</p><Link className="secondary-button" to="/browse/movies">Browse published titles</Link></main>}

export function LiveEPGPage(){const [rows,setRows]=useState<{title:string;description:string|null;start_at:string|null;category:string|null}[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');useEffect(()=>{let active=true;async function load(){try{if(!supabase)throw new Error('Supabase is not configured.');const {data,error:queryError}=await supabase.from('live_programmes').select('title,description,start_at,category').order('start_at',{ascending:true});if(queryError)throw queryError;if(active)setRows(data??[])}catch(reason){if(active)setError(reason instanceof Error?reason.message:'Could not load the programme guide.')}finally{if(active)setLoading(false)}}void load();return()=>{active=false}},[]);return <main className="inner-page"><div className="page-heading"><p>TV GUIDE</p><h1>Electronic Programme Guide</h1></div>{loading?<p role="status">Loading programme guide…</p>:error?<p role="alert">{error}</p>:rows.length?<div className="epg"><div className="epg-header"><b>Time</b><b>Programme</b><b>Category</b></div>{rows.map(row=><div key={`${row.start_at}-${row.title}`}><span>{row.start_at?new Date(row.start_at).toLocaleString():''}</span><strong>{row.title}</strong><span>{row.category||row.description||''}</span></div>)}</div>:<p>No programme schedule has been published.</p>}</main>}

export function PlayerPage() {
  const ref = useRef<HTMLVideoElement>(null)
  const [params] = useSearchParams()
  const titleId = params.get('title')
  const [status, setStatus] = useState('Checking playback access…')

  useEffect(() => {
    let hls: Hls | undefined
    let active = true
    async function setup() {
      const video = ref.current
      if (!video || !titleId) {
        setStatus('Choose a published title before starting playback.')
        return
      }
      if (!supabase) {
        setStatus('Playback service is not configured.')
        return
      }
      try {
        const { data, error: signError } = await supabase.functions.invoke('cloudflare-sign', { body: { title_id: titleId } })
        if (signError) throw signError
        if (data?.url) {
          video.src = data.url
        } else {
          const token = data?.result?.token
          if (!token) throw new Error(data?.error || 'The playback service returned no signed stream.')
          const source = `https://videodelivery.net/${encodeURIComponent(token)}/manifest/video.m3u8`
          if (video.canPlayType('application/vnd.apple.mpegurl')) {
            video.src = source
          } else {
            const { default: HlsPlayer } = await import('hls.js')
            if (!active) return
            if (!HlsPlayer.isSupported()) throw new Error('HLS playback is not supported in this browser.')
            hls = new HlsPlayer()
            hls.loadSource(source)
            hls.attachMedia(video)
          }
        }
        if (active) setStatus('')
      } catch (reason) {
        if (active) setStatus(reason instanceof Error ? reason.message : 'Could not start playback.')
      }
    }
    void setup()
    return () => {
      active = false
      hls?.destroy()
    }
  }, [titleId])

  return <main className="player-page"><video ref={ref} controls onError={() => setStatus('This video could not be played. Check that it uses a browser-supported MP4 or WebM codec.')}/><p role={status ? 'status' : undefined}>{status}</p></main>
}

export function NotificationsPage(){return <main className="inner-page"><div className="page-heading"><p>UPDATES</p><h1>Notifications</h1></div><p>No notifications are available.</p></main>}

export function LegalPage({type}:{type:string}){const title=type.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase()) ;return <main className="legal-page"><div className="page-heading"><p>LEGAL</p><h1>{title}</h1></div><p>Approved legal text for this policy has not been provided yet. This page does not represent a published policy.</p><Link className="secondary-button" to="/support">Contact support</Link></main>}

export function PartnerDirectoryPage(){return <main className="inner-page"><div className="page-heading"><p>YOFLIX NETWORK</p><h1>Creators & partners</h1></div><p>Public partner listings are not available yet. Creators can submit a title for review from the <Link to="/submit-title">creator portal</Link>.</p></main>}
