import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fresh} from '../dist/engine.js'
import {catalog} from '../dist/catalog.js'
import db from '../dist/menu.json' with {type:'json'}
import {restaurantReply} from '../dist/service.js'
import {useTurn} from '../brain.js'
const c=catalog(db)
function start(){
 const s=fresh()
 const x=restaurantReply(c,s,'а нет нас 5 человек хотим суши сет до 20к тг',900)
 assert.equal(x.groups.length,1)
 assert.equal(s.offers[0][0][1],1)
 return s
}
for(const [q,add] of [
 ['онда осыны косшы, бесеумизге жете ме?',true],
 ['Осыны қосшы, бесеумізге жете ме?',true],
 ['добавь его, на нас пятерых хватит?',true],
 ['Нас пятеро, этого хватит?',false],
 ['Не добавляй, на пятерых хватит?',false],
 ['Если добавлю, нам хватит на пятерых?',false]
]){
 test('A portion question keeps the selected platter · '+q,()=>{
  const s=start(), offer=structuredClone(s.offers[0])
  const x=restaurantReply(c,s,q,900)
  assert.match(x.text,/170 г/)
  assert.deepEqual(s.cart,add?offer:[])
  if(add){
   assert.match(x.text,/Денвер/)
   assert.equal(c.subtotal(s.cart),11990)
   assert.equal(useTurn(c,s,x,{},'{"plan":"SEARCH"}',()=>true),'checked')
   assert.deepEqual(s.cart,offer)
  }else assert.deepEqual(s.offers[0],offer)
 })
}
