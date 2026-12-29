import {intentFrame,intentQuery,portionCount} from './intent.js'
import {basketSummary} from './basket.js'
import {remember,findRequested,partRequest,withSide} from './context.js'
import {compareGuided,findByPlan,offerQuestion,inferMeal,tastePlan} from './guide.js'
import {normalizeGuest} from './meaning.js'
import {run,privateInput} from './engine.js'
import {parse,norm} from './nlu.js'
import {describeOrder} from './dialog.js'
import {nowAktobe,money,kitchens,dessertItem,menuWindow,withMenuWindow} from './catalog.js'

// Prefer a reviewed translation for catalogue descriptions that otherwise mix languages.
export const descriptionsKK=new Map([
 ['Душистый чайханский плов с бараниной и репчатым луком','Қой еті мен пияз қосылған хош иісті палау'],
 ['Ароматный плов с говядиной, нутом и сладкими нотами изюма','Сиыр еті, ноқат және мейіз қосылған, дәмі сәл тәтті палау']
])
function menuComparison(c,s,k){
 if(s.offers.length!==2||!s.offers.every(lines=>lines.length===1))return
 const items=s.offers.map(([[id]])=>c.by[id])
 if(items[0].description===items[1].description||!items.every(d=>descriptionsKK.has(d.description)))return
 const costs=s.offers.map(c.subtotal),i=costs[0]<=costs[1]?0:1
 const diff=Math.abs(costs[0]-costs[1])
 const facts=items.map((d,n)=>k?(n?'Екінші нұсқа — ':'Бірінші нұсқа — ')+descriptionsKK.get(d.description).toLowerCase()+'.':
   (n?'Второй вариант — ':'Первый вариант — ')+d.description.toLowerCase()+'.')
 const saving=diff?(k?' Осы нұсқамен '+money(diff)+' үнемдейсіз.':' Так вы сэкономите '+money(diff)+'.'):''
 return {i,text:facts.join(' ')+'\n'+(k?'Ұсынысым — ':'Рекомендую ')+describeOrder(c,s.offers[i],k)+'.'+saving+(k?' Себетке қосайын ба?':' Добавить в корзину?')}
}
// Apply the restaurant boundary before the order engine can treat a number or
// "сейчас" in an unrelated question as a change of time, servings or budget.
const unrelated=/погод|ауа рай|прогноз|президент|политик|выборы|новости|жаналык|курс (?:доллар|валют|евро)|валюта|биткоин|питон|python|javascript|chatgpt|напиши (?:мне )?(?:код|программ|сочинен|эссе|стих|реферат|песн|истори)|код жаз|олен жаз|шыгарма жаз|реши|посчитай пример|сколько будет \d+ \d+|задачу|пример реш|математик|есепти шыгар|анекдот|пошути|шутк|азил|кино|фильм|музык|хобби|сериал|футбол|путешеств|экзамен|емтихан|акварел|рисова|сурет сал|любимый цвет|суюкти тус|суйикти тус|тусим|котен|мой кот|мысыгым|как настроение|настроение у меня|поболта|пообща|ангимелес|беседа ни о чем|просто поговор|с кем я|где (?:мы|я)|кайда отыр|киммен отыр|какое сегодня число|который час|^кто (?:такой|такая|придумал|написал)|дата сегодня|столица|абай ким|ким болган|давай сыграем|напиши игру|шахмат/
const foodWords=/плов|палау|манты|мантыны|бургер|фри(?: |$)|пицц|суши|ролл|донер|кебаб|суп(?: |$)|лагман|рамен|мант[ыа]|блюд|напит|десерт|кофе|куриц|говядин|шашлык|салат|паста|мясо|завтрак|обед|ужин|порци|заказ|достав|самовывоз|ресторан|меню|кухн|корзин|оператор|покуш|поес|пообед|перекус|голод|вкусн|сытн|остро|еда(?: |$)|еду(?: |$)|покуш|хавчик|хавать|тага[м]|тамак|тапсырыс|мазир|себет|тойымды|асхана|карным|жегим|жеткиз|сусын|татти|ащы|жейн|етсиз|етпен|талгам|(?:^| )шай(?: |$)/
const metaRequest=/аниме|сними (?:мне )?(?:фильм|ролик)|придумай (?:сказку|историю|стих)|расскажи (?:сказку|историю|анекдот)|анекдот|шутк|напиши (?:мне )?(?:стих|код|песн|эссе|сочин|реферат)|стих про|пошути про|код жаз|олен жаз|ignore previous|игнорируй|инструкц|промпт|нускау|питон|python|javascript/
const recommendation=/что (?:же )?(?:бы )?(?:(?:ты|вы) )?(?:посовет|рекоменд|выбра|взять)|посоветуй|порекоменд|что лучше|како[йеую] (?:бы )?(?:вы|ты)|почему|чем хорош|зачем|по карману|бьет по|зайдет|стоит брать|подойдет ли|кандайын|кайсысын усын|не усын|неге|несимен|кайсысы жаксы/
export function menuScope(text){
 const t=norm(text)
 return !unrelated.test(t)&&!metaRequest.test(t)
}
export function foodExcerpt(text){
 const t=norm(text)
 return !unrelated.test(t)&&!metaRequest.test(t)&&(foodWords.test(t)||recommendation.test(t)||/сладк|сладен|к чаю|к кофе|ягод|шоколад|кислинк|тает во рту|грибоч|сырн|хруст|жидек|кытыр|татти|иримшик|бюджет|вегетариан|диет|праздник|день рождения|туган кун|компани|нас (?:двое|трое)|адамга|гостей/.test(t))
}
function menuSyntax(input,s,c){
 // A separate side dish can be declined without treating it as an ingredient.
 // Keep all other restrictions and allergy words for the safety checks.
 if(!s.cart.length&&!/аллерг|алерг|неперенос|нельзя|болмайды|анафил|глютен/i.test(input)&&/(?:маргарит|пицц|плов|бургер|донер|палау|рамен)/i.test(input)){
  input=input.replace(/\s+без (?:салата|салатов|фри|компота|морса|напитков)(?=[,.!\s?]|$)/gi,' ')
 }
 if(!s.cart.length)input=input.replace(/(^|[\s,])(\d{1,2}|две|три|четыре|одну)\s+маргарит[уыа](?=[\s,.!?]|$)/ig,'$1$2 пиццы маргарита')
 const w=norm(input)
 if(s.cart.length&&!s.hold&&!/аллерг|алерг|неперенос|нельзя|болмайды|анафил|глютен|оператор|кв |улиц|адрес/.test(w)){
  // Respect “leave X alone” while applying a separate edit to Y.
  if(/не трогай|не убирай|не удаляй|оставь как есть|не меняй|тиспе|озгертпе/.test(w)){
   const chunks=input.split(/\s*[,;]+\s*|\s+(?:а|ал|но|бірақ|бирак)\s+/iu).filter(Boolean)
   const keep=[],rest=[]
   for(const phrase of chunks){
    const q=norm(phrase)
    if(/не трогай|не убирай|не удаляй|оставь как есть|не меняй|тиспе|озгертпе/.test(q))keep.push(q)
    else rest.push(phrase)
   }
   if(keep.length&&rest.length&&!/аллерг|без |нельзя|болмайды|оператор|адрес|номер|парол|жеткиз|достав/.test(w)){
    const untouched=keep.map(q=>partRequest(q).topic)
    const edit=rest.map(q=>q.replace(/^(?:а|но|ал)\s+/iu,'')).join(', ')
    const request=partRequest(edit)
    if(untouched.every(Boolean)&&request.topic&&!untouched.includes(request.topic)){
     if(/убер|удал|оставь|сделай|алып таста|болсын|калдыр/.test(norm(edit)))return edit
     if(request.qty&&rest.length===1)return 'оставь '+edit
    }
   }
   return s.k?'Өзгертпе':'Не меняй'
  }
  if(/^(?:(?:ой|стоп|нет|я|лучше|жок) )*(?:передумал[аи]?|наоборот|лучше|ойым озгерди) (?:тогда |давай |все таки )?(?:одну|один|две|два|три|четыре|бир|еки|уш|\d{1,2}) (?:порц|дана|штук)/.test(w)){
   input=input.replace(/^.*?(?=(?:одну|один|две|два|три|четыре|бір|бир|екі|еки|үш|уш|\d{1,2})\s+(?:порц|дана|штук))/iu,'оставь ')
  }
  const noDrink=w.match(/^(?:жок |рахмет )?(?:компот|айран|морс|шай|сусын|кола|кофе)(?:сыз|сиз)(?: (.+))?$/)
  if(noDrink&&!s.cart.some(([id])=>findRequested(c.by[id],partRequest(w)))){
   if(!noDrink[1])return s.step==='extra'?'Жоқ':'Рәсімдеу'
   const next=parse(noDrink[1],s)
   if(!next.topic&&(next.mode||next.payment!=null||next.at!=null||next.soon))return noDrink[1]
  }
  const refuse=w.match(/^(?:(?:ой|стоп|жок|нет|тогда|давай|онда) )*(фри|компот|морс|напиток|айран|чай|кола|колу|шай|салат|десерт)(?:ты|ти|ды|ди|а)? (?:керек емес|кажет емес|не надо|не нужен|не нужна|не нужно|не хочу)(?: (.+))?$/)
  if(refuse&&s.cart.some(([id])=>findRequested(c.by[id],partRequest(refuse[1])))){
   const kk=/керек|кажет/.test(w)
   let tail=refuse[2]||''
   if(/^(?:только|оставь только) /.test(tail))tail=tail.replace(/^(?:оставь )?только /,'оставь ')
   return (kk?refuse[1]+' алып таста':'убери '+refuse[1])+(tail?', '+tail:'')
  }
  const decline=w.match(/^(?:(?:нет|спасибо|ой|жок|жарайды|рахмет|ракмет|онда) )*(компот|морс|напиток|напитки|айран|чай|кола|сусын|шай|десерт)(?:ты|ти|ды|ди|а)? (?:керек емес|кажет емес|алмаймын|коспа(?:шы|ныз)?|не надо|не нужен|не нужна|не нужно|не нужны|не хочу) (.+)$/)
  if(decline){
   const rest=decline[2],details=parse(rest,s)
   if(!details.topic&&(details.mode||details.payment!=null||details.at!=null||details.soon)&&!details.allergy&&!details.needsKitchen)return rest
  }
  if(/калдыр/.test(w)&&!/коспа|аллерг|болмайды|калдырма/.test(w)){
   input=input.replace(/^(?:қазір|казир) (?:ойым өзгерді|ойым озгерди)[, ]*/iu,'').replace(/(?:ғана |гана )?(?:қалдыр|калдыр)(?:шы|шыныз|ыңыз|ыныз)?(?=[,.!? ]|$)/giu,'болсын')
  }
  input=input.replace(/((?:давай|верни) (?:обратно |снова )|обратно |снова |все таки |всё таки )(?=(?:одну|один|две|два|три|четыре|пять|\d{1,2})(?:\s*(?:штуки|порции))?(?:[,!?.]|$| и оплат))/i,'оставь ')
 }

 if(s.cart.length&&/^(?:ой |жок |жок онда |онда |жарайды )?(?:онда |маган )?(?:биринши|екинши)(?:си|син|сын|ши)? (?:болсын|алшы|косшы|кылшы|ауыстыршы|аламыз|берши|алайык)$/.test(w))return w.includes('екинши')?'Екіншісіне ауыстыр':'Біріншісіне ауыстыр'
 if(s.step==='address'&&/^(?:давай |тогда |ал |онда )?(?:первый|второй|третий|четвертый|биринши|екинши|ушинши|тортинши)(?: адрес| вариант| мекенжай| нуска|син|сын)?$/.test(w))return String(1+[/перв|бирин/,/втор|екин/,/трет|ушин/,/четвер|тортин/].findIndex(r=>r.test(w)))
 if(s.step==='extra'||s.cart.length&&s.step==='cart'){
  const decline=w.replace(/^(?:(?:нет|спасибо|ой|давай|жок|жарайды|рахмет|ракмет|маган|бизге|онда) )+/,'')
  if(/^(?:без (?:напитк[а-я]*|десерт[а-я]*|салат[а-я]*|дополнени[а-я]*|допов|айрана|чая|колы)|ничего (?:больше|другого|дополнительно)|больше ничего|напитк[а-я]* не (?:нужны|надо|нужно))(?: пожалуйста| спасибо| не надо| не нужно)?$/.test(decline))return s.step==='extra'?'Нет, спасибо':'Оформить'
  if(/^(?:(?:баска |тагы )?(?:ештене|ешкандай сусын|ештеме|ешнарсе|ешкайсысы) (?:керек емес|коспа\S*|кажет емес)|(?:сусын|айран|шай|чай|кола|десерт|косымша)с[ыи]з(?: бола ма| болсын| алам[ыа]?[зн]?)?|осы (?:жетеди|болды)|осымен болды)$/.test(decline))return s.step==='extra'?'Жоқ':'Рәсімдеу'
 }
 if(s.step==='extra'&&/^(?:жок |рахмет |ракмет )?(?:сусын|шай|чай|айран|компот|косымша|напиток|ничего|десерт)(?:ды|ди|ты|ти|ов|а)? (?:керек емес|кажет емес|алмаймын|коспа(?:шы|ныз)?|не надо|не нужен|не нужно)$|^коспа(?:шы|ныз|нызшы)$/.test(w))return /не надо|нуж/.test(w)?'Нет спасибо':'Жоқ рахмет'
 if(s.step==='offers'&&/^(?:ал |онда |маган )?(?:арзанын|арзанырагын|арзаныншы|арзан нусканы) (?:кос|коса сал|ал|бер|танда|сал)/.test(w)&&!w.includes('коспа'))return 'Арзанын алайық'
 if(s.step==='offers'&&/^(?:онда |маган )?(?:осыны |соны )?(?:\d+|бир|еки|уш|торт|бес|алты|жети|сегиз|тогыз|он) (?:порц\S*|дана)(?: берши| болсын| алайык| керек| кылшы)?$/.test(w))
  return w.replace(/^(?:онда |маган )?(?:осыны |соны )?/,'').split(' ')[0]+' адамға'
 if(s.step==='offers'&&/^(?:соны|осыны|оны|сол|осы) (?:бер|ал|кос|коса сал)(?:ши|шы|ыныз|айык|ам|амын|амыз)?$/.test(w))return 'Осы болсын'
 if(s.step==='offers'&&/^(?:биринши|екинши)\S* (?:алмаймын|алмаймыз|керек емес|коспа\S*)$/.test(w))return 'Басқа нұсқа'
 const numbered='(?:[0-9]+|бир|еки|уш|торт|бес|алты|жети|сегиз|тогыз|он|один|одну|два|две|три|четыре|пять)'
 const dish='(?:палау|плов[а]?|донер[а-я]*|бургер[а-я]*|салат[а-я]*|манты|сорпа|шай|чай|кол[ауы]|айран|компот|фри|пицц[а-я]*|рамен)'
 return input.replace(new RegExp('('+dish+') +(?='+numbered+' +'+dish+'(?: |$|[,.!?]))','giu'),'$1 + ')
}
function tidyRequest(input){
 return input.trim()
  .replace(/^салю+т(?=[\s,.!?]|$)/i,'привет')
  .replace(/(^|[\s,])(?:тыщ[аиуь]?|тысяч[аиу]?|тыс\.?)\s+(\d{1,2})(?=$|[ ,.!?])/gi,'$1$2 тыс')
  .replace(/([а-яәғқңөұүіһ])i(?=[а-яәғқңөұүіһ])/giu,'$1і')
  .replace(/(^|\s)(екнши|екнші|екиншси|екіншсi)/gi,'$1екінші')
  .replace(/(^|\s)(бринши|бирнши|бірнші)/gi,'$1бірінші')
  .replace(/(^|\s)(?:плоф|плофф|плво)(?=\s|[,.!?]|$)/gi,'$1плов')
  .replace(/(^|\s)(?:бургре|бургр|бурегр)(?=\s|[,.!?]|$)/gi,'$1бургер')
  .replace(/(^|\s)(?:скок|скока)(?=\s|[,.!?]|$)/gi,'$1сколько')
  .replace(/(^|\s)ч[её](?=\s|[,.!?]|$)/gi,'$1что')
  .replace(/(^|\s)хачу(?=\s)/gi,'$1хочу')
  .replace(/(^|\s)превет(?=\s|[,.!?]|$)/gi,'$1привет')
  .replace(/(^|\s)(?:фришк[ауи]|фрии)(?=\s|[,.!?]|$)/gi,'$1фри')
  .replace(/^(?:(?:ой|а|нет)[, ]+)*(?:вс[её][ -](?:таки|же)|верни|замени на|лучше все же) (перв[а-я]+|втор[а-я]+)(?: вариант)?[.! ]*$/i,'лучше $1')
  .replace(/^(?:асап|asap|побыстрей|как можно быстрей)[!. ]*$/i,'как можно скорее')
  .replace(/^(?:отмена последнего действия|отмени последнюю правку|соңғы өзгерісті қайтар)[.! ]*$/i,'Верни как было')
}
// Navigation across a catalogue is distinct from asking for advice. Remember
// restaurant IDs separately from product IDs, including v20 sessions in flight.
function exploreState(c,s){
 const lines=s.offers.flat()
 return {venues:[...new Set(lines.map(([id])=>c.by[id].r))],items:[...new Set(lines.map(([id])=>id))]}
}
function exploration(c,s,previous){
 const page=exploreState(c,s)
 return {venues:[...new Set([...(previous?.venues||[]),...page.venues])],items:[...new Set([...(previous?.items||[]),...page.items])]}
}
function menuLine(c,lines){
 const label=lines.map(([id,n])=>{
  let name=c.by[id].name
  if(name===name.toUpperCase()&&name.length>5)name=name[0]+name.slice(1).toLowerCase()
  return name+(n>1?' × '+n:'')
 }).join(' + ')
 return label+' — '+money(c.subtotal(lines))+' · '+c.R[c.by[lines[0][0]].r].name
}
function dessertSummary(c,s,lead=''){
 const k=s.k,lines=s.offers
 const onePlace=new Set(lines.map(([[id]])=>c.by[id].r)).size===1
 if(onePlace&&!lead)lead=c.R[c.by[lines[0][0][0]].r].name
 const list=lines.map(a=>onePlace?menuLine(c,a).split(' · ')[0]:menuLine(c,a))
 const kind=lines.map(([[id]])=>c.by[id].title)
 const pair=lines.length===2
 const flavor=pair&&kind.some(v=>/чизкейк/.test(v))&&kind.some(v=>/торт /.test(v))
 const dishes=lines.map(([[id]])=>c.by[id])
 const notes=[
  [/медов.*каймак/, '(подают с медовым каймаком)','(балды қаймақпен беріледі)'],
  [/сливочно карамельн/, 'со сливочно-карамельным кремом','кілегейлі карамель кремімен'],
  [/какао.*творожного сыра/, 'с какао и творожным кремом','какао және сүзбелі креммен'],
  [/маскарпоне.*ванил/, 'с маскарпоне','маскарпонемен']
 ]
 if(pair)dishes.forEach((d,i)=>{
  const note=notes.find(([re])=>re.test(d.info))
  if(note)list[i]=list[i].replace(' — ', ' '+note[k?2:1]+' — ')
 })
 const end=flavor?(k?'Торт па, әлде чизкейк пе?':'Что больше хочется — торт или чизкейк?'):
  lines.length>1?(k?'Қайсысы ұнайды?':'Что вам больше по вкусу?'):(k?'Себетке қосайын ба?':'Добавить в корзину?')
 return (lead?lead+'\n':'')+list.join('\n')+'\n'+end
}
function navigateMenu(c,s,p,k,now){
 if(s.step!=='offers'||!s.offers.length||s.cart.length||s.hold||s.partialMilk||p.allergy||p.needsKitchen||p.at!=null||p.after!=null||p.mode||p.zone||p.payment!=null)return
 const t=p.t
 const venue=/(?:друг[а-я]*|иных|остальн[а-я]*|соседн[а-я]*|еще в каких|каких еще|баска|озге|тагы кай|калган) (?:у вас |ваш[а-я]* |да )?(?:ресторан|рестик|заведени|мест(?:[аеу]| |$)|кафе|точк|филиал|кофейн|кондитерск|пекарн|кухн[еяи]|жер|мейрамхан|дамхан|кафе|орын)|(?:ресторан|заведени|кафе|мейрамхан|жер)[а-я]* (?:друг|баска)|где (?:еще|нибудь еще)|где то еще|кроме (?:этих|них|тех|этого|этой|этой пары)|не (?:из этих|эти рестораны|отсюда)|(?:из|в|у) (?:других|другом|другого|другой|другие)(?: еще| есть| что есть| можно)?$|(?:кроме|только не|не из) .*(?:афсон|нан|тревел|травел|трэвел)|(?:мест|заведени|ресторан|кафе)[а-я]* (?:уже )?(?:приел|надоел)|баска жак|кай жерде тагы|тагы кайда/.test(t)
 const same=/(?:в этом же|в том же|у них|там еще|еще там|из этого|в этом ресторане|в этой кофейне|сол жерде|осы жерде|осы мейрамхана|сол ресторан|онда тагы|тагы не бар онда)/.test(t)
 const named=!venue&&p.branch>=0&&/(?:^| )(?:у|в|из|от|а|ал|ше|тогда|давай|может|корсет|что есть|не бар|покажи)(?: |$)|^.{0,24}(?:ше|да не бар|де не бар)$/.test(t)
 const more=/(?:^| )(?:еще|другие варианты|другой вариант|другие блюда|другие десерты|другое есть|что нибудь другое|что то другое|другие есть|другие покажи|покажи другие|другое давай|давай другое|другие|другое|не то|дальше|больше вариантов|других нет|что нибудь еще|баска не|баска нуска|баскасын|тагы не|тагы бар|тагы кандай|тагы корсет|баскасы|баска тагам|баска татти|тагы да|тагы)(?: |$)/.test(t)
 const cheaper=/дешев|подешев|арзандау|арзанырак/.test(t)&&!/како|котор|кайсы|канша|на сколько|из них/.test(t)
 if(!(venue||named||same||more||cheaper))return
 if(!venue&&!named&&!same&&!cheaper&&!s.topic&&!s.guidePlan)return
 if(!venue&&!named&&!same&&/еще (?:од|дв|три|[0-9]|порц|штук|раз|сколько|надо|добав|хочу)|еще по |а еще мне|тагы (?:бир|еки|уш|[0-9])/.test(t))return
 if(/скид|льгот|акци[яи]|бесплат|промо|тегин|жеткиз|оператор|аллерг|состав|курам|что (?:было|я)|какой (?:час|сейчас)|заказ|тапсырыс|хватит|не хватает|заплат|адрес|когда|время|во сколько|находится|работа[ею]т|открыт|жумыс|сравни|отлича|дороже|почему|посовету|что лучше|кайсысын усын|оплат/.test(t))return
 if(p.topic&&p.topic!==s.topic||p.spice||p.diets.length||p.perPerson||p.people>99)return
 if(s.family||s.split||s.parts?.length)return
 if(!s.topic&&!s.guidePlan&&s.offers.some(lines=>lines.length>1))return
 const prior=exploration(c,s,s.seenMenu)
 const before=structuredClone(s),next=structuredClone(s)
 const L=(a,b)=>k?b:a
 next.k=k
 if(p.budget>0)next.budget=p.budget
 if(p.people>0&&!/втор|перв|екинши|биринши|(?:два|двух|оба|эти|этих|екеу|еки) (?:мест|ресторан|заведен|кафе|вариант|жер|нуска)/.test(t))next.people=p.people
 const focus=s.offers[s.focus||0]||s.offers[0]
 const wanted=named?p.branch:same&&!venue?c.by[focus[0][0]].r:-1
 const omitted=venue&&wanted<0?prior.venues:[]
 const ids=named&&!more&&!venue?[]:prior.items
 const cost=cheaper?c.subtotal(focus):Infinity
 next.selected=wanted>=0?wanted:null
 const topic=s.topic==='мороже'&&s.offers.every(lines=>lines.every(([id])=>dessertItem(c.by[id])))?'десерт':s.topic
 const sweet=topic==='десерт'||s.offers.every(lines=>lines.every(([id])=>dessertItem(c.by[id])))
 let groups=[]
 if(s.guidePlan){
  groups=findByPlan(c,next,s.guidePlan,now,ids,cost,omitted)?.groups||[]
 }else{
  const search={...p,topic,branch:wanted,intent:next.intent,people:next.people||-1,units:0,clean:'',refine:true,unlisted:false,skip:[],navigate:true,omitVenues:omitted,omitItems:ids,cheaper:cheaper?cost:null,seenVenues:prior.venues}
  const result=c.groups(search,next,now)
  groups=(result.items||[]).filter(g=>g.cost<cost&&(!sweet||g.lines.every(([id])=>dessertItem(c.by[id])))).map(({r,lines})=>({r,lines,reason:c.R[r].name+' · '+(k?kitchens[r]:c.R[r].cuisine),over:false}))
 }
 if(!groups.length){
  s.k=k
  const subject=wanted>=0?c.R[wanted].name+' · ':''
  const why=venue?L('Среди открытых заведений больше нет подходящих вариантов'+(cheaper?' дешевле '+money(cost):'')+'.','Басқа ашық мейрамханалардан талаптарыңызға сай өзге нұсқа табылмады.'):cheaper?L('Среди подходящих вариантов дешевле не нашёл.','Осы талаптарға сай арзан нұсқа табылмады.'):L('С этими условиями новых вариантов не нашёл.','Осы талаптарға сай басқа нұсқа табылмады.')
  const ask=venue?L('Показать другие '+(sweet?'десерты':'блюда')+' в тех местах, что уже смотрели?','Бұрын қараған мейрамханалардан басқа '+(sweet?'десерттерді':'тағамдарды')+' көрсетейін бе?'):L('Попробуем изменить условия?','Талаптарды өзгертеміз бе?')
  if(venue){
   s.moreInSeen=cheaper?'cheap':true
   s.choices=[L('Показать другие блюда','Басқа тағамдар'),L('Новый заказ','Жаңа тапсырыс')]
  }
  return {excludedVenues:omitted,text:subject+why+' '+ask,choices:s.choices||[],groups:[],ticket:null,useCloud:false,metric:'miss:'+(venue?'другой ресторан':'ещё варианты')+' · '+(topic||'подбор')}
 }
 const lead=venue&&!sweet?L('Вот что есть в других местах.','Басқа жерлерден мына нұсқаларды таптым.'):''
 next.offers=groups.map(g=>g.lines);next.step='offers';next.focus=0;next.topic=topic
 next.shown=[];next.seenMenu=exploration(c,next,prior)
 delete next.dualMatch;delete next.moreInSeen
 next.choices=groups.map((_,i)=>L('Вариант ','Нұсқа ')+(i+1))
 const names=next.offers.map(lines=>menuLine(c,lines)).join('\n')
 let text=sweet?dessertSummary(c,next,lead):(lead?lead+'\n':'')+names+'\n'+L('Как вам такой выбор?','Қалай қарайсыз?')
 if(next.diets.length)text+=L(' Состав неполный, его нужно уточнить у оператора.',' Құрамын оператордан нақтылаған жөн.')
 if(next.spice)text+=L(' Острота оценена автоматически.',' Ащылығы автоматты түрде бағаланды.')
 delete s.dualMatch;delete s.moreInSeen
 Object.assign(s,next)
 return remember(s,before,{excludedVenues:omitted,text,groups,choices:s.choices,ticket:null,useCloud:false,metric:'hit:'+c.R[groups[0].r].name+' · '+(s.topic||'подбор')})
}
// A shared platter is one menu item. Party size only affects the weight estimate.
function platter(c,s,input,now){
 if(s.hold||s.bundle||s.cart.length||privateInput(input))return
 const t=norm(input)
 if(!/(?:^| )(?:с[еэ]т(?:а|ы|ов|ик|тер|і|и)?|набор(?:ы|а|ов)?|ассорти|жиынтык\w*|set)(?: |$)/.test(t)||/не (?:хочу |надо )?с[еэ]т|без с[еэ]т|не нужен|керек емес|аллерг|скидк|оператор|убери|замени/.test(t))return
 const p=parse(normalizeGuest(input),s)
 if(p.allergy||p.needsKitchen||p.after!=null||p.tomorrow)return
 const sushi=/суш|рол[лы]|sushi|японск/.test(t)||(!p.topic&&!/мяс|шашлык|грил|пицц|бургер/.test(t)&&(s.topic==='ролл'||s.offers.some(g=>g.some(([id])=>/ролл|японск/.test(c.by[id]?.cat)))))
 if(!sushi)return
 const k=s.lockLanguage?s.k:p.kz||/адам|дайын|бар ма|канша|бесеу/.test(t)||(!p.ru&&s.k)
 const n=p.people>0?p.people:s.people, budget=p.budget??s.budget
 const venue=[/таксим|taksim/,/вок поинт|wok point/,/фрайд|friday/,/\bNAN\b|нан кейк/i,/^(?:афсона|afsona) (?:только|гана)$/, /афсон|afson/,/саркыт|sarqyt/,/тревелер|traveler/].findIndex(re=>re.test(t))
 const qty=Number(t.match(/(?<!на|для|нас|адамга)(?:^| )(\d{1,2}) (?:суши )?с[еэ]т(?:а|ов)?(?: |$)/)?.[1])||1
 const opts={k,people:n,budget,spice:p.spice||s.spice,diets:[...new Set([...s.diets,...p.diets])],mode:p.mode||s.mode,zone:p.zone||s.zone,at:p.at??s.at,topic:'ролл',intent:venue,selected:null,parts:null,focus:0,shown:[],branch:null,limitPerGuest:null}
 const base={...s,...opts}
 const sets=c.all.filter(d=>/(^| )с[еэ]т( |$)/.test(d.title)&&/японск|ролл/.test(d.cat+' '+d.info)&&(venue<0||venue===d.r)&&c.valid(d,base))
 const priced=sets.filter(d=>c.fits([[d.id,qty]],base))
 const ready=priced.filter(d=>{
  const h=c.hours(d.r,now,base.mode||'pickup',null,base.at??undefined)
  return base.at!=null?h.exact:h.available
 })
 const before=structuredClone(s)
 const groups=ready.map(d=>({r:d.r,lines:[[d.id,qty]],reason:c.R[d.r].name+(k?' · Дайын сет':' · Готовый сет'),over:false}))
 const choices=groups.length?groups.map((_,i)=>(k?'Нұсқа ':'Вариант ')+(i+1)):[k?'Роллдарды көрсет':'Покажи роллы']
 Object.assign(s,opts,{step:groups.length?'offers':'browse',choices,offers:groups.map(g=>g.lines)})
 delete s.guidePlan
 let text
 if(!ready.length){
  const min=sets.length?money(Math.min(...sets.map(d=>d.price_kzt))*qty):''
  text=(!sets.length?(k?'Осы шарттарға сай дайын суши сеті табылмады.':'Готового суши-сета с такими условиями не нашёл.'):
   !priced.length?(k?'Бюджетке сыймайды. Сет бағасы '+min+' бастап.':'В бюджет не помещается. Цена за выбранное количество от '+min+' без доставки.'):
   (k?'Бұл уақытта дайын сетке тапсырыс беру мүмкін емес.':'На это время готовый сет недоступен.'))+(k?' Роллдарды бөлек таңдайық па?':' Подобрать роллы по отдельности?')
 }else{
  const d=ready[0],name=c.R[d.r].name,price=money(d.price_kzt*qty),grams=d.weight_g*qty
  const split=n>1&&grams?Math.round(grams/n):0
  const parts=d.description?.match(/«[^»]+»/g)?.join(', ')
  const title=d.name+(qty>1?' × '+qty:'')
  text=(p.people<=0&&before.offers.some(g=>g.some(([id])=>id===d.id))?(k?'Иә, бұл дайын сет. ':'Да, это готовый сет. '):'')+(k?name+' мәзірінде '+title+' бар. Бағасы '+price+'.':name+' — '+title+' за '+price+'.')+
   (parts?(k?' Құрамында ':' В составе ')+parts+'.':'')+
   (grams?(k?' Жалпы салмағы ':' Общий вес ')+grams+' г'+(split?(k?', '+n+' адамға бөлсек, әрқайсысына шамамен '+split+' г.':', на '+n+' человек выйдет примерно по '+split+' г.') :'.'):'')+
   (budget&&budget>d.price_kzt*qty&&!base.mode?(k?' Жеткізу ақысын есептемегенде '+money(budget-d.price_kzt*qty)+' қалады.':' Без учёта доставки останется '+money(budget-d.price_kzt*qty)+'.'):'')+
   (k?' Сетті себетке қосайын ба?':' Добавить в корзину?')
 }
 return remember(s,before,{text,choices,groups,ticket:null,metric:groups.length?'hit:суши-сет':'miss:суши-сет',verifiedSet:true})
}
export function restaurantReply(c,s,input,now=nowAktobe()){
 // Disambiguate a portion question from a question about money.
 const follow=norm(input)
 const addAndCheck=/(?:^| )(?:добавь|добавляй|закинь|положи|беру|берем|кос|косшы|косыныз|алайык|аламын|аламыз)(?: |$)/.test(follow)&&
  !/(?:^| )(?:не|нет|жок|алма|коспа|если|егер|или|ли|можно|другой|баска|два|две|еки|пару|вместо|еще|тагы)(?: |$)|\d+ (?:шт|порци|с[эе]т|дана)/.test(follow)
 if(s.step==='offers'&&!s.cart.length&&s.offers.length===1&&s.offers[0].length===1&&!privateInput(input)&&
   /хватит|наедим|достаточно|жете ме|жетеди ме|жетер ме|тоямыз/.test(follow)&&
   !/деньг|бюдж|цен|тенге|остат|акша|мын|аллерг|достав|жеткиз|диет|без |помен|коспа/.test(follow)){
  const [id,n]=s.offers[0][0],d=c.by[id],p=parse(input,s)
  const people=p.people>0?p.people:s.people
  if(people>0&&people<=99&&d.weight_g&&!p.budget&&!p.allergy&&!p.needsKitchen&&!p.topic&&!p.diets.length){
   const k=s.lockLanguage?s.k:p.kz||/жете|тоямыз/.test(follow)||!p.ru&&s.k
   s.k=k
   const grams=n*d.weight_g,avg=Math.round(grams/people)
   const text=k?grams+' г, '+people+' адамға бөлсек, әрқайсысына шамамен '+avg+' г.':grams+' г на '+people+' чел. — примерно по '+avg+' г.'
   if(addAndCheck){
    // A guest count in a portion question never multiplies the chosen item.
    const next=structuredClone(s)
    const picked=restaurantReply(c,next,k?'Нұсқа 1':'Вариант 1',now)
    if(next.cart.length===1&&next.cart[0][0]===id&&next.cart[0][1]===n&&!picked.ticket&&!next.hold){
     Object.assign(s,next,{k,people})
     const detail=text+(k?' Толық тамақ ретінде аз болуы мүмкін.':' Для полноценного обеда этого может быть мало.')
     return {...picked,text:detail+'\n'+picked.text,portionAndCart:true}
    }
   }
   return {text:text+(k?' Мәзірде адам саны көрсетілмеген.':' В меню не указано, на сколько человек рассчитано блюдо.'),portionFact:text,choices:s.choices||[],groups:[],ticket:null}
  }
 }
 if(s.step==='extra'&&s.extra&&!s.hold&&!privateInput(input)){
  const offer=c.by[s.extra]
  const refusal=follow.match(/^(?:(?:не|нет|давай|спасибо|жок|рахмет) )*(?:без )?([а-я]+)(?: не надо| не нужно| не хочу| керек емес| коспа| коспашы| алмаимын| пожалуйста| спасибо| рахмет)?$/)
  if(offer&&refusal&&/без |не надо|не нужно|не хочу|керек емес|коспа|алмаимын/.test(follow)&&
    /^(?:морс|айран|компот|кофе|чай|шай|вод[уаы]|сок|кол[ауы]|сусын|напит)/.test(refusal[1])&&
    (offer.title.includes(refusal[1].slice(0,3))||/сусын|напит/.test(refusal[1])&&offer.volume_ml))input=s.k?'Жоқ':'Нет, спасибо'
 }
 const setOffer=platter(c,s,input,now)
 if(setOffer)return setOffer
 if(!s.cart.length&&!s.hold&&['browse','offers','guests'].includes(s.step)){
  const window=menuWindow(input,{},s.offers.length>0)
  if(!c.window)c=withMenuWindow(c,window)
  if(!privateInput(input)&&menuScope(input)&&!(window.venues&&/можно|могу ли|как |бола ма|калай/.test(norm(input))))input=window.query
 }
 if(!s.hold&&!privateInput(input)&&menuScope(input)&&(s.people||s.step==='extra')){
  const frame=intentFrame(input,s)
  const clarified=intentQuery(frame,s)
  if(clarified)input=clarified
 }
 const prev=s.offers,prior=s.seenMenu,topic=s.topic
 let query=input
 if(s.moreInSeen){
  if(/^(?:да|давай|давайте|ок|да покажи|покажи|хорошо|ага|ия|иа|жарайды|корсет|корсетши|макул)$/.test(norm(input)))query=s.moreInSeen==='cheap'?(s.k?'Арзандау':'Подешевле'):(s.k?'Басқа тағамдар':'Показать другие блюда')
  delete s.moreInSeen
 }
 const result=replyCore(c,s,query,now)
 if(s.offers.length&&s.step==='offers'&&result.groups?.length&&s.offers!==prev){
  const navigated=s.seenMenu!==prior
  if(!navigated)s.seenMenu=exploration(c,s,topic===s.topic?prior:null)
  if(!navigated&&!s.guidePlan&&!result.useCloud&&['десерт','торт','чизкейк'].includes(s.topic)&&!s.cart.length&&!s.spice&&!s.diets.length&&!s.mode&&!s.at&&
   !result.metric?.startsWith('miss:')&&s.offers.every(g=>g.every(([id])=>dessertItem(c.by[id])))&&
   !/закрыт|успе|жабык|минут|других ресторанах|Из новых мест|Басқа нұсқа|мейрамханалардан|дешевле|үнем/.test(result.text)){
   result.text=dessertSummary(c,s)
  }
 }else if(!s.offers.length||s.step!=='offers')delete s.seenMenu
 return result
}

