import {occurs} from './model.js'

const prefix = /^all day\s*[·•:]\s*/i
const clean = value => String(value || '').trim().replace(/\s+/g, ' ').toLowerCase()
export const isSlot = name => /^kid\s+(\d+)$/i.exec(clean(name))
// Unnamed adult demo positions retain their original event indices. Allow the
// parent to name them in Manage people, without inventing household members.
export const demoAdult=(name,i)=> (i===0&&clean(name)==='dad')||(i===1&&clean(name)==='mom')
// A removed calendar person leaves an empty index. Never reuse that index:
// receipts, appointments and feed assignments may still refer to it.
export function missingBoardSlot(names, profiles) {
  if (!profiles || names.length >= 256) return null
  const {missing}=resolveRoster(names,profiles)
  return missing<0?null:'Kid '+(missing+1)
}

// Budget 40px per two-line chip and 28px for an overflow action.
export function monthLimit(count, height) {
  const room = Math.max(120,height) - 50
  return count * 40 <= room ? count : Math.max(1,Math.floor((room-28)/40))
}
function resolveRoster(names,profiles=[]){
  // Never compact saved positions. Match each manually named calendar at most once.
  const active=profiles||[], bound=new Set()
  const labels=names.map((raw,i)=>isSlot(raw)||demoAdult(raw,i)?'':raw)
  names.forEach((raw,i)=>{
    const slot=isSlot(raw)
    if(!slot)return
    const pos=Number(slot[1])-1
    if(bound.has(pos)||!clean(active[pos]))return
    bound.add(pos)
    labels[i]=active[pos].trim()
  })
  labels.forEach((n,i)=>{
    if(!n||isSlot(names[i]))return
    const match=active.findIndex((name,j)=>!bound.has(j)&&clean(name)===clean(n))
    if(match>=0){labels[i]=active[match].trim();bound.add(match)}
  })
  return {labels,missing:active.findIndex((name,i)=>clean(name)&&!bound.has(i))}
}
export const roster=(names,profiles)=>resolveRoster(names,profiles).labels
export function displayedEvents(local, imported) {
  // Keep every local record. Busy blocks and routines are not comparable events.
  const seen = new Set()
  const rows = [...local]
  function include(item, isLocal) {
    if (item.busy || item.phase) {
      if (!isLocal) rows.push(item)
      return
    }
    const allDay = item.allDay === true || prefix.test(item.title)
    const title = item.title.replace(prefix, '')
    const fingerprint = JSON.stringify([item.date, allDay ? 'day' : [item.start,item.end],
      clean(title), clean(item.location), item.p, item.repeat || 'Once'])
    if (seen.has(fingerprint)) return
    seen.add(fingerprint)
    if (!isLocal) rows.push({...item,title,allDay})
  }
  local.forEach(item => include(item, true))
  imported.forEach(item => include(item, false))
  return rows
}
export const forDay = (events,day) => events.filter(e=>!e.phase && occurs(e,day))
  .sort((a,b)=>Number(!!b.allDay)-Number(!!a.allDay) || a.start.localeCompare(b.start))
