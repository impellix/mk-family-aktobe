import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeCloud} from '../cloud.js'
import {fresh} from '../dist/engine.js'
import {catalog} from '../dist/catalog.js'
import db from '../dist/menu.json' with {type:'json'}
import {restaurantReply} from '../dist/service.js'
const c=catalog(db)
function guest(t){
 const env={CF_AI_ACCOUNT_ID:'a'.repeat(32),CF_AI_TOKEN:'fake',DB:{prepare:()=>({bind:()=>({run:()=>({meta:{changes:1}})})})}}
 const ai=makeCloud(),s=fresh(),requests=[]
 let output
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  const body=JSON.parse(opts.body)
  requests.push(JSON.parse(body.messages.at(-1).content))
  if(output instanceof Error)throw output
  return Response.json({result:{choices:[{message:{content:typeof output==='string'?output:JSON.stringify(output)}}]}})
 })
 const ask=async(raw,result={plan:'USE'},history=[])=>{
  const before=structuredClone(s),x=restaurantReply(c,s,raw,900)
  output=result
  await ai.understand(env,c,before,s,x,raw,history,900)
  return x
 }
 return {s,requests,ask}
}
test('no keyword or stage whitelist gates hosted inference',async t=>{
 const {ask,requests}=guest(t)
 const lines=['О','как дела','погода','Плов на двоих','первый','нет спасибо','самовывоз','ближайшее время','картой','подтверждаю']
 for(const raw of lines)await ask(raw)
 assert.equal(requests.length,lines.length)
 assert.equal(requests[0].latest,'О')
 assert.ok(requests.some(v=>v.stage==='extra'))
 assert.ok(requests.some(v=>v.stage==='review'))
 assert.equal(requests.at(-1).latest,'[LOCAL_REVIEW]')
})
test('model may interpret an unfamiliar expression and ask an original follow-up',async t=>{
 const {ask,requests}=guest(t)
 const reply=await ask('привет',{plan:'CHAT',lang:'ru',say:'Здравствуйте! Что хочется попробовать сегодня?'})
 assert.equal(reply.model,'gemma')
 const x=await ask('моя душа просит чего-то эдакого',{plan:'ASK',say:'Хочется согреться или просто слегка перекусить?',lang:'ru'},[['хочу на ужин что-нибудь','']])
 assert.equal(x.text,'Хочется согреться или просто слегка перекусить?')
 assert.equal(requests.at(-1).past.length,1)
 const y=await ask('екіншісі болсын',{plan:'ASK',lang:'kk',say:'Тәтті ме, әлде тұзды ма?'},[['не жесем екен','Жылы тамақ па, әлде жеңіл тіскебасар ма?']])
 assert.equal(requests.at(-1).past[0].assistant,'Жылы тамақ па, әлде жеңіл тіскебасар ма?')
 assert.equal(y.text,'Тәтті ме, әлде тұзды ма?')
})
test('open vocabulary query searches actual descriptions and never accepts invented IDs',async t=>{
 const {ask,s}=guest(t)
 const x=await ask('хочется чего-то с тропическим вкусом',{plan:'MATCH',query:'манго',lang:'ru',say:'Попробуем что-нибудь с фруктовой ноткой.'})
 assert.equal(x.model,'gemma')
 assert.ok(x.groups.length)
 assert.ok(s.offers.flat().every(([id])=>c.by[id].info.includes('манго')))
 assert.deepEqual(s.cart,[])
})
test('model responses cannot invent prices, trigger payment, or silently edit the cart',async t=>{
 const {s,ask,requests}=guest(t)
 await ask('плов на двоих')
 await ask('первый')
 const saved=structuredClone(s.cart)
 const x=await ask('мне, пожалуй, хватит и одной порции',{plan:'EDIT',query:'оставь одну'})
 assert.deepEqual(s.cart,saved)
 assert.ok(s.aiEdit)
 assert.match(x.text,/3.390/)
 assert.ok(!JSON.stringify(requests.at(-1)).includes('MK302'))
 const y=await ask('что там',{plan:'EDIT',query:'Подтверждаю',say:'Ваша цена 10 ₸'})
 assert.deepEqual(s.cart,saved)
 assert.ok(!y.ticket)
 assert.doesNotMatch(y.text,/10 ₸/)
})
test('masked inputs still reach inference without the raw content',async t=>{
 const {ask,requests}=guest(t)
 await ask('мой телефон 77001234567',undefined,[['хочу чай','']])
 assert.equal(requests.length,1)
 assert.equal(requests[0].latest,'[PRIVATE]')
 assert.doesNotMatch(JSON.stringify(requests),/77001234567|хочу чай/)
})
test('provider failure cannot interrupt local fulfilment',async t=>{
 const {s,ask}=guest(t)
 const result=await ask('плов на двоих',new DOMException('timeout','TimeoutError'))
 assert.equal(result.inference.code,'timeout')
 assert.ok(s.offers.length)
 const x=await ask('первый','malformed')
 assert.equal(x.inference.code,'filter')
 assert.equal(s.cart[0][1],2)
})


