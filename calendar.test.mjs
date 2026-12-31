import assert from 'node:assert/strict'
import {roster,displayedEvents,forDay} from './calendar-model.js'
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
