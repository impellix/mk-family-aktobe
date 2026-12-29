import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fresh} from '../dist/engine.js'
import {catalog} from '../dist/catalog.js'
import {restaurantReply} from '../dist/service.js'
import db from '../dist/menu.json' with {type:'json'}
const c=catalog(db)
function dialogue(...opening){
 const s=fresh(),ask=t=>{
  const answer=restaurantReply(c,s,t,1341)
  assert.ok(!answer.ticket,'Unexpected ticket for '+t)
  return answer
 }
 opening.forEach(ask)
 return {s,ask}
}
const burgers=['здарова, 2 бургера и фришку, до 6к уложимся?','первый давай']
const plov=['салем, екеумизге палау керек 8 мынга сия ма','арзанын алайык']
test('slang budget and greeting cannot order a salad or cause a handoff',()=>{
 const {s,ask}=dialogue('салют, нам бы пиццу на двоих, тыщ 9 есть, ток не острую пж')
 assert.deepEqual([s.people,s.budget,s.spice],[2,9000,'mild'])
 assert.ok(s.offers.length&&s.offers.flat().every(([id])=>!/салат/.test(c.by[id].title)))
 ask('имел в виду 9000, просто 2 маргариты без салата')
 assert.match(c.by[s.offers[0][0][0]].title,/маргарита/)
 assert.equal(s.offers[0][0][1],2)
 assert.equal(c.subtotal(s.offers[0]),5380)
 assert.ok(!s.hold)
})
test('Kazakh correction during upsell, then restore two servings and pay by card in Russian',()=>{
 const {s,ask}=dialogue(...plov)
 ask('ой досым келмей калды, биреуин алып тасташы')
 assert.equal(c.subtotal(s.cart),3390)
 const reply=ask('компот керек емес, озим алып кетем')
 assert.equal(s.mode,'pickup')
 assert.equal(s.step,'time')
 assert.ok(s.k)
 assert.doesNotMatch(reply.text,/Компот/)
 ask('ой передумал давай обратно две, и оплату картой')
 assert.equal(c.subtotal(s.cart),6780)
 assert.equal(s.cart.length,1)
 assert.equal(s.pay,'Карта')
 assert.equal(s.mode,'pickup')
 assert.ok(!s.k)
})
for(const edit of ['стоп, фри убери, бургер оставь один, я сам заберу','убери фри оставь один бургер сам заберу','фри не надо, только один бургер, сам заберу','фриди алып таста, бургер биреу болсын, озим алып кетем','фри алып тасташы бургер биреу болсын озим алып кетем','жок фри керек емес, бургер биреу болсын, озим алып кетем']){
 test('multiple changes, one undo — '+edit,()=>{
  const {s,ask}=dialogue(...burgers)
  const original=structuredClone(s.cart)
  assert.equal(original.length,2)
  ask(edit)
  assert.deepEqual(s.cart,[[original[0][0],1]])
  assert.equal(s.mode,'pickup')
  assert.equal(s.step,'time')
  ask('верни как было')
  assert.deepEqual(s.cart,original)
  assert.equal(s.mode,null)
 })
}
test('never apply a partial edit when one clause is over budget, absent or too late',()=>{
 for(const t of ['убери фри, оставь три бургера, оплата картой','убери фри, а пиццу оставь одну','убери фри, оставь один бургер, самовывоз, через 15 минут']){
  const {s,ask}=dialogue(...burgers)
  const initial=structuredClone(s.cart)
  ask(t)
  assert.deepEqual(s.cart,initial,t)
  assert.equal(s.mode,null)
  assert.ok(!s.pay)
 }
})
test('keep protected line and edit only the other one',()=>{
 for(const [message,qty] of [['не убирай фри, бургер один оставь',[1,1]],['фри оставь как есть, а бургеров один',[1,1]],['убери фри, но бургер не трогай',[2]],['бургеры не трогай а картошку убери',[2]],['оставь только один бургер',[1]]]){
  const {s,ask}=dialogue(...burgers)
  ask(message)
  assert.deepEqual(s.cart.map(([,n])=>n),qty,message)
  assert.match(c.by[s.cart[0][0]].title,/бургер/)
 }
})
test('a change of mind preserves food, changing fulfilment invalidates the previous review',()=>{
 const {s,ask}=dialogue(...plov)
 const original=structuredClone(s.cart)
 ask('передумал')
 assert.deepEqual(s.cart,original)
 ask('компотсыз озим алып кетем')
 ask('ближайшее время')
 ask('картой')
 assert.equal(s.step,'review')
 ask('ой передумал, лучше доставку по городу')
 assert.deepEqual(s.cart,original)
 assert.equal(s.mode,'delivery')
 assert.equal(s.step,'address')
 assert.ok(!s.review)
})
test('a declined side does not suppress allergy screening',()=>{
 const s=fresh()
 restaurantReply(c,s,'2 маргариты без салата, аллергия на орехи',1341)
 assert.ok(s.hold)
 assert.deepEqual(s.cart,[])
})
test('native spelling and a sudden quantity correction',()=>{
 const {s,ask}=dialogue(...plov)
 ask('қазір ойым өзгерді, бір порция ғана қалдыршы')
 assert.deepEqual(s.cart.map(a=>a[1]),[1])
})
test('add a side to the current suggestions without replacing the main dish',()=>{
 for(const text of ['а еще две колы','тагы еки кола косшы']){
  const {s,ask}=dialogue('пицца на двоих до 9000')
  ask(text)
  assert.ok(s.offers.length)
  for(const items of s.offers){
   assert.match(c.by[items[0][0]].title,/пицц/)
   assert.match(c.by[items[1][0]].title,/кола/)
   assert.equal(items[1][1],2)
   assert.equal(c.by[items[0][0]].r,c.by[items[1][0]].r)
   assert.ok(c.subtotal(items)<=9000)
  }
  assert.deepEqual(s.cart,[])
  const choice=structuredClone(s.offers[1])
  ask('второй давай')
  assert.deepEqual(s.cart,choice)
 }
})
test('over-budget add-on leaves previous offers and cart intact',()=>{
 const {s,ask}=dialogue('2 маргариты до 6000')
 const before=structuredClone(s.offers)
 ask('и еще две колы')
 assert.deepEqual(s.offers,before)
 assert.deepEqual(s.cart,[])
})
test('change language after reset, keeping a manually locked language intact',()=>{
 const {ask,s}=dialogue('салем, еки палау керек','Жаңа тапсырыс')
 assert.ok(s.k)
 ask('2 маргариты до 9000')
 assert.ok(!s.k)
 ask('а еще две колы')
 assert.ok(!s.k)
 const locked=dialogue('ҚАЗ','2 маргариты до 9000')
 assert.equal(locked.s.k,true)
})
test('a typo in the dish and colloquial side still form one bundle',()=>{
 const {s}=dialogue('даров мне бы 2 бургира и фришку до 8к')
 assert.deepEqual(s.offers[0].map(a=>a[1]),[2,1])
 assert.ok(c.subtotal(s.offers[0])<=8000)
})
