import {qwenClient,qwenTask,qwenMessages,qwenAnswer} from './qwen.js'
import {preferences,dietNames} from './context.js'
import {describeOrder} from './dialog.js'
import {restaurantReply,foodExcerpt,menuScope} from './service.js'
import {conversationEntry,matchingTurn,selectHistory,transcriptAnswer} from './memory.js'
import {norm} from './nlu.js'
import {catalog,money,nowAktobe,clock,kitchens,dessertItem,menuWindow} from './catalog.js'
import {fresh,run,privateInput} from './engine.js'
import {icon,basket,chef,wallpaper} from './art.js'

const $=id=>document.getElementById(id),esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const hosted=document.documentElement.dataset.engine==='hosted'
const api=hosted||document.documentElement.dataset.engine==='server'
const db=await (window.MK_DATA||fetch('menu.json').then(r=>r.json()))
const c=catalog(db),{by,R}=c
let s=fresh(),sid='',busy=false,deskKey='',mode='delivery'
let local={tickets:[],metrics:{}}
try{local=JSON.parse(localStorage.getItem('mk-demo-v1'))||local}catch{}
function save(){try{localStorage.setItem('mk-demo-v1',JSON.stringify(local))}catch{toast('Данные доступны только до закрытия вкладки')}}
const L=(a,b)=>s.k?b:a
const speak=(text,label=esc(text),cls='')=>'<button class="'+cls+'" data-say="'+esc(text)+'">'+label+'</button>'
const moneyRow=(a,b,cls='')=>'<div class="split '+cls+'"><span>'+a+'</span><b>'+b+'</b></div>'
const go=()=>L('Оформить','Рәсімдеу'),again=()=>L('Новый заказ','Жаңа тапсырыс')
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,4200)}

