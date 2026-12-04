import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { CompDetails, CompUnit, Item, ItemBuildStat, UnitItemStat } from '../../../api/metatft'
import { getItem } from '../../../api/metatft'

export type ItemDisplayMode = 'recommended' | 'best' | 'all' | 'none'
export type ItemCategory = 'normal' | 'radiant' | 'artifact' | 'emblem'

function itemCategory(item: Item): ItemCategory {
  const key = (item.apiName + ' ' + item.name).toLowerCase().replace(/[^a-z0-9]/g, '')
  if (key.includes('artifact') || key.includes('ornn')) return 'artifact'
  if (key.includes('emblem') || key.includes('traititem')) return 'emblem'
  if (key.includes('radiant') || key.includes('light')) return 'radiant'
  return 'normal'
}

type UnitItemBuild = {
  items: Item[]
  avg: number | undefined
  itemPick: number
}

type DisplayedItems = {
  items: Item[]
  avg?: number
  itemPick?: number
}

function normalizeUnitKey(value: unknown) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/^da_/, '')
    .replace(/^tft(?:set)?\d*_?/, '')
    .replace(/[^a-z0-9]/g, '')
    .replace(/\d+$/, '')
}

function isExcludedItem(item: Item): boolean {
  const key = (item.apiName + ' ' + item.name).toLowerCase().replace(/[^a-z0-9]/g, '')
  if (/(tactician|spatula|fryingpan)/.test(key)) return true
  return [
    'bf sword', 'bfsword', 'recurve bow', 'recurvebow', 'needlessly large rod', 'needlesslylargerod',
    'tear of the goddess', 'tearof thegoddess', 'tearofgoddess', 'chain vest', 'chainvest',
    'negatron cloak', 'negatroncloak', 'giants belt', 'giantsbelt', 'sparring gloves', 'sparringgloves',
  ].some(component => key.includes(component.replace(/[^a-z0-9]/g, '')))
}

function getUnitItemBuilds(details: CompDetails | null, apiName: string): UnitItemBuild[] {
  return (Array.isArray(details?.itemNames) ? details.itemNames : [])
    .map((build: ItemBuildStat) => {
      const unit = (Array.isArray(build.units) ? build.units : []).find((entry: UnitItemStat) =>
        entry.units === apiName || normalizeUnitKey(entry.units) === normalizeUnitKey(apiName),
      )
      if (!unit) return null
      const ids = [...new Set(String(build.itemNames ?? '').split(/[&,]/).map(id => id.trim()).filter(Boolean))]
      const items = ids.map(getItem).filter(item => item.apiName && item.apiName !== 'unknown' && !isExcludedItem(item))
      if (!items.length) return null
      return {
        items,
        avg: Number.isFinite(Number(unit.avg)) ? Number(unit.avg) : undefined,
        itemPick: Math.max(0, Number(unit.item_pick) || 0),
      }
    })
    .filter((entry): entry is UnitItemBuild => entry !== null)
}

export function getMainItemHolders(details: CompDetails | null, roster: CompUnit[]): Set<string> {
  const ranked = roster.map(unit => {
    const builds = getUnitItemBuilds(details, unit.apiName)
    const score = builds.reduce((sum, build) => sum + (build.itemPick || 1), 0)
    const tankScore = builds.reduce((sum, build) => sum + (build.items.some(item => /warmog|gargoyle|bramble|dragonclaw|redemption|steadfast|sunfire|dclaw|stoneplate|thornmail/i.test(item.apiName + ' ' + item.name)) ? build.itemPick || 1 : 0), 0)
    return { apiName: unit.apiName, score, tankScore, hasBuilds: builds.length > 0 }
  }).filter(entry => entry.hasBuilds)
    .sort((a, b) => b.score - a.score)
  const carries = ranked.slice(0, 3).map(entry => entry.apiName)
  const tanks = [...ranked].filter(entry => !carries.includes(entry.apiName) && entry.tankScore > 0)
    .sort((a, b) => b.tankScore - a.tankScore).slice(0, 2).map(entry => entry.apiName)
  return new Set([...carries, ...tanks])
}

