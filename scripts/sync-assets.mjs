import { mkdir, readFile, writeFile, access } from 'node:fs/promises'
import path from 'node:path'

const ROOT = process.cwd()
const OUT = path.join(ROOT, 'public', 'assets')
const SOURCE = 'https://raw.communitydragon.org/latest/cdragon/tft/en_us.json'

const data = await fetch(SOURCE).then(response => {
  if (!response.ok) throw new Error(`CommunityDragon: HTTP ${response.status}`)
  return response.json()
})
await mkdir(path.join(OUT, 'champions'), { recursive: true })
await mkdir(path.join(OUT, 'items'), { recursive: true })

const safe = value => String(value).replace(/[^a-zA-Z0-9_-]/g, '_')
const downloadOnce = async (remote, target) => {
  try { await access(target); return true } catch {}
  if (!remote) return false
  const response = await fetch(remote)
  if (!response.ok) return false
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (!bytes.length) return false
  await writeFile(target, bytes)
  return true
}
const gameUrl = value => {
  if (!value) return null
  if (/^https?:\/\//i.test(value)) return value
  return 'https://raw.communitydragon.org/latest/game/' + String(value).replace(/^\/+/, '').toLowerCase().replaceAll(' ', '%20')
}

const champions = {}
for (const set of data.setData ?? []) {
  for (const champ of set.champions ?? []) {
    if (!champ.apiName) continue
    const filename = safe(champ.apiName) + '.png'
    const local = '/assets/champions/' + filename
    const ok = await downloadOnce(gameUrl(champ.squareIcon ?? champ.icon), path.join(OUT, 'champions', filename))
    if (ok) champions[champ.apiName] = { name: champ.name ?? champ.apiName, image: local, cost: champ.cost, traits: champ.traits ?? [] }
  }
}
const items = {}
for (const item of data.items ?? []) {
  if (!item.apiName) continue
  const filename = safe(item.apiName) + '.png'
  const local = '/assets/items/' + filename
  const ok = await downloadOnce(gameUrl(item.icon), path.join(OUT, 'items', filename))
  if (ok) items[item.apiName] = { name: item.name ?? item.apiName, image: local, description: item.desc ?? '' }
}
await writeFile(path.join(OUT, 'catalog.json'), JSON.stringify({ champions, items }, null, 2))
console.log(`Catalogue local prêt : ${Object.keys(champions).length} champions, ${Object.keys(items).length} objets.`)
console.log('Les fichiers déjà présents ont été conservés : seuls les nouveaux assets sont téléchargés.')