const qwenKey='mk-qwen3-1.7-v1'
let previousQwen=null
let talk=[],lastTalk=0,modelInfo=null
const talkLifetime=3600000
let expiryTimer
function clearTalk(){talk=[];lastTalk=0;modelInfo=null;clearTimeout(expiryTimer)}
function armExpiry(){
 clearTimeout(expiryTimer)
 if(!talk.length)return
 expiryTimer=setTimeout(()=>{
  if(Date.now()-lastTalk<talkLifetime){armExpiry();return}
  clearTalk()
  try{sessionStorage.removeItem(memoryKey)}catch{}
 },Math.max(1,talkLifetime-(Date.now()-lastTalk)))
}
let cloudMode=document.documentElement.dataset.cloud||'off',allowAI=true
try{allowAI=localStorage.getItem('mk-no-cloud')!=='1'}catch{}
function cloudPanel(){
 const enabled=allowAI&&cloudMode==='enabled'
 const status=!allowAI?L('Вы отключили облачные ответы.','Бұлттағы жауаптарды өшірдіңіз.'):enabled?L('Gemma 4 понимает запрос и пишет ответ. Цены, выбор блюд и заказ проверяет сервер.','Gemma 4 сұрағыңызды түсініп, жауап жазады. Тағамды, бағаны және тапсырысты сервер тексереді.'):L('Сейчас отвечает базовый помощник.','Қазір негізгі көмекші жауап береді.')
 modal(L('Как работает помощник','Көмекші қалай жұмыс істейді'),'<div class="qpanel"><strong>'+status+'</strong>'+
 (modelInfo?'<div class="meta">'+L('Последняя обработка','Соңғы сұрау')+' · '+esc((modelInfo.written?L('текст Gemma 4','Gemma 4 мәтіні'):({checked:L('Gemma 4 обработала запрос, ответ сервера','Gemma 4 сұрауды талдады, жауап серверден'),off:L('ИИ недоступен','ЖИ қолжетімсіз'),network:L('резервный ответ','резервтік жауап'),intent:L('понял пожелание','қалауыңыз ескерілді'),clarify:L('нужно уточнение','нақтылау керек'),memory:L('из истории беседы','әңгіме тарихынан'),reply:L('ответ готов','жауап дайын'),lookup:L('поиск в меню','мәзірден іздеу'),cache:L('сохранённое приветствие','сақталған сәлемдесу'),filter:L('ответ не прошёл проверку','жауап тексерістен өтпеді'),timeout:L('время ожидания истекло','күту уақыты аяқталды'),daily:L('дневной лимит','күндік шек')})[modelInfo.code]||modelInfo.code))+' · '+esc(modelInfo.ms)+' '+L('мс','мс')+'</div>':'')+
 '<p>'+L('При включённом ИИ помощник отправляет в Cloudflare каждую реплику, до шести отобранных фраз и контекст подбора. Для распознанных личных данных и подтверждения заказа отправляется служебная отметка. Вкладка помнит переписку до часа бездействия. «Новый заказ» очищает память. Не вводите личные данные. «Gemma 4» — текст модели с проверенными данными. «Ответ сервера» — модель разобрала запрос, текст подготовил сервер. При сбое указан режим резерва.','ЖИ қосылғанда әр хабарлама, алдыңғы алты үзіндіге дейін және таңдау шарттары Cloudflare қызметіне жіберіледі. Жеке дерек анықталса немесе тапсырыс расталса, тек арнайы белгі жіберіледі. Бір сағат бойы хабарлама жазбасаңыз, осы қойындыдағы әңгіме тарихы өшеді. «Жаңа тапсырыс» түймесі де тарихты өшіреді. Жеке деректеріңізді жазбаңыз. «Gemma 4» — модель жазған жауап. «Сервер жауабы» — модель сұрауды талдап, мәтінді сервер дайындады. Ақау болса, резервтік режим көрсетіледі.')+'</p>'+
 '<p>'+L('Цены, состав корзины и оформление проверяет сервер MK Family. При сбое или исчерпании квоты чат автоматически продолжит работу без модели.','Бағаны, себетті және тапсырысты MK Family сервері тексереді. Ақау болса немесе лимит таусылса, чат модельсіз жұмысын жалғастырады.')+'</p>'+
 '<div class="actions"><button data-cloudtoggle>'+ (allowAI?L('Отключить ИИ','ЖИ өшіру'):L('Включить ИИ','ЖИ қосу'))+'</button><button class="primary" data-aiback>'+L('В чат','Чатқа оралу')+'</button></div></div>')
}
function rememberModel(enabled){
 try{if(enabled)localStorage.setItem(qwenKey,'on');else localStorage.removeItem(qwenKey)}catch{}
}
const model=qwenClient(state=>{
 if(state.kind==='ready')rememberModel(true)
 if(state.kind==='failed'){
   rememberModel(false)
   toast(L('Qwen3 недоступна. Продолжаем в базовом режиме.','Qwen3 қолжетімсіз. Негізгі режимде жалғастырамыз.'))
 }
 modelStatus()
 if($('popup').open&&$('qpanel')){
   if(state.kind==='loading'&&$('qprogress')){
     $('qprogress').value=state.progress
     $('qpercent').textContent=state.progress+'%'
   }else modelPanel()
 }
})
function modelStatus(){
 if(hosted){
  const b=$('online'),mode=allowAI?cloudMode:'off'
  b.dataset.state=mode==='enabled'?'ready':mode==='reserve'?'failed':'off'
  b.textContent=mode==='enabled'?L('Gemma 4 · Демо','Gemma 4 · Демо'):mode==='reserve'?L('Резерв · Демо','Резерв · Демо'):L('Базовый · Демо','Негізгі · Демо')
  b.title=L('Настройки помощника','Көмекші баптаулары')
  return
 }
 const {kind,progress}=model.state
 const b=$('online')
 b.dataset.state=kind
 b.textContent='Qwen3 · '+({off:L('Включить','Қосу'),loading:progress+'%',ready:L('Активна','Белсенді'),failed:L('Резерв','Резерв')})[kind]
 b.title=L('Настройки локального ИИ','Жергілікті ЖИ баптаулары')
}
function modelPanel(){
 if(hosted)return cloudPanel()
 const {kind,phase,progress}=model.state,loading=kind==='loading',active=kind==='ready'
 const status=active?L('Модель работает на этом устройстве.','Модель осы құрылғыда жұмыс істейді.'):loading?L('Загрузка модели. Чат уже доступен.','Модель жүктелуде. Чатты қазір қолдана аласыз.'):kind==='off'?L('Сейчас работает базовый помощник.','Қазір негізгі көмекші жұмыс істейді.'):L('Включён резервный режим. ','Резервтік режим қосылды. ')+(phase==='gpu'?L('Устройство не поддерживает нужные функции WebGPU.','Құрылғы қажетті WebGPU мүмкіндіктерін қолдамайды.'):phase==='slow'?L('Модель слишком долго отвечала.','Модельден жауап күту уақыты аяқталды.'):L('Проверьте подключение и свободную память или попробуйте другой браузер.','Интернет пен бос жадты тексеріңіз немесе басқа браузерді қолданып көріңіз.'))
 modal('Qwen3 1.7B · WebLLM','<div class="qpanel" id="qpanel"><strong>'+status+'</strong>'+
 (loading?'<div><span id="qpercent">'+progress+'%</span><progress id="qprogress" max="100" value="'+progress+'"></progress></div>':'')+
 '<p>'+L('Qwen3 помогает общаться и понимать уточнения. Её ответы отмечены подписью Qwen3. Модель может ошибаться. Меню, цены и заказ проверяет основной помощник.','Qwen3 әңгімелесіп, сұрақтарды түсінуге көмектеседі. Оның жауаптары Qwen3 деп белгіленеді. Модель қателесуі мүмкін. Мәзірді, бағаны және тапсырысты негізгі көмекші тексереді.')+'</p>'+
 '<p>'+L('Для первого запуска нужны WebGPU, около 2 ГБ видеопамяти и загрузка более 1 ГБ. Лучше использовать Wi-Fi. Браузер может сохранить модель для следующих запусков.','Алғашқы іске қосуға WebGPU, шамамен 2 ГБ бейнежад қажет. 1 ГБ-тан артық дерек жүктеледі. Wi-Fi қолданған жөн. Браузер модельді сақтай алады.')+'</p>'+
 '<div class="meta">'+L('Файлы загружаются с CDN, GitHub и Hugging Face. Модель обрабатывает текст в браузере. ','Файлдар CDN, GitHub және Hugging Face арқылы жүктеледі. Модель мәтінді браузерде өңдейді. ')+(api?L('Сам чат работает через сервер демо.','Чат демо сервері арқылы жұмыс істейді.'):'')+'</div>'+
 '<div class="actions">'+(loading||active?'<button data-aistop>'+L('Отключить','Өшіру')+'</button>':'<button class="primary" data-aistart>'+ (kind==='failed'?L('Повторить','Қайталау'):L('Загрузить и включить','Жүктеп қосу'))+'</button>')+'<button data-aiback>'+L('В чат','Чатқа оралу')+'</button></div></div>')
}
async function enrich(x,text){
 const task=model.state.kind==='ready'&&qwenTask(s,x,text)
 const last=previousQwen
 previousQwen=null
 if(!task)return
 const wait=document.createElement('div')
 wait.id='qwait';wait.className='msg';wait.setAttribute('role','status')
 wait.innerHTML=L('Qwen3 печатает…','Qwen3 жауап жазуда…')+'<button>'+L('Ответить сразу','Бірден жауап беру')+'</button>'
 $('stream').append(wait)
 $('stream').scrollTop=$('stream').scrollHeight
 try{
   const skip=new Promise(resolve=>{wait.querySelector('button').onclick=()=>resolve(null)})
   const context=last&&last.k===s.k&&Date.now()-last.at<180000?last:null
   const result=await Promise.race([skip,model.ask(qwenMessages(task,s.k,text,context))])
   const answer=qwenAnswer(result,task,s.k,text,(question,label)=>{
     if(label==='COMPARE'&&s.offers.length!==2)return
     const copy=structuredClone(s)
     copy.lockLanguage=true
     const reply=run(c,copy,question)
     if(reply.ticket||reply.groups.length||reply.ai||copy.hold||copy.step!==s.step||copy.cart.length||copy.focus!==s.focus)return
     return reply.text
   })
   if(!answer||answer===context?.answer)return
   if(task!=='query')previousQwen={k:s.k,at:Date.now(),user:text,answer}
   return answer
 }catch{return null}finally{wait.remove()}
}

