import {money} from './catalog.js'
import {describeOrder} from './dialog.js'
import {preferences} from './context.js'

// Read-only answers about the active selection. Never let a prediction edit a cart.
export function consult(c,s,p,ref,now){
 const {t}=p, k=s.k,L=(a,b)=>k?b:a
 if(p.allergy||p.at!=null||p.after!=null||p.budget!=null||p.diets.length||p.spice||p.payment!=null||/скидк|погод|ауа райы|шыгар|столиц|анекдот|стих|напиши код|сколько ждать|через сколько|канша уакыт|на человека|на каждого|адам басына/.test(t))return
 const offer=s.step==='offers', sets=offer?s.offers:[],lines=ref.lines
 if(/^(да|нет|ок|ага|ия|иа|жок|беру|жарайды|карта|подтвер|растай|отказ|самовывоз|доставка$|вариант |нуска |первый$|второй$|подешевле$|арзанырак$)/.test(t))return
 if(!s.cart.length&&p.branch>=0&&/что (есть|можно)|какие блюда|что пода|что готов|что у них|в меню|не бар|кандай тагам/.test(t)&&!p.topic){
  const r=p.branch
  if(!c.hours(r,now,s.mode||'pickup').available)return
  const cats=[...new Set(c.all.filter(d=>d.r===r&&d.main&&c.valid(d,s)).map(d=>d.category))].slice(0,5)
  if(cats.length)return {text:c.R[r].name+' · '+cats.join(', ')+L('. Что из этого показать?','. Қайсысын көрсетейін?'),choices:cats.slice(0,3).map(a=>a+' · '+c.R[r].name)}
 }
 if(p.branch>=0||p.topic&&p.topic!=='напитки')return
 const {kind,score}=p.prediction
 if(!p.topic&&!p.mode&&!p.zone&&!p.mood&&!s.cart.length&&p.people<1){
  if(!lines&&kind==='priceguide'&&/цен|дорог|сто[ия]|почем|бага|канша/.test(t)){
   const open=c.R.map((_,r)=>c.hours(r,now,s.mode||'pickup').available)
   const food=c.all.filter(d=>open[d.r]&&d.main&&d.cap===1&&d.weight_g<1600&&c.valid(d,s)).sort((a,b)=>a.price_kzt-b.price_kzt)
   if(food.length){
    const d=food[0]
    return {text:L('Среди доступных блюд на одного есть ', 'Бір адамға қазір ')+d.name+' · '+d.restaurant+' — '+money(d.price_kzt)+L('. На какую сумму подобрать еду?','. Қанша теңгеге таңдаймыз?'),choices:k?['3000 теңгеге дейін','5000 теңгеге дейін']:['До 3 000 ₸','До 5 000 ₸']}
   }
  }
  if(!lines&&kind==='startorder'&&!/как |калай /.test(t)&&/заказ|тапсырыс/.test(t))return {text:L('Конечно. Уже знаете, что хотите, или помочь с выбором?','Әрине. Не алатыныңызды білесіз бе, әлде бірге таңдаймыз ба?'),choices:k?['Мәзір','Тамақ керек']:['Меню','Помоги выбрать']}
 }
 if(/^(?:нормально|норм|хорошо спасибо|отлично|неплохо|все хорошо|жаксы|жаксы рахмет|жаман емес)$/.test(t)&&!lines)
  return {text:L('Отлично! На сколько человек подобрать еду?','Жақсы! Неше адамға тамақ таңдаймыз?'),step:'guests',choices:k?['Бір адамға','Екі адамға']:['На одного','На двоих']}
 const say=text=>({text})
 if((kind==='gap'||/до бесплатной|тегин жеткизуге/.test(t))&&/бесплат|тегин/.test(t)){
  const zones=p.zone||s.zone?[p.zone||s.zone]:['city','suburb']
  return say(zones.map(zone=>{
   const q=c.quote(lines||[],{mode:'delivery',zone})
   const label=zone==='city'?L('По городу','Қалада'):L('За город','Қала сыртында')
   if(q.parts.length>1)return label+' — '+q.parts.map(v=>c.R[v.r].name+' · '+(v.fee?L('до бесплатной доставки ещё ','тегін жеткізуге тағы ')+money(q.threshold-v.food)+L('',' керек'):L('уже бесплатно','жеткізу тегін'))).join(', ')
   return label+' — '+(!lines?L('бесплатно от ','тегін жеткізу ')+money(q.threshold)+L('',' бастап'):!q.fee?L('уже бесплатно','жеткізу тегін'):L('до бесплатной доставки ещё ','тегін жеткізуге тағы ')+money(q.threshold-q.food)+L('',' керек'))
  }).join('. ')+'.')
 }
 if(p.mode||p.zone||/достав|курьер|жеткизу|оплат|заказ (принят|готов)|самовывоз|оформля|когда|адрес|где вы|график/.test(t))return
 if(kind==='menu'&&/меню|мазир|ассортимент/.test(t)&&!p.topic&&p.people<1)
  return {text:L('Вот меню всех восьми ресторанов. Можно искать по названию блюда или выбрать ресторан.','Сегіз мейрамхананың мәзірі. Тағам атауын жазыңыз немесе мейрамхана таңдаңыз.'),openMenu:true}
 if(kind==='help'&&/как |калай |умееш|тут |истей|помоч|помож/.test(t))
  return say(L('Напишите, что хочется и на сколько человек. Я предложу блюда с ценами. После выбора уточню время и способ получения. Только вы подтверждаете заказ.','Не жегіңіз келетінін және адам санын жазыңыз. Бағасын көрсетемін, сосын уақытын және қалай алатыныңызды сұраймын. Тапсырысты өзіңіз растайсыз.'))
 if(!p.topic&&p.people<1&&p.intent<0&&!p.mood){
  if(kind==='greeting'&&/привет|здра|сал[ае]м|калай|калын|дела|настроен|как жизнь|пожив/.test(t)&&t.split(' ').length>2)
   return {ai:'chat',...say(L('Привет! Рад вас видеть. ','Сәлем! Қош келдіңіз! ')+(lines?L('Продолжим с последнего варианта?','Соңғы нұсқадан жалғастырамыз ба?'):L('Что хочется сегодня — пообедать плотно или немного перекусить?','Бүгін тойымды ас па, әлде жеңіл тағам ба?')))}
  if(kind==='thanks'&&/спасиб|благодар|ра[хк]мет/.test(t)&&!/^нет|^жок/.test(t))return say(L('Пожалуйста! Если что, я здесь.','Оқасы жоқ! Тағы сұрағыңыз болса, жазыңыз.'))
  if(kind==='complaint'&&score>.86&&/понял|поним|просил|туп|тусин|слуша|не то|не так|повтор/.test(t))
   return say((preferences(s)?L('Я учёл ','Ескергенім — ')+preferences(s)+'. ':'')+L('Похоже, я не так вас понял. В чём ошибся — блюдо, количество или цена?','Сізді дұрыс түсінбеген сияқтымын. Тағамды, санын әлде бағасын өзгертейік пе?'))
 }
 if(kind==='recap'&&/помн|учел|услови|пожелан|остановил|есин|не сура|тандадык/.test(t))
  return say([preferences(s),lines?(s.cart.length?L('В корзине ','Себетте '):L('Обсуждали ','Ұсынысым — '))+describeOrder(c,lines,k):null].filter(Boolean).join('\n')||L('Пока нет пожеланий. Что подберём?','Әзірге ештеңе таңдамадыңыз. Не ұсынайын?'))
 if(!lines){
  if(!p.topic&&!p.mood&&!s.people&&p.people<1&&s.step==='browse'&&(['choose','unsure'].includes(kind)||/не знаю что|что ты посоветуешь/.test(t))&&/поес|пообед|посовет|порекоменд|выбр|покуш|проголод|что можно|что (мне |бы )?взять|не знаю|что лучше|жеуге|жесем|алсам|усын/.test(t))
   return {ai:'guests',step:'guests',text:L('Давайте подберём. На сколько человек?','Таңдап көрейік. Неше адамға?'),choices:k?['Бір адамға','Екі адамға','Үш адамға']:['На одного','На двоих','На троих']}
  return
 }
 const sum=c.subtotal(lines),q=c.quote(lines,s)
 if(offer&&ref.number!=null&&['balance','total','ingredient','drink'].includes(kind))s.focus=ref.index
 if(kind==='balance'&&/хват|денег|бюджет|лимит|оста|сдач|улож|уклад|потрат|калад|жете|асып|сиям/.test(t)){
  if(s.budget==null)return say(L('Блюда стоят ','Тағам құны ')+money(sum)+L('. Какой у вас бюджет?','. Бюджетіңіз қанша?'))
  const delta=s.budget-q.total
  return say(L('Лимит ','Шек ')+money(s.budget)+L(', блюда ',', тағам ')+money(sum)+'. '+(q.fee?L('С курьером от ','Курьермен кемінде ')+money(q.total)+L('. Точную цену уточнит оператор. ','. Нақтысын оператор айтады. '):'')+(delta>=0?(q.fee?L('Останется не больше ','Ең көбі '):L('Остаток ','Қалдық ')):L('Не хватает ','Жетпейді — '))+money(Math.abs(delta))+'.')
 }
 if(kind==='drink'&&(!s.cart.length||!offer)&&/попить|запи|напит|выпить|сусын|ишем|ишу/.test(t)){
  const r=c.by[lines[0][0]].r
  const candidates=c.all.filter(d=>d.r===r&&/напитки|авторский чай|^кофе/.test(d.cat)&&c.valid(d,s,true)&&!lines.some(([id])=>id===d.id)&&c.fits([...lines,[d.id,1]],s)).sort((a,b)=>a.price_kzt-b.price_kzt)
  const d=candidates.find(d=>/айран|морс|чай /.test(d.title))||candidates[0]
  if(!d)return say(L('В этом ресторане не нашёл напиток под ваши условия. Оставим только блюда?','Бұл мейрамханада талаптарыңызға сай сусын табылмады. Тағамдарды ғана қалдырамыз ба?'))
  if(!c.hours(r,now,s.mode||'pickup').available)return
  return {text:c.R[r].name+' · '+d.name+' — '+money(d.price_kzt)+L('. Вместе за блюда и напиток ','. Тағам мен сусын бірге ')+money(sum+d.price_kzt)+'.',pair:d.id}
 }
 if(p.topic||/добавь|убери|замени|беру|давай|косшы|аламын/.test(t))return
 if(offer&&sets.length===2&&!(kind==='cheap'&&/арзанырак бир|жок па|жокпа|можно дешевле|подешевле есть/.test(t))&&['cheap','compare','choose','filling'].includes(kind)&&/дешев|дороже|выгод|арзан|тиим|сравн|айырма|салыстыр|отлич|разн|лучше|көб|кобир|кайсы|кайсын|вкус|реши|выбр|совет|рекоменд|предпоч|больш|сытне|порци|тойым|решить|дорог|салмаг|тан|популяр|чаще берут/.test(t)){
  const cost=sets.map(c.subtotal),weight=sets.map(a=>a.every(([id])=>c.by[id].weight_g>0)?a.reduce((v,[id,n])=>v+n*c.by[id].weight_g,0):null)
  const diff=Math.abs(cost[0]-cost[1]),idx=+(cost[1]<cost[0]),tag=i=>i?L('Второй','Екіншісі'):L('Первый','Біріншісі')
  let compare=sets.map((g,i)=>(i+1)+'. '+describeOrder(c,g,k)+(weight[i]?' · '+weight[i]+' г':'')).join('\n')
  if(kind==='filling'){
   if(!weight.every(Boolean)||weight[0]===weight[1])return say(compare+L('\nПо весу сравнить сытность не получится.','\nСалмағына қарап тойымдылығын анықтау қиын.'))
   s.focus=+(weight[1]>weight[0])
   return say(compare+'\n'+tag(s.focus)+L(' больше по весу. Калорийность в меню не указана.',' ауырлау. Мәзірде калориясы көрсетілмеген.'))
  }
  if(kind==='choose'){
   s.focus=diff?idx:0
   return say((/популяр|чаще берут/.test(t)?L('Статистики продаж нет. ','Сатылым туралы дерек жоқ. '):'')+L('Я бы выбрал ','Ұсынысым — ')+describeOrder(c,sets[s.focus],k)+(diff?L('. Экономия ','. Үнем ')+money(diff):L('. Цена у обоих одинаковая','. Екі нұсқаның бағасы бірдей'))+L('. Добавить в корзину?','. Себетке қосайын ба?'))
  }
  if(kind==='cheap')s.focus=idx
  return say(compare+'\n'+(diff?tag(idx)+L(' дешевле на ',' арзан, айырмасы ')+money(diff)+'.':L('По цене они одинаковые.','Бағасы бірдей.')))
 }
 if((kind==='ingredient'||/что это за блюд|бул кандай тагам/.test(t))&&/бул кандай|что|с чем|внутри|начинк|состав|из чего|входит|курам|ишинде|неден|немен|косыл/.test(t)&&!/есть ли|что еще|там есть/.test(t)){
  if(offer)s.focus=ref.index
  return say(lines.map(([id])=>{const d=c.by[id];return d.name+' — '+(d.composition||d.description||L('описания нет','сипаттамасы жоқ'))}).join('\n')+L('\nЭто неполный состав. Уточните ингредиенты у кухни.','\nҚұрамы толық емес. Асүйден нақтылап сұраңыз.'))
 }
 if((kind==='total'||kind==='priceguide'||/^(?:а )?(?:багасы канша|сколько стоит|по чем|цена|багасы)$/.test(t)||/сколько (?:она|он|они|это|оно|этот вариант) сто/.test(t))&&/сумм|цена|ценник|платить|ден[ье]|бабк|все|сколько|канша|неше тенге|багасы/.test(t)&&!/порци|вес|врем|ждать|грам|единиц|штук|минут|состав|из чего|неше адам/.test(t)){
  if(offer)s.focus=ref.index
  return say(describeOrder(c,lines,k)+(q.fee&&!q.unknown?L('. С доставкой от ','. Жеткізумен кемінде ')+money(q.total):'')+'.')
 }
 if(offer&&kind==='variety'&&/одно и то|вчера|друго|новеньк|кайталама|баска|жа[нң]а/.test(t))ref.more=true
 if(offer&&kind==='other'&&score>.85&&/друго|еще|кроме|(?:^| )не (люблю|нрав|подход)|таг[ыи]|баска|унама/.test(t)&&!p.mood&&!p.topic&&p.people<1){
  ref.more=true;ref.select=ref.agree=false
  if(/там |у них/.test(t))s.selected=c.by[lines[0][0]].r
 }
}
