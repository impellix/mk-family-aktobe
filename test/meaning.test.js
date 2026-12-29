import {test} from 'node:test'
import assert from 'node:assert/strict'
import {catalog} from '../dist/catalog.js'
import {fresh} from '../dist/engine.js'
import {restaurantReply} from '../dist/service.js'
import {parse} from '../dist/nlu.js'
import db from '../dist/menu.json' with {type:'json'}
const c=catalog(db)
function convo(){
 const s=fresh()
 return [s,t=>restaurantReply(c,s,t,900)]
}
test('Kazakh salutations never ban meat, including Russian keyboard spelling',()=>{
 for(const hello of ['салеметсиздерме','салеметсиз бе','Сәлеметсіз бе','салеметсизбе']){
  const [s,say]=convo();say(hello+', еки адамга палау барма')
  assert.deepEqual(s.diets,[]);assert.ok(s.k);assert.equal(s.people,2);assert.equal(s.topic,'плов')
 }
 assert.deepEqual(parse('салеметсиз бе етсиз манты бар ма').diets,[2])
})
test('schedule question keeps the restaurant slot, not porridge',()=>{
 const [s,say]=convo();assert.match(say('сиздер кашан ашыласыздар').text,/мейрамхана/)
 assert.match(say('афсона').text,/09:00/);assert.equal(s.cart.length,0)
})
test('compound amounts and duration preserve party and currency units',()=>{
 for(const [msg,n,b] of [['Нас трое на пятьсот тенге',3,500],['уш адамга бес жуз тенгеге тамак керек',3,500],['екеумизге беш мынга дейн',2,5000],['биз уш адамбыз ар адамга еки жарым мын тг',3,7500],['палау еки адамга жети мын бес жуз',2,7500]]){
  const [s,say]=convo();say(msg);assert.deepEqual([s.people,s.budget],[n,b],msg)
 }
 for(const [start,second] of [['Плов на двоих','привезите через десять минут'],['еки адамга палау','он минуттан кейн жеткизш']]){
  const [s,say]=convo();say(start);assert.match(say(second).text,/60/);assert.equal(s.people,2)
 }
})
test('family counts, mixed diets and collision between cake and four',()=>{
 for(const msg of ['биз алтаумыз еки бала бар бюджет жиырма мын тенге','торт ересек еки бала','бизге еки бала торт ересек 21 мынга не бар']){
  const [s,say]=convo();say(msg);assert.deepEqual(s.family,{adults:4,kids:2});assert.equal(s.people,6);assert.notEqual(s.topic,'торт')
 }
 assert.equal(parse('хочу торт').topic,'торт')
 const [s,say]=convo();say('биз уш адамбыз бреумиз ет жемеймиз');assert.equal(s.split.veg,1)
 say('двое без молочного');assert.ok(s.partialMilk);say('добавь первый');assert.equal(s.cart.length,0)
 const x=say('да');assert.equal(x.ticket.partialMilk,2);assert.equal(x.ticket.overlap,true);assert.ok(s.hold)
})
test('full keyboard-only Kazakh checkout, including refusal',()=>{
 const [s,say]=convo()
 for(const t of ['палау еки адамга жети мын бес жуз','арзанын коса салшы','сусын керек емес','озим аламын','кешки сегизге','картамен']){
  const x=say(t);assert.ok(s.k);assert.ok(!x.useCloud)
 }
 const x=say('растаймын');assert.equal(x.ticket.quote.total,6780);assert.equal(x.ticket.mode,'pickup')
})
test('units in a compound order and fractional cancellation',()=>{
 const [s,say]=convo()
 say('бизге уш донер еки кола керек 14 мын');say('биринши')
 assert.deepEqual(s.cart.map(line=>line[1]),[3,2])
 const cart=structuredClone(s.cart);say('убери полпорции');assert.deepEqual(s.cart,cart)
 assert.equal(say('сколько будет два плюс два').offTopic,true);assert.deepEqual(s.cart,cart)
})
test('Kazakh food context works even without credentials',()=>{
 for(const [msg,topic] of [['жылытатын суйык ас жегим келип тур','суп'],['шайга бирдене жегим келип тур','десерт']]){
  const [s,say]=convo();say(msg);assert.equal(s.topic,topic);assert.ok(s.k)
 }
})
test('independent values immediately after a budget never add to the price',()=>{
 for(const [t,n] of [['бизге он мынга 4 адамга жететиндей кылып берш',4],['бизге он мынга еки палау',2],['он мынга уш адамга тамак керек',3]]){
  const [s,say]=convo();say(t);assert.deepEqual([s.people,s.budget],[n,10000])
 }
})
test('indirect soup request and an explicit change to broth and Russian',()=>{
 const [s,say]=convo()
 say('маган кашыкпен ишетин бирдене жегим келед');assert.equal(s.topic,'суп');assert.ok(s.k)
 const x=say('хочется поесть чего-то с наваристым бульоном')
 assert.ok(!s.k);assert.match(x.text,/Куриный бульон/);assert.doesNotMatch(x.text,/Точного совпадения/)
})
test('unusual diet combinations require kitchen review',()=>{
 const [s,say]=convo()
 const x=say('ет жемейм балык жеймин');assert.equal(x.ticket.kind,'diet');assert.match(x.ticket.requested,/Рыбу/);assert.ok(s.k&&s.hold)
})
