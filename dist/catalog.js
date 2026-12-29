import {norm} from './nlu.js'

// Result counts belong to this turn only. Never treat a list length as a serving count.
export function menuWindow(raw,model={},hasOffers=false){
 const nums={один:1,одну:1,одно:1,одного:1,два:2,две:2,двух:2,три:3,трех:3,четыре:4,четырех:4,пять:5,пяти:5,шесть:6,шести:6,семь:7,восемь:8,девять:9,десять:10,бир:1,еки:2,уш:3,торт:4,бес:5,алты:6,жети:7,сегиз:8,тогыз:9,он:10}
 const clean=norm(raw),tokens=clean.split(' '),words=raw.match(/[a-zа-яёәғқңөұүіһ0-9]+/gi)||[]
 const kk=/корсет|нуска|усын|турли|мейрамхана|тагам|татти/.test(clean)
 const list=/(?:^| )(?:топ|покажи[а-я]*|посоветуй|подбери|назови|выведи|предложи|перечисли|на выбор|список|корсет[а-я]*|усын[а-я]*|турли|разн[а-я]*)(?: |$)/.test(clean)
 const broad=/все (?:виды|вариант|рестора|заведен|десерт|пицц|бургер|блюда)|из всех|всех мест|барлык|барин|весь список|полный список/.test(clean)
 let count,venues
 const remove=new Set()
 for(let i=0;i<tokens.length;i++){
  const word=tokens[i],n=/^[1-9]\d?$/.test(word)?Number(word):nums[word]
  if(['эти','этих','те','тех','оба','осы','ана','мына'].includes(tokens[i-1]))continue
  if(!Number.isInteger(n)||word==='торт'&&!kk||word==='он'&&!kk)continue
  let j=i+1
  while(/^(?:разных|разные|разного|турли|лучших|лучшие|самых|новых|еще|баска|тагы|вкусных|недорогих|дешевых)$/.test(tokens[j]))j++
  const next=tokens[j]||''
  if(/^(?:мест[а]?|ресторан[а-я]*|кафе|заведени[яий]|мейрамхан[а-я]*|жер[а-я]*)$/.test(next)){
   venues=n
   if(['из','в','от'].includes(tokens[i-1]))remove.add(i-1)
   for(let z=i;z<=j;z++)remove.add(z)
  }else if(/^вариант[а-я]*$|^нуска[а-я]*$|^идеи$|^идей$/.test(next)&&(!hasOffers||list||/ов$/.test(next))||
    list&&(/^(десерт|пицц|бургер|блюд|суп|салат|напит|ролл|торт|блюд|татти|тагам|сусын|палау|плов|донер|кофе|дру|вид|паст|сэндвич)/.test(next)||tokens[i-1]==='топ'||!next&&hasOffers)){
   count=n
   remove.add(i)
   if(tokens[i-1]==='топ')remove.add(i-1)
   for(let z=i+1;z<j;z++)remove.add(z)
   if(/^(вариант|нуска|иде|вид)/.test(next))remove.add(j)
  }
 }
 const different=/из разных|по одному из|разных (?:мест|ресторан)|разные (?:мест|ресторан)|по всем ресторан|ар турли|артурли|турли (?:жер|мейрамхан)|баска (?:жер|мейрамхан)/.test(clean)
 const wide=broad||different||/побольше вариантов|больше вариантов|много вариантов|несколько вариантов|бирнеше|кобирек|какие (?:есть |у вас есть )?(?:десерты|пиццы|бургеры|напитки)/.test(clean)
 let query=raw
 if(remove.size&&tokens.length===words.length){
  let i=0
  query=raw.replace(/[a-zа-яёәғқңөұүіһ0-9]+/gi,w=>remove.has(i++)?'':w).replace(/\s+/g,' ').trim()
  if(hasOffers&&/^(?:а |ал )?(?:покажи|давай|еще|покажи еще|корсет|тагы|тагы корсет)?$/.test(norm(query)))query=kk?'Тағы көрсет':'Покажи ещё'
 }
 const positive=n=>/^[1-9]\d?$/.test(String(n))?Number(n):0
 const size=Math.min(12,count||Math.max(venues||positive(model.venues)||1,positive(model.count)||(broad?12:wide?5:2)))
 const places=Math.min(size,8,venues||(different?size:positive(model.venues)||(broad?8:wide?4:2)))
 return {query,size,places,count,venues,wide,adaptive:!!(count||venues||wide||positive(model.count)||positive(model.venues))}
}
export function chooseMenu(rows,window,venue,key){
 const {size=2,places=2}=window||{}
 const chosen=[],used=new Set(),seen=new Set()
 function take(row){
  const id=key(row),r=venue(row)
  if(chosen.length>=size||seen.has(id)||!used.has(r)&&used.size>=places)return
  used.add(r);seen.add(id);chosen.push(row)
 }
 // Keep best matches first, then cover other requested kitchens before filling the list.
 if(rows.length)take(rows[0])
 if(places>1)for(const row of rows){
  if(used.size>=places)break
  if(!used.has(venue(row)))take(row)
 }
 for(const row of rows)take(row)
 return chosen
}
export function withMenuWindow(c,window){
 const catalog=c.menuSource||c
 return {...catalog,menuSource:catalog,window,groups:(p,s,now)=>catalog.groups(p,s,now,window)}
}