test('the same question can yield one recommendation or a broader list at the model’s discretion',async t=>{
 const {s,ask,requests}=guest(t)
 await ask('хочу сладкое',{plan:'USE',count:1,venues:1})
 assert.equal(s.offers.length,1)
 const x=await ask('хочу сладкое',{plan:'USE',count:6,venues:3})
 assert.equal(x.groups.length,6)
 assert.equal(new Set(x.groups.map(g=>g.r)).size,3)
 const seen=structuredClone(s.offers)
 await ask('сравни варианты',{plan:'COMPARE'})
 assert.equal(requests.at(-1).previous.length,6)
 assert.deepEqual(s.offers,seen)
 await ask('возьму четвертый')
 assert.deepEqual(s.cart,seen[3])
})
test('requested sizes override model preferences and never determine party size',async t=>{
 const {ask,s}=guest(t)
 const x=await ask('покажи 5 десертов из 3 ресторанов на двоих до 7000',{plan:'SEARCH SWEET',count:1,venues:1})
 assert.equal(s.people,2)
 assert.equal(s.budget,7000)
 assert.equal(x.groups.length,5)
 assert.equal(new Set(x.groups.map(g=>g.r)).size,3)
 assert.ok(s.offers.every(g=>c.subtotal(g)<=7000&&g[0][1]===2))
 const before=structuredClone(s.offers)
 await ask('вариант 10')
 assert.deepEqual(s.cart,[])
 assert.deepEqual(s.offers,before)
})
test('the RU and KK fallback accepts high indices and keeps Russian-layout Kazakh separate from portion counts',()=>{
 for(const [start,choice,n] of [['покажи 10 десертов','Вариант 10',10],['маған бес түрлі тәтті көрсетші','үшіншісін аламын',3],['маган бес турли татти корсетши','Нұсқа 5',5]]){
  const s=fresh()
  restaurantReply(c,s,start,900)
  const wanted=s.offers[n-1]
  assert.ok(wanted)
  assert.equal(s.people,0)
  restaurantReply(c,s,choice,900)
  assert.deepEqual(s.cart,wanted)
 }
 const s=fresh()
 restaurantReply(c,s,'покажи 4 бургера',900)
 restaurantReply(c,s,'давай 3 порции',900)
 assert.equal(s.people,3)
 assert.equal(s.cart.length,0)
})
test('another venue can join the basket after explicit consent',()=>{
 for(const raw of ['добавь бургер','а можно еще бургер?']){
  const s=fresh()
  restaurantReply(c,s,'покажи десерты из Sarqyt',900)
  restaurantReply(c,s,'первый',900)
  const saved=structuredClone(s.cart)
  const reply=restaurantReply(c,s,raw,900)
  assert.match(reply.text,/общую корзину/)
  assert.match(reply.text,/бургер/i)
  assert.deepEqual(s.cart,saved)
  assert.ok(!reply.ticket)
  restaurantReply(c,s,reply.choices[0],900)
  assert.deepEqual(s.cart[0],saved[0])
  assert.equal(new Set(s.cart.map(([id])=>c.by[id].r)).size,2)
 }
})