export function getDisplayedItems(
  details: CompDetails | null,
  apiName: string,
  mode: ItemDisplayMode,
  category: ItemCategory = 'normal',
): DisplayedItems {
  if (mode === 'none') return { items: [] }
  const builds = getUnitItemBuilds(details, apiName)
  if (!builds.length) return { items: [] }
  const filteredBuilds = builds.map(build => ({ ...build, items: build.items.filter(item => itemCategory(item) === category) })).filter(build => build.items.length)
  if (!filteredBuilds.length) return { items: [] }

  if (mode === 'all' || mode === 'recommended') {
    const scores = new Map<string, { item: Item; score: number }>()
    for (const build of filteredBuilds) {
      for (const item of build.items) {
        const current = scores.get(item.apiName)
        if (current) current.score += build.itemPick || 1
        else scores.set(item.apiName, { item, score: build.itemPick || 1 })
      }
    }
    return { items: [...scores.values()].sort((a, b) => b.score - a.score).slice(0, mode === 'recommended' ? 3 : 5).map(entry => entry.item) }
  }

  const sorted = [...filteredBuilds].sort((a, b) =>
    (a.avg ?? Number.POSITIVE_INFINITY) - (b.avg ?? Number.POSITIVE_INFINITY) || b.itemPick - a.itemPick)
  const selected = sorted[0]
  return selected ? { items: selected.items.slice(0, 3), avg: selected.avg, itemPick: selected.itemPick } : { items: [] }
}

function percentage(value: unknown): string {
  const number = Number(value)
  if (!Number.isFinite(number) || number <= 0) return '—'
  return (number <= 1 ? number * 100 : number).toFixed(1) + ' %'
}

function readableTrait(value: string) {
  return value
    .replace(/^DA_/i, '')
    .replace(/^TFT(?:Set)?\d*_?/i, '')
    .replace(/\d+/g, ' ')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
}

function cleanDescription(value: string | undefined) {
  return String(value ?? '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/@\w+@/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function unitStats(details: CompDetails | null, apiName: string) {
  return (Array.isArray(details?.unit_stats) ? details.unit_stats : [])
    .find(stat => stat.unit === apiName || normalizeUnitKey(stat.unit) === normalizeUnitKey(apiName))
}

function formatNumber(value: unknown, digits = 2) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number.toFixed(digits) : '—'
}

function costLabel(cost?: number) {
  return cost ? cost + ' PO' : 'Champion'
}

function costClass(cost?: number) {
  return 'cost-' + (cost && cost >= 1 && cost <= 7 ? cost : 0)
}

