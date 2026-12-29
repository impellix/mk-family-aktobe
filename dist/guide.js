import {money,kitchens,dessertItem,chooseMenu} from './catalog.js'
import {describeOrder,reference} from './dialog.js'

// Evidence comes from the supplied names and descriptions, never inferred absence.
const traits=[
 ['BEEF',/говяд|теляч|телят/,'говядина','сиыр еті',/говяд|сиыр ет/],
 ['LAMB',/баран|ягнен/,'баранина','қой еті',/баран|кой ет/],
 ['POULTRY',/куриц|курин|цыпля|чикен/,'курица','тауық еті',/куриц|курин|тауык/],
 ['CHEESE',/(?:^| )сыр(?: |ом|н|а |а$)|моцарел|пармезан|сулугуни|брынз/,'сыр','ірімшік',/сыр(?:ом|н| |а|$)|иримшик/],
 ['MUSHROOM',/гриб|шампиньон/,'грибы','саңырауқұлақ',/гриб|сан.?раукулак/],
 ['SEAFOOD',/кревет|кальмар|мидии|морепродукт/,'морепродукты','теңіз өнімдері',/морепродукт|тениз оним/],
 ['FINFISH',/лосос|семг|форел|судак|тунец|тунц|угор|балык|рыба|рыбы/,'рыба','балық',/балык|рыб/],
 ['SALMON',/семг|лосос/,'лосось или сёмга','албырт балығы',/семг|лосос|албырт/],
 ['RICE',/(?:^| )рис(?:а|ом|овый)?(?: |$)/,'рис','күріш',/(?:^| )рис(?:ом| |$)|куриш/],
 ['NOODLES',/лапш|спагет|удон/,'лапша','кеспе',/лапш|кеспе/],
 ['RAISINS',/изюм/,'изюм','мейіз',/изюм|мейиз/],
 ['ONION',/(?:^| )лук(?:ом|а| |$)/,'лук','пияз',/(?:^| )лук(?:а|ом| |$)|пияз/],
 ['PUMPKIN',/тыкв/,'тыква','асқабақ',/тыкв|аскабак/],
 ['POTATO',/картоф|картош/,'картофель','картоп',/картоф|картош|картоп/],
 ['VEG',/овощ/,'овощи','көкөністер',/овощ|коконис/],
 ['CHOCOLATE',/шоколад|какао/,'шоколад или какао','шоколад не какао',/шоколад|какао/],
 ['BERRY',/ягод|малин|клубник|черник|смородин|ежевик|вишн|берри микс/,'ягоды','жидек',/ягод|жидек|малин|танкурай/],
 ['FRUIT',/фрукт|яблок|манго|банан|апельсин|груш|персик|киви|ананас/,'фрукты','жеміс',/фрукт|жемис/],
 ['HONEY',/медов|с медом|балкаймак/,'мёд или медовый крем','бал немесе бал қосылған крем',/медов|бал кос/],
 ['CARAMEL',/карамел/,'карамель','карамель',/карамел/],
 ['VANILLA',/ваниль|ванили/,'ваниль','ваниль',/ванил/],
 ['CAKE',/(?:^| )торт(?: |а |$)/,'торт','торт',/торт/],
 ['CHEESECAKE',/чизкейк/,'чизкейк','чизкейк',/чизкейк/],
 ['CREAM',/сливочн|крем/,'крем или сливки','крем немесе кілегей',/крем|сливочн|килегей/],
 ['CRISP',/хрустящ/,'хрустящая текстура','қытырлақ',/хруст|кытыр/],
 ['STEAM',/на пару|манты/,'манты или блюдо на пару','мәнті не буға піскен тағам',/на пару|буга пис/]
]
const types={
 SOUP:['суп',/суп|бульон|шорпа|сорпа|том ям/],PLOV:['плов',/плов/],PIZZA:['пицц',/пицц/],
 MANTI:['мант',/мант/],DONER:['донер',/донер/],LAGMAN:['лагман',/лагман/],ROLLS:['ролл',/ролл|филадельф|калифорн|маки /],
 BURGER:['бургер',/бургер/],SALAD:['салат',/салат/],COFFEE:['кофе',/кофе|раф |латте|капуч|эспресс|американо/],
 TEA:['чай',/(?:^| )чай(?: |$)/],SWEET:['десерт',/десерт|чизкейк|торт|пахлава|сладости|эклер|пирожное/],
 RAMEN:['рамен',/рамен/],PASTA:['паста',/паста|спагет|фетуч|пенне/],GRILL:['шашлык',/шашлык|мангал|люля|кебаб/],
 BESHBARMAK:['бешбармак',/бешбармак/],BREAKFAST:['завтрак',/завтрак|омлет|каша |яичниц/],PANCAKES:['блин',/блин/],
 DRINK:['напитки',/напит|морс|компот|лимонад|айран/],SAMSA:['самс',/самс/],STEAK:['стейк',/стейк/],
 FISH:['рыба',/лосос|семг|судак|рыб|форел/],CHICKEN:['курица',/куриц|курин|цыпля|чикен/],ANY:[null,null]
}
export const planKeys=Object.keys(types).join(', ')
export const traitKeys=traits.map(a=>a[0]).join(', ')
export function topicCode(topic){
 return Object.keys(types).find(k=>types[k][0]===topic)||(['чизкейк','торт','пахлав','пирожн','шоколад'].includes(topic)?'SWEET':null)
}
// Explicit likes and dislikes survive a provider timeout. Rejecting a dish
// is a preference only, never proof that another dish is allergen-free.
export function tastePlan(s,t,p){
 if(s.cart.length||s.hold||s.diets.length||s.family||s.split||s.parts?.length||s.spice||s.partialMilk||!['browse','guests','offers'].includes(s.step))return
 if(p.allergy||p.needsKitchen||p.diets.length||p.spice||p.payment!=null||p.mode||p.zone||p.at!=null||p.after!=null||p.branch>=0||p.perPerson||p.people>99||p.unlisted||p.conflictingParty)return
 if(/состав|курам|отлич|почему|аллерг|адрес|номер|жеткиз|достав|оплат|заказ|добав|убери|косшы|возьму|беру|аламын|поменяй|замени|сколько|канша|бага|цен[ау]|стоит|посовет|сравни|из них|в первом|во втором|кайсы|верни|назад|друг[а-я]* ресторан|баска (?:жер|мейрамхан|ресторан)/.test(t))return
 const sweet=topicCode(s.topic)==='SWEET'||topicCode(p.topic)==='SWEET'||/к чаю|к кофе|шайга|татти|сладк|десерт|чизкейк|пирожн/.test(t)
 const pizza=/пицц/.test(t)||s.topic==='пицц'&&!sweet
 if(!sweet&&!pizza||p.topic&&!['торт','чизкейк','пирожн','шоколад','десерт','пицц','чай','кофе','гриб','сыр'].includes(p.topic))return
 const cues=pizza?{MUSHROOM:/гриб|шампиньон|саныраукулак/,CHEESE:/сыром|сырн|иримшик/,POULTRY:/куриц|курин|тауык/}:
  {BERRY:/ягод|малин|клубник|вишн|жидек|танкурай|кулпынай/,CHOCOLATE:/шоколад|какао/,FRUIT:/фрукт|жемис/,VANILLA:/ванил/,CARAMEL:/карамел/,CAKE:/(?:^| )торт/,CHEESECAKE:/чизкейк/}
 const tags=[]
 for(const [key,re] of Object.entries(cues)){
  const m=re.exec(t)
  if(!m)continue
  const left=t.slice(0,m.index).trim(),right=t.slice(m.index).trim().replace(/^\S+\s*/,'')
  const reject=/(?:не люблю|не хочу|без|кроме|надоел[аио]?|приелись|только не|не|не надо|не нравится)$/.test(left)||/^(?:уже |совсем |мне |вообще )*(?:надоел|приел|не люблю|не хочу|не нрав|емес|унамай|унатпай|жалы[гк]|керек емес)/.test(right)
  if(reject||!['CAKE','CHEESECAKE'].includes(key))tags.push((reject?'!':'')+key)
 }
 if(!tags.length||tags.length>3||!tags.some(a=>a.startsWith('!'))&&t.split(' ').length<3)return
 if(s.guidePlan?.split(' ')[0]===(pizza?'PIZZA':'SWEET')){
  for(const old of s.guidePlan.split(' ').slice(1)){
   if(!old.startsWith('!')||tags.includes(old)||tags.includes(old.slice(1))||cues[old.slice(1)]?.test(t))continue
   if(tags.length<3)tags.push(old)
  }
 }
 if(pizza&&tags.length<2&&!/гриб|шампин|саныраукулак|а если|а вот|хотел|хочется|болса|бар ма|можно с/.test(t))return
 return [pizza?'PIZZA':'SWEET',...tags].join(' ')
}
function hasTrait(d,a){return a[1].test(d.info)}
function facts(c,lines,k,avoid=[]){
 const tags=traits.filter(a=>lines.some(([id])=>hasTrait(c.by[id],a))&&!avoid.includes(a[0]))
 return tags.slice(0,3).map(a=>a[k?3:2]).join(', ')
}
const mass=(c,lines)=>lines.every(([id])=>c.by[id].weight_g>0)?lines.reduce((a,[id,n])=>a+c.by[id].weight_g*n,0):null