export const money=n=>n.toLocaleString('ru-RU')+' ₸'
export const nowAktobe=()=>Math.floor(Date.now()/60000)+300
export const clock=m=>[Math.floor(m/60)%24,m%60].map(x=>String(x).padStart(2,'0')).join(':')
export const day=m=>Math.floor(m/1440)*1440
const mins=s=>s.split(':').reduce((h,m)=>h*60+Number(m),0)
export const stamp=(m,now,k)=> (day(m)>day(now)?k?'ертең ':'завтра ':'')+clock(m)
export const kitchens=['Түрік фастфуды','Паназия тағамдары','Халал фастфуд','Таңғы ас пен еуропалық тағамдар','Өзбек тағамдары','Отбасылық мейрамхана','Қазақтың ұлттық тағамдары','Кофе мен десерттер']
const risk=['лук|пияз','молок|молоч|слив|сыр|пармез|фета|йогур|кефир|айран|сметан|творог|моцарел|чиз|масл|буррат|брынз','мяс|говя|баран|конин|кури|куряч|индей|индик|ветчин|кревет|семг|лосос|форел|рыб|фарш|бекон|колбас|утк|морепрод|краб|тунец|тунц|угор|угр|цыпл|чикен|бульон|кальмар|стейк|теля|казы|судaк|треск|сосиск|салям|перепел|шниц|желатин'].map(x=>new RegExp(x))
risk[4]=/рыб|лосос|семг|форел|судак|угор|кревет|краб|тунец|тунц|осетр|кальмар|морепродукт|миди[ияй]|икра|балык|анчоус|устриц|сельдь/
risk[5]=/кури|куряч|цыпл|чикен|тауык/
risk[6]=/говя|телят|теляч|сиыр/
const capacities={MK003:2,MK004:2,MK005:2,MK054:2,MK055:2,MK056:2,MK327:4,MK405:4,MK457:2,MK514:2,MK515:2,MK516:2,MK517:3,MK761:2,MK762:2,MK763:2}
// Evidence tags, not a certificate of composition. Never use main_protein_auto as a filter.
const proteinEvidence=[
 ['курица',/куриц|курин|цыплен|цыпля|чикен|куряч/],
 ['говядина',/говя|телят|теляч|биф /],['баранина',/баран|ягнен/],
 ['конина',/конин|казы( |$)/],['рыба',/лосос|семг|рыб|форел|тунц|тунец|судак|осетр|угор|сельдь/],
 ['морепродукты',/кревет|кальмар|миди[ияй]|краб|морепродукт/]
]
export function dessertItem(d){
 return (/десерт|сладости к чаю|пахлава/.test(d.cat)&&!/круассан с сыром/.test(d.title))||
  /^(?:баурсаки с балкаймаком|вафли берри микс|круассан миндальный|шоколад (?:дубайский|angel hair))/.test(d.title)||
  /завтрак/.test(d.cat)&&/^(?:вафли с (?:шоколад|банан)|блины с ягод|шоколадный круассан|панкейк с ягод|круассан с ягод)/.test(d.title)
}
export function catalog(db){
 const R=db.restaurants,D=db.delivery
 const all=db.menu.map(d=>{
  const name=norm(d.name),category=norm(d.category),description=norm(d.description+' '+d.composition)
  const conflict=['MK009','MK194'].includes(d.id)||(/из куриц/.test(name)&&/говядин/.test(description)&&!/куриц/.test(description))||(/из говядин/.test(name)&&/куриц/.test(description)&&!/говядин/.test(description))
  const main=/бургер|донер|дурум|воккер|обед|пицц|ролл|завтрак|боул|основные|горячие блюда|лагман|паста|ази[яи]|чикен|супы|комбо|детское|кебаб|тесто|компанию|из печи|японск/.test(category)&&!(/дополн|соус|фри|наггетс|хлеб/.test(name)&&!d.composition)&&d.price_kzt>=1200
  const proteins=conflict?[]:proteinEvidence.filter(([,re])=>re.test(name+' '+description)).map(([tag])=>tag)
  return {...d,proteins,r:R.findIndex(x=>x.name===d.restaurant),title:name,cat:category,info:name+' '+description,cap:capacities[d.id]||1,main,conflict}
 })
 const by=Object.fromEntries(all.map(d=>[d.id,d]))
 if(Object.keys(by).length!==all.length||all.some(d=>d.r<0||!Number.isSafeInteger(d.price_kzt)||d.price_kzt<=0))throw Error('Ошибка меню')
 function valid(d,s,extra=false){
  if(!d||d.conflict||s.avoidMeats?.some(name=>d.proteins.includes(name))||s.noFast&&[0,2].includes(d.r))return false
  if(s.diets.includes(2)&&(d.proteins.length||!(/тыкв|чечеви|маргарит|греческ|сырник|омлет с гриб|овощи|айран|морс|вода|кола/.test(d.title))))return false
  if(s.spice==='mild'&&(d.spiciness==='острое'||d.spiciness_note||/чили|спайси|остры|халапень/.test(d.info)))return false
  if(!extra&&s.spice==='hot'&&d.spiciness!=='острое')return false
  return s.diets.every(i=>i===3?extra||d.cat==='детское меню':!risk[i].test(d.info))
 }
 // Windows span midnight. Both preparation and handoff must fit in a shift.
 function hours(r,now,mode,branch=null,target=now+D.min_minutes){
  let slots=[],open=false
  R[r].branches.forEach((b,i)=>{
   if(R[r].branches.length>1&&branch!=null&&i!==branch)return
   for(let offset=-1;offset<=2;offset++){
    let a=day(now)+1440*offset, start=a+mins(b.opens), end=a+mins(b.closes)
    if(end<=start)end+=1440
    if(start<=now&&now<end)open=true
    let lo=Math.max(now,start)+D.min_minutes,hi=end
    if(mode==='delivery'){
     lo=Math.max(lo,a+mins(D.opens))
     hi=Math.min(hi,a+mins(D.closes))
    }
    let at=Math.max(target,lo)
    if(at<hi)slots.push({at,i,current:start<=now&&now<end&&now+D.min_minutes<hi,lo,hi})
   }
  })
  slots.sort((a,b)=>a.at-b.at)
  return {open,first:slots[0],available:slots.some(x=>x.current&&x.at===slots[0].at),exact:slots.find(x=>x.at===target)}
 }
 const subtotal=lines=>lines.reduce((sum,[id,n])=>sum+by[id].price_kzt*n,0)
 function quote(lines,s){
  const food=subtotal(lines),delivery=s.mode==='delivery',threshold=s.zone==='city'?D.free_from_city_kzt:D.free_from_suburb_kzt
  const grouped=new Map()
  for(const [id,n] of lines){
   const r=by[id].r
   if(!grouped.has(r))grouped.set(r,[])
   grouped.get(r).push([id,n])
  }
  const parts=Array.from(grouped,([r,rows])=>{
   const food=subtotal(rows),fee=delivery&&food<threshold?D.courier_from_kzt:0
   return {r,lines:rows,food,fee,total:food+fee}
  })
  const fee=parts.reduce((sum,v)=>sum+v.fee,0)
  return {food,fee,total:food+fee,threshold,unknown:delivery&&!s.zone,parts}
 }
 const fits=(lines,s)=>s.budget==null||quote(lines,s.mode==='delivery'&&!s.zone?{...s,zone:'city'}:s).total<=s.budget
 function groups(p,s,now,window){
  const n=p.units||s.people||1,locked=s.cart.length?by[s.cart[0][0]].r:p.branch
  const use=s.mode||'pickup',active=r=>hours(r,now,use).available
  let alert=locked>=0&&!active(locked)?locked:-1
  const available=R.map((_,r)=>active(r))
  let pool=all.filter(d=>valid(d,s)&&available[d.r]&&(locked<0||alert>=0||d.r===locked)&&(!s.avoid||!(d.title+' '+d.cat+' '+norm(d.composition)).includes(s.avoid)))
  const query=(p.clean+' '+(s.flavors||[]).join(' ')).replace(/без (рыбы|говядины|курицы|морепродуктов)|балыксыз|тауыксыз|не ем (курицу|рыбу)/g,'').replace(/без лука|без молочн[а-я]*|без мяса|не острое|из ресторана/g,'').trim()
  const terms=query.split(' ').filter(t=>t.length>=3&&!/^(хочу|мне|дайте|можно|пожалуйста|меню|ресторан|порекомендуй|закаж|добав|нужно|есть|покажи|очень|какой|сколько|стоит|что|еще|без|нужен|надо|цен[ауы]|порц|неостр|остр|бюджет|достав|тенге|самовывоз|челов|для|нас|дво|тро|пят|керек|маган|адам|еки|бир|жане|кере|какие|заказ|выбер|сделай|пришли|[0-9])/.test(t))
  const words=terms.map(t=>t.length>4?t.replace(/(ами|ями|ом|ой|ая|ые|ую|и|ы|у|а|е|я)$/,''):t)
  const flavor=[/ананас/,/трюфел/,/куриц|курин|тауык/,/говя|сиыр/,/баран/,/лосос/,/конин/,/кревет/,/гриб/,/сыром|сырн/,/шоколад/,/тунц/,/фарш/,/маргарит/,/пепперон/,/тыкв/].filter(r=>r.test(query))
  let topic=p.topic||s.topic
  function match(d){
   if(topic==='бауырсак')return /бау[ы]?рсак/.test(d.title)
   if(['гарнир','выпечк','соусы'].includes(topic))return d.cat.includes(topic)
   if(topic==='десерт')return dessertItem(d)&&(!/завтрак/.test(d.cat)||(s.at??now)%1440<720)
   if(topic==='вода')return /вода |бонаква/.test(d.title)
   if(topic==='кола')return /(^| )кола($| )/.test(d.title)
   if(topic==='мясо')return d.main&&d.proteins.some(x=>['говядина','баранина','конина'].includes(x))
   if(topic==='рыба'||topic==='курица')return d.main&&d.proteins.includes(topic)
   if(topic==='фри')return /^карто(?:фель|шка) фри(?: |$)/.test(d.title)
   if(topic==='напитки')return d.cat.includes('напитки')
   if(topic==='вок')return d.cat==='воккер'||d.title.includes('вок')
   if(topic==='ролл')return d.cat==='роллы'||d.cat==='японская кухня'&&d.title.includes('ролл')
   if(topic==='кофе')return /кофе|латте|капуч|американо|эспресс/.test(d.title)
   if(topic==='чай')return /(^| )чай( |$)/.test(d.title)||d.cat==='авторский чай'
   if(topic==='паста')return d.cat.includes('паста')||d.title.includes('паста')
   return topic&&(d.title.includes(topic)||(['суп','салат','комбо','десерт','завтрак'].includes(topic)&&d.cat.includes(topic)))
  }
  const sweets=['десерт','торт','чизкейк','пахлав','мороже','пирожн','медовик','наполеон','макарун','круассан','шоколад'].includes(topic)
  let wanted=sweets?-1:s.intent
  if(topic==='бешбармак'&&n>=4)wanted=4
  if(topic==='плов')wanted=4
  if(topic==='донер')wanted=0
  if(topic==='ролл'&&locked<0)wanted=1
  let exact=all.filter(d=>d.title.length>3&&(' '+query+' ').includes(' '+d.title+' ')).sort((a,b)=>b.title.length-a.title.length)[0]
  const specific=words.length&&(!p.refine&&!p.mood&&!p.generic&&p.intent<0&&!p.mode&&!p.zone&&!p.diets.length&&!p.spice&&!p.topic&&p.people<1)
  const custom=query.match(/(?:^| )с ([а-я]{4,})(?: |$)/)?.[1]?.replace(/(ами|ями|ом|ой|ем|ыми)$/,'')
  const ingredient=custom&&!(topic==='бульон'&&/^наварист/.test(custom))&&!/собой|достав|самовывоз|детьм|ребенк|друзья|семь|перц|куриц|говя|гриб|сыр/.test(custom)?custom:null
  const requested=d=>(exact?d.title===exact.title:topic?match(d):specific?words.every(w=>d.title.includes(w)):d.main)&&flavor.every(f=>f.test(d.info))&&(!ingredient||d.info.includes(ingredient))
  if(topic==='донер'&&/куриц|курин/.test(query)&&!/сэндвич/.test(query)&&(locked===0||locked<0))return {blocked:by.MK009,items:[],alert}
  let blocked=all.find(d=>(locked<0||d.r===locked)&&d.conflict&&requested(d)&&(exact||topic&&flavor.length))
  if(exact&&topic&&(exact.title===topic||topic==='бауырсак'&&/^бау[ы]?рсаки?$/.test(exact.title)))exact=null
  if(blocked&&exact)return {blocked,items:[],alert}
  const future=all.filter(d=>(locked<0||locked===d.r)&&valid(d,s)&&requested(d))
   .map(d=>d.r).filter((r,i,a)=>a.indexOf(r)===i).map(r=>({r,at:hours(r,now,use).first.at})).sort((a,b)=>a.at-b.at)[0]
  let options=pool.filter(requested)
  let missing=!!p.unlisted||!options.length&&!future&&(topic||specific||exact||flavor.length||s.diets.length||s.spice)
  if(p.navigate){
   // In a follow-up do not replace missing desserts with unrelated mains.
   const allowed=options.filter(d=>!p.omitVenues.includes(d.r)&&!p.omitItems.includes(d.id)&&(!s.at||hours(d.r,now,use,null,s.at).exact))
   if(!allowed.length||alert>=0)return {items:[],noMore:true}
   options=allowed
  }
  if(!options.length&&topic)options=pool.filter(match)
  if(!options.length&&topic&&locked>=0&&!s.cart.length&&!s.diets.length){
   // Keep a local fallback and, if possible, the requested category in another venue.
   const other=all.filter(d=>d.r!==locked&&available[d.r]&&valid(d,s)&&match(d))
   if(other.length)options=sweets?other:[...other,...pool.filter(d=>d.main)]
  }
  if(!options.length&&sweets)options=pool.filter(d=>dessertItem(d)&&!/завтрак/.test(d.cat))
  if(!options.length&&!sweets)options=pool.filter(d=>d.main)
  if(p.unlisted&&/кетчуп/.test(p.t)&&pool.some(d=>d.cat==='соусы'))options=pool.filter(d=>d.cat==='соусы')
  if(p.unlisted&&/хинкал/.test(p.t)&&pool.some(d=>/манты/.test(d.title)))options=pool.filter(d=>/манты/.test(d.title))
  if(p.unlisted&&/шаурм/.test(p.t)&&pool.some(d=>/донер/.test(d.title)))options=pool.filter(d=>/донер/.test(d.title))
  let items=[],nearest=null
  const quality=d=>{
   let score=0
   if(sweets){
    if(d.r===7)score+=44
    if(d.r===3)score+=41
    if(/торт красный бархат|чизкейк ванильн|медовик/.test(d.title))score+=15
    else if(/торт|чизкейк|пахлава|пирожное/.test(d.title))score+=9
    if(/маленькая плитка|ассорти из орехов/.test(d.title))score-=30
   }
   if(wanted===6&&d.r===6&&!topic)score+=/бешбармак из мясного/.test(d.title)?50:/куырдак/.test(d.title)?35:d.cat==='горячие блюда'?20:0
   if(wanted===4&&d.r===4&&!topic&&/плов|лагман|манты/.test(d.title))score+=24
   if(wanted===1&&d.r===1&&!topic)score+=d.cat==='воккер'?19:/рамен/.test(d.title)?14:0
   if(s.mood==='light')score+=/супы|салат|боул/.test(d.cat)?55:-10
   if(s.mood==='warm')score+=/супы/.test(d.cat)?88:/горячие блюда/.test(d.cat)?50:0
   if(s.mood==='hearty'&&d.cat.includes('завтрак')&&now%1440>=720)score-=65
   if(s.mood==='hearty')score+=/суп|салат/.test(d.cat)?-25:d.weight_g>=350||d.composition?28:0
   if(missing&&topic&&match(d))score+=100+(d.title.includes('маргарита')?18:0)+(d.r===1?2:0)
   if(d.cat==='детское меню'&&!s.diets.includes(3))score-=60
   if(s.spice!=='hot'&&d.spiciness==='острое')score-=6
   if(!topic&&!s.mood&&!d.composition&&/суп|салат/.test(d.cat)&&!s.economy&&s.intent<0)score-=9
   if(!topic&&/завтрак/.test(d.cat+' '+d.title)&&now%1440>=720&&wanted!==3)score-=52
   if(!topic&&/онигири|соус |наггетс/.test(d.title))score-=18
   return score
  }
  for(let r=0;r<R.length;r++){
   let local=options.filter(d=>d.r===r&&d.cap<=Math.max(n,1)&&!(d.weight_g>1600&&d.cap===1&&!exact&&n<4))
   if(!local.length&&n===1&&options.length&&p.people<1&&exact)local=options.filter(d=>d.r===r)
   let ranked=[]
   for(let d of local){
    let qty=Math.floor(n/d.cap)||1,rest=n-qty*d.cap
    let lines=[[d.id,qty]]
    if(rest>0){
     const single=local.filter(x=>x.cap===1).sort((a,b)=>a.price_kzt-b.price_kzt)[0]
     if(single)lines.push([single.id,rest])
     else lines[0][1]++
    }
    let cost=subtotal(lines)
    const score=quality(d)+(r===wanted?95:0)+(topic==='плов'&&d.title==='хан плов'&&n===1?-100:0)+(d.cap>1?20:0)+(s.diets.includes(2)&&/тыкв|чечеви|маргарит/.test(d.title)?110:0)+(d.composition?7:0)+(topic==='бургер'&&r===0?24:0)+(d.id==='MK063'||d.id==='MK302'||d.id==='MK001'?10:0)+(d.cat==='детское меню'&&!s.diets.includes(3)?-40:0)+words.filter(w=>d.title.includes(w)).length*6+(topic&&d.title.startsWith(topic)?9:0)+(d.weight_g>=250?3:0)-(d.price_kzt>9000&&d.cap===1?15:0)
    let g={r,lines,score,cost}
    if(!nearest||cost<nearest.cost)nearest=g
    if(fits([...s.cart,...lines],s))ranked.push(g)
   }
   // A varied set can beat repeated portions. Keep it within a single restaurant.
   if(n>=2&&!topic&&!exact&&!missing&&(!s.mood||s.mood==='hearty')&&[1,6].includes(wanted)&&wanted===r){
    const mains=local.filter(d=>d.cap===1&&d.main&&(r===1?d.cat==='воккер':d.cat==='горячие блюда'))
    for(let i=0;i<mains.length;i++)for(let j=i+1;j<mains.length;j++){
     let a=mains[i],b=mains[j]
     if(!a.proteins.length||!b.proteins.length||a.proteins.some(protein=>b.proteins.includes(protein)))continue
     let lines=[[a.id,Math.ceil(n/2)],[b.id,Math.floor(n/2)]]
     if(!fits([...s.cart,...lines],s))continue
     const variety=Math.min(12,Math.floor(((a.weight_g||0)+(b.weight_g||0))/90))+(/рис/.test(a.title)!==/рис/.test(b.title)?12:0)+(/лапш/.test(a.info+b.info)?10:0)
     ranked.push({r,lines,cost:subtotal(lines),score:126+variety+quality(a)+quality(b)-(a.spiciness==='острое'||b.spiciness==='острое'?27:0)})
    }
   }
   if(n>=4&&!topic&&!exact&&p.office&&local.length){
    const lunch=local.filter(d=>d.cap===1&&d.weight_g>=300&&d.main&&!/супы|детское|завтрак/.test(d.cat)&&d.proteins.length&&d.spiciness!=='острое')
    for(let a of lunch)for(let b of lunch){
     if(a.id>=b.id||a.proteins.some(x=>b.proteins.includes(x)))continue
     const lines=[[a.id,Math.ceil(n/2)],[b.id,Math.floor(n/2)]]
     if(fits([...s.cart,...lines],s))ranked.push({r,lines,cost:subtotal(lines),score:60+(r===wanted?95:0)+Math.min(15,Math.floor((a.weight_g+b.weight_g)/65))})
    }
   }
   items.push(...ranked)
  }
  items.sort((a,b)=>b.score-a.score||a.cost-b.cost)
  const allRanked=items
  if(p.skip?.length)items=items.filter(g=>!p.skip.includes(JSON.stringify(g.lines)))
  if(p.cheaper){
   items=items.filter(g=>g.cost<p.cheaper&&(s.intent<0||g.r===s.intent||!!topic))
   items.sort((a,b)=>a.cost-b.cost||b.score-a.score)
  }
  if((p.skip?.length||p.cheaper)&&!items.length&&allRanked.length)return {noMore:true,items:[]}
  if(s.economy&&!topic&&wanted<0)items.sort((a,b)=>a.cost-b.cost)
  if(p.navigate&&p.seenVenues?.length&&locked<0&&!p.cheaper)items.sort((a,b)=>Number(p.seenVenues.includes(a.r))-Number(p.seenVenues.includes(b.r)))
  if(items.length>1){
   const first=items[0]
   const alt=((sweets||p.navigate)&&locked<0&&items.find(g=>g.r!==first.r&&by[g.lines[0][0]].title!==by[first.lines[0][0]].title))||(missing&&locked>=0&&first.r!==locked&&items.find(g=>g.r===locked))||items.find((g,i)=>i&&g.score>=first.score-60&&g.lines.every(([id])=>!first.lines.some(([key])=>key===id)))
   if(alt)items=[first,alt,...items.filter(it=>it!==first&&it!==alt)]
  }
  if(!p.navigate&&!sweets&&!items.length&&nearest&&s.budget!=null&&!fits([...s.cart,...nearest.lines],s)){
   let cheap=pool.filter(d=>d.main&&d.cap===1).sort((a,b)=>a.price_kzt-b.price_kzt)[0]
   if(cheap&&cheap.price_kzt*n<nearest.cost){
    p.requestCost=nearest.cost
    nearest={r:cheap.r,lines:[[cheap.id,n]],cost:n*cheap.price_kzt}
    if(fits([...s.cart,...nearest.lines],s)){missing=true;items=[nearest]}
   }
  }
  return {items:window?.adaptive?chooseMenu(items,window,v=>v.r,v=>v.lines.map(([id])=>by[id].title).join('|')):items.slice(0,window?.size??2),alert,missing,nearest,blocked,future,unavailable:future&&!available[future.r]}
 }
 function extra(s){
  const d=by[s.cart[0][0]]
  const list=all.filter(x=>x.r===d.r&&!s.cart.some(([id])=>id===x.id)&&valid(x,s,true)&&fits([...s.cart,[x.id,1]],s))
  const preferences=s.cart.some(([id])=>/плов/.test(by[id].title))?[/^чай /,/айран/,/компот/]:/донер|дурум/.test(d.title)?[/айран/,/кола/]:/кофе|латте|капуч/.test(d.title)?[/круассан/,/чизкейк/]:dessertItem(d)?[/^чай /,/американо/,/эспрессо/,/капучино/,/вода/]:[/морс/,/вода/,/айран/,/кола/]
  for(let f of preferences){
   let x=list.filter(a=>f.test(a.title)).sort((a,b)=>a.price_kzt-b.price_kzt)[0]
   if(x)return x
  }
  return list.filter(a=>/салат|напитки|десерт|закуск|чай|сладости/.test(a.cat)).sort((a,b)=>a.price_kzt-b.price_kzt)[0]
 }
 return {R,D,by,all,valid,hours,subtotal,quote,fits,groups,extra}
}
