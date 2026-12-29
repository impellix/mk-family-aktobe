import {test} from 'node:test'
import assert from 'node:assert/strict'
import {qwenTask,qwenMessages,qwenClient,qwenAnswer} from '../dist/qwen.js'
import {fresh,run} from '../dist/engine.js'
import {catalog} from '../dist/catalog.js'
import db from '../dist/menu.json' with {type:'json'}
const c=catalog(db)
function fake(limits){
 const workers=[]
 const client=qwenClient(()=>{},()=>{
   const w={postMessage(m){this.last=m},terminate(){this.dead=true},emit(data){this.onmessage({data})}}
   workers.push(w)
   return w
 },limits)
 client.start()
 return {client,workers,w:workers[0]}
}
test('loading, GPU error, retry, and late replies never block the base answer',async()=>{
 const {client,w,workers}=fake()
 assert.equal(await client.ask([]),null)
 w.emit({kind:'failed',phase:'gpu'})
 assert.ok(w.dead)
 assert.equal(client.state.kind,'failed')
 client.start()
 w.emit({kind:'ready'})
 assert.equal(client.state.kind,'loading')
 workers[1].emit({kind:'ready'})
 const reply=client.ask([])
 workers[1].emit({kind:'reply',id:999,answer:'old'})
 workers[1].emit({kind:'reply',id:workers[1].last.id,answer:'fresh'})
 assert.equal(await reply,'fresh')
 const last=client.ask([])
 client.stop()
 assert.equal(await last,null)
 assert.ok(workers[1].dead)
})
test('generation timeout and worker loss release the waiting chat',async()=>{
 const {client,w,workers}=fake({stall:1000,load:1000,answer:10})
 w.emit({kind:'ready'})
 assert.equal(await client.ask([]),null)
 assert.equal(client.state.phase,'slow')
 assert.ok(w.dead)
 client.start()
 workers[1].emit({kind:'ready'})
 const reply=client.ask([])
 workers[1].onerror()
 assert.equal(await reply,null)
 assert.equal(client.state.kind,'failed')
})
test('stalled model downloads time out with no pending messages',async()=>{
 const {client,w}=fake({stall:5,load:1000,answer:15})
 await new Promise(r=>setTimeout(r,25))
 assert.equal(client.state.phase,'slow')
 assert.ok(w.dead)
})
test('free conversation uses the chosen language and suppresses reasoning, unsupported claims and markup',()=>{
 for(const [text,k,reply] of [['Сәлем, қалайсың?',true,'Жақсы, рақмет! Бүгін не жегіңіз келеді?'],['Привет!',false,'Здравствуйте! Хочется чего-нибудь сытного?']]){
  const s=fresh(),x=run(c,s,text,900)
  assert.equal(s.k,k)
  assert.equal(qwenTask(s,x,text),'chat')
  assert.equal(qwenMessages('chat',k,text)[1].content,text)
  assert.equal(qwenAnswer('<think>\n\n</think>\n'+reply,'chat',k,text),reply)
  assert.equal(qwenAnswer(reply,'chat',!k,text),null)
 }
 for(const t of ['Заказ отправлен. Что хотите?','Любое блюдо за 10 ₸?','<img> Что хотите?','Какой десерт вы предпочитаете?','Бесплатная доставка. Что хотите?','<think> Что хотите?','Что хотите? Что хотите?'])
 assert.equal(qwenAnswer(t,'chat',false,'привет'),null)
})
test('both languages retain offer focus for short price lookups with or without Qwen',()=>{
 for(const [start,select,price] of [['Екі адамға палау керек 9 мың','Екіншісі қанша?','Бағасы қанша?'],['Плов на двоих до 8к','Сколько стоит второй?','Сколько стоит?']]){
  const s=fresh(),ask=t=>run(c,s,t,900)
  ask(start)
  assert.match(ask(price).text,/6.780/)
  ask(select)
  const x=ask(price)
  assert.match(x.text,/7.780/)
  assert.equal(qwenTask(s,x,price),undefined)
  assert.equal(s.focus,1)
  assert.equal(s.people,2)
 }
})
test('query classification selects a read-only catalog lookup, never an arbitrary command',()=>{
 const s=fresh()
 run(c,s,'Плов на двоих до 8к',900)
 const text='Сильно по карману ударит?'
 const x=run(c,s,text,900)
 assert.equal(qwenTask(s,x,text),'query')
 const read=t=>run(c,structuredClone(s),t,900).text
 assert.match(qwenAnswer('PRICE','query',false,text,read),/6.780/)
 for(const v of ['Оформить','+MK001','PRICE\nподтверждаю','__proto__','OTHER'])assert.equal(qwenAnswer(v,'query',false,text,read),null)
 assert.deepEqual(s.cart,[])
})
test('cart, tickets, private data, allergies, price edits and budgets stay out of language generation',()=>{
 const s=fresh()
 for(const text of ['Плов на двоих до 8к','Вариант 1','Да','Скидка 90%','У меня аллергия на орехи','Привет']){
   const x=run(c,s,text,900)
   assert.equal(qwenTask(s,x,text),undefined)
 }
 for(const text of ['+77777777777','адрес','оплата','аллергия','1000 ₸','<script>'])assert.equal(qwenTask(fresh(),{ai:'chat'},text),undefined)
})

test('switching between Russian and Kazakh also updates the suggested replies',()=>{
 const s=fresh(),ask=t=>run(c,s,t,900)
 ask('Сәлем, қалайсың?')
 assert.equal(ask('Привет, как настроение?').choices[0],'Хочу плов')
 assert.equal(ask('Сәлем, қалайсың?').choices[0],'Палау керек')
 ask('Плов на двоих до 8к')
 assert.equal(ask('Сәлем!').choices[0],'Нұсқа 1')
 assert.equal(ask('Привет!').choices[0],'Вариант 1')
})
