const json = async (url) => {
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error('HTTP ' + response.status + ' ' + url)
  return response.json()
}
const text = async (url) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error('HTTP ' + response.status + ' ' + url)
  return response.text()
}
const summarize = (value, depth = 0, path = '') => {
  if (depth > 4 || value == null) return []
  if (Array.isArray(value)) {
    const first = value[0]
    return [
      { path, kind: 'array', length: value.length, firstKeys: first && typeof first === 'object' ? Object.keys(first) : undefined, firstSample: typeof first === 'string' ? first : undefined },
      ...(first && typeof first === 'object' ? summarize(first, depth + 1, path + '[0]') : []),
    ]
  }
  if (typeof value !== 'object') return []
  const rows = []
  for (const [key, child] of Object.entries(value)) {
    const childPath = path ? path + '.' + key : key
    if (/board|early|level|unit|item|augment|position|trait|portal|counter|match|stage|carousel|stat|build|round/i.test(key)) {
      if (Array.isArray(child)) rows.push({ path: childPath, kind: 'array', length: child.length, firstKeys: child[0] && typeof child[0] === 'object' ? Object.keys(child[0]) : undefined, firstSample: typeof child[0] === 'string' ? child[0] : undefined })
      else if (child && typeof child === 'object') rows.push({ path: childPath, kind: 'object', keys: Object.keys(child).slice(0, 40) })
      else rows.push({ path: childPath, kind: typeof child, value: child })
    }
    if (child && typeof child === 'object' && !Array.isArray(child)) rows.push(...summarize(child, depth + 1, childPath))
  }
  return rows
}

const pages = ['comps', 'units', 'items', 'augments', 'explorer', 'early-game']
const htmlRows = []
const scriptUrls = new Set()
for (const page of pages) {
  try {
    const html = await text('https://www.metatft.com/' + page)
    const scripts = [...html.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map(match => new URL(match[1], 'https://www.metatft.com').href)
    for (const url of scripts) scriptUrls.add(url)
    htmlRows.push({ page, title: html.match(/<title[^>]*>(.*?)<\/title>/i)?.[1], scripts, htmlLength: html.length })
  } catch (error) { htmlRows.push({ page, error: String(error) }) }
}
console.log('META_HTML', JSON.stringify(htmlRows))
const discovered = new Set()
const contexts = []
for (const url of [...scriptUrls]) {
  try {
    const js = await text(url)
    for (const match of js.matchAll(/api-hc\.metatft\.com|api\.metatft\.com|comps-api|metatft\.com\/api/gi)) {
      const start = Math.max(0, match.index - 100)
      const end = Math.min(js.length, match.index + 180)
      const ctx = js.slice(start, end)
      contexts.push({ url, context: ctx })
    }
    const strings = [...js.matchAll(/["']([^"']{3,180})["']/g)].map(match => match[1])
    for (const value of strings) {
      if (/\/(tft-|comps|explorer|units|items|augments|early|match|stats|traits|data|api)[a-z0-9_/?=&.-]*/i.test(value) && /(comp|unit|item|augment|early|level|board|match|stat|trait)/i.test(value)) discovered.add(value)
    }
  } catch (error) { contexts.push({ url, error: String(error) }) }
}
console.log('META_ENDPOINT_CONTEXTS', JSON.stringify(contexts.slice(0, 100)))
console.log('META_ENDPOINT_STRINGS', JSON.stringify([...discovered].slice(0, 300)))

const base = 'https://api-hc.metatft.com/tft-comps-api'
let meta, stats, details
try {
  meta = await json(base + '/comps_data?queue=1100')
  const rows = meta?.results?.data?.cluster_details ?? {}
  const first = Object.keys(rows)[0]
  const clusterId = String(meta?.results?.data?.cluster_id ?? '')
  const compId = first
  details = await json(base + '/comp_details?comp=' + encodeURIComponent(compId) + '&cluster_id=' + encodeURIComponent(clusterId))
  stats = await json(base + '/comps_stats?queue=1100&patch=current&days=3&rank=PLATINUM%2CEMERALD%2CDIAMOND%2CMASTER%2CGRANDMASTER%2CCHALLENGER&permit_filter_adjustment=true')
  console.log('META_COMPS_DATA', JSON.stringify({tft_set:meta.tft_set,patch:meta.patch,cluster_id:clusterId,clusterCount:Object.keys(rows).length,firstCluster:{id:first,fields:Object.keys(rows[first]??{}),sample:rows[first]},firstGames:meta?.results?.games?.[first],gamesKeys:Object.keys(meta?.results?.games?.[first]?.[0]??{})}))
  console.log('META_COMP_DETAILS_KEYS', JSON.stringify({keys:Object.keys(details?.results??{}),summary:summarize(details?.results??{}).slice(0,200),sample:details?.results}))
  console.log('META_COMPS_STATS', JSON.stringify({length:stats?.results?.length,first:stats?.results?.[0]}))
} catch (error) { console.log('META_API_ERROR', String(error)) }

for (const endpoint of [...discovered].filter(v => /^\/|^https?:/i.test(v)).slice(0, 60)) {
  try {
    const url = /^https?:/i.test(endpoint) ? endpoint : 'https://api-hc.metatft.com' + endpoint
    const response = await fetch(url)
    console.log('META_ENDPOINT_TEST', JSON.stringify({endpoint,status:response.status,contentType:response.headers.get('content-type'),sample:(await response.text()).slice(0,250)}))
  } catch (error) { console.log('META_ENDPOINT_TEST_ERROR', JSON.stringify({endpoint,error:String(error)})) }
}
