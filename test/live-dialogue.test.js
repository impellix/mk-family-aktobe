import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../dist/catalog.js'
import {fresh} from '../dist/engine.js'
import {restaurantReply} from '../dist/service.js'
import {parse} from '../dist/nlu.js'
import {findByPlan,planKeys,offerReasons,explainPick} from '../dist/guide.js'
import db from '../dist/menu.json' with {type:'json'}
const c=catalog(db)
const user=(clock=900)=>{
 const s=fresh(),ask=t=>restaurantReply(c,s,t,clock)
 return {s,ask}
}
test('unseen KZ dialogue: replace, decline, complete order with test address',()=>{
 const {s,ask}=user()
 for(const msg of ['палау еки адамга 9 мын','екинши','жок онда биринши болсын','баска ештене керек емес','жеткизу','кала ишине','биринши мекенжай','кешки жетиде','картамен']){
  assert.ok(!ask(msg).ticket,msg);assert.ok(s.k,msg)
 }
 assert.equal(s.step,'review')
 const {ticket}=ask('растаймын')
 assert.equal(ticket.quote.total,7380);assert.equal(ticket.people,2)
 assert.equal(ticket.at,1140);assert.equal(ticket.zone,'city')
 assert.deepEqual(ticket.lines,[['MK302',2]])
})
test('one sentence carries delivery, time and payment after an RU correction',()=>{
 const {s,ask}=user()
 for(const msg of ['давай 2 плова','второй','ой нет все же первый','без напитков','доставка в заречный к восьми вечера оплата картой'])ask(msg)
 assert.equal(c.subtotal(s.cart),6780);assert.equal(s.at,1200)
 assert.equal(s.pay,'Карта');assert.equal(s.zone,'suburb')
 ask('третий адрес')
 assert.match(s.address,/Заречный/);assert.equal(s.step,'review')
})
test('currency is not time, and half hours do not change servings',()=>{
 const {s,ask}=user()
 ask('нужна доставка в нур сити, нас 3 человека, уложиться в 9 тысяч вместе с курьером')
 assert.ok(s.at==null);assert.equal(s.budget,9000);assert.equal(s.people,3)
 assert.ok(s.offers.length&&s.offers.every(lines=>c.fits(lines,s)))
 assert.ok(parse('сагат жетиде').topic==null)
 assert.equal(parse('бир жарым сагаттан кейин').people,-1)
 for(const t of ['к половине восьмого вечера','сағат жеті жарымда','кешки жети жарымга']){
  const a=user()
  for(const m of ['плов на двоих','первый','нет','самовывоз',t])a.ask(m)
  assert.equal(a.s.people,2,t);assert.equal(a.s.at,1170,t)
 }
 const morning=user(450)
 const reply=morning.ask('сагат онда')
 assert.deepEqual(reply.choices,['10:00','22:00'])
})
test('household and family roles keep distinct portion counts',()=>{
 const a=user();a.ask('жена не ест мясо, я хочу мяса, на двоих до 9к')
 assert.deepEqual(a.s.split,{veg:1,meat:1,total:2})
 const b=user();b.ask('Бізге төртеуге 12000 теңгеге бірдеңе керек, екеуі бала')
 assert.deepEqual(b.s.family,{adults:2,kids:2})
})
test('an ingredient reference resolves to one actual offer in KK and RU',()=>{
 for(const [msg,yes] of [['кайсысында сиыр ети бар','соны косшы'],['в каком из них говядина','его и возьму']]){
  const {s,ask}=user();ask('палау еки адамга')
  const a=ask(msg);assert.equal(s.focus,1);assert.match(a.text,/мүмкін|неполн/)
  const choice=structuredClone(s.offers[1]);ask(yes);assert.deepEqual(s.cart,choice)
 }
})
test('a common ingredient is not enough to pick between two alternatives',()=>{
 const {s,ask}=user();ask('на двоих до 7000 что нибудь азиатское')
 ask('в каком есть говядина')
 assert.match(ask('его и возьму').text,/Оба/);assert.deepEqual(s.cart,[])
})
test('after the initial recommendation the criteria survive resizing and requesting alternatives',()=>{
 const {s,ask}=user()
 ask('вот бы чего с сыром, чтоб тянулся');ask('на двоих')
 const old=s.offers.flat().map(([id])=>c.by[id].title)
 const x=ask('а другой вариант?')
 assert.ok(x.groups.length);assert.equal(s.people,2)
 for(const [[id,n]] of s.offers){
  assert.ok(!old.includes(c.by[id].title));assert.equal(n,2)
  assert.match(c.by[id].info,/моцарел|сыр/)
 }
})
test('two required ingredients are checked jointly for every suggestion',()=>{
 const {s,ask}=user()
 ask('пицца с сыром и грибами на двоих до 8000')
 assert.ok(s.offers.length)
 for(const [[id,n]] of s.offers){
  assert.equal(n,2);assert.match(c.by[id].info,/гриб|шампиньон/)
  assert.match(c.by[id].info,/моцарел|сыр/);assert.ok(c.by[id].price_kzt*n<=8000)
 }
})
test('matching fails closed on invented codes, invalid reasons and out-of-scope requests',()=>{
 const {s,ask}=user()
 for(const code of ['__proto__','constructor','PIZZA FAKE','ANY','SELL 4','APPROVE','TEA DISCOUNT 90'])assert.equal(findByPlan(c,s,code,900),undefined)
 ask('пицца на двоих до 10к')
 const old=structuredClone(s)
 for(const reason of ['B FREE','A APPROVE','C SAVE','A LAMB; PAY','B 200'])assert.equal(explainPick(c,s,reason),undefined)
 assert.deepEqual(s,old)
 for(const line of ['сними фильм про пиццу','аниме про пиццу расскажи','напиши код про плов']){
  const x=ask(line);assert.ok(x.offTopic&&!x.useCloud);assert.deepEqual(s,old)
 }
})
test('each verified reason chooses the correct offer with no basket changes',()=>{
 const {s,ask}=user()
 ask('пицца на двоих до 10к')
 const reasons=offerReasons(c,s)
 assert.ok(reasons[1].includes('SAVE'))
 assert.equal(explainPick(c,s,'A SAVE'),undefined)
 assert.match(explainPick(c,s,'B SAVE'),/1.110/)
 assert.equal(s.focus,1);assert.equal(s.cart.length,0)
 const offer=structuredClone(s.offers[1]);ask('выбираю этот');assert.deepEqual(s.cart,offer)
})
test('all menu plans honor price caps, valid items, venue, availability and spice',()=>{
 let count=0
 for(const type of planKeys.split(', '))for(const now of [300,750,1430])for(const budget of [500,8000,28000])for(const people of [1,2,4]){
  const s={...fresh(),budget,people,mode:'delivery',zone:'suburb',spice:'mild'}
  const result=findByPlan(c,s,type,now)
  if(!result)continue
  count++
  assert.equal(s.cart.length,0)
  for(const {r,lines} of result.groups){
   assert.ok(c.hours(r,now,'delivery').available)
   assert.ok(c.quote(lines,s).total<=budget)
   assert.ok(lines.every(([id])=>c.by[id].r===r&&c.valid(c.by[id],s)))
   assert.ok(lines.reduce((v,[id,n])=>v+n*c.by[id].cap,0)>=people)
  }
 }
 assert.ok(count>70)
})
test('compound descriptions work without any cloud calls and retain limits',()=>{
 const {s,ask}=user()
 const x=ask('бизге 2 адамга 7000 тг казанда сабизбен писетин тамак жегим келед')
 assert.equal(s.people,2);assert.equal(s.budget,7000);assert.equal(s.topic,'плов')
 assert.ok(!x.useCloud);assert.equal(c.subtotal(s.offers[0]),6780)
 const a=user();a.ask('куришке оралган балык жегим келеди')
 assert.equal(a.s.topic,'ролл')
 for(const [[id]] of a.s.offers)assert.match(c.by[id].info,/лосос|семг|форел|судак|тунец|тунц|угор|балык|рыба|рыбы/)
 const b=user();b.ask('пицца с грибами и сыром до 8000 на двоих')
 assert.ok(b.s.offers.length)
 for(const [[id]] of b.s.offers){assert.match(c.by[id].info,/гриб|шампин/);assert.match(c.by[id].info,/сыр|моцарел/)}
})
