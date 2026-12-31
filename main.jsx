import {SheetGrip} from "./SheetGrip.jsx"
import {Agenda,Invitation} from './Inbox.jsx'
import React,{useState as S,useEffect as E,useRef as R} from 'react'
import {createRoot} from 'react-dom/client'
import {LockKeyhole,UserRoundPlus,Search,CalendarDays,ListChecks,ShoppingBasket,Images,RefreshCw,Settings,Maximize,Minimize,ScanLine,Plus,Check,ChevronLeft,ChevronRight,ChevronDown,Sun,CloudSun,CloudRain,Cloud,Star,X,Camera,Download,Trash2,ImagePlus,Play,Sunrise,Moon,MapPin,CalendarCheck,CalendarHeart,CloudSnow,Bell,Menu,Clock,CalendarRange} from 'lucide-react'
import {key,pad,date,plus,fmt,month,time,hr,clock,dayList,uid,occurs,sample,parseText,phases} from './model'
import {displayedEvents,forDay,roster,isSlot,demoAdult,missingBoardSlot,monthLimit} from './calendar-model.js'
import './style.css'
import './family.css'
import {fromBoard,sendBoard,boardUrl,parseCompanion} from './board-bridge.js'
const views=['Day','Week','Month','Agenda'],nav=['Calendar','Routines','Lists','Photos','Sync','Settings'],icons=[CalendarDays,ListChecks,ShoppingBasket,Images,RefreshCw,Settings]
const short=d=>fmt(d,{month:'short',day:'numeric'}),today=()=>new Date()
import {Connections} from './Connections.jsx'
import {Cloud as CloudLogin,bucket,usePictures,api} from './cloud'
let promptInstall
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptInstall=e})
if(import.meta.env.PROD&&'serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
const face=(i,name='')=><span className="face fallback" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}<img alt="" aria-hidden="true" src={'/'+i%5+'.svg'} onLoad={e=>e.target.parentElement.classList.add('loaded')} onError={e=>e.target.hidden=true}/></span>
const when=e=>e.allDay?'All day':clock(hr(e.start))
function Modal({title,close,children}){
 const titleId=React.useId()
 const ref=R()
 E(()=>{let el=ref.current;el.showModal?.();if(!el.open)el.setAttribute('open','');return()=>el.close?.()},[])
 return <dialog ref={ref} aria-labelledby={titleId} onCancel={e=>{
   if(e.target!==e.currentTarget)return
   e.preventDefault()
   e.stopPropagation()
   close()
 }} onClick={e=>{if(e.target===ref.current)close()}}><section><SheetGrip dismiss={close}/><div className="flex items-center justify-between mb-4"><h2 id={titleId}>{title}</h2><button className="square" aria-label={typeof title==='string'?'Close '+title:'Close dialog'} onClick={close}><X/></button></div>{children}</section></dialog>
}
function Weather(){
 const [data,set]=S(null),[info,show]=S(false)
 E(()=>{function refresh(){fetch('https://api.open-meteo.com/v1/forecast?latitude=44.94&longitude=-123.04&current=temperature_2m,weather_code&temperature_unit=fahrenheit').then(r=>r.json()).then(r=>{if(r.current)set(r.current)}).catch(()=>{})}
 refresh();let i=setInterval(refresh,1800000);return()=>clearInterval(i)},[])
 let c=data?.weather_code??2,I=c===0?Sun:c<3?CloudSun:c<50?Cloud:c>=71&&c<80?CloudSnow:CloudRain
 return <><button className="weather" onClick={()=>show(true)} aria-label="Salem weather"><I strokeWidth={1.8}/><span>{Math.round(data?.temperature_2m??47)}°F<small>Salem, OR{!data?' · Demo':''}</small></span></button>
 {info&&<Modal title="Salem, Oregon" close={()=>show(false)}><p>{data?'Current temperature from Open-Meteo. Updated every 30 minutes.':'Sample weather shown. Live weather is temporarily unavailable.'}</p><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a></Modal>}</>
}
function ErrandDot({count}){
 return count>0?<sup style={{color:'#7951bf',fontSize:'0.75rem',lineHeight:1,display:'inline-block'}} title={count+' errands'} aria-label={count+' errands'}>●</sup>:null
}
function Schedule({days,events,now,open,go,mode,errands}){
 const [cluster,setCluster]=S(null)
 const perDay=days.map(d=>forDay(events,d)),groups=perDay.map(items=>items.filter(e=>!e.allDay))
 const all=groups.flat(),from=Math.min(8,...all.map(e=>Math.floor(hr(e.start)))),end=Math.max(20,...all.map(e=>Math.ceil(Math.max(hr(e.end),hr(e.start)+1))))
 const cols={gridTemplateColumns:'var(--rail) repeat('+days.length+',minmax(0,1fr))'}
 const pct=h=>100*(h-from)/(end-from)+'%'
 let current=now.getHours()+now.getMinutes()/60
 return <div className="schedule" style={{'--rows':end-from}}>
 <div className="grid dates" style={cols}><div className="flex items-center justify-center"><Clock size={18}/></div>{days.map(d=><button key={key(d)} onClick={()=>go(d)} className={key(d)===key(now)?'current':''}>{fmt(d,{weekday:mode==='Day'?'long':'short'})} <b>{d.getDate()}</b><ErrandDot count={errands[key(d)]}/></button>)}</div>
 {perDay.some(items=>items.some(e=>e.allDay))&&<div className="grid whole" style={cols}><span>All day</span>{perDay.map((items,i)=><div key={i}>{items.filter(e=>e.allDay).map(e=><button className={'p'+e.p%5} key={e.id} onClick={()=>open(e,days[i])}>{e.title}</button>)}</div>)}</div>}
 <div className="grid hours" style={cols}><div className="relative">{Array.from({length:end-from},(_,i)=><span key={i} style={{top:pct(i+from)}}>{i+from<24?clock(i+from):''}</span>)}</div>
 {groups.map((arr,i)=>{
 // Reserve a full touch row even for adjacent short appointments.
 const batches=[]
 arr.forEach(e=>{
   const a=hr(e.start),b=Math.max(a+1,hr(e.end)),last=batches.at(-1)
   if(last&&a<last.end){last.items.push(e);last.end=Math.max(last.end,b)}
   else batches.push({start:a,end:b,items:[e]})
 })
 let active=key(days[i])===key(now)
 return <div className={'daycol '+(active?'active':'')} key={i} onClick={ev=>{let rect=ev.currentTarget.getBoundingClientRect();open(null,days[i],Math.min(23.5,Math.floor(((ev.clientY-rect.top)/rect.height*(end-from)+from)*2)/2))}}>
 {batches.map(({items,start:a,end:b})=>{
  const e=items[0],multi=items.length>1
  const label=multi?items.length+' events':e.title
  const range=multi?clock(a):clock(a)+' – '+clock(hr(e.end))
  const compact=days.length>1&&b-a<1.5
  return <button key={e.id} title={label+' · '+range} aria-label={label+' · '+range}
   onClick={ev=>{ev.stopPropagation();if(multi)setCluster({date:days[i],ids:items.map(item=>item.id)});else open(e,days[i])}}
   className={'event p'+(e.busy?'busy':e.p%5)+(compact?' short':'')}
   style={{top:'calc('+pct(a)+' + 2px)',height:'calc('+100*(Math.min(end,b)-a)/(end-from)+'% - 4px)',left:2,right:2,width:'auto'}}>
   <strong>{label}</strong><small>{compact?clock(a):range}</small>
   {!multi&&!compact&&b-a>=1.5&&<span className="symbol">{e.icon}</span>}
   {!multi&&mode==='Day'&&b-a>=2&&e.location&&<small>{e.location}</small>}
  </button>
 })}
 {active&&current>=from&&current<end&&<div className="line" style={{top:pct(current)}}/>}</div>})}</div>
 {cluster&&<Modal title={longDate(cluster.date)} close={()=>setCluster(null)}>
 <div className="agenda">{events.filter(e=>cluster.ids.includes(e.id)&&occurs(e,cluster.date)).sort((a,b)=>a.start.localeCompare(b.start)).map(e=><button key={e.id} className={'p'+(e.busy?'busy':e.p%5)} onClick={()=>{setCluster(null);open(e,cluster.date)}}>
 {clock(hr(e.start))} – {clock(hr(e.end))} · {e.title}{e.location?' · '+e.location:''}</button>)}</div>
 </Modal>}</div>
}
const sunday=d=>plus(d,-d.getDay())
const longDate=d=>fmt(d,{weekday:'long',month:'long',day:'numeric',year:'numeric'})
function Mini({focus,day,now}){
 const start=sunday(new Date(focus.getFullYear(),focus.getMonth(),1))
 const move=n=>day(new Date(focus.getFullYear(),focus.getMonth()+n,1,12))
 return <section className="mini"><div><strong>{month(focus)}</strong><button aria-label="Previous month in date picker" onClick={()=>move(-1)}><ChevronLeft size={18}/></button><button aria-label="Next month in date picker" onClick={()=>move(1)}><ChevronRight size={18}/></button></div>
 <section>{dayList(start,7).map(d=><small key={key(d)}>{fmt(d,{weekday:'narrow'})}</small>)}
 {dayList(start,plus(start,35).getMonth()===focus.getMonth()?42:35).map(d=><button key={key(d)} aria-label={longDate(d)} aria-pressed={key(d)===key(focus)} className={key(d)===key(now)?'present':d.getMonth()!==focus.getMonth()?'dim':''} onClick={()=>day(d)}>{d.getDate()}</button>)}</section></section>
}
function DayItems({d,events,open}){
 const entries=forDay(events,d)
 return <div className="chronology">{entries.length?entries.map(e=><button key={e.id} className={'p'+(e.busy?'busy':e.p%5)} onClick={()=>open(e,d)}>
 <time>{when(e)}</time><span>{e.title}{e.location&&<small>{e.location}</small>}</span>
 </button>):<p>No events planned.</p>}</div>
}
function Upcoming({events,focus,now,open,go}){
 const [range,extend]=S(30)
 return <div className="upcoming">{dayList(focus,range).map((d,i)=>{
   if(i>1&&!forDay(events,d).length)return null
   const label=key(d)===key(now)?'Today':key(d)===key(plus(now,1))?'Tomorrow':''
   return <section key={key(d)}><button className="day-label" onClick={()=>go(d)}>{label&&label+' · '}{fmt(d,{weekday:'short',month:'short',day:'numeric'})}</button>
   <DayItems {...{d,events,open}}/></section>
 })}<button className="borderbtn" onClick={()=>extend(range+30)}>Show 30 more days</button></div>
}
function datesInMonth(focus){
 const start=sunday(new Date(focus.getFullYear(),focus.getMonth(),1))
 return plus(start,35).getMonth()===focus.getMonth()?42:35
}
function Month({focus,events,go,now,errands,open,day,mobile}){
 const [selected,pick]=S(null)
 const [height,setHeight]=S(()=>window.innerHeight)
 E(()=>{
   const resize=()=>setHeight(window.innerHeight)
   window.addEventListener('resize',resize)
   return ()=>window.removeEventListener('resize',resize)
 },[])
 const cellHeight=(height-220)/(datesInMonth(focus)/7)
 const start=sunday(new Date(focus.getFullYear(),focus.getMonth(),1))
 const dates=dayList(start,plus(start,35).getMonth()===focus.getMonth()?42:35)
 return <div className="planner" style={{'--weeks':dates.length/7}}>
 {dates.slice(0,7).map(d=><strong key={key(d)}>{fmt(d,{weekday:'short'})}</strong>)}
 {dates.map(d=>{
 const es=forDay(events,d)
 const limit=monthLimit(es.length,cellHeight)
 const label=longDate(d)
 return <div key={key(d)} className={'slot'+(d.getMonth()!==focus.getMonth()?' outside':'')+(key(d)===key(focus)?' picked':'')}>
 <button className="slot-create" aria-label={'Add event on '+label} onClick={()=>{day(d);open(null,d)}}/>
 <button className={'slot-date'+(key(d)===key(now)?' present':'')} aria-label={'View '+label+', '+es.length+' events'} onClick={()=>mobile?pick(d):go(d)}>{d.getDate()}<ErrandDot count={errands[key(d)]}/><span aria-hidden="true" className="dots">{es.slice(0,4).map(e=><i className={'p'+(e.busy?'busy':e.p%5)} key={e.id}/>)}</span></button>
 <div className="slot-events">{es.slice(0,limit).map(e=><button key={e.id} className={'p'+(e.busy?'busy':e.p%5)} onClick={()=>{day(d);open(e,d)}} title={e.title} data-day={!!e.allDay}><span className="month-chip-label">{!e.allDay&&when(e)+' '}{e.title}</span></button>)}
 {es.length>limit&&<button className="overflow-link" aria-haspopup="dialog" aria-label={'Show '+(es.length-limit)+' more events on '+label} onClick={()=>pick(d)}>+{es.length-limit} more</button>}</div>

 </div>
 })}
 {selected&&<Modal title={longDate(selected)} close={()=>pick(null)}>
 <DayItems d={selected} events={events} open={(e,d)=>{pick(null);open(e,d)}}/>
 <button className="solid" onClick={()=>{pick(null);day(selected);open(null,selected)}}>Add event</button>
 </Modal>}
 </div>
}
function Chores({db,change,events,people,focus,open}){
 return <div className="boards" style={{'--people':people.length}}>{people.map(i=>{
 let list=events.filter(e=>e.p===i&&e.phase&&occurs(e,focus)).sort((a,b)=>a.start.localeCompare(b.start))
 const id=e=>e.id+key(focus),done=list.filter(e=>db.done[id(e)]).length
 return <section className={'person p'+i%5} key={i}><h3 className="flex gap-2 items-center">{face(i,db.names[i])}{db.names[i]||'Unassigned'}<small className="ml-auto flex items-center gap-1">{i>=2?<><Star size={19} fill="#ffc745" color="#e7a426"/>{done}</>:done+'/'+list.length}</small></h3>
 {phases.map((ph,j)=>{const Icon=[Sunrise,Sun,Moon][j];return <div key={ph}><h4><Icon size={18}/>{ph}</h4>
 {list.filter(e=>e.phase===ph).map(e=><div className="task" key={e.id}><button aria-label={'Complete '+e.title} aria-pressed={!!db.done[id(e)]} onClick={()=>change({done:{task:e.id,on_day:key(focus),checked:!db.done[id(e)]}})}><span>{db.done[id(e)]&&<Check size={20}/>}</span></button><button className={db.done[id(e)]?'line-through opacity-60':''} onClick={()=>open(e,focus)}>{e.title}</button></div>)}
 {db.names[i]&&<button className="addtask" onClick={()=>open(null,focus,[8,14,18][j],i,ph)}><Plus size={17}/>Add chore</button>}</div>})}</section>})}</div>
}
function Lists({db,change,add}){
 return <><div className="list-top"><button className="solid" onClick={add}><Plus/>New list</button>{!db.lists.length&&<p>No lists yet. Start with groceries or packing.</p>}</div><div className="listgrid">{db.lists.map((l,i)=>{
 const set=items=>change({lists:db.lists.map(a=>a.id===l.id?{...l,items}:a)})
 return <section className={'person p'+i%5} key={l.id}><h3 className="flex items-center justify-between">{l.title}<small>{l.items.filter(x=>!x.ok).length} of {l.items.length} left</small><button aria-label="Delete list" className="square" onClick={()=>{if(confirm('Delete this list and its items?'))change({lists:db.lists.filter(a=>a!==l)})}}><Trash2 size={18}/></button></h3>{l.items.map((item,j)=><div className="task" key={j}><button aria-label="Toggle item" aria-pressed={item.ok} onClick={()=>set(l.items.map(a=>a===item?{...a,ok:!a.ok}:a))}><span>{item.ok&&<Check size={18}/>}</span></button><span className={'flex-1 '+(item.ok?'line-through opacity-60':'')}>{item.text}</span><button aria-label="Remove item" onClick={()=>set(l.items.filter(a=>a!==item))}><X size={17}/></button></div>)}<form className="flex gap-1 mt-3" onSubmit={async e=>{e.preventDefault();const form=e.currentTarget,text=form.elements.namedItem('item').value.trim();if(text&&await change({addItem:{list:l.id,text}}))form.reset()}}><input name="item" maxLength={400} required placeholder="Add item" aria-label="Add item"/><button className="solid square" aria-label="Save item"><Plus/></button></form></section>
 })}</div></>
}
function People({db,raw,change,close,askPin}){
 const [warning,report]=S(''),[busy,wait]=S(false)
 async function submit(e,i){
  e.preventDefault()
  const form=e.currentTarget,name=form.elements.person.value.trim()
  if(isSlot(name)||demoAdult(name,i??db.names.length)){report('Use a name instead of a reserved calendar label.');return}
  if(!name||db.names.some((n,j)=>i!==j&&n&&n.trim().toLowerCase()===name.toLowerCase())){report('Enter a different name for each person.');return}
  if(i!=null&&db.names[i]===name)return
  wait(true);report('')
  try{
   if(await change(i==null?{addPerson:name}:{names:raw.map((n,j)=>i===j?name:n)})){
    if(i==null)form.reset()
    report(i==null?'Person added.':'Name saved.')
   }
  }finally{wait(false)}
 }
 async function remove(i){
  if(!await askPin())return
  if(!confirm('Remove '+db.names[i]+' from this calendar? Their events and chores stay under Unassigned. This does not delete a child profile or change stars.'))return
  if(await change({names:raw.map((n,j)=>i===j?'':n)}))report('Person removed. Existing schedules are preserved.')
 }
 return <div className="stack">
 <p>Add a person or label without a PIN. Use the parent PIN to rename or remove one. This only affects the calendar.</p>
 <form className="row" onSubmit={e=>submit(e,null)}><input required maxLength={24} aria-label="New person" name="person" placeholder="Person or calendar name"/><button disabled={busy} className="solid"><Plus size={18}/>Add</button></form>
 {warning&&<p role="status">{warning}</p>}
 {db.names.map((n,i)=>n&&isSlot(raw[i])&&<div key={i} className="row">{face(i,n)}<strong>{n}</strong><small>From family board</small></div>)}
 {db.names.map((n,i)=>(n||demoAdult(raw[i],i))&&!isSlot(raw[i])&&<form className="row member-form" key={i+n} onSubmit={e=>submit(e,i)}>
 {face(i,n)}<input maxLength={24} name="person" placeholder="Name this calendar" aria-label={n?'Name for '+n:'Name calendar '+(i+1)} required defaultValue={n}/>
 <button disabled={busy} className="borderbtn" aria-label={'Save '+n}>Save</button>
 <button type="button" className="danger member-delete" disabled={busy||db.names.filter(Boolean).length<2} aria-label={'Remove '+n} onClick={()=>remove(i)}><Trash2 size={18}/><span>Remove</span></button>
 </form>)}
 <button className="borderbtn" onClick={close}>Done</button>
 </div>
}
function FindEvent({events,names,visit,focus}){
 const [q,search]=S('')
 const hits=events.filter(e=>!e.busy&&[e.title,e.location,names[e.p]].join(' ').toLowerCase().includes(q.trim().toLowerCase())).map(e=>{
  let d=date(e.date)
  if(e.repeat!=='Once'&&e.date<key(focus))d=dayList(focus,65).find(x=>occurs(e,x))||d
  return {e,d}
 }).sort((a,b)=>Number(a.d<focus)-Number(b.d<focus)||a.d-b.d||a.e.start.localeCompare(b.e.start))
 return <div className="stack"><input autoFocus type="search" placeholder="Event, name or location" aria-label="Search calendar" value={q} onChange={e=>search(e.target.value)}/>
 {!hits.length&&<p>No matching events or chores.</p>}
 {hits.slice(0,80).map(({e,d})=><button className="borderbtn flex-col" key={e.id} onClick={()=>visit(e,d)}><b>{e.title}</b><span>{short(d)} · {when(e)} · {names[e.p]||'Unassigned'}</span></button>)}
 {hits.length>80&&<p>Showing 80 results. Type more to narrow the list.</p>}</div>
}
function Editor({askPin,initial,save,remove,names,scan,tools}){
 const [visibility,scope]=S(initial.visibility||(!initial.id&&!initial.phase?'parents':'family'))
 const [vision,enable]=S(false)
 E(()=>{if(scan)api('list').then(d=>enable(d.vision)).catch(()=>{})},[])
 const [e,set]=S(initial),[photo,pic]=S(''),[msg,report]=S(''),[busy,wait]=S(false)
 const patch=part=>set(prev=>({...prev,...part})),chore=!!e.phase
 const locked=!chore&&visibility!=='family'
 const field=(k,label,type='text',required=true)=><label>{label}<input type={type} required={required} value={e[k]||''} onChange={v=>{let val=v.target.value;patch({[k]:val,...(k==='start'&&val&&(!e.end||val>=e.end)?{end:time(Math.min(hr(val)+1,23+59/60))}:{})})}}/></label>
 async function aiScan(){
 if(!confirm('Send this resized photo to OpenAI for event details? Use only a photo you are comfortable sharing. API charges may apply.'))return
 wait(true);report('Checking details with OpenAI…')
 try{const fields=await api('scan',{photo});patch(fields);report('Check all details. Missing values are left blank.')}
 catch(e){report(e.message)}finally{wait(false)}
 }
 async function read(file){
 if(!file)return
 wait(true);report('Reading the photo on this device…')
 let w
 try{pic(await resize(file,1600));const {createWorker}=await import('tesseract.js')
 w=await createWorker('eng',1,{workerPath:'/ocr/worker.min.js',corePath:'/ocr/tesseract-core-lstm.wasm.js',langPath:location.origin+'/ocr',workerBlobURL:false,logger:m=>{if(m.status==='recognizing text')report('Reading photo · '+Math.round(m.progress*100)+'%')}})
 const {data}=await w.recognize(await resize(file,1800));patch(parseText(data.text,today()));report('Check each field against the photo. Fill in anything missing.')
 }catch{report('Couldn’t read this photo. Enter the details below.')}finally{wait(false);w?.terminate()}
 }
 return <form className="stack" onSubmit={async v=>{v.preventDefault();if(!e.title.trim()||busy||(!e.id&&!names[e.p]))return
 if(locked){
 if(!await askPin())return
 wait(true)
 api('saveAppointment',{entry:{...e,location:e.location||'',visibility},id:e.id}).then(()=>tools('Parent agenda')).catch(err=>report(err.message)).finally(()=>wait(false))
 return
 }
 if(!chore&&!e.id&&(scan||initial.visibility)&&!confirm('Share the title, time and location with everyone on the family board?'))return
 wait(true);try{await save({...e,title:e.title.trim(),icon:chore?'':e.icon||'📅'})}finally{wait(false)}}}>
 {scan?<><div className="flex gap-2 flex-wrap"><label className="borderbtn"><Camera size={19}/>Take photo<input hidden type="file" accept="image/*" capture="environment" onChange={v=>read(v.target.files[0])} disabled={busy}/></label><label className="borderbtn"><ImagePlus size={19}/>Upload<input hidden type="file" accept="image/*" onChange={v=>read(v.target.files[0])} disabled={busy}/></label>
 <button type="button" className="link" disabled={busy} onClick={()=>{pic('sample');patch({title:'Dental checkup',date:key(plus(today(),2)),start:'14:30',end:'15:30',location:'Salem Family Dental',icon:'🦷'});report('Sample details · Review before adding.')}}>Try sample</button></div>
 {photo==='sample'?<div className="flyer">🦷 Salem Family Dental<h3>Dental checkup</h3>{short(plus(today(),2))} · 2:30 PM</div>:photo&&<img alt="Preview of the appointment card or flyer to scan" className="object-contain max-h-48 w-full" src={photo}/>}
 {vision&&photo&&photo!=='sample'&&<button type="button" disabled={busy} className="borderbtn" onClick={aiScan}>Read with OpenAI</button>}
 <p role="status">{msg||'Scan an appointment card or flyer. The first scan runs on this device.'}</p></>:!e.id&&!initial.visibility&&<div className="seg">{['Event','Chore'].map((t,i)=><button key={t} type="button" className={i===+chore?'on':''} onClick={()=>patch({phase:i?'Morning':'',repeat:i?'Daily':'Once'})}>{t}</button>)}</div>}
 {!e.id&&!scan&&!initial.visibility&&!chore&&<div className="pair"><button type="button" className="borderbtn" onClick={()=>tools('Import notice')}>Paste or .ics</button><button type="button" className="borderbtn" onClick={()=>tools('Parent agenda')}>Parent agenda</button></div>}
 {!chore&&(!e.id||initial.visibility)&&<label>Who can see this?<select value={visibility} onChange={v=>scope(v.target.value)}>
 <option value="parents">Parents only</option><option value="busy">Show only Busy on the board</option>{!e.id&&<option value="family">Whole family</option>}</select></label>}
 {locked&&<p>Details stay in the PIN-protected Parent agenda. One-time event without shared alerts.{visibility==='busy'?' Everyone sees the time only.':''}</p>}
 {!scan&&msg&&<p role="alert">{msg}</p>}
 {field('title',chore?'Chore name':'Title')}
 <div className="pair">{field('date','Date','date')}<label>Assign to<select value={e.p} onChange={v=>patch({p:+v.target.value})}>{!names[e.p]&&<option value={e.p}>Unassigned</option>}{names.map((n,i)=>n&&<option key={i} value={i}>{n}</option>)}</select></label></div>
 <div className="pair">{field('start','Starts','time')}{chore?<label>Routine<select value={e.phase} onChange={v=>patch({phase:v.target.value})}>{phases.map(p=><option key={p}>{p}</option>)}</select></label>:field('end','Ends','time')}</div>
 {!chore&&field('location','Location','text',false)}
 {!locked&&<><div className="pair"><label>Repeat<select value={e.repeat} onChange={v=>patch({repeat:v.target.value})}>{['Once','Daily','Weekdays','Weekly','Monthly'].map(r=><option key={r}>{r}</option>)}</select></label>
 <label>Reminder<select value={e.reminder} onChange={v=>patch({reminder:+v.target.value})}><option value="0">None</option><option value="15">15 mins before</option><option value="60">1 hour before</option><option value="1440">1 day before</option></select></label></div>
 {!!e.reminder&&<p>In-app while open. Enable email delivery under Sync.</p>}</>}
 {e.id&&initial.repeat!=='Once'&&<p>Changes apply to the entire series.</p>}
 {!chore&&e.end&&e.start>=e.end&&<p>End time must be later on the same day.</p>}
 <div className="flex gap-3">{e.id&&<button type="button" className="danger" disabled={busy} onClick={()=>{if(!locked)return remove(e);if(confirm("Delete this private appointment?")){wait(true);api("deleteAppointment",{id:e.id}).then(()=>tools("Parent agenda")).catch(err=>report(err.message)).finally(()=>wait(false))}}}><Trash2 size={18}/>Delete</button>}<button className="solid flex-1" disabled={busy||(!e.id&&!names[e.p])||!e.title.trim()||!chore&&e.start>=e.end}>{e.id?'Save changes':locked?'Save to parent agenda':chore?'Add chore':scan?'Confirm & add event':'Add event'}</button></div></form>
}
async function resize(file,n){
 const img=new Image(),url=URL.createObjectURL(file)
 try{img.src=url;await img.decode();const canvas=document.createElement('canvas'),s=Math.min(1,n/Math.max(img.width,img.height))
 canvas.width=Math.round(img.width*s);canvas.height=Math.round(img.height*s);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
 return canvas.toDataURL('image/jpeg',.86)}finally{URL.revokeObjectURL(url)}
}
function PhotoSettings({photos,start,db,change}){
 const [err,error]=S(''),[busy,wait]=S(false)
 async function upload(files){
  if(!files.length)return
  if(files.length+db.photos.length>30)return error('Choose up to 30 family photos in total.')
  wait(true);error('')
  const paths=[]
  try{
   for(const file of files){
    const blob=await (await fetch(await resize(file,1600))).blob(),path=uid()+'.jpg'
    const res=await bucket().upload(path,blob,{contentType:'image/jpeg',cacheControl:'300'})
    if(res.error)throw res.error
    paths.push(path)
   }
   if(!await change({photos:[...db.photos,...paths]}))throw Error()
  }catch{if(paths.length)await bucket().remove(paths);error('Could not save. Check your parent lock, connection and storage.')}
  finally{wait(false)}
 }
 async function remove(i){
  if(!confirm('Remove this photo from all devices?'))return
  wait(true)
  try{
   if(await change({photos:db.photos.filter((_,j)=>j!==i)})){
    const res=await bucket().remove([db.photos[i]])
    if(res.error||!res.data?.length)error('Removed from the slideshow. Check Storage in Supabase to confirm file deletion.')
   }
  }finally{wait(false)}
 }
 return <div className="stack"><p>Choose family photos for the idle screen. Photos are shared with signed-in family devices. Up to 30 images.</p>
 <div className="grid grid-cols-3 gap-2">{photos.map((src,i)=><button key={i} className="relative" aria-label={`Remove family photo ${i+1}`} disabled={busy} onClick={()=>remove(i)}><img alt={`Family photo ${i+1}`} className="aspect-square object-cover w-full rounded-xl" src={src}/><X className="absolute top-1 right-1 bg-white rounded-full"/></button>)}</div>
 <label className="borderbtn"><ImagePlus/>Add photos<input hidden type="file" multiple accept="image/*" disabled={busy} onChange={e=>{upload(Array.from(e.target.files));e.target.value=''}}/></label>
 {busy&&<p>Updating photos…</p>}{err&&<p>{err}</p>}<label>Start screensaver after<select value={db.idle} onChange={e=>change({idle:+e.target.value})}><option value="0">Never</option>{[1,5,10,30].map(n=><option key={n} value={n}>{n} min</option>)}</select></label>
 <button className="solid" onClick={start}><Play size={18}/>Preview screensaver</button></div>
}
const protectedPages=['Photos','Sync','Settings']
const pages=[...views,'Routines','Lists',...protectedPages]
function readRoute(){
 const [page,stamp]=location.hash.slice(1).split('/')
 const name=pages.find(n=>n.toLowerCase()===page)
 const d=stamp||new URLSearchParams(location.search).get('day')
 return {name:name||(innerWidth<768?'Agenda':'Month'),day:d&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&key(date(d))===d?date(d):today()}
}
function App({editError,embedded,external,db:source,failures,retry,change:write,revision,control,editing,askPin,signOut,connection}){
 const [now,tick]=S(today),[focus,day]=S(()=>readRoute().day),[width,resizeWindow]=S(innerWidth),[view,choose]=S(()=>protectedPages.includes(readRoute().name)?'Month':readRoute().name),[hidden,filter]=S([]),[modal,setModal]=S(''),[draft,edit]=S({}),[idle,sleep]=S(false),[slide,next]=S(0),[kiosk,full]=S(false),[toast,notify]=S(''),[alert,remind]=S(''),last=R(Date.now()),previousDate=R(key(now)),sent=R(new Set())
 const [errands,setErrands]=S({})
 const [boardNames,setBoardNames]=S(null)
 const [pendingErrands,setPendingErrands]=S(null)
 const listsOpen=view==='Lists'
 E(()=>{
   if(embedded||location.origin!=='https://calendar.myfamilystar.com')return
   let request
   async function sync(){
     if(document.hidden)return
     request?.abort()
     const controller=request=new AbortController()
     try{
       const suffix=listsOpen?'?view=lists':''
       const res=await fetch(boardUrl+'/api/calendar-profiles'+suffix,{credentials:'include',cache:'no-store',redirect:'error',signal:controller.signal})
       const data=res.ok?parseCompanion(await res.json()):null
       if(controller.signal.aborted)return
       setBoardNames(data?.profiles??null)
       setPendingErrands(data?.errands??null)
     }catch{
       if(!controller.signal.aborted){setBoardNames(null);setPendingErrands(null)}
     }
   }
   sync()
   const timer=setInterval(sync,60000)
   document.addEventListener('visibilitychange',sync)
   window.addEventListener('focus',sync)
   return()=>{request?.abort();clearInterval(timer);document.removeEventListener('visibilitychange',sync);window.removeEventListener('focus',sync)}
 },[embedded,listsOpen])
 const [drawer,toggleDrawer]=S(false),[collapsed,collapse]=S(false),[listName,typeList]=S('')
 const routeBusy=R(false),latestRevision=R(revision)
 latestRevision.current=revision
 const mobile=width<768, compact=width<1024
 E(()=>{
   if(!embedded)return
   function receive(e){
     if(fromBoard(e)&&e.data?.type==='errand-counts'){
       setErrands(e.data.counts||{})
       const data=parseCompanion(e.data)
       if(data){setBoardNames(data.profiles);setPendingErrands(data.errands)}
     }
   }
   window.addEventListener('message',receive)
   sendBoard({type:'calendar-day',day:key(focus)})
   return()=>window.removeEventListener('message',receive)
 },[embedded,key(focus)])
 E(()=>{const result=new URLSearchParams(location.search).get('google')

 if(result){history.replaceState(null,'',location.pathname);notify(result==='connected'?'Google connected. Check Sync for updates.':'Google connection failed. Check consent and redirect URI.')}},[])
 const pictures=usePictures(source.photos),photos=pictures.filter(Boolean),draftRevision=R(revision)
 async function show(name){
 if(!editing&&['Parent agenda','Import notice','Review invitation','Private appointment','Settings','Sync','Photos','Edit event','Edit chore'].includes(name)&&!await askPin())return
 draftRevision.current=revision;setModal(name)
 }
 const close=()=>{setModal('');edit({});typeList('')}
 E(()=>{
   let mounted=true
   async function navigate(){
     const next=readRoute()
     toggleDrawer(false)
     close()
     day(next.day)
     if(protectedPages.includes(next.name)){
       routeBusy.current=true
       const ok=await askPin()
       routeBusy.current=false
       if(!mounted||readRoute().name!==next.name)return
       if(ok){draftRevision.current=latestRevision.current;setModal(next.name)}
       else history.replaceState(null,'',location.pathname+location.search+'#month/'+key(next.day))
     }else choose(next.name)
   }
   if(protectedPages.includes(readRoute().name))navigate()
   window.addEventListener('popstate',navigate)
   return()=>{mounted=false;window.removeEventListener('popstate',navigate)}
 },[])
 const destination=protectedPages.includes(modal)?modal:view
 E(()=>{
   if(routeBusy.current)return
   const hash='#'+destination.toLowerCase()+'/'+key(focus)
   if(location.hash!==hash)history[location.hash?'pushState':'replaceState'](null,'',location.pathname+location.search+hash)
 },[destination,key(focus)])
 function review(entry={}){
 edit({title:'',date:key(focus),start:'',end:'',location:'',p:db.names.findIndex(Boolean),repeat:'Once',reminder:0,visibility:'parents',...entry})
 show(entry.id?'Private appointment':'Review invitation')
 }
 const change=async obj=>{
 const ok=await write(obj,modal?draftRevision.current:revision)
 if(ok&&modal&&!obj.done)draftRevision.current++
 return ok
 }
 // Append only the anonymous slot through the normal revision-checked save.
 // Board names remain session-only and old person indices stay untouched.
 const missing=missingBoardSlot(source.names,boardNames)
 const addingSlot=R(false)
 const [slotAttempt,finishSlot]=S(0)
 const failedSlot=R(null)
 E(()=>{
   if(!missing||modal||addingSlot.current)return
   if(failedSlot.current===missing || document.hidden)return
   addingSlot.current=true
   failedSlot.current=missing
   write({addPerson:missing},revision).finally(()=>{
     addingSlot.current=false
     finishSlot(n=>n+1)
   })
 },[missing,revision,modal,slotAttempt,boardNames])
 E(()=>{
   if(!missing)return
   const timer=setInterval(()=>{
     if(!addingSlot.current){failedSlot.current=null;finishSlot(n=>n+1)}
   },30000)
   return ()=>clearInterval(timer)
 },[missing])
 const labels=roster(source.names,boardNames)
 const db={...source,names:labels}
 const members=labels.map((_,i)=>i).filter(i=>labels[i])
 const people=members.filter(i=>!hidden.includes(i))
 const combined=React.useMemo(()=>displayedEvents(source.events,external),[source.events,external])
 const events=combined.filter(e=>e.busy||people.includes(e.p)||(!labels[e.p]&&(!isSlot(source.names[e.p])||(!boardNames&&!embedded))))
 E(()=>{if(!editing){close();sleep(false)}},[editing])
 E(()=>{if(toast){let id=setTimeout(()=>notify(''),3800);return()=>clearTimeout(id)}},[toast])
 E(()=>{
 const wake=()=>{last.current=Date.now()},size=()=>resizeWindow(innerWidth),screen=()=>full(!!document.fullscreenElement)
 let t=setInterval(()=>tick(today()),1000)
 const pairs=[['resize',size],['pointerdown',wake],['keydown',wake],['scroll',wake],['fullscreenchange',screen]]
 pairs.forEach(([n,f])=>window.addEventListener(n,f,true))
 return()=>{clearInterval(t);pairs.forEach(([n,f])=>window.removeEventListener(n,f,true))}},[])
 E(()=>{if(!modal&&!editing&&db.idle&&photos.length&&Date.now()-last.current>db.idle*60000)sleep(true)
 if(key(now)!==previousDate.current){if(key(focus)===previousDate.current)day(now);previousDate.current=key(now)}
 },[now])
 E(()=>{if(!idle)return;const id=setInterval(()=>next(x=>x+1),10000);return()=>clearInterval(id)},[idle])
 E(()=>{let due=[]
 for(let e of combined.filter(x=>x.reminder&&(!isSlot(source.names[x.p])||labels[x.p]))){let d=new Date(now.getTime()+e.reminder*60000),id=e.id+key(d)+e.start
 if(occurs(e,d)&&e.start===time(d.getHours()+d.getMinutes()/60)&&!sent.current.has(id)){due.push(e.title+' · '+short(d)+' at '+clock(hr(e.start)));sent.current.add(id)}}
 if(due.length){remind(due.join(' • '));sleep(false);last.current=Date.now()}
 },[Math.floor(now.getTime()/60000),combined,boardNames])
 const calendar=views.includes(view),span=view==='Week'?(mobile?7:width<1020?3:7):1
 const days=dayList(span===7?sunday(focus):focus,span)
 function go(d){day(d);choose('Day')}
 function shift(n){day(view==='Agenda'?new Date(focus.getFullYear(),focus.getMonth()+n,1):view==='Month'?new Date(focus.getFullYear(),focus.getMonth()+n,1):plus(focus,span*n))}
 function open(e,d=focus,h=9,p=people.find(i=>db.names[i])??db.names.findIndex(Boolean),phase=view==='Routines'?'Morning':'',scan=false){
 if(!e&&p<0){show('People');return}
 if(e)day(d)
 if(e&&(!editing||e.busy)){edit(e);show("Details");return}
 if(e?.feed){edit(e);show('Imported event');return}
 edit(e||{date:key(d),start:time(h),end:time(Math.min(23+59/60,h+1)),p,title:'',phase,repeat:phase?'Daily':'Once',reminder:0})
 show(scan?'Scan photo':e?.id?(e.phase?'Edit chore':'Edit event'):'Add new')
 }
 async function save(e){if(!await change(e.id?{events:db.events.map(x=>x.id===e.id?e:x)}:{addEvent:Object.fromEntries(Object.entries(e).filter(([k])=>['title','p','date','start','end','location','phase','repeat','reminder','icon'].includes(k)))}))return;filter(hidden.filter(i=>i!==e.p));day(date(e.id&&e.date===draft.date&&occurs(e,focus)?key(focus):e.date));choose(e.phase?'Routines':calendar?view:'Day');close();notify(e.id?'Changes saved':e.phase?'Chore added':'Event added')}
 function toggle(i){filter(hidden.includes(i)?hidden.filter(x=>x!==i):[...hidden,i])}
 function tab(n){toggleDrawer(false);if(n==='Calendar')choose(mobile?'Agenda':'Month');else if(['Routines','Lists'].includes(n))choose(n);else show(n)}
 async function kioskMode(){if(kiosk){full(false);if(document.fullscreenElement)await document.exitFullscreen();return}
 full(true);try{await document.documentElement.requestFullscreen()}catch{notify('Expanded view · Browser full screen unavailable')}}
 const add=()=>view==='Lists'?show('New list'):open(null)
 const timeLive=now.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
 let title=view==='Day'?longDate(focus):view==='Lists'?'Family lists':view==='Routines'?'Routines':span===7&&days[0].getMonth()!==days[6].getMonth()?fmt(days[0],{month:'short',year:days[0].getFullYear()!==days[6].getFullYear()?'numeric':undefined})+' – '+fmt(days[6],{month:'short',year:'numeric'}):month(focus)
 const health=<details className="health" key={failures>=2?'warning':'normal'} open={failures>=2||undefined}><summary aria-label={'Connection: '+connection} title={connection}><i data-good={connection==='Live'||connection==='Refresh mode'}/></summary><div role="status">{connection==='Refresh mode'?'Checking every 30 seconds':connection}<button className="borderbtn" onClick={retry}>Retry now</button></div></details>
 const actions=<>{control}<button className="square" aria-label={kiosk?'Exit full screen calendar':'Open calendar full screen'} onClick={kioskMode}>{kiosk?<Minimize/>:<Maximize size={21}/>}</button><button aria-label="Scan photo to create an event" className="borderbtn scan" onClick={()=>open(null,focus,9,people.find(i=>db.names[i])??db.names.findIndex(Boolean),'',true)}><ScanLine size={21}/><span>Scan photo</span></button><button className="solid add" onClick={add} aria-label={view==='Lists'?'Create a list':view==='Routines'?'Create a chore':'Create an event'}><Plus size={24}/> <span>Create</span></button></>
 const back=embedded?<button type="button" className="link board-return" onClick={()=>sendBoard('calendar-close')}><ChevronLeft size={18}/>Back to Star Board</button>:<a className="link board-return" href={boardUrl}><ChevronLeft size={18}/>Back to Star Board</a>
 const sidebar=<aside className="left-panel">
 {back}
 {missing&&<small role="status">Syncing family profiles…</small>}
 {(compact||calendar)&&<Mini {...{focus,day:d=>{day(d);toggleDrawer(false)},now}}/>}
 <div className="people-head"><strong>{view==='Routines'?'Show people':'Family calendars'}</strong><button className="borderbtn" onClick={()=>{toggleDrawer(false);show('People')}}><UserRoundPlus size={18}/>Manage people</button></div>
 {!embedded&&!boardNames&&source.names.some(isSlot)&&<a className="link" href="https://app.myfamilystar.com/open-calendar">Connect family board</a>}
 <div id="calendar-people" className="filters">{members.map(i=><button key={i} aria-pressed={!hidden.includes(i)} className={'p'+i%5} onClick={()=>toggle(i)}>{face(i,labels[i])}<b>{labels[i]}</b><span>{!hidden.includes(i)&&<Check size={14} strokeWidth={3.4}/>}</span></button>)}</div>
 {hidden.length>0&&<button className="link" onClick={()=>filter([])}>Show all</button>}</aside>
 const navigation=nav.map((n,i)=>{
   const I=icons[i],selected=protectedPages.includes(modal)?n===modal:(calendar&&i===0)||view===n
   return <button key={n} aria-current={selected?'page':undefined} className={(selected?'sel ':'')+(i===4?'push':'')} onClick={()=>tab(n)}><I/>{n}{i>=3&&<LockKeyhole aria-label="Parent PIN" size={15}/>}</button>
 })
 const scan=()=>open(null,focus,9,people[0]??db.names.findIndex(Boolean),'',true)
 const modes=calendar&&<div className="seg modes" role="group" aria-label="Calendar view">{(mobile?['Agenda','Day','Month']:views).map(t=><button key={t} aria-pressed={t===view} onClick={()=>choose(t)} className={t===view?'on':''}>{t==='Week'&&!mobile&&width<1020?'3 days':t}</button>)}</div>
 const familyMenu=<details className="family-menu"><summary>{db.name}<ChevronDown size={18}/></summary>
 <div onClick={e=>{e.currentTarget.parentElement.open=false;toggleDrawer(false)}}>
 <button onClick={()=>show('People')}>Manage people</button>
 <button onClick={()=>show('Settings')}><LockKeyhole size={16}/> Settings</button>
 {embedded?back:<button onClick={signOut}>Sign out</button>}</div></details>
 return <div className={'app '+(kiosk?'kiosk':'')}>
 <a className="skip-cal" href="#work" onClick={e=>{e.preventDefault();document.getElementById('work').focus()}}>Skip to main content</a>
 {!compact&&<nav aria-label="Family tools"><img src="/icon.svg" alt="My Family Star calendar" width="46"/>{navigation}</nav>}
 {compact&&drawer&&<div className="drawer"><Modal title="My family" close={()=>toggleDrawer(false)}>
 {familyMenu}<div className="drawer-grid">{navigation}</div>
 <div className="drawer-grid"><button onClick={()=>{toggleDrawer(false);scan()}}><ScanLine/>Scan photo</button><button onClick={()=>{toggleDrawer(false);show('Search')}}><Search/>Search</button>{control}<button onClick={kioskMode}>{kiosk?'Exit full screen':'Full screen'}</button><Weather/></div>
 {sidebar}</Modal></div>}
 <main><header className="calendar-head">
 <button className="square" aria-label={(compact?drawer:!collapsed)?'Close calendar sidebar':'Open calendar sidebar'} aria-expanded={compact?drawer:!collapsed} onClick={()=>compact?toggleDrawer(true):collapse(!collapsed)}><Menu/></button>
 {!mobile&&familyMenu}
 {view!=='Lists'&&<><button className="borderbtn today" onClick={()=>day(today())}>Today</button>
 <div className="arrows"><button aria-label={'Previous '+((view==='Month'||view==='Agenda')?'month':view==='Week'?(span===7?'week':'3 days'):'day')} onClick={()=>shift(-1)}><ChevronLeft/></button><button aria-label={'Next '+((view==='Month'||view==='Agenda')?'month':view==='Week'?(span===7?'week':'3 days'):'day')} onClick={()=>shift(1)}><ChevronRight/></button></div></>}
 <h1>{mobile&&view!=='Lists'?<button className="pick-date" onClick={()=>show('Choose date')}>{view==='Routines'?short(focus):month(focus)}<ChevronDown size={16}/></button>:view==='Routines'?short(focus)+' · Routines':title}</h1>
 {health}
 {!mobile&&<><button className="square" aria-label="Search" onClick={()=>show('Search')}><Search size={20}/></button><Weather/><div className="actions">{actions}</div></>}
 {mobile&&<button aria-label={view==='Lists'?'New list':'Create'} className="solid mobile-add" onClick={add}><Plus size={28}/></button>}
 </header>
 <div className="content">
 {modes}
 {mobile&&view==='Day'&&<h2 className="date-caption">{longDate(focus)}</h2>}
 <div className={calendar&&!compact&&!collapsed?'calendar-layout':''}>
 {!compact&&!collapsed&&view!=='Lists'&&sidebar}
 <div className="calendar-work" id="work" tabIndex={-1}>
 {view==='Lists'&&<details className="family-errands" open>
   <summary><ShoppingBasket size={20}/>Family errands {pendingErrands&&<small>{pendingErrands.length}</small>}</summary>
   {pendingErrands===null?<p>{embedded?'Connecting to Star Board…':<a className="link" href={boardUrl+'/open-calendar'}>Connect Star Board to see errands</a>}</p>:
    pendingErrands.length===0?<p>No pending errands.</p>:
    <ul>{[...pendingErrands].sort((a,b)=>(a.day||'z').localeCompare(b.day||'z')).map((item,i)=><li key={i}>
      <strong>{item.title}</strong><span>{item.kind}{item.store?' · '+item.store:''}</span>
      {item.day&&<time dateTime={item.day}>{fmt(date(item.day),{month:'short',day:'numeric',year:'numeric'})}</time>}
    </li>)}</ul>}
   {embedded&&<button className="borderbtn" onClick={()=>sendBoard('calendar-errands')}>Manage in Parent tools</button>}
 </details>}
 {view==='Lists'?<Lists db={db} change={change} add={add}/>:!people.length&&(members.length||view==='Routines')?<p role="status">Select a family member to view their schedule.</p>:view==='Agenda'?<Upcoming key={key(focus)} {...{events,focus,now,open,go}}/>:view==='Month'?<Month mobile={mobile} {...{events,focus,go,now,errands,open,day}}/>:view==='Routines'?<Chores {...{db,change,events,people,focus,open}}/>:mobile&&view==='Week'?<div className="stack">{dayList(sunday(focus),7).map(d=><section className="agenda" key={key(d)}><button onClick={()=>go(d)}>{fmt(d,{weekday:'long',month:'short',day:'numeric'})}<ErrandDot count={errands[key(d)]}/></button>{forDay(events,d).map(e=><button className={'p'+(e.busy?'busy':e.p%5)} key={e.id} onClick={()=>open(e,d)}>{e.icon} {e.title} · {when(e)}</button>)}</section>)}</div>:<Schedule {...{events,days,open,go,now,errands}} mode={view}/>}
 </div></div></div></main>
 {modal&&<Modal key={modal} title={modal==='People'?'Manage people':modal==='Sync'?'Calendar sync':modal==='Photos'?'Family photos':modal} close={close}>
 {editError&&<p role="alert">{editError}</p>}
 {modal==='Choose date'?<Mini {...{focus,now}} day={d=>{day(d);close()}}/>:modal==='People'?<People raw={source.names} {...{db,change,close,askPin}}/>:modal==='Search'?<FindEvent focus={focus} names={db.names} events={combined.filter(e=>!isSlot(source.names[e.p])||labels[e.p])} visit={(e,d)=>{filter(hidden.filter(i=>i!==e.p));day(d);choose(e.phase?'Routines':'Day');close()}}/>:modal==='Parent agenda'?<Agenda edit={review} create={()=>review()}/>:modal==='Import notice'?<Invitation review={review}/>:modal==='Settings'?<form className="stack" onSubmit={e=>{e.preventDefault();let f=new FormData(e.target);change({name:f.get('family').trim()||db.name});close()}}>
 <label>Family name<input name="family" maxLength={25} required defaultValue={db.name}/></label>
 <button type="button" className="borderbtn" onClick={()=>show('People')}>Manage people</button>
 <button className="solid">Save names</button><button type="button" className="borderbtn" onClick={()=>show('Add to Home Screen')}><Download size={18}/>Add to Home Screen</button>
 <p>Family access · {connection}. Edits lock five minutes after entering the PIN. Kids can check today’s chores, based on Salem time.</p><button type="button" className="borderbtn" onClick={signOut}>{embedded?'Close calendar':'Sign out on this device'}</button>
 <p>Avataaars by Pablo Stanley via DiceBear. Weather by Open-Meteo.</p></form>:modal==='Add to Home Screen'?<div className="stack">{promptInstall&&<button className="solid" onClick={async()=>{await promptInstall.prompt();promptInstall=null;close()}}>Install calendar</button>}<p><b>Android or Samsung</b><br/>Open the browser menu ⋮ or ☰ and choose Add to Home screen or Install app, if available.</p><p><b>iPhone or iPad</b><br/>Open in Safari, tap Share, then Add to Home Screen.</p><p><b>Family Hub</b><br/>If installation isn’t available, bookmark this page. Use the expand icon for kiosk view.</p></div>:modal==='New list'?<form className="stack" onSubmit={async e=>{e.preventDefault();let title=e.currentTarget.elements.namedItem('title').value.trim();if(title&&await change({addList:title}))close()}}><label>List name<input name="title" value={listName} onChange={e=>typeList(e.target.value)} required/></label><button disabled={!listName.trim()} className="solid">Create list</button></form>:modal==='Photos'?<PhotoSettings {...{photos:pictures,db,change}} start={()=>{sleep(true);close()}}/>:modal==='Sync'?<Connections db={db} tools={show}/>:modal==='Details'?<div className="stack"><h3>{draft.title}</h3><p>{longDate(focus)}</p><p>{draft.busy?"Busy":(db.names[draft.p]||'Unassigned')} · {when(draft)} {!draft.allDay&&draft.end&&'– '+clock(hr(draft.end))}</p><p>{draft.location}</p>{!draft.busy&&!draft.feed&&<button className="solid" onClick={()=>show(draft.phase?'Edit chore':'Edit event')}>Edit or delete</button>}<button className="link" onClick={close}>Done</button></div>:modal==='Imported event'?<div className="stack"><h3>{draft.title}</h3><p>{short(date(draft.date))} · {when(draft)}{!draft.allDay&&' – '+clock(hr(draft.end))}</p><p>{draft.location}</p><p>Read-only · {db.feeds.find(f=>f.id===draft.feed)?.name||'Synced calendar'}</p></div>:<Editor askPin={askPin} tools={show} initial={draft} scan={modal==='Scan photo'} names={db.names} save={save} remove={e=>{if(confirm('Delete '+e.title+(e.repeat!=='Once'?' and all repeats':'')+'?')){change({events:db.events.filter(x=>x.id!==e.id)});close()}}}/>}</Modal>}
 {(alert||toast)&&<button role="status" className="toast" onClick={()=>{remind('');notify('')}}>{alert&&<Bell/>}{alert||toast}<X size={18}/></button>}
 {idle&&<button className="saver" onClick={()=>{last.current=Date.now();sleep(false)}}>{photos.length?<img src={photos[slide%photos.length]} alt={`Family slideshow photo ${slide%photos.length+1} of ${photos.length}`}/>:<div className="flex">{db.names.map((n,i)=>n&&<div key={i}>{face(i)}</div>)}</div>}<strong>{timeLive}</strong>{fmt(now,{dateStyle:'full'})}<small>Tap to return</small></button>}
 </div>
}
createRoot(document.getElementById('root')).render(<CloudLogin App={App}/>)

