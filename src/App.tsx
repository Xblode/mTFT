import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AugmentTierList, Comp, CompDetails, CompAugmentTierData, GlobalTftOverview, ItemBuildStat, PublicProfile, UnitItemStat, fetchAugmentTierList, fetchCompAugmentTiers, fetchCompDetails, fetchCurrentComps, fetchGlobalTftOverview, fetchPublicProfile, fetchTftCatalog, getAllChampions, getAugment, getChampion, getItem, invalidateMetaTftCache } from './api/metatft'
import { LayoutShell } from './components/Layout/LayoutShell'
import { Button } from './components/ui/atoms/Button'
import { Badge } from './components/ui/atoms/Badge'
import { Ico } from './Ico'
import { tip } from './components/ui/molecules/Tooltip'
import { PopCharacter, getDisplayedItems, getMainItemHolders, type ItemCategory, type ItemDisplayMode } from './components/Features/Comps/popCharacter'
import { normalizeTftIdWithoutNumbers as normalizeOptionKey } from './shared/utils/tftIds'
import { CompOptionsPanel, CompPositioningBoard, getEarlyOptionBoards } from './components/Features/Comps/CompOptionsPanel'
import { ChampionsPage, ItemsPage, AugmentsPage } from './components/Features/Catalog/CatalogPages';
import { TeamBuilderPage } from './components/Features/Builder/TeamBuilderPage';
import { MatchHistoryPage } from './components/Features/History/MatchHistoryPage';
import { displayTftId, formatPercent } from './shared/utils/tftFormatting';

type ApiState = 'loading' | 'ready' | 'error' | 'empty'


type ChampionStripProps = { comp: Comp; itemDisplayMode: ItemDisplayMode; itemCategory: ItemCategory; carriesOnly: boolean; carriesFirst: boolean }

function ChampionStrip({ comp, itemDisplayMode, itemCategory, carriesOnly, carriesFirst }: ChampionStripProps) {
  const stripRef = useRef<HTMLSpanElement>(null)
  const [details, setDetails] = useState<CompDetails | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    let requested = false
    const load = async () => {
      if (requested) return
      requested = true
      setLoading(true)
      try {
        const result = await fetchCompDetails(comp.id, comp.clusterId)
        if (active) setDetails(result)
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'Objets indisponibles')
      } finally {
        if (active) setLoading(false)
      }
    }

    const node = stripRef.current
    if (!node) return
    if (typeof IntersectionObserver === 'undefined') {
      void load()
      return () => { active = false }
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect()
        void load()
      }
    }, { rootMargin: '650px 0px' })
    observer.observe(node)
    return () => {
      active = false
      observer.disconnect()
    }
  }, [comp.id, comp.clusterId])

  const traits = comp.traitItems?.length
    ? comp.traitItems
    : comp.traits.map(name => ({ apiName: name, name, image: undefined as string | undefined }))
  const mainHolders = getMainItemHolders(details, comp.units)
  const orderedUnits = [...comp.units].sort((a, b) => carriesFirst && mainHolders.has(a.apiName) !== mainHolders.has(b.apiName)
    ? Number(mainHolders.has(b.apiName)) - Number(mainHolders.has(a.apiName))
    : 0)
  const visibleUnits = carriesOnly && details ? orderedUnits.filter(unit => mainHolders.has(unit.apiName)) : orderedUnits
  return (
    <span className="tft-champions-column" ref={stripRef}>
      <span className="tft-traits">
        {traits.slice(0, 6).map(trait => (
          <span className="tft-trait" key={trait.apiName} title={trait.name}>
            {trait.image && <img src={trait.image} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}
            <span>{trait.name}</span>
          </span>
        ))}
      </span>
      <span className="tft-units">
        {visibleUnits.map(unit => {
          const displayedItems = getDisplayedItems(details, unit.apiName, itemDisplayMode, itemCategory)
          const visibleItems = carriesOnly && !mainHolders.has(unit.apiName) ? [] : displayedItems.items
          const unitStats = details?.unit_stats?.find(stat => stat.unit === unit.apiName || normalizeOptionKey(stat.unit) === normalizeOptionKey(unit.apiName))
          const starTarget = [...(unitStats?.tiers ?? [])].sort((a, b) => Number(b.pcnt ?? 0) - Number(a.pcnt ?? 0))[0]
          return (
            <PopCharacter unit={unit} details={details} roster={comp.units} key={unit.apiName}>
              <span className="tft-champion-card">
                <span className={'tft-champion-portrait-frame cost-' + (unit.cost ?? 0)}>
                  <span className="tft-champion-fallback">{unit.name.slice(0, 1)}</span>
                  {starTarget && Number(starTarget.tier) === 3 && Number(starTarget.pcnt) > 0.01 && <span className="tft-champion-stars" aria-label="3 étoiles"><i>★</i><i>★</i><i>★</i></span>}
                  {unit.image && <img className="tft-champion-portrait" src={unit.image} alt={unit.name} loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}
                  {visibleItems.length > 0 && (
                    <span className="tft-champion-items" aria-label="Objets du champion">
                      {visibleItems.map(item => (
                        <span className="tft-champion-item" key={item.apiName} title={item.name}>
                          {item.image && <img src={item.image} alt={item.name} loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}
                        </span>
                      ))}
                    </span>
                  )}
                </span>
                <span className="tft-champion-name">{unit.name}</span>
              </span>
            </PopCharacter>
          )
        })}
      </span>
      {loading && <span className="tft-assets-loading">Chargement des objets recommandés…</span>}
      {error && <span className="tft-assets-error" title={error}>Objets indisponibles</span>}
    </span>
  )
}


type CompDetailsTabsProps = {
  comp: Comp
  details: CompDetails | undefined
  loading: boolean
  error: string | undefined
  comps: Comp[]
}

const COMP_DETAIL_TABS = [
  { id: 'options', label: 'Options & Démarrage Rapide' },
  { id: 'units', label: 'Unités & Objets' },
  { id: 'traits', label: 'Types & Statistiques' },
  { id: 'augments', label: 'Augments & conseils' },
  { id: 'counters', label: 'Matchups & contres' },
] as const

