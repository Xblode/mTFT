import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const ROOT = process.cwd()
const OUT = path.join(ROOT, 'public', 'assets')
const CDRAGON = 'https://raw.communitydragon.org/latest/cdragon/tft/en_us.json'
const METATFT = 'https://api-hc.metatft.com/tft-comps-api/comps_data?queue=1100'

async function getJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`)
  return response.json()
}

const safe = value => String(value ?? 'asset').normalize('NFKD').replace(/[^a-zA-Z0-9_-]/g, '_')
const slug = value => String(value ?? '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '')
const normaliseImageUrl = value => {
  if (!value) return null
  if (/^https?:\/\//i.test(value)) return value.replace(/\.(tex|dds)(\?.*)?$/i, '.png$2')
  const original = String(value).replace(/^\/+/, '').replaceAll(' ', '%20')
  const pluginAsset = /^lol-game-data\/assets\//i.test(original)
  const clean = original.replace(/^lol-game-data\/assets\//i, '')
  const base = pluginAsset
    ? 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/'
    : 'https://raw.communitydragon.org/latest/game/'
  return (base + clean.toLowerCase()).replace(/\.(tex|dds)(\?.*)?$/i, '.png$2')
}
const extensionFor = type => type?.includes('webp') ? 'webp' : type?.includes('jpeg') ? 'jpg' : 'png'

async function downloadImage(candidates, targetBase) {
  for (const url of [...new Set(candidates.filter(Boolean))]) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': 'mTFT-asset-sync/1.0' } })
      if (!response.ok) continue
      const type = response.headers.get('content-type') ?? ''
      if (!type.startsWith('image/')) continue
      const bytes = new Uint8Array(await response.arrayBuffer())
      if (bytes.length < 100) continue

      // Keep native images when WebP does not make them smaller. This avoids
      // inflating tiny trait icons and preserves transparency in both formats.
      const webp = await sharp(bytes)
        .rotate()
        .resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82, effort: 5 })
        .toBuffer()
      const useWebp = webp.length < bytes.length
      const extension = useWebp ? 'webp' : extensionFor(type)
      const target = targetBase + '.' + extension
      await writeFile(target, useWebp ? webp : bytes)
      return '/' + path.relative(ROOT, target).replaceAll(path.sep, '/').replace(/^public\//, '')
    } catch (error) {
      // Continue with the next URL; a missing mirror or unsupported image should not block fallback.
    }
  }
  return undefined
}

async function mapLimit(values, limit, mapper) {
  const results = new Array(values.length)
  let cursor = 0
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, async () => {
    while (cursor < values.length) {
      const index = cursor++
      results[index] = await mapper(values[index], index)
    }
  }))
  return results
}

const [gameData, meta] = await Promise.all([
  getJson(CDRAGON),
  getJson(METATFT).catch(() => ({})),
])
const setKey = String(meta?.tft_set ?? meta?.results?.data?.tft_set ?? '')
const setNumber = setKey.match(/\d+/)?.[0]
const sets = Array.isArray(gameData.setData) ? gameData.setData : []
const setData = sets.find(set =>
  (setNumber && String(set.number ?? '') === setNumber) ||
  String(set.mutator ?? '').toLowerCase().replace(/[^a-z0-9]/g, '') === setKey.toLowerCase().replace(/[^a-z0-9]/g, '')
) ?? sets.at(-1)

if (!setData) throw new Error('Impossible de trouver le set actif dans CommunityDragon.')

const directories = ['champions', 'traits', 'items']
for (const directory of directories) await mkdir(path.join(OUT, directory), { recursive: true })

const champions = {}
const referencedIds = [...new Set(Object.values(meta?.results?.data?.cluster_details ?? {})
  .flatMap(cluster => String(cluster?.units_string ?? '').split(',').map(value => value.trim()).filter(Boolean)))]
const normalizeUnitKey = value => String(value ?? '')
  .toLowerCase()
  .replace(/^da_/, '')
  .replace(/^tft(?:set)?\d*_?/, '')
  .replace(/\d+/g, '')
  .replace(/[^a-z]/g, '')
const allChampionRows = sets.flatMap(set => (set.champions ?? [])
  .filter(champ => champ?.apiName && champ?.name)
  .map(champ => ({
    champ,
    setNumber: String(set.number ?? String(set.mutator ?? '').match(/\d+/)?.[0] ?? setNumber ?? ''),
  })))
const currentRows = (setData.champions ?? [])
  .filter(champ => champ?.apiName && champ?.name)
  .map(champ => ({ champ, setNumber: String(setData.number ?? setNumber ?? '') }))
const referencedRows = referencedIds.map(id => {
  const candidates = [
    ...currentRows,
    ...allChampionRows.filter(row => row.setNumber !== String(setData.number ?? setNumber ?? '')),
  ]
  return candidates.find(row => row.champ.apiName === id) ??
    candidates.find(row => normalizeUnitKey(row.champ.apiName) === normalizeUnitKey(id)) ??
    candidates.find(row => normalizeUnitKey(row.champ.name) === normalizeUnitKey(id))
}).filter(Boolean)
const championRows = [...new Map([...currentRows, ...referencedRows].map(row => [row.champ.apiName, row])).values()]
let missingChampions = 0
const missingChampionNames = []
const otherSetIcons = new Map()
for (const set of sets) {
  for (const champ of set.champions ?? []) {
    const key = slug(champ.name)
    if (key && !otherSetIcons.has(key)) otherSetIcons.set(key, [normaliseImageUrl(champ.squareIcon), normaliseImageUrl(champ.icon)])
  }
}
await mapLimit(championRows, 10, async row => {
  const champ = row.champ
  const key = safe(champ.apiName)
  const target = path.join(OUT, 'champions', key)
  const metaTftImage = 'https://cdn.metatft.com/file/metatft/championsplashes/tft' + (row.setNumber || setNumber || '') + '_' + slug(champ.name) + '.png'
  const image = await downloadImage([
    metaTftImage,
    normaliseImageUrl(champ.squareIcon),
    normaliseImageUrl(champ.icon),
    ...(otherSetIcons.get(slug(champ.name)) ?? []),
  ], target)
  if (!image) { missingChampions++; missingChampionNames.push(champ.apiName); return }
  champions[champ.apiName] = {
    name: champ.name,
    image,
    cost: champ.cost,
    traits: Array.isArray(champ.traits) ? champ.traits : [],
  }
})

const traits = {}
const traitRows = (setData.traits ?? []).filter(trait => trait?.apiName && trait?.name)
let missingTraits = 0
await mapLimit(traitRows, 10, async trait => {
  const key = safe(trait.apiName)
  const image = await downloadImage([normaliseImageUrl(trait.icon)], path.join(OUT, 'traits', key))
  if (!image) { missingTraits++; return }
  traits[trait.apiName] = { name: trait.name, image }
})

const itemRows = (gameData.items ?? []).filter(item =>
  item?.apiName && item?.name && item?.icon &&
  /item/i.test(String(item.apiName)) &&
  !/augment|consumable|emote/i.test(String(item.apiName))
)
const items = {}
let missingItems = 0
await mapLimit(itemRows, 12, async item => {
  const key = safe(item.apiName)
  const image = await downloadImage([normaliseImageUrl(item.icon)], path.join(OUT, 'items', key))
  if (!image) { missingItems++; return }
  items[item.apiName] = {
    name: item.name,
    image,
    description: item.desc ?? '',
    id: item.id ?? null,
  }
})

await writeFile(path.join(OUT, 'catalog.json'), JSON.stringify({
  set: setKey || setData.mutator || setData.number,
  champions,
  traits,
  items,
}, null, 2))

const referencedAssets = new Set([
  ...Object.values(champions).map(entry => entry.image),
  ...Object.values(traits).map(entry => entry.image),
  ...Object.values(items).map(entry => entry.image),
].filter(Boolean))

let removedAssets = 0
for (const directory of directories) {
  const directoryPath = path.join(OUT, directory)
  for (const filename of await readdir(directoryPath)) {
    const publicPath = `/assets/${directory}/${filename}`
    if (referencedAssets.has(publicPath)) continue
    await rm(path.join(directoryPath, filename), { force: true })
    removedAssets++
  }
}

console.log(`Set: ${setKey || setData.mutator || setData.number}`)
console.log(`Champions: ${Object.keys(champions).length}/${championRows.length} · traits: ${Object.keys(traits).length}/${traitRows.length} · items: ${Object.keys(items).length}/${itemRows.length}`)
console.log(`Éléments sans image : champions ${missingChampions} (${missingChampionNames.join(', ')}), traits ${missingTraits}, objets ${missingItems}`)
console.log(`Assets obsolètes supprimés : ${removedAssets}`)
