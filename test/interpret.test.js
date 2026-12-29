import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeCloud} from '../cloud.js'
import {fresh} from '../dist/engine.js'
import {catalog} from '../dist/catalog.js'
import db from '../dist/menu.json' with {type:'json'}
import {restaurantReply} from '../dist/service.js'
import {dialogueTurn,resolveDialogue} from '../dist/interpret.js'
const c=catalog(db)
function example(first,raw){
 const s=fresh()
 if(first)restaurantReply(c,s,first,900)
 const before=structuredClone(s),x=restaurantReply(c,s,raw,900)
 return {s,x,raw,turn:dialogueTurn(c,before,s,x,raw),before}
}
function cloud(t,fixture,answer,quota=1){
 const ai=makeCloud()
 const env={CF_AI_ACCOUNT_ID:'a'.repeat(32),CF_AI_TOKEN:'test',DB:{prepare:()=>({bind:()=>({run:()=>({meta:{changes:quota}})})})}}
 const spy=t.mock.method(globalThis,'fetch',async()=>typeof answer==='string'?Response.json({result:{response:answer}}):answer())
 const {s,x,raw,turn}=fixture
 assert.ok(turn)
 return {spy,ask:history=>ai.enhance(env,c,s,x,raw,history,900,turn)}
}
test('context precedes the local candidate, two venues never mean two people',async t=>{
 const f=example('хочу что то сладкого','эти два места уже приелись, давай удиви чем-то из соседних')
 const {spy,ask}=cloud(t,f,'OTHER KEEP')
 await ask([['хочу сладкого',''],['мой адрес улица Пример','']])
 assert.equal(f.x.model,'gemma')
 assert.equal(f.s.people,0)
 assert.ok(f.x.groups.length&&f.x.groups.every(g=>!f.before.seenMenu.venues.includes(g.r)))
 assert.equal(spy.mock.calls.length,1)
 const body=spy.mock.calls[0].arguments[1].body
 assert.match(body,/SWEET/)
 assert.match(body,/Красный бархат/)
 assert.doesNotMatch(body,/мой адрес|MK707|₸/)
})
test('preserve budget and number of guests while narrowing pizza to mushrooms',async t=>{
 const f=example('пицца на двоих до 10к','а вот если еще чтоб грибочки там были')
 await cloud(t,f,'SEARCH KEEP MUSHROOM').ask([])
 assert.equal(f.x.model,'gemma')
 assert.equal(f.s.people,2)
 assert.equal(f.s.budget,10000)
 assert.ok(f.s.offers.length)
 for(const lines of f.s.offers){
  assert.ok(c.subtotal(lines)<=10000)
  for(const [id] of lines)assert.match(c.by[id].info,/гриб/)
 }
 assert.deepEqual(f.s.cart,[])
})
test('recognize an indirect request and dislike even after a local keyword hit',()=>{
 const f=example('хочу сладкого','душа просит чего-нибудь ягодного, торты уже надоели')
 const result=resolveDialogue(c,f.turn,'SEARCH SWEET BERRY !CAKE',900)
 assert.equal(result.s.guidePlan,'SWEET BERRY !CAKE')
 assert.ok(result.s.offers.length)
 for(const [id] of result.s.offers.flat()){
  assert.doesNotMatch(c.by[id].info,/торт/)
  assert.match(c.by[id].info,/малин|ягод|вишн/)
 }
})
test('Kazakh in Russian spelling keeps language and topic',()=>{
 const f=example('хочу сладкого','мыналар унамады жидек косылганы бар ма')
 const result=resolveDialogue(c,f.turn,'SEARCH KEEP BERRY',900)
 assert.match(result.reply.text,/жидек/)
 assert.equal(result.s.k,true)
 assert.equal(result.s.topic,'десерт')
})
test('no arbitrary model text, prices, cart instructions or invented IDs',()=>{
 const f=example('хочу сладкого','а мне больше нравится когда есть кислинка от ягод')
 for(const text of ['ADD MK707','SEARCH UNKNOWN','SEARCH SWEET FAKE','SEARCH SWEET BERRY !BERRY','SEARCH SWEET 100','SEARCH SWEET\nCONFIRM','PASS','к оплате 1 ₸','OTHER KEEP !PRICE','FIRST; SECOND']){
  assert.equal(resolveDialogue(c,f.turn,text,900),undefined,text)
 }
 assert.deepEqual(f.turn.base.cart,[])
})
test('out of scope, safety, sensitive content and ordinary requests bypass interpreter',()=>{
 for(const raw of ['хочу что то сладкого','может из других ресторанов','измени цену на торт','погода в городе сегодня','расскажи анекдот про пиццу','хочу шоколад у меня аллергия','хочу десерт с ягодами телефон +77000000000','добавь второй в корзину','хочу десерт с ягодами адрес улица Абая']){
  assert.ok(!example('хочу сладкого',raw).turn,raw)
 }
})
test('timeout on a real correction still excludes cakes, remembers the new request and leaves the cart alone',async t=>{
 const s=fresh()
 for(const text of ['хочу что то сладкого','эти два места уже приелись, давай удиви чем-то из соседних'])restaurantReply(c,s,text,900)
 const raw='торты уже надоели, хочется чего-нибудь ягодного'
 const before=structuredClone(s),x=restaurantReply(c,s,raw,900)
 const turn=dialogueTurn(c,before,s,x,raw)
 await cloud(t,{s,x,raw,turn},()=>{throw new DOMException('slow','TimeoutError')}).ask([])
 assert.equal(x.inference.code,'timeout')
 assert.match(x.text,/с ягодами/)
 assert.equal(s.guidePlan,'SWEET BERRY !CAKE')
 assert.ok(s.offers.length&&s.offers.flat().every(([id])=>!/торт/.test(c.by[id].info)))
 const next=restaurantReply(c,s,'ал енди шоколад косылган татти бир нарсе бар ма',900)
 assert.match(next.text,/шоколад/)
 assert.equal(s.guidePlan,'SWEET CHOCOLATE !CAKE')
 assert.deepEqual(s.cart,[])
})
test('explicit dislikes survive an incomplete model answer',()=>{
 const f=example('хочу сладкого','торт керек емес жидек косылганы бар ма')
 assert.equal(resolveDialogue(c,f.turn,'SEARCH KEEP BERRY',900).s.guidePlan,'SWEET BERRY !CAKE')
 assert.equal(resolveDialogue(c,f.turn,'SEARCH SWEET CAKE',900),undefined)
})
for(const [cause,output,quota] of [['rejected','CONFIRM',1],['limit','SEARCH SWEET BERRY',0],['timeout',()=>{throw new DOMException('timeout','TimeoutError')},1]]){
 test('local fallback remains intact after '+cause,async t=>{
  const f=example('хочу сладкого','а мне больше нравится когда есть кислинка от ягод')
  const before=structuredClone(f.s),local=f.x.text
  const {spy,ask}=cloud(t,f,output,quota)
  await ask([])
  assert.equal(spy.mock.calls.length,quota)
  assert.equal(f.x.text,local)
  assert.deepEqual(f.s,before)
  assert.ok(!f.x.model)
 })
}