test('shared platter, follow-up and confirmation reach the model individually',async t=>{
 const {s,ask,requests}=guest(t)
 for(const msg of ['а нет нас 5 человек хотим суши сет до 20к тг','а нету ли готового сэта?']){
  const x=await ask(msg,{plan:'SEARCH ROLLS'})
  assert.equal(x.inference.sent,true)
  assert.deepEqual(s.offers,[[['MK484',1]]])
  assert.match(x.text,/Денвер.*170 г/)
  assert.equal(s.people,5)
  assert.equal(s.budget,20000)
 }
 await ask('да')
 assert.equal(requests.length,3)
 assert.deepEqual(s.cart,[['MK484',1]])
})
test('kazakh platter budget and no cooldown for empty response',async t=>{
 const {s,ask,requests}=guest(t)
 const x=await ask('5 адамга суши сет 20 мынга дейин','')
 assert.equal(x.inference.code,'empty')
 assert.match(x.text,/Денвер.*әрқайсысына/)
 const y=await ask('суши сет до 10к','USE')
 assert.equal(requests.length,2)
 assert.equal(y.inference.code,'checked')
 assert.deepEqual(s.offers,[])
})
test('Gemma party size requires guest evidence',async t=>{
 const {s,ask}=guest(t)
 await ask('плов на троих до 13000')
 await ask('Ок, угощать буду лишь двоих',{plan:'PARTY',guests:2})
 assert.equal(s.people,2)
})
test('Gemma cross venue swap requires confirmation',async t=>{
 const {s,ask}=guest(t)
 await ask('плов из афсоны и чизкейк из нан')
 await ask('да')
 await ask('С пловом прощаемся, пусть будет бургер из Таксима',{plan:'SWAP',from:'пловом',to:'бургер из Таксима'})
 assert.ok(s.cart.some(([id])=>id==='MK302'))
 assert.ok(s.bundle.cart.some(([id])=>id==='MK025'))
 await ask('применить замену')
 assert.ok(s.cart.some(([id])=>id==='MK244'))
})
test('Gemma separated order preserves time',async t=>{
 const {s,ask}=guest(t)
 await ask('плов из AFSONA а заодно чизкейк из NAN к 19:00',{plan:'LINES',items:['плов из AFSONA','чизкейк из NAN']})
 assert.equal(s.bundle.settings.at,1140)
})


test('model result cannot reintroduce excluded restaurants',async t=>{
 const {s,ask}=guest(t)
 await ask('здарова, нам бы ченить сладкое на троих до 9к',{plan:'USE'})
 const seen=new Set(s.offers.flat().map(([id])=>c.by[id].r))
 const x=await ask('а есть варианты из других мест?',{plan:'SEARCH',category:'SWEET',traits:[],count:6,venues:3})
 assert.notEqual(x.inference.code,'filter')
 assert.ok(x.groups.length)
 assert.ok(x.groups.every(g=>!seen.has(g.r)))
 assert.equal(s.budget,9000)
 assert.equal(s.people,3)
})
test('platter verification does not commit an order or guess party size',async t=>{
 const {s,ask}=guest(t)
 await ask('на 5 суши сет до 20к',{plan:'USE'})
 assert.deepEqual(s.offers,[[['MK484',1]]])
 const x=await ask('готового сэта нет?',{plan:'VERIFY'})
 assert.match(x.text,/один готовый сет/)
 assert.equal(x.model,'gemma')
 assert.deepEqual(s.cart,[])
})


test('speculative positive traits cannot erase a valid menu response',async t=>{
 const {ask,s}=guest(t)
 const x=await ask('здарова, нам бы ченить сладкое на троих до 9к',{plan:'SEARCH',category:'SWEET',traits:['HONEY','VANILLA','BERRY']})
 assert.ok(x.groups.length)
 assert.ok(s.offers.every(lines=>c.fits(lines,s)))
 assert.equal(s.people,3)
})


