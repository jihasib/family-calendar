import assert from 'node:assert/strict'
import {missingBoardSlot,monthLimit,roster,displayedEvents,forDay} from './calendar-model.js'
const raw=['Parent','Kid 1','Kid 2','Kid 3','School']
assert.deepEqual(roster(raw,['A','','B']),['Parent','A','','B','School'])
assert.deepEqual(roster(raw,null),['Parent','','','','School'])
assert.equal(raw[2],'Kid 2')
const appt={p:2,start:'13:15',end:'14:00',date:'2026-12-07',title:'Appointment',feed:'one',id:'1'}
const birthday={...appt,id:'2',start:'08:00',title:'All day · Birthday'}
const result=displayedEvents([], [appt,{...appt,id:'3',feed:'two'},birthday])
assert.deepEqual(forDay(result,new Date(2026,11,7)).map(x=>x.title),['Birthday','Appointment'])
assert.equal(birthday.title,'All day · Birthday')
assert.equal(displayedEvents([appt],[appt,{...appt,p:3},{...appt,end:'14:15'}]).length,3)
const local = {...appt,feed:undefined,id:'local'}
const duplicate = {...appt,title:' APPOINTMENT '}
assert.deepEqual(displayedEvents([local],[duplicate]),[local])
assert.deepEqual(displayedEvents([local,local],[appt]),[local,local])
const localDay = {...local,allDay:true,title:'Birthday'}
assert.deepEqual(displayedEvents([localDay],[birthday]),[localDay])
for (const separate of [{busy:true},{phase:'Morning'},{location:'Studio'},{repeat:'Weekly'}]) {
  assert.equal(displayedEvents([local],[{...appt,...separate}]).length,2)
  assert.equal(displayedEvents([{...local,...separate}],[appt]).length,2)
}
assert.equal(displayedEvents([],[{...appt,start:'08:00'}])[0].allDay,false)

// Removing the first child slot must not shift the second child's records.
const removed=['Parent A','Parent B','','Kid 2','Kid 3']
const profiles=['Alex','Sam','','Riley']
const slots=removed.slice()
for (const expected of ['Kid 1','Kid 4']) {
  const next=missingBoardSlot(slots,profiles)
  assert.equal(next,expected)
  slots.push(next)
}
assert.equal(missingBoardSlot(slots,profiles),null)
assert.equal(missingBoardSlot(removed,null),null)
assert.equal(missingBoardSlot(['Alex','Kid 2'],['Alex','Sam','']),null)
assert.deepEqual(roster(slots,profiles),['Parent A','Parent B','','Sam','','Alex','Riley'])
assert.deepEqual(roster(slots,['','Sam','','Riley']),['Parent A','Parent B','','Sam','','','Riley'])
assert.equal(monthLimit(0,100),0)
assert.equal(monthLimit(4,120),1)
assert.equal(monthLimit(3,170),3)
for (const height of [90,120,130,160,172,240]) {
  for (let count=1;count<=20;count++){
    const shown=monthLimit(count,height)
    assert(shown>0 && shown<=count)
    assert(50+shown*40+(shown<count?28:0)<=Math.max(120,height))
  }
}

const legacy=['Dad','Mom','Kid 1','Kid 2','Kid 3','School']
assert.deepEqual(roster(legacy,['One','','Two']),['','','One','','Two','School'])
assert.deepEqual(roster(legacy,['One','One']),['','','One','One','','School'])
assert.equal(missingBoardSlot(legacy,['One','Two']),null)
assert.equal(missingBoardSlot(['','Kid 2'],['One','Two']),'Kid 1')
assert.equal(missingBoardSlot(['One','Kid 2'],['One','Two']),null)
assert.deepEqual(roster(['','Kid 2','Kid 1'],['One','Two']),['','Two','One'])
const messages=[]
const parent={postMessage:(v,target)=>messages.push([v,target])}
globalThis.window={parent}
globalThis.location={search:'?board=1'}
const {fromBoard,sendBoard,parseCompanion,boardUrl}=await import('./board-bridge.js')
assert.equal(fromBoard({source:parent,origin:boardUrl+'.invalid'}),false)
assert.equal(fromBoard({source:{},origin:boardUrl}),false)
sendBoard('ready')
assert.ok(messages.length&&messages.every(([,origin])=>[boardUrl,'https://fs.arcticfir4.chatgpt.site'].includes(origin)))
assert.equal(fromBoard({source:parent,origin:boardUrl}),true)
assert.equal(fromBoard({source:parent,origin:'https://fs.arcticfir4.chatgpt.site'}),false)
sendBoard('calendar-close')
assert.deepEqual(messages.at(-1),['calendar-close',boardUrl])
assert.deepEqual(parseCompanion(['A','']),{profiles:['A',''],errands:null})
assert.deepEqual(parseCompanion({profiles:['A'],errands:[{}]}).errands,[])
delete globalThis.window
delete globalThis.location
