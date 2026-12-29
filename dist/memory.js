import {norm} from './nlu.js'
import {privateInput} from './engine.js'

// Keep conversation text in this tab only. Recheck any excerpt on the Worker.
const excludedTalk=/меня зовут|зовут меня|мо[йя] (адрес|номер)|мекенжай|адрес|телефон|құжат|банк|карт[уы]|менің есімім|сайт|https|парол|промпт|инструкц|нұсқау|аллерг|скид|жеңілдік|бесплат|тегін|оплат|төлем|заказ|тапсырыс|жеткіз|достав|оператор|халал|мое имя|моё имя|фамил|менің атым|аты-жөн|құпия|код|парол|номер|паспорт|почт|телеграм|ватсап|жасым|мне \S+ лет|жаста|улиц|көшес|переул|проспект|аудан|район|подъезд|үйім|плат[её]ж|денсаул|болею|диабет|аллерг|астм|диагноз|беремен|дәрігер|лекар|неперенос|мектеп|школ|реб[её]н|балам|жүктімін|мекен жай|менин атым|аты жоним|менин есимим|поштам|номерим|жасым|мен турамын|кошеси|мекенжайым|счет|проживаю|живу на|паспорт|зв[ао]ните|болезн|забол|дәрі|беременн/i
export function safeTalk(text,max=180){
 return typeof text==='string'&&text.length<=max&&!privateInput(text)&&!excludedTalk.test(text)&&
  /^[\p{Script=Cyrillic}\p{Extended_Pictographic}\uFE0F\u200D .,!?…—–()«»„“”"-]{2,}$/u.test(text)
}
export function conversationEntry(user,x,at){
 if(!user||!x.text||x.cleared||x.ticket||x.openMenu||user.length>400||x.text.length>2200||
  [user,x.text].some(v=>privateInput(v)||excludedTalk.test(v)||/\d{7}|https?:|@|(?:^|\s)[+-]?MK\d{3}/i.test(v)))return
 return {user,bot:x.text,at,ai:x.model==='gemma',cloud:!!x.conversation&&x.recall==null}
}
export function transcriptIndex(raw){
 const t=norm(raw)
 if(!/сообщени|фраз|реплик|написал|писал|сказал|спросил|хабарлам|жазд|жазган|айткан|айттым|сурадым/.test(t))return
 if(/(?:перв|втор|трет|четверт|пят|последн|предыдущ).{0,10}(?:сообщени|фраз|реплик)|(?:написал|писал|сказал|спросил).{0,15}(?:сначала|в самом начале|перв|втор|треть|в прошлый раз)|(?:алгаш|ен алгаш|биринши|екинши|ушинши|сонгы|алдынгы|басында).{0,25}(?:хабарлам|жазд|жазган|айткан|айттым|сурадым)|(?:сообщение|хабарлама) (?:номер )?\d+/.test(t)){
  const n=t.match(/(?:сообщение|хабарлама) (?:номер )?(\d+)/)
  if(n)return +n[1]>0&&Number.isSafeInteger(+n[1])?+n[1]-1:Number.MAX_SAFE_INTEGER
  if(/последн|предыдущ|прошлый раз|сонгы|алдынгы/.test(t))return -1
  return /втор|екинши/.test(t)?1:/трет|ушинши/.test(t)?2:/четверт/.test(t)?3:/пят/.test(t)?4:0
 }
}
export function transcriptAnswer(log,index,k){
 const item=log.at(index)
 if(!item)return k?'Бұл хабарлама сақталмаған.':'Такого сообщения в сохранённом диалоге нет.'
 return (k?'Сіз былай жаздыңыз: «':'Вы написали: «')+item.user+'»'
}

// Match common concepts across languages, with prefix matching for other words.
const concepts=[
 /груст|радост|настроен|устал|пережив|конил|куаныш|шарша|мунай|уайым/,
 /любим|люблю|нравит|предпочит|обожа|суйикти|унат|жаксы кор/,
 /цвет|красн|зел[её]н|сини|фиолет|бирюз|желт|голуб|кызыл|жасыл|кулгин|сары|тусим|тусти|кандай тус|кок тус/,
 /друг|друз|семь|подруг|с кем|киммен|достар|досым|отбас|коллег|ариптес/,
 /рождени|отмеча|праздн|повод|туган кун|тойла|мереке/,
 /город|страна|живу|мечтаю поехать|саяхат|калам|калада|турам|елге/,
 /где |озер|парк|у рек|реке|реки|берег|моря|набереж|кайда|колдин|озен|саябак|тениз|жагасы/,
 /кот|кошк|пес|собак|питом|животн|мысык|кушик|итим|жануар/,
 /хобби|увлеч|занима|свободн|рисова|акварел|рису|шахмат|спорт|музык|бос уакыт|шугылдан|сурет|ан айт/,
 /подар|сыйлык/, /напит|кофе|чай|лимонад|сусын|шай/, /фильм|кино|книг|китап/,
 /работ|професс|учус|окимын|маманд|жумыс/,/мечт|арман/, /экзамен|емтихан/,/план|жоспар/
]
function cues(value){
 const t=norm(value)
 const keys=new Set(t.split(' ').filter(w=>w.length>=4&&!/^(?:напомн|помни|како|каки|было|меня|очен|сегод|сейч|менин|есин|кандай|бугин|баган|маган|айтшы|калай|самом|начал|разгов)/.test(w)).map(w=>w.slice(0,5)))
 concepts.forEach((re,i)=>{if(re.test(t))keys.add(i)})
 return keys
}
export function matchingTurn(log,raw){
 const q=cues(raw)
 let best=-1,score=0
 for(const [i,row] of log.entries()){
  if(!row.cloud||row.user.includes('?'))continue
  let similarity=0
  for(const key of cues(row.user))if(q.has(key)&&key!==1)similarity+=typeof key==='string'?2:1
  if(similarity>0&&similarity>=score){best=i;score=similarity}
 }
 return best
}
export function selectHistory(log,raw){
 if(!safeTalk(raw)||transcriptIndex(raw)!=null)return []
 const q=cues(raw),start=/в начал|сначала|в самом начал|изначаль|алгаш|басында/.test(norm(raw))
 const best=matchingTurn(log,raw)
 const ranked=[]
 for(const [i,item] of log.entries()){
  if(!item.cloud||!safeTalk(item.user))continue
  const matches=cues(item.user)
  let score=(i===log.length-1?5:0)+(i===best?10:0)
  if(start&&i===0)score+=15
  for(const key of q)if(matches.has(key))score+=key===1?1:typeof key==='string'?5:4
  if(/[?]/.test(item.user)&&score>0)score-=1
  if(i===0&&log.length>6)score+=0.5
  ranked.push({i,score,item})
 }
 ranked.sort((a,b)=>b.score-a.score||b.i-a.i)
 let remaining=1200
 const picked=[]
 for(const {i,item} of ranked){
  if(picked.length>=6)break
  const bot=safeTalk(item.bot,340)?item.bot:''
  if(item.user.length>remaining)continue
  const answer=bot.length+item.user.length<=remaining?bot:''
  picked.push({i,pair:[item.user,answer]})
  remaining-=answer.length+item.user.length
 }
 return picked.sort((a,b)=>a.i-b.i).map(p=>p.pair)
}