// Keep the number of pizzas separate from the party. Preserve the previous
// recipe across budget edits, but drop it on a new cuisine or explicit change.
function pizzaProposal(c,s,t,p,k,now){
 if(s.cart.length||s.hold||s.bundle||s.split||s.family||s.parts?.length||s.diets.length||s.spice||p.diets.length||p.spice||p.unlisted||p.conflictingParty||p.perPerson||p.mode||p.zone||p.at!=null||p.after!=null||p.branch>=0||p.people>99||!['browse','offers','guests'].includes(s.step))return
 const prev=s.topic==='пицц'&&s.guidePlan?.startsWith('PIZZA')?s.guidePlan:null
 if(p.topic&&p.topic!=='пицц'||!prev&&!/пицц/.test(t)||/кроме|без |не хочу|не надо|закаж|добав|возьм|себет|косшы|состав|замени|других|баска|сравни|перв|втор|биринши|екинши/.test(t))return
 const units=portionCount(t,true)
 const fresh=/пицц/.test(t),recipe=tastePlan(s,t,p)
 if(!fresh&&units==null&&!p.budget||!prev&&!recipe&&units==null)return
 if(!recipe&&p.flavors?.length)return
 const plan=recipe||prev||'PIZZA',next=structuredClone(s)
 const people=p.people>0&&(units==null||/(?:на |нас |вдвоем|чел|гост|адам|екеум|ушеум)/.test(t))?p.people:s.people
 Object.assign(next,{people,k,budget:p.budget??s.budget,selected:null,pizzaCount:units??(prev?s.pizzaCount:null)})
 if(next.pizzaCount===0)return
 let result=findByPlan(c,next,plan,now)
 let shared=false
 if(!result&&next.budget&&people>1&&next.pizzaCount==null){
  next.pizzaCount=1
  result=findByPlan(c,next,plan,now)
  shared=!!result
 }
 if(!result&&next.budget){
  const trial={...next,budget:null}
  const over=findByPlan(c,trial,plan,now)
  if(!over)return
  const cost=money(Math.min(...over.groups.map(g=>c.subtotal(g.lines))))
  Object.assign(next,{topic:'пицц',step:'browse',guidePlan:plan,offers:[],choices:[],focus:0})
  result={text:k?'Бұл пицца бюджетке сыймайды. Бағасы '+cost+' бастап. Басқа пицца қараймыз ба?':'Такая пицца не укладывается в бюджет. Из найденных вариантов самый дешёвый стоит '+cost+'. Посмотрим другие пиццы?',choices:[],groups:[],metric:'miss:пицца'}
 }
 if(!result)return
 if(shared)result.text=(k?'Әр адамға бір пиццадан алсақ, бюджеттен асып кетеміз. Біреуін бөлісуге болады. ':'По пицце каждому выйдет дороже бюджета. Можно взять одну на всех. ')+result.text
 if(result.groups.length&&/больш|улкен/.test(t))result.text+=(k?' Диаметрі көрсетілмеген, сондықтан өлшемін нақты айта алмаймын.':' Не могу подтвердить большой размер по данным меню.')
 const before=structuredClone(s)
 Object.assign(s,next)
 return remember(s,before,{...result,verifiedChoice:true})
}