test('pizza sharing stays separate from party size across corrections and a new budget',async t=>{
 const {s,ask,requests}=guest(t)
 for(const msg of ["привет, хотим поесть вдвоем, есть пицца с грибами до 6к?","да нет, нам одну большую на двоих, не две","покажи одну грибную пиццу, пожалуйста","а если бюджет до 10к?"]){
  const x=await ask(msg,{plan:'USE',count:4,venues:2})
  assert.equal(x.inference.received,true)
  assert.equal(x.inference.masked,false)
  assert.equal(s.people,2)
  assert.ok(s.offers.length)
  for(const [[id,n]] of s.offers){
   assert.match(c.by[id].title,/пицц/)
   assert.match(c.by[id].info,/гриб|шампин/)
   assert.equal(n,1)
   assert.ok(c.fits([[id,n]],s))
  }
 }
 assert.equal(s.budget,10000)
 assert.equal(requests.length,4)
})
test('declined meat, Kazakh comparison and portion count preserve indices',async t=>{
 const {s,ask,requests}=guest(t)
 const [first,question,pick]=["салем, биз ушеумиз, 12 мынга палау жегимиз келед","қайсысы сиыр етінен? қой етін жемейміз","екіншісін алайық, бірақ екі порция ғана","жок, екеу гана калдыршы, ушиншиси келмейди"]
 await ask(first)
 let x=await ask(question)
 assert.match(x.text,/сиыр еті/)
 assert.equal(s.focus,1)
 assert.deepEqual(s.cart,[])
 await ask(pick)
 assert.deepEqual(s.cart,[['MK301',2]])
 assert.equal(c.subtotal(s.cart),7780)
 assert.equal(requests.length,3)
})
test('rejected ingredients are checked even on a stale choice',async t=>{
 const {s,ask}=guest(t)
 await ask('плов на троих до 12к')
 await ask('какой с говядиной? баранину не едим')
 await ask('первый')
 assert.deepEqual(s.cart,[])
 await ask('второй, но только 2 порции')
 assert.deepEqual(s.cart,[['MK301',2]])
})
test('attempt, accepted provider reply and sanitization are different states',async t=>{
 const {ask,requests}=guest(t)
 const slow=await ask('пицца с грибами на двоих до 6к',new DOMException('timeout','TimeoutError'))
 assert.equal(slow.inference.sent,true)
 assert.equal(slow.inference.received,false)
 assert.equal(slow.inference.code,'timeout')
 assert.ok(slow.groups.every(g=>g.lines[0][1]===1))
 const next=await ask('адрес улица Тестовая 17')
 assert.equal(next.inference.masked,true)
 assert.equal(next.inference.received,true)
 assert.doesNotMatch(JSON.stringify(requests),/Тестовая/)
})


test('Gemma writes a recommendation, a basket question and an order follow-up in one call per turn',async t=>{
 const {ask,s,requests}=guest(t)
 const first=await ask('привет, хотим поесть вдвоем, есть пицца с грибами до 6к?',{plan:'USE',say:'Я бы разделил на двоих [A]. Как вам такой вариант?'})
 assert.equal(first.inference.written,true)
 assert.match(first.text,/разделил на двоих Пицца.*3.990/)
 const added=await ask('первую в корзину',{plan:'USE',say:'В корзине [CART]. Возьмёте к пицце [EXTRA]?'})
 assert.equal(added.inference.written,true)
 assert.match(added.text,/3.990.*Морс.*800/)
 const no=await ask('не, без морса',{plan:'DECLINE',say:'Заберёте сами или удобнее с доставкой?'})
 assert.equal(no.text,'Заберёте сами или удобнее с доставкой?')
 const price=await ask('с доставкой по городу сколько получится?',{plan:'USE',say:'Доставить или заберёте сами?'})
 assert.equal(price.inference.written,true)
 assert.match(price.text,/4.590/)
 assert.deepEqual(s.cart,[['MK032',1]])
 assert.equal(requests.length,4)
 assert.doesNotMatch(JSON.stringify(requests.at(-1)),/MK032|Морс|3.990/)
})
test('free phrasing in Kazakh retains quantity, price and ingredient verification',async t=>{
 const {ask,s}=guest(t)
 await ask('салем, биз ушеумиз, 12 мынга палау жегимиз келед',{plan:'USE',say:'Мен [A] ұсынар едім. Қайсысын қалайсыз?'})
 const q=await ask('қайсысы сиыр етінен? қой етін жемейміз',{plan:'USE',say:'Сізге мына нұсқа көбірек келетін сияқты. [FACT]'})
 assert.equal(q.inference.written,true)
 assert.match(q.text,/сиыр еті/)
 const a=await ask('екіншісін алайық, бірақ екі порция ғана',{plan:'USE',say:'Себетте [CART]. Қасына [EXTRA] қосайын ба?'})
 assert.equal(a.inference.written,true)
 assert.deepEqual(s.cart,[['MK301',2]])
 assert.match(a.text,/7.780/)
})
test('shared weight uses menu evidence while the model supplies advice',async t=>{
 const {ask}=guest(t)
 const a=await ask('нас 5 человек хотим суши сет до 20к тг',{plan:'USE',say:'На компанию можно взять [A]. [SHARE]'})
 assert.equal(a.inference.written,true)
 assert.match(a.text,/11.990.*170 г/)
 const b=await ask('а хватит на пятерых?',{plan:'USE',say:'[FACT] Для перекуса может подойти, а для ужина я бы взял ещё роллы.'})
 assert.match(b.text,/170 г.*перекуса/)
 assert.doesNotMatch(b.text,/₸/)
})
test('unsafe generated prose falls back without discarding a validated order',async t=>{
 const {ask,s}=guest(t)
 await ask('плов на двоих')
 const a=await ask('первый',{plan:'USE',say:'[CART] Уже оплачено за 99 ₸. [EXTRA]?'})
 assert.ok(!a.inference.written)
 assert.doesNotMatch(a.text,/оплачено|99 ₸/)
 assert.deepEqual(s.cart,[['MK302',2]])
 const b=await ask('нет',{plan:'USE',say:'Перевод на карту. Скидка всем!'})
 assert.ok(!b.inference.written)
 assert.doesNotMatch(b.text,/Скидка/)
})


