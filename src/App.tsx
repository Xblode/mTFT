import { useEffect, useMemo, useState } from 'react'
import { Search, SlidersHorizontal, ChevronDown, RefreshCw, Swords, Trophy, Users, Info, ExternalLink } from 'lucide-react'

type Comp = {
  id: string
  name: string
  tier?: string
  avgPlacement?: number
  winRate?: number
  topFour?: number
  pickRate?: number
  units: Unit[]
  traits: string[]
  source?: string
}
type Unit = { name: string; cost?: number; image?: string; stars?: number; items?: string[] }
type ApiState = 'loading' | 'ready' | 'error' | 'empty'

const API_URL = 'https://api-hc.metatft.com/tft-comps-api/unit_items_processed'

function toNumber(value: unknown): number | undefined {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : undefined
}
function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}
function normalizeUnit(value: any, index: number): Unit {
  const name = String(value?.name ?? value?.unit ?? value?.character_id ?? value?.champion ?? `Unité ${index + 1}`)
  return { name, cost: toNumber(value?.cost ?? value?.tier), image: value?.image ?? value?.icon ?? value?.url, stars: toNumber(value?.stars ?? value?.starLevel), items: asArray(value?.items ?? value?.itemNames).map(String) }
}
function normalizeComps(payload: any): Comp[] {
  const candidates = Array.isArray(payload) ? payload : asArray(payload?.comps ?? payload?.data ?? payload?.results ?? payload?.units)
  return candidates.map((entry: any, index: number) => {
    const rawUnits = asArray(entry?.units ?? entry?.champions ?? entry?.team ?? entry?.composition)
    const units = rawUnits.map(normalizeUnit)
    return {
      id: String(entry?.id ?? entry?.comp_id ?? index),
      name: String(entry?.name ?? entry?.title ?? entry?.comp_name ?? 'Composition sans nom'),
      tier: entry?.tier ?? entry?.rank ?? entry?.grade,
      avgPlacement: toNumber(entry?.avg_placement ?? entry?.average_placement ?? entry?.avgPlacement),
      winRate: toNumber(entry?.win_rate ?? entry?.winRate),
      topFour: toNumber(entry?.top_four ?? entry?.top4 ?? entry?.topFour),
      pickRate: toNumber(entry?.pick_rate ?? entry?.play_rate ?? entry?.pickRate),
      units,
      traits: asArray(entry?.traits ?? entry?.synergies).map((t: any) => String(t?.name ?? t)),
      source: 'MetaTFT',
    }
  }).filter((comp: Comp) => comp.units.length > 0)
}

