import {parseReplacement} from './intent.js'
import {parse,norm} from './nlu.js'
import {money,stamp,day,dessertItem} from './catalog.js'
import {partRequest,findRequested} from './context.js'

// One request and one handoff, with one preparation window and fee per restaurant.
export function kitchensIn(c,lines){
 return [...new Set(lines.map(([id])=>c.by[id].r))]
}
export function commonSlot(c,s,now,lines=s.cart,target){
 const venues=kitchensIn(c,lines),mode=s.mode||'pickup'
 const times=at=>venues.map(r=>c.hours(r,now,mode,s.branch,at))
 const current=times(),bad=current.findIndex(slot=>!slot.available)
 const available=bad<0
 let at=Math.max(...current.map(slot=>slot.first.at))
 // Move to the next opening until the available preparation intervals intersect.
 for(let i=0;i<16;i++){
  const all=times(at)
  if(all.some(slot=>!slot.first))break
  const next=Math.max(...all.map(slot=>slot.first.at))
  if(next===at){
   const hi=Math.min(...all.map(slot=>slot.first.hi))
   return {available,blocked:venues[bad],first:{at,hi},exact:target!=null&&times(target).every(slot=>!!slot.exact)}
  }
  at=next
 }
 return {available:false,blocked:venues[bad]??venues[0],first:current[0].first,exact:false}
}
export function basketSummary(c,q,s,k,items=true){
 const L=(ru,kk)=>k?kk:ru
 const rows=q.parts.map(v=>{
  const group=[c.R[v.r].name+' · '+money(v.food)]
  if(items)for(const [id,n] of v.lines)group.push(c.by[id].name+' × '+n+' — '+money(c.by[id].price_kzt*n))
  if(s.mode==='delivery'&&!q.unknown)group.push(v.fee?
   L('Курьер от ','Курьер кемінде ')+money(v.fee)+L(' · до бесплатной доставки ещё ',' · тегін жеткізуге тағы ')+money(q.threshold-v.food):
   L('Доставка бесплатно','Жеткізу тегін'))
  if(s.mode==='pickup'){
   const branches=c.R[v.r].branches
   const address=branches.length===1?branches[0].address:branches[s.branch]?.address
   if(address)group.push(address)
  }
  return group.join('\n')
 })
 const show=s.mode==='delivery'&&!q.unknown
 if(show)rows.push(L('Доставка всего ','Жалпы жеткізу ')+(q.fee?L('от ','кемінде '):'')+money(q.fee))
 const label=!s.mode||q.unknown?L('Без доставки ','Жеткізусіз '):L('Итого ','Барлығы ')
 rows.push(label+(show&&q.fee?L('от ','кемінде '):'')+money(show?q.total:q.food))
 if(show&&q.fee)rows.push(L('Точную стоимость доставки уточнит оператор.','Жеткізудің нақты ақысын оператор айтады.'))
 if(!s.mode||q.unknown)rows.push(L('Доставка считается отдельно для каждого ресторана.','Әр мейрамхананың жеткізу ақысы бөлек есептеледі.'))
 return rows.join('\n')
}
export function mergeBasket(cart,additions){
 const result=new Map(cart)
 for(const [id,n] of additions)result.set(id,(result.get(id)||0)+n)
 return [...result]
}
export function crossKitchen(c,s,p,raw,now,otherwise=false,decision=null){
 const k=s.k,L=(ru,kk)=>k?kk:ru,t=norm(raw)
 const swap=s.cart.length&&decision?.plan!=='LINES'?parseReplacement(raw,s,decision):null
 if(decision&&decision.plan!=='LINES'&&!swap)return
 if(swap&&(!swap.to.topic||swap.to.topic===swap.from.topic&&swap.to.branch===swap.from.branch))return
 if(s.hold||s.split||s.family||p.allergy||p.needsKitchen||p.unlisted||!swap&&/убери|убрать|удал|замени|вместо|не добав|не хочу|не надо|не бери|оставь|без |алып таста|ауыстыр|коспа|керек емес|цена|сколько стоит|почему|состав|канша турады|болмайды/.test(t))return
 const pieces=decision?.items||raw.split(/\s+(?:и|плюс|ж[әа]не|мен|сосын|тағы|тагы)\s+|\s*[,;+]\s*/i).filter(Boolean)
 const parsed=pieces.map(phrase=>({phrase,request:parse(phrase,s)}))
 const named=parsed.filter(a=>a.request.branch>=0&&a.request.topic)
 const venues=kitchensIn(c,s.cart)
 const multi=new Set([...venues,...named.map(a=>a.request.branch)]).size>1
 const single=s.cart.length&&p.branch>=0&&p.topic&&(!venues.includes(p.branch)||venues.length>1)
 if(!swap&&!otherwise&&!(multi&&named.length>=2)&&!single)return
 const parts=swap?[{phrase:swap.target,request:swap.to}]:named.length>=2?named:[{phrase:raw,request:p}]
 let old=null
 if(swap){
  const rows=s.cart.filter(([id])=>findRequested(c.by[id],swap.from)&&(swap.from.branch<0||c.by[id].r===swap.from.branch))
  if(rows.length!==1)return {error:L('Какую позицию заменить? Уточните блюдо и ресторан.','Қай тағамды ауыстырайын? Тағам мен мейрамхананы атаңыз.')}
  old=rows[0]
  if(swap.to.branch<0)swap.to.branch=c.by[old[0]].r
 }
 if(!swap&&parsed.some(a=>a.request.topic&&a.request.branch<0)&&named.length&&parsed.length>1)return {error:L('Уточните ресторан для каждого блюда. Корзину пока не меняю.','Әр тағамды қай мейрамханадан алатыныңызды нақтылаңыз. Себет өзгерген жоқ.')}
 const state={...s,cart:[],people:1,intent:-1,selected:null,branch:null,budget:null,flavors:[],topic:null,
  spice:p.spice||s.spice,diets:[...new Set([...s.diets,...p.diets])],mode:p.zone?'delivery':p.mode||s.mode}
 const lines=[],notes=[]
 for(const {phrase,request} of parts){
  const r=request.branch
  if(r>=0){
   const h=c.hours(r,now,state.mode||'pickup')
   if(!h.available)return {error:c.R[r].name+L(' сейчас не успеет приготовить заказ. Ближайшее время — ',' қазір тапсырысты дайындап үлгермейді. Ең жақын уақыт — ')+stamp(h.first.at,now,k)+'.'}
  }
  const query={...request,units:1,people:-1,branch:r}
  const candidates=c.groups(query,state,now)
  const eligible=d=>d&&(r<0?!venues.includes(d.r):d.r===r)&&c.valid(d,state)&&!d.conflict
  const options=!candidates.missing&&!candidates.blocked?candidates.items?.map(g=>c.by[g.lines[0][0]]).filter(eligible)||[]:[]
  const requested=norm(phrase).split(' ').filter(t=>t.length>=5).map(t=>t.slice(0,5))
  const matches=d=>requested.filter(word=>d.title.includes(word)).length
  let dish=options.sort((a,b)=>matches(b)-matches(a))[0]
  if(!dish&&r>=0&&request.topic==='торт'&&!/медов|наполеон|шоколад|красный|ягод|орех|клубник|малин/.test(request.t)){
   dish=c.all.find(d=>eligible(d)&&dessertItem(d)&&/чизкейк/.test(d.title))
   if(dish)notes.push(c.R[r].name+L(' — торта в меню не нашёл. Вместо него предлагаю чизкейк.',' мәзірінен торт таппадым. Оның орнына чизкейк ұсынамын.'))
  }
  if(!dish&&r>=0&&!otherwise&&!candidates.blocked){
   const other=c.groups({...query,branch:-1,clean:request.topic},state,now)
   const replacement=!other.missing&&other.items?.map(g=>c.by[g.lines[0][0]]).find(d=>d.r!==r&&findRequested(d,request)&&c.valid(d,state)&&!d.conflict)
   if(replacement){
    notes.push(c.R[r].name+L(' — запрошенного блюда нет. Предлагаю замену из ',' мәзірінен сұраған тағам табылмады. Балама ұсынамын — ')+c.R[replacement.r].name+'.')
    dish=replacement
   }
  }
  if(!dish)return otherwise?undefined:{error:L('Не нашёл подходящего блюда в выбранном ресторане. Уточните название. Корзина не изменилась.','Таңдалған мейрамханадан сәйкес тағам табылмады. Атауын нақтылаңыз. Себет өзгерген жоқ.')}
  // Russian торт is a cake, never the Kazakh numeral төрт.
  const amount=partRequest(phrase).qty||old?.[1]||1
  lines.push([dish.id,amount])
 }
 const cart=mergeBasket(old?s.cart.filter(row=>row!==old):s.cart,lines)
 if(old)notes.unshift(L('Заменю «','«')+c.by[old[0]].name+L('» на «','» орнына «')+c.by[lines[0][0]].name+L('».','» ұсынамын.'))
 const settings={mode:state.mode,zone:p.zone||s.zone,budget:p.budget??s.budget,diets:state.diets,spice:state.spice}
 if(settings.mode==='pickup')settings.zone=null
 const proposed={...s,...settings,cart}
 if(cart.some(([id,n])=>!c.valid(c.by[id],proposed,true)||!Number.isInteger(n)||n<1||n>99)||cart.length>30)
  return {error:L('Проверьте ограничения и количество. Корзина не изменилась.','Талаптар мен санын тексеріңіз. Себет өзгерген жоқ.')}
 const q=c.quote(cart,proposed)
 if(!c.fits(cart,proposed))return {error:basketSummary(c,q,proposed,k)+L('\nЭто выше бюджета. Корзину не меняю.','\nБюджеттен асады. Себет өзгерген жоқ.')}
 const target=p.at!=null?day(now)+p.at+(p.tomorrow?1440:0):p.after!=null?now+p.after:s.at
 const slot=commonSlot(c,proposed,now,cart,target)
 if(!slot.available)return {error:c.R[slot.blocked].name+L(' уже не успеет приготовить заказ.',' тапсырысты дайындап үлгермейді.')}
 if(target!=null&&!slot.exact)notes.push(L('К этому времени успеют не все. Ближайшее общее время — ','Барлығы бірдей үлгермейді. Ең жақын ортақ уақыт — ')+stamp(slot.first.at,now,k)+'.')
 settings.at=slot.exact?target:null
 if(old)return {cart,settings,label:L('Применить замену','Ауыстыруды растау'),text:[...notes,basketSummary(c,q,proposed,k),L('Подтвердить замену?','Ауыстыруды растайсыз ба?')].join('\n')}
 const label=L('Добавить в общую корзину','Ортақ себетке қосу')
 return {lines,settings,label,text:[...notes,basketSummary(c,q,proposed,k),L('Добавить в общую корзину?','Ортақ себетке қосайын ба?')].join('\n')}
}