type CompDetailTab = typeof COMP_DETAIL_TABS[number]['id']

function getUnitBestBuilds(details: CompDetails | undefined, apiName: string) {
  return (Array.isArray(details?.itemNames) ? details.itemNames : [])
    .map(build => ({
      build,
      unitItem: (Array.isArray(build.units) ? build.units : []).find(stat => stat.units === apiName),
    }))
    .filter((entry): entry is { build: ItemBuildStat; unitItem: UnitItemStat } => entry.unitItem !== undefined)
    .sort((a, b) => Number(b.unitItem.item_pick ?? 0) - Number(a.unitItem.item_pick ?? 0))
    .slice(0, 3)
}

function CompDetailsTabs({ comp, details, loading, error, comps, onPlay }: CompDetailsTabsProps & { onPlay: () => void }) {
  const [activeTab, setActiveTab] = useState<CompDetailTab>('options')
  const [compAugments, setCompAugments] = useState<CompAugmentTierData | null>(null)
  const [compAugmentLoading, setCompAugmentLoading] = useState(false)
  const [compAugmentError, setCompAugmentError] = useState('')

  useEffect(() => {
    let active = true
    setCompAugmentLoading(true)
    setCompAugmentError('')
    fetchCompAugmentTiers(comp.clusterId)
      .then(data => { if (active) setCompAugments(data[comp.id] ?? null) })
      .catch(reason => { if (active) setCompAugmentError(reason instanceof Error ? reason.message : 'Augments associés indisponibles.') })
      .finally(() => { if (active) setCompAugmentLoading(false) })
    return () => { active = false }
  }, [comp.clusterId, comp.id])
  const traits = comp.traitItems?.length
    ? comp.traitItems
    : comp.traits.map(name => ({ apiName: name, name, image: undefined as string | undefined }))
  const traitPerformance = (Array.isArray(details?.traits) ? details.traits : [])
    .filter((entry: any) => traits.some(trait => normalizeOptionKey(trait.apiName) === normalizeOptionKey(entry.trait)))
    .sort((a: any, b: any) => Number(b.count ?? 0) - Number(a.count ?? 0))
  const compAugmentRecommendations = Array.isArray(compAugments?.augments) ? compAugments.augments : []
  const observedAugments = (Array.isArray(details?.augments) ? details.augments : []).filter((entry: any) => typeof entry?.aug === 'string' && entry.aug.trim())
  const matchupRows = (Array.isArray(details?.counters) ? details.counters : [])
    .map((entry: any) => ({ ...entry, againstComp: comps.find((candidate: Comp) => candidate.id === String(entry.against)) }))
    .filter((entry: any) => entry.againstComp && entry.againstComp.id !== comp.id)
    .sort((a: any, b: any) => Number(a.place_change ?? 0) - Number(b.place_change ?? 0))
    .slice(0, 8)

  return (
    <div className="tft-details">
      <nav className="tft-detail-tabs" role="tablist" aria-label="Détails de la composition">
        {COMP_DETAIL_TABS.map(tab => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={comp.id + '-tab-' + tab.id}
            aria-controls={comp.id + '-panel-' + tab.id}
            aria-selected={activeTab === tab.id}
            className={activeTab === tab.id ? 'tft-detail-tab is-active' : 'tft-detail-tab'}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div className="tft-detail-panel" role="tabpanel" id={comp.id + '-panel-' + activeTab} aria-labelledby={comp.id + '-tab-' + activeTab}>
        {loading && <div className="tft-detail-loading">Chargement des données MetaTFT…</div>}
        {error && <div className="tft-detail-error">{error}</div>}

        {details && activeTab === 'options' && (
          <div className="tft-options-layout">
            <section className="tft-detail-section tft-options-board">
              <div className="tft-section-heading">
                <h3>Composition finale</h3>
                <span>{comp.units.length} unités</span>
              </div>
              <CompOptionsPanel comp={comp} details={details} onPlay={onPlay} />
            </section>
            <aside className="tft-quick-side">
              <CompPositioningBoard comp={comp} details={details} />
            </aside>
          </div>
        )}

        {details && activeTab === 'units' && (
          <div className="tft-detail-grid">
            {comp.units.map(unit => {
              const unitStats = (Array.isArray(details.unit_stats) ? details.unit_stats : []).find(stat => stat.unit === unit.apiName)
              const bestBuilds = getUnitBestBuilds(details, unit.apiName)
              return (
                <div className="tft-detail-unit" key={unit.apiName}>
                  <div className="tft-detail-avatar">
                    <span>{unit.name.slice(0, 1)}</span>
                    {unit.image && <img src={unit.image} alt={unit.name} loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}
                  </div>
                  <div className="tft-detail-body">
                    <div className="tft-detail-heading"><strong>{unit.name}</strong><small>{unit.cost != null ? unit.cost + ' PO' : '—'}</small></div>
                    {(() => {
                      const positionUnits = (details.positioning?.units ?? {}) as Record<string, { positions?: { cell: string; count: number }[] }>
                      const placement = positionUnits[unit.apiName]?.positions
                        ?? Object.entries(positionUnits).find(([id]) => normalizeOptionKey(id) === normalizeOptionKey(unit.apiName))?.[1]?.positions
                        ?? []
                      return placement.length > 0 ? <div className="tft-unit-positioning"><span>Cases les plus jouées</span><small>{placement.slice(0, 3).map((entry: any) => entry.cell.replace('cell_', 'Case ') + ' · ' + Number(entry.count ?? 0).toLocaleString('fr-FR')).join(' / ')}</small></div> : null
                    })()}
                    <div className="tft-star-rates">
                      {[3, 2, 1].map(star => {
                        const stat = (Array.isArray(unitStats?.tiers) ? unitStats.tiers : []).find(tier => tier.tier === star)
                        const tooltip = stat
                          ? (Number(stat.pcnt ?? 0) * 100).toFixed(1) + ' % · moyenne ' + Number(stat.avg ?? 0).toFixed(2)
                          : 'Pas de données'
                        return <span key={star} {...tip(tooltip)}>{'★'.repeat(star)} <i>{stat ? (Number(stat.pcnt ?? 0) * 100).toFixed(0) + ' %' : '—'}</i></span>
                      })}
                    </div>
                    {bestBuilds.length > 0 && <div className="tft-item-builds">{bestBuilds.map(({ build, unitItem }) => {
                      const ids = String(build.itemNames).split('&').filter(Boolean)
                      const label = ids.map(id => getItem(id).name).join(' + ') + ' · ' + (Number(unitItem.item_pick ?? 0) * 100).toFixed(1) + ' %'
                      return <div className="tft-item-build" key={build.itemNames} {...tip(label)}>
                        {ids.map(id => {
                          const item = getItem(id)
                          return item.image
                            ? <img key={id} src={item.image} alt={item.name} title={item.description || item.name} loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />
                            : <span key={id}>{item.name}</span>
                        })}
                      </div>
                    })}</div>}
                    {bestBuilds.length === 0 && <span className="tft-section-note">Aucun build d’objet disponible.</span>}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {details && activeTab === 'traits' && (
          <div className="tft-traits-stats">
            <section className="tft-detail-section">
              <div className="tft-section-heading"><h3>Types de la composition</h3><span>{traits.length} types</span></div>
              <div className="tft-trait-list">
                {traits.map(trait => {
                  const count = comp.units.filter(unit => unit.traits.includes(trait.apiName) || unit.traits.includes(trait.name)).length
                  return (
                    <div className="tft-trait-stat" key={trait.apiName}>
                      {trait.image && <img src={trait.image} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}
                      <strong>{trait.name}</strong>
                      <span>{count} unités</span>
                    </div>
                  )
                })}
              </div>
            </section>
            <section className="tft-detail-section">
              <div className="tft-section-heading"><h3>Statistiques globales</h3></div>
              <div className="tft-quick-stats">
                <div><span>Placement moyen</span><strong>{comp.avgPlacement.toFixed(2)}</strong></div>
                <div><span>Top 4</span><strong>{comp.topFour != null ? (comp.topFour * 100).toFixed(1) + ' %' : '—'}</strong></div>
                <div><span>Top 1</span><strong>{comp.winRate != null ? (comp.winRate * 100).toFixed(1) + ' %' : '—'}</strong></div>
                <div><span>Parties</span><strong>{comp.games.toLocaleString('fr-FR')}</strong></div>
              </div>
            </section>
            {traitPerformance.length > 0 && <section className="tft-detail-section">
              <div className="tft-section-heading"><h3>Performance par palier de trait</h3><span>{traitPerformance.length} traits analysés</span></div>
              <div className="tft-trait-performance-list">
                {traitPerformance.slice(0, 10).map((entry: any) => {
                  const trait = traits.find(candidate => normalizeOptionKey(candidate.apiName) === normalizeOptionKey(entry.trait))
                  const levels = Array.isArray(entry.levels) ? [...entry.levels].sort((a: any, b: any) => Number(a.level) - Number(b.level)) : []
                  return (
                    <article className="tft-trait-performance-row" key={entry.trait}>
                      <div className="tft-trait-performance-heading">
                        {trait?.image && <img src={trait.image} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}
                        <strong>{trait?.name ?? displayTftId(String(entry.trait))}</strong>
                        <span>{Number(entry.count ?? 0).toLocaleString('fr-FR')} activations</span>
                      </div>
                      <div className="tft-trait-performance-levels">
                        {levels.map((level: any) => (
                          <span key={String(level.level)}>Palier {level.level} · AVG {Number(level.avg ?? 0).toFixed(2)} · {Number(level.count ?? 0).toLocaleString('fr-FR')} parties</span>
                        ))}
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>}
          </div>
        )}

        {details && activeTab === 'augments' && (
          <div className="tft-augment-detail-grid">
            <section className="tft-detail-section">
              <div className="tft-section-heading"><h3>Augments recommandés pour cette composition</h3><span>{compAugmentRecommendations.length} suggestions</span></div>
              {compAugmentLoading && <p className="tft-section-note">Chargement des recommandations MetaTFT…</p>}
              {compAugmentError && <p className="tft-section-note">{compAugmentError}</p>}
              {compAugmentRecommendations.length > 0 ? <div className="tft-comp-augment-list">
                {compAugmentRecommendations.map((entry, index) => {
                  const augment = getAugment(entry.id)
                  return <article className="tft-comp-augment" key={entry.id + index}>
                    <div className="tft-augment-icon"><span>{augment.name.slice(0, 1)}</span>{augment.image && <img src={augment.image} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}</div>
                    <div><strong>{augment.name}</strong>{augment.description && <p>{augment.description}</p>}</div>
                    <Badge variant="ghost">{entry.tier}</Badge>
                  </article>
                })}
              </div> : !compAugmentLoading && <p className="tft-section-note">MetaTFT ne fournit pas de tier list d'augments associée à cette composition.</p>}
              {compAugments?.source_title && <p className="tft-catalog-footnote">Source éditoriale : {compAugments.source_title}</p>}
            </section>
            <section className="tft-detail-section">
              <div className="tft-section-heading"><h3>Augments observés en partie</h3><span>{observedAugments.length} entrées</span></div>
              {observedAugments.length > 0 ? <div className="tft-comp-augment-list">
                {observedAugments.map((entry: any, index: number) => {
                  const augment = getAugment(entry.aug)
                  return <article className="tft-comp-augment" key={entry.aug + index}>
                    <div className="tft-augment-icon"><span>{augment.name.slice(0, 1)}</span>{augment.image && <img src={augment.image} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}</div>
                    <div><strong>{augment.name}</strong><p>{Number(entry.count ?? 0).toLocaleString('fr-FR')} sélections · AVG {Number(entry.avg ?? 0).toFixed(2)}</p></div>
                  </article>
                })}
              </div> : <p className="tft-section-note">Pas de nom d'augment exploitable dans les statistiques de cette composition.</p>}
            </section>
          </div>
        )}

        {details && activeTab === 'counters' && (
          <section className="tft-detail-section tft-matchup-section">
            <div className="tft-section-heading"><h3>Compositions comparées</h3><span>{matchupRows.length} correspondances</span></div>
            {matchupRows.length > 0 ? <div className="tft-matchup-list">
              {matchupRows.map((entry: any) => (
                <article className="tft-matchup-row" key={entry.against}>
                  <strong>{entry.againstComp.name}</strong>
                  <span>{entry.againstComp.units.length} champions</span>
                  <span>Similarité {(Number(entry.similarity ?? 0) * 100).toFixed(1)} %</span>
                  <b>{Number(entry.place_change ?? 0) > 0 ? '+' : ''}{Number(entry.place_change ?? 0).toFixed(2)} place</b>
                </article>
              ))}
            </div> : <p className="tft-section-note">Aucune comparaison de composition n'est disponible pour cette entrée.</p>}
            <p className="tft-catalog-footnote">L'écart correspond à la valeur place_change renvoyée par MetaTFT. Les VODs ne sont pas jointes à cet endpoint.</p>
          </section>
        )}
      </div>
    </div>
  )
}



type MainPage = 'comps' | 'champions' | 'items' | 'augments' | 'builder' | 'history'

function App() {
  const [page, setPage] = useState<MainPage>('comps')
  const [overview, setOverview] = useState<GlobalTftOverview | null>(null)
  const [overviewState, setOverviewState] = useState<ApiState>('loading')
  const [overviewError, setOverviewError] = useState('')
  const [augmentTierList, setAugmentTierList] = useState<AugmentTierList | null>(null)
  const [augmentState, setAugmentState] = useState<ApiState>('loading')
  const [augmentError, setAugmentError] = useState('')
  const [catalogQuery, setCatalogQuery] = useState('')
  const [riotId, setRiotId] = useState('')
  const [profileRegion, setProfileRegion] = useState('euw1')
  const [profile, setProfile] = useState<PublicProfile | null>(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [comps, setComps] = useState<Comp[]>([])
  const [state, setState] = useState<ApiState>('loading')
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('placement')
  const [ascending, setAscending] = useState(true)
  const [queue, setQueue] = useState('1100')
  const [patchFilter, setPatchFilter] = useState('current')
  const [days, setDays] = useState('3')
  const [rankPreset, setRankPreset] = useState('PLATINUM,EMERALD,DIAMOND,MASTER,GRANDMASTER,CHALLENGER')
  const [catalogue, setCatalogue] = useState<'communitydragon' | 'local'>('communitydragon')
  const [itemDisplayMode, setItemDisplayMode] = useState<ItemDisplayMode>('recommended')
  const [itemCategory, setItemCategory] = useState<ItemCategory>('normal')
  const [carriesOnly, setCarriesOnly] = useState(false)
  const [carriesFirst, setCarriesFirst] = useState(false)
  const [settingsAction, setSettingsAction] = useState('')
  const [situational, setSituational] = useState(true)
  const [minGames, setMinGames] = useState('0')
  const [unitCount, setUnitCount] = useState('all')
  const [showExtraFilters, setShowExtraFilters] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [playingCompId, setPlayingCompId] = useState<string | null>(null)
  const [startChampions, setStartChampions] = useState<string[]>([])
  const [startFilterLoading, setStartFilterLoading] = useState(false)
  const [startFilterErrors, setStartFilterErrors] = useState(0)
  const startChampionGroups = useMemo(() => [1, 2, 3].map(cost => ({ cost, champions: getAllChampions().filter(champion => Number(champion.cost) === cost).sort((a, b) => a.name.localeCompare(b.name, 'fr')) })).filter(group => group.champions.length), [catalogue, comps])
  const selectedStartKeys = useMemo(() => new Set(startChampions.map(normalizeOptionKey)), [startChampions])
  const [details, setDetails] = useState<Record<string, CompDetails>>({})
  const detailsRef = useRef(details)
  detailsRef.current = details
  const [detailLoading, setDetailLoading] = useState<string | null>(null)
  const [detailErrors, setDetailErrors] = useState<Record<string, string>>({})
  const [patch, setPatch] = useState('—')
  const [setName, setSetName] = useState('Set actif')
  const [activeSetKey, setActiveSetKey] = useState('')

  useEffect(() => {
    let active = true
    setState('loading')
    setError('')
    fetchCurrentComps({ queue, patch: patchFilter, days, rank: rankPreset, permitFilterAdjustment: situational, catalogue })
      .then(data => {
        if (!active) return
        setComps(data.comps)
        setPatch(data.patch)
        setSetName(data.setName)
        setActiveSetKey(data.setKey)
        setState(data.comps.length ? 'ready' : 'empty')
      })
      .catch(err => {
        if (!active) return
        setError(err.message || 'Impossible de récupérer les données.')
        setState('error')
      })
    return () => { active = false }
  }, [refreshKey, queue, patchFilter, days, rankPreset, situational, catalogue])

  useEffect(() => {
    if (page === 'champions' || page === 'items') {
      if (overview) return
      let active = true
      setOverviewState('loading')
      Promise.all([fetchTftCatalog(), fetchGlobalTftOverview()])
        .then(([, data]) => { if (active) { setOverview(data); setOverviewState('ready') } })
        .catch(err => { if (active) { setOverviewError(err instanceof Error ? err.message : 'Impossible de récupérer les statistiques.'); setOverviewState('error') } })
      return () => { active = false }
    }
    if (page === 'augments') {
      if (augmentTierList) return
      let active = true
      setAugmentState('loading')
      Promise.all([fetchTftCatalog(), fetchAugmentTierList()])
        .then(([, data]) => { if (active) { setAugmentTierList(data); setAugmentState('ready') } })
        .catch(err => { if (active) { setAugmentError(err instanceof Error ? err.message : 'Tier list indisponible.'); setAugmentState('error') } })
      return () => { active = false }
    }
    if (page === 'history') {
      void fetchTftCatalog().catch(err => console.warn('[mTFT] Catalogue Data Dragon indisponible pour l’historique :', err))
    }
  }, [page, overview, augmentTierList])

  useEffect(() => {
    if (page !== 'comps' || selectedStartKeys.size === 0 || comps.length === 0) {
      setStartFilterLoading(false)
      setStartFilterErrors(0)
      return
    }
    let active = true
    let cursor = 0
    let errors = 0
    setStartFilterLoading(true)
    const worker = async () => {
      while (active) {
        const index = cursor++
        if (index >= comps.length) return
        const comp = comps[index]
        if (detailsRef.current[comp.id]) continue
        try {
          const result = await fetchCompDetails(comp.id, comp.clusterId)
          if (active) setDetails(previous => ({ ...previous, [comp.id]: result }))
        } catch { errors += 1 }
      }
    }
    Promise.all(Array.from({ length: Math.min(4, comps.length) }, () => worker())).finally(() => {
      if (active) { setStartFilterErrors(errors); setStartFilterLoading(false) }
    })
    return () => { active = false }
  }, [page, selectedStartKeys, comps])

  const visible = useMemo(() => {
    const filtered = comps.filter(comp => {
      if (playingCompId && comp.id !== playingCompId) return false;
      const text = (comp.name + ' ' + comp.units.map(u => u.name).join(' ') + ' ' + comp.traits.join(' ')).toLowerCase()
      if (!text.includes(query.toLowerCase()) || comp.games < Number(minGames) ||
        (unitCount !== 'all' && comp.units.length !== Number(unitCount))) return false
      if (selectedStartKeys.size > 0) {
        const boards = getEarlyOptionBoards(details[comp.id], comp)
        return boards.some(board => [...selectedStartKeys].every(key => board.units.some(unit => normalizeOptionKey(unit.apiName) === key)))
      }
      return true
    })
    return filtered.sort((a, b) => {
      const result = sort === 'placement' ? a.avgPlacement - b.avgPlacement
        : sort === 'top4' ? (b.topFour ?? 0) - (a.topFour ?? 0)
        : sort === 'winrate' ? (b.winRate ?? 0) - (a.winRate ?? 0)
        : sort === 'pickrate' ? b.pickRate - a.pickRate
        : b.games - a.games
      return ascending ? result : -result
    })
  }, [comps, query, sort, ascending, minGames, unitCount, playingCompId, selectedStartKeys, details])

  async function toggleComp(comp: Comp) {
    if (expanded === comp.id) { setExpanded(null); return }
    setExpanded(comp.id)
    if (details[comp.id] || detailLoading === comp.id) return
    setDetailLoading(comp.id)
    setDetailErrors(prev => ({ ...prev, [comp.id]: '' }))
    try {
      const result = await fetchCompDetails(comp.id, comp.clusterId)
      setDetails(prev => ({ ...prev, [comp.id]: result }))
    } catch (err) {
      setDetailErrors(prev => ({ ...prev, [comp.id]: err instanceof Error ? err.message : 'Erreur de chargement des détails.' }))
    } finally {
      setDetailLoading(null)
    }
  }

  async function submitProfileSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProfileLoading(true)
    setProfileError('')
    setProfile(null)
    try {
      const result = await fetchPublicProfile(profileRegion, riotId, activeSetKey || undefined)
      setProfile(result)
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Impossible de récupérer ce profil.')
    } finally {
      setProfileLoading(false)
    }
  }

  const pageTitles: Record<MainPage, { title: string; subtitle: string }> = {
    comps: { title: 'Compositions', subtitle: 'Classement et statistiques des compositions du set en cours.' },
    champions: { title: 'Champions', subtitle: 'Statistiques de sélection, placement et objets populaires par champion.' },
    items: { title: 'Objets', subtitle: 'Popularité des objets, placement moyen et champions qui les portent.' },
    augments: { title: 'Augments', subtitle: 'Tier list éditoriale MetaTFT et descriptions officielles du set.' },
    builder: { title: 'Constructeur de composition', subtitle: 'Filtre les compositions et les boards de début de partie par champion.' },
    history: { title: 'Historique des parties', subtitle: 'Retrouve les parties publiques associées à un Riot ID.' },
  }

  const sidebar = (
    <>
      <div className="side-tools">
        <button className="tb" type="button" aria-label="Menu"><Ico name="menu" /></button>
        <div className="hact">
          <button className="tb" type="button" aria-label="Recherche"><Ico name="search" /></button>
          <button className="tb" type="button" aria-label="Navigation"><Ico name="layers" /></button>
        </div>
      </div>
      <div className="side-body"><div className="side-body-scroll">
        <div className="sec">
          <div className="sec-h"><div className="sec-t"><span className="side-row-label">Teamfight Tactics</span></div></div>
          <div className="sec-b">
            <button className={page === 'comps' ? 'side-row current' : 'side-row'} type="button" onClick={() => setPage('comps')}><Ico name="layers" /><span className="side-row-label">Compositions</span></button>
            <button className={page === 'champions' ? 'side-row current' : 'side-row'} type="button" onClick={() => setPage('champions')}><Ico name="box" /><span className="side-row-label">Champions</span></button>
            <button className={page === 'items' ? 'side-row current' : 'side-row'} type="button" onClick={() => setPage('items')}><Ico name="disc" /><span className="side-row-label">Objets</span></button>
            <button className={page === 'augments' ? 'side-row current' : 'side-row'} type="button" onClick={() => setPage('augments')}><Ico name="sparkle" /><span className="side-row-label">Augments</span></button>
            <button className={page === 'builder' ? 'side-row current' : 'side-row'} type="button" onClick={() => setPage('builder')}><Ico name="layers" /><span className="side-row-label">Constructeur de compo</span></button>
            <button className={page === 'history' ? 'side-row current' : 'side-row'} type="button" onClick={() => setPage('history')}><Ico name="history" /><span className="side-row-label">Historique des parties</span></button>
          </div>
        </div>
        <div className="sec">
          <div className="sec-h"><div className="sec-t"><span className="side-row-label">Sources</span></div></div>
          <div className="sec-b">
            <a className="side-row" href="https://www.metatft.com/comps" target="_blank" rel="noreferrer"><Ico name="globe" /><span className="side-row-label">MetaTFT</span><Ico name="open" /></a>
            <a className="side-row" href="https://raw.communitydragon.org/latest/cdragon/tft/en_us.json" target="_blank" rel="noreferrer"><Ico name="db" /><span className="side-row-label">CommunityDragon</span><Ico name="open" /></a>
          </div>
        </div>
      </div></div>
      <div className="side-profile">
        <div className="profile-avatar"><Ico name="disc" /></div>
        <div className="profile-text"><span className="profile-name">mTFT</span><span className="profile-sub">Set actif · données live</span></div>
        <span className="status-dot ok" />
      </div>
    </>
  )

  return (
    <LayoutShell
      rightOpen={false}
      running={false}
      sidebar={sidebar}
      dock={null}
      webActive={false}
      aiActive={false}
      consoleActive={false}
      onOpenWeb={() => window.open('https://www.metatft.com/comps', '_blank', 'noopener,noreferrer')}
      onOpenAi={() => window.open('https://raw.communitydragon.org/latest/cdragon/tft/en_us.json', '_blank', 'noopener,noreferrer')}
      onOpenConsole={() => window.open('https://api-hc.metatft.com/tft-comps-api/comps_data?queue=1100', '_blank', 'noopener,noreferrer')}
      tabs={[{ id: 'comps', label: 'Compositions', icon: 'layers' }]}
      currentTab="comps"
      modCount={visible.length}
      onSelectTab={() => {}}
    >
      {page !== 'builder' && (
        <section className="tft-hero">
          <div className="tft-hero-main">
            <div className="tft-eyebrow">TEAMFIGHT TACTICS <Badge variant="ghost">Set actif</Badge></div>
            <h1>{pageTitles[page].title}</h1>
            <p className="tft-subtitle">{pageTitles[page].subtitle}</p>
            {page === 'comps' && <div className="tft-start-picker" aria-label="Champions obtenus en début de partie">
              <span className="tft-start-picker-label">Mes drops</span>
              <div className="tft-start-picker-groups">
                {startChampionGroups.map(group => <div className="tft-start-picker-group" key={group.cost}>
                  <span className="tft-start-picker-cost">{group.cost} PO</span>
                  {group.champions.map(champion => {
                    const selected = startChampions.includes(champion.apiName)
                    const dimmed = startChampions.length > 0 && !selected
                    return <button type="button" key={champion.apiName} className={'tft-start-champion cost-' + group.cost + (selected ? ' is-selected' : '') + (dimmed ? ' is-dimmed' : '')} aria-pressed={selected} title={champion.name} {...tip(champion.name)} aria-label={champion.name + ' · ' + group.cost + ' PO'} onClick={() => setStartChampions(current => selected ? current.filter(id => id !== champion.apiName) : [...current, champion.apiName])}>
                      {champion.image ? <img src={champion.image} alt={champion.name} loading="lazy" /> : <span>{champion.name.slice(0, 1)}</span>}
                    </button>
                  })}
                </div>)}
              </div>

            </div>}
          </div>
          <div className="tft-facts">
            {page === 'comps' ? <>
              <div className="tft-fact"><span>Set</span><strong>{setName}</strong></div>
              <div className="tft-fact"><span>Patch</span><strong>{patch}</strong></div>
              <div className="tft-fact"><span>Compositions</span><strong>{state === 'ready' ? visible.length : '—'}</strong></div>
            </> : page === 'champions' ? <>
              <div className="tft-fact"><span>Champions</span><strong>{overview ? Object.keys(overview.units).length : '—'}</strong></div>
              <div className="tft-fact"><span>Patch</span><strong>{patch}</strong></div>
            </> : page === 'items' ? <>
              <div className="tft-fact"><span>Objets</span><strong>{overview ? Object.keys(overview.itemNames).length : '—'}</strong></div>
              <div className="tft-fact"><span>Patch</span><strong>{patch}</strong></div>
            </> : page === 'augments' ? <>
              <div className="tft-fact"><span>Augments classés</span><strong>{augmentTierList?.content?.content?.tierList?.reduce((sum, group) => sum + group.content.length, 0) ?? '—'}</strong></div>
              <div className="tft-fact"><span>Set</span><strong>{augmentTierList?.tft_set ?? '—'}</strong></div>
            </> : <>
              <div className="tft-fact"><span>Source</span><strong>MetaTFT</strong></div>
              <div className="tft-fact"><span>Région</span><strong>{profileRegion.toUpperCase()}</strong></div>
            </>}
          </div>
        </section>
      )}

      {page === 'comps' ? (
        <>
      <section className="tft-config-toolbar" aria-label="Configuration des compositions">
        <div className="tft-stats-filters">
          <span className="tft-filter-icon" aria-hidden="true"><Ico name="sliders" /></span>
          <label className="tft-filter-select"><span className="sr-only">Mode de jeu</span><select value={queue} onChange={e => setQueue(e.target.value)} {...tip('Mode de jeu')}><option value="1100">Classée</option><option value="1090">Normal</option><option value="1160">Double Up</option><option value="1130">Hyper Roll</option></select></label>
          <label className="tft-filter-select"><span className="sr-only">Patch</span><select value={patchFilter} onChange={e => setPatchFilter(e.target.value)} {...tip('Patch des statistiques')}><option value="current">Actuel ({patch})</option><option value={patch}>{patch} · fixe</option></select></label>
          <label className="tft-filter-select"><span className="sr-only">Période</span><select value={days} onChange={e => setDays(e.target.value)} {...tip('Période des statistiques')}><option value="3">Les 3 derniers jours</option><option value="7">Les 7 derniers jours</option><option value="14">Les 14 derniers jours</option><option value="30">Les 30 derniers jours</option></select></label>
          <label className="tft-filter-select"><span className="sr-only">Rang</span><select value={rankPreset} onChange={e => setRankPreset(e.target.value)} {...tip('Filtrer par rang')}><option value="GOLD,PLATINUM,EMERALD">Or, Platine, Émeraude</option><option value="PLATINUM,EMERALD,DIAMOND,MASTER,GRANDMASTER,CHALLENGER">Platine et supérieur</option><option value="IRON,BRONZE,SILVER,GOLD,PLATINUM,EMERALD,DIAMOND,MASTER,GRANDMASTER,CHALLENGER">Tous les rangs</option></select></label>
          <label className="tft-filter-select"><span className="sr-only">Catalogue</span><select value={catalogue} onChange={e => setCatalogue(e.target.value as 'communitydragon' | 'local')} {...tip('Choisir le catalogue des champions, traits et objets')}><option value="communitydragon">CommunityDragon</option><option value="local">Catalogue local</option></select></label>
          <label className="tft-filter-select"><span className="sr-only">Affichage des objets</span><select value={itemDisplayMode} onChange={e => setItemDisplayMode(e.target.value as ItemDisplayMode)} {...tip('Choisir les objets affichés sur les champions')}><option value="recommended">Objets recommandés</option><option value="best">Meilleurs placements</option><option value="all">Objets populaires</option><option value="none">Masquer les objets</option></select></label>
          <label className="tft-filter-select"><span className="sr-only">Type d’objet</span><select value={itemCategory} onChange={e => setItemCategory(e.target.value as ItemCategory)} {...tip('Filtrer les objets par catégorie')}><option value="normal">Normal</option><option value="radiant">Radiant</option><option value="artifact">Artéfacts</option><option value="emblem">Emblèmes recommandés</option></select></label>
          <button className={showExtraFilters ? 'tft-filter-add is-active' : 'tft-filter-add'} type="button" aria-expanded={showExtraFilters} onClick={() => setShowExtraFilters(value => !value)} {...tip('Afficher les filtres avancés')}><Ico name="plus" /></button>
          <button className={carriesOnly ? 'tft-filter-toggle is-active' : 'tft-filter-toggle'} type="button" aria-pressed={carriesOnly} onClick={() => setCarriesOnly(value => !value)} {...tip('Afficher uniquement les 3 porteurs principaux et les 2 tanks')} >Porteurs principaux</button>
          <button className={carriesFirst ? 'tft-filter-toggle is-active' : 'tft-filter-toggle'} type="button" aria-pressed={carriesFirst} onClick={() => setCarriesFirst(value => !value)} {...tip('Placer les porteurs principaux en premier dans la composition')}>Porteurs en premier</button>
          <span className="tft-filter-status"><span className={state === 'ready' ? 'status-dot ok' : 'status-dot'} />{state === 'ready' ? 'À jour' : state === 'loading' ? 'Chargement…' : state === 'error' ? 'Erreur' : '—'}</span>
        </div>
        {showExtraFilters && <div className="tft-extra-filters">
          <label>Parties minimum<select value={minGames} onChange={e => setMinGames(e.target.value)} {...tip('Nombre minimum de parties')}><option value="0">Toutes</option><option value="50">50+</option><option value="100">100+</option><option value="250">250+</option><option value="500">500+</option></select></label>
          <label>Nombre d’unités<select value={unitCount} onChange={e => setUnitCount(e.target.value)} {...tip('Filtrer par nombre d’unités')}><option value="all">Tous</option><option value="6">6 unités</option><option value="7">7 unités</option><option value="8">8 unités</option><option value="9">9 unités</option></select></label>
          <button type="button" className="tft-text-button" onClick={() => { setMinGames('0'); setUnitCount('all') }} {...tip('Réinitialiser les filtres avancés')}>Réinitialiser</button>
        </div>}
        <div className="tft-comps-settings">
          <div className="tft-situational-wrap"><button type="button" className={situational ? 'tft-situational is-active' : 'tft-situational'} onClick={() => setSituational(value => !value)} aria-pressed={situational} {...tip('Inclure les compositions situationnelles')}>Situationnel <Ico name={situational ? 'check' : 'x'} /></button></div>
          <div className="tft-sort-control"><span>Trier :</span><select className="tft-select" value={sort} onChange={e => setSort(e.target.value)} {...tip('Trier les compositions')}><option value="placement">Avg Placement</option><option value="top4">Top 4</option><option value="pickrate">Taux de sélection</option><option value="winrate">Taux de victoire</option></select></div>
          <div className="tft-sort-direction" role="group" aria-label="Sens du tri">
            <button type="button" aria-pressed={ascending} className={ascending ? 'is-active' : ''} onClick={() => setAscending(true)} {...tip('Ordre croissant')}><Ico name="up" /></button>
            <button type="button" aria-pressed={!ascending} className={!ascending ? 'is-active' : ''} onClick={() => setAscending(false)} {...tip('Ordre décroissant')}><Ico name="down" /></button>
          </div>
          <label className="tft-search"><Ico name="search" /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Filtrer les compositions" {...tip('Rechercher une composition ou un champion')} /></label>
          <div className="tft-toolbar-actions">
            <select className="tft-select tft-toolbar-select" value={settingsAction} {...tip('Paramètres et actions rapides')} onChange={event => {
              const action = event.target.value
              if (action === 'reset') {
                setQueue('1100')
                setPatchFilter('current')
                setDays('3')
                setRankPreset('PLATINUM,EMERALD,DIAMOND,MASTER,GRANDMASTER,CHALLENGER')
                setCatalogue('communitydragon')
                setItemDisplayMode('recommended')
                setItemCategory('normal')
                setCarriesOnly(false)
                setCarriesFirst(false)
                setSituational(true)
                setMinGames('0')
                setUnitCount('all')
                setSort('placement')
                setAscending(true)
                setQuery('')
              } else if (action === 'sort') {
                setSort('placement')
                setAscending(true)
              } else if (action === 'search') {
                setQuery('')
              }
              setSettingsAction('')
            }}>
              <option value="" disabled>Paramètres</option>
              <option value="reset">Réinitialiser les paramètres</option>
              <option value="sort">Réinitialiser le tri</option>
              <option value="search">Effacer la recherche</option>
            </select>
            <Button variant="ghost" title="Actualiser les données" onClick={() => { invalidateMetaTftCache(); setDetails({}); setRefreshKey(v => v + 1) }} disabled={state === 'loading'}><Ico name="refresh" /></Button>
          </div>
        </div>
      </section>

      <div className="tft-list-head">
        <span>#</span><span>Composition</span><span>Champions</span><span>Placement</span><span>Top 4</span><span>Taux de sélection</span><span>Taux de victoire</span><span />
      </div>

      <section className="tft-results">
        {state === 'loading' && <div className="tft-state"><Ico name="refresh" /><h2>Récupération des données</h2><p>Connexion à MetaTFT et aux catalogues Riot Data Dragon / CommunityDragon…</p></div>}
        {state === 'error' && <div className="tft-state"><Ico name="alert" /><h2>Source indisponible</h2><p>{error}</p><Button variant="sm" title="Réessayer le chargement" onClick={() => setRefreshKey(v => v + 1)}>Réessayer</Button></div>}
        {state === 'empty' && <div className="tft-state"><Ico name="info" /><h2>Aucune composition reçue</h2><p>MetaTFT n’a retourné aucune composition pour le set courant.</p></div>}
        {state === 'ready' && startChampions.length > 0 && startFilterLoading && <div className="tft-state"><Ico name="refresh" /><h2>Analyse des compositions de début de partie</h2><p>Recherche les boards contenant tous les champions sélectionnés…</p></div>}
        {state === 'ready' && startChampions.length > 0 && !startFilterLoading && startFilterErrors > 0 && <div className="tft-builder-note">{startFilterErrors} composition(s) n’ont pas pu être analysées ; les résultats disponibles sont affichés.</div>}
        {state === 'ready' && startChampions.length > 0 && !startFilterLoading && visible.length === 0 && <div className="tft-state"><Ico name="search" /><h2>Aucune composition de départ correspondante</h2><p>Aucun board de début de partie ne contient tous les champions sélectionnés.</p></div>}
        {state === 'ready' && startChampions.length === 0 && visible.length === 0 && <div className="tft-state"><Ico name="search" /><h2>Aucun résultat</h2><p>Essaie un autre terme de recherche.</p></div>}
        {state === 'ready' && visible.map((comp, index) => {
          const compDetails = details[comp.id]
          return (
            <article className={expanded === comp.id ? 'tft-comp is-expanded' : 'tft-comp'} key={comp.id}>
              <button className="tft-comp-main" type="button" onClick={() => void toggleComp(comp)} aria-expanded={expanded === comp.id}>
                <span className="tft-rank">{String(index + 1).padStart(2, '0')}</span>
                <span className="tft-comp-title">
                  {comp.tier && <span className={'tft-comp-tier tier-' + comp.tier.toLowerCase()}>{comp.tier}</span>}
                  <span className="tft-comp-name">{comp.name}</span>
                  <span className="tft-comp-subtitle">{comp.units.length} champions · {comp.games.toLocaleString('fr-FR')} parties analysées</span>
                </span>
                <ChampionStrip comp={comp} itemDisplayMode={itemDisplayMode} itemCategory={itemCategory} carriesOnly={carriesOnly} carriesFirst={carriesFirst} />
                <span className="tft-metric"><span>AVG</span><strong>{comp.avgPlacement.toFixed(2)}</strong></span>
                <span className="tft-metric"><span>TOP 4</span><strong>{comp.topFour != null ? `${(comp.topFour * 100).toFixed(1)} %` : '—'}</strong></span>
                <span className="tft-metric"><span>PICK RATE</span><strong>{formatPercent(comp.pickRate)}</strong></span>
                <span className="tft-metric"><span>WIN RATE</span><strong>{formatPercent(comp.winRate)}</strong></span>
                <span className="tft-expand"><Ico name="chev" /></span>
              </button>

              {expanded === comp.id && (
                <CompDetailsTabs
                  comp={comp}
                  details={compDetails}
                  loading={detailLoading === comp.id}
                  error={detailErrors[comp.id]}
                  comps={comps}
                  onPlay={() => { setPlayingCompId(comp.id); setExpanded(comp.id) }}
                />
              )}
            </article>
          )
        })}
      </section>

            <footer className="tft-footer"><span>mTFT · interface indépendante de Riot Games</span><span>Sources : <a href="https://www.metatft.com/" target="_blank" rel="noreferrer">MetaTFT</a> · Riot Data Dragon · CommunityDragon</span></footer>
        </>
      ) : page === 'champions' ? (
        <ChampionsPage overview={overview} loading={overviewState === 'loading'} error={overviewError} query={catalogQuery} onQueryChange={setCatalogQuery} />
      ) : page === 'items' ? (
        <ItemsPage overview={overview} loading={overviewState === 'loading'} error={overviewError} query={catalogQuery} onQueryChange={setCatalogQuery} />
      ) : page === 'augments' ? (
        <AugmentsPage tierList={augmentTierList} loading={augmentState === 'loading'} error={augmentError} query={catalogQuery} onQueryChange={setCatalogQuery} />
      ) : page === 'builder' ? (
        <TeamBuilderPage comps={comps} />
      ) : (
        <MatchHistoryPage profile={profile} loading={profileLoading} error={profileError} riotId={riotId} onRiotIdChange={setRiotId} region={profileRegion} onRegionChange={setProfileRegion} onSubmit={submitProfileSearch} />
      )}
    </LayoutShell>
  )
}

export default App
