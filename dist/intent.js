import {parse,norm} from './nlu.js'
import {numberRoles} from './meaning.js'

// A proposal describes intent only. Operation arguments must point back to
// the latest guest message. The price, item IDs and all mutation stay local.

// Numbers attached to selected items are independent of guest counts and indices.
export function portionCount(t,forPizza=false){
 const words={одну:1,одна:1,один:1,бир:1,две:2,два:2,еки:2,три:3,уш:3,четыре:4,торт:4,пять:5,бес:5,шесть:6,алты:6}
 const a=t.split(' ')
 for(let i=0;i<a.length;i++){
  const n=words[a[i]]??(/^\d{1,2}$/.test(a[i])?Number(a[i]):null)
  if(n==null||/^(?:не|на|для|нас|до|номер|вариант|нуска|по|через)$/.test(a[i-1]))continue
  const after=a.slice(i+1).join(' ')
  if(/^(порц|штук|шт(?: |$)|дана|порси)/.test(after))return n
  if(forPizza&&(/^(?:(?:больш|маленьк|грибн|сырн|орташа|улкен|кішк)[а-я]* )?пицц/.test(after)||/^(больш|маленьк|на двоих|на троих|на всех|орташа|улкен|гана|на компанию)/.test(after)))return n
 }
}

export function intentFrame(raw,s){
 const p=parse(raw,s),t=p.t,roles=numberRoles(p,raw)
 const constrained=!!(s.hold||p.allergy||p.needsKitchen||p.diets.length||p.spice||p.clearSpice||p.unlisted||p.conflictingParty||p.perPerson||p.adults||p.kids||p.noFast||p.after!=null||p.at!=null||p.payment!=null||p.mode||p.zone||p.budget)
 const simple=!constrained&&!p.topic&&p.branch<0&&!s.family&&!s.split&&!s.bundle
 const partyChange=s.people>0&&simple&&p.people>0&&p.people!==s.people&&
   /остал(?:ись|ось|ся|ась)|нас теперь|теперь нас|нас будет|теперь только|ушл|передумал|калдык|калд[аы]|болдык|боламыз|кетип|енди|гана кал/.test(t)
 const refusal=s.step==='extra'&&!constrained&&!roles.length&&p.branch<0&&!/добав|докин|вместо|лучше|еще|хочу .+ |косшы|орнына|тагы/.test(t)&&/обойд[еум]|не буду|не будем|не понадобится|и так хватит|свое есть|уже есть|коспай|жетеди|кереги жок/.test(t)
 const decline=refusal||s.step==='extra'&&simple&&/^(?:(?:ой|ну|а|жок|спасибо|нет|рахмет|ракмет|благодарю|жарайды) )*(?:не|неа|нет|не надо|не нужно|не хочу|откажусь|не будем|без этого|хватит|все|жок|керек емес|коспа|алмаймын|осы жетеди)(?: (?:мне|больше|ничего|спс|не надо|не нужно|спасибо|благодарю|пожалуйста|рахмет|ракмет|осы жетеди|пока|сегодня|давай|и так|так|оставим|хватит|все|достаточно))*$/.test(t)
 return {p,roles,partyChange,decline,simple,constrained,cheap:/дешев|подешев|арзан|эконом/.test(t)}
}
export function intentQuery(frame,s,decision={}){
 const {p,roles,simple,decline,partyChange,cheap}=frame
 const k=s.lockLanguage?s.k:decision.lang==='kk'||p.kz&&!p.ru||s.k&&!p.ru
 const plan=decision.plan
 if(decline||plan==='DECLINE'&&s.step==='extra'&&!frame.constrained&&p.branch<0&&!roles.length&&!/^(да|иа|ия|жарайды|ок|добавь|беру|косшы)$/.test(p.t))
  return k?'Жоқ':'Нет, спасибо'
 if(!simple)return
 const n=plan==='PARTY'?decision.guests:partyChange?p.people:0
 if(!Number.isInteger(n)||n<1||n>99||n===s.people)return
 if(plan==='PARTY'&&!roles.some(v=>['people','quantity'].includes(v.role)&&v.value===n))return
 if(s.cart.length&&plan==='PARTY'&&!partyChange)return
 if(!partyChange&&(!s.offers.length||/вариант|нуска|номер|порци|штук|дана/.test(p.t)))return
 return (k?n+' адамға':'нас '+n)+(cheap&&!s.cart.length?(k?' арзандау':' подешевле'):'')
}
export function parseReplacement(raw,s,decision){
 if(!s.cart.length||s.hold||s.bundle||s.family||s.split)return
 const p=parse(raw,s),t=p.t
 if(p.allergy||p.needsKitchen||p.unlisted||p.diets.length||p.spice||/не (?:надо|меняй|замен|хочу|убир)|ауыстырма|керек емес|не трогай/.test(t))return
 let source,target
 if(decision){
  const evidence=v=>typeof v==='string'&&v.length>1&&v.length<=120&&(' '+norm(raw)+' ').includes(' '+norm(v)+' ')
  if(!evidence(decision.from)||!evidence(decision.to))return
  source=decision.from;target=decision.to
 }else{
  const match=t.match(/^(?:.*?)(?:замени[а-я]*|поменя[а-я]*|меня[а-я]*|обменя[а-я]*) (.+?) на (.+)$/)||
   t.match(/^(?:убери|убрать|удали|выкинь) (.+?) (?:и |а )?(?:вместо (?:него|нее|них) |замени на |лучше |добавь |возьми )(.+)$/)||
   t.match(/^(.+?) (?:орнына|орнына маган) (.+)$/)
  if(match)[,source,target]=match
  else{
   const reverse=t.match(/^(.+) вместо (.+)$/)
   if(reverse){source=reverse[2];target=reverse[1]}
  }
 }
 if(!source||!target)return
 const from=parse(source),to=parse(target)
 if(!from.topic||!to.topic||to.unlisted||from.unlisted||to.needsKitchen||from.needsKitchen)return
 if(!decision&&to.branch<0&&s.cart.length===1)return
 return {from,to,source,target}
}
