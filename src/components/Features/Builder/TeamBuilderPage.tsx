import { useEffect, useMemo, useState } from 'react';
import { fetchCompDetails, getAllChampions, type Comp, type CompDetails } from '../../../api/metatft';
import { Badge } from '../../ui/atoms/Badge';
import { Ico } from '../../../Ico';
import { getEarlyOptionBoards } from '../Comps/CompOptionsPanel';
import { normalizeTftIdWithoutNumbers as normalizeOptionKey } from '../../../shared/utils/tftIds';

export function TeamBuilderPage({ comps }: { comps: Comp[] }) {
  const [mode, setMode] = useState<'comps' | 'early'>('comps')
  const [selected, setSelected] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [builderDetails, setBuilderDetails] = useState<Record<string, CompDetails>>({})
  const [loadingEarly, setLoadingEarly] = useState(false)
  const [loadedEarly, setLoadedEarly] = useState(false)
  const [earlyErrors, setEarlyErrors] = useState(0)
  const champions = useMemo(() => getAllChampions(), [comps])
  const selectedKeys = useMemo(() => new Set(selected.map(normalizeOptionKey)), [selected])

  useEffect(() => {
    if (mode !== 'early' || loadedEarly || !comps.length) return
    let active = true
    let cursor = 0
    let errors = 0
    setLoadingEarly(true)
    const worker = async () => {
      while (active) {
        const index = cursor++
        if (index >= comps.length) return
        const comp = comps[index]
        try {
          const result = await fetchCompDetails(comp.id, comp.clusterId)
          if (active) setBuilderDetails(previous => ({ ...previous, [comp.id]: result }))
        } catch { errors += 1 }
      }
    }
    Promise.all(Array.from({ length: Math.min(4, comps.length) }, () => worker())).finally(() => {
      if (active) { setEarlyErrors(errors); setLoadingEarly(false); setLoadedEarly(true) }
    })
    return () => { active = false }
  }, [mode, loadedEarly, comps])

  const filteredChampions = champions.filter(champion => champion.name.toLowerCase().includes(search.toLowerCase()))
  const toggleChampion = (apiName: string) => setSelected(current => current.includes(apiName) ? current.filter(id => id !== apiName) : [...current, apiName])
  const matches = (units: Array<{ apiName: string }>) => selectedKeys.size === 0 || units.some(unit => selectedKeys.has(normalizeOptionKey(unit.apiName)))
  const matchingComps = comps.filter(comp => matches(comp.units))
  const earlyMatches = comps.flatMap(comp => getEarlyOptionBoards(builderDetails[comp.id], comp).filter(board => matches(board.units)).map(board => ({ comp, board })))

  return (
    <section className="tft-team-builder">
      <header className="tft-builder-heading">
        <div>
          <div className="tft-eyebrow">TEAMFIGHT TACTICS <Badge variant="ghost">Set actif</Badge></div>
          <h1>Constructeur de composition</h1>
          <p>Sélectionne un ou plusieurs champions pour trouver les compositions et les boards de début de partie qui les utilisent.</p>
        </div>
        <div className="tft-builder-selection"><strong>{selected.length}</strong><span>champion{selected.length > 1 ? 's' : ''} sélectionné{selected.length > 1 ? 's' : ''}</span>{selected.length > 0 && <button type="button" onClick={() => setSelected([])}>Tout effacer</button>}</div>
      </header>
      <div className="tft-builder-toolbar">
        <div className="tft-builder-modes" role="tablist" aria-label="Type de compositions">
          <button type="button" role="tab" aria-selected={mode === 'comps'} className={mode === 'comps' ? 'is-active' : ''} onClick={() => setMode('comps')}>Compositions finales</button>
          <button type="button" role="tab" aria-selected={mode === 'early'} className={mode === 'early' ? 'is-active' : ''} onClick={() => setMode('early')}>Début de partie</button>
        </div>
        <label className="tft-builder-search"><Ico name="search" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Rechercher un champion…" /></label>
        <span className="tft-builder-count">{filteredChampions.length} champions</span>
      </div>
      <div className="tft-builder-roster">
        {[1, 2, 3, 4, 5, 6, 7].map(cost => {
          const group = filteredChampions.filter(champion => champion.cost === cost)
          if (!group.length) return null
          return <section className="tft-builder-cost-group" key={cost}>
            <header><strong>{cost} PO</strong><span>{group.length}</span></header>
            <div className="tft-builder-champions">
              {group.map(champion => {
                const active = selected.includes(champion.apiName)
                return <button type="button" key={champion.apiName} className={active ? 'tft-builder-champion is-selected cost-' + cost : 'tft-builder-champion cost-' + cost} aria-pressed={active} title={champion.name} onClick={() => toggleChampion(champion.apiName)}>
                  <span className="tft-builder-champion-image"><span>{champion.name.slice(0, 1)}</span>{champion.image && <img src={champion.image} alt="" loading="lazy" onError={event => { event.currentTarget.style.display = 'none' }} />}{active && <i><Ico name="check" /></i>}</span>
                  <span className="tft-builder-champion-name">{champion.name}</span>
                </button>
              })}
            </div>
          </section>
        })}
      </div>
      <section className="tft-builder-results">
        <header className="tft-builder-results-heading"><div><h2>{mode === 'comps' ? 'Compositions correspondantes' : 'Boards de début de partie'}</h2><p>{selected.length ? 'Résultats contenant au moins un champion sélectionné.' : 'Sélectionne un champion pour filtrer les résultats.'}</p></div><strong>{selected.length === 0 ? '—' : (mode === 'comps' ? matchingComps.length : earlyMatches.length)}</strong></header>
        {mode === 'comps' && <div className="tft-builder-result-list">
          {selected.length > 0 && matchingComps.map(comp => <article className="tft-builder-result" key={comp.id}>
            <div className="tft-builder-result-title"><strong>{comp.name}</strong><span>{comp.units.length} champions · AVG {comp.avgPlacement.toFixed(2)} · {comp.games.toLocaleString('fr-FR')} parties</span></div>
            <div className="tft-builder-result-units">{comp.units.map(unit => <span key={unit.apiName} title={unit.name} className={selectedKeys.has(normalizeOptionKey(unit.apiName)) ? 'is-match' : ''}>{unit.image && <img src={unit.image} alt="" loading="lazy" />}{!unit.image && unit.name.slice(0, 1)}</span>)}</div>
          </article>)}
          {selected.length > 0 && matchingComps.length === 0 && <div className="tft-builder-empty">Aucune composition ne contient ces champions.</div>}
        </div>}
        {mode === 'early' && <>
          {loadingEarly && <div className="tft-builder-loading"><Ico name="refresh" /> Analyse des boards de début de partie ({Object.keys(builderDetails).length}/{comps.length})…</div>}
          {!loadingEarly && earlyErrors > 0 && <p className="tft-builder-note">{earlyErrors} composition(s) n'ont pas pu être analysées.</p>}
          <div className="tft-builder-result-list">
            {selected.length > 0 && earlyMatches.map(({ comp, board }) => <article className="tft-builder-result" key={comp.id + board.id}>
              <div className="tft-builder-result-title"><strong>{comp.name}</strong><span>Niveau {board.level} · {board.units.length} unités</span></div>
              <div className="tft-builder-result-units">{board.units.map(unit => <span key={unit.apiName} title={unit.name} className={selectedKeys.has(normalizeOptionKey(unit.apiName)) ? 'is-match' : ''}>{unit.image && <img src={unit.image} alt="" loading="lazy" />}{!unit.image && unit.name.slice(0, 1)}</span>)}</div>
            </article>)}
            {!loadingEarly && selected.length > 0 && earlyMatches.length === 0 && <div className="tft-builder-empty">Aucun board de début de partie ne contient ces champions.</div>}
          </div>
        </>}
      </section>
    </section>
  )
}
