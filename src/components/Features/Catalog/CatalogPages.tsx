import {
  type AugmentTierList,
  type GlobalTftOverview,
  getAugment,
  getChampion,
  getItem,
} from '../../../api/metatft';
import { Ico } from '../../../Ico';
import { displayTftId, formatAverage, formatPercent } from '../../../shared/utils/tftFormatting';

export function ChampionsPage({
  overview, loading, error, query, onQueryChange,
}: {
  overview: GlobalTftOverview | null
  loading: boolean
  error: string
  query: string
  onQueryChange: (value: string) => void
}) {
  const rows = Object.entries(overview?.units ?? {})
    .map(([id, stat]) => ({ id, stat, champion: getChampion(id) }))
    .filter(row => (row.champion?.name ?? displayTftId(row.id)).toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Number(b.stat.pick ?? 0) - Number(a.stat.pick ?? 0))
  return (
    <section className="tft-catalog-page">
      <div className="tft-catalog-toolbar">
        <label className="tft-catalog-search"><Ico name="search" /><input value={query} onChange={event => onQueryChange(event.target.value)} placeholder="Rechercher un champion" /></label>
        <span>{overview ? rows.length + ' champions' : 'Statistiques globales MetaTFT'}</span>
      </div>
      {loading && <div className="tft-state"><Ico name="refresh" /><h2>Chargement des champions</h2><p>Récupération des statistiques MetaTFT et du catalogue Riot.</p></div>}
      {error && <div className="tft-state"><Ico name="alert" /><h2>Catalogue indisponible</h2><p>{error}</p></div>}
      {!loading && !error && rows.length === 0 && <div className="tft-state"><Ico name="info" /><h2>Aucun champion trouvé</h2><p>Modifie la recherche ou vérifie la source de statistiques.</p></div>}
      <div className="tft-catalog-list">
        {rows.map(({ id, stat, champion }) => {
          const itemIds = (stat.items ?? []).slice(0, 3).map(item => item.itemName)
          return (
            <article className="tft-catalog-row" key={id}>
              <div className="tft-catalog-identity">
                <div className="tft-catalog-avatar">
                  <span>{(champion?.name ?? displayTftId(id)).slice(0, 1)}</span>
                  {champion?.image && <img src={champion.image} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}
                </div>
                <div><strong>{champion?.name ?? displayTftId(id)}</strong><small>{champion?.cost != null ? champion.cost + ' PO' : id}</small></div>
              </div>
              <div className="tft-catalog-metrics">
                <div><span>AVG PLACE</span><strong>{formatAverage(stat.avg)}</strong></div>
                <div><span>PICK RATE</span><strong>{formatPercent(stat.pick)}</strong></div>
                <div><span>PARTIES</span><strong>{Number(stat.count ?? 0).toLocaleString('fr-FR')}</strong></div>
              </div>
              <div className="tft-catalog-carriers">
                <span>Objets populaires</span>
                <div>{itemIds.map(itemId => {
                  const item = getItem(itemId)
                  return <span key={itemId} title={item.name}>{item.image ? <img src={item.image} alt={item.name} loading="lazy" /> : item.name.slice(0, 1)}</span>
                })}</div>
              </div>
            </article>
          )
        })}
      </div>
      <p className="tft-catalog-footnote">Source : MetaTFT · placement moyen, fréquence d'apparition et objets associés sur les parties analysées.</p>
    </section>
  )
}