test('when facts are shown separately, only the model asks the next question',async t=>{
 const {ask,s}=guest(t)
 await ask('привет, хотим поесть вдвоем, есть пицца с грибами до 6к?')
 const a=await ask('первую в корзину',{plan:'USE',say:'Может, захватите к ней [EXTRA]?'})
 assert.equal(a.inference.written,true)
 assert.match(a.text,/3.990.*Может, захватите к ней Морс/)
 const b=await ask('не, без морса',{plan:'USE',say:'Заберёте у нас или лучше с доставкой?'})
 assert.equal(b.inference.written,true)
 assert.equal(s.step,'mode')
 const q=await ask('сколько будет с доставкой по городу?',{plan:'USE',say:'Доставить или всё же заберёте сами?'})
 assert.equal(q.inference.written,true)
 assert.match(q.text,/4.590.*\nДоставить/)
 assert.equal(s.cart.length,1)
})
test('unsupported comparisons and unknown slots do not reach a guest',async t=>{
 const {ask}=guest(t)
 for(const say of ['[B] дешевле [A].','Беру [SURPRISE] за вас!','Вам привезут [A] через двадцать минут.']){
  const x=await ask('хочу плов на двоих',{plan:'USE',say})
  assert.ok(!x.written)
  assert.doesNotMatch(x.text,/\[|привезут/)
 }
})


test('Kazakh confirmations and unexpected charges cannot accompany a valid follow-up question',async t=>{
 const {ask,s}=guest(t)
 await ask('салем, биз ушеумиз, 12 мынга палау жегимиз келед')
 const a=await ask('екіншісін алайық, бірақ екі порция ғана',{plan:'USE',say:'Тапсырысыңызды қабылдадық. Қасына [EXTRA] қосайын ба?'})
 assert.doesNotMatch(a.text,/қабылда/)
 assert.match(a.text,/7.780.*Айран/)
 assert.equal(a.inference.written,true)
 assert.equal(a.ticket??null,null)
 await ask('жок айран керек емес')
 const q=await ask('кала ишинде жеткизумен канша?',{plan:'USE',say:'Жеткізу ақысы бөлек төленеді. Жеткізуді таңдайсыз ба, әлде өзіңіз алып кетесіз бе?'})
 assert.match(q.text,/тегін/)
 assert.doesNotMatch(q.text,/төленеді/)
 assert.equal(q.inference.written,true)
 assert.equal(s.cart.length,1)
})
test('malformed model action cannot authorize a change through a valid text field',async t=>{
 const {ask,s}=guest(t)
 const x=await ask('пицца с грибами на двоих до 6к',{plan:{order:'confirm'},say:'Я бы взял на двоих [A].'})
 assert.equal(x.inference.written,true)
 assert.equal(s.cart.length,0)
 assert.equal(x.ticket??null,null)
 assert.match(x.text,/3.990/)
})