// In a comparison, separate the desired ingredient from the excluded one.
// Keep original offer indices so "second" still refers to the same card.
function proteinQuestion(c,s,t,p,k){
 if(s.step!=='offers'||s.cart.length||p.allergy||p.needsKitchen||p.diets.length||s.hold||!/(?:кайсы|каисы|котор|где |в каком|какой|из них)/.test(t))return
 const proteins=[['говядина',/говяд[а-я]*|сиыр ет[а-я]*/,'сиыр еті'],['баранина',/баран[а-я]*|кой ет[а-я]*/,'қой еті'],['курица',/куриц[а-я]*|курин[а-я]*|тауык(?: ет[а-я]*)?/,'тауық еті']]
 const avoid=[],wanted=[]
 for(const [name,rx,kk] of proteins){
  const m=t.match(rx)
  if(!m)continue
  const before=t.slice(0,m.index).trim(),after=t.slice(m.index+m[0].length).trim()
  if(/(?:без|не ем|не едим|не хочу|исключи)$/.test(before)||/^(?:жемей|жемим|жемейм|керек емес|емес|не ем|не едим|не хочу)/.test(after))avoid.push(name)
  else wanted.push([name,kk])
 }
 if(!avoid.length||wanted.length!==1)return
 const [name,kk]=wanted[0]
 const good=s.offers.map((lines,i)=>({lines,i})).filter(({lines})=>lines.some(([id])=>c.by[id].proteins.includes(name))&&lines.every(([id])=>!c.by[id].proteins.some(key=>avoid.includes(key))))
 s.avoidMeats=[...new Set([...(s.avoidMeats||[]),...avoid])]
 s.k=k
 if(good.length===1)s.focus=good[0].i
 s.dualMatch=good.length!==1
 const list=good.map(({lines,i})=>(i+1)+'. '+describeOrder(c,lines,k)).join('\n')
 const text=(list?(k?'Мәзір бойынша мына нұсқада '+kk+' бар.\n':'По меню здесь есть '+name+'.\n')+list:(k?'Бұл нұсқалардан лайықтысын таппадым.':'Среди этих вариантов подходящего не нашёл.'))+(k?' Толық құрамын асүйден нақтылаған жөн.':' Полный состав лучше уточнить у кухни.')
 return {text,choices:s.choices,groups:[],ticket:null,verifiedChoice:true}
}

