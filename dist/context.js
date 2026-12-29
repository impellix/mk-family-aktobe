import {numberRoles} from './meaning.js'
import {quantity} from './language.js'
import {parse,norm} from './nlu.js'
import {money,clock} from './catalog.js'
import {describeOrder} from './dialog.js'

export const dietNames=[
 ['без лука','без молочного','без мяса','детское меню','без рыбы и морепродуктов','без курицы','без говядины'],
 ['пиязсыз','сүт өнімдерінсіз','етсіз','балалар мәзірі','балық пен теңіз өнімдерінсіз','тауық етінсіз','сиыр етінсіз']
]
export function preferences(s){
 const k=s.k,L=(r,q)=>k?q:r
 const details=[s.people?s.people+L(' чел.',' адамға'):null,s.budget!=null?L('до ','шегі ')+money(s.budget):null,
 s.spice==='mild'?L('без острого','ащы емес'):s.spice==='hot'?L('острое','ащы'):null,
 ...s.diets.map(i=>dietNames[+k][i]),s.mode==='pickup'?L('самовывоз','өзім аламын'):s.mode==='delivery'?L('доставка','жеткізу'):null,
 s.zone==='city'?L('по городу','қала ішінде'):s.zone==='suburb'?L('за город','қала сыртында'):null,s.at?clock(s.at):null]
 return details.filter(Boolean).join(' · ')
}
// Keep only derived fields, never raw text. No undo across a safety stop, reset or sent ticket.
export function remember(s,before,reply){
 if(reply.ticket?.kind==='order'||s.hold||!('step' in s)||s.step==='browse'&&!s.offers.length&&!s.cart.length)return reply
 const changed=['cart','offers','at','pay','address','branch','budget','mode','zone','people','diets','spice','family'].some(k=>JSON.stringify(s[k])!==JSON.stringify(before[k]))
 if(changed&&!reply.ticket){
  const {history,...prior}=before
  delete prior.review
  if(prior.bundle){delete prior.bundle;prior.step=prior.cart.length?'cart':'browse';prior.choices=[]}
  if(prior.step==='review')prior.step='cart'
  if(s.cart.length||prior.cart.length||prior.offers.length||prior.budget||prior.people||prior.mode)
   s.history=[...(history||[]).slice(-5),prior]
 }
 return reply
}
export function undo(c,s,now){
 const k=s.k,L=(a,b)=>k?b:a
 let stack=s.history||[]
 const prior=stack.at(-1)
 if(!prior)return {text:L('Пока нечего отменять. Что хотите изменить?','Әзірге қайтаратын өзгеріс жоқ. Нені өзгерткіңіз келеді?'),choices:s.choices||[],groups:[]}
 if([...prior.offers,prior.cart].some(lines=>lines.some(([id])=>!c.hours(c.by[id].r,now,prior.mode||'pickup').available)))return {text:L('Ресторан уже не успеет приготовить этот заказ. Подобрать другое?','Мейрамхана бұл тапсырысты дайындап үлгермейді. Басқасын іздейік пе?'),choices:s.choices||[],groups:[]}
 const asked=s.asked,declined=s.declined,lockLanguage=s.lockLanguage
 for(const key of Object.keys(s))delete s[key]
 Object.assign(s,prior,{k,lockLanguage,history:stack.slice(0,-1),review:null})
 if(asked||declined){s.asked=true;s.declined=!!declined}
 if(s.step==='extra'&&s.declined)s.step='cart'
 if(s.step==='cart'||!s.choices?.length)s.choices=s.cart.length?[L('Оформить','Рәсімдеу')]:[L('Подбери ещё','Тағы ұсын')]
 const lines=s.cart.length?s.cart:s.offers[s.focus||0]
 let body=lines?describeOrder(c,lines,k):preferences(s)||L('Корзина пуста.','Себет бос.')
 const groups=['offers','overOffer'].includes(s.step)?s.offers.map(lines=>{
  const r=c.by[lines[0][0]].r
  return {r,lines,reason:c.R[r].name,over:s.step==='overOffer'}
 }):[]
 return {text:L('Вернул предыдущий вариант. ','Алдыңғы нұсқаны қайтардым. ')+body,choices:s.choices,groups}
}
export function smalltalk(c,s,p,ref,now){
 const {t}=p,k=s.k,L=(a,b)=>k?b:a,lines=ref.lines
 const held=preferences(s)
 const intro=L('Что вам сейчас больше хочется — что-то сытное или полегче?','Қазір тойымды тамақ па, әлде жеңіл тағам ба?')
 const prompt=s.cart.length?L('Что изменить в заказе?','Тапсырыста нені өзгертеміз?'):lines?L('Оставим этот вариант или поищем другой?','Осыны аламыз ба, әлде басқа нұсқа іздейміз бе?'):intro
 if(/^(?:ну |а )?(?:как дела|как ты|как сам|калайсын|калын калай|как настроение|калай жагдай|привет как дела|как жизнь|салем калайсын|как поживаешь)$/.test(t))
  return L('Всё хорошо, спасибо! ','Бәрі жақсы, рақмет! ')+prompt
 if(/^(?:доброе утро|доброй ночи|добрый вечер|добрый день|доброго дня|добрый|здравствуй[а-я]*|здрав[а-я]*те|прив[а-я]*|дарова|здаров[а-я]*|ку|здрасьте|прив|хай|йо|салам|салем|салеметсиз бе|саламатсыз ба|кайырлы (?:кун|тан|кеш)|асс?ала[а-я ]+|салам алейкум|алло|ау|здравия|hi|hello|start)$/.test(t)){
  if(s.cart.length)return L('С возвращением! В корзине ','Қайта қош келдіңіз! Себетте ')+describeOrder(c,s.cart,k)+'. '+prompt
  if(lines)return L('Привет! Мы остановились на этом варианте. ','Сәлем! Соңғы нұсқамыз осындай еді. ')+describeOrder(c,lines,k)+'. '+prompt
  return L('Здравствуйте! Помогу подобрать еду. Чего хочется сегодня?','Сәлем! Бүгін не жегіңіз келеді? Қаласаңыз, өзім ұсынамын.')
 }
 if(/^(пока|всего доброго|сау бол|сау болыныз|кездескенше|до свидания|рахмет сау бол|спасибо пока|все спасибо)$/.test(t))
  return s.cart.length?L('До встречи! Заказ пока в корзине, оператору его не отправлял.','Сау болыңыз! Тапсырыс себетте қалды, операторға жіберілген жоқ.'):L('До встречи! Хорошего дня.','Сау болыңыз! Күніңіз сәтті өтсін.')
 if(/^(?:а )?(?:ты (?:все )?помнишь|что (?:я|мы) (?:хотел[аи]?|просил[аи]?|сказал[аи]?|выбрал[аи]?|заказал[аи]?|заказыва[а-я]*)|мои пожелания|какой у (?:нас|меня) бюджет|на сколько человек|нас сколько|что у меня в заказе|что я выбрал|есинде ме|не тандадым|неше адамга|бюджет канша|напомни|что в заказе|напомни заказ)(?: .*)?$/.test(t))
  return [held,lines?(s.cart.length?L('В корзине ','Себетте '):L('Последний вариант — ','Соңғы нұсқа — '))+describeOrder(c,lines,k):null].filter(Boolean).join('\n')||L('Вы пока ничего не выбрали. '+intro,'Әлі таңдау жасаған жоқсыз. '+intro)
 if(/^(?:не понял[аи]?|ты не понял[аи]?|что за бред|это не то|не то|ты туп[а-я]*|ты меня не понял|дур[а-я]*|неправильно|жок олай емес|тусинбедин|тусинбедим|нет все не так|ошибаешься|не совсем|не так)$/.test(t))
  return (held?L('Вот что я учёл. ','Мынаны ескердім. ')+held+'. ':'')+L('Что изменить — блюдо, количество или бюджет?','Нені өзгертейік — тағамды, санын әлде бюджетті ме?')
 if(/как в прошлый раз|повтори прошлый заказ|прошл(ого|ый) заказ|алдынгы тапсырыс/.test(t))
  return L('Помню текущий разговор. Истории прошлых заказов у меня нет. Напомните название блюда?','Осы әңгімені ғана есте сақтаймын. Өткен тапсырыстағы тағамның атауын айта аласыз ба?')
 if(/расскажи анекдот|какая погода|реши (пример|задачу)|напиши (стих|код)|столица|прогноз погод|ауа райы|ты настоящий|ты человек|как зовут|твое имя|как тебя звать/.test(t))
  return L('Я виртуальный помощник MK Family. Отвечаю про меню и заказы в Актобе. ','Мен MK Family виртуалды көмекшісімін. Ақтөбедегі мәзір мен тапсырыстар туралы жауап беремін. ')+prompt
 if(/как (можно )?оплатить|чем (можно )?платить|принимаете (?:карт|налич|каспи)|способы оплаты|калай толей|толем тур/.test(t))
  return L('Выберите карту или наличные. Это демо, списаний не будет.','Картамен немесе қолма-қол төлеуді таңдауға болады. Сынақ кезінде ақша алынбайды.')
 if(/сколько (?:ждать|по времени|готовите|займет|времени ждать)|как (?:долго|быстро)|когда (?:можно забрать|получу|привезете|будет готов)|канша (?:минут|уакыт)|кашан (?:дайын|жет)/.test(t)){
  const r=lines?c.by[lines[0][0]].r:p.branch
  if(r<0)return L('Нужно минимум 60 минут. Скажите, что закажете, и проверю время по графику кухни.','Кемінде 60 минут керек. Тағамды таңдасаңыз, ең жақын уақытты тексеремін.')
  const slot=c.hours(r,now,p.mode||s.mode||'delivery').first.at
  return L('Минимум 60 минут. Ближайшее время — ','Кемінде 60 минут. Ең жақын уақыт — ')+(Math.floor(slot/1440)>Math.floor(now/1440)?L('завтра ','ертең '):'')+clock(slot)+'.'
 }
 if(s.step==='offers'&&lines){
  if(ref.number!=null&&s.offers[ref.number]&&p.question)s.focus=ref.number
  if(!p.topic&&(/сравни|разниц|отлича|выгоднее|дороже на сколько|на сколько (?:он |она |второй |первый )?(?:дороже|дешевле)|канша(?:га)? (?:кымбат|арзан)|кайсысы арзан|айырмашылы[кг]|который дешевле|какой дешевле/.test(t))&&s.offers.length===2){
   const a=s.offers.map(c.subtotal),diff=Math.abs(a[0]-a[1])
   return s.offers.map((g,i)=>(i+1)+'. '+describeOrder(c,g,k)).join('\n')+'\n'+(diff?(a[0]<a[1]?L('Первый','Біріншісі'):L('Второй','Екіншісі'))+L(' дешевле на ',' арзан, айырмасы ')+money(diff)+'.':L('По цене они одинаковые.','Бағасы бірдей.'))
  }
  if(!p.topic&&!p.budget&&p.people<1&&!p.spice&&!p.diets.length&&/что (?:сам |ты |из этого |вы |лучше )?(?:посовету|рекоменду|предлага)|какой (?:бы ты |из них )?(?:лучше|взять|выбра)|сам (?:что|бы) |твое мнение|на твой вкус|реши за меня|не усын|кайсысын (?:усын|танда)|озин (?:танда|усын)/.test(t)){
   const first=lines.map(([id])=>c.by[id])
   const reason=s.budget?L('Укладывается в ваш бюджет. ','Бюджетіңізге сай. '):first.length>1?L('Можно попробовать сразу несколько блюд. ','Бірнеше тағамның дәмін көруге болады. '):first[0].composition?L('Это готовый набор. ','Бұл дайын жиынтық. '):''
   return L('Я бы выбрал ','Менің ұсынысым — ')+describeOrder(c,lines,k)+'. '+reason+L('Добавить в корзину?','Себетке қосайын ба?')
  }
 }
 if(lines&&/есть (?:ли )?(?:там |в нем |внутри )?(?:лук|орех|арахис|молок|сыр|мяс|куриц|глютен|рыба)|там (?:есть )?(?:лук|орех|молок|сыр|мяс|куриц|рыба)|(?:пияз|сут|жангак|ет|балык) бар ма/.test(t)){
  const list=[/лук|пияз/,/орех|жангак|арахис/,/молок|молоч|сут/,/сыр|пармезан|моцарел/,/мяс|говя|куриц|баран|конин|ет /,/глютен/,/рыб|балык/]
  const re=list.find(x=>x.test(t))
  const known=lines.filter(([id])=>re?.test(c.by[id].info))
  return (known.length?L('Упоминается в описании блюда ','Сипаттамада көрсетілген тағам — ')+known.map(([id])=>c.by[id].name).join(', ')+'. ':L('В описании этого не вижу. ','Сипаттамада көрсетілмеген. '))+L('Состав неполный, отсутствие ингредиента может подтвердить только кухня.','Құрамы толық емес. Нақты жауабын асүйден сұрау керек.')
 }
}
const sideTopics=new Set(['чай','кофе','кола','айран','сок','морс','компот','вода','лимонад','фри','десерт','латте','капучино'])
export function partRequest(phrase){
 const p=parse(phrase)
 const qty=numberRoles(p,phrase).find(v=>v.role==='quantity')?.value
 return {topic:p.topic,qty:qty||null,words:p.t,flavors:p.flavors}
}
export function findRequested(d,part){
 const name=d.title,t=part.topic
 if(!t)return false
 if(t==='бауырсак')return /бау[ы]?рсак/.test(name)
 if(t==='фри')return /^карто(?:фель|шка) фри(?: |$)/.test(name)
 if(t==='вода')return /бонаква|^вода/.test(name)
 if(t==='чай')return /^чай | чай$/.test(name)
 if(t==='кофе')return /латте|капуч|кофе|американо/.test(name)
 if(t==='кола')return /кола/.test(name)&&!name.includes('шоколад')
 if(t==='ролл')return d.cat==='роллы'
 if(t==='суп')return d.cat==='супы'
 if(t==='салат')return d.cat.includes('салат')
 if(t==='десерт')return d.cat==='десерты'
 return name.includes(t)
}
function rankPart(c,part,s,r,extra=false){
 const isSide=sideTopics.has(part.topic)
 const constraint=[/куриц|курин|тауык/,/говя|сиыр/,/ананас/,/баран/,/лосос/,/кревет/,/сырн|сыром/,/маргарит/,/пепперон/,/тыкв/,/шоколад/,/лимон/,/яблоч/,/гриб/].filter(f=>f.test(part.words))
 return c.all.filter(d=>d.r===r&&d.cap===1&&c.valid(d,s,extra||isSide)&&findRequested(d,part)&&constraint.every(re=>re.test(d.info))&&(!s.avoid||!d.title.includes(s.avoid)))
 .map(d=>({d,score:(part.words.includes(d.title)?50:0)+(d.title.startsWith(part.topic)?10:0)+(d.main||isSide?3:0)+(d.cat==='детское меню'&&!s.diets.includes(3)?-50:0)-(d.composition?10:0)-(d.weight_g>1500?30:0)+part.words.split(' ').filter(w=>w.length>=5&&d.title.includes(w)).length*6}))
 .sort((a,b)=>b.score-a.score||a.d.price_kzt-b.d.price_kzt).map(a=>a.d)
}
// Extend each visible option in its own kitchen, without ordering it.
export function withSide(c,s,p,now){
 if(s.step!=='offers'||!s.offers.length||s.cart.length||s.hold||s.family||s.split||s.diets.length||s.parts?.length||p.diets.length||p.allergy||p.budget||p.mode||p.zone||p.at!=null||p.payment!=null||p.spice||p.branch>=0||p.unlisted)return
 if(!/^(?:(?:а|и|давай|ал|жане|сосын) )?(?:еще|плюс|к этому|к ним|к ней|к нему|тагы|оган|осыган) /.test(p.t)||/еще что|какие|есть ли|сколько|канша|вместо|керек емес|не надо|не хочу|баска|друг[ие]/.test(p.t))return
 const side=partRequest(p.t)
 if(!sideTopics.has(side.topic)||!side.qty||s.offers.some(lines=>lines.some(([id])=>findRequested(c.by[id],side))))return
 const results=[]
 for(const lines of s.offers){
  const r=c.by[lines[0][0]].r
  if(!lines.some(([id])=>c.by[id].main)||!c.hours(r,now,s.mode||'pickup',s.branch,s.at||undefined).available)continue
  const item=rankPart(c,side,s,r).find(d=>c.fits([...lines,[d.id,side.qty]],s))
  if(item)results.push({r,lines:[...lines,[item.id,side.qty]]})
 }
 return results
}
export function splitOrder(raw){
 if(/(?:^| )(или|либо|немесе|вместо|замени|орнына|без|не хочу|не надо|убери|алып таста)( |$)/.test(norm(raw)))return []
 const parts=raw.split(/\s+(?:и|плюс|және|жане|тағы|тагы|мен|да еще|пен)\s+|[+,;]/iu).map(partRequest).filter(part=>part.topic)
 if(parts.length<2||parts.length>6||new Set(parts.map(a=>a.topic)).size!==parts.length)return []
 return parts
}
export function combine(c,s,p,parts,now){
 const items=[]
 const target=s.cart.length?c.by[s.cart[0][0]].r:p.branch
 for(let r=0;r<c.R.length;r++){
  if(target>=0&&target!==r||!c.hours(r,now,s.mode||'pickup').available)continue
  let candidates=parts.map(part=>rankPart(c,part,s,r))
  if(candidates.some(group=>!group.length))continue
  const mains=parts.filter(a=>!sideTopics.has(a.topic))
  const counts=parts.map(part=>part.qty||(!sideTopics.has(part.topic)&&mains.length===1?s.people||1:1))
  for(let i=0;i<2;i++){
   let lines=candidates.map((group,j)=>[(i===1?[...group].sort((a,b)=>a.price_kzt-b.price_kzt)[0]:group[0]).id,counts[j]])
   if(new Set(lines.map(x=>x[0])).size!==lines.length||!c.fits([...s.cart,...lines],s))continue
   if(!items.some(g=>JSON.stringify(g.lines)===JSON.stringify(lines)))items.push({r,lines,cost:c.subtotal(lines),rank:i})
  }
 }
 return items.sort((a,b)=>a.rank-b.rank||a.cost-b.cost).slice(0,2)
}
export function familyOptions(c,s,p,now){
 const items=[],k=s.family.kids,a=s.family.adults
 const r0=s.cart.length?c.by[s.cart[0][0]].r:p.branch
 for(let r=0;r<c.R.length;r++){
  if(r0>=0&&r0!==r||!c.hours(r,now,s.mode||'pickup').available)continue
  const local=c.all.filter(d=>d.r===r&&c.valid(d,s)&&d.cap===1)
  const kids=local.filter(d=>d.cat==='детское меню'&&d.spiciness==='неострое'&&!d.spiciness_note&&!/барни|десерт/.test(d.title))
  const adults=local.filter(d=>d.cat!=='детское меню'&&d.main&&!d.composition&&d.weight_g>=250&&d.weight_g<=1000&&(!s.topic||findRequested(d,{topic:s.topic})))
  for(let main of adults)for(let kid of kids){
   let lines=[[main.id,a],[kid.id,k]]
   if(c.fits(lines,s))items.push({r,lines,cost:c.subtotal(lines),score:(r===s.intent?50:0)+(/плов|манты|лагман/.test(main.title)?8:0)+(!kid.title.includes('суп')?2:0)})
  }
 }
 const sorted=items.sort((x,y)=>y.score-x.score||x.cost-y.cost)
 const alt=sorted.find(g=>g.lines[0][0]!==sorted[0].lines[0][0])
 return [sorted[0],alt].filter(Boolean)
}
// Return a candidate change, never commit it until all rows clear the same checkout guards.
// Keep punctuation until each verb has its own target. Stage the edits first,
// so a missing second item cannot leave the cart half changed.
export function cartClauses(c,s,p,raw){
 if(!s.cart.length||p.diets.length||p.spice||p.budget||p.allergy||p.needsKitchen||s.hold||p.unlisted)return
 const verb=/убер|удал|убрать|вычти|минус|добав|докин|алып таста|косшы|сделай|оставь|болсын|ошир/
 if(!verb.test(p.t)||/вместо|замен|ауыстыр|орнына|(?:^| )не (?:один|два|\d+) а |не (?:убир|добав|меняй)|если|егер|сколько|канша/.test(p.t))return
 const pieces=raw.split(/[,;!]+|\s+(?:а|и|ал|мен|және|жане|сосын|потом)\s+/iu)
 const chunks=[]
 const details=!!p.mode||!!p.zone||p.payment!=null||p.at!=null||p.after!=null||p.soon
 for(const part of pieces){
  let phrase=parse(part,s).t.replace(/^(?:(?:ой|стоп|тогда|давай|нет|жок|и|а|ал|жане|пожалуйста|ладно|онда|рахмет|спасибо) )+/,'').trim()
  if(!phrase||/^(?:стоп|ой|нет|жок|тогда|ладно|рахмет|спасибо|пожалуйста)$/.test(phrase))continue
  const meta=parse(phrase,s)
  if(!verb.test(phrase)&&!meta.topic&&(meta.mode||meta.zone||meta.payment!=null||meta.at!=null||meta.after!=null||meta.soon))continue
  if(details)phrase=phrase.replace(/ (?:я |мы )?(?:сам забер|сама забер|самовывоз|доставк|оплат|заберу|картой|картамен|озим алып|озим алам|жеткиз|наличн|колма кол|на \d+ \d+|к \d+ \d+|ближайш|ен жакын).*$/,'')
  if(phrase){
   // Messages typed on a phone often have no punctuation. Split only
   // between two commands when their separate targets are identifiable.
   const split=phrase
    .replace(/(убер\S*|удал\S*|убрать) (.+?) (?=(?:оставь|сделай|добавь|докинь) )/g,'$1 $2,')
    .replace(/(алып таста\S*|ошир\S*|убери|удали) (?=\S+(?: \S+){0,4} (?:болсын|калдыр\S*|оставь|сделай|косшы)(?: |$))/g,'$1,')
   const pieces=split.split(',').filter(Boolean)
   if(pieces.some(piece=>(piece.match(/убери|удали|оставь|сделай|алып таста|болсын|косшы/g)||[]).length>1))return {ambiguous:true}
   chunks.push(...pieces)
  }
 }
 if(!details&&chunks.filter(v=>verb.test(v)).length<2)return
 if(!chunks.length||chunks.length>6||!chunks.some(v=>verb.test(v)))return
 if(chunks.length===1&&!details)return
 let lines=s.cart
 for(const sub of chunks){
  if(!verb.test(sub)||!lines.length)return {ambiguous:true}
  const edit=changeCart(c,{...s,cart:lines},{...p,t:sub,singleEdit:true},{})
  if(!edit?.lines)return edit||{ambiguous:true}
  lines=edit.lines
 }
 return {lines,details}
}

