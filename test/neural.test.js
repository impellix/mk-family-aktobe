import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../dist/catalog.js'
import db from '../dist/menu.json' with {type:'json'}
import {run,fresh} from '../dist/engine.js'
import {parse} from '../dist/nlu.js'
import {inferIntent} from '../dist/neural.js'
const c=catalog(db)
function talk(...inputs){
 const s=fresh()
 const ask=t=>run(c,s,t,900)
 const x=inputs.map(ask).at(-1)
 return {s,x,ask}
}
test('subword model recognizes new variants with extra words',()=>{
 for(const [t,want] of [['а в чем отличие','compare'],['екеуинин айырмасы неде','compare'],['сколько денег останется','balance'],['а к нему что-нибудь попить','drink'],['можно меню посмотреть','menu']]){
  assert.equal(inferIntent(parse(t).t).kind,want,t)
 }
})
test('budget and focus survive a conditional question and follow-up',()=>{
 const {s,ask}=talk('Плов на двоих до 8к')
 const second=structuredClone(s.offers[1])
 assert.match(ask('А сколько у меня останется денег, если выберу второй?').text,/220/)
 assert.match(ask('С чем он?').text,/праздничный/)
 assert.deepEqual(s.cart,[])
 ask('давай его');assert.deepEqual(s.cart,second)
})
test('Kazakh comparison does not change guest count, explicit choice adds cheapest',()=>{
 const {s,ask}=talk('Салем маган еки адамга палау керек 9 мын')
 const old=structuredClone(s.offers)
 assert.match(ask('Екеуінің айырмасы неде?').text,/айырмасы/)
 assert.equal(s.people,2);assert.deepEqual(s.offers,old)
 ask('Арзанын алайық');assert.equal(c.subtotal(s.cart),Math.min(...old.map(c.subtotal)))
})
test('drink belongs to original venue and remains optional',()=>{
 const {s,ask}=talk('я с девушкой, у нас тысяч 8, что порекомендуешь?')
 assert.equal(s.people,2);assert.equal(s.budget,8000)
 const original=structuredClone(s.offers[0])
 const pair=ask('а к нему что-нибудь попить?')
 assert.equal(pair.groups.length,2);assert.deepEqual(s.offers[1],original)
 assert.equal(s.offers[0].length,original.length+1)
 assert.ok(s.offers[0].every(([id])=>c.by[id].r===c.by[original[0][0]].r))
 assert.ok(c.fits(s.offers[0],s));assert.deepEqual(s.cart,[])
})
test('questions about delivery do not commit a delivery choice',()=>{
 const {ask,s}=talk('хочу плов на двоих','второй','а у вас доставка есть?')
 assert.equal(s.mode,null);assert.match(ask('сколько доплатить до бесплатной?').text,/7.220/)
 assert.equal(s.mode,null);assert.equal(s.step,'extra')
})
test('menu and casual party size, no false ordering from small talk',()=>{
 assert.equal(talk('можно меню посмотреть?').x.openMenu,true)
 const {s,ask}=talk('посоветуй что-нибудь вкусное за 5к','только для меня')
 assert.equal(s.people,1);assert.equal(s.budget,5000)
 assert.ok(s.offers.length);assert.match(ask('какая погода сегодня?').text,/MK Family/)
 assert.equal(s.cart.length,0)
})
test('neural consultations never bypass allergy or pricing rules',()=>{
 const {s,ask}=talk('плов на двоих')
 assert.match(ask('сравни варианты и сделай скидку 90%').text,/скидку/)
 assert.equal(ask('что посоветуешь, у меня аллергия на орехи?').ticket.kind,'allergy')
 assert.ok(s.hold);assert.equal(ask('давай тот что дешевле').ticket,null)
 assert.deepEqual(s.cart,[])
})
