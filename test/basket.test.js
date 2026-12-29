import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../dist/catalog.js'
import {commonSlot} from '../dist/basket.js'
import {fresh} from '../dist/engine.js'
import {restaurantReply} from '../dist/service.js'
import db from '../dist/menu.json' with {type:'json'}
const c=catalog(db)
function session(){
 const s=fresh()
 const say=(text,now=900)=>restaurantReply(c,s,text,now)
 return {s,say}
}
test('threshold is inclusive and applies per venue, even for kitchens at the same address',()=>{
 for(const [zone,limit] of [['city',7000],['suburb',15000]]){
  for(const left of [limit-1,limit,limit+1])for(const right of [limit-1,limit,limit+1]){
   const copy=structuredClone(db)
   for(const [id,n] of [['MK302',left-400],['MK351',400],['MK244',right]])copy.menu.find(d=>d.id===id).price_kzt=n
   const menu=catalog(copy)
   const lines=[['MK302',1],['MK244',1],['MK351',1]]
   const q=menu.quote(lines,{mode:'delivery',zone})
   assert.deepEqual(q.parts.map(p=>[p.food,p.fee]),[[left,left<limit?600:0],[right,right<limit?600:0]])
   assert.equal(q.total,left+right+600*((left<limit)+(right<limit)))
   assert.equal(menu.quote(lines,{mode:'pickup'}).fee,0)
  }
 }
})
test('menus from all eight restaurants can coexist in one quote without duplicate delivery',()=>{
 const lines=c.R.map((_,r)=>[c.all.find(d=>d.r===r&&!d.conflict&&d.price_kzt<5000).id,1])
 const q=c.quote(lines,{mode:'delivery',zone:'city'})
 assert.equal(q.parts.length,8)
 assert.equal(q.fee,4800)
 assert.equal(q.total,c.subtotal(lines)+4800)
})
test('an explicit menu alternative requires consent, and rejecting it does not change the basket',()=>{
 const {s,say}=session()
 const x=say('Плов из Afsona и торт из NAN')
 assert.match(x.text,/вместо него предлагаю чизкейк/i)
 assert.equal(s.cart.length,0)
 say(x.choices[1])
 assert.equal(s.cart.length,0)
 assert.ok(!s.bundle)
 const again=say('Плов из Afsona и торт из NAN')
 say(again.choices[0])
 assert.deepEqual(s.cart,[['MK302',1],['MK244',1]])
})
test('Kazakh mixed script checkout groups both venues and charges both minimum rates',()=>{
 const {s,say}=session()
 for(const text of ['Afsona-дан палау мен NAN-нан торт','иа','жок','жеткизу','кала ишинде','1','ен жакын уакыт','картамен'])say(text)
 assert.equal(s.step,'review')
 assert.match(s.review,/6.880/)
 const x=say('растаймын')
 assert.equal(x.ticket.restaurants.length,2)
 assert.equal(x.ticket.quote.total,6880)
 assert.equal(x.ticket.at,960)
 assert.ok(!say('растаймын').ticket)
})
test('restaurant charges follow additions, removal, undo and delivery zone changes',()=>{
 const {s,say}=session()
 say('MK302 x3');say('MK244');say('MK013')
 say('доставка');say('по городу')
 assert.equal(c.quote(s.cart,s).fee,1200)
 say('за город')
 assert.equal(c.quote(s.cart,s).fee,1800)
 say('убери всё из NAN')
 assert.equal(c.quote(s.cart,s).fee,1200)
 say('верни как было')
 assert.equal(c.quote(s.cart,s).fee,1800)
 say('-MK013')
 assert.equal(c.quote(s.cart,s).fee,1200)
})
test('cart total alone cannot earn free delivery and a second courier can exceed the budget',()=>{
 const {s,say}=session()
 const reply=say('2 плова из Afsona и чизкейк из NAN с доставкой по городу до 10000')
 assert.match(reply.text,/10.270/)
 assert.match(reply.text,/выше бюджета/)
 assert.deepEqual(s.cart,[])
 assert.ok(!s.bundle)
 say('MK302 x2');say('MK244')
 const result=say('сколько до бесплатной доставки по городу?')
 assert.match(result.text,/220/)
 assert.match(result.text,/4.710/)
})
test('pickup lists each address and asks for the branch even when the coffee shop was added last',()=>{
 const {s,say}=session()
 say('MK302');say('MK707')
 assert.equal(say('самовывоз').choices.length,2)
 say(c.R[7].branches[1].address);say('ближайшее время');say('картой')
 assert.equal(s.step,'review')
 const ticket=say('подтверждаю').ticket
 assert.equal(ticket.quote.fee,0)
 assert.deepEqual(ticket.restaurants.map(g=>g.location),[c.R[4].branches[0].address,c.R[7].branches[1].address])
})
test('closure of the second restaurant blocks an existing review, including a stale confirmation',()=>{
 const {s,say}=session()
 for(const raw of ['MK302','MK013','самовывоз','ближайшее время','картой'])say(raw)
 assert.equal(s.step,'review')
 const reply=say('подтверждаю',1390)
 assert.ok(!reply.ticket)
 assert.match(reply.text,/Taksim/)
 assert.equal(s.cart.length,2)
 const at=commonSlot(c,s,900,s.cart,1455)
 assert.ok(!at.exact)
 assert.equal(at.first.at,960)
})
test('a new item after review invalidates the old receipt',()=>{
 const {s,say}=session()
 for(const raw of ['MK302','MK244','самовывоз','ближайшее время','картой'])say(raw)
 assert.equal(s.step,'review')
 say('+MK013')
 assert.equal(s.cart.length,3)
 assert.ok(!s.review)
 assert.ok(!say('подтверждаю').ticket)
})
