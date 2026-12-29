import {test} from 'node:test'
import assert from 'node:assert/strict'
import db from '../dist/menu.json' with {type:'json'}
import {catalog} from '../dist/catalog.js'
import {run,fresh} from '../dist/engine.js'
import {parse} from '../dist/nlu.js'
import {app} from '../server.js'
const c=catalog(db)
function open(...messages){
 const s=fresh(),say=t=>run(c,s,t,900)
 const answers=messages.map(say)
 return {s,say,answers}
}
test('friendly greetings including slang do not search for salad',()=>{
 for(const t of ['Салам!','сәлем','salem','Ассалаумағалейкум','привееет','Здарова!']){
  const {s,answers}=open(t)
  assert.equal(s.step,'browse',t)
  assert.equal(answers[0].groups.length,0,t)
 }
 assert.equal(open('Салам').s.k,true)
})
test('Latin Kazakh selection, Cyrillic confirmation and delivery',()=>{
 const {s,say}=open('Salem magan eki adamga palau kerek 10000 tengege')
 assert.ok(s.k);assert.equal(s.people,2);assert.equal(s.budget,10000)
 const second=structuredClone(s.offers[1])
 say('ал екіншісі ше')
 assert.equal(s.focus,1);assert.equal(s.cart.length,0)
 assert.match(say('neshe tenge').text,/7.780/)
 say('osyny alam')
 assert.deepEqual(s.cart,second)
 say('joq');say('jetkizu');say('qala ishinde')
 assert.equal(s.zone,'city');assert.equal(s.step,'address')
 say('1');say('кешкі сегізге');say('картамен')
 assert.equal(s.step,'review');assert.equal(s.at,1200)
 const x=say('Растаймын')
 assert.equal(x.ticket.quote.total,7780)
 assert.equal(x.ticket.kind,'order')
 assert.equal(say('Артқа').ticket,undefined)
 assert.deepEqual(s.cart,[])
})
test('Kazakh group sizes, currency in words and mixed language',()=>{
 const {s,say}=open('Сәлеметсіз бе! Біз үшеуміз, он екі мыңға не ұсынасыз?')
 assert.ok(s.k);assert.equal(s.people,3);assert.equal(s.budget,12000)
 say('А можно без острого?');assert.equal(s.spice,'mild')
 assert.equal(s.people,3);assert.equal(s.budget,12000)
 assert.ok(s.offers.every(g=>c.fits(g,s)))
 assert.equal(parse('біз төртеуміз').people,4)
 assert.equal(parse('до 7,5к на двоих').budget,7500)
 assert.equal(parse('к восьми вечера').at,1200)
 assert.equal(parse('плоф').topic,'плов')
})
test('preference survives new portion count, budget and exclusions',()=>{
 const {s,say}=open('Хочу пиццу','а есть с курицей?','на двоих','без лука','до 9000')
 assert.equal(s.people,2);assert.equal(s.budget,9000)
 assert.equal(s.topic,'пицц');assert.ok(s.diets.includes(0))
 for(const g of s.offers){
  assert.ok(c.fits(g,s))
  for(const [id] of g){assert.match(c.by[id].info,/кури/);assert.doesNotMatch(c.by[id].info,/лук/)}
 }
 assert.ok(s.offers.length)
 const old=structuredClone(s.offers)
 assert.match(say('напомни мои пожелания').text,/9.000/)
 assert.deepEqual(s.offers,old)
})
test('changing party size recomputes a per-person budget',()=>{
 const {s,say}=open('плов на двоих','по 4к на человека')
 assert.equal(s.budget,8000)
 say('нет нас теперь трое')
 assert.equal(s.people,3);assert.equal(s.budget,12000)
 assert.match(say('сколько на человека?').text,/3.390/)
 assert.equal(s.cart.length,0);assert.equal(s.people,3)
})
test('options, comparison, focus, correction and undo are distinct actions',()=>{
 const {s,say}=open('Плов')
 const [first,second]=structuredClone(s.offers)
 assert.match(say('Чем отличаются?').text,/500/)
 assert.ok(say('А что во втором варианте?').text.includes(c.by[second[0][0]].name))
 assert.equal(s.cart.length,0)
 say('беру его');assert.deepEqual(s.cart,second)
 say('ой, поменяй на первый');assert.deepEqual(s.cart,first)
 say('верни как было');assert.deepEqual(s.cart,second)
})
test('use pronouns without misreading мне as negation',()=>{
 for(const t of ['мне второй','мне 2 вариант','беру второй']){
  const {s,say}=open('хочу плов')
  const second=structuredClone(s.offers[1]);say(t);assert.deepEqual(s.cart,second,t)
 }
 const {s,say}=open('хочу плов')
 say('не второй');assert.deepEqual(s.cart,[])
})
test('negative correction is not a multi-dish request',()=>{
 for(const t of ['не плов, а манты','палау емес манты']){
  const {s}=open('плов на двоих',t)
  assert.equal(s.topic,'мант')
  assert.ok(s.offers.length)
  assert.ok(s.offers.flat().every(([id])=>/мант/.test(c.by[id].title)))
  assert.equal(s.people,2)
 }
})
test('two mains and drink, Kazakh correction, undo and limit guard',()=>{
 const {s,say}=open('Маған екі палау мен бір айран, 10000 тг','бірінші')
 const before=structuredClone(s.cart)
 assert.deepEqual(before.map(a=>a[1]),[2,1])
 assert.equal(c.subtotal(before),8670)
 say('бір палауды алып тасташы')
 assert.deepEqual(s.cart.map(a=>a[1]),[1,1])
 say('артқа');assert.deepEqual(s.cart,before)
 say('добавь еще один плов');assert.deepEqual(s.cart,before)
 say('убери айран');assert.equal(s.cart.length,1)
})
test('retry bundle after low budget retains both requested products',()=>{
 const {s,say}=open('Можно два плова и один айран до 3000?')
 assert.equal(s.offers.length,0)
 say('тогда до 10000')
 assert.ok(s.offers.length)
 assert.deepEqual(s.offers[0].map(x=>x[1]),[2,1])
})
test('spoken substitutions work in either word order and preserve quantity',()=>{
 for(const t of ['а можно вместо плова манты?','манты вместо плова','замени плов на манты','палаудың орнына манты']){
  const {s}=open('плов на двоих','первый',t)
  assert.equal(s.cart.length,1,t);assert.match(c.by[s.cart[0][0]].title,/мант/,t)
  assert.equal(s.cart[0][1],2,t)
 }
})
test('adult and child portions with a single restaurant per offer',()=>{
 for(const t of ['2 взрослых и ребёнок','двое взрослых и один ребёнок','екі ересек және бір бала']){
  const {s}=open(t,'до 8к')
  assert.equal(s.people,3,t);assert.ok(s.offers.length,t)
  for(const lines of s.offers){
   const [[adult,a],[kid,k]]=lines
   assert.equal(a,2);assert.equal(k,1)
   assert.equal(c.by[kid].cat,'детское меню')
   assert.equal(c.by[kid].r,c.by[adult].r);assert.ok(c.fits(lines,s))
  }
 }
})
test('fish restriction, unknown ingredients and allergy stop',()=>{
 const {s,say}=open('суши','без рыбы')
 assert.ok(s.diets.includes(4));assert.ok(s.offers.length)
 for(const [id] of s.offers.flat())assert.doesNotMatch(c.by[id].info,/рыб|лосос|кревет|краб/)
 assert.match(say('там есть орехи?').text,/кухня/)
 assert.equal(say('у меня аллергия на орехи').ticket.kind,'allergy')
 say('назад');say('да');assert.ok(s.hold);assert.deepEqual(s.cart,[])
 say('Новый заказ');assert.equal(s.hold,undefined)
})
test('checkout understands several slots at once without confirming on its own',()=>{
 const {s,say}=open('хочу плов','первый','доставка в Нур-Сити к восьми вечера, оплачу картой')
 assert.equal(s.zone,'suburb');assert.equal(s.step,'address')
 assert.equal(s.at,1200);assert.equal(s.pay,'Карта')
 assert.equal(say('1').ticket,null)
 assert.equal(s.step,'review');assert.equal(say('да').ticket,null)
 assert.equal(say('подтверждаю').ticket.quote.fee,600)
})
test('recalculate portions in the cart without adding duplicates',()=>{
 const {s,say}=open('плов на двоих','мне нравится второй','нет спасибо')
 assert.deepEqual(s.cart,[['MK301',2]])
 say('а если на троих?');assert.equal(s.cart[0][1],2)
 say('да');assert.equal(s.cart[0][1],3)
 say('нас теперь четверо');assert.equal(s.cart[0][1],4)
 say('верни как было');assert.equal(s.cart[0][1],3)
})
test('an optional item can be priced or declined using a pronoun',()=>{
 const {s,say}=open('плов','первый')
 assert.match(say('А сколько с ним?').text,/3.390.*5.280/)
 assert.equal(s.cart.length,1)
 say('давай без него')
 assert.equal(s.step,'mode');assert.ok(!s.hold)
})
test('bounded history carries no raw chat text and clears on reset',()=>{
 const {s,say}=open('хочу плов кодовоеслово')
 for(let i=2;i<12;i++)say('нас '+i)
 assert.equal(s.history.length,6)
 assert.ok(!JSON.stringify(s).includes('кодовоеслово'))
 say('сброс');say('назад')
 assert.equal(s.people,0);assert.deepEqual(s.offers,[])
})
test('resume returns only the current session and never accepts injected order data',async t=>{
 const {server}=app({},':memory:')
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>server.close())
 async function post(path,body){
  const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  assert.equal(r.status,200);return r.json()
 }
 const a=await post('chat',{text:'ҚАЗ'}),b=await post('chat',{text:'RU'})
 assert.notEqual(a.sid,b.sid)
 assert.equal((await post('resume',{sid:a.sid,s:b.s})).s.k,true)
 assert.equal((await post('resume',{sid:b.sid})).s.k,false)
 assert.deepEqual(await post('resume',{sid:'sandbox'}),{})
 assert.deepEqual(await post('resume',{}),{})
})
