// Run after node build-site.js. Binds to loopback only, never contacts a provider.
import {createServer} from 'node:http'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import worker from './dist/server/index.js'
const path=fn=>new URL(fn,import.meta.url)
const cases=[
['Хочу плов на двоих','А что во втором?','А сколько в итоге?','мне второй','нет спасибо','самовывоз','к восьми вечера','наличными','подтверждаю'],
['Сәлем','маған екі адамға палау керек','Қанша тұрады?','бірінші','жоқ','жеткізу','қала ішінде','1','кешкі сегізге','картамен','растаймын'],
['пиццу с курицей','на троих','а без лука','состав','второй','нет','заберу сам','через час','карта','подтверждаю'],
['можно два плова и один айран?','первый','убери один плов','верни как было','самовывоз','через полтора часа','картой','подтверждаю'],
['Salem magan eki adamga palau kerek','ekinshi','joq','ozim alyp ketemin','19:00','kartamen','rastaimyn']
]
const sql=new DatabaseSync(':memory:')
sql.exec(readFileSync(path('drizzle/0000_demo.sql'),'utf8'))
sql.exec(readFileSync(path('drizzle/0001_ai_budget.sql'),'utf8'))
 const DB={prepare(q){
  const query=sql.prepare(q)
  let args=[]
  return {bind(...values){args=values;return this},first(){return query.get(...args)},run(){return query.run(...args)},exec(){
   const results=query.all(...args)
   return {results,meta:sql.prepare('SELECT changes() AS changes').get()}
  }}
 },batch(ops){return ops.map(o=>o.exec())}}

const server=createServer(async(req,res)=>{
 let body=''
 for await(const part of req)body+=part
 try{
  const r=await worker.fetch(new Request('http://localhost/api/chat',{method:'POST',headers:{'oai-authenticated-user-id':'test','Content-Type':'application/json'},body}),{DB})
  res.writeHead(r.status,{'Content-Type':'application/json'});res.end(await r.text())
 }catch(e){res.writeHead(500);res.end(String(e))}
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const target='http://127.0.0.1:'+server.address().port+'/'
const realNow=Date.now,offset=Date.UTC(2026,11,27,10)-realNow()
Date.now=()=>realNow()+offset
try{
 for(const concurrency of [10,25,50]){
  const start=performance.now(),times=[],seen=new Set(),tickets=new Set()
  let model=0
  const users=concurrency*4
  await Promise.all(Array.from({length:concurrency},async(_,i)=>{
   for(let u=i;u<users;u+=concurrency){
    let sid
    for(const text of cases[u%cases.length]){
     const sent=performance.now()
     const r=await fetch(target,{method:'POST',body:JSON.stringify({sid,text,allowAI:false})})
     assert.equal(r.status,200)
     const msg=await r.json()
     times.push(performance.now()-sent)
     if(sid)assert.equal(msg.sid,sid)
     else{sid=msg.sid;assert.ok(!seen.has(sid));seen.add(sid)}
     if(msg.x.useCloud)model++
     if(msg.x.ticket?.kind==='order')tickets.add(msg.x.ticket.number)
    }
   }
  }))
  const elapsed=(performance.now()-start)/1000
  times.sort((a,b)=>a-b)
  const pct=n=>Math.round(times[Math.ceil(times.length*n)-1])
  console.log({concurrency,users,messages:times.length,orders:tickets.size,eligible:model,rps:Math.round(times.length/elapsed),p50_ms:pct(.5),p95_ms:pct(.95)})
  assert.equal(tickets.size,users)
 }
}finally{Date.now=realNow;server.close();sql.close()}
