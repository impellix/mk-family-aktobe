import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const path=fn=>new URL('../'+fn,import.meta.url)
test('private site bundle and D1 statements keep test conversations separate and share the operator queue',async t=>{
 execFileSync(process.execPath,['build-site.js'],{cwd:fileURLToPath(path('.'))})
 const worker=(await import(path('dist/server/index.js'))).default
 const sql=new DatabaseSync(':memory:');t.after(()=>sql.close())
 sql.exec(readFileSync(path('drizzle/0000_demo.sql'),'utf8'))
 const DB={prepare(q){
  const query=sql.prepare(q)
  let args=[]
  return {bind(...values){args=values;return this},first(){return query.get(...args)},run(){return {meta:query.run(...args)}},exec(){
   const results=query.all(...args)
   return {results,meta:sql.prepare('SELECT changes() AS changes').get()}
  }}
 },batch(ops){return ops.map(o=>o.exec())}}
 const call=(p,data,member=true)=>worker.fetch(new Request('https://demo.invalid/'+p,{method:data?'POST':'GET',headers:{...(member?{'oai-authenticated-user-id':'fake-test-user','oai-authenticated-user-email':member===true?'owner@example.invalid':'guest@example.invalid'}:{}),'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined}),{DB,MK_OPERATOR_EMAIL:'owner@example.invalid'})
 assert.equal((await call('api/desk',{},'guest')).status,403)
 assert.match(await (await call('',null,'guest')).text(),/data-operator="no"/)
 const result=async(p,data)=>{let r=await call(p,data);assert.equal(r.status,200);return r.json()}
 assert.equal((await call('api/desk',{},false)).status,403)
 assert.equal((await call('',null,false)).status,403)
 assert.match(await (await call('')).text(),/data-engine="hosted"/)
 sql.exec(readFileSync(path('drizzle/0001_ai_budget.sql'),'utf8'))
 const spy=t.mock.method(globalThis,'fetch',async()=>Response.json({success:true,result:{response:'{"lang":"ru","plan":"USE","say":"","query":""}'}}))
 const env={DB,CF_AI_ACCOUNT_ID:'a'.repeat(32),CF_AI_TOKEN:'only-a-test'}
 let sid
 for(const text of ['Привет','Про погоду расскажи','Ауа райы қалай?','Кто такой Абай?','Напиши код на питоне','2 бургера и фри до 6000','Покажи корзину']){
  const res=await worker.fetch(new Request('https://demo.invalid/api/chat',{method:'POST',headers:{'oai-authenticated-user-id':'test','Content-Type':'application/json'},body:JSON.stringify({sid,text,allowAI:true})}),env)
  assert.equal(res.status,200)
  sid=(await res.json()).sid
 }
 assert.equal(spy.mock.calls.length,7)
 assert.equal(sql.prepare('SELECT calls FROM demo_ai_budget').get().calls,7)
 assert.deepEqual(spy.mock.calls.map(v=>JSON.parse(JSON.parse(v.arguments[1].body).messages.at(-1).content).latest),['Привет','Про погоду расскажи','Ауа райы қалай?','Кто такой Абай?','Напиши код на питоне','2 бургера и фри до 6000','Покажи корзину'])
 spy.mock.resetCalls()
 const a=await result('api/chat',{text:'ҚАЗ'}),b=await result('api/chat',{text:'RU'})
 assert.notEqual(a.sid,b.sid);assert.ok(a.s.k);assert.ok(!b.s.k)
 await result('api/chat',{sid:a.sid,text:'аллергия на орехи'})
 const resumed=await result('api/resume',{sid:a.sid})
 assert.ok(resumed.s.hold)
 assert.ok(!(await result('api/resume',{sid:b.sid})).s.hold)
 const greeting=await result('api/chat',{text:'Мой любимый цвет — бирюзовый.'})
 const ask=await result('api/chat',{sid:greeting.sid,text:'Менің алғашқы хабарламам қандай еді?'})
 assert.equal(ask.x.recall,0)
 assert.equal(ask.s.k,true)
 assert.equal(ask.s.cart.length,0)
 assert.doesNotMatch(JSON.stringify(ask.s),/бирюзовый/)
 const desk=await result('api/desk',{})
 assert.equal(desk.tickets[0].kind,'allergy')
 assert.equal(desk.metrics['miss:нужна проверка состава'],1)
 assert.ok((await result('api/desk',{done:1})).tickets[0].done)
 t.mock.method(Date,'now',()=>Date.UTC(2026,11,27,10))
 sql.exec('DELETE FROM demo_ai_budget')
 spy.mock.mockImplementation(async()=>Response.json({result:{response:'{"plan":"SEARCH KEEP BERRY !CAKE","lang":"ru"}'}}))
 const chat=async(data)=>await (await worker.fetch(new Request('https://demo.invalid/api/chat',{method:'POST',headers:{'oai-authenticated-user-id':'test','Content-Type':'application/json'},body:JSON.stringify(data)}),env)).json()
 const base=await chat({text:'хочу что то сладкого'})
 const disabled=await chat({text:'хочется чего-нибудь к чаю с ягодами',allowAI:false})
 assert.equal(spy.mock.calls.length,1)
 spy.mock.resetCalls()
 const next=await chat({text:'торты уже надоели, хочется с ягодами',sid:base.sid})
 assert.equal(next.x.model,'gemma',JSON.stringify([next.x.text,next.x.inference,next.cloud,spy.mock.calls.length,base.x.text]))
 assert.equal(spy.mock.calls.length,1)
 const persisted=await result('api/resume',{sid:base.sid})
 assert.equal(persisted.s.guidePlan,'SWEET BERRY !CAKE')
 assert.deepEqual(persisted.s.offers,next.s.offers)
 assert.ok(persisted.s.offers.length)
 assert.ok(!disabled.x.model)
 assert.deepEqual(persisted.s.cart,[])
 const choice=await chat({sid:base.sid,text:'мне второй'})
 assert.deepEqual(choice.s.cart,next.s.offers[1])
 assert.equal(spy.mock.calls.length,2)
 spy.mock.mockImplementation(async()=>Response.json({result:{response:'{"plan":"USE","lang":"ru"}'}}))
 let pizza
 for(const text of ['салют, нам бы пиццу на двоих, тыщ 9 есть, ток не острую пж','имел в виду 9000, просто 2 маргариты без салата','а еще две колы']){
  pizza=await chat({text,sid:pizza?.sid})
  assert.ok(!pizza.x.ticket)
 }
 assert.equal(pizza.s.spice,'mild')
 assert.equal(pizza.s.budget,9000)
 assert.deepEqual(pizza.s.offers[0].map(row=>row[1]),[2,2])
 assert.match(pizza.x.text,/7.280/)
 assert.deepEqual(pizza.s.cart,[])
 spy.mock.resetCalls()
 const a1=await chat({text:'плов на двоих'})
 const a2=await chat({sid:a1.sid,text:'первый'})
 spy.mock.mockImplementation(async()=>Response.json({result:{response:'{"plan":"EDIT","query":"оставь одну"}'}}))
 const change=await chat({sid:a1.sid,text:'мне, пожалуй, хватит и одной порции'})
 assert.deepEqual(change.s.cart,a2.s.cart)
 assert.equal(change.x.choices[0],'Применить изменения')
 const confirmed=await chat({sid:a1.sid,text:change.x.choices[0]})
 assert.equal(confirmed.s.cart[0][1],1)
 assert.ok(!confirmed.s.aiEdit&&!confirmed.x.ticket)
 assert.deepEqual((await result('api/resume',{sid:a1.sid})).s.cart,confirmed.s.cart)
 assert.equal(spy.mock.calls.length,4)
 spy.mock.mockImplementation(async()=>Response.json({result:{response:'{"plan":"USE","count":6,"venues":3}'}}))
 const browsing=await chat({text:'хочу сладкое'})
 assert.equal(browsing.s.offers.length,6)
 const order=await chat({text:'Вариант 3',sid:browsing.sid})
 assert.deepEqual(order.s.cart,browsing.s.offers[2])
 let response=order
 for(const text of ['Оформить','Самовывоз','Ближайшее время','Картой','Подтверждаю']){
  response=await chat({text,sid:browsing.sid})
 }
 assert.equal(response.x.ticket?.kind,'order',response.x.text)
 const multi=await chat({text:'Плов из Afsona и торт из NAN'})
 assert.equal(multi.s.step,'bundle')
 assert.equal(multi.s.cart.length,0)
 let r
 for(const text of [multi.x.choices[0],'нет спасибо','доставка','по городу','1','ближайшее время','картой','подтверждаю']){
  r=await chat({text,sid:multi.sid})
 }
 assert.equal(r.x.ticket?.quote.total,6880,r.x.text)
 const queue=await result('api/desk',{})
 const saved=queue.tickets.find(t=>t.number===r.x.ticket.number)
 assert.deepEqual(saved.restaurants.map(v=>[v.r,v.food,v.fee]),[[4,3390,600],[3,2290,600]])
 assert.equal(saved.quote.fee,1200)
 assert.equal(saved.quote.total,6880)
 assert.equal((await result('api/resume',{sid:multi.sid})).s.cart.length,0)
})
