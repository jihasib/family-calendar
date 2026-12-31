const hosts=['https://app.myfamilystar.com','https://fs.arcticfir4.chatgpt.site']
export const boardUrl=hosts[0]
export const embedded=window.parent!==window && new URLSearchParams(location.search).get('board')==='1'
let peer=''
export function fromBoard(event){
 if(!embedded || event.source!==window.parent || !hosts.includes(event.origin))return false
 if(peer && event.origin!==peer)return false
 peer=event.origin
 return true
}
export function sendBoard(message){
 if(!embedded)return
 // The Board iframe uses no-referrer. Pin the peer once its validated reply arrives.
 for(const origin of peer?[peer]:hosts)window.parent.postMessage(message,origin)
}
export function parseCompanion(data){
 const profiles=Array.isArray(data)?data:data?.profiles
 if(!Array.isArray(profiles)||!profiles.every(name=>typeof name==='string'))return null
 const errands=Array.isArray(data.errands)?data.errands.filter(item=>
   item && ['title','kind','day','store'].every(field=>typeof item[field]==='string')
 ):null
 return {profiles,errands}
}