export function ItemsPage({
  overview, loading, error, query, onQueryChange,
}: {
  overview: GlobalTftOverview | null
  loading: boolean
  error: string
  query: string
  onQueryChange: (value: string) => void
}) {
  const rows = Object.entries(overview?.itemNames ?? {})
    .map(([id, stat]) => ({ id, stat, item: getItem(id) }))
    .filter(row => row.item.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Number(b.stat.pick ?? 0) - Number(a.stat.pick ?? 0))
  return (
    <section className="tft-catalog-page">
      <div className="tft-catalog-toolbar">
        <label className="tft-catalog-search"><Ico name="search" /><input value={query} onChange={event => onQueryChange(event.target.value)} placeholder="Rechercher un objet" /></label>
        <span>{overview ? rows.length + ' objets' : 'Statistiques globales MetaTFT'}</span>
      </div>
      {loading && <div className="tft-state"><Ico name="refresh" /><h2>Chargement des objets</h2><p>Récupération des statistiques d'objets MetaTFT.</p></div>}
      {error && <div className="tft-state"><Ico name="alert" /><h2>Objets indisponibles</h2><p>{error}</p></div>}
      {!loading && !error && rows.length === 0 && <div className="tft-state"><Ico name="info" /><h2>Aucun objet trouvé</h2><p>Modifie la recherche.</p></div>}
      <div className="tft-catalog-list">
        {rows.map(({ id, stat, item }) => (
          <article className="tft-catalog-row" key={id}>
            <div className="tft-catalog-identity">
              <div className="tft-catalog-item-avatar">
                <span>{item.name.slice(0, 1)}</span>
                {item.image && <img src={item.image} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}
              </div>
              <div><strong>{item.name}</strong><small>{id}</small></div>
            </div>
            <div className="tft-catalog-metrics">
              <div><span>AVG PLACE</span><strong>{formatAverage(stat.avg)}</strong></div>
              <div><span>PICK RATE</span><strong>{formatPercent(stat.pick)}</strong></div>
              <div><span>PARTIES</span><strong>{Number(stat.count ?? 0).toLocaleString('fr-FR')}</strong></div>
            </div>
            <div className="tft-catalog-carriers">
              <span>Champions porteurs</span>
              <div className="tft-carrier-list">{(stat.units ?? []).slice(0, 5).map(entry => {
                const champion = getChampion(entry.unit)
                return <span key={entry.unit} title={champion?.name ?? displayTftId(entry.unit)}>{champion?.image ? <img src={champion.image} alt={champion.name} loading="lazy" /> : (champion?.name ?? displayTftId(entry.unit)).slice(0, 1)}</span>
              })}</div>
            </div>
          </article>
        ))}
      </div>
      <p className="tft-catalog-footnote">Source : MetaTFT · fréquence d'utilisation des objets et champions qui les portent le plus souvent.</p>
    </section>
  )
}

export function AugmentsPage({
  tierList, loading, error, query, onQueryChange,
}: {
  tierList: AugmentTierList | null
  loading: boolean
  error: string
  query: string
  onQueryChange: (value: string) => void
}) {
  const groups = tierList?.content?.content?.tierList ?? []
  return (
    <section className="tft-catalog-page">
      <div className="tft-catalog-toolbar">
        <label className="tft-catalog-search"><Ico name="search" /><input value={query} onChange={event => onQueryChange(event.target.value)} placeholder="Rechercher un augment" /></label>
        <span>{groups.reduce((sum, group) => sum + group.content.length, 0)} augments classés</span>
      </div>
      {loading && <div className="tft-state"><Ico name="refresh" /><h2>Chargement des augments</h2><p>Récupération de la tier list et du catalogue officiel.</p></div>}
      {error && <div className="tft-state"><Ico name="alert" /><h2>Tier list indisponible</h2><p>{error}</p></div>}
      {!loading && !error && groups.length === 0 && <div className="tft-state"><Ico name="info" /><h2>Aucune tier list retournée</h2><p>MetaTFT n'a pas fourni de classement public pour ce set.</p></div>}
      <div className="tft-augment-groups">
        {groups.map(group => {
          const entries = group.content.map(entry => getAugment(entry.id))
            .filter(augment => augment.name.toLowerCase().includes(query.toLowerCase()))
          return (
            <section className="tft-augment-tier" key={group.label} style={{ borderTopColor: group.color || undefined }}>
              <header><strong>{group.label}</strong><span>{entries.length} augments</span></header>
              <div className="tft-augment-grid">
                {entries.map(augment => {
                  const note = tierList?.content?.content?.notes?.[augment.apiName]
                  const tags = tierList?.content?.content?.tags?.[augment.apiName]
                  return (
                    <article className="tft-augment-card" key={augment.apiName}>
                      <div className="tft-augment-icon">
                        <span>{augment.name.slice(0, 1)}</span>
                        {augment.image && <img src={augment.image} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}
                      </div>
                      <div className="tft-augment-body">
                        <strong>{augment.name}</strong>
                        {augment.description && <p>{augment.description}</p>}
                        {note && <small>{note}</small>}
                        {tags && <span className="tft-augment-tags">{String(tags).split(',').map(tag => tag.trim()).filter(Boolean).join(' · ')}</span>}
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          )
        })}
      </div>
      <p className="tft-catalog-footnote">Tier list éditoriale publique MetaTFT, pas un classement calculé à partir de taux de victoire. Les icônes et descriptions proviennent du catalogue officiel Riot Data Dragon.</p>
    </section>
  )
}