export function changeCart(c,s,p,ref){
 if(!s.cart.length)return
 const t=p.t,cart=s.cart.map(row=>[...row]),r=c.by[cart[0][0]].r
 // Apply a compound edit to a copy and validate the entire resulting cart once.
 if(!p.singleEdit&&/убер|удал|добав|докин|алып таста|косшы|сделай|оставь/.test(t)){
  const clauses=t.split(/ (?:а |и |жане |ал |сосын |потом )(?=\S)/).filter(Boolean)
  if(clauses.length>1&&!/не (?:один|два|\d+) а |вместо|замен|ауыстыр|орнына/.test(t)){
   let lines=cart
   for(let sub of clauses){
    const part=partRequest(sub)
    if(!/убер|удал|добав|докин|алып таста|косшы|сделай|оставь|болсын/.test(sub)){
     if(!part.topic)return {ambiguous:true}
     if(!part.qty&&/^(?:ой |ну )?(?:убер|удал)/.test(clauses[0]))sub='убери '+sub
     else if(!part.qty)return {ambiguous:true}
     else sub='сделай '+sub
    }
    if(!lines.length)return {ambiguous:true}
    const change=changeCart(c,{...s,cart:lines},{...p,t:sub,singleEdit:true},{})
    if(!change?.lines)return change||{ambiguous:true}
    lines=change.lines
   }
   return {lines}
  }
 }
 const swap=/поменя|замен|вместо|лучше возьму|а можно лучше|ауыстыр|орнына|лучше (?:перв|втор)/.test(t)
 const remove=/убер|удал|убрать|вычти|минус|без (?:колы|напитка|айрана)|алып таста|алып тасташы|ошир/.test(t)
 const set=/сделай|пусть будет|пускай будет|измени количеств|оставь|не (?:один|два|\d+) а|болсын|дана кыл/.test(t)
 const inc=/добав|долож|еще (?:од|дв|тр|\d)|плюс|докин|кос(шы|ыныз|а сал|ып|ып жибер|$)|тагы (?:бир|еки|\d)/.test(t)
 if(!swap&&!remove&&!set&&!inc)return
 if(p.question&&!/можно|можешь|бола ма/.test(t))return
 if(/адрес|время|сагат|оплат|достав|самовывоз|бюджет|лимит|тенге|человек|гостя|адамга/.test(t))return
 if(swap&&ref.number!=null&&s.offers[ref.number])return {lines:s.offers[ref.number].map(x=>[...x]),replace:true}
 let split=swap?t.split(/ на | вместо | орнына /):[t]
 if(swap&&/(?:^| )вместо /.test(t)){
  const [start,end]=t.split('вместо ')
  if(partRequest(start).topic)split=[end,start]
  else{
   const words=end.split(' ')
   for(let i=1;i<words.length;i++){
    const a=words.slice(0,i).join(' '),b=words.slice(i).join(' ')
    if(partRequest(a).topic&&partRequest(b).topic){split=[a,b];break}
   }
  }
 }
 const from=partRequest(split[0]),to=partRequest(split.at(-1))
 let row=cart.filter(([id])=>(findRequested(c.by[id],from)||t.includes(c.by[id].title))&&(p.branch==null||p.branch<0||swap||c.by[id].r===p.branch))
 if(!row.length&&!from.topic&&cart.length===1&&/биреу|одн|два|две|три|еки|уш|порци|штук|один|последн|убери его|тагы бир|биреу|дана|\d/.test(t))row=cart
 if(!row.length&&/напит|сусын/.test(t))row=cart.filter(([id])=>/напитки/.test(c.by[id].cat))
 if(!row.length&&/последн|сонгы/.test(t))row=[cart.at(-1)]
 let n=to.qty||1
 if(set&&/ а /.test(t))n=partRequest(t.split(' а ').at(-1)).qty||n
 if(swap&&split.length===2&&to.topic&&row.length===1){
  const target=rankPart(c,to,s,c.by[row[0][0]].r)[0]
  if(!target)return {missing:true}
  row[0][0]=target.id
  if(to.qty)row[0][1]=n
 }else if(inc&&to.topic&&!row.length){
  const d=rankPart(c,to,s,r)[0]
  if(!d)return {missing:true}
  cart.push([d.id,n])
 }else if(row.length===1&&!swap){
  if(remove){
    if(from.qty>row[0][1]||/(?:^| )0(?: |$)/.test(t))return {invalidCount:true}
    row[0][1]-=from.qty||row[0][1]
   }
  else if(set&&to.qty)row[0][1]=n
  else if(inc)row[0][1]+=n
  else return
 }else if(remove||swap||set&&to.qty)return {ambiguous:true}
 else return
 if(set&&row.length===1&&from.topic&&/оставь только|только .+ оставь/.test(t))return {lines:[row[0]]}
 let combined=new Map()
 for(const [id,qty] of cart)if(qty>0)combined.set(id,(combined.get(id)||0)+qty)
 return {lines:[...combined]}
}
