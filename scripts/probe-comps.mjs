const API = 'https://api-hc.metatft.com/tft-comps-api'

async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json, text/plain, */*' } })
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`)
  return response.json()
}

const meta = await getJson(`${API}/comps_data?queue=1100`)
const data = meta?.results?.data
const clusters = data?.cluster_details ?? {}
const games = meta?.results?.games ?? {}
const clusterId = String(data?.cluster_id ?? meta?.cluster_id ?? '')
console.log('META', JSON.stringify({ patch: meta?.patch, set: meta?.tft_set, clusterId, clusterCount: Object.keys(clusters).length }))

const ranks = [
  ['mTFT actuel', 'GOLD,PLATINUM,EMERALD'],
  ['MetaTFT public présumé (Platine+)', 'PLATINUM,EMERALD,DIAMOND,MASTER,GRANDMASTER,CHALLENGER'],
]

for (const [label, rank] of ranks) {
  const params = new URLSearchParams({
    queue: '1100',
    patch: 'current',
    days: '3',
    rank,
    permit_filter_adjustment: 'true',
  })
  const stats = await getJson(`${API}/comps_stats?${params}`)
  const placement = new Map((stats?.results ?? []).map(row => [
    String(row.cluster),
    Array.isArray(row.places) ? row.places.map(value => Number(value) || 0) : [],
  ]))
  const rows = Object.entries(clusters).flatMap(([id, cluster]) => {
    const game = Array.isArray(games[id]) ? games[id][0] : undefined
    const places = placement.get(id) ?? []
    const count = places.reduce((sum, value) => sum + value, 0) || Number(game?.count) || 0
    const avg = count
      ? places.length && places.reduce((sum, value) => sum + value, 0)
        ? places.reduce((sum, value, index) => sum + value * (index + 1), 0) / places.reduce((sum, value) => sum + value, 0)
        : Number(game?.avg)
      : NaN
    if (!count || !Number.isFinite(avg)) return []
    return [{
      id,
      name: String(cluster?.name_string ?? '').trim() || String(cluster?.units_string ?? ''),
      units: String(cluster?.units_string ?? '').split(',').filter(Boolean),
      avgPlacement: avg,
      games: count,
      top4: places.length ? places.slice(0, 4).reduce((sum, value) => sum + value, 0) / count : null,
      top1: places.length ? places[0] / count : null,
      pickRate: 0,
    }]
  }).sort((a, b) => a.avgPlacement - b.avgPlacement || b.games - a.games)
  const totalGames = rows.reduce((sum, row) => sum + row.games, 0)
  for (const row of rows) row.pickRate = totalGames ? row.games / totalGames : 0
  console.log('RANK', label, JSON.stringify({
    filter: rank,
    resultRows: stats?.results?.length ?? 0,
    first: rows[0] ?? null,
    top10: rows.slice(0, 10),
  }))
}
