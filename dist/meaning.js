// A token span has one unit. Resolve money, duration and party size before
// product search, even when the same numeral appears in multiple roles.
import {quantity} from './language.js'

const numerals=new Map()
for(const row of [
 '1 бири биреуимиз биреумиз одну одного биреуин биреуи', '2 двоих екеуи екеуин екеуге екеуимиз екеумз екеумизге екеуимизге',
 '3 ушеуи ушеуге ушеумз ушеумизге','4 тортеуи тортеуге тортеумз тортеумизге','5 бесеуи бесеуге бесеумизге',
 '6 алтаумыз алтаумиз алтауымызга алтауымыз алтауга','7 жетеумиз жетеуимиз жетеуге',
 '8 сегизимиз сегизбиз','9 тогызымыз тогызбыз','10 онымыз онбыз','20 жырма',
 '30 тридцать отыз','40 сорок кырык','50 пятьдесят елу','60 шестьдесят алпыс',
 '70 семьдесят жетпис','80 восемьдесят сексен','90 девяносто токсан',
 '100 сто ста','200 двести двухсот','300 триста трехсот','400 четыреста четырехсот',
 '5 беш','500 пятьсот пятисот','600 шестьсот шестисот','700 семьсот семисот','800 восемьсот восьмисот','900 девятьсот девятисот'
]){
 const [n,...words]=row.split(' ')
 for(const w of words)numerals.set(w,+n)
}
function wordValue(w){
 if(!w||w==='однажды')return
 if(/^\d{1,7}$/.test(w))return Number(w)
 return numerals.get(w)??quantity(w)
}
const scaleThousand=/^(?:тыс(?:яч[а-я]*)?|мын(?:га|нан|дай|нын|мен|дык|ды|сыз|нын)?|мың|к|k)$/
const collective=/^(?:екеу|ушеу|тортеу|бесеу|алтау|жетеу)(?:м[иы]з|[иы]м[иы]з|ге|га|м[иы]зге|[иы]м[иы]зг[ае])?$|^(?:сегиз|тогыз|он)(?:б[иы]з|[иы]м[иы]з)$/
const peopleUnit=/^(?:чел|гост|персон|адам|киси|кунак|едок|адамбыз)/
const kidUnit=/^(?:дет(?:и|ей|ям|иш)|реб[ея]|бала|булдиршин)/
const adultUnit=/^(?:взросл|ересек|улкен)/
const currency=/^(?:тенге|тг|тнг|kzt|текше)/
function numberSpan(words,start){
 let n=0,base=0,j=start,last=Infinity,scaled=false
 for(;j<Math.min(start+9,words.length);j++){
  const w=words[j]
  if(w==='жарым'&&base&&scaleThousand.test(words[j+1])){base+=0.5;continue}
  if(w==='жуз'||w==='жузге'||w==='жузден'){
   if(base>9||last===100)break
   base=(base||1)*100;last=100;scaled=true;continue
  }
  if(scaleThousand.test(w)){
   if(w==='к'&&/^\d/.test(words[j+1]))break
   if(n||(!base&&w!=='тысяча'&&w!=='тысячу'&&w!=='мын'))break
   n=(base||1)*1000;base=0;last=Infinity;scaled=true
   // A price followed by a new count starts a new measurement. Keep
   // compound endings like "бес жүз", "пятьсот" or 500 in the price.
   const next=wordValue(words[j+1]),unit=words[j+2]||''
   if(next!=null&&next<100&&!/^жуз/.test(unit)&&(!currency.test(unit)||peopleUnit.test(unit))){j++;break}
   continue
  }
  const v=wordValue(w)
  if(v==null||v>=last||last<10||last<100&&v>=10||last===100&&v>=100||n&&v>=1000)break
  if(j>start&&v<10&&last>10&&last<100&&last%10!==0)break
  if(j>start&&last!==Infinity&&(/^\d/.test(w)||/^\d/.test(words[j-1])))break
  if(j>start&&collective.test(w))break
  base+=v;last=v
  if(v>=1000||collective.test(w)) {j++;break}
 }
 return j>start?{end:j,value:n+base,scaled}:null
}
export function measurePhrase(t){
 const words=t.split(' '),spans=[]
 let guests,kids,adults,budget,after,portions
 for(let i=0;i<words.length;i++){
  const span=numberSpan(words,i)
  if(!span)continue
  const {value:v,end:j,scaled}=span
  const unit=words[j]||'',before=words[i-1]||'',w=words[i]
  let kind=''
  if(/^(?:минут|мин$|час|сагат)/.test(unit)&&before!=='в'&&before!=='к'&&(!/сагат/.test(unit)||!words.slice(0,i).includes('кешки'))){
   after=v*(unit.startsWith('мин')?1:60);kind='duration'
  }else if(kidUnit.test(unit)){kids=v;kind='kids'}
  else if(adultUnit.test(unit)){adults=v;kind='adults'}
  else if(peopleUnit.test(unit)||/^(?:болдык|боламыз|калды[кг])/.test(unit)||collective.test(w)||/^(нас|биз|бизге|всего)$/.test(before)&&v<100&&!scaled){
   guests=v;kind='people'
  }else if(currency.test(unit)||scaled||v>=100&&/^(?:за|на|по|до|всего|бюджет|лимит|акша|шеги|шектеу)$/.test(before)){
   if(v>0){budget=v;kind='money'}
  }else if(/^(?:порц|дана|штук|шт$)/.test(unit))portions=v
  if(kind){spans.push({kind,value:v,start:i,end:j});i=j-1}
 }
 return {guests,kids,adults,budget,after,portions,spans}
}