export function PopCharacter({
  unit,
  details,
  roster,
  children,
}: {
  unit: CompUnit
  details: CompDetails | null
  roster: CompUnit[]
  children: ReactNode
}) {
  const triggerRef = useRef<HTMLSpanElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null)
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cancelHide = () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current)
    hideTimerRef.current = null
  }
  const scheduleHide = () => {
    cancelHide()
    hideTimerRef.current = setTimeout(() => setOpen(false), 260)
  }

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null)
      return
    }
    const place = () => {
      const trigger = triggerRef.current
      const popup = popupRef.current
      if (!trigger || !popup) return
      const anchor = trigger.getBoundingClientRect()
      const size = popup.getBoundingClientRect()
      const margin = 10
      const gap = 10
      let left = anchor.right + gap
      if (left + size.width > window.innerWidth - margin) left = anchor.left - size.width - gap
      left = Math.max(margin, Math.min(left, window.innerWidth - size.width - margin))
      let top = anchor.top + anchor.height / 2 - size.height / 2
      top = Math.max(margin, Math.min(top, window.innerHeight - size.height - margin))
      setPosition({ left, top })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, unit.apiName, details])

  useLayoutEffect(() => () => cancelHide(), [])

  const stats = unitStats(details, unit.apiName)
  const tiers = stats?.tiers ?? []
  const isCarry = getMainItemHolders(details, roster).has(unit.apiName)
  const builds = getUnitItemBuilds(details, unit.apiName)
  const recommendedItems = getDisplayedItems(details, unit.apiName, 'all', 'normal').items.slice(0, 5)
  const emblemItems = getDisplayedItems(details, unit.apiName, 'all', 'emblem').items.slice(0, 3)
  const artifactItems = getDisplayedItems(details, unit.apiName, 'all', 'artifact').items.slice(0, 3)
  const best = [...builds].map(build => ({ ...build, items: build.items.filter(item => itemCategory(item) === 'normal') }))
    .filter(build => build.items.length).sort((a, b) => (a.avg ?? 99) - (b.avg ?? 99) || b.itemPick - a.itemPick)[0]
  const traits = unit.traitItems?.length
    ? unit.traitItems.map(trait => trait.name)
    : (unit.traits ?? []).map(readableTrait)
  const description = cleanDescription(unit.abilityDescription ?? unit.description)
  const abilityName = unit.abilityName?.trim()

  return (
    <>
      <span
        ref={triggerRef}
        className="pop-character-trigger"
        onPointerEnter={event => {
          if (event.pointerType !== 'touch') {
            cancelHide()
            setOpen(true)
          }
        }}
        onPointerLeave={scheduleHide}
        onFocus={() => setOpen(true)}
        onBlur={scheduleHide}
        tabIndex={0}
        aria-label={'Détails de ' + unit.name}
      >
        {children}
      </span>
      {open && typeof document !== 'undefined' && createPortal(
        <div
          ref={popupRef}
          className={'pop-character ' + costClass(unit.cost)}
          style={{ left: position?.left ?? 0, top: position?.top ?? 0, opacity: position ? 1 : 0 }}
          role="tooltip"
          onPointerEnter={cancelHide}
          onPointerLeave={scheduleHide}
        >
          <header className="pop-character-header">
            <div className="pop-character-portrait">
              <span>{unit.name.slice(0, 1)}</span>
              {unit.image && <img src={unit.image} alt={unit.name} />}
            </div>
            <div className="pop-character-heading">
              <strong>{unit.name}</strong>
              <span className="pop-character-cost">{costLabel(unit.cost)}{isCarry ? ' · Porteur principal' : ''}</span>
              {traits.length > 0 && (
                <div className="pop-character-traits">
                  {traits.slice(0, 5).map((trait, index) => <span key={trait + index}>{trait}</span>)}
                </div>
              )}
            </div>
          </header>

          <section className="pop-character-stats">
            <div><span>AVG PLACE</span><strong>{formatNumber(stats?.avg)}</strong></div>
            <div><span>PICK RATE</span><strong>{percentage(stats?.pcnt)}</strong></div>
            <div><span>PARTIES</span><strong>{Number(stats?.count ?? 0).toLocaleString('fr-FR') || '—'}</strong></div>
          </section>

          {tiers.length > 0 && (
            <section className="pop-character-stars">
              <span className="pop-character-section-title">Répartition par étoiles</span>
              <div>
                {tiers.slice(0, 3).map(tier => (
                  <span key={tier.tier}>
                    <b>{tier.tier}★</b>
                    <strong>{percentage(tier.pcnt)}</strong>
                  </span>
                ))}
              </div>
            </section>
          )}

          {recommendedItems.length > 0 && (
            <section className="pop-character-build">
              <div className="pop-character-section-title"><span>Objets recommandés</span></div>
              <div className="pop-character-items">
                {recommendedItems.map(item => (
                  <span className="pop-character-item is-icon-only" key={item.apiName} title={item.name}>
                    {item.image && <img src={item.image} alt="" />}
                  </span>
                ))}
              </div>
            </section>
          )}

          {emblemItems.length > 0 && (
            <section className="pop-character-build">
              <div className="pop-character-section-title"><span>Emblèmes</span></div>
              <div className="pop-character-items">
                {emblemItems.map(item => (
                  <span className="pop-character-item is-icon-only" key={item.apiName} title={item.name}>
                    {item.image && <img src={item.image} alt="" />}
                  </span>
                ))}
              </div>
            </section>
          )}

          {best && (
            <section className="pop-character-build">
              <div className="pop-character-section-title">
                <span>Meilleur placement</span>
                {best.avg != null && <small>AVG {best.avg.toFixed(2)}</small>}
              </div>
              <div className="pop-character-items">
                {best.items.slice(0, 3).map(item => (
                  <span className="pop-character-item" key={item.apiName} title={item.name}>
                    {item.image && <img src={item.image} alt="" />}
                    <small>{item.name}</small>
                  </span>
                ))}
              </div>
            </section>
          )}

          {artifactItems.length > 0 && (
            <section className="pop-character-build">
              <div className="pop-character-section-title"><span>Artéfacts</span></div>
              <div className="pop-character-items">
                {artifactItems.map(item => (
                  <span className="pop-character-item is-icon-only" key={item.apiName} title={item.name}>
                    {item.image && <img src={item.image} alt="" />}
                  </span>
                ))}
              </div>
            </section>
          )}

          {abilityName && description && (
            <section className="pop-character-ability">
              <div className="pop-character-section-title">{abilityName}</div>
              <p>{description}</p>
            </section>
          )}
          {!details && <div className="pop-character-loading">Statistiques et objets chargés avec la composition…</div>}
        </div>,
        document.body,
      )}
    </>
  )
}
