const get = async (label, url) => {
  try {
    const response = await fetch(url)
    const type = response.headers.get('content-type')
    const body = await response.text()
    let data
    try { data = JSON.parse(body) } catch { data = undefined }
    const root = data?.results ?? data?.data ?? data
    const sample = Array.isArray(root) ? root.slice(0, 2) : root && typeof root === 'object' ? Object.fromEntries(Object.entries(root).slice(0, 4)) : root
    console.log('PROBE', JSON.stringify({label,status:response.status,type,keys:root && typeof root === 'object' && !Array.isArray(root) ? Object.keys(root).slice(0, 60) : undefined,length:Array.isArray(root)?root.length:undefined,sample}))
  } catch (error) { console.log('PROBE_ERROR',JSON.stringify({label,error:String(error)})) }
}
const stat='https://api-hc.metatft.com/tft-stat-api'
const comps='https://api-hc.metatft.com/tft-comps-api'
const currentRank='PLATINUM,EMERALD,DIAMOND,MASTER,GRANDMASTER,CHALLENGER'
const tests=[
 ['units_distribution',stat+'/units_distribution?queue=1100&patch=current&rank='+encodeURIComponent(currentRank)],
 ['items',stat+'/items?queue=1100&patch=current&days=3&rank='+encodeURIComponent(currentRank)],
 ['augments_tiers',stat+'/augments_tiers'],
 ['unit_items_processed',comps+'/unit_items_processed'],
 ['comp_options',comps+'/comp_options?cluster_id=430'],
 ['comp_options_by_comp',comps+'/comp_options?cluster_id=430&comp=430000'],
 ['comp_builds',comps+'/comp_builds?cluster_id=430'],
 ['comp_builds_by_comp',comps+'/comp_builds?cluster_id=430&comp=430000'],
 ['comp_augment_tiers',comps+'/comp_augment_tiers?cluster_id=430'],
 ['unit_detail2','https://api.metatft.com/unit_detail2?unit=DA_Ahri19&current=true'],
 ['items_detail','https://api.metatft.com/items_detail?item=DA_InfinityEdge&current=true'],
 ['profile','https://api.metatft.com/public/profile/lookup_by_riotid/euw1/Sologesang/EUW?source=full_profile&tft_set=TFTSet19']
]
for (const [label,url] of tests) await get(label,url)
const html=await (await fetch('https://www.metatft.com/comps')).text()
const scriptMatch=html.match(/<script[^>]+src=["']([^"']+\.js)["']/i)
const bundleUrl=new URL(scriptMatch ? scriptMatch[1] : '/assets/main-DNySpXXg.js','https://www.metatft.com').href
const js=await (await fetch(bundleUrl)).text()
for(const term of ['comp_options','units_distribution','unit_items_processed','augments_tiers','comp_augment_tiers','tft-explorer-api','/match-history?player=','lookup_by_riotid','early_options']){
 const indexes=[...js.matchAll(new RegExp(term.replace(/[.*+?^$|[\]\\]/g,'\\$&'),'g'))].slice(0,8).map(m=>m.index)
 console.log('CONTEXT',JSON.stringify({term,contexts:indexes.map(index=>js.slice(Math.max(0,index-500),Math.min(js.length,index+1000)))}))
}


const inspect = (label, data) => {
  const shape = value => {
    if (Array.isArray(value)) return {kind:'array',length:value.length,first:value[0],second:value[1]}
    if (value && typeof value === 'object') return {kind:'object',keys:Object.keys(value).slice(0,40),sample:Object.fromEntries(Object.entries(value).slice(0,8))}
    return value
  }
  console.log('DEEP',JSON.stringify({label,shape:shape(data)}))
}
const processed=await (await fetch(comps+'/unit_items_processed')).json()
inspect('unit_items_processed.units.DA_19_Ahri',processed?.units?.DA_19_Ahri)
inspect('unit_items_processed.units.DA_Gnar19',processed?.units?.DA_Gnar19)
inspect('unit_items_processed.itemNames.DA_InfinityEdge',processed?.itemNames?.DA_InfinityEdge)
const augment=await (await fetch(stat+'/augments_tiers')).json()
inspect('augments_tiers.content.content.tierList',augment?.content?.content?.tierList)
const profile=await (await fetch('https://api.metatft.com/public/profile/lookup_by_riotid/euw1/Sologesang/EUW?source=full_profile&tft_set=TFTSet19')).json()
inspect('profile.matches',profile?.matches)
inspect('profile.summoner',profile?.summoner)
inspect('profile.ranked',profile?.ranked)
const versions=await (await fetch('https://ddragon.leagueoflegends.com/api/versions.json')).json()
console.log('DDRAGON_VERSION',JSON.stringify(versions.slice(0,4)))
const ddragonVersion=versions[0]
for(const file of ['tft-champion.json','tft-item.json','tft-trait.json','tft-augments.json','tft-augment.json']) {
 const url='https://ddragon.leagueoflegends.com/cdn/'+ddragonVersion+'/data/en_US/'+file
 try{
  const res=await fetch(url)
  const data=await res.json().catch(()=>({}))
  const values=data?.data
  const first=values&&typeof values==='object'?Object.entries(values)[0]:undefined
  console.log('DDRAGON',JSON.stringify({file,status:res.status,version:ddragonVersion,keys:Object.keys(data??{}),dataCount:values?Object.keys(values).length:0,first:first?{key:first[0],value:first[1]}:data?.error}))
 }catch(error){console.log('DDRAGON_ERROR',JSON.stringify({file,error:String(error)}))}
}