// An order can mention the same numeral as a clock, a price, a party or a
// quantity. Assign roles before splitting dishes, and expose only checked
// measurements to the interpreter. Never infer a quantity from clock digits.
export function numberRoles(p,raw){
 const words=p.t.split(' '),used=new Set(),list=[]
 const add=(role,value,i,end)=>{
  list.push({role,value})
  for(let j=i;j<end;j++)used.add(j)
 }
 const clocks=[...String(raw).matchAll(/(?:^|\D)([01]?\d|2[0-3])[:.](\d\d)(?!\d)/g)].map(m=>+m[1]*60+ +m[2])
 if(p.at!=null)clocks.push(p.at)
 for(let i=0;i<words.length;i++){
  const w=words[i],v=wordValue(w),prev=words[i-1]||'',next=words[i+1]||''
  if(v==null||v>=24)continue
  if(/^\d\d$/.test(next)&&clocks.includes(v*60+Number(next))){
   add('clock',v*60+Number(next),i,i+2);i++;continue
  }
  if(/^(?:утра|вечера|вечером|дня|кешке|сағатта|танертен)$/.test(next)||/^(?:часов|сагат)$/.test(words[i-2])&&/^(?:в|к)$/.test(prev)){
   add('clock',p.at??v*60,i,i+1);continue
  }
  if(/^(в|к|на|сагат|кешки|тангы)$/.test(prev)&&clocks.some(t=>Math.floor(t/60)%12===v%12)&&!/порц|дана|штук/.test(next))add('clock',p.at,i,i+1)
 }
 const m=measurePhrase(words.map((v,i)=>used.has(i)?'time':v).join(' '))
 for(const span of m.spans){
  const unit=words[span.end]||''
  const item=span.kind==='people'&&(/^(?:болсын|дана|штук|порц)/.test(unit)||/^(?:бизге|нам)$/.test(words[span.start-1])&&!peopleUnit.test(unit)&&!collective.test(words[span.start]))
  add(item?'quantity':span.kind,span.value,span.start,span.end)
 }
 for(let i=0;i<words.length;i++){
  if(used.has(i))continue
  const w=words[i],prev=words[i-1]||'',next=words[i+1]||'',v=wordValue(w)
  if(!v)continue
  if(v>=100||/^(?:тыс|мын|тенге|тг|к$|k$)/.test(next)&&!(/^\d/.test(words[i+2]||'')))add('money',v,i,i+1)
  else if(/^(?:минут|час|сагат|мин$)/.test(next)||prev==='через')add('duration',v,i,i+1)
  else if(/^(?:номер|вариант|нуска)$/.test(prev)||/^(?:вариант|нуска)/.test(next))add('index',v,i,i+1)
  else if(/^(?:двоих|троих|четверых|пятерых|шестерых|двоем|втроем|вчетвером|двое|трое|четверо|пятеро|шестеро)$/.test(w)||/^(?:нас|биз|осталось|остались|теперь)$/.test(prev)||/^(?:чел|гост|адам|киси)/.test(next))add('people',v,i,i+1)
  else if(w==='торт'&&!/төрт/i.test(raw)&&!/^(?:дана|порц|адам)/.test(next)||w==='он'&&!p.kz)continue
  else if(v<=99)add('quantity',v,i,i+1)
 }
 return list
}

