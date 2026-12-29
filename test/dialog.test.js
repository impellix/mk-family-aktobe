import {test} from 'node:test'
import assert from 'node:assert/strict'
import db from '../dist/menu.json' with {type:'json'}
import {catalog} from '../dist/catalog.js'
import {fresh,run} from '../dist/engine.js'
const c=catalog(db)
function open(...messages){
 const s=fresh(),say=t=>run(c,s,t,900)
 const answers=messages.map(say)
 return {s,say,answers}
}
function pair(){
 const conversation=open('Сәлем! Хочу что-нибудь азиатское, нас двое, до 7 000 ₸')
 const {s,say,answers}=conversation
 assert.equal(s.k,false)
 assert.equal(s.people,2)
 assert.equal(s.budget,7000)
 assert.match(answers[0].text,/Wok Point/)
 const first=structuredClone(s.offers[0])
 assert.equal(c.subtotal(first),5980)
 assert.equal(first.length,2)
 const mild=say('А без острого?')
 assert.match(mild.text,/неострые/)
 assert.deepEqual(first,s.offers[0])
 say('Ок, доставка к 19:00')
 assert.deepEqual(first,s.cart)
 assert.equal(s.at,1140)
 assert.equal(s.step,'zone')
 let offer=say('По городу')
 assert.match(offer.text,/1.020.*Картофель фри.*1.190.*7.170.*170/)
 assert.equal(s.capConsent,7170)
 return conversation
}
test('free delivery suggestion requires explicit consent to exceed 7000',()=>{
 const {s,say}=pair()
 say('Да');assert.equal(c.subtotal(s.cart),5980);assert.equal(s.budget,7000)
 say('Да, увеличить лимит');assert.equal(s.budget,7170)
 assert.equal(c.subtotal(s.cart),7170)
 assert.equal(s.step,'address')
 say('Демо-квартал, 1');say('Картой')
 const receipt=say('Подтверждаю').ticket
 assert.equal(receipt.quote.fee,0);assert.equal(receipt.at,1140)
})
test('refusal keeps the original two dishes and removes the sales pitch',()=>{
 const {s,say}=pair()
 const next=say('Нет, спасибо')
 assert.doesNotMatch(next.text,/фри|не хватает/)
 assert.equal(s.cart.length,2)
 say('1');say('Наличные')
 const receipt=say('Подтверждаю').ticket
 assert.equal(receipt.quote.total,6580);assert.equal(receipt.budget,7000)
 assert.equal(receipt.quote.fee,600)
})
test('second dish detail, price and natural acceptance keep focus',()=>{
 const {s,say}=open('Плов')
 const second=s.offers[1]
 assert.ok(say('А что в составе второго?').text.includes(c.by[second[0][0]].name))
 assert.match(say('Сколько стоит?').text,/3.890/)
 assert.equal(s.cart.length,0)
 say('Возьму второй')
 assert.deepEqual(s.cart,second)
})
test('KZ price and option selection in Russian and Kazakh layouts',()=>{
 const {s,say}=open('маган еки адамга бирдене, острое емес')
 assert.ok(s.k)
 let first=s.offers[0]
 assert.match(say('канша турады').text,/₸/)
 say('біріншісін аламын')
 assert.deepEqual(s.cart,first)
 assert.equal(s.people,2)
})
test('cheaper means lower price while keeping guests and cuisine',()=>{
 const {s,say}=open('азиатское на двоих')
 const before=c.subtotal(s.offers[0])
 const x=say('А можно подешевле?')
 assert.ok(x.groups.length)
 assert.ok(x.groups.every(g=>g.r===1&&c.subtotal(g.lines)<before))
 assert.equal(s.people,2)
})
test('show more excludes the last two variants without dropping topic',()=>{
 const {s,say}=open('Хочу плов')
 const seen=s.offers.flat().map(x=>x[0])
 let x=say('А что ещё есть?')
 assert.ok(x.groups.length)
 assert.ok(x.groups.every(g=>g.lines.every(([id])=>!seen.includes(id)&&c.by[id].title.includes('плов'))))
})
test('negative wording does not put an unwanted item in the cart',()=>{
 const {s,say}=open('Хочу донер')
 say('нет не хочу донер')
 assert.deepEqual(s.cart,[])
 assert.ok(s.offers.every(g=>g.every(([id])=>!c.by[id].title.includes('донер'))))
})
test('six guests receive national dishes and an office group gets varied mains',()=>{
 const family=open('Мы с семьёй, 6 человек, хотим казахскую кухню')
 const g=family.answers[0].groups[0]
 assert.equal(g.r,6);assert.ok(g.lines.every(([id])=>c.by[id].cat==='горячие блюда'))
 const office=open('Нас 12, офисный обед, бюджет 40 000 ₸')
 const a=office.s.offers[0]
 assert.equal(a.length,2);assert.equal(a.reduce((sum,line)=>sum+line[1],0),12)
 assert.ok(c.subtotal(a)<=40000)
})
test('small talk and delivery questions do not erase the offer',()=>{
 const {s,say}=open('Хочу плов')
 const first=structuredClone(s.offers)
 assert.match(say('Как дела?').text,/хорошо/)
 assert.match(say('Сколько стоит доставка?').text,/7.000.*15.000/)
 assert.deepEqual(first,s.offers)
 assert.equal(s.mode,null)
})
test('changed number of guests recalculates servings and preserves budget',()=>{
 const {s,say}=open('Плов на двоих до 15 000 тенге')
 say('Нас теперь 3')
 assert.equal(s.people,3);assert.equal(s.budget,15000)
 assert.equal(s.offers[0][0][1],3)
 assert.equal(c.by[s.offers[0][0][0]].title,'плов чайханский')
})
test('missing restaurant, address question and protein evidence',()=>{
 assert.match(open('Хочу пиццу из ресторана Додо').answers[0].text,/заведения в MK Family нет/)
 assert.match(open('Где находится Wok Point?').answers[0].text,/Keruen City/)
 assert.deepEqual(c.by.MK068.proteins,['говядина'])
 assert.deepEqual(c.by.MK009.proteins,[])
})
test('a short deadline does not silently become an accepted time',()=>{
 let {s,say}=open('Плов на двоих')
 assert.match(say('Ок, доставка через 10 минут').text,/60 минут/)
 assert.ok(s.cart.length);assert.equal(s.at,null)
})
