import {SheetGrip} from "./SheetGrip.jsx"
import React,{useState as S,useEffect as E,useRef as R} from 'react'
import {createClient} from '@supabase/supabase-js'
import {sample} from './model'
import {LockKeyhole,LockKeyholeOpen} from 'lucide-react'
import {project as url,publishable as pk} from './project.js'
import {embedded,fromBoard,sendBoard} from './board-bridge.js'
let current='',waiting=null
function proof(){
 if(+current.split('.')[0]>Date.now()+10000)return Promise.resolve(current)
 if(waiting)return waiting
 waiting=new Promise((resolve,reject)=>{
  function finish(value){
   clearTimeout(timeout);window.removeEventListener('message',receive)
   if(!value){reject(Error('Reopen your dashboard to continue.'));return}
   current=value;resolve(value)
  }
  function receive(e){
   if(fromBoard(e)&&e.data?.type==='calendar-proof')finish(e.data.proof)
  }
  const timeout=setTimeout(()=>finish(''),10000)
  window.addEventListener('message',receive)
  sendBoard('calendar-request')
 }).finally(()=>{waiting=null})
 return waiting
}
async function relay(action,opts={}){
 const res=await fetch('/api/family',{method:'POST',headers:{'Content-Type':'application/json','x-board-proof':await proof(),'x-family-unlock':token},body:JSON.stringify({action,...opts})})
 if(!res.ok){current='';throw Error(res.status===403?'Unlock Parent or reopen your calendar.':'Refresh your board and try again.')}
 return res.json()
}
async function boardCall(operation,params){
 try{return await relay('board',{operation,params})}
 catch(error){return {error}}
}
const rpc=(name,params)=>embedded?boardCall(name.replace('family_',''),params):client.rpc(name,params)
const boardBucket={
 async download(path){
  try{
   const {url}=await relay('boardPhotos',{operation:'download',paths:[path]})
   const r=await fetch(url);return r.ok?{data:await r.blob()}:{error:true}
  }catch{return {error:true}}
 },
 async upload(path,blob){
  const photo=await new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=reject;f.readAsDataURL(blob)})
  return relay('boardPhotos',{operation:'upload',paths:[path],photo})
 },
 remove:paths=>relay('boardPhotos',{operation:'remove',paths})
}
export async function api(action,opts={}){
 if(embedded)return relay(action,opts)
 const {data}=await client.auth.getSession()
 if(!data.session||!token)throw Error('Unlock Parent first.')
 const res=await fetch('/api/family',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token,'x-family-unlock':token},body:JSON.stringify({action,...opts})})
 const payload=await res.json().catch(()=>({error:'Server unavailable. Check the Vercel deployment.'}))
 if(!res.ok||payload.error)throw Error(payload.error||'Please try again.')
 return payload
}
let token='',client
const isRecovery=()=>new URLSearchParams(location.hash.slice(1)).get('type')==='recovery'||/(?:^#|&)error(?:_code)?=/.test(location.hash)
const recovering=isRecovery()
window.addEventListener('hashchange',()=>{if(isRecovery())location.reload()})
if(!embedded&&/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)&&pk?.startsWith('sb_publishable_')){
 client=createClient(url,pk,{auth:recovering?{detectSessionInUrl:true,flowType:'implicit',persistSession:false,autoRefreshToken:false,storageKey:'calendar-recovery'}:{detectSessionInUrl:false,flowType:'implicit'}})
}
const loading=<div className="cal-skeleton" role="status" aria-label="Loading calendar"><div/>{Array.from({length:35},(_,i)=><i key={i}/>)}</div>
const frame=children=><div className="gate"><section className="stack"><img width="54" alt="" aria-hidden="true" src="/icon.svg"/>{children}</section></div>
function Recovery(){
 const [account,setAccount]=S(''),[status,setStatus]=S('loading'),[msg,warn]=S('')
 E(()=>{
   let active=true
   client.auth.getSession().then(({data})=>{
     history.replaceState(null,'','/')
     if(!active)return
     if(!data.session?.user?.email){setStatus('expired');return}
     setAccount(data.session.user.email)
     setStatus('ready')
   }).catch(()=>{history.replaceState(null,'','/');if(active)setStatus('expired')})
   return()=>{active=false}
 },[])
 if(status==='loading')return frame(<p>Checking reset link…</p>)
 if(status==='expired')return frame(<><h2>Reset link unavailable</h2><p>It may have expired or already been used. Request a new email and open the newest link.</p><button className="solid" onClick={()=>location.replace('/?forgot=1')}>Request another link</button></>)
 if(status==='done')return frame(<><h2>Password updated</h2><p>Sign in to the calendar with your new password. Your parent PIN stays the same.</p><button className="solid" onClick={()=>location.replace('/')}>Back to sign in</button></>)
 async function change(e){
   e.preventDefault()
   const form=new FormData(e.currentTarget),password=form.get('password')
   if(password.length<8||!/[0-9]/.test(password)||!/[\p{P}\p{S}]/u.test(password))return warn('Use at least 8 characters, one number and one special character.')
   if(password!==form.get('confirm'))return warn('The passwords don’t match.')
   setStatus('saving');warn('')
   try{
     const {error}=await client.auth.updateUser({password})
     if(error){
       if([401,403].includes(error.status)||error.name==='AuthSessionMissingError'){setStatus('expired');return}
       warn(error.code==='same_password'?'Choose a different password.':'Try a stronger password or request a fresh link.')
       setStatus('ready');return
     }
     await client.auth.signOut({scope:'global'}).catch(()=>{})
     setStatus('done')
   }catch{warn('Connection interrupted. Try signing in before requesting a new link.');setStatus('ready')}
 }
 return frame(<form className="stack" onSubmit={change}>
 <h2>New calendar password</h2><p style={{overflowWrap:'anywhere'}}>{account}</p>
 <p>Use at least 8 characters, one number and one special character.</p>
 <label>New password<input type="password" name="password" required minLength={8} autoComplete="new-password"/></label>
 <label>Confirm password<input type="password" name="confirm" required autoComplete="new-password"/></label>
 {msg&&<p role="alert">{msg}</p>}
 <button className="solid" disabled={status==='saving'}>{status==='saving'?'Saving…':'Save new password'}</button>
 <button type="button" className="link" disabled={status==='saving'} onClick={()=>location.replace('/')}>Cancel</button></form>)
}
function Forgot({email,back}){
 const [busy,wait]=S(false),[sent,done]=S(false),[msg,warn]=S('')
 async function send(e){
   e.preventDefault()
   const address=new FormData(e.currentTarget).get('email').trim()
   wait(true);warn('')
   try{
     const {error}=await client.auth.resetPasswordForEmail(address,{redirectTo:'https://calendar.myfamilystar.com/'})
     if(error){warn(error.status===429?'Too many requests. Wait before trying again.':'Unable to send a reset email. Try again later.');return}
     done(true)
   }catch{warn('Check your connection and try again.')}finally{wait(false)}
 }
 return frame(<form className="stack" onSubmit={send}>
 <h2>{sent?'Check your email':'Reset calendar password'}</h2>
 {sent?<p role="status">If that address has a calendar account, look for a password reset link in your inbox or spam folder. Open the newest link on your personal device.</p>:<>
 <p>Enter the email you use for the family calendar. Your parent PIN will stay the same.</p>
 <label>Email<input name="email" type="email" autoComplete="email" defaultValue={email} required/></label>
 {msg&&<p role="alert">{msg}</p>}
 <button className="solid" disabled={busy}>{busy?'Sending…':'Send reset link'}</button></>}
 <button className="link" type="button" disabled={busy} onClick={back}>Back to sign in</button></form>)
}
export function Cloud({App}){
 const [forgot,setForgot]=S(new URLSearchParams(location.search).get('forgot')==='1'),address=R('')
 const [user,login]=S(undefined),[error,warn]=S(''),[busy,wait]=S(false)
 E(()=>{if(!client||recovering)return
 const {data}=client.auth.onAuthStateChange((event,session)=>{if(!session)token='';login(session?.user?.id||null)})
 return()=>data.subscription.unsubscribe()},[])
 if(embedded)return <Shared App={App}/>
 if(!client)return frame(<><h2>Connect your calendar</h2><p>Add your Supabase project URL and publishable key in Vercel, then redeploy. See the setup guide.</p></>)
 if(recovering)return <Recovery/>
 if(forgot)return <Forgot email={address.current} back={()=>{history.replaceState(null,'',location.pathname);setForgot(false)}}/>
 if(user===undefined)return loading
 if(user)return <Shared App={App} key={user}/>
 return frame(<form className="stack" onSubmit={async e=>{
 e.preventDefault();wait(true);warn('')
 try{const data=new FormData(e.target),{error}=await client.auth.signInWithPassword({email:data.get('email').trim(),password:data.get('password')});if(error)warn('Could not sign in. Check your family email, password and connection.')}catch{warn('Could not connect.')}finally{wait(false)}
 }}><h2>Family calendar</h2>
 <p>Use your Star Board account. Your calendar opens inside the board, with the same parent controls.</p>
 <a className="solid" style={{display:'grid',placeItems:'center',minHeight:48}} href="https://app.myfamilystar.com/open-calendar">Continue with My Family Star</a>
 <a className="link" lang="es" style={{minHeight:44,display:'grid',placeItems:'center'}} href="https://app.myfamilystar.com/open-calendar?lang=es">Entrar con My Family Star</a>
 <details open={!!error}><summary style={{cursor:'pointer',minHeight:44}}>Previous calendar sign-in</summary>
 <label>Email<input name="email" type="email" autoComplete="username" defaultValue={address.current} required/></label>
 <label>Password<input name="password" type="password" autoComplete="current-password" required/></label>
 {error&&<p role="alert">{error}</p>}<button className="solid" disabled={busy}>{busy?'Signing in…':'Sign in'}</button>
 <button type="button" className="link" disabled={busy} onClick={e=>{address.current=e.currentTarget.form.elements.email.value;setForgot(true)}}>Forgot password?</button></details>
 <p><a href="https://www.myfamilystar.com/privacy" >Privacy Policy</a> · <a href="https://www.myfamilystar.com/terms">Terms of Service</a></p></form>)
}
async function signOut(){
 if(embedded){token='';sendBoard('calendar-close');return}
 token='';await rpc('family_lock');await client.auth.signOut({scope:'local'})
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
 const {data,error}=await rpc('family_unlock',{code,initial_plan:plan})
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
function PinDialog({cancel,unlock}){
 const ref=R()
 E(()=>{const d=ref.current;d.showModal();return()=>d.close()},[])
 return <dialog aria-label="Parent PIN" ref={ref} onCancel={cancel}><section><SheetGrip dismiss={cancel}/><Pin cancel={cancel} unlock={unlock}/></section></dialog>
}
function Shared({App}){
 const [failures,count]=S(0)
 const failed=()=>{count(n=>n+1);status(navigator.onLine?'Retrying':'Offline')}
 const resolver=R(null)
 function askPin(){
   if(token&&Date.now()<expires.current)return Promise.resolve(true)
   return new Promise(resolve=>{resolver.current=resolve;prompt(true)})
 }
 function finish(ok){resolver.current?.(ok);resolver.current=null;prompt(false)}

 const [external,cacheEvents]=S([]),[row,update]=S(),[online,status]=S('Connecting'),[error,warn]=S(''),[editing,parent]=S(false),[ask,prompt]=S(false),[pending,setPending]=S(false)
 const writing=R(false),room=R(false),expires=R(0),latest=R(-1)
 const setRow=data=>{if(data&&data.seq>=latest.current){latest.current=data.seq;update(data)}}
 async function read(){
 const {data,error}=embedded?await boardCall('read'):await client.from('family_board').select('*').eq('id',1).single()
 if(error||!data){if(embedded){token='';parent(false);update(null)}failed();return false}
 count(0)
 setRow(data);status(room.current?'Live':'Refresh mode');return true
 }
 function lock(){token='';expires.current=0;parent(false);prompt(false);rpc('family_lock').then(({error})=>{if(error)warn('Device locked locally. Server access expires within five minutes.')})}
 function unlock(){expires.current=Date.now()+295000;parent(true);prompt(false);read()}
 E(()=>{
 if(embedded){
 let live=true
 const check=()=>{if(live&&!document.hidden&&!writing.current)void read()}
 check()
 const timer=setInterval(check,30000)
 document.addEventListener('visibilitychange',check)
 return()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',check)}
 }
 const channel=client.channel('family-board').on('postgres_changes',{event:'UPDATE',schema:'public',table:'family_board'},msg=>msg.new.plan?setRow(msg.new):read()).subscribe(s=>{room.current=s==='SUBSCRIBED';read()})
 read()
 let i=setInterval(async()=>{
 if(document.hidden)return
 const {data,error}=await client.from('family_board').select('seq').eq('id',1).single()
 if(error)failed()
 else if(data.seq>latest.current)read()
 else {count(0);status(room.current?'Live':'Refresh mode')}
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
 const addition=['addEvent','addPerson','addList','addItem'].some(k=>Object.prototype.hasOwnProperty.call(changes,k))
 if(!changes.done&&!addition&&!await askPin())return false
 writing.current=true;setPending(true);warn('')
 try{
 const result=changes.done?await rpc('family_check',{...changes.done,unlock_token:token||null}):await rpc('family_save',{expected,changes,unlock_token:token})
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
 const imported=embedded?await boardCall('imports'):null
 const {data,error}=embedded?{data:imported.data?.sources.map(events=>({events})),error:imported.error}:await client.from('calendar_cache').select('events')
 const slots=embedded?{data:imported.data?.busy,error:imported.error}:await client.from('calendar_private_entries').select('id,day,starts,ends')
 if(!active)return
 if(error||slots.error)warn('Some calendars could not refresh. Check your connection.')
 if(!error)cacheEvents([...data.flatMap(c=>c.events),...(slots.data||[]).map(x=>({
 id:'busy-'+x.id,date:x.day,start:x.starts.slice(0,5),end:x.ends.slice(0,5),title:'Busy',repeat:'Once',p:'busy',icon:'🔒',busy:true
 }))])
 }
 refresh();window.addEventListener('online',refresh)
 return()=>{active=false;window.removeEventListener('online',refresh)}
 },[row?.imports_seq,row?.plan!=null])
 if(!row&&online!=='Retrying'&&online!=='Offline')return loading
 if(!row)return frame((online==='Retrying'||online==='Offline')?<><h2>Calendar unavailable</h2><p>Refresh your dashboard and try again.</p><button className="solid" onClick={read}>Try again</button><button onClick={signOut}>{embedded?'Close':'Sign out'}</button>{embedded&&<a href="https://calendar.myfamilystar.com/" target="_blank" rel="noopener noreferrer">Use separate calendar login</a>}</>:<p>Loading shared calendar…</p>)
 if(!row.plan)return frame(<Pin setup unlock={unlock}/>)
 const control=<button className="borderbtn gatebtn" onClick={editing?lock:()=>prompt(true)} aria-label={editing?'Lock parent controls now':'Unlock parent controls with PIN'}>{editing?<LockKeyholeOpen size={19}/>:<LockKeyhole size={19}/>}<span>{editing?'Lock now':'Parent'}</span></button>
 return <><App retry={read} failures={failures} embedded={embedded} external={external} db={{...row.plan,done:row.done}} revision={row.revision} change={write} control={control} editing={editing} askPin={askPin} editError={error} signOut={signOut} connection={pending?'Saving…':online}/>
 {error&&<button className="toast" style={{zIndex:22}} onClick={()=>warn('')}>{error} ×</button>}
 {ask&&<PinDialog cancel={()=>finish(false)} unlock={()=>{unlock();finish(true)}}/>}</>
}
export const bucket=()=>embedded?boardBucket:client.storage.from('family-photos')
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