export function applyMeasures(p,raw,state){
 const m=measurePhrase(p.t)
 if(m.budget!=null)p.budget=m.budget
 if(!m.budget&&/\d к \d/.test(p.t)&&!/(?:тыс|тенге|тг)/.test(p.t)&&!/(?:^| )\d{3,}(?: |$)/.test(p.t))p.budget=null
 if(m.budget&&/(?:^| )(?:мын(?:га|нан)?|жуз|тенгеге)(?: |$)/.test(p.t)&&!/(?:хочу|давай|покажи|на двоих|можно|рублей|человек)/.test(p.t)){p.ru=false;p.kz=true}
 if(!p.kz&&/(?:^| )(?:хочется|хотелось|съесть|хотел|хотела|поесть|покушать|попробовать|подбери|посоветуй|наварист|какой|мне бы)/.test(p.t))p.ru=true
 if(/палау/i.test(raw)&&!p.ru)p.kz=true
 if(!p.ru&&/(?:^| )(?:палау|каисы|айырмашылы|курамы|сиыр|ишинде|салыстыр|иримшик|кытыр|аскабак|куырылган|кайсысы|арзаны|кымбаты|каншадан)/.test(p.t))p.kz=true
 if(!p.topic&&/бульон/.test(p.t))p.topic='бульон'
 if(!p.topic&&/(?:ка[сш]ыкпен (?:иш|жей)|сорпалы|суйыктау)/.test(p.t))p.topic='суп'
 if(/(?:^| )ет жемей\S* (?:бирак )?балык (?:жей|бола)/.test(p.t))p.fishOnly=true
 if(m.budget&&m.guests==null&&p.topic){
  const remaining=p.t.split(' ').filter((_,i)=>!m.spans.some(r=>r.kind==='money'&&i>=r.start&&i<r.end))
  if(remaining.length===2&&wordValue(remaining[0])>0&&wordValue(remaining[0])<100&&remaining[1].includes(p.topic))p.people=wordValue(remaining[0])
 }
 if(m.after!=null&&!/полтора|жарым|полчас/.test(p.t))p.after=m.after
 if(/(?:готов|сварен|жарен|манты|пельмен|как на|блюдо|паровар|на пару)/.test(p.t)&&/(?:^| )на пару(?: |$)/.test(p.t)&&!/(?:на пару человек|на пару персон|для пары)/.test(p.t)&&m.guests==null&&p.people===2)p.people=-1
 const timedCount=p.t.match(/(?:^| )(\d{1,2}) к \d{1,2} \d\d(?: |$)/)
 if(p.topic&&timedCount&&m.guests==null&&p.at!=null)p.people=+timedCount[1]
 if(m.guests!=null)p.people=m.guests
 else if(m.spans.length&&p.people>0&&!m.portions&&!p.adults&&!m.adults){
  const others=p.t.split(' ').filter((w,i)=>!m.spans.some(r=>i>=r.start&&i<r.end))
  if(!others.some(w=>wordValue(w)===p.people)&&!/(с другом|с подругой|с мужем|с женой|с девушкой|с парнем|вдвоем|для себя|я один|я одна)/.test(p.t))
   p.people=-1
 }
 if(/(?:^| )пару (?:порци|штук|бургер|донер|пицц|ролл|плов)/.test(p.t)&&m.guests==null)p.people=2
 if(m.portions&&m.guests==null&&!p.adults)p.people=m.portions
 if(m.guests==null&&/(?:озим|мен) мен (?:досыма|курбыма|агама|апама|иниме)|досым екеумиз|екеумизге/.test(p.t))p.people=2
 if(m.kids>0&&m.guests>m.kids&&m.adults==null){
  p.people=m.guests;p.adults=m.guests-m.kids;p.kids=m.kids;p.diets=p.diets.filter(i=>i!==3);p.generic=true
 }
 if(m.guests&&m.adults&&m.kids&&m.adults+m.kids!==m.guests||m.guests&&m.kids>m.guests)p.conflictingParty=true
 if(!p.topic&&/(?:^| )ет (?:бар|бер|керек|жег|бол)/.test(p.t))p.topic='мясо'
 if(/ет(?:ти)? (?:жемей|жеме|керек емес)|(?:^| )етсиз/.test(p.t)&&!/калган|етпен|биреу|екеу/.test(p.t))p.diets.push(2)
 if(/сут(?:ти)? (?:ишпей|жемей|коспа)/.test(p.t))p.diets.push(1)
 if(/пияз(?:ды)? (?:жемей|коспа)/.test(p.t))p.diets.push(0)
 p.diets=[...new Set(p.diets)]
 if(m.kids&&m.adults){p.adults=m.adults;p.kids=m.kids;p.people=m.adults+m.kids;p.generic=true}
 if(p.topic==='торт'&&m.spans.some(span=>p.t.split(' ').slice(span.start,span.end).includes('торт')))p.topic=null
 if(p.intent===7&&m.spans.some(span=>p.t.split(' ').slice(span.start,span.end).includes('торт'))&&!/кофе|десерт|татти|тортик|капучино|латте/.test(p.t))p.intent=-1
 if(/(?:^| )(?:кашыкпен|касыкпен|касыкка|кашыкка) /.test(p.t)&&p.topic==='каша')p.topic=null
 if(/(?:суйык (?:ас|тамак|тагам)|с бульоном|жидк[а-я]* (?:блюд|горяч)|ыстык сорпа)/.test(p.t)&&!p.topic)p.topic='суп'
 if(/(?:шайга|шаймен|шайдын касына|к чаю|к кофе|кофеге) (?:бир|не |кандай|что|десерт|татти)|(?:бирдене|тәтті|татти|что то|что нибудь|сладкое) (?:к чаю|шайга)/.test(p.t)&&(!p.topic||['чай','кофе'].includes(p.topic))){p.topic='десерт';p.intent=-1}
 if(!p.ru&&/(?:^| )(?:тапсырыс|сиздер|ашыла|кашан|жумыс|уакыт|жеткиз|ет |ересек|бала|касык|кашык|ишетин|жейт|сорпа|шайга|жегим|кеп тур|суйык|жылыт|бугин|аска|тагы|тауы[кг]|етпен|не бар|жеуге|аска|канша|алтаумыз|коспа|сутти|косшы|бере|алып кет|биреу|айтшы|керек|берши|арзанын|болдык|болсын|жасай|ашпын|карным|жетеди|ар адам)/.test(p.t))p.kz=true
 if(/сут (?:косыныз|косшы|косып бер)/.test(p.t)&&!/коспа|сутсиз/.test(p.t))p.diets=p.diets.filter(i=>i!==1)
 if(/(?:ащы|ашы) (?:кылма|болмасын|жеме|коспа)|ащы (?:емес|жок)/.test(p.t))p.spice='mild'
 if(/(?:карным|ишим) ашты/.test(p.t))p.mood='hearty'
 if(m.budget&&/(?:на каждого|на человека|с человека|адам басына|ар адамга|аркайсымызга|киси басына|по (?:[а-я]+ )?(?:тыс|[а-я]+ тысяч))/.test(p.t))p.perPerson=true
 if(m.spans.some(r=>r.kind==='money'&&p.t.split(' ')[r.start]==='торт')&&p.topic==='торт')p.topic=null
 if((m.spans.length||p.at!=null)&&/алтаумыз|жетеумиз|жуз |мынга|мыннан|минуттан|тенгеден|сағаттан/.test(p.t)&&!p.ru)p.kz=true
 if(/^(?:[а-я]+ )?(?:он|жиырма) (?:бир|еки|уш|торт|бес|алты|жети|сегиз|тогыз) (?:адам|киси)/.test(p.t)&&p.topic==='торт')p.topic=null
 // Clock words are protected from fuzzy dish matching. Relative and
 // absolute times never replace an explicit party size.
 const namedKK=p.t.match(/(?:^| )((?:(?:кешки|тангы|кешке) )?(?:сагат )?)(бир|еки|уш|торт|бес|алты|жети|сегиз|тогыз|он(?: бир| еки)?|[0-9]{1,2})(ге|га|де|да|ке|ка|те|та)?( жарым(?:да|га)?)?(?= |$)/g)
 if(namedKK&&!/\d[:.]\d{2}/.test(raw))for(const span of namedKK){
  const v=span.trim().match(/^((?:(?:кешки|тангы|кешке) )?(?:сагат )?)(бир|еки|уш|торт|бес|алты|жети|сегиз|тогыз|он(?: бир| еки)?|[0-9]{1,2})(ге|га|де|да|ке|ка|те|та)?( жарым(?:да|га)?)?$/)
  if(!v||!v[1]&&!(v[3]&&(state.step==='time'||/жеткиз|алып кет|акел/.test(p.t))))continue
  const h=v[2]==='он бир'?11:v[2]==='он еки'?12:quantity(v[2])
  if(h==null||h>23||!v[1]&&/мын|тенге|мы[нң]га/.test(span))continue
  p.at=(h+(/кеш/.test(v[1])&&h<12?12:0))*60+(v[4]?30:0);p.kz=true
  if(h>=1&&h<12&&!/кеш|тангы|танертен/.test(p.t)&&!/0\d/.test(v[2]))p.halfDay=true
  if(m.guests==null&&!p.adults&&!m.portions&&p.people===h)p.people=-1
  if(p.topic==='торт'&&v[2]==='торт')p.topic=null
  break
 }
 const half=p.t.match(/(?:^| )(?:к половине |в половине |пол ?)(второго|третьего|четвертого|пятого|шестого|седьмого|восьмого|девятого|десятого|одиннадцатого|двенадцатого)(?: |$)/)
 if(half){
  const h='второго третьего четвертого пятого шестого седьмого восьмого девятого десятого одиннадцатого двенадцатого'.split(' ').indexOf(half[1])+1
  p.at=(h+(/вечер|дня/.test(p.t)?12:0))*60+30;p.ru=true
  p.halfDay=!/вечер|утр|дня/.test(p.t)
 }
 if(/бир жарым сагат/.test(p.t)&&m.guests==null&&!m.portions)p.people=-1
 return p
}