// Turn a constrained interpretation into a fresh selection. This is a read-only
// catalogue operation. The caller commits the new offers only on success.
export function findByPlan(c,s,code,now,skip=[],max=Infinity,omitVenues=[]){
 const [type,...wanted]=code.split(/\s+/)
 if(!Object.hasOwn(types,type)||wanted.length>3||type==='ANY'&&!wanted.length)return
 const filters=wanted.filter(w=>!w.startsWith('!')).map(w=>traits.find(a=>w===a[0]))
 const avoid=wanted.filter(w=>w.startsWith('!')).map(w=>traits.find(a=>w.slice(1)===a[0]))
 if([...filters,...avoid].some(a=>!a)||s.cart.length||s.hold||s.diets.length||s.split||s.family||s.parts?.length||s.step==='overOffer')return
 const [topic,re]=types[type],use=s.mode||'pickup',n=type==='PIZZA'&&s.pizzaCount?s.pizzaCount:s.people||1
 if(n>99)return
 const open=c.R.map((_,r)=>{const a=c.hours(r,now,use);return a.available&&(!s.at||c.hours(r,now,use,null,s.at).exact)})
 const rows=[]
 for(const d of c.all){
  if(!open[d.r]||s.selected!=null&&s.selected>=0&&d.r!==s.selected||!c.valid(d,s)||d.price_kzt<=0||s.avoid&&d.title.includes(s.avoid))continue
  if(type!=='SWEET'&&(re?!re.test(d.title+(['SOUP','SWEET','BREAKFAST','DRINK','SALAD','ROLLS','PASTA'].includes(type)?' '+d.cat:'')):!d.main))continue
  if(omitVenues.includes(d.r)||type==='SWEET'&&(!dessertItem(d)||/завтрак/.test(d.cat)&&(s.at??now)%1440>=720))continue
  if(skip.includes(d.id)||skip.some(id=>c.by[id]?.title===d.title))continue
  if(['CHICKEN','FISH','GRILL','BESHBARMAK','ANY','STEAK'].includes(type)&&!d.main)continue
  if(type==='CHICKEN'&&!d.proteins.includes('курица'))continue
  if(!filters.every(a=>hasTrait(d,a))||avoid.some(a=>hasTrait(d,a)))continue
  if(/соусы|добавки|дополнит/.test(d.cat)||/детское меню/.test(d.cat))continue
  if(['CHICKEN','FISH','GRILL','STEAK','BESHBARMAK'].includes(type)&&!d.main&&d.price_kzt<1200)continue
  const lines=[[d.id,Math.ceil(n/d.cap)]],q=c.quote(lines,s)
  if(!c.fits(lines,s)||q.total>=max)continue
  const score=filters.filter(a=>a[1].test(d.title)).length*6+(re?.test(d.title)?4:0)+(d.description?1:0)+(d.main?1:0)
  rows.push({d,lines,q,score})
 }
 rows.sort((a,b)=>b.score-a.score||a.q.total-b.q.total)
 const options=rows.filter((a,i)=>!i||a.d.title!==rows[0].d.title)
 const alt=type==='SWEET'&&options.find(a=>a.d.r!==rows[0].d.r)
 const picks=chooseMenu(alt?[rows[0],alt,...options]:options,c.window,v=>v.d.r,v=>v.d.title)
 if(!picks.length)return
 const k=s.k,top=picks[0],r=top.d.r,L=(ru,kk)=>k?kk:ru
 const evidence=filters.length?filters.map(a=>a[k?3:2]).join(', '):facts(c,top.lines,k)
 const lead=L('Предлагаю ','Ұсынысым — ')
 const total=top.q.fee?L(' С доставкой от ',' Жеткізумен кемінде ')+money(top.q.total)+L('. Тариф уточнит оператор.','. Нақты бағасын оператор айтады.'):''
 let text=lead+describeOrder(c,top.lines,k)+' · '+c.R[r].name+'.'+(evidence?L(' В меню указано — ',' Мәзірде көрсетілгені — ')+evidence+'.':'')+total+L(' Подходит?',' Қалай қарайсыз?')
 if(filters.length||avoid.length){
  const list=picks.map(({d,lines})=>describeOrder(c,lines,k)+' · '+c.R[d.r].name)
  const tastes={BERRY:L('с ягодами','жидек қосылған'),CHOCOLATE:L('с шоколадом или какао','шоколад не какао қосылған'),MUSHROOM:L('с грибами','саңырауқұлақ қосылған'),FRUIT:L('с фруктами','жеміс қосылған')}
  const flavor=filters.length===1&&tastes[filters[0][0]]
  const cake=avoid.some(a=>a[0]==='CAKE')
  const clue=flavor?(cake?L('Торты отложим. ','Тортты қоя тұрайық. '):'')+L('Вот что нашёл '+flavor+'.','Мына тағамдарға '+flavor+'.')+'\n':filters.length?L('В описании есть ','Мәзірде көрсетілгені — ')+evidence+'.\n':''
  const caution=avoid.some(a=>!['CAKE','CHEESECAKE'].includes(a[0]))?L('По описанию подходит. Полный состав уточните у оператора.','Сипаттамасы бойынша сәйкес келеді. Толық құрамын оператордан нақтылаңыз.'):''
  text=clue+list.join('\n')+total+'\n'+(caution||L(list.length===1?'Как вам такой вариант?':'Что вам больше по вкусу?',list.length===1?'Қалай қарайсыз?':'Қайсысы ұнайды?'))
 }
 const groups=picks.map(({d,lines})=>({r:d.r,lines,reason:c.R[d.r].name+' · '+(k?kitchens[d.r]:c.R[d.r].cuisine),over:false}))
 const choices=groups.map((_,i)=>L('Вариант ','Нұсқа ')+(i+1))
 Object.assign(s,{step:'offers',offers:groups.map(x=>x.lines),choices,focus:0,topic,intent:-1,flavors:[],mood:null,shown:[],guidePlan:code})
 return {text,groups,choices,metric:'hit:'+c.R[r].name+' · '+(topic||filters[0][2])}
}
export function compareGuided(c,s,p,k){
 const t=p.t
 if(s.step!=='offers'||s.cart.length||s.offers.length<1||p.diets.length||p.spice||p.mode||p.zone||p.budget||p.after!=null||p.at!=null||p.people>0&&!/екеуинин|обоих|из двух/.test(t)||p.allergy||p.needsKitchen||/добав|убери|отмен|замени|косшы|алшы|ауыстыр|коспа|жемей|без |не надо/.test(t))return
 const L=(ru,kk)=>k?kk:ru
 const sets=s.offers
 const ordinal=sets.length>2?reference(c,s,p).number:/втор(ом|ой|ого)|екинши/.test(t)?1:/перв(ом|ый|ого)|биринши/.test(t)?0:null
 const recommend=sets.length>2&&/что лучше|что взять|что посовету|выбери за меня|кайсысын усын|не усын/.test(t)
 const why=recommend||sets.length>2&&/сравни/.test(t)||/чем (?:они |эти |два |оба )?отлич|в чем (?:у них )?разниц|отличи[ея]|айырмашылы|несимен ерекш|неси озгеше|чем один лучше|салыстыр/.test(t)
 const detail=ordinal!=null&&/что (?:там |в |во |идет|входит)|из чего|состав|курам|не бар|ишинде|нелер/.test(t)
 const cheap=/(?:кайсы|арзаны кай|кымбаты кай|каисы|котор|како|что из|из них).*(?:дешев|дорож|выгод|арзан|кымбат)|арзанын? кай|кымбатын? кай/.test(t)
 const trait=traits.find(a=>a[4].test(t))
 const byIngredient=trait&&/(?:кайсы|каисы|котор|како|из (?:этих|них)|где из|биринши|екинши|в первом|во втором)/.test(t)&&!detail&&!why
 if(!why&&!detail&&!cheap&&!byIngredient)return
 const line=i=>describeOrder(c,sets[i],k)
 if(ordinal!=null&&!sets[ordinal])return
 const out=(text,focus)=>{
  s.k=k
  if(focus!=null){s.focus=focus;delete s.dualMatch}
  return {text,choices:s.choices||[],groups:[],ticket:null,metric:null,useCloud:false}
 }
 if(detail||byIngredient){
  const ids=sets.map((_,i)=>i).filter(i=>ordinal==null||i===ordinal)
  const matches=byIngredient?ids.filter(i=>sets[i].some(([id])=>hasTrait(c.by[id],trait))):ids
  const caveat=L(' Состав может быть неполным. Точный состав подтвердит кухня.',' Құрамы толық көрсетілмеуі мүмкін. Нақтысын асүйден сұраған жөн.')
  if(!matches.length)return out(L('В описаниях этого не вижу.','Сипаттамада көрсетілмеген.')+caveat)
  s.dualMatch=matches.length>1
  const info=matches.map(i=>{const labels=facts(c,sets[i],k)
   const label=byIngredient?sets[i].filter(([id])=>hasTrait(c.by[id],trait)).map(([id])=>c.by[id].name).join(', '):''
   return (i+1)+'. '+line(i)+(byIngredient&&sets[i].length>1?' · '+label:'')+(byIngredient?L(' · указано в меню — ',' · мәзірде бар — ')+trait[k?3:2]:labels?' · '+labels:'')
  }).join('\n')
  return out(info+'.'+caveat,matches.length===1?matches[0]:undefined)
 }
 if(sets.length>2){
  const amounts=sets.map(lines=>c.quote(lines,s).total)
  const low=amounts.indexOf(Math.min(...amounts)),high=amounts.indexOf(Math.max(...amounts))
  const show=i=>(i+1)+'. '+line(i)+' · '+c.R[c.by[sets[i][0][0]].r].name
  const expensive=/дороже|кымбат/.test(t)
  const focus=expensive?high:low
  if(recommend||cheap&&!why)return out((expensive?L('Дороже всего — ','Ең қымбаты — '):L('Выгоднее всего — ','Ең тиімдісі — '))+show(focus)+L('. Добавить?','. Себетке қосайын ба?'),focus)
  const summary=sets.map((_,i)=>show(i)).join('\n')
  return out(summary+'\n'+(amounts[low]===amounts[high]?L('Цена одинакова.','Бағасы бірдей.'):L('Выгоднее всего №','Ең тиімдісі №')+(low+1)+L('. Разница с самым дорогим — ','. Ең қымбатымен айырмасы — ')+money(amounts[high]-amounts[low])+'.'),low)
 }
 if(sets.length!==2)return
 const price=sets.map(c.subtotal),diff=Math.abs(price[0]-price[1]),low=+(price[1]<price[0])
 const named=i=>i?L('Второй','Екіншісі'):L('Первый','Біріншісі')
 if(cheap&&!why&&diff){
  const i=/дороже|кымбат/.test(t)?1-low:low
  return out(named(i)+' — '+line(i)+'. '+(i===low?L('Экономия ','Үнемдейтініңіз — '):L('Разница ','Айырмасы — '))+money(diff)+'.',i)
 }
 const features=sets.map(lines=>traits.filter(a=>lines.some(([id])=>hasTrait(c.by[id],a))).map(a=>a[0]))
 const details=sets.map((lines,i)=>{
  const note=facts(c,lines,k,features[1-i]),g=mass(c,lines)
  return named(i)+' — '+line(i)+(g?' · '+g+' г':'')+(note?' ('+note+')':'')
 })
 return out(details.join('\n')+'\n'+(diff?named(low)+L(' дешевле на ',' арзан. Айырмасы — ')+money(diff)+'.':L('Цена одинакова.','Бағасы бірдей.')),diff?low:undefined)
}
// Multiple independent clues can identify a category even when the guest
// omits its name. The result still has to pass the catalogue checks.
export function inferMeal(t){
 const clues=[
  ['PLOV',[/казан|казан[ае]|казанда/,/сабиз|морков/,/куриш|(?:^| )рис(?:ом| |$)|зир[аы]/]],
  ['ROLLS',[/куриш|(?:^| )рис(?:ом| |$)/,/оралган|завернут|нори|водоросл/,/балык|рыб|лосос|семг/]],
  ['MANTI',[/камыр|тест[оеа]/,/буга пис|на пару|мантоварк/,/фарш|начинк|ет сал/]],
  ['DONER',[/лаваш|лепешку/,/оралган|завернут|свернут/,/мяс|куриц|тауык|етпен/]],
  ['RAMEN',[/сорпа|бульон/,/лапш|кеспе/,/жапон|япон|тая[кг]ша|палочк/]]
 ]
 const ranked=clues.map(([key,rules])=>[key,rules.filter(r=>r.test(t)).length]).sort((a,b)=>b[1]-a[1])
 if(ranked[0][1]<2||ranked[0][1]===ranked[1][1])return null
 if(ranked[0][0]==='ROLLS'&&!/оралган|завернут|нори|водоросл/.test(t))return null
 if(ranked[0][0]==='MANTI'&&!/буга пис|на пару|мантоварк/.test(t))return null
 if(ranked[0][0]==='DONER'&&!/лаваш|лепешку/.test(t))return null
 if(ranked[0][0]==='RAMEN'&&ranked[0][1]<3)return null
 return ranked[0][0]
}
// Advice is a ranking operation, never a write to the order. The language
// model selects an evidence label from facts which are recomputed on receipt.
export function offerReasons(c,s){
 const offers=s.offers.map(lines=>({sum:c.subtotal(lines),weight:mass(c,lines),variety:lines.length,
  labels:traits.filter(a=>lines.some(([id])=>hasTrait(c.by[id],a))).map(a=>a[0])}))
 return offers.map((a,i)=>{
  const b=offers[1-i],r=[]
  if(a.sum<b.sum)r.push('SAVE')
  if(a.weight&&b.weight&&a.weight!==b.weight)r.push(a.weight>b.weight?'LARGER':'SMALLER')
  if(a.variety>b.variety)r.push('VARIETY')
  return [...r,...a.labels.filter(x=>!b.labels.includes(x))]
 })
}
export function rankedOptions(c,s){
 const reasons=offerReasons(c,s)
 return reasons.flatMap((labels,i)=>labels.map(reason=>({key:(i?'B':'A')+' '+reason,reason,i})))
}
export function explainPick(c,s,choice){
 const m=choice.trim().toUpperCase().match(/^([AB]) +([A-Z]+)[.!]?$/)
 if(!m||s.cart.length||s.hold||s.step!=='offers'||s.offers.length!==2)return
 const i=Number(m[1]==='B'),reason=m[2],a=s.offers[i],b=s.offers[1-i],k=s.k,L=(ru,kk)=>k?kk:ru
 if(!offerReasons(c,s)[i].includes(reason))return
 let because=''
 if(reason==='SAVE')because=L('Так вы сэкономите ','Осылай ')+money(c.subtotal(b)-c.subtotal(a))+L('.',' үнемдейсіз.')
 else if(reason==='VARIETY')because=L('Здесь больше разных блюд, можно поделиться.','Тағам түрі көбірек, бөлісіп жеуге болады.')
 else if(reason==='LARGER'||reason==='SMALLER')because=L('По весу ','Салмағы ')+mass(c,a)+L(' г против ',' г, ал басқа нұсқада ')+mass(c,b)+L(' г. Калорийность по весу определить нельзя.',' г. Салмағы бойынша калориясын анықтау мүмкін емес.')
 else {
  const trait=traits.find(a=>a[0]===reason)
  if(!trait)return
  because=L('В описании есть ','Мәзірде ')+trait[k?3:2]+L('.',' деп көрсетілген.')
 }
 s.focus=i
 delete s.dualMatch
 const named=k?(i?'Екінші':'Бірінші'):(i?'второй':'первый')
 return L('Я бы выбрал '+named+' вариант. ',named+' нұсқаны ұсынар едім. ')+because+'\n'+describeOrder(c,a,k)+L('. Добавить?','. Қосайын ба?')
}
export function offerQuestion(c,s,t,k){
 if(s.offers.length!==2||s.cart.length||s.step!=='offers'||s.hold||s.diets.length||s.split||s.family)return
 const emotional=/(?:из них|из этих|из двух|что (?:бы )?ты|твое мнение|какой из|како[ей] лучше|по твоему|будь на моем месте|что б ты|лучше взять|что взять|по твоему|озин|орнымда|осы еке|кайсын|кайсысын|кайсысы).*(?:взя|брат|выбр|посовет|совет|предпоч|понрав|лучше|подойдет|зайдет|выгод|меньше|больше|наесться|сына|танда|усын|дуры[сз]|тойымды|алад|алар|жаксы|унай)|(?:сэкономить|переплачивать|поесть побольше|наесться|не переедать|плотно поесть|поменьше порци|побольше порци|попробовать разное|поделиться|разделить на двоих|тауыса алмай|унемде|тойып же|аздау болсын|болисип же)/.test(t)
 if(!emotional||/бага|канша|сколько|курам|состав|аллерг|остро|ащы|какой дешевле|кайсысы арзан|дешевле на|кымбат|закрыт/.test(t))return
 const reasons=offerReasons(c,s)
 const preferred=/сэконом|переплач|унемд/.test(t)?'SAVE':/поменьше|не переед|аздау|тауыса/.test(t)?'SMALLER':/попробовать разн|поделить|болисип/.test(t)?'VARIETY':/плотно|плотнее|побольше|наесться|тойып|тойымды/.test(t)?'LARGER':null
 if(!reasons.flat().length)return
 s.k=k
 const reason=preferred||'SAVE'
 const i=reasons.findIndex(x=>x.includes(reason))
 const factual=i>=0&&explainPick(c,s,(i?'B':'A')+' '+reason)
 const other=k?'Бағасы мен құрамын салыстырайық па?':'Сравнить по цене или по составу?'
 const text=factual||other
 return {text,choices:s.choices,groups:[],ticket:null,metric:null,ai:'advice',rank:!preferred,useCloud:!preferred}
}