function fallbackTag(info){
 if(info.received&&info.masked)return L('Gemma 4 · текст скрыт · ','Gemma 4 · мәтін жасырылды · ')
 if(info.received&&info.written)return 'Gemma 4 · '
 if(info.received&&['checked','intent'].includes(info.code))return L('Gemma 4 · ответ сервера · ','Gemma 4 · сервер жауабы · ')
 const code=info.issue||info.code||'off'
 const detail=({plan:L('неизвестная команда','белгісіз әрекет'),structure:L('нет команды','әрекет жоқ'),format:L('сбой формата','пішім қатесі'),filter:L('ответ не прошёл проверку','жауап тексерістен өтпеді'),empty:L('пустой ответ','бос жауап'),length:L('неполный ответ','толық емес жауап'),daily:L('дневной лимит','күндік шек'),timeout:L('истекло время ожидания','күту уақыты аяқталды'),network:L('сбой соединения','байланыс үзілді')})[code]||(/^HTTP /.test(code)?code:L('ИИ недоступен','ЖИ қолжетімсіз'))
 return esc((info.received?L('Ответ ИИ · ','ЖИ жауабы · '):info.sent?L('Запрос к ИИ · ','ЖИ сұрауы · '):L('Без запроса к ИИ · ','ЖИ сұрауынсыз · '))+detail+L(' · резерв · ',' · резерв · '))
}
const timeTag=(user,ai=false,at=nowAktobe())=>'<div class="when">'+(ai&&typeof ai==='object'?fallbackTag(ai):ai==='checked'?L('Gemma 4 + сервер · ','Gemma 4 + сервер · '):ai==='reserve'?L('Без ИИ · ','ЖИ-сіз · '):ai?(hosted?'Gemma 4 · ':'Qwen3 · '):'')+clock(at)+(user?icon('check',15):'')+'</div>'
function shell(){
 document.documentElement.lang=s.k?'kk':'ru'
 $('town').innerHTML=icon('pin',18)+L('Актобе','Ақтөбе')+' <span>'+clock(nowAktobe())+'</span>'
 $('lang').innerHTML=['RU','ҚАЗ'].map((x,i)=>speak(x,x,!!i===s.k?'active':'')).join('')
 if(hosted&&document.documentElement.dataset.operator!=='yes')$('desk').style.display='none'
 $('desk').innerHTML=icon('desk',20)+'<span>'+L('Панель оператора','Оператор панелі')+'</span>'
 $('desk').title=L('Панель оператора','Оператор панелі')
 $('avatar').innerHTML=chef
 $('assistant').textContent=L('Помощник MK','MK көмекшісі')
 modelStatus()
 $('menu').innerHTML=icon('menu')+L('Меню','Мәзір')
 $('restart').innerHTML=icon('reset',20);$('restart').title=again()
 $('close').innerHTML=icon('close',22)
 $('close').setAttribute('aria-label',L('Закрыть','Жабу'))
 $('send').setAttribute('aria-label',L('Отправить','Жіберу'))
 $('send').innerHTML=icon('send',23)
 $('input').placeholder=L('Напишите, что хочется попробовать…','Не жегіңіз келеді?')
 $('input').setAttribute('aria-label',$('input').placeholder)
 cart()
}
const delivery=()=>L('Доставка','Жеткізу'),pickup=()=>L('Самовывоз','Өзім аламын')
function cart(){
 mode=s.mode||'delivery'
 let n=s.cart.reduce((a,p)=>a+p[1],0),q=c.quote(s.cart,{...s,mode})
 let bill=mode==='pickup'?L('Самовывоз','Өзім аламын'):!n||q.unknown?L('По зоне','Аймақ бойынша'):q.fee?L('от ','кемінде ')+money(q.fee):L('Бесплатно','Тегін')
 const cartRows=lines=>lines.map(([id,qty])=>'<div class="entry"><h3>'+esc(by[id].name)+'</h3><div class="row split"><div class="qty">'+speak('-'+id,icon('minus',16))+qty+speak('+'+id,icon('plus',16))+'</div><b>'+money(qty*by[id].price_kzt)+'</b></div></div>').join('')
 const list=q.parts.map(part=>{
  const cost=mode==='pickup'?L('Самовывоз','Өзім аламын'):q.unknown?L('Уточните зону','Аймақты таңдаңыз'):part.fee?L('Курьер от ','Курьер кемінде ')+money(part.fee):L('Доставка бесплатно','Жеткізу тегін')
  const hint=mode==='delivery'&&!q.unknown&&part.fee?'<small>'+L('До бесплатной доставки ещё ','Тегін жеткізуге тағы ')+money(q.threshold-part.food)+'</small>':''
  const partTotal=mode==='delivery'&&!q.unknown?moneyRow(L('С доставкой','Жеткізумен'),(part.fee?L('от ','кемінде '):'')+money(part.total)):''
  return '<section class="venueCart"><h3>'+esc(R[part.r].name)+'</h3>'+cartRows(part.lines)+moneyRow(L('Блюда','Тағамдар'),money(part.food),'venueFood')+'<small>'+cost+'</small>'+hint+partTotal+'</section>'
 }).join('')
 $('cart').innerHTML='<div class="split cartHead"><h2>'+L('Ваш заказ','Тапсырысыңыз')+'</h2><span class="count">'+n+' '+L('шт.','дана')+'</span></div><div class="switch">'+speak(delivery(),icon('delivery',20)+delivery(),mode==='delivery'?'active':'')+speak(pickup(),icon('shop',20)+L('Самовывоз','Өзім алу'),mode==='pickup'?'active':'')+'</div>'+
 (n?'<div>'+(q.parts.length>1&&mode==='delivery'?'<div class="info">'+L('Доставка рассчитывается отдельно для каждого ресторана.','Әр мейрамхананың жеткізу ақысы бөлек есептеледі.')+'</div>':'')+list+'</div>':'<div class="empty">'+basket+'<h3>'+L('Корзина пока пуста','Себет бос')+'</h3><p>'+L('Выберите блюда в чате или откройте меню ресторанов.','Чаттан тағам таңдаңыз немесе мәзірді ашыңыз.')+'</p></div>')+
 (n?'<button data-list>'+icon('plus',16)+L('Добавить из другого ресторана','Басқа мейрамханадан қосу')+'</button>':'')+
 '<div class="bill">'+moneyRow(L('Блюда','Тағамдар'),money(q.food))+moneyRow(mode==='delivery'?delivery():L('Получение','Алу'),bill)+moneyRow(q.unknown&&n?L('Без доставки','Жеткізусіз'):L('Итого','Барлығы'),(q.fee&&!q.unknown?L('от ','кемінде '):'')+money(q.unknown?q.food:q.total),'total')+'</div>'+
 '<div class="info">'+icon('time',20)+'<span>'+(mode==='delivery'?L('Доставка с 10:00 до 24:00<br>От 60 минут · от 600 ₸','Жеткізу 10:00–24:00<br>60 минуттан, 600 ₸ бастап'):L('Самовывоз в часы работы ресторана · от 60 минут','Мейрамхана ашық кезде · 60 минуттан'))+'</span></div>'+
 '<button class="primary" data-checkout '+(n?'':'disabled')+'>'+L('Оформить заказ','Тапсырысты рәсімдеу')+'</button>'
 $('mobile').innerHTML=icon('bag',21)+n;$('mobile').title=L('Корзина','Себет')
 for(let b of $('cart').querySelectorAll('.qty button'))b.title=b.dataset.say.startsWith('-')?L('Уменьшить','Азайту'):L('Увеличить','Көбейту')
}
function chips(choices){
 if(choices){
  const more=[]
  if(s.step==='offers'&&!s.hold){
   if(s.offers.length>2){
    choices=choices.filter(v=>!/^(?:Вариант|Нұсқа) \d+$/.test(v))
    more.push(L('Покажи ещё','Тағы көрсет'),L('Из других ресторанов','Басқа мейрамханадан'))
   }
   if(s.offers.length>1)more.push(L('Сравни варианты','Айырмашылығы қандай?'),L('Что лучше из них?','Қайсысын ұсынасың?'))
   if(s.budget!=null)more.push(L('Сколько денег останется?','Қанша ақша қалады?'))
   more.push(L('Что в составе?','Құрамы қандай?'),L('Подешевле','Арзанырақ'),L('Чем запить?','Қасына не ішемін?'))
  }
  if(s.history?.length&&!s.hold)more.push(L('Верни как было','Артқа'))
  choices=[...new Set([...choices,...more])]
 }
 $('chips').innerHTML=choices?choices.map(x=>speak(x)).join(''):[
 [L('До 5 000 ₸','5 000 теңгеге дейін'),'wallet'],[L('На компанию','Компанияға'),'group'],[L('Детское меню','Балаларға'),'spark'],[L('Все рестораны','Мейрамханалар'),'shop']].map(([a,i],j)=>j===3?'<button data-list>'+icon(i,17)+a+'</button>':speak(a,icon(i,17)+a)).join('')
 $('chips').scrollLeft=0
}
function home(){
 $('stream').innerHTML='<div class="day">'+L('Сегодня','Бүгін')+'</div><div class="msg hello"><h2>'+L('Здравствуйте! Я помощник MK 👋','Сәлем! Мен MK көмекшісімін 👋')+'</h2><p>'+L('Помогу выбрать блюда из 8 ресторанов Актобе и собрать заказ под ваш вкус и бюджет.','Ақтөбедегі 8 мейрамханадан талғамыңыз бен бюджетіңізге сай тағам таңдауға көмектесемін.')+'</p><h3>'+L('Чего хочется сегодня?','Бүгін не жегіңіз келеді?')+'</h3><div class="cuisines">'+
 [[L('Хочу плов','Палау керек'),L('Плов','Палау')],[L('Хочу рамен','Рамен керек'),L('Рамен','Рамен')],[L('Хочу бургер','Бургер керек'),L('Бургеры','Бургер')]].map(([a,b])=>speak(a,'<span class="photo"></span><b>'+b+'</b>','cuisine')).join('')+'</div>'+timeTag(false)+'</div>'
 chips()
}
function offers(x){
 return x.groups.map((g,j)=>{
  const r=R[g.r],sweet=g.lines.every(([id])=>dessertItem(c.by[id]))
  if(x.groups.length>2&&!g.over){
   const items=g.lines.map(([id,n])=>'<button class="more" data-info="'+id+'">'+esc(by[id].name)+(n>1?' × '+n:'')+'</button>').join(' + ')
   const select=L('Вариант ','Нұсқа ')+(j+1)
   return '<div class="offer compactOffer"><h3><span class="optionIndex">'+(j+1)+'</span> '+esc(r.name)+'</h3><div class="split"><div class="grow">'+items+'</div><b>'+money(c.subtotal(g.lines))+'</b></div><div class="split"><details><summary>'+L('Адрес и часы','Мекенжайы мен уақыты')+'</summary>'+r.branches.map(b=>esc(b.address)+' · '+b.opens+'–'+b.closes).join('<br>')+'</details>'+speak(select,icon('plus',16)+L('В корзину','Себетке'),'primary')+'</div></div>'
  }
  return '<div class="offer"><h3><span class="optionIndex">'+(j+1)+'</span> '+esc(sweet?r.name:g.reason)+'</h3><div class="meta">'+r.branches.map(b=>esc(b.address)+' · '+b.opens+'–'+b.closes).join('<br>')+'</div>'+
   g.lines.map(([id,n])=>{
    let d=by[id]
    if(sweet)return '<div class="entry"><div class="row"><button class="more grow" data-info="'+id+'">'+esc(d.name)+'</button><b>'+money(n*d.price_kzt)+'</b></div><small>'+n+' × '+money(d.price_kzt)+' · '+esc(d.portion||d.category)+'</small><details><summary>'+L('Описание и острота','Сипаттамасы мен ащылығы')+'</summary>'+esc(d.composition)+'<small>'+esc(s.k?(d.spiciness==='острое'?'ащы':'ащы емес'):d.spiciness)+' · '+L('Оценка остроты автоматическая','Ащылық деңгейі автоматты түрде бағаланды')+'</small></details></div>'
    return '<div class="entry"><div class="row"><button class="more grow" data-info="'+id+'">'+esc(d.name)+'</button><b>'+money(n*d.price_kzt)+'</b></div><small>'+n+' × '+money(d.price_kzt)+' · '+esc(d.portion||d.category)+' · '+esc(s.k?(d.spiciness==='острое'?'ащы':'ащы емес'):d.spiciness)+'*</small>'+esc(d.composition)+(d.spiciness_note?'<small>'+esc(d.spiciness_note)+'</small>':'')+'</div>'
   }).join('')+(sweet?'':'<small>* '+L('Оценка остроты автоматическая','Ащылық деңгейі автоматты түрде бағаланды')+'</small>')+
   (g.over?'':speak(L('Вариант ','Нұсқа ')+(j+1),icon('plus',17)+L('В корзину · ','Себетке · ')+money(c.subtotal(g.lines)),'primary'))+'</div>'
 }).join('')
}
function postBubble(text,user=false,ai=false,at){
 $('stream').insertAdjacentHTML('beforeend','<div class="msg '+(user?'user':'')+'">'+esc(text)+timeTag(user,ai,at)+'</div>')
}
async function post(path,data){
 let r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!r.ok)throw Error(r.status===403?'Проверьте ключ оператора':'Сервер недоступен. Повторите запрос.')
 return r.json()
}
// Order state stays on the server. The conversation log belongs to this tab.
// In portable mode all we need to reconstruct the screen is the derived order.
const memoryKey='mk-v3-'+(api?'server':'local')
function keepConversation(){
 try{
  if(!talk.length&&!s.companions&&!s.occasion&&!s.cart.length&&!s.offers.length&&s.step==='browse'&&!s.hold&&!s.budget&&!s.mode&&!s.people){
   sessionStorage.removeItem(memoryKey)
   return
  }
  sessionStorage.setItem(memoryKey,JSON.stringify({time:Date.now(),...(api?{sid}:{state:s}),...(hosted&&allowAI?{talk}:{})}))
 }catch{
  try{sessionStorage.removeItem(memoryKey)}catch{}
  if(talk.length)toast(L('История доступна до перезагрузки страницы.','Бетті жаңартсаңыз, әңгіме тарихы өшеді.'))
 }
}
async function resumeConversation(){
 try{
  const saved=JSON.parse(sessionStorage.getItem(memoryKey))
  if(!saved)return false
  if(!(Date.now()-saved.time<3600000)){sessionStorage.removeItem(memoryKey);return false}
  const data=api?await post('resume',{sid:saved.sid}):{s:saved.state}
  const state=data.s
  if(!state||!Array.isArray(state.cart)||!Array.isArray(state.offers)||!Array.isArray(state.choices)){sessionStorage.removeItem(memoryKey);return false}
  const lines=[...state.cart,...state.offers.flat()]
  if(!lines.every(([id,n])=>/^MK\d{3}$/.test(id)&&Object.hasOwn(by,id)&&Number.isInteger(n)&&n>0&&n<=99))return false
  if(state.extra&&!Object.hasOwn(by,state.extra))return false
  s=state;sid=data.sid||''
  if(hosted&&allowAI&&sid&&sid===saved.sid&&Array.isArray(saved.talk)){
   talk=saved.talk.filter(row=>row&&typeof row.user==='string'&&(!row.cloud||menuScope(row.user))&&typeof row.bot==='string'&&Number.isInteger(row.at)&&row.at>=0&&row.at<=nowAktobe())
   lastTalk=saved.time;armExpiry()
  }
  return true
 }catch{return false}
}
function showConversation(){
 if(talk.length){
  for(const row of talk){
   postBubble(row.user,true,false,row.at)
   postBubble(row.bot,false,row.ai,row.at)
  }
  if(s.step==='browse'&&!s.hold&&!s.cart.length){chips(s.choices);$('stream').scrollTop=$('stream').scrollHeight;return}
 }
 const view=['offers','overOffer'].includes(s.step)
 const groups=view?s.offers.map(lines=>{
  const r=by[lines[0][0]].r
  return {r,lines,reason:R[r].name+' · '+(s.k?kitchens[r]:R[r].cuisine),over:s.step==='overOffer'}
 }):[]
 const stepText={
  offers:L('Какой вариант выберем?','Қай нұсқаны таңдаймыз?'),
  overOffer:L('Цена выше бюджета. Изменим лимит?','Бағасы бюджеттен жоғары. Шекті өзгертейік пе?'),
  guests:L('На сколько человек подобрать?','Неше адамға керек?'),
  resize:L('Изменить число порций на ','Порция санын өзгертейін бе? ')+s.resize+'?',
  mode:L('Как вам удобнее получить заказ?','Тапсырысты қалай аласыз?'),
  zone:L('Куда доставить?','Қайда жеткіземіз?'),
  address:L('Выберите тестовый адрес.','Сынақ мекенжайын таңдаңыз.'),
  branch:L('В каком филиале заберёте?','Қай филиалдан аласыз?'),
  time:L('Когда хотите получить заказ?','Тапсырысты қай уақытта аласыз?'),
  pay:L('Как оплатите? Это тест.','Қалай төлейсіз? Бұл сынақ.'),
  extra:s.extra?by[s.extra].name+' · '+money(by[s.extra].price_kzt)+(s.capConsent?L(' · новый лимит ',' · жаңа шек ')+money(s.capConsent):'')+L('. Добавить?','. Қосайын ба?'):'',
  review:s.review+L('\nПодтверждаете?','\nРастайсыз ба?')
 }
 const content=s.hold?L('Заказ приостановлен до консультации.','Тапсырыс кеңес алғанша тоқтатылды.'):[
  L('Продолжим с того места, где остановились.','Тоқтаған жерімізден жалғастырайық.'),
  preferences(s),s.cart.length&&s.step!=='review'?describeOrder(c,s.cart,s.k):'',
  view&&s.focus?L('Обсуждали вариант ','Соңғы талқылаған нұсқамыз — ')+(s.focus+1)+'.':'',
  stepText[s.step]||L('Что-нибудь изменим?','Бірдеңе өзгертеміз бе?')
 ].filter(Boolean).join('\n')
 postBubble(content)
 $('stream').insertAdjacentHTML('beforeend',offers({groups}))
 chips(s.choices)
 $('stream').scrollTop=$('stream').scrollHeight
}
async function send(text){
 text=text.trim()
 if(busy||!text)return
 if(privateInput(text)){toast(L('Используйте только тестовые адреса и данные.','Тек сынақ деректерін пайдаланыңыз.'));return}
 let mobile=$('popup').open&&$('body').querySelector('.mobilecart')&&/^[+-]/.test(text)
 if(!mobile)$('popup').close()
 busy=true
 const wasEmpty=!$('stream').querySelector('.user')
 const language=['RU','ҚАЗ'].includes(text),reset=text===again()||text==='Сброс'
 let userLine=text
 if(/^[+-]?MK\d{3}$/i.test(text)&&by[text.slice(-5).toUpperCase()])userLine=(text.startsWith('-')?'− ':'+ ')+by[text.slice(-5).toUpperCase()].name
 let stream=$('stream'),prev=stream.lastElementChild
 if(!language&&!reset)postBubble(userLine,true)
 try{
  let x
  if(api){
   const waiting=document.createElement('div')
   waiting.id='qwait';waiting.className='msg';waiting.setAttribute('role','status')
   waiting.textContent=L('Печатаю…','Жауап жазып жатырмын…')
   const start=setTimeout(()=>{stream.append(waiting);stream.scrollTop=stream.scrollHeight},300)
   try{
    if(reset||!allowAI||Date.now()-lastTalk>=talkLifetime)clearTalk()
    const beforeSid=sid
    const history=hosted&&allowAI&&!s.hold&&!language?selectHistory(talk,text):[]
    const response=await post('chat',{text,sid,allowAI,history})
    s=response.s;x=response.x;sid=response.sid
    if(hosted){
     cloudMode=response.cloud||'off'
     if(beforeSid&&sid!==beforeSid)clearTalk()
     modelInfo=x.inference||null
     if(reset||x.cleared||x.ticket||s.hold||!allowAI)clearTalk()
     else{
      if(x.recall!=null)x.text=transcriptAnswer(talk,x.recall,s.k)
      if(x.recalling&&!x.model){
       const hit=matchingTurn(talk,text)
       if(hit>=0)x.text=transcriptAnswer(talk,hit,s.k)
      }
      const row=!language&&!x.offTopic&&!s.cart.length&&conversationEntry(text,x,nowAktobe())
      if(row){if(x.inference)row.ai=x.inference;talk.push(row)}
      lastTalk=Date.now();armExpiry()
     }
    }
   }finally{clearTimeout(start);waiting.remove()}
  }
  else{
   x=restaurantReply(c,s,text)
   if(x.ticket){x.ticket.number=(local.tickets[0]?.number||0)+1;x.ticket.ts=Date.now();local.tickets.unshift(x.ticket);local.tickets.length=Math.min(100,local.tickets.length)}
   if(x.metric)local.metrics[x.metric]=(local.metrics[x.metric]||0)+1
   save()
  }
  keepConversation()
  shell()
  if(mobile)showCart()
  if(reset||x.cleared||language)previousQwen=null
  if(reset||x.cleared||language&&wasEmpty&&!s.cart.length&&!s.offers.length&&!s.hold&&s.step==='browse'){home();return}
  if(x.groups.length||s.step!=='offers'||s.offers.length!==stream.querySelectorAll('.offer .primary:not(:disabled)').length)stream.querySelectorAll('.offer .primary').forEach(b=>{b.disabled=true;b.style.display='none'})
  const generated=hosted?null:await enrich(x,text)
  const bubble=x.groups.length>2&&!x.ticket&&!x.groups.some(g=>g.over)?x.text.split('\n').filter(line=>!x.groups.some(g=>g.lines.some(([id])=>line.toLowerCase().startsWith(by[id].name.toLowerCase()+' — ')||line.toLowerCase().startsWith(by[id].name.toLowerCase()+' × ')))).join('\n').trim()||L('Какой вариант вам ближе?','Қай нұсқа ұнайды?'):x.text
  const requestSize=menuWindow(text)
  const total=x.groups?.length||0,places=new Set(x.groups?.map(g=>g.r)).size
  const summary=total&&!x.groups.some(g=>g.over)&&(total>2||requestSize.count>total||requestSize.venues>places)?'\n'+L('Вариантов — '+total+' · заведений — '+places,'Нұсқа саны — '+total+' · мейрамхана саны — '+places):''
  postBubble(generated||bubble+summary+(x.ticket?' · №'+x.ticket.number:''),false,hosted&&allowAI?x.inference||'reserve':!!generated)
  stream.insertAdjacentHTML('beforeend',offers(x))
  chips(x.choices)
  if(x.openMenu)menu()
  let anchor=prev?.nextElementSibling
  stream.scrollTop=stream.scrollHeight
  if(anchor&&anchor.getBoundingClientRect().top<stream.getBoundingClientRect().top)stream.scrollTop+=anchor.getBoundingClientRect().top-stream.getBoundingClientRect().top-14
 }catch(e){toast(e.message);$('input').value=text}
 finally{busy=false}
}
function modal(title,html){
 $('title').textContent=title;$('body').innerHTML=html;$('body').scrollTop=0
 if(!$('popup').open)$('popup').showModal()
}
function showCart(){modal(L('Корзина','Себет'),'<div class="mobilecart">'+$('cart').innerHTML+speak(again())+'</div>')}
function menu(){
 modal(L('Меню ресторанов','Мейрамхана мәзірі'),'<div class="tools"><input type="search" id="find" placeholder="'+L('Найти блюдо…','Тағамды іздеу…')+'"><select id="rest"><option value="">'+L('Все рестораны','Барлық мейрамханалар')+'</option>'+R.map((r,i)=>'<option value="'+i+'">'+esc(r.name)+' · '+r.positions+'</option>').join('')+'</select><select id="cat"></select></div><div id="results"></div>')
 const refresh=()=>{
  $('cat').innerHTML='<option value="">'+L('Все категории','Барлық санаттар')+'</option>'+[...new Set(c.all.filter(x=>!$('rest').value||x.r===+$('rest').value).map(x=>x.category))].map(a=>'<option>'+esc(a)+'</option>').join('')
  render()
 }
 const render=()=>{
  let query=norm($('find').value).replace(/палау|palau|plov/g,'плов').replace(/бесбармак|beshbarmak/g,'бешбармак').replace(/бауырсак/g,'баурсак').replace(/сорпа/g,'суп').replace(/doner/g,'донер'),r=$('rest').value,cat=$('cat').value
  let a=c.all.filter(x=>(!cat||cat===x.category)&&(!r||x.r===+r)&&norm(x.name+' '+x.id+' '+x.category+' '+x.restaurant).includes(query))
  let avail=R.map((_,i)=>c.hours(i,nowAktobe(),s.mode||'pickup').available)
  $('results').innerHTML='<p>'+L('Найдено','Табылды')+' · '+a.length+'</p>'+a.map(d=>'<div class="entry split"><div class="grow"><button class="plain" style="text-align:left;padding:0;color:inherit" data-info="'+d.id+'">'+esc(d.name)+'</button><div class="meta">'+esc(d.restaurant)+' · '+esc(d.portion||d.category)+' · '+money(d.price_kzt)+'</div></div>'+(avail[d.r]?speak('+'+d.id,d.conflict?icon('desk'):icon('plus')):'<small>'+L('Недоступно','Қолжетімсіз')+'</small>')+'</div>').join('')
  $('body').scrollTop=0
 }
 $('find').oninput=render;$('rest').onchange=refresh;$('cat').onchange=render;refresh()
}
function info(d){
 modal(d.name,'<h3>'+esc(d.restaurant)+' · '+money(d.price_kzt)+'</h3><p>'+esc(d.portion)+' '+esc(d.category)+'</p><p>'+esc(d.description||d.composition)+'</p><p>'+esc(d.spiciness)+' · '+esc(d.spiciness_note)+'</p><div class="info">'+L('Полный состав неизвестен. Острота отмечена автоматически. При аллергии обратитесь к оператору.','Құрамы толық емес. Ащылық автоматты бағаланған. Аллергия болса, операторға хабарласыңыз.')+'</div>'+speak('+'+d.id,d.conflict?L('Уточнить у оператора','Нақтылау'):L('Добавить в заказ','Себетке қосу'),'primary')+'<p><button data-list>'+L('Меню','Мәзір')+'</button></p>')
}
async function desk(done){
 if(api&&!hosted&&!deskKey){
  modal('Панель оператора','<p>Введите ключ из консоли сервера.</p><form id="auth"><input id="key" type="password" required><button>Открыть</button></form><p id="error"></p>')
  $('auth').onsubmit=e=>{e.preventDefault();deskKey=$('key').value;desk()};return
 }
 try{
  if(!api&&done){let t=local.tickets.find(a=>a.number===done);if(t)t.done=true;save()}
  let {tickets,metrics}=api?await post('desk',{key:deskKey,done}):local
  const rows=lines=>lines.map(([id,n])=>moneyRow(esc(by[id].name)+' × '+n,money(by[id].price_kzt*n))).join('')
  const breakdown=t=>t.restaurants?.length>1?t.restaurants.map(v=>'<section class="venueCart"><h3>'+esc(R[v.r].name)+'</h3>'+rows(v.lines)+moneyRow('Блюда',money(v.food))+(t.mode==='pickup'?'<small>'+esc(v.location)+'</small>':moneyRow('Доставка',v.fee?'от '+money(v.fee):'бесплатно'))+moneyRow('По ресторану',(v.fee?'от ':'')+money(v.total))+'</section>').join(''):rows(t.lines)
  const pending=tickets.filter(t=>!t.done).length
  tickets.sort((a,b)=>Number(a.done)-Number(b.done)||b.number-a.number)
  const ranking=Object.entries(metrics).sort((a,b)=>b[1]-a[1])
  let stats=['miss:','hit:'].flatMap(key=>ranking.filter(([a])=>a.startsWith(key)).slice(0,12)).map(([a,n])=>moneyRow(esc(a.replace('hit:','Подбор · ').replace('miss:','Не найдено · ')),n)).join('')
  const kinds={order:'Заказ',allergy:'Аллергия · связаться с гостем',question:'Вопрос оператору',conflict:'Проверить описание',diet:'Уточнить ограничения'}
  modal('Панель оператора','<div class="info">'+(hosted?'Общая очередь закрытого сайта':api?'Тестовая очередь сервера':'Тестовая очередь этого браузера')+' · Без оплаты и реальных доставок</div><div class="split"><h3>Ожидают ответа · '+pending+' из '+tickets.length+'</h3><button data-reload>Обновить</button></div>'+
   (tickets.map(t=>'<div class="entry"><b>№'+t.number+' · '+kinds[t.kind]+'</b><p class="meta">'+new Date(t.ts).toLocaleString('ru-RU',{timeZone:'Asia/Aqtobe'})+'</p>'+
    (t.channel==='meta'?'<small>WhatsApp · Meta</small>':t.channel==='whatsapp'?'<small>WhatsApp · Sandbox</small>':'')+(t.requested?'<small>Запрос · '+esc(t.requested)+'</small>':'')+(t.family?'<small>Взрослых — '+esc(t.family.adults)+' · детей — '+esc(t.family.kids)+'</small>':'')+(t.partialMilk?'<small>Без молочного — '+esc(t.partialMilk)+' · есть пересечение — '+(t.overlap?'да':'нет')+'</small>':'')+(t.split?'<small>Без мяса — '+esc(t.split.veg)+' · с мясом — '+esc(t.split.meat)+'</small>':'')+(t.id?esc(by[t.id]?.name)+' · '+esc(t.id):'')+breakdown(t)+
    (t.kind==='order'?'<p>'+(t.restaurants?.length>1?'Ресторанов — '+t.restaurants.length:esc(R[t.r].name))+' · '+(t.mode==='delivery'?'Доставка':'Самовывоз')+' · '+esc(t.location)+' · '+new Date(t.at*60000).toISOString().slice(0,16).replace('T',' ')+' · '+esc(t.pay)+'</p><b>'+(t.quote.fee?'От ':'')+money(t.quote.total)+'</b>'+(t.quote.fee?' · уточнить курьера':'')+(t.budget?' · лимит '+money(t.budget):''):'')+
    '<p>'+esc([...(t.allergens||[]).map(a=>(t.kind==='allergy'?'Проверить аллерген · ':'Ограничение · ')+a),...(t.diets||[]).map(i=>dietNames[0][i]),t.spice==='mild'?'Без острого':t.spice==='hot'?'Острое':''].filter(Boolean).join(' · '))+'</p>'+(t.done?'✓ Обработано':'<button data-done="'+t.number+'">Отметить обработанным</button>')+'</div>').join('')||'<p>Обращений пока нет.</p>')+'<h3>Статистика запросов</h3>'+(stats||'<p>Пока нет запросов.</p>'))
 }catch(e){deskKey='';if($('error'))$('error').textContent=e.message;else toast(e.message)}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 const a=b.dataset
 if(b.id==='online')modelPanel()
 else if('cloudtoggle'in a){
  allowAI=!allowAI;clearTalk();keepConversation()
  try{localStorage.setItem('mk-no-cloud',allowAI?'0':'1')}catch{}
  modelStatus();cloudPanel()
 }
 else if(!hosted&&'aistart'in a){$('popup').close();model.start()}
 else if('aistop'in a){rememberModel(false);previousQwen=null;model.stop();$('popup').close()}
 else if('aiback'in a)$('popup').close()
 else if(a.say)send(a.say)
 else if(a.info)info(by[a.info])
 else if(a.done)desk(+a.done)
 else if('reload'in a||b.id==='desk')desk()
 else if('list'in a||b.id==='menu')menu()
 else if('checkout'in a)send(!s.mode?(mode==='delivery'?delivery():pickup()):go())
 else if(b.id==='mobile')showCart()
 else if(b.id==='close')$('popup').close()
 else if(b.id==='restart')send(again())
})
$('composer').onsubmit=e=>{e.preventDefault();const value=$('input').value;if(!busy){$('input').value='';send(value)}}
$('stream').style.backgroundImage=wallpaper()
busy=true
const recovered=await resumeConversation()
shell()
if(recovered)showConversation()
else home()
busy=false
try{if(!hosted&&localStorage.getItem(qwenKey)==='on')model.start()}catch{}
setInterval(()=>{$('town').querySelector('span').textContent=clock(nowAktobe())},30000)
