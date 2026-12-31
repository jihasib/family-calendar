import {occurs} from './model.js'

const prefix = /^all day\s*[·•:]\s*/i
const clean = value => String(value || '').trim().replace(/\s+/g, ' ').toLowerCase()
export const isSlot = name => /^kid\s+(\d+)$/i.exec(name || '')
export function roster(names, profiles) {
  // Never compact the array. The index is a foreign key on saved events.
  const occupied = new Set(names.filter(n => !isSlot(n)).map(clean))
  return names.map(raw => {
    const match = isSlot(raw)
    if (!match) return raw
    const value = profiles?.[Number(match[1])-1]?.trim()
    if (!value || occupied.has(clean(value))) return ''
    occupied.add(clean(value))
    return value
  })
}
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
