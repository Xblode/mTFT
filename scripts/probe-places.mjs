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
console.log('META', JSON.stringify({patch:meta?.patch,set:meta?.tft_set,clusterId:data?.cluster_id,clusters:Object.keys(clusters).length}))
for (const [label,rank] of [
  ['mTFT actuel', 'GOLD,PLATINUM,EMERALD'],
  ['MetaTFT public, Platinum+', 'PLATINUM,EMERALD,DIAMOND,MASTER,GRANDMASTER,CHALLENGER'],
]) {
  const params=new URLSearchParams({queue:'1100',patch:'current',days:'3',rank,permit_filter_adjustment:'true'})
  const stats=await getJson(`${API}/comps_stats?${params}`)
  const map=new Map((stats?.results??[]).map(row=>[String(row.cluster),Array.isArray(row.places)?row.places.map(Number).slice(0,8):[]]))
  const rows=Object.entries(clusters).flatMap(([id,cluster])=>{
    const places=map.get(id)??[]
    const count=places.reduce((a,b)=>a+b,0)
    if(!count)return[]
    const avg=places.reduce((sum,value,index)=>sum+value*(index+1),0)/count
    const name=String(cluster?.name_string??'').trim()
    return [{id,name,units:String(cluster?.units_string??''),avgPlacement:avg,games:count,topFour:places.slice(0,4).reduce((a,b)=>a+b,0)/count,winRate:places[0]/count,metaAvg:(games[id]??[])[0]?.avg}]
  }).sort((a,b)=>a.avgPlacement-b.avgPlacement)
  const total=rows.reduce((sum,row)=>sum+row.games,0)
  for(const row of rows)row.pickRate=total?row.games/total:0
  console.log('CORRECTED_RANK',label,JSON.stringify({resultRows:stats?.results?.length??0,totalGames:total,first:rows[0]??null,top10:rows.slice(0,10)}))
}