// Common Russian-keyboard spellings, with inflected forms normalized only
// at word boundaries. Do not rewrite a product ID, a time or a test address.
const kzAliases={
 'салеметсиздерме':'салеметсиз бе','салеметсиздер':'салеметсиз','салеметсизба':'салеметсиз бе','салеметсзбе':'салеметсиз бе','саламатсызба':'салеметсиз бе','саламатсыз':'салеметсиз',
 'каисысы':'кайсысы','каисысын':'кайсысын','арзанрагы':'арзанырагы','азандау':'арзандау','алгм':'алгым','косш':'косшы','жеткзуге':'жеткизу','асрмай':'асырмай','ушеуимиз':'ушеумиз','уйге':'уйге','орынына':'орнына','быр':'бир','бреумиз':'биреуимиз','бревимиз':'биреуимиз','бриншисин':'бириншисин','екиншсин':'екиншисин','корсетиндерши':'корсетши','нешеу':'канша','екы':'еки','жейтн':'жейтін','жейтин':'жейтін','ишетн':'ішетін','маганшы':'маган','маганн':'маган','бзге':'бизге','биздерге':'бизге','биздер':'биз',
 'екеумз':'екеумиз','ушеумз':'ушеумиз','тортеумз':'тортеумиз','адамга':'адамга',
 'адамгa':'адамга','кисиге':'адамга','адама':'адамга','адамбыз':'адам','кисимиз':'адам',
 'палауым':'палау','палаудан':'палау','пловтан':'плов','палаудын':'палау','палауды':'палау',
 'палауга':'палау','палаунын':'палау','палауы':'палау',
 'палаy':'палау','палауган':'палау','палауыныз':'палау','палауларыныз':'палау',
 'кеспе':'лапша','шорпа':'сорпа','шай':'чай','шайдан':'чай','шайды':'чай','кофеден':'кофе',
 'мантыдан':'манты','мантыны':'манты','мантыга':'манты','мантынын':'манты','манти':'манты',
 'фриден':'фри','фриди':'фри','пиццадан':'пицца','пиццаны':'пицца','пиццанын':'пицца',
 'сорпадан':'сорпа','салаттан':'салат','сусыннан':'сусын','бургерден':'бургер','бургерди':'бургер',
 'тускы':'туски','кешкы':'кешки','тамагындар':'тамак','ашшылы':'ащы','бирдене':'бирдене','бирнарсе':'бирдене','бирдеме':'бирдене','бирдемке':'бирдене','бирнесе':'бирдене',
 'ашшы':'ащы','асшы':'ащы','аччы':'ащы','ашшысыз':'ащы емес','ашысыз':'ащы емес','ащылау':'ащы',
 'сутсиз':'сутсиз','тагаам':'тагам','тамагы':'тамак','тамактан':'тамак','тамакка':'тамак','тамагын':'тамак',
 'жегм':'жегим','жегимиз':'жегим','карнымыз':'карным','тойдыратын':'тойымды','тойып':'тойып',
 'кымбаттау':'кымбат','арзандау':'арзан','арзанырагы':'арзанырак','арзанырагын':'арзанырак','усыныс':'усын','усынасындар':'усынасын',
 'усынасыздар':'усынасыз','усынасынба':'усынасын ба','бармыз':'адам','берш':'берши',
 'жеткизуге':'жеткизу','жеткизип':'жеткизип','жеткиземисиндер':'жеткизу','жеткзу':'жеткизу',
 'жеткызу':'жеткизу','апкел':'жеткиз','акелиниз':'жеткиз','акелши':'жеткиз','заказды':'тапсырыс',
 'доставкамен':'жеткизумен','озм':'озим','озмз':'озимиз','корсетш':'корсетши',
 'каншада':'кай уакытта','каншадан':'канша','каншасы':'канша','каисы':'кайсы','богасы':'багасы',
 'барма':'бар ма','болама':'бола ма','болмайма':'болмай ма','боладыма':'бола ма','каншатурады':'канша турады',
 'тгге':'тенгеге','мынгa':'мынга','мынга':'мынга','мнг':'мын','мынг':'мын','дейн':'дейин',
 'жбер':'жибер','косындар':'косшы','аламызго':'аламыз','жокк':'жок','керекемес':'керек емес'
}
const foldKK=w=>w.toLowerCase().replace(/[әғқңөұүіһё]/g,c=>'агкноууихе'['әғқңөұүіһё'.indexOf(c)])
// Restrict spelling recovery to long, unambiguous words. Never autocorrect
// numbers, dishes, allergy names, negations or order approval.
const guestLexicon='жеткизу жеткизумен жеткизесиздер каншага каншадан кайсысы кайсысын танданыз арзанын арзанырак багасы курамы тойымды усыншы усынасыз усынар тамактангым жегим келеди бирдене кешки аспасын бюджетимиз самовывоз доставка подешевле посоветуйте порекомендуй'.split(' ')
function recoverGuestWord(w){
 if(w.length<6||guestLexicon.includes(w)||!(/^[а-я]+$/.test(w)))return
 const close=guestLexicon.filter(word=>{
  if(Math.abs(word.length-w.length)>1||word[0]!==w[0])return false
  let i=0
  while(i<Math.min(word.length,w.length)&&word[i]===w[i])i++
  if(word.length!==w.length)return word.length>w.length?word.slice(i+1)===w.slice(i):word.slice(i)===w.slice(i+1)
  return word.slice(i+1)===w.slice(i+1)||word[i]===w[i+1]&&word[i+1]===w[i]&&word.slice(i+2)===w.slice(i+2)
 })
 return close.length===1?close[0]:undefined
}
export function normalizeGuest(raw){
 const folded=foldKK(raw)
 const kk=/[әғқңөұүіһ]/i.test(raw)||/(?:^|[^а-я])(?:салем|салам|маган|биз|екеу|ушеу|тортеу|бесеу|алтау|жетеу|канша|кандай|жегим|калай|ек[иы] |уш |бир |тамак|карным|керек|аламыз|мынга|мыннан|болсын|жеткиз|киси|адам|накты|ашшы|ащы|койшы|берш|алып кет|арзан|суйикти|бала |сутсиз|себет|косшы|жок|кайсы|палау|шай|туски|мазир|аркайс|суйем|тенгеге|жуз |кой |тойымды|тага[м]|курыш|татти|усын|саган|достар|етсиз|озим)/.test(folded)
 if(!kk)return raw
 let result=raw.replace(/[а-яәғқңөұүіһёa-z]+/giu,word=>{
  const w=foldKK(word).replace(/([а-я])\1{2,}/g,'$1')
  if(Object.hasOwn(kzAliases,w))return kzAliases[w]
  const glued=w.match(/^(бир|еки|уш|торт|бес|алты|жети|сегиз|тогыз|он)(адамга|кисиге|мынга|мыннан|мын|тенге)$/)
  if(glued)return glued[1]+' '+glued[2]
  return recoverGuestWord(w)||word
 })
 return result.replace(/(^|\s)беш(?=\s+(?:мы[ңн]|ж[уү]з|тенге|теңге|адам|киси|кісі))/giu,'$1бес').replace(/(^|\s)б[іи]р\s+(?=(?:нәрсе|нарсе|деме|дене|[а-яәғқңөұүіһ]+\s+бирдене))/giu,'$1').replace(/(\d)(?=мын|мың|адам|кісі|киси|тг|теңге|тенге)/giu,'$1 ')
}
