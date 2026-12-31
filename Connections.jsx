import React,{useEffect,useState} from 'react'
import {api} from './cloud.jsx'
export function Connections({db,tools}){
 const [data,set]=useState(null),[msg,report]=useState(''),[busy,wait]=useState(false),[kind,type]=useState('google')
 async function apply(action,opts={}){
 wait(true);report('')
 try{
 if(action!=='list'){
 const result=await api(action,opts)
 if(result.url){location.assign(result.url);return}
 }
 set(await api('list'))
 }catch(err){report(err.message)}
 finally{wait(false)}
 }
 useEffect(()=>{apply('list')},[])
 return <div className="stack">
 <div className="pair"><button className="borderbtn" onClick={()=>tools('Parent agenda')}>Parent agenda</button><button className="borderbtn" onClick={()=>tools('Import notice')}>Paste or .ics</button></div>
 <p>Google and subscribed feeds are shared with the whole board. For a private appointment, use Parent agenda or paste the notice.</p>
 {msg&&<p role="alert">{msg}</p>}
 {busy&&<p role="status">Checking connection…</p>}
 {!busy&&!data&&<button onClick={()=>apply('list')} className="borderbtn">Retry</button>}
 {data&&<fieldset disabled={busy} className="stack">
 <div className="flyer"><h3>{data.active?'Automatic sync on':'Automatic sync paused'}</h3>
 <p>Google every 15 minutes · Public feeds hourly</p>
 {data.last&&<p>Last check {new Date(data.last).toLocaleString()}</p>}
 <button className="link mx-auto" onClick={()=>apply(data.active?'stop':'start')}>{data.active?'Pause sync and emails':'Start automatic sync'}</button></div>
 {data.sources.map(s=><section className="source" key={s.id}><b>{s.label} · {db.names[s.person]||'Unassigned'}</b>
 <p>{s.problem||(s.synced?'Updated '+new Date(s.synced).toLocaleString():'Waiting for first sync')}</p>
 <div className="flex gap-5"><button className="link" onClick={()=>apply('refresh',{id:s.id})}>Refresh</button><button className="link" onClick={()=>{if(confirm('Remove this connection and its imported events?'))apply('remove',{id:s.id})}}>Disconnect</button></div></section>)}
 <form className="stack" onSubmit={e=>{e.preventDefault();const f=new FormData(e.target);apply(kind,{person:+f.get('person'),reminder:+f.get('reminder'),label:f.get('label'),url:f.get('url')?.trim().replace(/^webcal:/i,'https:')});}}>
 <div className="seg">{['google','ics'].map(k=><button key={k} type="button" className={kind===k?'on':''} onClick={()=>type(k)}>{k==='ics'?'School & sports':'Google'}</button>)}</div>
 <label>Calendar name<input required maxLength="80" name="label" placeholder={kind==='google'?'Mom’s calendar':'School or YMCA'}/></label>
 <div className="pair"><label>Assign to<select name="person">{db.names.map((n,i)=>n&&<option key={i} value={i}>{n}</option>)}</select></label>
 <label>Reminder<select name="reminder"><option value="0">None</option><option value="15">15 min</option><option value="60">1 hour</option><option value="1440">1 day</option></select></label></div>
 {kind==='ics'?<label>Public .ics link from your school, college or gym<input required type="url" name="url" placeholder="https://…/calendar.ics"/></label>:<p>{data.google?'Connect each consenting adult’s primary calendar separately. Event titles, times and locations will be visible to everyone on your board.':'Google requires the client ID and secret in Vercel.'}</p>}
 <p>Read-only · 30 days back and one year ahead. All-day events appear above timed events.</p>
 <button className="solid" disabled={kind==='google'&&!data.google}>{kind==='google'?'Connect Google account':'Add public feed'}</button></form>
 <p><a href="https://www.myfamilystar.com/privacy#google" target="_blank" rel="noopener noreferrer">How Google Calendar data is used and deleted</a></p>
 <h3>Email reminders</h3><p>{data.mailReady?'Send event titles and times to '+data.account+' via Resend. Automatic sync must be on.':'Set the Resend key and a verified sender in Vercel.'}</p>
 {data.issue&&<p>{data.issue}</p>}
 <button className="borderbtn" disabled={!data.mailReady&&!data.mail} onClick={()=>apply('email',{enable:!data.mail})}>{data.mail?'Turn off emails':'Enable email reminders'}</button>
 <p>AI scanning · {data.vision?'Key configured':'Local scanning only'}</p>
 </fieldset>}</div>
}
