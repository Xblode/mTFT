import { useEffect, useMemo, useState } from 'react'
import { Search, SlidersHorizontal, ChevronDown, RefreshCw, Swords, Trophy, Users, Info, ExternalLink, LoaderCircle } from 'lucide-react'
import { Comp, CompDetails, ItemBuildStat, UnitItemStat, fetchCompDetails, fetchCurrentComps, getItem } from './api/metatft'

type ApiState = 'loading' | 'ready' | 'error' | 'empty'

function App() {
  const [comps, setComps] = useState<Comp[]>([])
  const [state, setState] = useState<ApiState>('loading')
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('placement')
  const [refreshKey, setRefreshKey] = useState(0)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [details, setDetails] = useState<Record<string, CompDetails>>({})
  const [detailLoading, setDetailLoading] = useState<string | null>(null)
  const [detailErrors, setDetailErrors] = useState<Record<string, string>>({})
  const [patch, setPatch] = useState('19.1')
  const [setName, setSetName] = useState('Prismatic Tour')

  useEffect(() => {
    let active = true
    setState('loading')
    fetchCurrentComps()
      .then(data => {
        if (!active) return
        setComps(data.comps)
        setPatch(data.patch)
        setSetName(data.setName)
        setState(data.comps.length ? 'ready' : 'empty')
      })
      .catch(err => {
        if (!active) return
        setError(err.message || 'Impossible de récupérer les données.')
        setState('error')
      })
    return () => { active = false }
  }, [refreshKey])

  const visible = useMemo(() => {
    const filtered = comps.filter(comp => `${comp.name} ${comp.units.map(u => u.name).join(' ')} ${comp.traits.join(' ')}`.toLowerCase().includes(query.toLowerCase()))
    return filtered.sort((a, b) => sort === 'placement' ? a.avgPlacement - b.avgPlacement : sort === 'winrate' ? (b.winRate ?? 0) - (a.winRate ?? 0) : b.games - a.games)
  }, [comps, query, sort])

  async function toggleComp(comp: Comp) {
    if (expanded === comp.id) { setExpanded(null); return }
    setExpanded(comp.id)
    if (details[comp.id] || detailLoading === comp.id) return
    setDetailLoading(comp.id)
    setDetailErrors(prev => ({ ...prev, [comp.id]: '' }))
    try {
      const result = await fetchCompDetails(comp.id, comp.clusterId)
      setDetails(prev => ({ ...prev, [comp.id]: result }))
    } catch (err: any) {
      setDetailErrors(prev => ({ ...prev, [comp.id]: err.message || 'Erreur de chargement des détails.' }))
    } finally {
      setDetailLoading(null)
    }
  }

  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark">m</span><span>mTFT</span></a>
      <div className="top-meta"><span className="live-dot" /> LIVE DATA <span className="meta-divider">/</span> SET 19</div>
      <a className="source-link" href="https://www.metatft.com/comps" target="_blank" rel="noreferrer">MetaTFT <ExternalLink size={13}/></a>
    </header>
    <section className="hero">
      <div className="eyebrow"><span className="eyebrow-line" /> PRISMATIC TOUR <span className="patch">PATCH {patch}</span></div>
      <div className="hero-row">
        <div><h1>Compositions</h1><p className="subtitle">Les meilleures stratégies du Set 19, réunies au même endroit.</p></div>
        <div className="set-stamp"><span>TEAMFIGHT TACTICS</span><strong>19</strong><small>{setName.toUpperCase()}</small></div>
      </div>
    </section>
    <section className="toolbar">
      <label className="searchbox"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Rechercher un champion, une composition, un trait…" /></label>
      <label className="sortbox"><SlidersHorizontal size={16}/><span>Trier par</span><select value={sort} onChange={e => setSort(e.target.value)}><option value="placement">Placement moyen</option><option value="winrate">Top 1</option><option value="games">Popularité</option></select><ChevronDown size={14}/></label>
      <button className="refresh" onClick={() => { setDetails({}); setRefreshKey(v => v + 1) }} title="Actualiser"><RefreshCw size={16}/></button>
    </section>
    <section className="stats-strip">
      <div><Trophy size={16}/><span>SET ACTUEL</span><strong>19 — Prismatic Tour</strong></div>
      <div><Swords size={16}/><span>PATCH</span><strong>{patch}</strong></div>
      <div><Users size={16}/><span>COMPOSITIONS</span><strong>{state === 'ready' ? visible.length : '—'}</strong></div>
      <div className="data-status"><span className={state === 'ready' ? 'status-dot ok' : 'status-dot'} />{state === 'ready' ? 'Données synchronisées' : state === 'loading' ? 'Connexion à MetaTFT…' : 'Source indisponible'}</div>
    </section>
    <section className="content">
      <div className="section-heading"><div><span className="section-kicker">META SNAPSHOT</span><h2>Tier list <span>— Set 19</span></h2></div><span className="result-count">{visible.length} RÉSULTATS</span></div>
      {state === 'loading' && <div className="state-panel"><div className="spinner"/><h3>Récupération des données</h3><p>Connexion à l’API MetaTFT et au catalogue des champions…</p></div>}
      {state === 'error' && <div className="state-panel"><Info size={24}/><h3>La source de données n’a pas répondu</h3><p>{error}. Vérifie la disponibilité de MetaTFT et de CommunityDragon, puis réessaie.</p><button className="retry" onClick={() => setRefreshKey(v => v + 1)}>Réessayer</button></div>}
      {state === 'empty' && <div className="state-panel"><Info size={24}/><h3>Aucune composition reçue</h3><p>MetaTFT n’a retourné aucune composition pour le set actuel.</p><a className="retry-link" href="https://www.metatft.com/comps" target="_blank" rel="noreferrer">Consulter MetaTFT <ExternalLink size={13}/></a></div>}
      {state === 'ready' && visible.length === 0 && <div className="state-panel"><Search size={24}/><h3>Aucun résultat</h3><p>Essaie un autre terme de recherche.</p></div>}
      {state === 'ready' && <div className="comp-list">{visible.map((comp, index) => {
        const compDetails = details[comp.id]
        return <article className={expanded === comp.id ? 'comp-card expanded' : 'comp-card'} key={comp.id}>
          <button className="comp-main" onClick={() => void toggleComp(comp)}>
            <div className="rank">{String(index + 1).padStart(2, '0')}</div>
            <div className="comp-title"><div className="comp-name">{comp.name}</div><div className="comp-traits">{comp.traits.slice(0, 5).map(t => <span key={t}>{t}</span>)}</div></div>
            <div className="unit-line">{comp.units.slice(0, 10).map((unit, i) => <div className="unit" key={unit.apiName + i} title={unit.name}><div className="unit-image" style={unit.image ? {backgroundImage:`url(${unit.image})`} : undefined}>{!unit.image && unit.name.slice(0, 1)}</div><span className="unit-cost">{unit.cost ?? '?'}</span></div>)}</div>
            <div className="metric"><span>AVG PLACE</span><strong>{comp.avgPlacement.toFixed(2)}</strong></div>
            <div className="metric"><span>TOP 4</span><strong>{comp.topFour != null ? `${(comp.topFour * 100).toFixed(1)}%` : '—'}</strong></div>
            <div className="metric"><span>PARTIES</span><strong>{comp.games.toLocaleString('fr-FR')}</strong></div>
            <ChevronDown className="expand-icon" size={17}/>
          </button>
          {expanded === comp.id && <div className="comp-details">
            {detailLoading === comp.id && <div className="detail-loading"><LoaderCircle size={18}/> Chargement des builds, objets et statistiques…</div>}
            {detailErrors[comp.id] && <p className="detail-error">{detailErrors[comp.id]}</p>}
            {compDetails && <>
              <h4>Unités & objets recommandés</h4>
              <div className="detail-units">{comp.units.map((unit, i) => {
                const unitStats = compDetails.unit_stats.find(stat => stat.unit === unit.apiName)
                const bestItems = compDetails.itemNames.map(build => {
                  const unitItem = build.units?.find(stat => stat.units === unit.apiName)
                  return unitItem ? { build, unitItem } : null
                }).filter((entry): entry is { build: ItemBuildStat; unitItem: UnitItemStat } => entry !== null)
                  .sort((a, b) => b.unitItem.item_pick - a.unitItem.item_pick).slice(0, 3)
                return <div className="detail-unit" key={unit.apiName + i}>
                  <div className="detail-avatar" title={[unit.name, unit.cost ? `${unit.cost} PO` : '', unit.traits.join(', '), unit.description ?? ''].filter(Boolean).join(' — ')} style={unit.image ? {backgroundImage:`url(${unit.image})`} : undefined}>{!unit.image && unit.name.slice(0, 1)}</div>
                  <div className="detail-unit-body">
                    <div className="detail-unit-heading"><strong>{unit.name}</strong><small>{unit.cost ? `${unit.cost} PO` : 'Coût non renseigné'}{unitStats ? ` · ${(unitStats.pcnt * 100).toFixed(0)}% de présence` : ''}</small></div>
                    <div className="star-rates">{[3,2,1].map(star => { const stat = unitStats?.tiers.find(t => t.tier === star); return <span key={star} title={stat ? `${(stat.pcnt * 100).toFixed(1)}% · moyenne ${stat.avg.toFixed(2)}` : 'Pas de données'}>{'★'.repeat(star)} <i>{stat ? `${(stat.pcnt * 100).toFixed(0)}%` : '—'}</i></span> })}</div>
                    {bestItems.length > 0 && <div className="recommended-items">{bestItems.map(({build, unitItem}) => {
                      const ids = String(build.itemNames).split('&').filter(Boolean)
                      return <div className="item-build" key={build.itemNames} title={`${ids.map(id => getItem(id).name).join(' + ')} · ${(unitItem.item_pick * 100).toFixed(1)}% · moyenne ${unitItem.avg.toFixed(2)}`}>
                        {ids.map(id => { const item = getItem(id); return <img key={id} src={item.image} alt={item.name} title={item.description ? `${item.name} — ${item.description}` : item.name} onError={e => { e.currentTarget.style.display = 'none' }}/> })}
                        <span>{(unitItem.item_pick * 100).toFixed(0)}%</span>
                      </div>
                    })}</div>}
                  </div>
                </div>
              })}</div>
            </>}
            {!detailLoading && !compDetails && !detailErrors[comp.id] && <p className="detail-error">Aucun détail disponible.</p>}
          </div>}
        </article>
      })}</div>}
    </section>
    <footer><span>mTFT <b>·</b> Fan project, indépendant de Riot Games.</span><span>DONNÉES : <a href="https://www.metatft.com/" target="_blank" rel="noreferrer">METATFT.COM</a> · CDRAGON</span></footer>
  </main>
}
export default App
