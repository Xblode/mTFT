import { useEffect, useState } from 'react';
import {
  fetchCompAugmentTiers,
  getAugment,
  getItem,
  type Comp,
  type CompAugmentTierData,
  type CompDetails,
  type ItemBuildStat,
  type UnitItemStat,
} from '../../../api/metatft';
import { Badge } from '../../ui/atoms/Badge';
import { tip } from '../../ui/molecules/Tooltip';
import { normalizeTftIdWithoutNumbers as normalizeOptionKey } from '../../../shared/utils/tftIds';
import { displayTftId } from '../../../shared/utils/tftFormatting';
import { CompOptionsPanel, CompPositioningBoard } from './CompOptionsPanel';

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

export function CompDetailsTabs({ comp, details, loading, error, comps, onPlay }: CompDetailsTabsProps & { onPlay: () => void }) {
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
