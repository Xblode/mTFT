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
  ['mTFT','GOLD,PLATINUM,EMERALD'],
  ['Platinum+','PLATINUM,EMERALD,DIAMOND,MASTER,GRANDMASTER,CHALLENGER'],
]) {
  const params=new URLSearchParams({queue:'1100',patch:'current',days:'3',rank,permit_filter_adjustment:'true'})
  const stats=await getJson(`${API}/comps_stats?${params}`)
  const map=new Map((stats?.results??[]).map(row=>[String(row.cluster),Array.isArray(row.places)?row.places.map(Number):[]]))
  for (const id of ['430000','430023','430027']) {
    const places=map.get(id)??[]
    const total=places.reduce((a,b)=>a+b,0)
    const forward=places.reduce((a,b,i)=>a+b*(i+1),0)/(total||1)
    const reverse=places.reduce((a,b,i)=>a+b*(8-i),0)/(total||1)
    console.log('SAMPLE',label,JSON.stringify({id,name:clusters[id]?.name_string,places,total,metaGame:(games[id]??[])[0],avgForward:forward,avgReverse:reverse,topFourForward:places.slice(0,4).reduce((a,b)=>a+b,0)/(total||1),topFourReverse:places.slice(4,8).reduce((a,b)=>a+b,0)/(total||1),topOneForward:places[0]/(total||1),topOneReverse:places[7]/(total||1)}))
  }
}
