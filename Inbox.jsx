import React,{useState,useEffect} from 'react'
import {api} from './cloud'
import {parseText,clock,hr,key} from './model'

export function Agenda({edit,create}){
 const [rows,set]=useState(null),[error,warn]=useState('')
 useEffect(()=>{let alive=true
 api('appointments').then(items=>{if(alive)set(items.sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start)))}).catch(e=>warn(e.message))
 return()=>{alive=false}},[])
 return <div className="stack">
 <p>Anyone with the parent PIN on this account can open this agenda. Close it before leaving a shared screen.</p>
 <button className="solid" onClick={create}>Add private appointment</button>
 {error||(!rows?'Loading…':!rows.length?'No private appointments yet.':null)}
 {rows?.map(e=><button className="appointment" key={e.id} onClick={()=>edit(e)}><b>{e.title}</b><span>{e.date} · {clock(hr(e.start))} – {clock(hr(e.end))}</span>{e.location}<small>{e.visibility==='busy'?'Board shows Busy':'Parents only'}</small></button>)}
 </div>
}

export function Invitation({review}){
 const [text,set]=useState(''),[items,list]=useState([]),[msg,report]=useState('')
 async function read(file){
 if(!file)return
 list([]);report('')
 try{
 if(file.size>1000000)throw Error()
 const {default:ICAL}=await import('ical.js')
 const cal=new ICAL.Component(ICAL.parse(await file.text()))
 const events=cal.getAllSubcomponents('vevent')
 if(!events.length||events.length>300)throw Error()
 const stamp=t=>{
 if(t.isDate||t.zone.tzid==='floating')return t.toString()
 const instant=t.zone.tzid==='UTC'?t.toJSDate():new Date(t.toUnixTime()*1000)
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).formatToParts(instant).map(x=>[x.type,x.value]))
 return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute
 }
 const rows=events.filter(c=>c.getFirstPropertyValue('status')!=='CANCELLED'&&c.hasProperty('dtstart')).map(c=>{
 const e=new ICAL.Event(c),a=stamp(e.startDate),b=stamp(e.endDate)
 const unknown=c.getFirstProperty('dtstart').getParameter('tzid')&&e.startDate.zone.tzid==='floating'
 return {title:e.summary||'',location:e.location||'',date:a.slice(0,10),start:unknown?'':a.slice(11,16),end:unknown||a.slice(0,10)!==b.slice(0,10)?'':b.slice(11,16)}
 })
 if(!rows.length)throw Error()
 list(rows);report('Pick one date. Check Pacific times and fill in missing times. Repeats and changes will not sync.')
 }catch{report('Choose a valid .ics invitation under 1 MB with up to 300 events. For a full schedule, use Sync.')}
 }
 return <div className="stack"><label>Paste an appointment or school notice<textarea className="invite" maxLength={12000} value={text} placeholder={'Science night\nMarch 12, 2027 at 6 PM\nLocation: School gym'} onChange={e=>set(e.target.value)}/></label>
 <p>Paste just the event details. Leave out passwords, medical notes and student IDs. The text is read on this device.</p>
 <button className="solid" disabled={!text.trim()} onClick={()=>review(parseText(text,new Date()))}>Review details</button>
 <label className="borderbtn">Choose a calendar file (.ics)<input hidden type="file" accept=".ics,text/calendar" onChange={e=>read(e.target.files[0])}/></label>
 <p role="status">{msg}</p>
 {items.map((e,i)=><button className="appointment" key={i} onClick={()=>review(e)}>{e.title} · {e.date} {e.start}</button>)}</div>
}
