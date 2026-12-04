import { useEffect, useRef, useState } from 'react';
import { fetchCompDetails, type Comp, type CompDetails } from '../../../api/metatft';
import { normalizeTftIdWithoutNumbers as normalizeOptionKey } from '../../../shared/utils/tftIds';
import { PopCharacter, getDisplayedItems, getMainItemHolders, type ItemCategory, type ItemDisplayMode } from './popCharacter';

type ChampionStripProps = { comp: Comp; itemDisplayMode: ItemDisplayMode; itemCategory: ItemCategory; carriesOnly: boolean; carriesFirst: boolean }

export function ChampionStrip({ comp, itemDisplayMode, itemCategory, carriesOnly, carriesFirst }: ChampionStripProps) {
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
