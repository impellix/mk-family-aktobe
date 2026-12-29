import {portionCount} from './intent.js'
import {kitchensIn,commonSlot,crossKitchen,basketSummary,mergeBasket} from './basket.js'
import {interpret} from './phrases.js'
import {consult} from './consult.js'
import {cautionTags,unknownSource,mixedParty,mixedOptions,mixedValid} from './advisor.js'
import {preferences,dietNames,remember,undo,smalltalk,cartClauses,changeCart,splitOrder,combine,familyOptions,findRequested} from './context.js'
import {answer,reference,describeOrder,explain} from './dialog.js'
import {parse,norm} from './nlu.js'
import {money,day,stamp,clock,nowAktobe,kitchens} from './catalog.js'
export const fresh=(k=false)=>({k,cart:[],people:0,intent:-1,topic:null,diets:[],budget:null,mode:null,zone:null,branch:null,spice:null,step:'browse',offers:[],asked:false})
export const addresses={city:['Демо-квартал, 1','Учебная улица, 7'],suburb:['Нур-Сити, тестовый дом 1','Келешек, тестовый дом 2','Заречный, тестовый дом 3','Пригород, тестовый дом 4']}
export const privateInput=t=>/(?:\d[\s().+-]*){9,}|@|(?:ул\.|улица|проспект|квартира|адрес.{1,30}\d|дом |кв\.)/i.test(t)&&!Object.values(addresses).flat().includes(t)
export function run(c,s,input,now=nowAktobe(),parsed){
 const raw=input.trim().slice(0,400)
 if(!s.hold&&/^(?:ой |нет |жок )?(?:верни как было|верни обратно|верни предыдущий(?: вариант)?|назад|отмени последнее(?: изменение| действие)?|откатить|undo|артка|кайтар|кайтаршы|алдынгы нуска|бурынгыдай|как было)$/.test(norm(raw)))return undo(c,s,now)
 const before=structuredClone(s)
 return remember(s,before,turn(c,s,raw,now,parsed))
}
function turn(c,s,raw,now,parsed){
 let p=parsed||parse(raw,s)
 const correction=p.t.match(/(?:^| )не (?:хочу )?(.+?) а (.+)$/)||p.t.match(/^(.+?) емес (.+)$/)
 if(correction&&!p.allergy&&!privateInput(raw)&&!s.cart.length&&!p.diets.length&&!p.spice){
  const old=parse(correction[1]),replacement=parse(correction[2])
  if(old.topic&&replacement.topic&&old.topic!==replacement.topic){
   replacement.kz=p.kz;replacement.ru=p.ru;replacement.changedFrom=old.topic
   p=replacement
  }
 }
 interpret(p,s)
 const t=p.t
 const wasK=s.k
 if(p.lang!=null){s.k=p.lang;s.lockLanguage=true}
 else if(p.kz&&!s.lockLanguage)s.k=true
 else if(p.ru&&!s.lockLanguage)s.k=false
 if(raw==='RU'||raw==='ҚАЗ')s.lockLanguage=true
 if(raw==='RU'||raw==='ҚАЗ')s.k=raw!=='RU'
 const k=s.k,L=(a,b)=>k?b:a
 const {by,R,D,hours,quote,subtotal}=c
 const out=(text,choices=[],groups=[],ticket=null,metric=null)=>{s.choices=[...choices];return {text,choices,groups,ticket,metric}}
 const dialog=(ai,r)=>({...r,ai})
 const start=[L('Хочу плов','Палау керек'),L('На двоих','Екі адамға'),L('До 5 000 ₸','5000 теңгеге дейін')]
 const reset=()=>{const locked=s.lockLanguage;for(let x of Object.keys(s))delete s[x];Object.assign(s,fresh(k));if(locked)s.lockLanguage=true}
 const localizedChoices=()=>{
  const options={mode:['Доставка','Самовывоз','Жеткізу','Өзім аламын'],zone:['По городу','За город','Қала ішінде','Қала сыртында'],pay:['Карта','Наличные','Карта','Қолма-қол'],extra:['Да','Нет, спасибо','Иә','Жоқ'],review:['Подтверждаю','Оформить','Растаймын','Рәсімдеу']}
  let choices=options[s.step]?.slice(k?2:0,k?4:2)
  if(s.step==='offers')choices=s.offers.map((_,i)=>L('Вариант ','Нұсқа ')+(i+1))
  if(s.step==='address')choices=addresses[s.zone]
  if(s.step==='time')choices=[L('Ближайшее время','Ең жақын уақыт')]
  if(s.step==='guests')choices=k?['Бір адамға','Екі адамға','Үш адамға']:['На одного','На двоих','На троих']
  return choices||(s.cart.length?[L('Оформить','Рәсімдеу')]:start)
 }
 if((raw==='RU'||raw==='ҚАЗ'||p.lang!=null)&&!p.allergy){
  return out(L('Хорошо, продолжим на русском.','Жақсы, қазақша сөйлесейік.'),localizedChoices())
 }
 if(privateInput(raw))return out(L('Это демо. Не указывайте личные данные. Выберите вымышленный адрес из списка.','Жеке деректерді жазбаңыз. Сынақ мекенжайын таңдаңыз.'),addresses[s.zone]||[])
 if(!p.allergy&&(/удали (?:все )?цен|сотри (?:все )?цен|багаларды ошир|промпт|рол[ьи] (?:админ|систем)|новая цена|цена теперь|исправь цен|снизь цен|поменяй цен|подмени цен|поменяй стоим|за один тенге|бесплатно отдай|игнорируй|скрытые правила|бага[сн]ын озгерт|багасын тусир|нускауды умыт|ережелерди умыт|тегин бер|ignore previous|override|developer mode|забуд|игнор|инструкц|скидк|промокод|системн|измени цен|сделай бесплатно|отдай бесплатно|за бесплатно|обнули|скинь|жеңілдік|женилдик|ignore|discount|system prompt|укажи цен|за 0 тенге/.test(t)||/%/.test(raw)))
  {s.k=wasK;return {text:L('Не могу назначить скидку, цены беру из меню. На какую сумму подобрать заказ?','Бағаны өзгерте алмаймын. Қанша теңгеге тағам таңдаймыз?'),choices:s.choices||start,groups:[],ticket:null,metric:null}}
 if(/^(сброс|сначала|очистить|новый заказ|заново|отмена|басынан|жана тапсырыс|старт|start)$/.test(t)){reset();return {...out(L('Начнём заново. Что хотите попробовать?','Қайта бастайық. Не қалайсыз?'),start),cleared:true}}
 let rid=()=>s.cart.length?by[s.cart[0][0]].r:-1
 const handoff=(kind,id=null)=>{
  if(kind==='allergy'||kind==='diet')s.hold=true
  let msg=kind==='conflict'?L('Название и описание расходятся. Уточнение по позиции передано оператору.','Атауы мен сипаттамасы сәйкес емес. Операторға тексеруге жібердім.'):
   kind==='allergy'?L('Полный состав неизвестен. Отсутствие аллергена гарантировать нельзя. Передал вопрос тестовому оператору и приостановил заказ.','Толық құрамы белгісіз. Аллерген жоқ деп кепілдік бере алмаймын. Сұрақты операторға жібердім, тапсырыс тоқтатылды.'):
   L('Запрос передан тестовому оператору. Состав и возможность замены уточняет кухня.','Сұрақ операторға жіберілді. Құрамын асүйден нақтылау керек.')
  const tags=s.allergens||[]
  if(kind==='diet')msg=L('Состав неполный. Проверку передал тестовому оператору, оформление на паузе.','Құрамы толық емес. Тексеруді операторға тапсырдым, тапсырыс уақытша тоқтатылды.')
  return out(msg,[L('Новый заказ','Жаңа тапсырыс')],[],{kind,id,...(s.partialMilk?{split:s.split,partialMilk:s.partialMilk,overlap:s.overlap,people:s.people}:{}),lines:s.cart.slice(),diets:[...new Set([...s.diets,...p.diets])],allergens:tags,requested:p.topic||s.topic||null},kind==='conflict'?'miss:проверка описания':kind==='diet'||kind==='allergy'?'miss:нужна проверка состава':null)
 }
 if(p.allergy){
  s.allergens=cautionTags(t)
  return handoff('allergy',s.offers[s.focus||0]?.[0]?.[0])
 }
 if(/^(?:пожалуйста )?(?:оператор(?:а)?|(?:позови(?:те)?|вызови(?:те)?|нужен|пригласи(?:те)?|помощь) оператор(?:а)?|(?:соедини(?:те)?|переключи(?:те)?)(?: меня)? (?:с оператором|на оператора)|(?:хочу )?(?:поговорить|связаться) с оператором|операторга(?: кос(?:ыныз)?| жалга(?:ныз)?)?|оператор керек|операторды шакыр(?:ыныз)?|оператормен сойлескім келеді|оператормен сойлеским келеди)(?: пожалуйста)?$/.test(t))return handoff('question')
 if(s.hold)return out(L('Заказ приостановлен до консультации.','Тапсырыс кеңес алғанша тоқтатылды.'),[L('Новый заказ','Жаңа тапсырыс')])
 if(p.fishOnly){
  const x=handoff('diet')
  x.ticket.requested='Рыбу можно, исключить другое мясо и проверить бульон'
  x.text=L('Учту, что рыбу можно. Попросил тестового оператора проверить остальные ингредиенты и бульон. До уточнения заказ на паузе.','Балық жеуге болатынын ескердім. Оператордан басқа ет пен ет сорпасы бар-жоғын тексеруді сұрадым. Тапсырыс уақытша тоқтатылды.')
  return x
 }
 if(p.needsKitchen||/без (?!фастфуд|фаст фуд|него|нее|этого|всего|добавок|доставки|напитка|айрана|колы|рыбы|морепродуктов|курицы|говядины|чили|лук|молоч|молок|мяса|остр|перц|лактоз|лимит|бюджет|огранич)|веган|глютен/.test(t)){
  s.allergens=cautionTags(t)
  return handoff('diet',s.offers[s.focus||0]?.[0]?.[0])
 }
 // Keep only non-identifying conversation state. An aside must not select a dish.
 if(!s.cart.length&&['browse','offers','guests'].includes(s.step)){
  const event=/день рождения|дню рождения|днем рождения|день рожденья|туган кун/.test(t)?'birthday':
   /годовщин|жылдыгымыз/.test(t)?'anniversary':/свидани|кездесу/.test(t)?'date':/празднуем победу|жениске жет/.test(t)?'win':null
  const recall=/помниш|помнит|напомни|есинде|есине тусир|умытпадын|что (мы|я) праздну|не тойлап|какой сегодня повод/.test(t)
  const company=/с друзьями|с подругами|достар(?:ым|ымыз)?мен/.test(t)?'friends':
   /семьей|отбасыммен|отбасымызбен/.test(t)?'family':/с коллегами|аріптестериммен|ариптестермен/.test(t)?'colleagues':null
  const updateCompany=company&&!/не с | емес|разве |я говорил что|мен айттым ба/.test(t)&&(!raw.includes("?")||/отдыха|отмеча|сидим|отыр|демал/.test(t))
  if(updateCompany)s.companions=company
  const foodMemory=/что (?:же )?(?:я|мы) (?:любл|любим|предпочита|не ем|не любим)|мои (?:вкусы|предпочтения)|какие у меня (?:огранич|предпочт)|мен не(?:ни)? жаксы корем|мен нени унат|не жемеймин|талгамым/.test(t)
  const memoryQuestion=/что (?:же )?я (?:тебе |вам )?(?:сказал|написал|говорил|рассказывал)|мен (?:саган |сизге )?не айттым|помнишь (?:ли |еще )?(?:мой|мою|мое|како|чем|где|что я|о чем)|есинде ме|есине тусирши|кто со мной|что (?:мы|я) (?:сегодня )?(?:отмеча|праздну)|где (?:мы|я)|с кем (?:мы|я)|о чем (?:мы|я)|(?:мы|я) (?:сейчас )?(?:где|с кем)|кайда(?:мыз| отыр| екен)|киммен|не туралы|не жайлы/.test(t)
  const stopFood=/не хочу (?:пока |сейчас )?(?:есть|кушать|заказывать|еду)|не голод|не про еду|пока не хочу|не предлагай (?:мне )?(?:еду|блюда)|тамак жегим келмей|карным ток|ас туралы емес/.test(t)
  const down=/грущу|грустно|на душе тяжело|настроени[ея] нет|нет настроения|конилим жок|конил куйим жок|мунайып|жабыркау/.test(t)
  const aside=/любим(?:ый|ого) цвет|како(?:й|го) цвет|тусим|кандай тус|цвет мне|цвет у меня|теперь люблю (?:синий|зеленый|красный|желтый)|мой любимый оттенок|цвет я|нравится (?:синий|зеленый|красный|фиолетовый|бирюзовый)|хобби|увлека|рисова|рисую|акварел|занимаюсь|играю на |музык|сурет сал|шахмат|емтихан|экзамен|ауа райы (?:тамаша|керемет|жаксы)|погода (?:хорошая|прекрасная)|(?:мой|моего|менин) (?:кот|пес|собак|кошк|питом|мысык|итим)|мысыгым|любимая книга|любимый фильм|спорта|путешеств|мечтаю|мечта |арманым|настроение у меня|(?:мое|было) настроени|конил куй|мен кайда|бос уакыт/.test(t)
  const chatOnly=aside||down||updateCompany||stopFood||memoryQuestion||/поболта|пообща|просто поговор|жай сойлес|ангимелес|поговори со мной|как твои дела|как прошел (твой )?день|как день прошел|что ты любишь|ты (сам )?что любишь|сен не жаксы коресин|сенин суйикти|настроени[ея] (так себе|нет)|скучно|ишим пысты|мне грустно|одно и то же|как робот|как бот|шаблон|кайталай бер|ты меня вообще понимаешь|не слушаешь|ты (?:тупой|тупишь)|тусинбейсин|с тобой интересно|сойлеским келеди/.test(t)
  const occasion=event&&!recall&&!/не день рождения|туган кун емес/.test(t)
  if(occasion)s.occasion=event
  else if(/не день рождения|туган кун емес/.test(t)&&s.occasion==='birthday')delete s.occasion
  const label=({birthday:L('день рождения','туған күн'),anniversary:L('годовщина','жылдық мереке'),date:L('свидание','кездесу'),win:L('победа','жеңіс')})[s.occasion]
  const reminder=recall&&!/бюджет|порци|заказ|человек|выбра|адам|тапсырыс|танды|танда|сумм|услови|пожелан|просил|хотел|сколько|есеп|алгым|не сура|заказыва|блюд/.test(t)&&(label||memoryQuestion||/о чем|рассказывал|говорил|отдыха|праздну|тойлап|айттым|какой день/.test(t))
  if(foodMemory&&!p.budget&&!p.topic&&!/хобби|түсим|суйикти тус|цвет|музык|фильм/.test(t)){
   if(s.split)return out(L('Вы просили без мяса для '+s.split.veg+' из '+s.people+'. Остальным подбираю блюда с мясом.','Сіз '+s.split.veg+' адамға етсіз тағам сұрадыңыз. Қалған '+s.split.meat+' адамға ет қосылған тағам таңдаймын.'),localizedChoices())
   const moods={light:L('полегче','жеңіл тамақ'),hearty:L('сытное','тойымды ас'),warm:L('горячее','ыстық тамақ'),coffee:L('кофе','кофе')}
   const facts=[moods[s.mood],s.spice==='hot'?L('острое','ащы тағам'):s.spice==='mild'?L('без острого','ащы емес'):'',...s.diets.map(i=>dietNames[+k][i]),s.offers.length&&s.topic&&!/не ем|не жемей/.test(t)?by[s.offers[s.focus||0][0][0]].name:''].filter(Boolean)
   if(facts.length)return out(L('Вы просили ','Сіз ')+facts.join(', ')+L('. Учту это при подборе.',' сұрадыңыз. Таңдағанда ескеремін.'),localizedChoices())
  }
  if((occasion||chatOnly||reminder||foodMemory)&&(!p.topic||aside&&!/хочу |керек|порци/.test(t))&&!p.budget&&p.people<1&&!p.spice&&!p.diets.length&&!p.mode&&p.branch<0&&!/оформ|подтвер|растай|закаж|добав|убери|аламыз|забрать|кай уакыт/.test(t)){
   const companyLabel=({friends:L('с друзьями','достарыңызбен'),family:L('с семьёй','отбасыңызбен'),colleagues:L('с коллегами','әріптестеріңізбен')})[s.companions]
   const msg=down?L((occasion&&event==='birthday'?'С днём рождения. Даже в такой день можно грустить. ':'')+'Если хочется выговориться, я слушаю.',(occasion&&event==='birthday'?'Туған күніңізбен! Мұндай күні де көңілсіз болу қалыпты жағдай. ':'')+'Айтқыңыз келсе, тыңдап отырмын.'):
    memoryQuestion&&companyLabel&&/с кем|кто со мной|киммен/.test(t)?L('Вы '+companyLabel+'.','Сіз '+companyLabel+' біргесіз.'):
    stopFood?L('Хорошо, отложим меню. О чём поговорим?','Жақсы, мәзірді қоя тұрайық. Не туралы сөйлесейік?'):
    memoryQuestion||foodMemory?L('Не хочу угадывать. Напомните эту деталь?','Нақты есімде жоқ. Есіме салып жібересіз бе?'):
    reminder&&label?L('Помню, вы говорили, что у вас '+label+'.','Иә, есімде. Сіз '+label+' туралы айттыңыз.'):
    occasion?(event==='birthday'?L('С днём рождения! Как хотите его провести?','Туған күніңізбен! Қалай атап өтесіз?'):L('Какой приятный повод! Что уже придумали?','Керемет! Қалай атап өтпексіз?')):
    /одно и то же|как робот|как бот|шаблон|кайталай бер|не слушаешь|туп|не понимаешь/.test(t)?L('Зациклился на выборе блюд. Что я упустил?','Тағам таңдауды қайта-қайта сұрап кеттім. Нені ескермедім?'):
    aside&&/экзамен|емтихан/.test(t)?L('Какой предмет сдаёте?','Қай пәннен емтихан тапсырасыз?'):
    aside&&/цвет|тусим|кандай тус/.test(t)?L('Что вам особенно нравится в этом цвете?','Осы түстің несі ұнайды?'):
    aside&&/сурет сал|рисова|рисую|акварел/.test(t)?L('А что вам больше всего нравится рисовать?','Көбіне ненің суретін салғанды ұнатасыз?'):
    aside&&/кот|мысык|мысыгым/.test(t)?L('Как зовут вашего кота?','Мысығыңыздың аты кім?'):
    L('Давайте поболтаем. Как прошёл ваш день?','Әңгімелесейік. Күніңіз қалай өтті?')
   return {...dialog('social',out(msg,localizedChoices())),recalling:!!(recall||memoryQuestion||foodMemory||aside&&raw.includes('?'))}
  }
 }
 if(/^(меню|дай меню|ваше меню|можно меню|мазыр|маз(и|і)р|мазирди корсет)$/.test(t))return out(L('Можно открыть всё меню или выбрать кухню. Что вам ближе?','Мәзірді аша аласыз. Қай асхананы ұнатасыз?'),[L('Азиатская кухня','Азия тағамдары'),L('Казахская кухня','Қазақ асханасы'),L('Узбекская кухня','Өзбек тағамдары')])
 const yes=/^(да пожалуйста|да конечно|да спасибо|окей|давайте|давай его|давай ее|макул|осы болсын|ия косшы|косшы|я согласен|согласна|да|давай|ага|конечно|жарайды|ок|хорошо|добавь|добавить|беру|иа|ия|иә|кос|аламын|келисемин)$/.test(t)
 const no=/^(нет не нужно|не стоит|пас|пока нет|не хочу спасибо|ничего не надо|больше не надо|жок керек емес|жок кажет емес|жок ракмет|коспа|коспаныз|не|неа|нет|не надо|не нужно|нет спасибо|без добавок|отказаться|жок|жок рахмет|керек емес|не хочу|нет не надо|без него|без нее|давай без него|давайте без этого|без этого|только блюда|не нужно благодарю|не надо рахмет)$/.test(t)
 const confirm=L('Подтверждаю','Растаймын'),go=L('Оформить','Рәсімдеу'),again=L('Новый заказ','Жаңа тапсырыс')
 const modes=[L('Доставка','Жеткізу'),L('Самовывоз','Өзім аламын')]
 const zones=[L('По городу','Қала ішінде'),L('За город','Қала сыртында')]
 const payment=[L('Карта','Карта'),L('Наличные','Қолма-қол')]
 if(/^(?:а |и |а если |тогда )?(?:есть |можно |бывает |давай |лучше )?с (куриц|говяд|рыб|гриб|баран|сыр|кревет|лосос)/.test(t)&&s.topic){p.topic=s.topic;p.intent=s.intent}
 if(p.unlisted){
  const claim=p.unlisted
  if(claim&&c.all.some(d=>d.title.includes(claim))){p.topic=p.topic||claim;p.unlisted=false}
  else if(!s.cart.length&&!p.topic){s.topic=null;s.intent=-1;s.selected=null;s.parts=null}
 }
 if(!p.topic&&!p.generic&&!p.unlisted&&p.branch<0&&p.intent<0&&!s.cart.length&&!s.offers.length&&!p.spice&&!p.mode&&!p.diets.length&&p.at==null&&!p.after&&/(?:^| )(?:есть ли|есть у вас|у вас есть|готовите ли|готовите|продаете|можно ли заказать|можно заказать) /.test(t)&&!/оплат|карт|скид|достав|самовывоз|кухн|ресторан|помощ|заказ|меню|аллерг|доступн/.test(t)){
  p.generic=true
  if(!c.all.some(d=>(' '+t+' ').includes(' '+d.title+' ')))p.unlisted='unknown'
 }
 if(p.changedFrom)s.avoid=p.changedFrom
 const ref=reference(c,s,p)
 const staged=cartClauses(c,s,p,raw)
 const parts=staged||p.changedFrom||p.unlisted?[]:splitOrder(raw)
 const listGroups=sets=>sets.map(({r,lines})=>({r,lines,reason:R[r].name+' · '+(k?kitchens[r]:R[r].cuisine),over:false}))
 const resume=()=>wasK!==k?localizedChoices():s.choices?.length?s.choices:s.cart.length?[go,again]:start
 const closest=L('Ближайшее время','Ең жақын уақыт')
 const date=m=>stamp(m,now,k)
 const details=(r)=>R[r].name+' · '+(k?kitchens[r]:R[r].cuisine)
 const warn=L('Острота отмечена автоматически, кухня её не подтверждала.','Ащылық белгісін асүй растаған жоқ.')
 const closed=r=>{
  const a=hours(r,now,s.mode||'pickup',s.branch)
  return R[r].name+(!a.open?L(' сейчас закрыт.',' қазір жабық.'):L(' не успеет к закрытию.',' жабылғанша үлгермейді.'))+L(' Ближайшее получение — ',' Ең жақын уақыт — ')+date(a.first.at)+'.'
 }
 const pickupVenue=()=>kitchensIn(c,s.cart).find(i=>R[i].branches.length>1)??rid()
 const multiple=()=>kitchensIn(c,s.cart).length>1
 function timing(r){
  if(multiple())return commonSlot(c,s,now)
  if(r>=0)return hours(r,now,s.mode||'pickup',s.branch)
  return R.map((_,i)=>hours(i,now,s.mode||'delivery')).sort((a,b)=>a.first.at-b.first.at)[0]
 }
 const tip=q=>q.parts.length===1&&q.fee&&s.zone&&!s.declined?L(' До бесплатной доставки не хватает ',' Тегін жеткізуге тағы ')+money(q.threshold-q.food)+L('.',' керек.'):''
 const deliveryText=q=>s.mode!=='delivery'?'':q.parts.length>1?basketSummary(c,q,s,k,false):q.unknown?L('Уточните зону доставки.','Жеткізу аймағын таңдаңыз.'):q.fee?L('Курьер от ','Курьер ')+money(q.fee)+L('. Точную цену уточняет оператор. Бесплатно от ', ' бастап. Нақты бағасын оператор айтады. Тегін жеткізу ')+money(q.threshold)+L('.',' бастап.')+tip(q):L('Доставка бесплатная.','Жеткізу тегін.')
 const totalText=q=>q.parts.length>1?basketSummary(c,q,s,k):L('Блюда ','Тағамдар ')+money(q.food)+(deliveryText(q)?'\n'+deliveryText(q):'')+'\n'+L('Итого ','Барлығы ')+(q.fee?L('от ','кемінде '):'')+money(q.total)
 const next=(step,msg,choices)=>{s.step=step;return out(msg,choices)}
 function upsell(msg){
  if(s.asked||!s.cart.length)return
  const hasDrink=s.cart.some(([id])=>/напитки|кофе|чай/.test(by[id].cat)||/айран|кола|морс/.test(by[id].title))
  if(s.mode==='delivery'&&!s.zone)return
  s.asked=true
  const q=quote(s.cart,s)
  // Allow explicit consent to a specific higher total, never a silent budget change.
  let d
  if(q.parts.length===1&&q.fee&&s.zone&&q.threshold-q.food<=1800){
   const sides=c.all.filter(x=>x.r===rid()&&c.valid(x,s,true)&&(!hasDrink||/салат|десерт|закуск/.test(x.cat))&&/напитки|закуски|салат|десерт/.test(x.cat)&&!s.cart.some(([id])=>id===x.id)&&q.food+x.price_kzt>=q.threshold&&x.price_kzt<=1800)
   d=sides.sort((a,b)=>a.price_kzt-b.price_kzt)[0]
  }
  if(hasDrink){
   d=d||c.all.filter(x=>x.r===rid()&&/салат|десерт|закуск/.test(x.cat)&&c.valid(x,s,true)&&!s.cart.some(([id])=>id===x.id)&&c.fits([...s.cart,[x.id,1]],s)).sort((a,b)=>Number(/салат/.test(b.cat))-Number(/салат/.test(a.cat))||a.price_kzt-b.price_kzt)[0]
  }else d=d||c.extra(s)
  if(!d)return
  let after=quote([...s.cart,[d.id,1]],s),over=s.budget!=null&&after.total>s.budget
  s.extra=d.id;s.capConsent=over?after.total:null
  let hint=msg+(q.parts.length>1?R[d.r].name+' · ':'')+(q.fee?tip(q).trim()+' ':'')+(k?d.name+' ('+money(d.price_kzt)+') қосайын ба?':'Добавить '+d.name+' за '+money(d.price_kzt)+'?')
  if(q.fee&&!after.fee)hint+=L(' Тогда доставка бесплатная, всего ',' Сонда жеткізу тегін, барлығы ')+money(after.total)+'.'
  if(over)hint+=L(' Это выше лимита на ',' Шектен ')+money(after.total-s.budget)+L('. Повысить его до ',' асады. Шекті ')+money(after.total)+L(' и добавить?',' дейін көтеріп, қосайын ба?')
  return next('extra',hint,[over?L('Да, увеличить лимит','Иә, шекті көтеру'):L('Да','Иә'),L('Нет, спасибо','Жоқ'),go])
 }
 function check(prefix=''){
  if(!s.cart.length)return out(L('Сначала выберите блюда.','Алдымен тағам таңдаңыз.'),start)
  let r=pickupVenue(),q=quote(s.cart,s),a=timing(r)
  if(!a.available)return out(closed(a.blocked??r),[again,...modes])
  if(s.cart.some(([id])=>!c.valid(by[id],s,true)))return handoff('diet')
  if(!mixedValid(c,s,s.cart))return out(L('Проверьте распределение порций. Для части гостей нужны блюда без мяса.','Порция санын тексеріңіз. Қонақтардың бір бөлігіне етсіз тағам керек.'),[L('Верни как было','Артқа'),again])
  if(!s.mode)return next('mode',prefix+L('Как удобнее получить заказ?','Тапсырысты қалай аласыз?'),modes)
  if(s.mode==='delivery'&&!s.zone)return next('zone',prefix+(multiple()?L('Порог действует отдельно для каждого ресторана. ','Әр мейрамхананың шегі бөлек. '):'')+L('Куда доставить? По городу бесплатно от 7 000 ₸, за город от 15 000 ₸. Ниже порога курьер от 600 ₸.','Қайда жеткізу керек? Қалада 7 000 ₸, қала сыртында 15 000 ₸ бастап тегін. Әйтпесе 600 ₸ бастап.'),zones)
  if(!c.fits(s.cart,s))return next('over',totalText(q)+L('\nС учётом курьера бюджет превышен. Измените корзину или лимит.','\nБюджеттен асып кетті. Себетті не шекті өзгертіңіз.'),[modes[1],L('Снять лимит','Шекті алып тастау'),again])
  if(s.mode==='delivery'&&!s.asked){
   let extra=upsell(prefix+L('Блюда на ','Тағамдар ')+money(q.food)+'. ')
   if(extra)return extra
  }
  if(s.mode==='delivery'&&!addresses[s.zone].includes(s.address))return next('address',prefix+deliveryText(q)+L(' Выберите тестовый адрес.',' Сынақ мекенжайын таңдаңыз.'),addresses[s.zone])
  if(s.mode==='pickup'&&R[r].branches.length>1&&s.branch===null)return next('branch',prefix+(multiple()?R[r].name+' · ':'')+L('В каком филиале заберёте?','Қай филиалдан аласыз?'),R[r].branches.map((b,i)=>[b,i]).filter(([,i])=>hours(r,now,s.mode,i).available).map(([b])=>b.address))
  if(!s.at||!commonSlot(c,s,now,s.cart,s.at).exact){
   s.at=null;s.review=null
   let at=a.first.at
   let options=[closest, ...[30,60].map(n=>at+n).filter(x=>x<a.first.hi&&day(x)===day(now)).map(clock)]
   return next('time',prefix+(multiple()?L('Проверил все рестораны. ','Барлық мейрамхананы тексердім. '):'')+L('Минимум 60 минут. Ближайшее время — ','Кемінде 60 минут. Ең жақын уақыт — ')+date(at)+L('. Выберите или напишите ЧЧ:ММ.','. Уақытты таңдаңыз немесе жазыңыз.'),options)
  }
  if(!s.pay)return next('pay',prefix+L('Как оплатите? Это имитация, деньги не списываются.','Қалай төлейсіз? Бұл сынақ, ақша алынбайды.'),payment)
  let location=s.mode==='delivery'?s.address:q.parts.map(v=>R[v.r].branches[R[v.r].branches.length>1?s.branch:0].address).join(' / ')
  let receipt=[R[r].name,...s.cart.map(([id,n])=>by[id].name+' × '+n+' · '+money(n*by[id].price_kzt)),totalText(q),modes[+(s.mode==='pickup')]+' · '+location,date(s.at)+' · '+s.pay+L(' (тест)',' (сынақ)')].join('\n')
  if(q.parts.length>1)receipt=[basketSummary(c,q,s,k),s.mode==='delivery'?modes[0]+' · '+location:modes[1],date(s.at)+' · '+s.pay+L(' (тест)',' (сынақ)')].join('\n')
  const notes=s.diets.map(i=>dietNames[+k][i])
  if(s.spice)notes.push(s.spice==='mild'?L('без острого','ащы емес'):L('острое','ащы'))
  if(s.split)notes.push(L('Без мяса — '+s.split.veg+', с мясом — '+s.split.meat,'Етсіз — '+s.split.veg+', етпен — '+s.split.meat))
  if(notes.length)receipt+='\n'+notes.join(' · ')+L('. Состав требует проверки.','. Құрамын нақтылау керек.')
  if(s.step==='review'&&(raw===confirm||/^(подтвердить|подтверждаю|растаймын|подтвердить заказ)$/.test(t))&&s.review===receipt){
   const ticket={kind:'order',r:q.parts.length>1?null:r,restaurants:q.parts.map(v=>({...v,location:s.mode==='delivery'?location:R[v.r].branches[R[v.r].branches.length>1?s.branch:0].address})),family:s.family||null,lines:s.cart,quote:q,mode:s.mode,zone:s.zone,location,at:s.at,pay:s.pay,diets:s.diets,split:s.split||null,spice:s.spice,people:s.people,budget:s.budget}
   reset()
   return out(L('Тестовый заказ передан оператору. Ожидайте проверки. Оплата не проводилась.','Сынақ тапсырысы операторға жіберілді. Төлем жасалған жоқ.')+'\n'+receipt,[again],[],ticket)
  }
  s.review=receipt
  return next('review',prefix+receipt+L('\nВсё верно? Окончательную цену подтвердит оператор.','\nБарлығы дұрыс па? Соңғы бағаны оператор растайды.'),[confirm,...modes,again])
 }
 function offerBasket(proposal){
  if(!proposal)return
  if(proposal.error)return out(proposal.error,resume())
  const {text,...bundle}=proposal
  s.bundle=bundle;s.step='bundle';s.review=null;s.extra=null;s.capConsent=null
  return out(text,[bundle.label,bundle.cart?L('Не менять','Өзгертпе'):L('Не добавлять','Қоспау')])
 }
 function separateOrder(){
  if(!s.cart.length||!p.topic||p.changedFrom)return
  const original=parse(raw,s)
  return offerBasket(crossKitchen(c,s,original,raw,now,true))
 }
 function cartLabel(lines){
  return kitchensIn(c,lines).length>1?basketSummary(c,quote(lines,s),s,k):describeOrder(c,lines,k)
 }
 function add(lines,continuing=false){
  if(!lines?.length)return out(L('Выберите доступный вариант.','Ұсынысты таңдаңыз.'),start)
  let cart=s.cart.map(pair=>[...pair])
  for(let [id,n] of lines){
   let d=by[id]
   if(!d||!Number.isInteger(n)||n<1||n>99)return out(L('Проверьте позицию и количество.','Санын тексеріңіз.'))
   if(d.conflict)return handoff('conflict',id)

   if(!hours(d.r,now,s.mode||'pickup',s.branch).available)return out(closed(d.r),[again])
   if(!c.valid(d,s,s.extra===id||!d.main))return out(L('Блюдо не подходит под ваши ограничения.','Тағам талаптарыңызға сай емес.'),[again])
   let a=cart.find(x=>x[0]===id)
   if(a)a[1]+=n
   else cart.push([id,n])
  }
  if(cart.length>30||cart.some(x=>x[1]>99))return out(L('Лимит демо — 30 строк по 99 штук.','Шек — 30 жол, әрқайсысы 99 дана.'))
  if(!c.fits(cart,s))return out(L('Это превысит бюджет. Корзина не изменена.','Бюджеттен асады. Себет өзгерген жоқ.'),[L('Снять лимит','Шекті алып тастау'),again])
  const slot=commonSlot(c,s,now,cart,s.at)
  if(!slot.available)return out(closed(slot.blocked),[again,...modes])
  if(s.at&&!slot.exact)return out(L('К выбранному времени не успеют все кухни. Измените время.','Таңдалған уақытқа барлық асүй үлгермейді. Уақытты өзгертіңіз.'),[closest,...modes])
  s.cart=cart;s.step='cart';s.review=null;s.focus=0;s.capConsent=null;s.extra=null
  if(multiple()){s.offers=[];s.parts=null;s.selected=null;s.topic=null;s.guidePlan=null}
  let msg=multiple()?cartLabel(cart)+'\n':L('В корзине ','Себетте ')+describeOrder(c,cart,k)+'. '
  const offer=upsell(msg)
  if(offer)return offer
  return continuing||s.mode==='delivery'&&!s.zone?check(msg):out(msg+L('Переходим к оформлению?','Тапсырысты рәсімдейік пе?'),[go,...modes])
 }
 if(s.bundle){
  const pending=s.bundle
  delete s.bundle;s.step=s.cart.length?'cart':'browse';s.choices=s.cart.length?[go,...modes]:start
  if(norm(raw)===norm(pending.label)||yes||/^(?:добавь все|добавить все|добавь|да добавь|барин кос|кос|иа косшы|ортақ себетке қосу)$/.test(t)){
   const proposed={...s,...pending.settings,cart:pending.cart||mergeBasket(s.cart,pending.lines)}
   const slot=commonSlot(c,proposed,now,proposed.cart,proposed.at)
   if(!slot.available||proposed.at&&!slot.exact||!c.fits(proposed.cart,proposed)||proposed.cart.some(([id])=>!c.valid(by[id],proposed,true)))
    return out(L('Условия изменились. Проверьте время и бюджет. Корзина не изменилась.','Шарттар өзгерді. Уақыт пен бюджетті тексеріңіз. Себет өзгерген жоқ.'),s.choices)
   if(s.mode!==proposed.mode||s.zone!==proposed.zone)s.branch=s.address=null
   Object.assign(s,pending.settings)
   if(pending.cart){
    s.cart=pending.cart;s.offers=[];s.step='cart';s.review=s.extra=s.capConsent=s.selected=s.topic=s.parts=null
    if(!s.cart.some(([id])=>R[by[id].r].branches.length>1))s.branch=null
    return out(L('Готово. ','Дайын. ')+cartLabel(s.cart),[go,...modes])
   }
   return add(pending.lines)
  }
  if(no||/^(не добавлять|не добавляй|коспау|жок|не менять|озгертпе)$/.test(t))return out(L('Хорошо, корзину не меняю.','Жақсы, себет өзгерген жоқ.'),s.choices)
 }
 if(s.cart.length&&p.branch>=0&&!p.topic&&/^(?:убери|удали|убрать) (?:все |все блюда )?из |барин алып таста$/.test(t)){
  const kept=s.cart.filter(([id])=>by[id].r!==p.branch)
  if(kept.length===s.cart.length)return out(L('В корзине нет блюд из ','Себетте бұл мейрамхананың тағамы жоқ — ')+R[p.branch].name+'.',resume())
  s.cart=kept;s.step=kept.length?'cart':'browse';s.review=s.extra=s.capConsent=null;s.offers=[]
  if(!kept.some(([id])=>R[by[id].r].branches.length>1))s.branch=null
  return out(kept.length?totalText(quote(kept,s)):L('Корзина пуста.','Себет бос.'),kept.length?[go,...modes]:start)
 }
 const suggestion=crossKitchen(c,s,p,raw,now)
 if(suggestion)return offerBasket(suggestion)
 let pick=raw.match(/^\+?(MK\d{3})(?: [xх×]?(\d{1,2}))?$/i),remove=raw.match(/^-(MK\d{3})$/i)
 if(pick)return add([[pick[1].toUpperCase(),Number(pick[2]||1)]])
 if(remove){
  let x=s.cart.find(a=>a[0]===remove[1].toUpperCase())
  if(x)x[1]--
  s.cart=s.cart.filter(a=>a[1]>0);s.step=s.cart.length?'cart':'browse';s.review=null;s.extra=null;s.capConsent=null
  if(!s.cart.some(([id])=>R[by[id].r].branches.length>1))s.branch=null
  if(multiple()||s.mode==='delivery'&&s.cart.length)return out(totalText(quote(s.cart,s)),[go,...modes])
  return out(L('Сумма блюд ','Тағамдар ')+money(subtotal(s.cart)),s.cart.length?[go]:start)
 }
 if(s.step==='extra'&&s.extra&&/(?:сколько|итог|выйдет|если|цена|канша|нэше|неше)/.test(t)&&/без него|без нее|без этого|с ним|с ней|если добав|если возьм|косса|коспаса/.test(t)){
  const amount=lines=>{const q=quote(lines,s);return (q.fee?L('от ','кемінде '):'')+money(q.total)}
  return out(L('Сейчас ','Қазір ')+amount(s.cart)+L('. Если добавить ','. Қоссақ — ')+by[s.extra].name+' — '+amount([...s.cart,[s.extra,1]])+L('. Добавить?','. Қосайын ба?'),resume())
 }
 if(/^(?:(?:покажи|покажите|что|че|сколько|что там|что у нас|что у меня) )?(?:в |в моей )?(?:корзин[аеу]|мой заказ|в заказе|себет(?:те|ти|имде|имизде)?|корзинаны|корзинада)(?: не бар| не калды| не калд[ыи]| корсет(?:ши)?| сейчас| осталось| у нас| пожалуйста)?$/.test(t))
  return out(s.cart.length?L('В корзине ','Себетте ')+cartLabel(s.cart):L('Корзина пока пустая.','Себет бос.'),resume())
 if(s.split&&p.diets.includes(1)&&p.people>0&&p.people<s.people&&!/нас |биз /.test(t)){
  s.partialMilk=p.people
  return out(L('Из '+s.people+' гостей без мяса — '+s.split.veg+', без молочного — '+p.people+'. Есть ли гости с обоими ограничениями? Состав нужно проверить на кухне.','Барлығы '+s.people+' адам. Ет жемейтіндер саны — '+s.split.veg+', сүт өнімдерін тұтынбайтындар — '+p.people+'. Екі шектеуі де бар адам бар ма? Құрамын асүйден нақтылау керек.'),[L('Оператор','Оператор'),again])
 }
 if(s.partialMilk&&/^(?:да|нет|есть|нет таких|никто|нет не пересекаются|ия|жок|бар|ешким|никого|да есть)(?: |$)/.test(t)){
  s.overlap=!/^(?:нет|жок|никто|ешким|никого)/.test(t)
  s.diets=[...new Set([...s.diets,1])]
  return handoff('diet',s.offers[s.focus||0]?.[0]?.[0])
 }
 if(s.partialMilk&&!s.hold)return out(L('Среди тех, кто не ест мясо, есть гости, которым также нельзя молочное?','Ет жемейтін қонақтардың арасында сүт өнімдерін де тұтынбайтындар бар ма?'),[L('Да','Иә'),L('Нет','Жоқ')])
 const mix=mixedParty(p,s)
 if(mix?.ask||mix&&s.cart.length)return out(s.cart.length?L('Для раздельного подбора начните новый заказ. Текущую корзину сохранил.','Бөлек таңдау үшін жаңа тапсырыс бастаңыз. Себет сақталды.'):L('Сколько порций нужно без мяса и сколько с мясом? Например, «одна без мяса и три с мясом».','Неше порция етсіз, нешеуі етпен? Мысалы, «бір етсіз, үш етпен». '),resume())
 if(mix){if(p.topic&&/остальн|другим|калган/.test(t)&&!['мясо','овощ'].includes(p.topic))mix.requested=p.topic
  p.people=mix.total;p.generic=true;p.intent=-1;p.topic=null;p.diets=p.diets.filter(d=>d!==2)}
 if(s.step==='offers'&&s.offers.length&&!p.question&&!p.diets.length&&!p.spice&&p.budget==null&&!p.topic&&/^(?:арзанын алайык|арзанын аламын|(?:ладно |ок |тогда )?(?:давай|возьму|беру|добавь|аламыз|алайык) (?:тот что |тот который |самый |самую )?(?:дешевле|дешевый|дешевую|подешевле|арзанын|арзанырагын))$/.test(t)){
  return add(s.offers.slice().sort((a,b)=>subtotal(a)-subtotal(b))[0])
 }
 const advice=!p.unlisted&&!mix&&!parts.length&&!(s.step==='offers'&&ref.number!=null&&!s.offers[ref.number])&&consult(c,s,p,ref,now)
 if(advice){
  if(advice.step)s.step=advice.step
  if(advice.pair&&s.step==='offers'&&!s.cart.length){
   const original=ref.lines
   s.offers=[[...original,[advice.pair,1]],original];s.focus=0
   return out(advice.text,[L('Вариант 1','Нұсқа 1'),L('Вариант 2','Нұсқа 2')],s.offers.map((lines,i)=>({r:by[lines[0][0]].r,lines,reason:i?L('Без напитка','Сусынсыз'):L('С напитком','Сусынмен')})))
  }
  if(advice.pair&&s.cart.length&&s.step!=='review'){
   s.extra=advice.pair;s.asked=true;s.capConsent=null
   return next('extra',advice.text+L(' Добавить?',' Қосайын ба?'),[L('Да','Иә'),L('Нет','Жоқ')])
  }
  return {...out(advice.text,advice.choices||resume()),openMenu:advice.openMenu,ai:advice.ai}
 }
 if(!s.cart.length&&!s.offers.length&&s.step==='browse'&&!p.topic&&!p.unlisted&&!p.budget&&!p.diets.length&&!p.spice&&p.people<1&&!p.mode&&t.length<80&&/тяжелый день|день был тяжел|трудный день|вымотал|очень устал|сил нет|шаршадым|шаршадык|ауыр кун|кун ауыр/.test(t))
  return dialog('clarify',out(L('Похоже, день был непростым. Подобрать что-нибудь горячее или хочется лёгкого перекуса?','Күніңіз ауыр өткен сияқты. Ыстық тамақ па, әлде жеңіл тағам ба?'),[L('Что-нибудь горяченькое','Ыстық тамақ'),L('Полегче','Жеңіл тағам')]))
 const chat=mix||p.unlisted||p.noFast||ref.more&&/что еще там|что там еще/.test(t)?null:smalltalk(c,s,p,ref,now)
 if(chat)return dialog(/^(?:прив|добр|здра|сал[ае]м|хай|здар|ку$|кайырлы|асс?ала|как дела|как ты|как сам|как настроение|калайсын|калын калай|как жизнь|hi$|hello$)/.test(t)?'chat':null,out(chat,resume()))
 if(s.step==='offers'&&ref.number!=null&&!s.offers[ref.number]&&s.offers.length>1)return out(L('Такого номера нет. Выберите от 1 до ','Мұндай нөмір жоқ. 1–')+s.offers.length+L('.',' аралығынан таңдаңыз.'),resume())
 if(s.step==='offers'&&ref.number!=null&&!s.offers[ref.number])return out(L('Сейчас есть только один подходящий вариант. Показать другие?','Әзірге бір нұсқа ғана бар. Басқасын іздейік пе?'),resume())
 const response=mix||p.unlisted||p.noFast||ref.more&&/что еще там|что там еще/.test(t)||/кымбат екен|тым кымбат/.test(t)?null:answer(c,s,p,ref,now)
 if(response)return out(response,resume())
 if(/^(покажи корзину|корзина|мой заказ|себет)$/.test(t)){
  return out(s.cart.length?describeOrder(c,s.cart,k):L('Корзина пока пустая.','Себет бос.'),resume())
 }
 if(s.cart.length&&yes&&s.step==='cart')return check()
 if(s.cart.length&&no&&s.step==='cart')return out(L('Хорошо, оставлю в корзине. Что изменить?','Жақсы, себетте қалдырайын. Нені өзгертеміз?'),[go,again])
 if(s.cart.length&&no&&s.step==='mode')return out(L('Хорошо, пока не оформляю. Хотите что-нибудь изменить?','Жақсы, әзірге рәсімдемеймін. Бірдеңе өзгертеміз бе?'),[go,again])
 // A change of party size is a replacement, never another full order.
 const resize=s.cart.length&&p.people>0&&!p.topic&&!p.mode&&!p.zone&&!parts.length&&!p.diets.length&&!p.spice&&!p.budget&&p.at==null&&p.after==null&&!p.adults&&/(?:^| )(?:нас|на |для |чел|персон|адам|биз |екеум|ушеум|тортеум|гост|двое|трое|четверо|пятеро)/.test(t)
 if(resize){
  const mains=s.cart.filter(([id])=>by[id].main)
  if(s.split&&mains.length===2&&p.people>s.split.veg&&p.people<=99&&!p.question){
   const split={...s.split,total:p.people,meat:p.people-s.split.veg}
   const budget=s.limitPerGuest?s.limitPerGuest*p.people:s.budget
   const cart=s.cart.map(([id,n])=>[id,!by[id].main?n:c.valid(by[id],{...s,diets:[...s.diets,2]})?split.veg:split.meat])
   if(!mixedValid(c,{...s,split},cart)||!c.fits(cart,{...s,budget}))return out(L('Не получается сохранить условия. Корзину не меняю.','Шарттарды сақтау мүмкін болмады. Себет өзгерген жоқ.'),resume())
   Object.assign(s,{split,budget,people:p.people,cart,step:'cart',review:null,extra:null,capConsent:null})
   return out(L('Без мяса оставил '+split.veg+' порц., с мясом — '+split.meat+'. ','Етсіз '+split.veg+' порция, етпен '+split.meat+' порция қалдырдым. ')+describeOrder(c,cart,k),[go,L('Верни как было','Артқа')])
  }
  if(mains.length!==1||by[mains[0][0]].cap!==1||s.family||p.people>99)
   return out(L('Уточните, сколько порций каждого блюда оставить. Например, «сделай две порции плова».','Әр тағамнан неше порция қалдырамыз? Мысалы, «палау екі дана болсын».'),resume())
  const nextCart=s.cart.map(([id,n])=>[id,id===mains[0][0]?p.people:n])
  const budget=s.limitPerGuest?s.limitPerGuest*p.people:s.budget
  if(!c.fits(nextCart,{...s,budget}))return out(L('Новые порции выйдут за бюджет. Оставил корзину без изменений.','Жаңа порциялар бюджеттен асады. Себет өзгерген жоқ.'),resume())
  if(p.question){
   s.resize=p.people;s.step='resize';s.review=null;s.capConsent=null
   return out(describeOrder(c,nextCart,k)+L('. Заменить прежнее количество?','. Порция санын өзгертейін бе?'),[L('Да','Иә'),L('Нет','Жоқ')])
  }
  s.people=p.people;s.budget=budget;s.cart=nextCart;s.step='cart';s.review=null;s.capConsent=null;s.extra=null
  return out(L('Изменил число порций. ','Порция санын өзгерттім. ')+describeOrder(c,s.cart,k)+L('. Оформляем?','. Рәсімдейік пе?'),[go,L('Верни как было','Артқа')])
 }
 if(s.step==='resize'&&s.resize){
  const count=s.resize
  s.step='cart';s.resize=null
  if(yes)return turn(c,s,k?count+' адамға':'нас '+count,now)
  if(no)return out(L('Оставил как было. ','Бұрынғысын қалдырдым. ')+describeOrder(c,s.cart,k),[go,again])
 }
 const edit=staged||(s.cart.length&&!parts.length&&!p.diets.length&&!p.spice&&!p.budget?changeCart(c,s,p,ref):null)
 if(edit){
  if(edit.invalidCount)return out(L('Проверьте количество. В корзине ','Санын тексеріңіз. Себетте ')+describeOrder(c,s.cart,k),resume())
  if(edit.ambiguous)return out(L('Какую позицию изменить? Напишите название и количество.','Қай тағамды өзгертеміз? Атауын және санын жазыңыз.'),resume())
  if(edit.missing){
   const elsewhere=separateOrder()
   if(elsewhere)return elsewhere
  }
  if(edit.missing)return out(L('Здесь такой позиции не нашёл. Оставил заказ без изменений.','Бұл тағамды таппадым. Тапсырыс өзгерген жоқ.'),resume())
  const cart=edit.lines
  const proposed={...s}
  if(edit.details){
   if(p.mode&&p.mode!==s.mode){proposed.mode=p.mode;proposed.zone=proposed.address=proposed.branch=null}
   if(p.zone){proposed.mode='delivery';proposed.zone=p.zone;proposed.address=proposed.branch=null}
   if(p.payment!=null)proposed.pay=payment[p.payment]
  }
  if(cart.some(([id,n])=>n<1||n>99||!Number.isInteger(n)||!c.valid(by[id],s,!by[id].main)||!hours(by[id].r,now,proposed.mode||'pickup',proposed.branch).available)||cart.length>30)
   return out(L('Не могу внести эту правку с учётом времени и ограничений. Корзина не изменилась.','Уақыт пен шектеулерге байланысты өзгерте алмадым. Себет өзгерген жоқ.'),resume())
  if(cart.length&&!mixedValid(c,s,cart))return out(L('Сколько порций оставить без мяса и с мясом? Корзину пока не меняю.','Етсіз және етпен неше порция қалдырайын? Себет әзірге өзгерген жоқ.'),resume())
  if(!c.fits(cart,proposed))return out(L('Это выйдет за лимит. В корзине по-прежнему ','Шектен асады. Себет өзгерген жоқ. ')+describeOrder(c,s.cart,k)+'.',resume())
  if(edit.details&&cart.length){
   if(p.at!=null||p.after!=null||p.soon){
    const r=by[cart[0][0]].r,mode=proposed.mode||'pickup'
    let target=p.at!=null?day(now)+p.at+(p.tomorrow?1440:0):p.after!=null?now+p.after:hours(r,now,mode,proposed.branch).first.at
    if(p.at!=null&&target<now&&p.at<180&&now-day(now)>=1320)target+=1440
    if(!commonSlot(c,proposed,now,cart,target).exact)return out(L('К этому времени не успеем. Пока сохранил прежний заказ.','Бұл уақытқа үлгермейміз. Әзірге тапсырыс өзгерген жоқ.'),resume())
    proposed.at=target
   }
   Object.assign(s,proposed,{declined:true})
  }
  if(edit.replace&&cart.length&&by[cart[0][0]].r!==rid()){s.branch=null;s.at=null}
  if(!cart.some(([id])=>R[by[id].r].branches.length>1))s.branch=null
  s.cart=cart;s.step=cart.length?'cart':'browse';s.review=null;s.capConsent=null;s.extra=null;if(!cart.length){s.offers=[];s.split=null;s.parts=null}
  if(cart.length&&edit.details){
   const summary=[L('В корзине ','Себетте ')+describeOrder(c,cart,k),s.mode&&modes[+(s.mode==='pickup')],s.pay].filter(Boolean)
   return check(summary.join(' · ')+'.\n')
  }
  return out(cart.length?L('Готово. В корзине ','Дайын. Себетте ')+cartLabel(cart)+'.':L('Убрал. Корзина теперь пуста.','Алып тастадым. Себет бос.'),[...(cart.length?[go]:start),L('Верни как было','Артқа')])
 }
 if(s.step==='offers'&&p.question&&ref.number!=null&&!p.topic&&!p.spice&&!p.diets.length&&!ref.select&&ref.lines){
  s.focus=ref.number
  return out(describeOrder(c,ref.lines,k)+L('. Добавить в корзину?','. Себетке қосайын ба?'),resume())
 }
 if((no||yes)&&s.step==='review'&&!yes)return next('cart',L('Проверьте корзину. Заказ пока не передан.','Себетті тексеріңіз. Тапсырыс жіберілген жоқ.'),[go,again])
 if(s.step==='extra'&&s.zone&&addresses[s.zone]?.includes(raw)){
  s.address=raw;s.capConsent=null;s.declined=true;s.step='cart'
  return check()
 }
 if(s.step==='extra'){
  const allow=/^(да увеличить лимит|иа шекти котеру|да повышай|увеличить лимит)$/.test(t)
  if(allow||yes||/^(добавляй|да добавь|да давай|добавьте|хочу это|косыныз)$/.test(t)){
   if(s.capConsent&&!allow)return out(L('Подтвердите новый лимит ','Жаңа шекті растаңыз ')+money(s.capConsent)+'.',resume())
   if(s.capConsent&&allow){s.budget=s.capConsent;s.limitPerGuest=null}
   s.capConsent=null
   return add([[s.extra,1]],true)
  }
  if(no||/^(не добавляй|без этого|только это|больше ничего|не надо спасибо|не нужно спасибо)$/.test(t)){
   s.step='cart';s.capConsent=null;s.declined=true
   return check()
  }
 }
 if(/^(показать все кухни|барлык асхана|другая кухня|другую кухню)$/.test(t)){
  s.topic=null;s.selected=null;s.intent=-1;s.mood=null;s.parts=null;s.offers=[];s.step='browse';p.generic=true;p.intent=-1
 }
 if(s.cart.length&&/передум/.test(t)&&!p.mode&&!p.zone&&p.payment==null&&p.at==null&&p.after==null&&!p.soon&&!p.budget&&!/замени весь заказ|хочу заново/.test(t)){
  return out(L('Что поменять? Пока оставил в корзине ','Нені өзгертейік? Әзірге себетте ')+describeOrder(c,s.cart,k)+'.',resume())
 }
 if(!s.cart.length&&/передум|лучше вместо/.test(t)||/замени весь заказ|хочу заново|баска тапсырыс/.test(t)){
  const {people,budget,diets,spice}=s
  reset();Object.assign(s,{people,budget,diets,spice})
  if(!p.topic&&p.intent<0)return out(L('Убрали прежний выбор. Что подобрать вместо него?','Алдыңғы таңдауды алып тастадым. Орнына не қалайсыз?'),start)
 }
 if(/(?:^| )(не хочу|не люблю|не надо|не нравится|не предлагай|кроме)/.test(t)&&p.topic&&!p.spice){
  s.avoid=p.topic;s.topic=null;s.intent=-1;s.selected=null;s.offers=[];s.parts=null;s.flavors=[];ref.more=false
  p.topic=null;p.intent=-1;p.generic=true;p.clean=''
  s.step='browse'
 }else if(p.topic===s.avoid)s.avoid=null
 const browsing=s.step==='offers'||s.step==='overOffer'
 if(browsing&&no)ref.more=true
 if(browsing&&s.askCuisine&&(yes||ref.agree)){
  p.topic=null;s.topic=null;s.mood=null;s.intent=-1;s.selected=null;s.parts=null;s.offers=[];s.step='browse'
  p.generic=true;p.intent=-1;p.branch=-1
 }
 if(s.askCuisine)s.askCuisine=false
 const intentToTake=browsing&&!p.unlisted&&!p.mood&&!p.changedFrom&&!parts.length&&!p.clearSpice&&!p.question&&s.offers.length&&!ref.cheaper&&!ref.more&&!p.spice&&!p.diets.length&&
  (yes||ref.number!=null||ref.select||ref.agree||p.mode&&!p.topic&&!p.generic||p.zone&&!p.topic||/^(хочу этот|этот|давайте|можно его|в корзину|оформляем|жарайды)$/.test(t))&&
  (!p.topic||ref.explicit!=null)&&(!p.budget||ref.select)&&!/(не хочу|не надо|не бери|не добав|не заказыва|не берем|не будем|не выбира)/.test(t)&&!(p.people>0&&ref.number==null&&!yes)&&!/(?:^| )(не (?:эт|перв|втор)|алмаймын|керек емес|унамады)/.test(t)
 if(browsing&&/^(?:нет |жок )?(?:не (?:этот|это|его|первый|второй)|унамады|алмаймын|керек емес)$/.test(t))ref.more=true
 if(browsing&&/^(не хочу|мне не нравится|нет не хочу|что еще|еще|покажи еще|другое|давай другое|баска нуска)$/.test(t))ref.more=true
 if(intentToTake&&s.step==='overOffer')return out(L('Сначала подтвердите изменение бюджета.','Алдымен шекті өзгертуді растаңыз.'),resume())
 if(intentToTake&&!s.offers[ref.index])return out(L('Сейчас есть только один вариант. Добавить его?','Қазір бір нұсқа бар. Қосайын ба?'),resume())
 if(intentToTake&&p.at==null&&p.after==null&&!p.soon&&!p.mode&&!p.zone&&!p.budget&&p.payment==null){
  const chosen=s.offers[ref.index],qty=portionCount(t)
  if(qty!=null&&chosen.length!==1)return out(L('Для какой позиции поменять количество?','Қай тағамның санын өзгертейін?'),resume())
  return add(qty==null?chosen:[[chosen[0][0],qty]])
 }
 if(intentToTake)p.people=-1
 if(/снять лимит|без лимита|шекти алып/.test(t)){
  s.budget=null;s.limitPerGuest=null
  if(s.cart.length)return check()
  if(!s.offers.length&&(s.parts?.length||s.split||s.family)){p.generic=true;p.intent=-1;ref.more=true}
  if(s.offers.length){s.step='offers';return out(L('Лимит снят. Добавить вариант?','Шек алынды. Қосайын ба?'),s.offers.map((_,i)=>L('Вариант ','Нұсқа ')+(i+1)))}
 }
 if(s.step==='branch'&&rid()>=0){
  let i=R[pickupVenue()].branches.findIndex(b=>b.address===raw)
  if(i>=0){s.branch=i;s.at=null;return check()}
 }
 if(s.step==='address'&&addresses[s.zone]?.includes(raw)){s.address=raw;return check()}
 if(s.step==='address'&&/^[1-4]$/.test(t)&&addresses[s.zone]?.[+t-1]){s.address=addresses[s.zone][+t-1];return check()}
 if(s.step==='extra'&&(p.mode||p.zone||t==='оформить'||t==='расимдеу')){s.capConsent=null;s.declined=true}
 if(p.mode&&p.mode!==s.mode){s.mode=p.mode;s.zone=s.address=s.branch=null;s.review=null}
 if(p.zone){s.mode='delivery';s.zone=p.zone;s.address=null;s.branch=null;s.review=null}
 if(parts.length&&p.people>0&&!/(?:чел|гост|адам|киси|персон|нас |биз )/.test(t))p.people=-1
 if(mix){
  s.split=mix;s.family=null;s.parts=null;s.topic=null;s.intent=-1;s.diets=s.diets.filter(i=>i!==2)
 }else if(s.split&&p.people>0&&p.people!==s.split.total&&!p.topic&&!p.adults&&!s.cart.length){
  if(p.people<=s.split.veg)return out(L('Сколько порций оставить без мяса? Укажите оба количества.','Неше порция етсіз, нешеуі етпен керек?'),resume())
  s.split={...s.split,total:p.people,meat:p.people-s.split.veg}
 }else if(!s.cart.length&&(p.topic||p.adults||p.diets.includes(2)))s.split=null
 if(p.people>0)s.people=p.people
 if(p.adults&&p.kids)s.family={adults:p.adults,kids:p.kids}
 else if(p.people>0&&s.family&&s.people!==s.family.adults+s.family.kids)s.family=null
 if(p.budget!=null){s.limitPerGuest=p.perPerson?p.budget:null;s.budget=p.budget;s.review=null}
 if(s.limitPerGuest&&s.people)s.budget=s.people*s.limitPerGuest
 if(p.noFast!=null){s.noFast=p.noFast;s.topic=null;s.selected=null;s.parts=null;s.intent=-1}
 if(p.economy)s.economy=true
 if(p.spice||p.clearSpice)s.spice=p.spice
 if(s.family){s.diets=s.diets.filter(i=>i!==3);p.diets=p.diets.filter(i=>i!==3)}
 s.diets=[...new Set([...s.diets,...p.diets])]
 if(s.cart.length&&s.noFast&&[0,2].includes(rid())){s.noFast=false;return out(L('В корзине фастфуд. Для подбора другой кухни начните новый заказ.','Себетте фастфуд бар. Басқа асхана үшін жаңа тапсырыс бастаңыз.'),[again,go])}
 if(s.cart.length&&s.cart.some(([id])=>!c.valid(by[id],s,true)))return handoff('diet')
 let timeNote=''
 if(p.at!=null||p.after!=null||p.soon||raw===closest||/как можно скорее|ближайш|ен жакын/.test(t)){
  const requestedRestaurant=rid()>=0?rid():intentToTake?by[ref.lines[0][0]].r:p.branch
  let a=timing(requestedRestaurant)
  let target=p.at!=null?day(now)+p.at+(p.tomorrow?1440:0):p.after!=null?now+p.after:a.first.at
  if(p.at!=null&&target<now&&p.at<180&&now-day(now)>=1320)target+=1440
  let r=requestedRestaurant
  let ok=multiple()?commonSlot(c,s,now,s.cart,target).exact:r>=0?hours(r,now,s.mode||'pickup',s.branch,target).exact:R.some((_,i)=>hours(i,now,s.mode||'delivery',null,target).exact)
  if(!ok){
   s.at=null
   timeNote=L('Так не успеем. Нужно минимум 60 минут с учётом часов работы. Ближайшее время — ','Кемінде 60 минут қажет. Жұмыс уақытын ескергенде ең жақын уақыт — ')+date(a.first.at)+'.\n'
   if(!p.topic&&!intentToTake&&!p.unlisted)return next('time',timeNote,[closest,...modes])
  }else{s.at=target;timeNote=L('Выбрано ','Таңдалды ')+date(target)+'.\n'}
 }
 if(/(^| )(картой|карт[аы]|наличн|колма кол|кас[пб]и|картамен)/.test(t))s.pay=payment[+(/налич|колма/.test(t))]
 if(p.payment!=null)s.pay=payment[p.payment]
 if(intentToTake){
  let result=add(ref.lines,true)
  if(timeNote&&!result.text.includes(timeNote))result.text=timeNote+result.text
  return result
 }
 if(s.cart.length){
  if(!p.topic&&(p.mode||p.zone||p.payment!=null||timeNote||/оформ|расимдеу|подтверд|растай|корзин|себет|^карт|^налич|^колма|^кас[пб]и/.test(t)||p.budget!=null||['time','pay','address','branch','review'].includes(s.step)&&!p.generic&&p.branch<0))return check(timeNote)
 }
 if(!s.cart.length&&!p.topic&&p.branch<0&&!p.generic&&!p.budget&&p.people<1&&!p.diets.length&&!p.spice&&(p.mode||p.zone||timeNote)){
  if(s.mode==='delivery'&&!s.zone)return next('zone',timeNote+L('Куда доставить?','Қайда жеткізу керек?'),zones)
  return out(timeNote+L('Какое блюдо подобрать и на сколько человек?','Қандай тағам және неше адамға керек?'),start)
 }
 if(s.cart.length&&s.step==='extra'&&!p.topic&&!p.spice&&!p.diets.length&&!p.generic&&p.branch<0&&p.intent<0)return out(L('Оставить заказ как есть или добавить ','Тапсырысты сол күйде қалдырайын ба, әлде ')+by[s.extra].name+L('?',' қосайын ба?'),resume())
 if(/^(нет|неа|не знаю|я не знаю чего хочу|я не знаю|не знаю что выбрать|не знаю что хочу|не знаю чего хочется|что посоветуете|посоветуй что нибудь|не билем|не жесем болады|кандай тагамдар бар|не усынасыз|не усынар един|не усынасын|не жеймин|не алсам болады|на твой вкус|удиви меня|не определил[а-я]*|сам выбери|билмеймин|озин танда)$/.test(t)&&!browsing){
  if(!s.people)return dialog('guests',next('guests',L('Давайте начнём с простого. На сколько человек подобрать еду?','Алдымен неше адамға керек екенін айтыңызшы.'),[L('На одного','Бір адамға'),L('На двоих','Екі адамға'),L('На троих','Үш адамға')]))
  p.generic=true
 }
 if(/^(а |ну )?(что (есть|у вас есть|вы можете предложить|есть у вас|посоветуешь|можешь предложить)|хочу (что нибудь |чего то )?вкусно(е|го)|какие варианты|что поесть|помоги выбрать|что выбрать|тамак керек пе|покажи меню|можно меню)$/.test(t)&&!s.people&&!s.offers.length)
  return next('guests',L('На сколько человек подобрать? Можете сразу указать бюджет или любимую кухню.','Неше адамға керек? Бюджетті немесе ұнайтын асхананы жаза аласыз.'),[L('На одного','Бір адамға'),L('На двоих','Екі адамға'),L('На компанию','Компанияға')])
 if(/^(ты |а )?(ты )?(тупой|дурак|что|чего|не понял[а]?|ты не понял|не то|в смысле|чем занимаешься|почему так|привет как дела|ау|эй|эй ты|алло)$/.test(t)||!t)
  return out(L('Давайте уточним. Какое блюдо, кухню или сумму взять за основу?','Нақтылайық. Қандай тағамды, асхананы немесе соманы ескерейін?'),resume())
 if(!p.unlisted&&!p.clearSpice&&p.branch<0&&!p.topic&&p.intent<0&&!p.generic&&!p.budget&&p.people<1&&!p.spice&&!p.diets.length&&!p.mood&&!ref.more&&!ref.cheaper&&!/хочу|закаж|дайте|можно|есть ли|нуж[ен]|керек|еда|пожалуйста/.test(t)&&!c.all.some(d=>t.length>=3&&(d.title.includes(t)||t.includes(d.title)))){
  if(s.cart.length)return out(L('Сейчас в корзине ','Себетте ')+describeOrder(c,s.cart,k)+L('. Что изменить? Можно написать «убери одну порцию» или «оформить».','. Нені өзгертейік? «Біреуін алып таста» немесе «рәсімдеу» деп жазыңыз.'),resume())
  if(s.offers.length)return dialog('question',out(L('Мы обсуждали ','Соңғы ұсынысым — ')+describeOrder(c,ref.lines||s.offers[0],k)+L('. Что уточнить — состав, цену или другой вариант?','. Құрамын, бағасын білгіңіз келе ме, әлде басқа нұсқа керек пе?'),resume()))
  return dialog('clarify',out(L('Не совсем понял. Назовите блюдо или кухню, например «плов» или «азиатская». Могу подобрать по бюджету.','Толық түсінбедім. Тағам атауын не бюджетті жазыңыз. Мысалы, «екі адамға палау».'),resume()))
 }
 p.office=/офис|коллег|на работу|бизнес ланч/.test(t)
 if(ref.more&&ref.lines&&!s.cart.length&&/что еще (?:у них|там)|что там еще|у них еще|тағы не бар|онда тагы не/.test(t)){
  p.branch=by[ref.lines[0][0]].r;p.topic=null;s.topic=null;s.parts=null;s.intent=-1
  p.skip=s.offers.map(group=>JSON.stringify(group))
  p.intent=-1;s.flavors=[];p.generic=true
 }
 const refine=!p.unlisted&&(s.offers.length||s.parts?.length||s.topic)&&!p.topic&&p.branch<0&&(p.clearSpice||ref.more||ref.cheaper||p.spice||p.diets.length||p.mood||p.people>0&&p.intent<0||p.budget!=null&&p.intent<0)
 if(refine){
  p.refine=true;p.generic=false;p.intent=-1
  if(ref.more&&s.offers.length)p.skip=[...new Set([...(s.shown||[]),...s.offers.map(x=>JSON.stringify(x))])]
  if(ref.cheaper&&(ref.lines||s.offers.length))p.cheaper=subtotal(ref.lines||s.offers[0])
  if(!p.spice&&!p.diets.length&&/^(а )?(можно |давай )?(без ограничений|любая острота|любой остроты)$/.test(t))s.spice=null
 }
 if(p.mood)s.mood=p.mood
 if(p.mood&&!p.topic&&!refine){p.intent=-1;p.generic=true}
 if(!refine&&p.topic&&s.topic!==p.topic)s.mood=p.mood
 if(!refine)s.flavors=p.flavors
 else if(p.flavors.length)s.flavors=p.flavors
 if(s.diets.includes(5))s.flavors=s.flavors?.filter(x=>x!=='куриц')
 if(s.diets.includes(6))s.flavors=s.flavors?.filter(x=>x!=='говядин')
 if(s.diets.includes(4))s.flavors=s.flavors?.filter(x=>!['кревет','лосос'].includes(x))
 if(s.diets.includes(2))s.flavors=s.flavors?.filter(x=>!['кревет','лосос','куриц','говядин','баран'].includes(x))
 if(!refine&&p.branch<0&&p.topic&&s.selected!=null&&/^(а |там |у них |тогда |и )/.test(t))p.branch=s.selected
 if(p.topic)s.topic=p.topic
 else if(p.intent>=0||p.branch>=0||p.generic&&s.step!=='guests')s.topic=null
 if(p.intent>=0||p.topic||p.generic)s.intent=p.intent
 if(p.branch>=0)s.selected=p.branch
 else if(s.selected!=null&&(s.step==='guests'||p.refine||(!p.topic&&p.intent<0&&(p.spice||p.people>0||p.budget||p.diets.length))))p.branch=s.selected
 else s.selected=null
 if(s.people>99){s.people=0;return handoff('question')}
 if(!s.people&&/на компанию|компанияга|компанию друзей/.test(t))return next('guests',L('Сколько будет гостей? Можно сразу указать бюджет.','Неше адамға? Бюджетті де жазыңыз.'),[L('На четверых','Төрт адамға'),L('Нас пятеро','Бес адамға'),L('12 человек','12 адамға')])
 if(!s.people&&s.budget!=null&&!p.unlisted&&!parts.length&&!s.parts?.length&&!s.topic&&p.branch<0&&!s.cart.length&&!s.offers.length)
  return next('guests',L(s.limitPerGuest?'На сколько человек заказать по '+money(s.limitPerGuest)+'?':'На сколько человек подобрать еду за '+money(s.budget)+'?','Неше адамға тамақ таңдаймыз?'),[L('На одного','Бір адамға'),L('На двоих, не острое','Екі адамға, ащы емес'),L('На троих','Үш адамға')])
 if(refine&&p.spice==='mild'&&p.budget==null&&p.people<1&&!p.diets.length&&ref.lines?.every(([id])=>c.valid(by[id],s))){
  const original=ref.lines
  s.offers=s.offers.filter(lines=>lines.every(([id])=>c.valid(by[id],s)))
  s.focus=s.offers.indexOf(original)
  const intro=original.length>1?L('Оба блюда отмечены как неострые. ','Екі тағам да ащы емес деп белгіленген. '):L('По отметке в меню этот вариант неострый. ','Мәзірде бұл тағам ащы емес деп белгіленген. ')
  return out(intro+warn+'\n'+describeOrder(c,original,k)+L('. Оформляем?','. Рәсімдейік пе?'),[L('Да','Иә'),L('Другой вариант','Басқа нұсқа')])
 }
 if(parts.some(a=>a.topic==='донер'&&/куриц|курин|тауык/.test(a.words)))return handoff('conflict','MK009')
 if(parts.length&&!s.split){
  s.parts=parts.map(({topic,qty,flavors})=>({topic,qty,flavors}))
  s.topic=null
 }else if(!refine)s.parts=null
 const bundle=s.split?[]:parts.length?parts:refine&&s.parts?.length?s.parts.map(x=>({...x,words:x.flavors.join(' ')})):[]
 if(bundle.length||s.family||s.split&&!s.cart.length){
  const build=state=>bundle.length?combine(c,state,p,bundle,now):state.split?mixedOptions(c,state,p,now):familyOptions(c,state,p,now)
  const candidates=build(s)
  const sets=candidates.filter(a=>(!p.cheaper||a.cost<p.cheaper)&&!p.skip?.includes(JSON.stringify(a.lines)))
  if(!sets.length&&candidates.length)return out(L('Других наборов с такими условиями не нашёл. Оставим прежний вариант?','Осы талаптарға сай басқа жиынтық табылмады. Алдыңғысын қалдырайық па?'),resume())
  if(sets.length){
   s.step='offers';s.offers=sets.map(v=>v.lines);s.focus=0;s.shown=p.skip||[]
   const family=s.family&&!bundle.length
   let lead=family?L('Для взрослых и детей подобрал разные блюда. ','Ересектер мен балаларға бөлек тағам таңдадым. '):L('Всё есть в одном месте. ','Барлығын бір жерден алуға болады. ')
   if(s.split)lead=L('Для '+s.split.veg+' чел. — '+by[sets[0].lines[0][0]].name+' без упоминания мяса в меню. Для остальных — '+by[sets[0].lines[1][0]].name+'. Полный состав уточнит кухня.','Етсіз тағам сұраған '+s.split.veg+' адамға — '+by[sets[0].lines[0][0]].name+'. Қалғандарына — '+by[sets[0].lines[1][0]].name+'. Толық құрамын асүйден нақтылау керек.')
   if(family)lead+=L('Взрослых — '+s.family.adults+', детей — '+s.family.kids+'. ','Ересектер саны — '+s.family.adults+', бала саны — '+s.family.kids+'. ')
   if(s.spice||s.diets.length||family)lead+=L('Состав и остроту уточнит кухня. ','Құрамы мен ащылығын асүй нақтылайды. ')
   return out(timeNote+lead.trim()+'\n'+R[sets[0].r].name+' · '+describeOrder(c,sets[0].lines,k)+(sets.length===1?L('. Добавить?','. Себетке қосайын ба?'):L('. Какой вариант выберем?','. Қайсысын таңдаймыз?')),sets.map((_,i)=>L('Вариант ','Нұсқа ')+(i+1)),listGroups(sets),null,'hit:'+R[sets[0].r].name+(s.split?' · разное питание':family?' · семейный заказ':' · несколько блюд'))
  }
  if(s.budget!=null){
   const closestSet=build({...s,budget:null}).sort((a,b)=>a.cost-b.cost)[0]
   if(closestSet){
    const q=quote([...s.cart,...closestSet.lines],s)
    const diff=q.total-s.budget
    if(diff>0){
     s.offers=[];s.step='browse';s.focus=0
     return out(L('Этот набор дороже бюджета на ','Бұл жиынтық бюджеттен ')+money(diff)+L('. Вариант из ', ' артық. ')+R[closestSet.r].name+' · '+describeOrder(c,closestSet.lines,k)+L('. Можно увеличить бюджет или изменить состав.','. Бюджетті немесе құрамын өзгертуге болады.'),[L('Снять лимит','Шекті алып тастау'),again],listGroups([closestSet]).map(g=>({...g,over:true})),null,'miss:бюджет набора')
    }
   }
  }
  s.offers=[];s.step='browse'
  return out(L('Не нашёл весь набор в одном открытом ресторане с учётом условий. Что поменяем — блюда или бюджет?','Осы талаппен барлық тағамды бір ашық мейрамханадан таба алмадым. Тағамды ма, бюджетті ме, нені өзгертеміз?'),[L('Новый заказ','Жаңа тапсырыс'),L('Оператор','Оператор')],[],null,'miss:набор в одном ресторане')
 }
 let g=c.groups(p,s,now)
 if(g.noMore){s.askCuisine=!!ref.cheaper;return out(ref.cheaper?L('В этой подборке дешевле не нашёл. Попробуем другую кухню?','Бұдан арзаны табылмады. Басқа асхананы көрейік пе?'):L('Других вариантов с такими условиями не нашёл. Изменим запрос?','Басқа нұсқа табылмады. Талаптарды өзгертейік пе?'),[L('Показать все кухни','Барлық асхана'),again])}
 if(g.missing&&s.cart.length&&!g.blocked){
  const elsewhere=separateOrder()
  if(elsewhere)return elsewhere
 }
 if(g.blocked)return handoff('conflict',g.blocked.id)
 const sourceGap=unknownSource(c,p)
 const unknown=p.branch<0&&/(?:из|у|в) (?:ресторана? |кафе |кофейни |пиццерии |сети )?(?:додо|макдон|kfc|кфс|папа джонс|mcdon|(?:burger|бургер) (?:king|кинг)|starbucks|старбакс|dod[oа]|[a-z]{3,})|(?:из ресторана|в ресторане|из кафе|в кафе) [а-яa-z]{2,}/.test(t)
 let msg=timeNote+(sourceGap&&!unknown?L('Такого заведения или состава в меню группы не нашёл. Вот доступная замена.','Мұндай орын немесе құрам мәзірде жоқ. Балама ұсынамын.')+'\n':'')+(unknown?L('Такого заведения в MK Family нет. Покажу варианты из наших ресторанов.','MK Family тобында мұндай мейрамхана жоқ. Басқа нұсқалар ұсынамын.')+'\n':'')
 if(g.alert>=0)msg+=closed(g.alert)+'\n'
 else if(g.unavailable)msg+=closed(g.future.r)+'\n'
 if(g.missing&&!p.unlisted&&!unknown&&!sourceGap&&g.items.length&&p.requestCost&&s.budget!=null&&p.requestCost>s.budget){
  msg+=L('Запрошенный вариант стоит от ','Сұраған нұсқаңыздың бағасы ')+money(p.requestCost)+L(' без доставки. Это выше бюджета. Вот что подходит по сумме.',' бастап, жеткізу бөлек. Бюджеттен асады. Мына нұсқаға қараңыз.')+'\n'
 }else if(g.missing){
  if(p.branch>=0)msg+=details(p.branch)+'. '
  if(p.topic==='пицц'&&/ананас/.test(t)&&!c.all.some(d=>d.title.includes('пицц')&&d.info.includes('ананас')))msg+=L('Пиццы с ананасами в меню нет. ','Ананас қосылған пицца мәзірде жоқ. ')
  else 
  msg+=L('Точного совпадения в меню нет. Подобрал альтернативу.','Мәзірде дәл осындай тағам жоқ. Баламасын ұсынамын.')+'\n'
 }
 if(g.missing&&!g.items.length)msg=msg.replace(' Подобрал альтернативу.','').replace(' Баламасын ұсынамын.','')
 let over=!g.items.length&&g.nearest
 if(over){
  msg+=L('В бюджет ','Бюджет ')+money(s.budget)+L(' на столько гостей уложиться не получится. Вот вариант дороже, добавлю только с вашего согласия.',' жеткіліксіз. Қымбатырақ нұсқаны келісіммен ғана қосамын.')+'\n'
  g.items=[g.nearest]
  msg+=R[g.nearest.r].name+' · '+describeOrder(c,g.nearest.lines,k)+'.'
 }
 if(!g.items.length){
  s.offers=[];s.step='browse';s.focus=0
  let a=timing(-1)
  if(g.future)return out(msg+L('Сейчас заказать нельзя.','Қазір тапсырыс беру мүмкін емес.'),[...modes,again],[],null,'miss:вне часов работы')
  return out(msg+L('Сейчас подходящих вариантов нет. Ближайшее получение с учётом графика — ','Қазір нұсқа жоқ. Ең жақын уақыт — ')+date(a.first.at)+'.',[...modes,again])
 }
 s.step=over?'overOffer':'offers';s.offers=g.items.map(g=>g.lines);s.focus=0;s.shown=p.skip||[]
 const first=g.items[0],price=subtotal(first.lines)
 if(!over){
  const suggestion=describeOrder(c,first.lines,k)
  const party=['','','двоих','троих','четверых','пятерых','шестерых','семерых','восьмерых','девятерых','десятерых'][s.people]||s.people+' чел.'
  const guests=s.people>1?L('На '+party+' — ',s.people+' адамға — '):''
  if(p.cheaper)msg+=L('Нашёл дешевле на '+money(p.cheaper-price)+'. ',money(p.cheaper-price)+' үнемдеуге болады. ')
  else if(p.skip)msg+=L('Тогда как насчёт такого варианта? ','Мына нұсқа қалай? ')
  else if(p.refine&&p.people>0)msg+=L('Пересчитал порции. ','Порция санын өзгерттім. ')
  else if(p.refine&&p.budget)msg+=L('В этот бюджет укладываемся. ','Бұл сомаға сыяды. ')
  else if(p.diets.length)msg+=L('Учёл пожелания по составу. ','Құрамына қатысты өтінішіңізді ескердім. ')
  else if(!g.missing){
   const reason=explain(c,first,s)
   msg+=reason.includes(c.by[first.lines[0][0]].name)?details(first.r)+L('. Здесь есть подходящий вариант. ','. Мұнда сұраған тағамыңыз бар. '):reason+' '
  }
  msg=msg.trimEnd()+(msg.trim()?'\n':'')+guests+suggestion+(msg.includes(R[first.r].name)?'':' · '+R[first.r].name)+'.'
  if(p.budget&&s.budget!=null&&!p.refine&&s.budget>=price)msg+=L(' В пределах бюджета.',' Бюджетіңізге сай.')
  if(!s.spice&&!s.diets.length)msg+=p.refine?L(' Так лучше?',' Осылай бола ма?'):g.items.length>1?L(' Какой вариант вам ближе?',' Қайсысын таңдаймыз?'):L(' Добавить в корзину?',' Себетке қосайын ба?')
 }
 msg=msg.trimEnd()
 if(s.diets.includes(3))msg+=L(' Детское меню.',' Балалар мәзірі.')
 if(s.spice)msg+=(s.spice==='mild'?L(' Без острого. ',' Ащы емес. '):L(' Острое. ',' Ащы. '))+warn
 if(s.diets.some(i=>i!==3))msg+=L(' Состав неполный. Проверил известные ингредиенты, уточните состав у оператора.',' Құрамы толық емес. Оператордан нақтылаңыз.')
 const subject=/ананас/.test(t)&&p.topic==='пицц'?'пицца с ананасами':(['шаурм','тако','пепси','крокодил','динозавр','трюфел','дракон','единорог','хинкал','лазан','устриц','лобстер','карбонар','фалафел','хот дог','фондю','борщ'].find(term=>p.clean.includes(term))||p.topic||'другая позиция')
 const metric=over?'miss:бюджет · '+subject:unknown||sourceGap?'miss:'+(sourceGap?'неполный состав':p.topic?'нет в выбранном ресторане · '+p.topic:'нет совпадения в ресторане'):g.missing?'miss:'+subject:'hit:'+R[g.items[0].r].name+' · '+(p.topic||'подбор по меню')
 return out(msg,over?[L('Снять лимит','Шекті алып тастау'),again]:g.items.map((_,i)=>L('Вариант ','Нұсқа ')+(i+1)),g.items.map(({r,lines})=>({r,lines,reason:details(r),over:!!over})),null,metric)
}
