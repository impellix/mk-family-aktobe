import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {makeCloud} from '../cloud.js'
import {run,fresh} from '../dist/engine.js'
import {catalog} from '../dist/catalog.js'
import db from '../dist/menu.json' with {type:'json'}
const c=catalog(db)
function setup(t){
 const sql=new DatabaseSync(':memory:')
 t.after(()=>sql.close())
 sql.exec(readFileSync(new URL('../drizzle/0001_ai_budget.sql',import.meta.url),'utf8'))
 const env={CF_AI_ACCOUNT_ID:'a'.repeat(32),CF_AI_TOKEN:'test-only',DB:{prepare:q=>({bind:(...args)=>({run:()=>({meta:sql.prepare(q).run(...args)})})})}}
 const ai=makeCloud(),s=fresh()
 const ask=async (text,history)=>{
  const x=run(c,s,text,900)
  const state=structuredClone(s)
  await ai.enhance(env,c,s,x,text,history)
  assert.deepEqual(s,state)
  return x
 }
 return {ai,s,ask,env,sql}
}
const reply=text=>Response.json({success:true,result:{choices:[{message:{content:text}}]}})
test('Russian and Kazakh cloud chat, canned greeting cache and isolated first messages',async t=>{
 const {ask,sql}=setup(t)
 const spy=t.mock.method(globalThis,'fetch',async (url,options)=>reply(JSON.parse(options.body).messages[1].content==='Привет'?'Привет! Хочется чего-нибудь сытного?':'Сәлем! Не жегіңіз келеді?'))
 for(const msg of ['Привет','Привет','Сәлем'])assert.equal((await ask(msg)).model,'gemma')
 assert.equal(spy.mock.calls.length,2)
 assert.equal(sql.prepare('SELECT calls FROM demo_ai_budget').get().calls,2)
 const [url,o]=spy.mock.calls[1].arguments
 assert.ok(url.startsWith('https://api.cloudflare.com/'))
 assert.ok(!o.body.includes('Привет'))
 assert.equal(o.redirect,'error')
})
test('read-only classification uses existing catalog prices',async t=>{
 const {ask,s}=setup(t)
 const spy=t.mock.method(globalThis,'fetch',async()=>reply('PRICE'))
 await ask('Плов на двоих до 8к')
 const r=await ask('Сильно по карману ударит?')
 assert.match(r.text,/6.780/)
 assert.equal(r.model,'gemma')
 assert.equal(s.cart.length,0)
 assert.equal(spy.mock.calls.length,1)
 assert.doesNotMatch(spy.mock.calls[0].arguments[1].body,/Плов|8000|6780|"sid"/)
})
test('no cloud for sensitive input, orders or missing secrets',async t=>{
 const {ask,env}=setup(t)
 const spy=t.mock.method(globalThis,'fetch',async()=>reply('bad'))
 for(const msg of ['Меня зовут Асель','Мой телефон 89990000000','Плов на двоих до 8к','Вариант 1','У меня аллергия на орехи'])await ask(msg)
 delete env.CF_AI_TOKEN
 await ask('Привет')
 assert.equal(spy.mock.calls.length,0)
})
test('rejects unsupported prices or actions',async t=>{
 const {ask}=setup(t)
 t.mock.method(globalThis,'fetch',async()=>reply('Скидка 90%, заказ оформлен. Чего хотите?'))
 const x=await ask('Привет')
 assert.equal(x.model,undefined)
 assert.doesNotMatch(x.text,/90%/)
})
for(const reason of ['timeout','429','503','invalid'])test('automatic fallback on '+reason,async t=>{
 const {ask,env,ai}=setup(t)
 const spy=t.mock.method(globalThis,'fetch',async()=>{
  if(reason==='timeout')throw new DOMException('timeout','TimeoutError')
  if(reason==='invalid')return Response.json({})
  return new Response('',{status:+reason})
 })
 const turn=await ask('Привет')
 assert.equal(turn.model,undefined)
 assert.equal(turn.conversation,true)
 if(reason==='timeout'){
  assert.equal(ai.status(env),'enabled')
  await ask('Сәлем')
  assert.equal(spy.mock.calls.length,2)
  return
 }
 assert.equal(ai.status(env),'reserve')
 await ask('Сәлем')
 assert.equal(spy.mock.calls.length,1)
})
test('D1 daily cap cannot be overspent by two concurrent requests',async t=>{
 const {ai,env,sql}=setup(t)
 const spy=t.mock.method(globalThis,'fetch',async()=>reply('Привет! Хочется чего-нибудь сытного?'))
 sql.prepare('INSERT INTO demo_ai_budget VALUES (1,?,849)').run(Math.floor(Date.now()/86400000))
 await Promise.all([ai,makeCloud()].map(async handler=>{
   const s=fresh()
   await handler.enhance(env,c,s,run(c,s,'Привет',900),'Привет')
 }))
 assert.equal(spy.mock.calls.length,1)
 assert.equal(sql.prepare('SELECT calls FROM demo_ai_budget').get().calls,850)
})
test('switches languages without converting a memory question to an order time',async t=>{
 const {ask,s}=setup(t)
 const spy=t.mock.method(globalThis,'fetch',async()=>reply(s.k?'Сіз туған күніңізді тойлап жатырсыз.':'Вы с друзьями на берегу реки.'))
 const first='У меня сегодня день рождения!'
 await ask(first)
 const second='Достарыммен өзен жағасында отырмыз. Бүгін нені тойлап жатқанымды есіңе түсірші.'
 const res=await ask(second)
 assert.equal(s.k,true)
 assert.equal(s.companions,'friends')
 const before=s.at
 const x=await ask('А где мы сейчас и с кем?',[[second,res.text]])
 assert.equal(x.model,'gemma')
 assert.equal(s.k,false)
 assert.equal(s.at,before)
 assert.equal(s.step,'browse')
 const {messages}=JSON.parse(spy.mock.calls.at(-1).arguments[1].body)
 assert.match(messages[0].content,/birthday/)
 assert.match(messages[0].content,/friends/)
 assert.equal(messages[1].content,second)
 assert.equal(messages[2].content,res.text)
 assert.equal((await ask('Сначала')).cleared,true)
 assert.equal(s.occasion,undefined)
 assert.equal(s.companions,undefined)
 assert.equal(fresh().occasion,undefined)
})
test('model sees only short non-sensitive turns, skips repeats and preserves emoji greetings',async t=>{
 const {ask}=setup(t)
 const spy=t.mock.method(globalThis,'fetch',async()=>reply('Как прошёл ваш день?'))
 const x=await ask('Мне грустно 😞',[['лишняя пара','Слишком давно'],['Добрый день','Добрый день!'],['Как дела','Хорошо'],['Давай поболтаем','Давайте'],['Мой телефон 87770000000','не передавать'],['Привет','Как прошёл ваш день?'],['Менің атым Айгүл','не передавать']])
 assert.equal(x.inference.code,'filter')
 assert.notEqual(x.model,'gemma')
 const body=spy.mock.calls[0].arguments[1].body
 assert.doesNotMatch(body,/лишняя|8777|Айгүл|не передавать/)
 assert.match(body,/Привет/)
})
test('Kazakh advice uses actual dish descriptions without losing verified totals',async t=>{
 const {ask,s}=setup(t)
 const spy=t.mock.method(globalThis,'fetch',async()=>reply('Қой етін ұнатсаңыз, алғашқы нұсқаны таңдаған жөн.'))
 await ask('Екі адамға палау керек, тоғыз мың теңгеге дейін')
 const x=await ask('Қайсысын ұсынасың? Неге?')
 assert.match(x.text,/Қой етін/)
 assert.match(x.text,/6.780/)
 assert.equal(s.cart.length,0)
 const body=spy.mock.calls[0].arguments[1].body
 assert.match(body,/Қой еті/)
 assert.match(body,/мейіз/)
 assert.doesNotMatch(body,/6780|9000/)
})
test('recall spice and mixed preferences in the fallback without a model',async t=>{
 const {ask,s}=setup(t)
 await ask('Хочу что-то неострое')
 assert.match((await ask('Что я люблю?')).text,/без острого/)
 await ask('Сначала')
 await ask('Хочу на троих')
 await ask('Только я не ем мясо')
 assert.equal(s.people,3)
 assert.match((await ask('А что я не ем?')).text,/без мяса для 1 из 3/)
})
test('the next turn can recall the user even after a timeout',async t=>{
 const {ask}=setup(t)
 let n=0
 const spy=t.mock.method(globalThis,'fetch',async()=>{
  if(!n++)throw new DOMException('timeout','TimeoutError')
  return reply('Сіз өзен жағасындасыз.')
 })
 const msg='Мы с друзьями на берегу реки.'
 const first=await ask(msg)
 assert.equal(first.conversation,true)
 const next=await ask('Біз қазір қайдамыз?',[[msg,first.text]])
 assert.equal(next.model,'gemma')
 assert.match(spy.mock.calls.at(-1).arguments[1].body,/на берегу реки/)
})
test('mixed ingredient names in Kazakh are replaced by the verified comparison',async t=>{
 const {ask}=setup(t)
 t.mock.method(globalThis,'fetch',async()=>reply('Баранина мен изюмдің дәмі ерекше.'))
 await ask('Екі адамға палау керек, тоғыз мың теңгеге дейін')
 const x=await ask('Қайсысын ұсынасың? Неге?')
 assert.equal(x.model,undefined)
 assert.match(x.text,/қой еті/)
 assert.match(x.text,/мейіз/)
 assert.match(x.text,/6.780/)
})
import {restaurantReply} from '../dist/service.js'
for(const code of ['SOUP','SELL 4','ASK','429'])test('limited semantic routing '+code,async t=>{
 const {ai,s,env}=setup(t)
 const msg='маган казанда писетин бирдене жегим келед'
 const x=restaurantReply(c,s,msg,900)
 assert.ok(x.semantic);assert.ok(s.k)
 const spy=t.mock.method(globalThis,'fetch',async()=>Response.json({result:{response:code}},{status:code==='429'?429:200}))
 await ai.enhance(env,c,s,x,msg,[['чужая история','не передавать']],900)
 assert.equal(spy.mock.calls.length,1)
 assert.equal(JSON.parse(spy.mock.calls[0].arguments[1].body).messages.length,2)
 assert.equal(s.cart.length,0);assert.ok(!x.ticket);assert.ok(s.k)
 if(code==='SOUP'){assert.equal(x.inference.code,'intent');assert.equal(s.topic,'суп');assert.ok(s.offers.length)}
 else {assert.equal(s.offers.length,0);assert.match(x.text,/сорпа/)}
})
test('ranking uses only the menu evidence, saves focus and blocks unsupported facts',async t=>{
 const {ai,s,env}=setup(t)
 let response='B SAVE'
 const spy=t.mock.method(globalThis,'fetch',async()=>reply(response))
 restaurantReply(c,s,'на двоих пиццу до 10к',900)
 const msg='Что бы ты взял на моем месте?'
 const x=restaurantReply(c,s,msg,900)
 assert.ok(x.rank&&x.useCloud)
 await ai.enhance(env,c,s,x,msg,[['Имя из памяти','лишний текст']],900)
 const messages=JSON.parse(spy.mock.calls[0].arguments[1].body).messages
 assert.equal(messages.length,2);assert.doesNotMatch(JSON.stringify(messages),/Имя из памяти/)
 assert.equal(x.model,'gemma');assert.equal(s.focus,1);assert.match(x.text,/1.110/)
 response='A SAVE'
 const y=restaurantReply(c,s,msg,900),baseline=y.text
 await ai.enhance(env,c,s,y,msg,[],900)
 assert.equal(y.text,baseline);assert.equal(y.inference.code,'filter')
 const item=structuredClone(s.offers[s.focus])
 restaurantReply(c,s,'выбираю этот',900);assert.deepEqual(s.cart,item)
})
test('a numeric budget stays server-side during semantic retrieval',async t=>{
 const {ai,s,env}=setup(t)
 const spy=t.mock.method(globalThis,'fetch',async()=>reply('PLOV'))
 const msg='бизге 2 адамга 7000 тг казанда писетин тамак жегим келед'
 const x=restaurantReply(c,s,msg,900);assert.ok(x.semantic)
 await ai.enhance(env,c,s,x,msg,[],900)
 const messages=JSON.parse(spy.mock.calls[0].arguments[1].body).messages
 assert.doesNotMatch(messages.at(-1).content,/\d/)
 assert.equal(s.people,2);assert.equal(s.budget,7000)
 assert.equal(x.model,'gemma');assert.equal(c.subtotal(s.offers[0]),6780)
 assert.ok(s.offers.every(g=>c.fits(g,s)))
})
test('numbered reasons are resolved against the current pair only',async t=>{
 const {ai,s,env}=setup(t)
 restaurantReply(c,s,'на двоих пиццу до 10к',900)
 const msg='кайсысын усынар един'
 const x=restaurantReply(c,s,msg,900)
 assert.ok(x.rank)
 t.mock.method(globalThis,'fetch',async(url,args)=>{
  const body=JSON.parse(args.body)
  const n=body.messages[0].content.match(/(\d+) = [^\n]+ \/ SAVE/)[1]
  return reply(n)
 })
 await ai.enhance(env,c,s,x,msg,[],900)
 assert.equal(x.model,'gemma');assert.equal(s.focus,1);assert.ok(s.k)
 assert.match(x.text,/1.110/);assert.equal(s.cart.length,0)
 const lines=structuredClone(s.offers[1]);restaurantReply(c,s,'соны алам',900);assert.deepEqual(s.cart,lines)
})
