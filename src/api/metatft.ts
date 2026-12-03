export type Champion = { apiName: string; name: string; cost?: number; image?: string; traits: string[] }
export type CompUnit = Champion & { items: string[] }
export type Comp = { id: string; name: string; units: CompUnit[]; traits: string[]; avgPlacement: number; topFour: number; winRate: number; games: number; pickRate: number }

const API = 'https://api-hc.metatft.com/tft-comps-api'
const CDRAGON = 'https://raw.communitydragon.org/latest/cdragon/tft/en_us.json'
const headers = { Accept: 'application/json, text/plain, */*' }

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers })
  if (!response.ok) throw new Error(`Erreur ${response.status} sur ${new URL(url).hostname}`)
  return response.json() as Promise<T>
}
function iconUrl(path?: string): string | undefined {
  if (!path) return undefined
  if (/^https?:\/\//i.test(path)) return path
  return `https://raw.communitydragon.org/latest/game/${path.replace(/^\/+/, '').toLowerCase().replaceAll(' ', '%20')}`
}
function splitCsv(value: unknown): string[] {
  return typeof value === 'string' ? value.split(',').map(v => v.trim()).filter(Boolean) : []
}
function number(value: unknown, fallback = 0): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

export async function fetchCurrentComps(): Promise<{ comps: Comp[]; patch: string; setName: string }> {
  const statsUrl = `${API}/comps_stats?queue=1100&patch=current&days=3&rank=CHALLENGER,DIAMOND,EMERALD,GRANDMASTER,MASTER,PLATINUM&permit_filter_adjustment=true`
  const [stats, clusterPayload, gameData] = await Promise.all([
    getJson<any>(statsUrl),
    getJson<any>(`${API}/latest_cluster_info`),
    getJson<any>(CDRAGON),
  ])

  const info = clusterPayload?.cluster_info
  const rows = info?.cluster_details?.clusters
  if (!Array.isArray(rows) || !Array.isArray(stats?.results)) {
    throw new Error('La structure des données MetaTFT a changé.')
  }

  const clusterMap = new Map<string, any>(rows.map((row: any) => [String(row.Cluster), row]))
  const setNumber = String(info?.tft_set ?? '19').replace(/\D/g, '') || '19'
  const setData = gameData?.sets?.[setNumber]
  const champions: any[] = Array.isArray(setData?.champions) ? setData.champions : []
  const championMap = new Map<string, Champion>()
  for (const champion of champions) {
    if (!champion?.apiName) continue
    championMap.set(String(champion.apiName), {
      apiName: String(champion.apiName),
      name: String(champion.name ?? champion.apiName),
      cost: number(champion.cost, undefined as any),
      image: iconUrl(champion.squareIcon ?? champion.icon),
      traits: Array.isArray(champion.traits) ? champion.traits.map(String) : [],
    })
  }

  const raw = stats.results.flatMap((row: any) => {
    const id = String(row.cluster ?? '')
    const cluster = clusterMap.get(id)
    if (!cluster) return []
    const places = Array.isArray(row.places) ? row.places.slice(0, 8).map((v: unknown) => number(v)) : []
    const games = places.reduce((sum: number, value: number) => sum + value, 0)
    if (!games) return []
    const units = splitCsv(cluster.units_string).map(apiName => {
      const champion = championMap.get(apiName)
      return { ...(champion ?? { apiName, name: apiName, traits: [] }), items: [] }
    })
    if (!units.length) return []
    const average = places.reduce((sum: number, count: number, index: number) => sum + count * (index + 1), 0) / games
    const topFour = places.slice(0, 4).reduce((sum: number, count: number) => sum + count, 0) / games
    const winRate = (places[0] ?? 0) / games
    const traits = [...new Set(units.flatMap(unit => unit.traits))]
    return [{
      id,
      name: String(cluster.name_string || units.slice(0, 3).map(unit => unit.name).join(' · ')),
      units,
      traits,
      avgPlacement: average,
      topFour,
      winRate,
      games,
      pickRate: 0,
    }]
  })

  const totalGames = raw.reduce((sum: number, comp: Comp) => sum + comp.games, 0)
  const comps = raw.map((comp: Comp) => ({ ...comp, pickRate: totalGames ? comp.games / totalGames : 0 }))
    .sort((a: Comp, b: Comp) => a.avgPlacement - b.avgPlacement)

  return { comps, patch: String(stats?.patch ?? '19.1'), setName: String(setData?.name ?? `Set ${setNumber}`) }
}
