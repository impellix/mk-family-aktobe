import {catalog} from './dist/catalog.js'
import {fresh,run} from './dist/engine.js'
import db from './dist/menu.json' with {type:'json'}
import assert from 'node:assert/strict'
const c=catalog(db)
const cases=[
['Хочу плов на двоих','А что во втором?','А сколько в итоге?','мне второй','нет спасибо','самовывоз','к восьми вечера','наличными','подтверждаю'],
['Сәлем','маған екі адамға палау керек','Қанша тұрады?','бірінші','жоқ','жеткізу','қала ішінде','1','кешкі сегізге','картамен','растаймын'],
['пиццу с курицей','на троих','а без лука','состав','второй','нет','заберу сам','через час','карта','подтверждаю'],
['можно два плова и один айран?','первый','убери один плов','верни как было','самовывоз','через полтора часа','картой','подтверждаю'],
['Salem magan eki adamga palau kerek','ekinshi','joq','ozim alyp ketemin','19:00','kartamen','rastaimyn']
]
const states=Array.from({length:500},()=>fresh()),tickets=new Map()
const start=performance.now()
let turns=0,orders=0
for(let step=0;step<11;step++)for(const [i,s] of states.entries()){
 const k=i%cases.length,t=cases[k][step]
 if(!t)continue
 const x=run(c,s,t,900)
 turns++
 if(x.ticket){orders++
  assert.equal(x.ticket.kind,'order')
  const previous=tickets.get(k)
  if(previous)assert.deepEqual(previous,x.ticket)
  tickets.set(k,x.ticket)
 }
 if(s.cart.length)assert.equal(c.quote(s.cart,s).parts.length,new Set(s.cart.map(([id])=>c.by[id].r)).size)
}
console.log('states',states.length,'messages',turns,'finished scenarios',tickets.size,'timeMs',Math.round(performance.now()-start))
console.log('end states',states.slice(0,5).map(s=>s.step))
assert.equal(tickets.size,5)
assert.equal(orders,500)
assert.ok(states.every(s=>!s.cart.length&&s.step==="browse"))
