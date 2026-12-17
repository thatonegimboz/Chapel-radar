import http from 'node:http'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const mods={thatone:'nestatone',bread:'_itsyaboibread',impinity:'impinity'}
export async function load(token,request=fetch){
 const start_time=new Date(Date.now()-24*3600000).toISOString()
 async function search(query,all=false){
  const params=new URLSearchParams({query,start_time,max_results:'100',expansions:'author_id','tweet.fields':'referenced_tweets,public_metrics,created_at','user.fields':'username'})
  const result=[]
  for(let i=0;i<10;i++){
   const res=await request('https://api.x.com/2/tweets/search/recent?'+params,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(20000)})
   if(!res.ok)throw Error('X HTTP '+res.status)
   const body=await res.json()
   if(body.errors?.length||!body.meta)throw Error('Incomplete search')
   const users=new Map((body.includes?.users||[]).map(u=>[u.id,u.username]))
   for(const t of body.data||[]){
    const user=users.get(t.author_id)
    if(!/^\w{1,15}$/.test(user||'')||!/^\d+$/.test(t.id))throw Error('Missing author or post')
    result.push({...t,user})
   }
   if(!all||!body.meta.next_token)return result
   params.set('next_token',body.meta.next_token)
  }
  throw Error('Incomplete reply history')
 }
 const candidates=await search('(from:apechurch OR apechurch OR #apechurch OR @apechurch OR "ape church" OR gimboz OR #gimboz OR url:ape.church OR from:apechurchclips) -is:retweet')
 const replies={thatone:[],bread:[],impinity:[]}
 const score=t=>(t.text.includes('?')?8:0)+(t.user.toLowerCase()==='apechurch'?0:3)+Math.min(4,t.public_metrics?.reply_count||0)-(Date.now()-Date.parse(t.created_at))/7200000
 const posts=candidates.filter(t=>!Object.values(mods).includes(t.user.toLowerCase())&&!/giveaway|airdrop|follow and|referral|seed phrase|recover funds|dm me|wallet support/i.test(t.text))
 .sort((a,b)=>score(b)-score(a)).slice(0,30).map(t=>{
 const event=/bingo|chapel|tournament|stream|freeroll|event/i.test(t.text),partner=/quirkies|otheregg|partner|collab/i.test(t.text)
 return [t.user,t.id,event?'Events':partner?'Partners':'Community',t.text.slice(0,320)+(t.text.length>320?'…':''),t.text.includes('?')?'Check whether the question has already been answered.':event?'Check the event time before replying.':partner?'Check the partner announcement for confirmed details.':'Read the thread for context before joining in.']
 })
 if(posts.length)for(const t of await search('(from:Nestatone OR from:_itsyaboibread OR from:Impinity) is:reply',true)){
 const name=Object.keys(mods).find(k=>mods[k]===t.user.toLowerCase())
 const id=t.referenced_tweets?.find(r=>r.type==='replied_to')?.id
 if(name&&id&&posts.some(p=>p[1]===id)&&!replies[name].includes(id))replies[name].push(id)
 }
 return {posts,replies,at:Date.now(),stale:false}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const page=readFileSync(new URL('./index.html',import.meta.url))
 let state={at:0}
 async function refresh(){
 try{state=await load(process.env.X_BEARER_TOKEN)}
 catch(err){state.stale=true;console.error('Refresh failed:',err.message)}
 }
 if(process.env.X_BEARER_TOKEN){refresh();setInterval(refresh,1800000)}
 else console.warn('Manual mode: X_BEARER_TOKEN missing')
 http.createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store')
 const path=req.url.split('?')[0]
 if(path==='/api/feed'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(state))}
 if(path!=='/'&&path!=='/index.html'){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type','text/html; charset=utf-8');res.end(page)
 }).listen(Number(process.env.PORT||3000))
}
