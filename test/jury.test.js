import {test} from 'node:test'
import assert from 'node:assert/strict'
import db from '../dist/menu.json' with {type:'json'}
import {catalog} from '../dist/catalog.js'
import {run,fresh} from '../dist/engine.js'
import {whatsapp} from '../server.js'
const c=catalog(db)
function open(...messages){
 const s=fresh(),ask=t=>run(c,s,t,900)
 const answers=messages.map(ask)
 return {s,ask,answers}
}
test('unrecognized source is explicit, comes with a catalog alternative and is counted',()=>{
 for(const q of ['Хочу плов из Луны','Сделайте суши из дракона','Хочу бургер из ресторана Радуга']){
  const {s,answers:[x]}=open(q)
  assert.match(x.text,/не нашёл|нет/);assert.match(x.metric,/^miss:/)
  assert.ok(x.groups.length);assert.ok(x.groups.every(g=>g.lines.every(([id])=>c.by[id].r===g.r)))
  assert.equal(s.cart.length,0)
 }
})
test('change language with the next constraint and retain party size',()=>{
 const {s,ask}=open('маған бес адамға бесбармақ керек')
 assert.ok(s.k);assert.match(ask('а без мяса?').text,/Состав неполный/)
 assert.ok(!s.k);assert.equal(s.people,5)
})
test('separate meal choices, amounts and operator notes in RU and KK',()=>{
 for(const q of ['Нас 4, один вегетарианец, остальные хотят мясо','Трое хотят мясо, один вегетарианец','Біз төртеуміз, бір адамға етсіз, қалғанына етпен']){
  const {s,ask}=open(q)
  assert.equal(s.people,4,q)
  const [[a,v],[b,m]]=s.offers[0]
  assert.equal(v,1);assert.equal(m,3)
  assert.equal(c.by[a].r,c.by[b].r)
  assert.ok(c.valid(c.by[a],{...s,diets:[2]}));assert.ok(c.by[b].proteins.length>0)
  for(const t of ['Первый','Нет','Самовывоз','20:00','картой'])ask(t)
  assert.deepEqual(ask('Подтверждаю').ticket.split,{veg:1,meat:3,total:4})
 }
})
test('mixed party asks for counts when ambiguous',()=>{
 const {s,ask,answers}=open('часть вегетарианцы, остальные едят мясо')
 assert.match(answers[0].text,/Сколько порций/);assert.equal(s.cart.length,0)
 ask('одна без мяса и три с мясом');assert.equal(s.people,4)
})
test('over-budget bundle gives cost and cannot be ordered without consent',()=>{
 const {s,ask,answers:[x]}=open('Два плова и один айран до 3000')
 assert.ok(x.groups[0].over);assert.match(x.text,/8.670/);assert.match(x.metric,/^miss:/)
 ask('Да');assert.equal(s.cart.length,0)
})
test('a drink in the cart only triggers a food suggestion',()=>{
 const {s,ask}=open('плов и айран','первый')
 const extra=c.by[s.extra];assert.equal(s.step,'extra')
 assert.match(extra.cat,/салат|десерт|закуск/);assert.equal(extra.r,c.by[s.cart[0][0]].r)
 ask('нет');ask('доставка');ask('по городу')
 assert.equal(s.step,'address');assert.equal(s.cart.length,2)
})
test('known caution terms reach the desk without raw user text',()=>{
 for(const [q,tag] of [['без орехов','орехи'],['без свинины','свинина'],['Жаңғақсыз тамақ керек','орехи'],['аллергия на арахис','арахис']]){
  const {s,answers:[x]}=open(q+' тестовоеслово')
  assert.ok(s.hold,q);assert.ok(x.ticket.allergens.includes(tag),q)
  assert.ok(!JSON.stringify(x.ticket).includes('тестовоеслово'))
 }
})
test('concise WhatsApp message keeps the amount and next action',()=>{
 const {answers:[x]}=open('Хочу плов')
 const out=whatsapp(c,x)
 assert.ok(out.length<1590);assert.match(out,/3.390/);assert.match(out,/1 \/ 2/)
 assert.match(whatsapp(c,{text:'слово '.repeat(500)+'\nИтого 1200 ₸',choices:['Растаймын'],groups:[]},true),/Итого 1200 ₸[\s\S]*Растаймын$/)
})
