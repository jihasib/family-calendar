export const key=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
export const pad=n=>('0'+n).slice(-2)
export const date=s=>new Date(s+'T12:00:00')
export const plus=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12)
export const week=d=>plus(d,-((d.getDay()+6)%7))
export const fmt=(d,o)=>d.toLocaleDateString('en-US',o)
export const month=d=>fmt(d,{month:'long',year:'numeric'})
export const time=h=>pad(Math.floor(h))+':'+pad(Math.round(h%1*60))
export const hr=s=>+s.split(':')[0]+s.split(':')[1]/60
export const clock=h=>(Math.floor(h)%12||12)+(h%1?':'+pad(Math.round(h%1*60)):'')+(h>=12?' PM':' AM')
export const phases=['Morning','Afternoon','Evening']
export const dayList=(d,n)=>Array.from({length:n},(_,i)=>plus(d,i))
export const uid=()=>crypto.randomUUID?.()||Math.random().toString(36).slice(2)
export const occurs=(e,d)=>{
 const k=key(d),s=date(e.date)
 if(e.until&&k>e.until||e.skip?.includes(k))return false
 if(k===e.date)return true
 if(k<e.date)return false
 return e.repeat==='Daily'||(e.repeat==='Weekdays'&&d.getDay()%6!==0)||(e.repeat==='Weekly'&&s.getDay()===d.getDay())||(e.repeat==='Monthly'&&s.getDate()===d.getDate())
}
export function sample(d){
 const events=[]
 const grid=[
 [[8,1.5,0,'Team meeting','💼'],[10,1.5,4,'Story time','📚'],[13,2,1,'Lunch with Sara','🥗'],[16,1.5,2,'Soccer practice','⚽'],[18,1.5,3,'Piano lesson','🎹']],
 [[9,2,1,'Yoga class','🧘🏻‍♀️'],[12,1.5,0,'Lunch meeting','🥪'],[15,1.5,3,'Swim class','🏊'],[17,2,4,'Playdate','🧸']],
 [[8,1.5,2,'Reading club','📖'],[10,2,0,'Project review','💻'],[14,1.5,4,'Dentist','🦷'],[16,2,1,'Groceries','🛒']],
 [[9,1.5,3,'Art class','🎨'],[11,1.5,1,'Coffee with Mia','☕'],[14,2,2,'Basketball','🏀'],[17,1.5,0,'Gym','💪']],
 [[8,2,0,'Team check-in','💼'],[11,1.5,4,'Music class','🎵'],[13,1.5,3,'Library visit','📚'],[16,1.5,2,'Soccer practice','⚽'],[18,2,1,'Pizza night','🍕']],
 [[9,2,2,'Soccer game','⚽'],[12,2,3,'Birthday party','🎂'],[15,1.5,1,'Farmers market','🍓'],[18,2,4,'Movie night','🍿']],
 [[10,2,1,'Family brunch','🥞'],[13,2,0,'Park picnic','🌳'],[16,1.5,4,'Ballet class','🩰'],[18,1.5,2,'Game night','🎲']]
 ]
 grid.forEach((day,i)=>day.forEach(([h,dur,p,title,icon])=>events.push({id:uid(),p,title,icon,date:key(plus(week(d),i)),start:time(h),end:time(h+dur),repeat:'Once',reminder:0})))
 ;[['Make coffee','Walk the dog','Pick up groceries','Check the mail','Wash dishes','Take out trash'],['Water plants','Pack lunches','Fold laundry','Check backpacks','Read a story','Plan tomorrow'],['Make bed','Brush teeth','Reading time','Feed the fish','Set the table','Pack school bag'],['Get dressed','Brush teeth','Tidy toys','Practice spelling','Clear plates','Put on pajamas'],['Brush teeth','Get dressed','Put toys away','Wash hands','Pick a book','Brush teeth']].forEach((tasks,p)=>tasks.forEach((title,i)=>events.push({id:uid(),title,p,phase:phases[Math.floor(i/2)],date:key(week(d)),start:time([7,8,14,15,18,19][i]),repeat:'Daily',reminder:0})))
 const done={}
 events.filter(e=>e.phase&&(['07:00','08:00'].includes(e.start)&&e.p!==3||e.start==='07:00'||e.p===2&&e.start==='14:00')).forEach(e=>done[e.id+key(d)]=true)
 return {name:'My Family',names:['Dad','Mom','Kid 1','Kid 2','Kid 3'],events,done,idle:5,feeds:[],lists:['Groceries','To do','Packing'].map((title,i)=>({id:uid(),title,items:[['Milk','Bananas','Eggs','Bread','Strawberries'],['Return library books','Book dentist visits','Wash the car'],['Water bottles','Sunscreen','Snacks']][i].map((text,j)=>({text,ok:j===0}))}))}
}
export function parseText(raw,d){
 const lines=raw.split('\n').map(l=>l.trim()).filter(Boolean)
 const match=raw.match(/\b(?:\d{4}-\d\d?-\d\d?|\d{1,2}[\/-]\d{1,2}(?:[\/-]\d{2,4})?|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(?:,? +\d{4})?)\b/i)?.[0]
 let day=match&&new Date(match.replaceAll('-','/')+(/\d{4}|\d+[/\-]\d+[/\-]\d+/.test(match)?'':' '+d.getFullYear()))
 const range=raw.match(/\b(\d{1,2})(?::([0-5]\d))?\s*([ap]m)?\s*(?:[-–—]|to)\s*(\d{1,2})(?::([0-5]\d))?\s*([ap]m)\b/i)
 const hours=(h,m,part)=>+h>12||+h===0?NaN:+h%12+(part.toLowerCase()==='pm'?12:0)+Number(m||0)/60
 const t=raw.match(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?/i)||raw.match(/\b(\d{1,2}):(\d\d)\b/)
 let h=t?(t[3]?+t[1]%12+(t[3].toLowerCase()==='p'?12:0):+t[1])+(+t[2]||0)/60:NaN
 if(range)h=hours(range[1],range[2],range[3]||range[6])
 const finish=range?hours(range[4],range[5],range[6]):Math.min(h+1,23+59/60)
 const location=lines.find(x=>/^(where|location|address)\b|\d+ .*\b(st|street|ave|rd|road|blvd)\b/i.test(x))||''
 return {title:(lines.find(l=>l!==location&&!/^(when|time|date)\b/i.test(l))||'').replace(/^(title|event|subject):\s*/i,''),location:location.replace(/^(where|location|address):?\s*/i,''),date:day&&!isNaN(day)?key(day):'',start:h<24?time(h):'',end:finish>h&&finish<24?time(finish):''}
}
