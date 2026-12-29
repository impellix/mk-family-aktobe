import {test} from 'node:test'
import assert from 'node:assert/strict'
import {conversationEntry,selectHistory,transcriptIndex,transcriptAnswer,matchingTurn} from '../dist/memory.js'
import {fresh,run} from '../dist/engine.js'
import {catalog} from '../dist/catalog.js'
import db from '../dist/menu.json' with {type:'json'}
import {correctKazakh,rememberedShade} from '../cloud.js'
const record=(user,answer='Спасибо, что рассказали.')=>conversationEntry(user,{text:answer,conversation:true,model:'gemma'},30000000)
const many=()=>Array.from({length:150},()=>record('Сегодня гуляю по парку.'))
test('retrieves a distant statement in a different language after serialization',()=>{
 const original=many()
 original[22]=record('Мой любимый цвет — бирюзовый.')
 const log=JSON.parse(JSON.stringify(original))
 const q='Менің сүйікті түсім қандай еді, есіңде ме?'
 const matches=selectHistory(log,q)
 assert.equal(matchingTurn(log,q),22)
 assert.ok(matches.some(([s])=>s.includes('бирюзовый')))
 assert.ok(matches.length<=6)
 assert.ok(matches.flat().join('').length<=1200)
 assert.equal(selectHistory([],q).length,0)
})
test('keeps latest correction and the start in long conversations',()=>{
 const log=many()
 log[0]=record('Мне грустно.')
 log[13]=record('Мой любимый цвет синий.')
 log[44]=record('Теперь мой любимый цвет зелёный.')
 const q='Мой любимый цвет помнишь?'
 assert.equal(matchingTurn(log,q),44)
 assert.match(selectHistory(log,q).flat().join(' '),/зелёный/)
 assert.equal(selectHistory(log,'Какое у меня было настроение в самом начале?')[0][0],'Мне грустно.')
})
test('exact lookups are local and preserve wording, including after many turns',()=>{
 const log=many()
 log[0]=record('Бүгін менің туған күнім!')
 log[89]=record('Тогда я рисовал акварелью.')
 for(const q of ['Что я написал первым?','Какое было моё первое сообщение?','Ең бірінші не жаздым?','Менің алғашқы хабарламам қандай еді?']){
  assert.equal(transcriptIndex(q),0,q)
  assert.deepEqual(selectHistory(log,q),[])
 }
 assert.match(transcriptAnswer(log,transcriptIndex('Покажи сообщение номер 90'),false),/акварелью/)
 assert.match(transcriptAnswer(log,0,true),/Бүгін менің туған күнім!/)
 assert.doesNotMatch(transcriptAnswer([],0,true),/туған/)
 assert.equal(transcriptIndex('Берём первый вариант'),undefined)
})
test('no private data or order history in selected excerpts',()=>{
 for(const v of ['Менің атым Айгүл','Мой телефон 87770000000','У меня аллергия','Төлем туралы','Мой адрес дома','Мой заказ'])assert.equal(record(v),undefined)
 const large=Array.from({length:25},()=>record('а'.repeat(175),'б'.repeat(320)))
 const h=selectHistory(large,'Что мы обсуждали?')
 assert.ok(h.flat().join('').length<=1200)
 assert.deepEqual(selectHistory(large,'Мой адрес дома'),[])
 assert.deepEqual(selectHistory([{user:'Без острого',bot:'Плов',cloud:false}],'Что я люблю?'),[])
})
test('keeps shades distinct across languages, respects corrections and ignores uncertain claims',()=>{
 const old={role:'user',content:'Мой любимый цвет — бирюзовый.'}
 const q='Менің сүйікті түсім қандай еді, есіңде ме?'
 assert.match(rememberedShade([old],q,true),/көкшіл жасыл/)
 assert.match(rememberedShade([old,{role:'user',content:'Теперь мой любимый цвет красный.'}],q,true),/қызыл/)
 assert.equal(rememberedShade([old,{role:'user',content:'Мой любимый цвет уже не красный.'}],q,true),undefined)
 assert.equal(rememberedShade([old],'Мой любимый цвет красный.',false),undefined)
 assert.match(rememberedShade([{role:'user',content:'Менің сүйікті түсім — көгілдір.'}],'Какой мой любимый цвет?',false),/голубой/)
})
test('conversational corrections switch languages unless the guest explicitly locked one',()=>{
 const s=fresh(),c=catalog(db)
 run(c,s,'Менің сүйікті түсім қандай?',900)
 assert.equal(s.k,true)
 run(c,s,'Теперь мой любимый цвет красный.',900)
 assert.equal(s.k,false)
 run(c,s,'Енді менің сүйікті түсім жасыл.',900)
 assert.equal(s.k,true)
 run(c,s,'Кстати, я люблю рисовать акварелью.',900)
 assert.equal(s.k,false)
 run(c,s,'ҚАЗ',900)
 run(c,s,'Теперь мой любимый цвет синий.',900)
 assert.equal(s.k,true)
})
test('Kazakh endings, question particles and a previously observed birthday response',()=>{
 assert.equal(correctKazakh('Сіздің туған күніңізді тойлап отырсызда.'),'Сіз туған күніңізді тойлап отырсыз.')
 assert.equal(correctKazakh('Сіз шай ішесізбе?'),'Сіз шай ішесіз бе?')
 assert.equal(correctKazakh('Қазір қайда отырсыз?'),'Қазір қайда отырсыз?')
 assert.equal(correctKazakh('Сіз де келе аласыз ба?'),'Сіз де келе аласыз ба?')
})
