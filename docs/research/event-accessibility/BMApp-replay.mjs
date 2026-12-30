/**
 * BMApp accessibility study. Node 22+ with no packages or network access.
 *   node BMApp-replay.mjs
 *   node BMApp-replay.mjs /path/to/2026-data [minute-offset-from-0-to-14]
 * Use the directory with event.json, camp.json, art.json from
 * https://github.com/iBurnApp/iBurn-Data/tree/e95f254d6813e5fd2413cbfa99e2f586aa433f85/data/2026/APIData/APIData.bundle
 * BMApp's local raw cache (events.json and camps.json) also works.
 * No guide data is bundled. Only the 2026 snapshot is supported.
 */
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

const sample = [
  ['A', 100, -10, 60], ['B', 3000, -10, 60], ['C', 100, 30, 90],
  ['D', 3000, 60, 120], ['E', 0, 5760, 5820], ['F', 500, -20, 10],
  ['G', 1000, -60, 180]
]
// All times are in minutes relative to the reference time. No entry limits.
function score(id, d, start, end, t) {
  const wait = Math.max(0, start - t)
  const join = t + wait
  const left = Math.max(0, end - join)
  const fraction = Math.min(1, left / Math.min(20, end - start))
  const cost = t + wait / 2
  // Log cost avoids underflow on long horizons. Lower is better for every sort key.
  const access = fraction > 0 ? cost - 20 * Math.log2(fraction) : Infinity
  return {id,d,start,end,t,wait,join,left,cost,access,
    linear: -left * 2 ** (-t/20), uncapped: -left * 2 ** (-cost/20), distance: d, clock: start,
    easy: left ? cost : Infinity, soon: left ? join : Infinity,
    catchStart: t <= start ? cost : Infinity,
    buffered: 3+1.35*t <= start ? cost : Infinity,
    slack25: access-wait*.25, slack75: access+wait*.25,
    active: start <= 0 ? d : Infinity,
    access10: fraction > 0 ? cost - 10 * Math.log2(fraction) : Infinity,
    access40: fraction > 0 ? cost - 40 * Math.log2(fraction) : Infinity}
}
function compare(key) {
  return (a,b) => a[key] - b[key] || a.d - b.d || a.start - b.start ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) || a.end - b.end
}
const keys = ['distance','clock','soon','easy','linear','uncapped','access']
for (const [label,travel] of [['walk', d=>d*.015],['bike', d=>d*.008],['slower scenario',d=>3+1.35*d*.015]]) {
  const rows = sample.map(([id,d,s,e])=>score(id,d,s,e,travel(d)))
  console.log(label)
  console.table(rows.map(({id,t,wait,join,left,cost,linear,access})=>
    ({id,t,wait,join,left,cost,linear:-linear,Q:2**(-access/20)})))
  for (const key of keys) console.log(key,rows.slice().sort(compare(key)).map(r=>r.id).join(' '))
}
assert.equal(score('x',10,0,10,10).left,0)
assert.equal(score('x',10,30,40,5).left,10)
assert.equal(score('x',10,30,40,5).access,17.5)
assert.equal(score('x',10,30,240,5).access,17.5)
assert.equal(score('x',10,30,240,5).join,30)
if (!process.argv[2]) process.exit(0)

function readData(folder) {
  function read(...names) {
    for (const name of names) {
      const file = path.join(folder, name + '.json')
      if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'))
    }
    throw Error('Missing ' + names[0] + '.json in ' + folder)
  }
  // Coordinates from BMApp's scripts/cities.ts and src/lib/geometry.ts, in feet.
  const points = new Map()
  const k = (6371000 / .3048) * (Math.PI/180)
  for (const {uid,location:l} of read('camp','camps')) {
    if (l?.gps_latitude == null || l?.gps_longitude == null) continue
    const east = (l.gps_longitude + 119.207871) * k * Math.cos(40.783242 * (Math.PI/180))
    const north = (l.gps_latitude - 40.783242) * k
    if (Math.hypot(east,north)>8287) continue
    points.set(uid,[Math.round((east-north)/Math.SQRT2),Math.round((-east-north)/Math.SQRT2)])
  }
  for (const {uid,location:l} of read('art','arts')) {
    if (!(l?.distance>0 && l.hour!=null && l.minute!=null && l.hour>=0 &&
          l.hour<=12 && l.minute>=0 && l.minute<60)) continue
    const a=(l.hour+l.minute/60)*Math.PI/6
    points.set(uid,[Math.sin(a)*l.distance,-Math.cos(a)*l.distance])
  }
  const epoch = Date.parse('2026-08-30T00:00:00-07:00')
  const minute = s => (Date.parse(s)-epoch)/60000
  return read('event','events').map(e => {
    const point=points.get(e.hosted_by_camp || e.located_at_art)
    const slots=e.occurrence_set.map(o=>[minute(o.start_time),minute(o.end_time)]).filter(([a,b])=>b>a)
    return [e.uid,...(point || [null,null]),slots]
  })
}
const offset=Number(process.argv[3] || 0)
assert(Number.isInteger(offset) && offset>=0 && offset<15)
const data = readData(process.argv[2])
const mapped = data.filter(r=>r[1]!=null)
const slots = data.flatMap(r=>r[3])
assert.deepEqual([data.length,mapped.length,slots.length],[3412,3258,6563])
console.log({listings:data.length,mapped:mapped.length,sessions:slots.length,
  mappedSessions:mapped.reduce((n,r)=>n+r[3].length,0),
  repeated:data.filter(r=>r[3].length>1).length,
  under20:slots.filter(([s,e])=>e-s<20).length,
  long:slots.filter(([s,e])=>e-s>=240).length})
