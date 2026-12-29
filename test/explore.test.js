import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog,dessertItem} from '../dist/catalog.js'
import {fresh} from '../dist/engine.js'
import {restaurantReply} from '../dist/service.js'
import db from '../dist/menu.json' with {type:'json'}
const c=catalog(db)
function dialog(){
 const s=fresh(),ask=t=>restaurantReply(c,s,t,900)
 return {s,ask}
}
const venues=x=>x.groups.map(g=>g.r)
const ids=x=>x.groups.flatMap(g=>g.lines.map(([id])=>id))
function changed(a,b){
 assert.ok(b.groups.length>0)
 assert.ok(venues(b).every(r=>!venues(a).includes(r)))
 assert.ok(ids(b).every(id=>dessertItem(c.by[id])))
 assert.ok(!b.useCloud)
}
test('dessert exploration retains the category and remembers all venues, including after exhaustion',()=>{
 const {s,ask}=dialog()
 const a=ask('хочу что то сладкого')
 assert.equal(new Set(venues(a)).size,2)
 assert.doesNotMatch(a.text,/узбекские блюда|наборы на компанию/)
 const b=ask('может из других ресторанов')
 changed(a,b)
 assert.match(b.text,/медовым каймаком/)
 const last=ask('а в других?')
 assert.equal(last.groups.length,0)
 assert.match(last.text,/другие десерты/)
 const d=ask('да')
 assert.ok(ids(d).length&&ids(d).every(id=>![...ids(a),...ids(b)].includes(id)))
 assert.deepEqual(s.cart,[])
})
test('continue a pre-upgrade conversation with AFSONA and NAN already visible',()=>{
 const {s,ask}=dialog()
 Object.assign(s,{step:'offers',topic:'десерт',intent:1,offers:[[['MK349',1]],[['MK248',1]]],focus:0})
 const b=ask('может из других ресторанов?')
 changed({groups:[{r:4},{r:3}]},b)
 assert.ok(venues(b).includes(7))
 assert.doesNotMatch(b.text,/afsona|nan cakes/i)
})
test('Russian and Kazakh variants request unseen venues, not new dishes in seen venues',()=>{
 for(const t of ['можно другой ресторан','а где ещё?','а из других мест','в других кафе есть?','баска ресторандардан ше','баска жерден бар ма','тағы қайда бар','баска мейрамханадан']){
  const {ask,s}=dialog()
  const kk=/баска|тағы/.test(t)
  const a=ask(kk?'татти бир нарсе жегим келип тур':'хочу сладкого')
  const b=ask(t)
  changed(a,b)
  if(kk)assert.ok(s.k)
 }
})
test('another venue respects the budget, and choosing a number uses the most recent offers',()=>{
 const {ask,s}=dialog()
 const a=ask('хочу сладкого до 2000')
 const b=ask('а в других кафе')
 changed(a,b)
 assert.ok(b.groups.every(g=>c.subtotal(g.lines)<=2000))
 ask('мне второй')
 assert.deepEqual(s.cart,b.groups[1].lines)
})
test('more at the selected cafe keeps that venue and avoids shown items',()=>{
 const {ask}=dialog()
 ask('десерт')
 const a=ask('а в нан?'),b=ask('что еще у них есть')
 assert.ok(venues(b).length&&venues(b).every(r=>r===3))
 assert.ok(ids(b).every(id=>!ids(a).includes(id)))
})
test('change restaurants for pizza without losing party size or price cap',()=>{
 const {ask,s}=dialog()
 const a=ask('пицца на двоих до 10к')
 const b=ask('а другой ресторан')
 assert.ok(b.groups.length&&b.groups.every(g=>!venues(a).includes(g.r)&&c.subtotal(g.lines)<=10000))
 assert.equal(s.people,2)
 assert.ok(ids(b).every(id=>c.by[id].title.includes('пицц')))
})
test('sweet baked dishes are searchable without savory croissants or drinks',()=>{
 assert.ok(dessertItem(c.by.MK604))
 assert.ok(c.all.filter(d=>/круассан с сыром|круассан с лососем|латте|компот/.test(d.title)).every(d=>!dessertItem(d)))
})
