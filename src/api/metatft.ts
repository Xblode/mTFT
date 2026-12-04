export type Champion = { apiName: string; name: string; cost?: number; image?: string; traits: string[]; traitItems?: Trait[]; description?: string; abilityName?: string; abilityDescription?: string; abilityImage?: string; baseStats?: { health?: number; attackDamage?: number; armor?: number; magicResist?: number; attackSpeed?: number; range?: number; mana?: number } }
export type Trait = { apiName: string; name: string; image?: string }
export type Item = { apiName: string; name: string; image?: string; description?: string }
export type CompUnit = Champion
export type Comp = { id: string; clusterId: string; name: string; units: CompUnit[]; traits: string[]; traitItems: Trait[]; avgPlacement: number; topFour?: number; winRate?: number; games: number; pickRate: number; itemNames: string[] }
export type UnitStat = { unit: string; tiers: { tier: number; avg: number; count: number; pcnt: number }[]; num_items: { num_items: number; avg: number; count: number; pcnt: number }[]; avg: number; count: number; pcnt: number }
export type UnitItemStat = { units: string; avg: number; item_pick: number }
export type ItemBuildStat = { itemNames: string; units: UnitItemStat[] }
export type CompDetails = { unit_stats: UnitStat[]; itemNames: ItemBuildStat[]; first_carousel?: any[]; positioning?: any; [key: string]: any }

