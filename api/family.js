import {createClient} from '@supabase/supabase-js'
import {randomBytes,timingSafeEqual} from 'node:crypto'
import {project,publishable} from '../project.js'
import {seal,unseal,feedText,parseIcs,googleToken,googleEvents,scan,due,json,hash} from '../providers.js'
const env=process.env
const options={auth:{autoRefreshToken:false,persistSession:false}}
const db=()=>createClient(project,env.SUPABASE_SECRET_KEY,options)
const original='https://family-calendar-seven-iota.vercel.app'
const custom='https://calendar.myfamilystar.com'
const production=()=>env.APP_URL||('https://'+env.VERCEL_PROJECT_PRODUCTION_URL)
const redirect=origin=>origin+'/api/family'
const stamp=()=>new Date().toISOString()
async function check(q){const {data,error}=await q;if(error)throw error;return data}
const config=()=>check(db().from('calendar_config').select('*').eq('id',1).single())
const update=fields=>check(db().from('calendar_config').update(fields).eq('id',1))
const sources=()=>check(db().from('calendar_sources').select('*'))
async function sync(s){
 const client=db()
 const at=stamp()
 const claimed=await check(client.from('calendar_sources').update({attempted:at}).eq('id',s.id).or('attempted.is.null,attempted.lt.'+new Date(Date.now()-45000).toISOString()).select('id'))
 if(!claimed.length)return
 try{
 const secret=unseal(s.encrypted)
 const events=s.kind==='ics'?parseIcs(await feedText(secret),s):await googleEvents(secret,s)
 const prev=await check(client.from('calendar_cache').select('events').eq('id',s.id).maybeSingle())
 if(!prev||JSON.stringify(prev.events.map(e=>Object.entries(e).sort()))!==JSON.stringify(events.map(e=>Object.entries(e).sort())))
 await check(client.from('calendar_cache').upsert({id:s.id,events,updated:at}))
 await check(client.from('calendar_sources').update({synced:at,problem:null}).eq('id',s.id))
 }catch{
 await check(client.from('calendar_sources').update({problem:s.kind==='google'?'Reconnect Google or check Calendar API access.':'Check public HTTPS feed, date rules and size (2 MB, 800 events).'}).eq('id',s.id))
 }
}
async function mail(cfg){
 if(!cfg.recipient||!env.RESEND_API_KEY||!env.REMINDER_FROM)return
 const client=db()
 const {plan,done}=await check(client.from('family_board').select('plan,done').eq('id',1).single())
 if(!plan)return
 const cache=await check(client.from('calendar_cache').select('events'))
 const alerts=due([...plan.events,...cache.flatMap(c=>c.events)],undefined,done)
 let failed=false
 for(const a of alerts){
 const claim=await client.from('calendar_mail').insert({fingerprint:a.id})
 if(claim.error?.code==='23505')continue
 if(claim.error)throw claim.error
 try{
 await json('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':a.id},body:JSON.stringify({from:env.REMINDER_FROM,to:[cfg.recipient],subject:'Family calendar reminder',text:a.title+'\n'+a.when+' (Pacific time)\n'+production()})})
 }catch{failed=true;await check(client.from('calendar_mail').delete().eq('fingerprint',a.id))}
 }
 await update({last_email_problem:failed?'Delivery failed. Check Resend.':null})
}
async function tick(cfg){
 await update({last_run:stamp()})
 await mail(cfg)
 const rows=(await sources()).filter(s=>!s.attempted||Date.now()-Date.parse(s.attempted)>=((s.kind==='ics'?60:15)*60-30)*1000)
 await Promise.allSettled(rows.map(sync))
}
async function authorize(req){
 const auth=req.headers.authorization||''
 if(!auth.startsWith('Bearer ')||!req.headers['x-family-unlock'])throw Error()
 const client=createClient(project,publishable,{...options,global:{headers:{Authorization:auth}}})
 const {data,error}=await client.auth.getUser(auth.slice(7))
 if(error||!data.user?.email_confirmed_at||!await check(client.rpc('family_parent',{unlock_token:req.headers['x-family-unlock']})))throw Error()
 return data.user
}
async function callback(req,res,host){
 const state=req.query.state,code=req.query.code,cookie=req.headers.cookie?.match(/(?:^|;\s*)__Host-gstate=([a-f0-9]{64})(?:;|$)/)?.[1]
 if(!cookie||state!==cookie||typeof code!=='string')throw Error()
 res.setHeader('Set-Cookie','__Host-gstate=; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=0')
 const client=db()
 const pending=await check(client.from('calendar_oauth').delete().eq('nonce',hash(state)).gt('expires',stamp()).select().single())
 const result=await googleToken({grant_type:'authorization_code',code,redirect_uri:redirect(host)})
 if(!result.refresh_token)throw Error()
 const row=await check(client.from('calendar_sources').insert({kind:'google',label:pending.label,person:pending.person,reminder:pending.reminder,encrypted:seal(result.refresh_token)}).select().single())
 await sync(row)
 return res.redirect(303,'/?google=connected')
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 const fail=(n,message)=>res.status(n).json({error:message})
 const host='https://'+req.headers.host
 // Match each authorization to its exact origin and host-only state cookie.
 if(!env.SUPABASE_SECRET_KEY||![original,custom].includes(production())||
   ![original,custom].includes(host))
   return fail(503,'Use the production calendar link and check server settings.')
 if(req.method==='GET'){try{return await callback(req,res,host)}catch{return res.redirect(303,'/?google=failed')}}
 if(req.method!=='POST'||!req.headers['content-type']?.includes('application/json'))return fail(405,'Invalid request.')
 const {action,label,person,reminder,id,url,photo}=req.body||{}
 try{
 if(action==='tick'){
 const given=req.headers['x-calendar-job']
 if(typeof given!=='string'||!/^[a-f0-9]{64}$/.test(given))return fail(403,'Denied')
 const cfg=await config()
 if(!cfg.endpoint||!timingSafeEqual(Buffer.from(given),Buffer.from(cfg.job_token)))return fail(403,'Denied')
 await tick(cfg);return res.json({ok:true})
 }
 if(req.headers.origin!==host)return fail(403,'Use your production calendar.')
 let user
 if(req.headers['x-board-proof']){
 const proof=req.headers['x-board-proof']
 if(host!==custom||typeof proof!=='string'||!/^\d{13}\.[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(proof))return fail(403,'Reopen the calendar.')
 const verify=await fetch('https://app.myfamilystar.com/api/calendar-verify',{method:'POST',headers:{'x-calendar-proof':proof},redirect:'error',signal:AbortSignal.timeout(7000)})
 if(!verify.ok)return fail(403,'Please reopen the calendar from your dashboard.')
 const verified=await verify.json()
 if(verified.verified!==true||verified.sid!==proof.split('.')[1])return fail(403,'Reopen the calendar.')
 const call=(operation,params={})=>check(db().rpc('calendar_dashboard',{sid:verified.sid,operation,params}))
 const unlock_token=req.headers['x-family-unlock']||null
 if(action==='board'){
 const {operation,params}=req.body
 if(!['read','imports','unlock','lock','save','check'].includes(operation))return fail(400,'Unknown operation.')
 try{return res.json({data:await call(operation,{...params,unlock_token})})}
 catch{return fail(409,'Reopen the calendar to refresh your board and check your PIN.')}
 }
 if(action==='boardPhotos'){
 const {operation,paths}=req.body
 if(!Array.isArray(paths)||!paths.length||paths.length>30||paths.some(x=>typeof x!=='string'||!/^[a-zA-Z0-9-]{6,64}\.jpg$/.test(x)))return fail(400,'Invalid photo.')
 const board=await call('read')
 const storage=db().storage.from('family-photos')
 if(operation==='download'&&paths.length===1&&board.plan.photos.includes(paths[0])){
 const result=await check(storage.createSignedUrl(paths[0],60))
 return res.json({url:result.signedUrl})
 }
 await call('parent',{unlock_token})
 if(paths.some(x=>board.plan.photos.includes(x)))return fail(400,'Photo is in use.')
 if(operation==='upload'&&paths.length===1&&typeof photo==='string'&&photo.startsWith('data:image/jpeg;base64,')){
 const bytes=Buffer.from(photo.slice(23),'base64')
 if(bytes.length>3000000||bytes[0]!==255||bytes[1]!==216)return fail(400,'Choose a smaller JPEG.')
 await check(storage.upload(paths[0],bytes,{contentType:'image/jpeg',upsert:false}))
 return res.json({ok:true})
 }
 if(operation==='remove')return res.json({data:await check(storage.remove(paths))})
 return fail(400,'Unknown operation.')
 }
 try{user=await call('parent',{unlock_token})}catch{return fail(403,'Unlock Parent again before continuing.')}
 }else
 try{user=await authorize(req)}catch{return fail(403,'Unlock Parent again before continuing.')}
 if(['appointments','saveAppointment','deleteAppointment'].includes(action)){
 const table=()=>db().from('calendar_private_entries')
 const mine=q=>q.eq('owner_id',user.id)
 if(action==='appointments'){
 const rows=await check(mine(table().select('id,encrypted')))
 return res.json(rows.map(row=>({id:row.id,...JSON.parse(unseal(row.encrypted))})))
 }
 if(action==='deleteAppointment'){
 await check(mine(table().delete()).eq('id',id).select('id').single())
 return res.json({ok:true})
 }
 const {title,location,date,start,end,p,visibility}=req.body.entry||{}
 const validTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t)
 if(!['parents','busy'].includes(visibility)||!Number.isInteger(p)||p<0||p>=256||
 typeof title!=='string'||!title.trim()||title.length>250||typeof location!=='string'||location.length>500||
 typeof date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||
 !validTime(start)||!validTime(end)||start>=end)return fail(400,'Check the appointment name, date and times.')
 if(p>4){
 const {plan}=await check(db().from("family_board").select("plan").eq("id",1).single())
 if(!plan?.names?.[p])return fail(400,"Choose an existing calendar person.")
 }
 const busy=visibility==='busy'
 const record={encrypted:seal(JSON.stringify({title,location,date,start,end,p,visibility})),day:busy?date:null,starts:busy?start:null,ends:busy?end:null}
 await check((id?mine(table().update(record)).eq('id',id):table().insert({...record,owner_id:user.id})).select('id').single())
 return res.json({ok:true})
 }
 if(action==='scan')return res.json(await scan(photo))
 const client=db(),cfg=await config()
 if(action==='list')return res.json({sources:(await sources()).map(({encrypted,...s})=>s),account:user.email,mail:!!cfg.recipient,active:!!cfg.endpoint,last:cfg.last_run,issue:cfg.last_email_problem,google:!!(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET),vision:!!env.OPENAI_API_KEY,mailReady:!!(env.RESEND_API_KEY&&env.REMINDER_FROM)})
 if(action==='start'||action==='stop'){await update({endpoint:action==='start'?redirect(production()):null});return res.json({ok:true})}
 if(action==='email'){
 if(req.body.enable&&(!env.RESEND_API_KEY||!env.REMINDER_FROM))return fail(400,'Add Resend and a verified sender first.')
 await update({recipient:req.body.enable===true?user.email:null,last_email_problem:null});return res.json({ok:true})
 }
 if(action==='remove'||action==='refresh'){
 const source=await check(client.from('calendar_sources').select().eq('id',id).single())
 if(action==='remove')await check(client.from('calendar_sources').delete().eq('id',id))
 else await sync(source)
 return res.json({ok:true})
 }
 if(!/^[0-9a-f]{64}$/i.test(env.CALENDAR_KEY))return fail(503,'Configure the 64-character CALENDAR_KEY.')
 if(!['ics','google'].includes(action)||!Number.isInteger(person)||person<0||person>255||![0,15,60,1440].includes(reminder)||typeof label!=='string'||!label.trim()||label.length>80)return fail(400,'Choose a calendar name and person.')
 if((await sources()).length>=12)return fail(400,'Remove a connection first. Maximum 12.')
 const props={label:label.trim(),person,reminder}
 if(action==='ics'){
 if(typeof url!=='string'||!/^https:|^webcal:/i.test(url)||url.length>2048)return fail(400,'Enter a public HTTPS feed URL.')
 const row=await check(client.from('calendar_sources').insert({...props,kind:'ics',encrypted:seal(url)}).select().single())
 await sync(row);return res.json({ok:true})
 }
 if(!env.GOOGLE_CLIENT_ID||!env.GOOGLE_CLIENT_SECRET)return fail(503,'Set up Google OAuth first.')
 const state=randomBytes(32).toString('hex')
 await check(client.from('calendar_oauth').insert({...props,nonce:hash(state),owner_id:user.id,expires:new Date(Date.now()+600000).toISOString()}))
 res.setHeader('Set-Cookie','__Host-gstate='+state+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=600')
 const params=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:redirect(host),response_type:'code',access_type:'offline',prompt:'consent select_account',scope:'https://www.googleapis.com/auth/calendar.events.owned.readonly',state})
 return res.json({url:'https://accounts.google.com/o/oauth2/v2/auth?'+params})
 }catch{return fail(502,action==='scan'?'AI scan unavailable. Check the key, billing and photo size, or use local scanning.':'Could not complete this request. Check provider settings.')}
}