const mappedSlots = mapped.flatMap(row=>row[3])
let activeCount=0, activeLong=0
for(let ref=18*60+offset;ref<18*60+7*1440;ref+=15) {
  for (const [s,e] of mappedSlots) if(s<=ref && ref<e){
    activeCount++
    if (e-s>=240) activeLong++
  }
}
console.log({mappedWithTimes:mapped.filter(row=>row[3].length).length,activeCount,activeLong,
  longPctBeforeRanking:100*activeLong/activeCount})
const origins = [[0,0],[3215,0],[-3215,0],[0,4545]] // Spike, 3/B, 9/B, 6/F
const sorted = ['active','soon','easy','linear','uncapped','access','access10','access40','slack25','slack75','catchStart','buffered']
const methods = [...sorted,'surprise']
const cmp = Object.fromEntries(sorted.map(key=>[key,compare(key)]))
// Fixed seed for reproducibility. Only the optional discovery draw uses randomness.
let state = 2026
function random(){
  state = (Math.imul(state,1664525) + 1013904223) >>> 0
  return state / 4294967296
}
function draw(items,excluded){
  const pool = items.filter(r=>!excluded.has(r.id))
  if (!pool.length) return []
  // Rescale by best log-cost to avoid underflow.
  let lo=Infinity
  for (const r of pool) lo = Math.min(lo,r.access)
  const weights=pool.map(r=>2**((lo-r.access)/20))
  let target = random()*weights.reduce((sum,w)=>sum+w,0)
  for(let i=0;i<pool.length;i++) if ((target-=weights[i])<0) return [pool[i]]
  return pool.slice(-1)
}
// A sorted ten-item buffer keeps the replay quick.
function offer(list,r,order){
  if(list.length===10 && order(r,list[9])>=0) return
  let i=list.length
  while(i>0 && order(r,list[i-1])<0) i--
  list.splice(i,0,r)
  if(list.length>10) list.pop()
}
const totals = Object.fromEntries(methods.map(k=>[k,{rows:0,miss:0,stress:0,
  later:0,long:0,far:0,thin:0,onTime:0,safeStart:0,short:0,unique:new Set(),common:0}]))
let queries=0, rowLimit=0, changed=0, activeShort=0, anyOnTime=0, bufferedLater=0
for (const [ox,oy] of origins) {
  const local = mapped.map(([id,x,y,times])=>[id,.3048*Math.hypot(ox-x,oy-y),times])
  for (let ref=18*60+offset;ref<18*60+7*1440;ref+=15) {
    queries++
    const lists = Object.fromEntries(methods.map(k=>[k,[]]))
    const pool = []
    for (const [id,d,times] of local) {
      const choices = times.filter(([,e])=>e>ref).map(([s,e])=>score(id,d,s-ref,e-ref,d*.015))
      if (!choices.length) continue
      for (const k of sorted) {
        let best
        for (const r of choices) {
          if (k==='active' ? r.start>0 : !r.left) continue
          if (!Number.isFinite(r[k])) continue
          if (!best || cmp[k](r,best)<0) best=r
        }
        if (best) {
          offer(lists[k],best,cmp[k])
          if(k==='access') pool.push(best)
        }
      }
    }
    if(lists.active.length<10) activeShort++
    const top = new Set(lists.access.map(x=>x.id))
    lists.surprise=draw(pool,top)
    rowLimit += top.size
    anyOnTime+=Number(lists.access.some(r=>r.start>=r.t))
    bufferedLater+=lists.buffered.filter(r=>r.start>60).length
    if(lists.access[0]?.id!==lists.easy[0]?.id) changed++
    for (const k of methods) {
      const a=totals[k]
      for(const r of lists[k]){
        a.rows++
        a.unique.add(r.id)
        a.common+=Number(top.has(r.id))
        a.miss+=Number(r.t>=r.end)
        a.stress+=Number(3+1.35*r.t>=r.end)
        a.later+=Number(r.start>0)
        a.safeStart+=Number(r.start>=3+1.35*r.t)
        a.onTime+=Number(r.start>=r.t)
        a.short+=Number(r.end-r.start<20)
        a.long+=Number(r.end-r.start>=240)
        a.far+=Number(r.d>=1000)
        a.thin+=Number(r.left<Math.min(20,r.end-r.start))
      }
    }
  }
}
console.log({queries,accessRows:rowLimit,changedFirstVsEasy:changed,activeShort,offset,anyOnTime,bufferedLater})
console.table(Object.fromEntries(methods.map(k=>[k,{...totals[k],unique:totals[k].unique.size}])))
console.log('Unique listings in access plus one optional draw per query',new Set([...totals.access.unique,...totals.surprise.unique]).size)
console.log('Unique listings in access plus buffered top tens',new Set([...totals.access.unique,...totals.buffered.unique]).size)
console.log('Shares of displayed rows (%). Common is overlap with the proposed top ten by event ID.')
console.table(Object.fromEntries(methods.map(k=>[k,Object.fromEntries(Object.entries(totals[k])
  .filter(([name])=>name!=='rows'&&name!=='unique').map(([name,value])=>[name,(value*100/totals[k].rows).toFixed(2)]))])))