const API = 'https://api-hc.metatft.com/tft-comps-api'
const CDRAGON = 'https://raw.communitydragon.org/latest/cdragon/tft/en_us.json'

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: { Accept: 'application/json, text/plain, */*' } })
  if (!response.ok) throw new Error(`Erreur ${response.status} sur ${new URL(url).hostname}`)
  const data = await response.json()
  if (data && typeof data === 'object' && typeof data.error === 'string') throw new Error(data.error)
  return data as T
}
function iconUrl(path?: string): string | undefined {
  if (!path) return undefined
  if (/^https?:\/\//i.test(path)) return path.replace(/\.(tex|dds)(\?.*)?$/i, '.png$2')
  const original = String(path).replace(/^\/+/, '').replaceAll(' ', '%20')
  const isPluginAsset = /^lol-game-data\/assets\//i.test(original)
  const clean = original.replace(/^lol-game-data\/assets\//i, '')
  const base = isPluginAsset
    ? 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/'
    : 'https://raw.communitydragon.org/latest/game/'
  return (base + clean.toLowerCase()).replace(/\.(tex|dds)(\?.*)?$/i, '.png$2')
}
function splitList(value: unknown): string[] {
  return typeof value === 'string' ? value.split(',').map(v => v.trim()).filter(Boolean) : []
}
function asNumber(value: unknown): number | undefined {
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

let itemCatalog: Map<string, Item> = new Map()
let championCatalog: Map<string, Champion> = new Map()
const compDetailsRequests = new Map<string, Promise<CompDetails>>()

export type CatalogSource = 'communitydragon' | 'local'
export type CompFilters = { queue: string; patch: string; days: string; rank: string; permitFilterAdjustment: boolean; catalogue: CatalogSource }

export async function fetchCurrentComps(filters: CompFilters = { queue: '1100', patch: 'current', days: '3', rank: 'PLATINUM,EMERALD,DIAMOND,MASTER,GRANDMASTER,CHALLENGER', permitFilterAdjustment: true, catalogue: 'communitydragon' }): Promise<{ comps: Comp[]; patch: string; setName: string }> {
  // Les données MetaTFT sont prioritaires : CommunityDragon ne doit jamais
  // empêcher l'affichage des compositions.
  const params = new URLSearchParams({
    queue: filters.queue,
    patch: filters.patch,
    days: filters.days,
    rank: filters.rank,
    permit_filter_adjustment: String(filters.permitFilterAdjustment),
  })
  const [meta, stats] = await Promise.all([
    getJson<any>(`${API}/comps_data?queue=${encodeURIComponent(filters.queue)}`),
    getJson<any>(`${API}/comps_stats?${params.toString()}`),
  ])
  let gameData: any = {}
  if (filters.catalogue === 'communitydragon') {
    try {
      gameData = await getJson<any>(CDRAGON)
    } catch (error) {
      console.warn('[mTFT] Catalogue CommunityDragon indisponible :', error)
    }
  }
  let localCatalog: any = {}
  try {
    localCatalog = await getJson<any>('/assets/catalog.json')
  } catch {
    // Le catalogue local est créé par npm run assets:sync.
  }
  if (filters.catalogue === 'local' && !Object.keys(localCatalog?.champions ?? {}).length) {
    throw new Error('Le catalogue local est indisponible. Lance npm run assets:sync pour le générer.')
  }
  const setKey = String(meta?.tft_set ?? meta?.results?.data?.tft_set ?? 'TFTSet19')
  const metaData = meta?.results?.data
  const clusterRows = metaData?.cluster_details
  const games = meta?.results?.games
  const placementRows = new Map<string, number[]>((stats?.results ?? []).map((row: any): [string, number[]] => [String(row.cluster), Array.isArray(row.places) ? row.places.map((v: unknown) => Number(v) || 0) : []]))
  const clusterId = String(metaData?.cluster_id ?? meta?.cluster_id ?? '')
  if (!clusterRows || typeof clusterRows !== 'object' || !games || !clusterId) {
    throw new Error('La structure comps_data de MetaTFT a changé ou est incomplète.')
  }

  // CommunityDragon peut exposer le set sous son mutator ou son numéro.
  // MetaTFT et CommunityDragon ne garantissent pas toujours le même format.
  const setEntries: any[] = Array.isArray(gameData?.setData) ? gameData.setData : []
  const setNumber = setKey.match(/\d+/)?.[0]
  const normalizeSet = (value: unknown) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const setData = setEntries.find((entry: any) =>
    normalizeSet(entry?.mutator) === normalizeSet(setKey) ||
    (setNumber && String(entry?.number ?? '') === setNumber) ||
    (setNumber && normalizeSet(entry?.mutator).endsWith(setNumber))
  )

  // Les identifiants MetaTFT et CommunityDragon ne sont pas toujours strictement identiques.
  // On crée des alias normalisés pour ne pas afficher les IDs bruts dans l'interface.
  const catalogSets = setData ? [setData, ...setEntries.filter((entry: any) => entry !== setData)] : setEntries
  const normalizeGameKey = (value: unknown) => String(value ?? '')
    .toLowerCase()
    .replace(/^da_/, '')
    .replace(/^tftset\d+_?/, '')
    .replace(/^tft\d+_?/, '')
    .replace(/^tft_?/, '')
    .replace(/[^a-z0-9]/g, '')
    .replace(/\d+$/, '')
  const readableId = (value: unknown) => String(value ?? '')
    .replace(/^DA_/i, '')
    .replace(/^TFT(?:Set)?\d*_?/i, '')
    .replace(/\d+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim()

  const championMap = new Map<string, Champion>()
  const addChampion = (key: unknown, value: Champion) => {
    const raw = String(key ?? '')
    if (!raw) return
    championMap.set(raw, value)
    const normalized = normalizeGameKey(raw)
    if (normalized && !championMap.has(normalized)) championMap.set(normalized, value)
  }
  for (const champion of catalogSets.flatMap((entry: any) => entry?.champions ?? [])) {
    if (!champion?.apiName) continue
    const resolved: Champion = {
      apiName: String(champion.apiName),
      name: String(champion.name ?? readableId(champion.apiName)),
      cost: asNumber(champion.cost),
      image: iconUrl(champion.squareIcon ?? champion.icon),
      traits: Array.isArray(champion.traits) ? champion.traits.map((trait: any) => String(trait)) : [],
      description: String(champion.ability?.desc ?? champion.ability?.description ?? champion.role ?? ''),
      abilityName: String(champion.ability?.name ?? ''),
      abilityDescription: String(champion.ability?.desc ?? champion.ability?.description ?? ''),
      abilityImage: iconUrl(champion.ability?.icon),
      baseStats: {
        health: asNumber(champion.stats?.hp ?? champion.stats?.health),
        attackDamage: asNumber(champion.stats?.damage ?? champion.stats?.attackDamage),
        armor: asNumber(champion.stats?.armor),
        magicResist: asNumber(champion.stats?.magicResist ?? champion.stats?.mr),
        attackSpeed: asNumber(champion.stats?.attackSpeed),
        range: asNumber(champion.stats?.range),
        mana: asNumber(champion.mana ?? champion.stats?.mana),
      },
    }
    addChampion(champion.apiName, resolved)
    addChampion(champion.name, resolved)
    if (champion.characterName) addChampion(champion.characterName, resolved)
  }
  for (const [apiName, champ] of Object.entries(localCatalog.champions ?? {}) as [string, any][]) {
    const resolved: Champion = {
      apiName,
      name: String(champ.name ?? readableId(apiName)),
      cost: asNumber(champ.cost),
      image: String(champ.image ?? ''),
      traits: Array.isArray(champ.traits) ? champ.traits.map(String) : [],
    }
    addChampion(apiName, resolved)
    addChampion(champ.name, resolved)
  }
  championCatalog = championMap

  const traitCatalog = new Map<string, Trait>()
  const addTrait = (key: unknown, value: Trait) => {
    const raw = String(key ?? '')
    if (!raw) return
    traitCatalog.set(raw, value)
    const normalized = normalizeGameKey(raw)
    if (normalized && !traitCatalog.has(normalized)) traitCatalog.set(normalized, value)
  }
  for (const trait of catalogSets.flatMap((entry: any) => entry?.traits ?? [])) {
    if (!trait?.apiName) continue
    const resolved: Trait = {
      apiName: String(trait.apiName),
      name: String(trait.name ?? readableId(trait.apiName)),
      image: iconUrl(trait.icon),
    }
    addTrait(trait.apiName, resolved)
    addTrait(trait.name, resolved)
  }
  for (const [apiName, trait] of Object.entries(localCatalog.traits ?? {}) as [string, any][]) {
    const resolved: Trait = {
      apiName,
      name: String(trait.name ?? readableId(apiName)),
      image: String(trait.image ?? ''),
    }
    addTrait(apiName, resolved)
    addTrait(trait.name, resolved)
  }

  for (const champion of new Set(championMap.values())) {
    champion.traitItems = champion.traits
      .map(id => traitCatalog.get(id) ?? traitCatalog.get(normalizeGameKey(id)))
      .filter((trait): trait is Trait => trait !== undefined)
  }

  itemCatalog = new Map<string, Item>()
  const addItem = (key: unknown, value: Item) => {
    const raw = String(key ?? '')
    if (!raw) return
    itemCatalog.set(raw, value)
    const normalized = normalizeGameKey(raw)
    if (normalized && !itemCatalog.has(normalized)) itemCatalog.set(normalized, value)
  }
  for (const item of gameData.items ?? []) {
    if (!item?.apiName) continue
    const resolved: Item = {
      apiName: String(item.apiName),
      name: String(item.name ?? readableId(item.apiName)),
      image: iconUrl(item.icon),
      description: String(item.desc ?? ''),
    }
    addItem(item.apiName, resolved)
    addItem(item.name, resolved)
    if (item.id != null) addItem(item.id, resolved)
  }
  for (const [apiName, item] of Object.entries(localCatalog.items ?? {}) as [string, any][]) {
    const resolved: Item = {
      apiName,
      name: String(item.name ?? readableId(apiName)),
      image: String(item.image ?? ''),
      description: String(item.description ?? ''),
    }
    addItem(apiName, resolved)
    addItem(item.name, resolved)
    if (item.id != null) addItem(item.id, resolved)
  }

  const rows = Object.entries(clusterRows as Record<string, any>).flatMap(([id, cluster]) => {
    const game = Array.isArray(games[id]) ? games[id][0] : undefined
    // MetaTFT returns 8 placement buckets followed by a ninth total-count value.
    // Exclude that summary value from all metrics to avoid double-counting games.
    const places = (placementRows.get(id) ?? []).slice(0, 8)
    const countFromPlacements = places.reduce((sum, value) => sum + value, 0)
    const count = countFromPlacements || asNumber(game?.count) || 0
    const avgFromPlacements = countFromPlacements ? places.reduce((sum, value, index) => sum + value * (index + 1), 0) / countFromPlacements : undefined
    const avgPlacement = avgFromPlacements ?? asNumber(game?.avg)
    if (!count || avgPlacement === undefined) return []
    const units = splitList(cluster?.units_string).map(apiName => {
      const match = championMap.get(apiName) ?? championMap.get(normalizeGameKey(apiName))
      if (match) return { ...match, apiName }
      const readableName = readableId(apiName)
      return { apiName, name: readableName || 'Champion inconnu', traits: [] }
    })
    if (!units.length) return []
    const traitItems = splitList(cluster?.traits_string).map(id =>
      traitCatalog.get(id) ?? traitCatalog.get(normalizeGameKey(id)) ?? { apiName: id, name: readableId(id) || id }
    )
    const rawCompName = String(cluster?.name_string ?? '').trim()
    const compactNameKey = (value: unknown) => String(value ?? '')
      .toLowerCase()
      .replace(/^da_/, '')
      .replace(/^tft(?:set)?\d*_?/, '')
      .replace(/\d+/g, '')
      .replace(/[^a-z]/g, '')
    const championNames = [...new Map([...championMap.values()].map(champion => [champion.apiName, champion])).values()]
      .sort((a, b) => compactNameKey(b.name).length - compactNameKey(a.name).length)
    const traitNames = [...new Map([...traitCatalog.values()].map(trait => [trait.apiName, trait])).values()]
      .sort((a, b) => compactNameKey(b.name).length - compactNameKey(a.name).length)
    const resolveCompNamePart = (token: string) => {
      const key = compactNameKey(token)
      if (!key) return ''
      const exactChampion = championNames.find(champion => compactNameKey(champion.name) === key)
      if (exactChampion) return exactChampion.name
      const exactTrait = traitNames.find(trait => compactNameKey(trait.name) === key)
      if (exactTrait) return exactTrait.name

      for (const champion of championNames) {
        const championKey = compactNameKey(champion.name)
        if (!championKey || !key.startsWith(championKey)) continue
        const remainder = key.slice(championKey.length)
        const trait = traitNames.find(entry => {
          const traitKey = compactNameKey(entry.name)
          return traitKey && remainder.endsWith(traitKey)
        })
        if (trait) return champion.name + ' ' + trait.name
      }
      for (const trait of traitNames) {
        const traitKey = compactNameKey(trait.name)
        if (!traitKey || !key.startsWith(traitKey)) continue
        const remainder = key.slice(traitKey.length)
        const champion = championNames.find(entry => {
          const championKey = compactNameKey(entry.name)
          return championKey && remainder.endsWith(championKey)
        })
        if (champion) return champion.name + ' ' + trait.name
      }

      return token
        .replace(/^DA_/i, '')
        .replace(/^TFT(?:Set)?\d*_?/i, '')
        .replace(/\d+/g, ' ')
        .replace(/[_-]+/g, ' ')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/\s+/g, ' ')
        .trim()
    }
    const compName = rawCompName
      ? [...new Set(rawCompName.split(/[,;|+]/).map((token: string) => resolveCompNamePart(token.trim())).filter(Boolean))].join(' · ')
      : units.slice(0, 3).map(unit => unit.name).join(' · ')
    return [{
      id,
      clusterId,
      name: compName || 'Composition',
      units,
      traits: traitItems.map(trait => trait.name),
      traitItems,
      avgPlacement,
      topFour: countFromPlacements ? places.slice(0, 4).reduce((sum, value) => sum + value, 0) / countFromPlacements : asNumber(game?.top4_rate ?? game?.top_four),
      winRate: countFromPlacements ? places[0] / countFromPlacements : asNumber(game?.win_rate ?? game?.winrate),
      games: count,
      pickRate: 0,
      itemNames: Array.isArray(cluster?.top_itemNames) ? cluster.top_itemNames.map(String) : [],
    } satisfies Comp]
  })
  const totalGames = rows.reduce((sum, comp) => sum + comp.games, 0)
  const comps = rows.map(comp => ({ ...comp, pickRate: totalGames ? comp.games / totalGames : 0 }))
    .sort((a, b) => a.avgPlacement - b.avgPlacement)
  return {
    comps,
    patch: String(meta?.patch ?? '19.1'),
    setName: String(setData?.name ?? (setNumber ? `Set ${setNumber}` : setKey)),
  }
}

export function fetchCompDetails(compId: string, clusterId: string): Promise<CompDetails> {
  const key = clusterId + ':' + compId
  const cached = compDetailsRequests.get(key)
  if (cached) return cached

  const request = getJson<any>(`${API}/comp_details?comp=${encodeURIComponent(compId)}&cluster_id=${encodeURIComponent(clusterId)}`)
    .then(data => {
      if (!data?.results || typeof data.results !== 'object') throw new Error('Détails de composition indisponibles.')
      return {
        ...data.results,
        unit_stats: Array.isArray(data.results.unit_stats) ? data.results.unit_stats.filter((row: any) => row && typeof row === 'object').map((row: any) => ({ ...row, tiers: Array.isArray(row.tiers) ? row.tiers : [] })) : [],
        itemNames: Array.isArray(data.results.itemNames) ? data.results.itemNames.filter((row: any) => row && typeof row === 'object').map((row: any) => ({
          ...row,
          units: Array.isArray(row.units) ? row.units.filter((unit: any) => unit && typeof unit === 'object') : [],
        })) : [],
      } as CompDetails
    })
  compDetailsRequests.set(key, request)
  request.catch(() => {
    if (compDetailsRequests.get(key) === request) compDetailsRequests.delete(key)
  })
  return request
}


export function getChampion(apiName: string): Champion | undefined {
  const normalized = apiName.toLowerCase()
    .replace(/^da_/, '')
    .replace(/^tft(?:set)?\d*_?/, '')
    .replace(/[^a-z0-9]/g, '')
    .replace(/\d+$/, '')
  return championCatalog.get(apiName) ?? championCatalog.get(normalized)
}

export function getItem(apiName: string): Item {
  const normalized = apiName.toLowerCase()
    .replace(/^da_/, '')
    .replace(/^tft(?:set)?\d*_?/, '')
    .replace(/[^a-z0-9]/g, '')
    .replace(/\d+$/, '')
  return itemCatalog.get(apiName) ?? itemCatalog.get(normalized) ?? {
    apiName,
    name: apiName.replace(/^DA_/, '').replace(/^TFT(?:Set)?\d*_?/i, '').replace(/\d+$/, '').replace(/[_-]+/g, ' ') || 'Objet inconnu',
  }
}
