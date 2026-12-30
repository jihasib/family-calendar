import React,{useState as S,useEffect as E,useRef as R} from 'react'
import {createClient} from '@supabase/supabase-js'
import {sample} from './model'
import {LockKeyhole,LockKeyholeOpen} from 'lucide-react'
import {project as url,publishable as pk} from './project.js'
export async function api(action,opts={}){
 const {data}=await client.auth.getSession()
 if(!data.session||!token)throw Error('Unlock Parent first.')
 const res=await fetch('/api/family',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token,'x-family-unlock':token},body:JSON.stringify({action,...opts})})
 const payload=await res.json().catch(()=>({error:'Server unavailable. Check the Vercel deployment.'}))
 if(!res.ok||payload.error)throw Error(payload.error||'Please try again.')
 return payload
}
let token='',client
if(/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)&&pk?.startsWith('sb_publishable_')){
 client=createClient(url,pk,{auth:{detectSessionInUrl:false}})
}
const frame=children=><div className="gate"><section className="stack"><img width="54" alt="" src="/icon.svg"/>{children}</section></div>
export function Cloud({App}){
 const [user,login]=S(undefined),[error,warn]=S(''),[busy,wait]=S(false)
 E(()=>{if(!client)return
 const {data}=client.auth.onAuthStateChange((event,session)=>{if(!session)token='';login(session?.user?.id||null)})
 return()=>data.subscription.unsubscribe()},[])
 if(!client)return frame(<><h2>Connect your calendar</h2><p>Add your Supabase project URL and publishable key in Vercel, then redeploy. See the setup guide.</p></>)
 if(user===undefined)return frame(<p>Opening your calendar…</p>)
 if(user)return <Shared App={App} key={user}/>
 return frame(<form className="stack" onSubmit={async e=>{
 e.preventDefault();wait(true);warn('')
 try{const data=new FormData(e.target),{error}=await client.auth.signInWithPassword({email:data.get('email').trim(),password:data.get('password')});if(error)warn('Could not sign in. Check your family email, password and connection.')}catch{warn('Could not connect.')}finally{wait(false)}
 }}><h2>Family calendar</h2><p>Sign in with your family account.</p>
 <label>Email<input name="email" type="email" autoComplete="username" required/></label>
 <label>Password<input name="password" type="password" autoComplete="current-password" required/></label>
 {error&&<p role="alert">{error}</p>}<button className="solid" disabled={busy}>{busy?'Signing in…':'Sign in'}</button>
 <p><a href="https://www.myfamilystar.com/privacy">Privacy Policy</a> · <a href="https://www.myfamilystar.com/terms">Terms of Service</a></p></form>)
}
async function signOut(){
 token='';await client.rpc('family_lock');await client.auth.signOut({scope:'local'})
}
function Pin({setup,cancel,unlock}){
 const [error,warn]=S(''),[busy,wait]=S(false)
 async function submit(e){
 e.preventDefault();const f=new FormData(e.target),code=f.get('pin')
 if(setup&&code!==f.get('confirm'))return warn('Your PINs do not match.')
 wait(true);warn('')
 let plan=null
 if(setup){const {done,...data}=sample(new Date());plan={...data,photos:[]}
 if(!f.get('demo'))Object.assign(plan,{events:[],lists:[]})}
 try{
 const {data,error}=await client.rpc('family_unlock',{code,initial_plan:plan})
 if(error)warn('Cannot reach the family account. Check your connection.')
 else if(data==='wait')warn('Too many attempts. Wait five minutes.')
 else if(!/^[a-f0-9]{64}$/.test(data))warn('Incorrect PIN. Please try again.')
 else {token=data;unlock()}
 }finally{wait(false)}
 }
 return <form className="stack" onSubmit={submit}><h2>{setup?'Set parent PIN':'Parent controls'}</h2>
 <p>{setup?'First setup only. Choose a private PIN before sharing this device.':'Enter your PIN to enable editing for five minutes on this device.'}</p>
 <label>Parent PIN · 6 to 8 digits<input required name="pin" type="password" inputMode="numeric" maxLength={8} pattern="[0-9]{6,8}" autoComplete="off"/></label>
 {setup&&<><label>Confirm PIN<input required type="password" name="confirm" inputMode="numeric" autoComplete="off"/></label><label className="flex gap-3 items-center"><input type="checkbox" name="demo"/>Include sample events, chores and lists</label></>}
 {error&&<p role="alert">{error}</p>}
 <button className="solid" disabled={busy}>{busy?'Checking…':setup?'Create calendar':'Unlock'}</button>
 <button className="link" type="button" disabled={busy} onClick={setup?signOut:cancel}>{setup?'Sign out':'Cancel'}</button></form>
}
function Shared({App}){
 const [external,cacheEvents]=S([]),[row,update]=S(),[online,status]=S('Connecting'),[error,warn]=S(''),[editing,parent]=S(false),[ask,prompt]=S(false),[pending,setPending]=S(false)
 const writing=R(false),room=R(false),expires=R(0),latest=R(-1)
 const setRow=data=>{if(data&&data.seq>=latest.current){latest.current=data.seq;update(data)}}
 async function read(){
 const {data,error}=await client.from('family_board').select('*').eq('id',1).single()
 if(error){status('Retrying');return false}
 setRow(data);status(room.current?'Live':'Refresh mode');return true
 }
 function lock(){token='';expires.current=0;parent(false);prompt(false);client.rpc('family_lock').then(({error})=>{if(error)warn('Device locked locally. Server access expires within five minutes.')})}
 function unlock(){expires.current=Date.now()+295000;parent(true);prompt(false);read()}
 E(()=>{
 const channel=client.channel('family-board').on('postgres_changes',{event:'UPDATE',schema:'public',table:'family_board'},msg=>msg.new.plan?setRow(msg.new):read()).subscribe(s=>{room.current=s==='SUBSCRIBED';read()})
 read()
 let i=setInterval(async()=>{
 if(document.hidden)return
 const {data,error}=await client.from('family_board').select('seq').eq('id',1).single()
 if(error)status('Retrying')
 else if(data.seq>latest.current)read()
 else status(room.current?'Live':'Refresh mode')
 },30000)
 const visit=()=>{if(!document.hidden)read()}
 const offline=()=>status('Offline')
 window.addEventListener('online',read);window.addEventListener('offline',offline);document.addEventListener('visibilitychange',visit)
 return()=>{clearInterval(i);window.removeEventListener('online',read);window.removeEventListener('offline',offline);document.removeEventListener('visibilitychange',visit);client.removeChannel(channel)}
 },[])
 E(()=>{if(!editing)return
 const check=()=>{if(Date.now()>=expires.current)lock()}
 let t=setInterval(check,1000);document.addEventListener('visibilitychange',check)
 return()=>{clearInterval(t);document.removeEventListener('visibilitychange',check)}},[editing])
 async function write(changes,expected=row.revision){
 if(writing.current){warn('A save is in progress. Try again shortly.');return false}
 if(!changes.done&&!editing){prompt(true);return false}
 writing.current=true;setPending(true);warn('')
 try{
 const result=changes.done?await client.rpc('family_check',{...changes.done,unlock_token:token||null}):await client.rpc('family_save',{expected,changes,unlock_token:token})
 if(result.error)throw result.error
 if(!await read())warn('Saved. Waiting to refresh the screen.')
 return true
 }catch(e){
 if(e.message.includes('Parent lock'))lock()
 warn(e.message.includes('Board changed')?'Another device changed the calendar. Your edit was not saved. Reopen it and try again.':e.message.includes('Today only')?'Kids can check today’s chores only (Salem time).':'Could not confirm this change. Check the connection and parent lock, then refresh.')
 await read();return false
 }finally{writing.current=false;setPending(false)}
 }
 E(()=>{
 if(!row?.plan)return
 let active=true
 async function refresh(){
 const {data,error}=await client.from('calendar_cache').select('events')
 const slots=await client.from('calendar_private_entries').select('id,day,starts,ends')
 if(!active)return
 if(error||slots.error)warn('Some calendars could not refresh. Check your connection.')
 if(!error)cacheEvents([...data.flatMap(c=>c.events),...(slots.data||[]).map(x=>({
 id:'busy-'+x.id,date:x.day,start:x.starts.slice(0,5),end:x.ends.slice(0,5),title:'Busy',repeat:'Once',p:'busy',icon:'🔒',busy:true
 }))])
 }
 refresh();window.addEventListener('online',refresh)
 return()=>{active=false;window.removeEventListener('online',refresh)}
 },[row?.imports_seq,row?.plan!=null])
 if(!row)return frame(online==='Retrying'?<><h2>Calendar unavailable</h2><p>Check the internet connection, database setup and family login.</p><button className="solid" onClick={read}>Try again</button><button onClick={signOut}>Sign out</button></>:<p>Loading shared calendar…</p>)
 if(!row.plan)return frame(<Pin setup unlock={unlock}/>)
 const control=<button className="borderbtn gatebtn" onClick={editing?lock:()=>prompt(true)} aria-label={editing?'Lock now':'Parent unlock'}>{editing?<LockKeyholeOpen size={19}/>:<LockKeyhole size={19}/>}<span>{editing?'Lock now':'Parent'}</span></button>
 return <><App external={external} db={{...row.plan,done:row.done}} revision={row.revision} change={write} control={control} editing={editing} askPin={()=>prompt(true)} signOut={signOut} connection={pending?'Saving…':online}/>
 {error&&<button className="toast" style={{zIndex:22}} onClick={()=>warn('')}>{error} ×</button>}
 {ask&&<div className="gate popup"><section><Pin cancel={()=>prompt(false)} unlock={unlock}/></section></div>}</>
}
export const bucket=()=>client.storage.from('family-photos')
export function usePictures(names){
 const [photos,show]=S([]),cache=R(new Map())
 E(()=>()=>{for(const v of cache.current.values())URL.revokeObjectURL(v);cache.current.clear()},[])
 E(()=>{let active=true
 async function fetchAll(){
 for(let [path,v] of cache.current)if(!names.includes(path)){URL.revokeObjectURL(v);cache.current.delete(path)}
 show(names.map(n=>cache.current.get(n)))
 for(let path of names){
 if(cache.current.has(path))continue
 const {data}=await bucket().download(path)
 if(!active)return
 if(data){cache.current.set(path,URL.createObjectURL(data));show(names.map(n=>cache.current.get(n)))}
 }}
 fetchAll();window.addEventListener('online',fetchAll)
 return()=>{active=false;window.removeEventListener('online',fetchAll)}
 },[JSON.stringify(names)])
 return photos
}