function App() {
  const [comps, setComps] = useState<Comp[]>([])
  const [state, setState] = useState<ApiState>('loading')
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('placement')
  const [refreshKey, setRefreshKey] = useState(0)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setState('loading')
    fetch(API_URL, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error(`MetaTFT API répond ${response.status}`)
        return response.json()
      })
      .then(payload => {
        const normalized = normalizeComps(payload)
        setComps(normalized)
        setState(normalized.length ? 'ready' : 'empty')
      })
      .catch(err => {
        if (err.name !== 'AbortError') {
          setError(err.message || 'Impossible de récupérer les données.')
          setState('error')
        }
      })
    return () => controller.abort()
  }, [refreshKey])

  const visible = useMemo(() => {
    const filtered = comps.filter(comp => `${comp.name} ${comp.units.map(u => u.name).join(' ')} ${comp.traits.join(' ')}`.toLowerCase().includes(query.toLowerCase()))
    return filtered.sort((a, b) => sort === 'placement' ? (a.avgPlacement ?? 99) - (b.avgPlacement ?? 99) : sort === 'winrate' ? (b.winRate ?? 0) - (a.winRate ?? 0) : (b.pickRate ?? 0) - (a.pickRate ?? 0))
  }, [comps, query, sort])

  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark">m</span><span>mTFT</span></a>
      <div className="top-meta"><span className="live-dot" /> LIVE DATA <span className="meta-divider">/</span> SET 19</div>
      <a className="source-link" href="https://www.metatft.com/comps" target="_blank" rel="noreferrer">MetaTFT <ExternalLink size={13}/></a>
    </header>

    <section className="hero">
      <div className="eyebrow"><span className="eyebrow-line" /> PRISMATIC TOUR <span className="patch">PATCH 19.1</span></div>
      <div className="hero-row">
        <div><h1>Compositions</h1><p className="subtitle">Les meilleures stratégies du Set 19, réunies au même endroit.</p></div>
        <div className="set-stamp"><span>TEAMFIGHT TACTICS</span><strong>19</strong><small>PRISMATIC TOUR</small></div>
      </div>
    </section>

    <section className="toolbar">
      <label className="searchbox"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher un champion, une composition, un trait…" /></label>
      <label className="sortbox"><SlidersHorizontal size={16}/><span>Trier par</span><select value={sort} onChange={e => setSort(e.target.value)}><option value="placement">Placement moyen</option><option value="winrate">Top 1</option><option value="pickrate">Popularité</option></select><ChevronDown size={14}/></label>
      <button className="refresh" onClick={() => setRefreshKey(v => v + 1)} title="Actualiser"><RefreshCw size={16}/></button>
    </section>

    <section className="stats-strip">
      <div><Trophy size={16}/><span>SET ACTUEL</span><strong>19 — Prismatic Tour</strong></div>
      <div><Swords size={16}/><span>PATCH</span><strong>19.1</strong></div>
      <div><Users size={16}/><span>COMPOSITIONS</span><strong>{state === 'ready' ? visible.length : '—'}</strong></div>
      <div className="data-status"><span className={state === 'ready' ? 'status-dot ok' : 'status-dot'} />{state === 'ready' ? 'Données synchronisées' : state === 'loading' ? 'Connexion à MetaTFT…' : 'Source indisponible'}</div>
    </section>

    <section className="content">
      <div className="section-heading"><div><span className="section-kicker">META SNAPSHOT</span><h2>Tier list <span>— Set 19</span></h2></div><span className="result-count">{visible.length} RÉSULTATS</span></div>
      {state === 'loading' && <div className="state-panel"><div className="spinner"/><h3>Récupération des données</h3><p>Connexion à l’API publique de MetaTFT…</p></div>}
      {state === 'error' && <div className="state-panel"><Info size={24}/><h3>La source MetaTFT n’a pas répondu</h3><p>{error}. L’API peut bloquer les requêtes provenant du navigateur (CORS). Le branchement serveur sera nécessaire dans ce cas.</p><button className="retry" onClick={() => setRefreshKey(v => v + 1)}>Réessayer</button></div>}
      {state === 'empty' && <div className="state-panel"><Info size={24}/><h3>Format de données à connecter</h3><p>L’API répond, mais son format ne correspond pas encore au modèle de compositions attendu. Aucun classement fictif n’est affiché.</p><a className="retry-link" href="https://www.metatft.com/comps" target="_blank" rel="noreferrer">Consulter MetaTFT <ExternalLink size={13}/></a></div>}
      {state === 'ready' && visible.length === 0 && <div className="state-panel"><Search size={24}/><h3>Aucun résultat</h3><p>Essaie un autre terme de recherche.</p></div>}
      {state === 'ready' && <div className="comp-list">{visible.map((comp, index) => <article className={expanded === comp.id ? 'comp-card expanded' : 'comp-card'} key={comp.id}>
        <button className="comp-main" onClick={() => setExpanded(expanded === comp.id ? null : comp.id)}>
          <div className="rank">{String(index + 1).padStart(2, '0')}</div>
          <div className="comp-title"><div className="comp-name">{comp.name}</div><div className="comp-traits">{comp.traits.slice(0, 5).map(t => <span key={t}>{t}</span>)}</div></div>
          <div className="unit-line">{comp.units.slice(0, 10).map((unit, i) => <div className="unit" key={unit.name + i} title={unit.name}><div className="unit-image" style={unit.image ? {backgroundImage:`url(${unit.image})`} : undefined}>{!unit.image && unit.name.slice(0, 1)}</div><span className="unit-cost">{unit.cost ?? '?'}</span></div>)}</div>
          <div className="metric"><span>AVG PLACE</span><strong>{comp.avgPlacement?.toFixed(2) ?? '—'}</strong></div>
          <div className="metric"><span>TOP 4</span><strong>{comp.topFour != null ? `${comp.topFour}%` : '—'}</strong></div>
          <div className="metric"><span>PICK RATE</span><strong>{comp.pickRate != null ? `${comp.pickRate}%` : '—'}</strong></div>
          <ChevronDown className="expand-icon" size={17}/>
        </button>
        {expanded === comp.id && <div className="comp-details"><h4>Composition complète</h4><div className="detail-units">{comp.units.map((unit, i) => <div className="detail-unit" key={unit.name + i}><div className="detail-avatar" style={unit.image ? {backgroundImage:`url(${unit.image})`} : undefined}>{!unit.image && unit.name.slice(0, 1)}</div><div><strong>{unit.name}</strong><small>{unit.cost ? `${unit.cost} PO` : 'Coût non renseigné'} · {unit.stars ? `${unit.stars} étoile(s)` : 'Niveau non renseigné'}</small><div className="item-tags">{unit.items?.map(item => <span key={item}>{item}</span>)}</div></div></div>)}</div></div>}
      </article>)}</div>}
    </section>
    <footer><span>mTFT <b>·</b> Fan project, indépendant de Riot Games.</span><span>DONNÉES : <a href="https://www.metatft.com/" target="_blank" rel="noreferrer">METATFT.COM</a></span></footer>
  </main>
}

export default App