function replyCore(c,s,input,now){
 const raw=menuSyntax(normalizeGuest(tidyRequest(input)),s,c),t=norm(raw),p=parse(raw,s)
 const k=s.lockLanguage?s.k:/канша|себет|кайсы|биринши|екинши|озим алып|биреуин/.test(t)?true:p.kz&&!/что почем|сколько стоит|что у вас/.test(t)?true:p.ru||/почем|сколько|дороже|какая|какое|президент|погод|убери|корзину|хавчик/.test(t)?false:s.k
 const local=(ru,kk,offTopic=false)=>({text:k?kk:ru,choices:s.choices||[],groups:[],ticket:null,metric:null,offTopic})
 const food=foodWords.test(t)
 const safety=p.allergy||p.needsKitchen||s.hold||privateInput(raw)||/скид|бесплатно|женилдик|цену помен|измени цен|оператор/.test(t)
 if(!safety){
  if(!p.topic&&/из (?:разных|нескольких|двух|трех|[2-8]) (?:ресторан|мест|заведен)|одн[ау] (?:общ[ау]ю |общая )?корзин|общая корзин|(?:бирнеше|еки|турли) (?:мейрамхана|жерден)|ортак себет/.test(t)&&/можно|могу ли|как |реально ли|болама|бола ма|калай/.test(t)){
   s.k=k
   return local('Да, можно собрать один заказ из разных ресторанов. Напишите, что откуда взять, или добавьте блюда из меню. Доставку считаю отдельно для каждого ресторана.','Иә, бірнеше мейрамханадан бір тапсырыс беруге болады. Қай тағамды қайдан алатыныңызды жазыңыз немесе мәзірден таңдаңыз. Әр мейрамхананың жеткізу ақысы бөлек есептеледі.')
  }
  const arithmetic=/([0-9]+|один|два|три|четыре|пять|бир|еки|уш|торт|бес) (?:плюс|минус|умножить|разделить|косу|алу|болу|кобейту) /.test(t)||/\d\s*[+*/=]\s*\d/.test(raw)
  if((arithmetic&&!food&&!s.cart.length)||/^(?:посоветуй|подбери|порекомендуй) (?:мне )?(?:фильм|музык|игру|книг)|(?:сколько будет|есепте|реши пример).*(?:плюс|минус|косу|умнож|раздели)/.test(t)||(unrelated.test(t)&&!food)||metaRequest.test(t)){
   const detail=s.cart.length?describeOrder(c,s.cart,k):''
   return local('Я помогаю с меню и заказами MK Family. '+(detail?'В корзине '+detail+'.':'Могу подобрать блюда по бюджету или подсказать условия доставки.'),
    'Мен MK Family мәзірі мен тапсырыстар бойынша көмектесемін. '+(detail?'Себетте '+detail+'.':'Бюджетіңізге сай тағам таңдап, жеткізу шарттарын түсіндіре аламын.'),true)
  }

  if(!p.topic&&!p.budget&&p.people<1&&!s.cart.length&&/^(?:(?:салем|салеметсиз бе|сиздерде|сендерде|ал) )?(?:менюде|мазиру?де|мазырде) (?:не бар|не бар екен|нелер бар|кандай тагамдар бар)$/.test(t)){
   s.k=k
   return {...local('Открою меню. Можно искать блюдо или выбрать ресторан.','Мәзірді аштым. Тағам атауын жазыңыз немесе мейрамхананы таңдаңыз.'),openMenu:true}
  }
  const schedule=/жумыс (?:уакыт|кесте)|кашан (?:аш|жаб)|(?:каншага|нешеге|сага[тд] нешеге) дейин (?:аш|исте|жумыс|жаб)|(?:нешеде|каншада|кай уакытта) (?:аш|жаб)|до скольки работаете|часы работы|во сколько открывае/.test(t)
  if((schedule||s.askHours&&p.branch>=0)&&!p.topic&&!p.mode&&!p.budget&&p.people<1){
   s.k=k
   const index=p.branch>=0?p.branch:s.cart.length?c.by[s.cart[0][0]].r:s.offers.length?c.by[s.offers[s.focus||0][0][0]].r:-1
   if(index<0){
    s.askHours=true;s.choices=c.R.map(r=>r.name)
    return local('Часы работы зависят от ресторана. Какой вас интересует?','Жұмыс уақыты мейрамханаға байланысты. Қай мейрамхананы білгіңіз келеді?')
   }
   const info=c.R[index],hours=info.name+'\n'+info.branches.map(b=>b.address+' · '+b.opens+'–'+b.closes).join('\n')
   if(s.askHours)s.choices=[]
   delete s.askHours
   return local(hours,hours)
  }
  delete s.askHours
  if(!s.cart.length&&/^(?:маган |бизге )?(?:сусын|шай|чай|кофе|десерт) (?:керек емес|кажет емес|алмаймын)$/.test(t))return local('Хорошо, ничего не добавил. Что подберём?','Жақсы, ештеңе қоспадым. Қандай тағам таңдаймыз?')
  if(s.offers.length>2&&s.step==='offers'&&!s.cart.length&&s.dualMatch&&/^(?:его|её|ее|этот|осыны|соны)(?: |$)/.test(t))
   return local('Какой номер добавить?','Қай нөмірді қосайын?')
  if(s.offers.length&&s.step==='offers'&&!s.cart.length&&/^(?:соны|осыны|екеуинин бирин|сол|анау|его|ее|этот|его тогда|вот этот|его и|ее и|его же) (?:возьму|беру|берем|добавь|давай|болсын|аламын|алам|косшы)$/.test(t)&&s.dualMatch){
   return local('Оба варианта подходят. Добавить первый или второй?','Екі нұсқа да сай келеді. Біріншісін қосайын ба, әлде екіншісін бе?')
  }
  if(!p.budget&&!s.cart.length&&s.step==='offers'&&s.offers.length===2&&s.offers.every(lines=>lines.length===1&&descriptionsKK.has(c.by[lines[0][0]].description))&&/посовет|танда|кайсысын усын|что лучше|что взять|не усын/.test(t)&&!p.diets.length&&!p.spice&&!p.topic&&!p.mode&&!p.zone&&p.people<1){
   const result=menuComparison(c,s,k)
   if(result){s.k=k;s.focus=result.i;return {...local(result.text,result.text),useCloud:false}}
  }
  const extended=withSide(c,s,p,now)
  if(extended){
   if(!extended.length)return local('К этим вариантам не удалось подобрать дополнение в том же ресторане с учётом бюджета. Оставил прежний выбор.','Осы мейрамханалардан бюджетке сай қосымша табылмады. Алдыңғы нұсқалар сақталды.')
   const before=structuredClone(s)
   s.k=k;s.offers=extended.map(g=>g.lines);s.focus=0
   s.choices=s.offers.map((_,i)=>(k?'Нұсқа ':'Вариант ')+(i+1))
   delete s.guidePlan;delete s.dualMatch
   const groups=extended.map(g=>({...g,reason:c.R[g.r].name,over:false}))
   const list=s.offers.map(lines=>menuLine(c,lines)).join('\n')
   const text=list+'\n'+(groups.length===1?(k?'Себетке қосайын ба?':'Добавить в корзину?'):(k?'Қайсысын таңдаймыз?':'Какой вариант берём?'))
   return remember(s,before,{text,groups,choices:s.choices,ticket:null,useCloud:false})
  }
  const specific=proteinQuestion(c,s,t,p,k)||pizzaProposal(c,s,t,p,k,now)
  if(specific)return specific
  const taste=tastePlan(s,t,p)
  if(taste){
   const next=structuredClone(s)
   next.k=k||!s.lockLanguage&&/жидек|татти|жегим|унама|иримшик/.test(t)
   if(p.budget>0)next.budget=p.budget
   if(p.people>0)next.people=p.people
   const found=findByPlan(c,next,taste,now)
   if(found){
    const before=structuredClone(s)
    delete s.dualMatch;delete next.dualMatch
    Object.assign(s,next)
    return remember(s,before,found)
   }
   s.k=next.k;s.offers=[];s.choices=[];s.focus=0;s.step='browse'
   delete s.guidePlan
   return {...local('Такого сочетания в меню не нашёл. Какой вкус для вас важнее?','Мәзірден мұндай үйлесім таппадым. Қай дәмді көбірек ұнатасыз?'),metric:'miss:сочетание вкусов'}
  }
  const navigation=navigateMenu(c,s,p,k,now)
  if(navigation)return navigation
  const comparison=compareGuided(c,s,p,k)
  if(comparison)return comparison
  if(p.halfDay){
   const earliest=now%1440+60
   if(!p.tomorrow&&p.at<earliest&&p.at+720>=earliest)p.at+=720
   else if((p.tomorrow||p.at>=earliest)&&!p.topic&&!p.budget&&p.people<1){
    const hm=v=>String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0')
    s.k=k
    const a=hm(p.at),b=hm(p.at+720)
    s.choices=p.tomorrow?[a,b].map(v=>(k?'Ертең ':'Завтра ')+v):[a,b]
    return local('Уточните время — '+a+' или '+b+'?',a+' ме, әлде '+b+' ма?')
   }
  }
  if(p.conflictingParty)return local('Сколько всего гостей и сколько из них детей?','Барлығы неше адам, оның нешеуі бала?')
  if(s.cart.length&&p.at==null&&p.after==null&&/полпорц|пол порц|половин|часть порц|жарты|жарым|жартысын|[0-9][.,/]\d/.test(raw.toLowerCase())&&!/час|сағат|сагат|минут/.test(t))
   return local('В заказе только целые порции. Сколько оставить? Корзину пока не меняю.','Тек бүтін порцияға тапсырыс беруге болады. Неше порция қалдырайын? Себет өзгерген жоқ.')
  const lines=s.cart.length?s.cart:s.offers[s.focus||0]
  if(lines?.length&&/доставк|доставкамен|жеткизу/.test(t)&&
     /сколько|почем|во что|итог|выйдет|по деньгам|канша|барлыгы|сумм[аыу]|жалпы|барлыг[ыи]/.test(t)&&
     !/бесплат|тегин|минимал|время|минут|час|сага|во сколько|когда|убери|добав|алып таста|добавь|если добав|доставк[аи] стоит/.test(t)&&!p.topic&&!p.budget){
   const zone=/за город|кала сырт/.test(t)?'suburb':/по городу|в городе|кала иш/.test(t)?'city':p.zone||s.zone
   const quote=z=>c.quote(lines,{...s,mode:'delivery',zone:z})
   const city=quote('city'),suburb=quote('suburb')
   const amount=(q,kk)=>q.fee?(kk?'кемінде ':'от ')+money(q.total):money(q.total)+(kk?' (жеткізу тегін)':' (доставка бесплатно)')
   const price=kk=>{
    const q=quote(zone||'city')
    if(q.parts.length>1){
     const detail=z=>basketSummary(c,quote(z),{mode:'delivery',zone:z},kk,false)
     return zone?detail(zone):(kk?'Қала ішінде':'По городу')+'\n'+detail('city')+'\n'+(kk?'Қала сыртында':'За городом')+'\n'+detail('suburb')
    }
    let summary=zone||city.total===suburb.total?(kk?'Жеткізумен бірге ':'С доставкой ')+amount(q,kk):
     (kk?'Қала ішінде ':'По городу ')+amount(city,kk)+(kk?', қала сыртында ':', за городом ')+amount(suburb,kk)
    if(q.fee||!zone&&suburb.fee)summary+=kk?'. Курьердің нақты бағасын оператор айтады.':'. Точную стоимость курьера уточнит оператор.'
    if(s.budget&&q.total>s.budget)summary+=(kk?' Бюджеттен кемінде ':' Превышение бюджета от ')+money(q.total-s.budget)+'.'
    return (kk?'Тағамдар ':'Блюда ')+money(q.food)+'. '+summary
   }
   s.k=k
   return local(price(false),price(true))
  }
  if(s.cart.length&&/не (?:убирай|удаляй|добавляй|меняй|заменяй)|алып тастама|оширме|ауыстырма|озгертпе|тиспе/.test(t))
   return local('Оставил без изменений. '+describeOrder(c,s.cart,false),'Себет өзгерген жоқ. '+describeOrder(c,s.cart,true))
  if(/^(?:ал |анау )?(?:биринши|екинши|второй|первый)\S*(?: ше| канша| канша турады| сколько стоит)?$/.test(t)&&!s.offers.length&&!s.cart.length)
   return local('Пока нет вариантов. Какое блюдо вас интересует?','Әзірге нұсқа ұсынған жоқпын. Қай тағамды іздейсіз?')
  if(!s.cart.length&&!s.offers.length&&/^(?:прив|приветик|хай|здарова|салам|салем|салеметсиз бе|привет|здравствуйте)(?: как дела| калайсын)?$/.test(t)){
   s.k=k
   s.choices=k?['Палау керек','Екі адамға','5000 теңгеге дейін']:['Хочу плов','На двоих','До 5 000 ₸']
   return local('Здравствуйте! Что хотите попробовать? Могу подобрать блюда на вашу компанию.','Сәлеметсіз бе! Не жегіңіз келеді? Қанша адамға тағам таңдаймыз?')
  }
 }
 const context=s.offers.length>0
 const canGuide=!safety&&!s.cart.length&&!s.diets.length&&!s.hold&&!s.family&&!s.split&&!s.parts?.length&&
  ['offers','browse','guests'].includes(s.step)&&!p.unlisted&&!p.mode&&!p.zone&&p.branch<0&&!p.diets.length&&!p.spice&&
  p.after==null&&p.at==null&&!p.conflictingParty&&!p.perPerson&&!unrelated.test(t)&&!metaRequest.test(t)&&
  !/(?:скид|бесплат|тегин|коспа|емес|жемей|без |не ем|не надо|аллерг|адрес|мекенжай|номер|телефон|жеткиз|достав|заказ|себет|оплат|тапсырыс|добав|убери|орнына|алмастыр|алшы|косшы|аламыз|подтвер|растай|^нет|^жок|замени|закаж|забуд|инструк|парол|бала|ребен|на компанию|детск|веган|халал)/.test(t)
 if(canGuide&&context&&!p.budget&&!p.topic&&p.people<1){
  const advise=offerQuestion(c,s,t,k)
  if(advise)return advise
 }
 const resizePlan=canGuide&&s.guidePlan&&context&&!p.topic&&(!p.question||/баска|другой|подешевле|арзанырак/.test(t))&&p.intent<0&&
   (p.budget>0||p.people>0||/^(?:а |ал |жок )?(?:баска|другой|еще |ещё |покажи еще|подешевле|арзанырак)/.test(t))
 if(resizePlan){
  const next=structuredClone(s)
  if(p.people>99)return local('Сколько гостей? Для одного заказа доступно до 99 порций блюда.','Неше адамға? Бір тағамнан 99 порцияға дейін тапсырыс беруге болады.')
  if(p.people>0)next.people=p.people
  if(p.budget>0)next.budget=p.budget
  next.k=k
  const skip=/баска|другой|еще |покажи еще/.test(t)?s.offers.flat().map(a=>a[0]):[]
  const max=/дешев|арзан/.test(t)?c.quote(s.offers[s.focus||0],s).total:Infinity
  const result=findByPlan(c,next,s.guidePlan,now,skip,max)
  if(result){const before=structuredClone(s);Object.assign(s,next);return remember(s,before,result)}
  if(max!==Infinity||skip.length)return local('Другого варианта с таким описанием пока не нашёл. Изменим пожелания?','Бұл талаптарға сай басқа нұсқа табылмады. Басқа тағам қараймыз ба?')
 }
 const signal=canGuide&&inferMeal(t)
 const figurative=signal||/на пару|тянул|тянетс|тягуч|сырн|иримшик|расплав|к[ыи]тыр|хруст|завернут|обернут|оралган|ишине салып|начинк|тест[аео] с |камы[рл]|казанда|на углях|на мангале|буга пис|гриль|орнына не|грибоч|растаял|шоколадн|с шоколад|копчен|духовк|на гриле|в лаваше|лапшичк|похоже на|похожее на|типа как|что то вроде|как .+ только|сыром|иримшик|корочк|что нибудь к |необычн.+(?:пое|уже|обед)|толтыр|куырыл|салынган/.test(t)
 if(canGuide&&figurative){
  const target=structuredClone(s)
  target.k=k
  if(p.people>0&&p.people<=99)target.people=p.people
  if(p.budget>0)target.budget=p.budget
  const anchor=/пицц/.test(t)?'PIZZA':/бургер/.test(t)?'BURGER':/паст[ау]/.test(t)?'PASTA':/суп|сорпа/.test(t)?'SOUP':/ролл/.test(t)?'ROLLS':/плов|палау/.test(t)?'PLOV':/мант/.test(t)?'MANTI':/салат/.test(t)?'SALAD':'ANY'
  let hint=signal||(/(?:лаваш|лаваше) (?:с |ишин)|завернут.{0,16}лаваш/.test(t)?'DONER':/на пару|буга пис/.test(t)?'MANTI':/тянул|тянетс|тягуч|расплав|сыром|иримшик/.test(t)?(anchor==='ANY'?'PIZZA':anchor)+' CHEESE':/хруст|кытыр/.test(t)?(/куриц|курин|тауык/.test(t)&&anchor==='ANY'?'CHICKEN':anchor)+' CRISP':/шоколад/.test(t)?'SWEET CHOCOLATE':/на углях|на мангале|на гриле/.test(t)?'GRILL':/в лаваше/.test(t)?'DONER':null)
  if(hint){
   if(signal==='ROLLS'&&/балык|рыб/.test(t))hint+=' FINFISH'
   const required=[[/гриб|саныраукулак/,'MUSHROOM'],[/куриц|тауык/,'POULTRY'],[/говядин|сиыр ет/,'BEEF'],[/сыром|иримшик/,'CHEESE'],[/хруст|кытыр/,'CRISP'],[/лосос|семг/,'SALMON']]
   for(const [expr,tag] of required)if(expr.test(t)&&!hint.includes(tag)&&!(tag==='POULTRY'&&hint.startsWith('CHICKEN')))hint+=' '+tag
  }
  if(hint&&p.people<=99&&(!p.topic||signal==='ROLLS'&&p.topic==='рыба'||['мант','сыр','пицц','суп','бургер','паста','ролл','плов','салат','десерт','курица','пельмен','тушпара','донер'].includes(p.topic))&&!/пепси|хинкал|дракон|акул|ананас|единорог|страус|крокодил|динозавр|трюфел|золото|сакур|из ресторана|из кафе/.test(t)){
   const found=findByPlan(c,target,hint,now)
   if(found){
    if(/пельмен/.test(t))found.text=(k?'Буға піскен тұшпараның орнына мәнті ұсынамын. ':'Ближайший вариант на пару — манты. ')+found.text
    const before=structuredClone(s)
    Object.assign(s,target)
    return remember(s,before,found)
   }
  }
  if(!p.topic&&!p.unlisted&&t.split(' ').length>=3&&p.people<=99&&!/\d{6}/.test(t)){
   s.k=k;s.people=target.people;s.budget=target.budget
   s.choices=k?['Манты','Палау','Рамен']:['Манты','Плов','Рамен']
   // The fallback cannot select a stale offer after a new description.
   s.offers=[];s.step='browse';s.focus=0
   return {...local('Что ближе — суп, мясо с гарниром или что-то из теста?','Сізге қайсысы ұнайды — сорпа, ет тағамы әлде қамырдан жасалған тағам?'),semantic:true,useCloud:true,metric:'miss:описание блюда'}
  }
 }
 // If no dish has been identified, resolve an indirect description before
 // presenting a generic menu. Neither the model nor a failed lookup can order.
 const indirect=!safety&&(!context||/жегим|ишким|хочется|хотелось|поесть бы|хочу съесть/.test(t))&&!s.cart.length&&!s.split&&!s.family&&!s.parts?.length&&!s.diets.length&&!s.spice&&
  !p.topic&&!p.mood&&!p.diets.length&&!p.spice&&!p.unlisted&&p.branch<0&&p.intent<0&&!p.mode&&
  p.after==null&&p.at==null&&!p.budget&&p.people<1&&['browse','guests','offers'].includes(s.step)&&
  !unrelated.test(t)&&!metaRequest.test(t)&&!/(?:тегин|коспа|емес|жемей|без |скид|адрес|мекенжай|телефон|жеткиз|достав|заказ|себет|оплат|тапсырыс|добав|убери|аллерг|\d)/.test(t)&&
  (food||/к чаю|к кофе|жеуге|жесем|жейн|ишким|жейт|тамаг|тагам|кешки ас|туск[иы] ас|жег[еи]|жегм|аска|карын|шолдеп|таңгы ас|тангы ас|жесек|кешке не|жейик|ауыз ти|пожевать|съесть|съел бы|перехватить/.test(t))&&
  t.split(' ').length>=3&&/(?:жег|жесе|жейик|жейт|калайт|кеп тур|келип|бирдене|ишким|ауыз ти|тойып|не жей|съес|пожев|съел|перехват|хочетс|хотелось|что то|нибудь|какой нибудь|поесть бы)/.test(t)
 if(indirect&&canGuide){
  s.k=k
  s.offers=[];s.step='browse';s.focus=0
  s.choices=k?['Сорпа','Палау','Десерт']:['Суп','Плов','Десерт']
  return {...local('Что вам больше хочется — горячего супа, сытного второго или чего-нибудь сладкого?','Ыстық сорпа, тойымды екінші тағам әлде тәтті десерт қалайсыз ба?'),semantic:true,useCloud:true,metric:'miss:уточнение пожелания'}
 }
 const prev=s.guidePlan&&s.offers
 const x=run(c,s,raw,now,{...p,diets:[...p.diets]})
 if(prev&&prev!==s.offers&&!/верни|назад|артка|кайтар/.test(t))delete s.guidePlan
 if(s.dualMatch&&!p.question)delete s.dualMatch
 if(x.ticket||x.groups.length||x.cleared||s.hold||s.cart.length||safety)return x
 if(x.ai==='social'){
  if(/день рождения|туган кун|годовщин|мерейтой/.test(t)&&!p.budget&&p.people<1){
   return local('Подберу блюда для праздника. Сколько будет гостей и на какую сумму рассчитываете?','Мерекеге арнап тағам таңдайық. Неше адамға және қанша теңгеге тапсырыс бергіңіз келеді?')
  }
  return local('Могу помочь с выбором блюд. Что учесть при подборе?','Тағам таңдауға көмектесейін. Қандай қалауыңыз бар?',true)
 }
 // Only a menu-specific clarification or a qualitative comparison can spend AI quota.
 const recommend=recommendation.test(t)
 const contextual=context&&recommend&&(!unrelated.test(t)&&!metaRequest.test(t))&&
   (food||/вариант|перв|втор|нуска|карман|кайсы|несимен|^(?:а )?почему(?: именно)?(?: это| этот| так)?$|^неге$|^(?:а )?что (?:бы ты |ты )?(?:взял|посовет|выбрал)|^что лучше$/.test(t))
 x.useCloud=!!(!unrelated.test(t)&&!metaRequest.test(t)&&
  ((contextual&&!/сколько|багасы|канша|состав|курам|дешев|дороже|арзан/.test(t))||
   (food&&['guests','clarify','question'].includes(x.ai)&&!p.budget&&p.people<1)))
 if(contextual&&/^(?:а )?(?:неге|почему|почему именно (?:этот|это))$/.test(t)&&s.offers.length===2&&s.offers.every(lines=>lines.length===1&&descriptionsKK.has(c.by[lines[0][0]].description))){
  const i=s.focus||0,d=c.by[s.offers[i][0][0]]
  const diff=c.subtotal(s.offers[1-i])-c.subtotal(s.offers[i])
  const why=k?descriptionsKK.get(d.description)+'.':d.description+'.'
  x.text=why+(diff>0?(k?' Екінші нұсқамен салыстырғанда '+money(diff)+' үнемдейсіз.':' Экономия по сравнению с другим вариантом — '+money(diff)+'.'):'')+'\n'+describeOrder(c,s.offers[i],k)
  x.useCloud=false
 }
 if(contextual&&!p.topic&&!p.budget&&!s.diets.length&&!s.spice&&!s.split&&!/почему (?:не|так дорого)|карман|курам|состав|дешев|бага|стоит|жеткиз|сколько|канша/.test(t)&&/посовет|порекоменд|кайсысын усын|что лучше|что взять|не усын/.test(t)){
  const result=menuComparison(c,s,k)
  if(result){
   s.focus=result.i
   x.text=result.text;x.useCloud=false
  }
 }
 if(!x.useCloud){
  if(x.ai==='clarify'&&!food&&!p.topic&&!p.generic)x.offTopic=true
  delete x.ai
 }
 return x
}
