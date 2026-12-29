import {quantity} from './language.js'

// Keep requests for operator review as controlled categories, never as raw messages.
export function cautionTags(t){
 return [
 ['орехи',/орех|жангак|миндал|фундук|фисташ/],['арахис',/арахис|жер жангак/],
 ['молочные продукты',/молок|молоч|сливк|сут/],['лактоза',/лактоз/],['сыр',/сыр[аоу]?(?: |$)|иримшик/],
 ['глютен',/глютен|целиак/],['яйца',/яйц|жумыртка/],['рыба',/рыб|балык/],
 ['морепродукты',/морепродукт|кревет|миди[ийя]|тениз оним/],['мёд',/(?:^| )мед[ау]?(?: |$)|балга/],
 ['кунжут',/кунжут|кунжит/],['соя',/соев|соя|сои(?: |$)/],['свинина',/свинин|шошка/],
 ['веганское питание',/веган/],['лук',/лук|пияз/],['грибы',/гриб|санырау/],
 ['чеснок',/чеснок|сарымсак/],['мясо',/мяс|(?:^| )етсиз/],['помидоры',/томат|помидор/],
 ['сахар',/сахар|кантсыз/],['майонез',/майонез/],['клубника',/клубник|кулпынай/]
 ].filter(([,re])=>re.test(t)).map(([name])=>name)
}
export function unknownSource(c,p){
 if(p.branch>=0||!p.topic)return false
 const part=p.t.match(/(?:^| )из (?:ресторана |кафе |кофейни |пиццерии )?([а-яa-z]{3,})/)
 if(!part||/^(них|этого|того|вашего|меню|группы|этих|предлож|всех|рестора|вас|друг|актобе|списка)/.test(part[1]))return false
 const root=part[1].replace(/(?:ами|ями|ой|ей|ов|ев|и|ы|а|я)$/,'')
 return root.length>2&&!c.all.some(d=>d.info.includes(root))
}
export function mixedParty(p,s){
 const t=p.t
 if(s.people>1&&/только я (?:не ем мяс|без мяса)|только мне без мяса|тек мен ет жемей|тек маган етсиз/.test(t))return {veg:1,meat:s.people-1,total:s.people}
 const two=/на двоих|нас двое|екеумиз|еки адам|на двоих|вдвоем/.test(t)||s.people===2||p.people===2
 const companion=/(?:жен[ае]|муж|подруг[ае]|другу?|девушк[ае]|парень|парню|досым|курбым|айелим|жолдасым|кызым|анам) (?:не ест мяс|вегетариан|без мяса|ет жемей|етсиз)/.test(t)
 if(companion&&two&&!/оба |обе |екеумиз де/.test(t))return {veg:1,meat:1,total:2}
 const veg=/(?:вегетариан|без мяса|не (?:ест|едят) мяс|(?:^| )етсиз|ет жемей)/.test(t)
 const others=/остальн|другим|другие|калган|етпен|мясоед|мясны|с мясом|хотят мяс|любят мяс|едят мяс|мяса хотят|едят все/.test(t)
 if(!veg)return null
 const prefix='(?:^| )([а-я0-9]+) (?:из нас |гост[а-я]* |человек[а-я]* |адам[а-я]* |порци[а-я]* |не ест |не едят )?'
 const get=re=>{const matches=[...t.matchAll(new RegExp(prefix+re,'g'))];return matches.map(m=>/^(?:биреуимиз|биреумиз|биреумз|биреуы|биреуи|бири)$/.test(m[1])?1:quantity(m[1])).find(n=>n>0)}
 const v=get('(?:вегетариан|без мяса|не (?:ест|едят) мяс|етсиз|ет жемей)')
 const m=get('(?:с мясом|мясоед|едят мяс|хотят мяс|мясны|етпен|ет жей)')
 const count=t.match(/(?:нас|биз|на) ([а-я0-9]+)(?: |$)/)||t.match(/(?:^| )([а-я0-9]+) (?:чел|адам|гост|киси)/)
 const total=quantity(count?.[1])||(v&&m?v+m:s.people||(/биз|нас /.test(t)?p.people:0))
 if(!others&&!/вегетариан/.test(t)&&!(v&&total>v))return null
 if(!v&&!others)return null
 if(v&&total===v&&!others)return null
 if(!v||total<=v||m&&m+v!==total)return {ask:true}
 return {veg:v,meat:total-v,total}
}
export function mixedOptions(c,s,p,now){
 const out=[],{veg,meat}=s.split
 const only=s.cart.length?c.by[s.cart[0][0]].r:p.branch
 const plant={...s,diets:[...new Set([...s.diets,2])]}
 for(let r=0;r<c.R.length;r++){
  if(only>=0&&only!==r||!c.hours(r,now,s.mode||'pickup').available)continue
  const all=c.all.filter(d=>d.r===r&&d.cap===1&&d.main&&!d.composition&&d.weight_g>=230&&d.weight_g<1300&&d.cat!=='детское меню'&&c.valid(d,s))
  const greens=all.filter(d=>c.valid(d,plant)&&/тыкв|чечеви|маргарит|овощи/.test(d.title))
  const protein=all.filter(d=>(!s.split.requested||d.title.includes(s.split.requested))&&d.proteins.some(x=>['говядина','баранина','курица','конина'].includes(x)))
  for(const a of greens)for(const b of protein){
   const lines=[[a.id,veg],[b.id,meat]]
   if(!c.fits([...s.cart,...lines],s))continue
   out.push({r,lines,cost:c.subtotal(lines),score:(/плов|мант|лагман/.test(b.title)?4:0)+(b.weight_g>=300?2:0)+(/тыкв/.test(a.title)?1:0)})
  }
 }
 out.sort((a,b)=>b.score-a.score||a.cost-b.cost)
 return [out[0],out.find(x=>x.r!==out[0].r)||out[1]].filter(Boolean)
}
export function mixedValid(c,s,lines){
 if(!s.split)return true
 const plant={...s,diets:[...s.diets,2]}
 let veg=0,meat=0
 for(const [id,n] of lines){
  const d=c.by[id]
  if(!d.main)continue
  if(c.valid(d,plant))veg+=n*d.cap
  else if(d.proteins.some(x=>['говядина','баранина','курица','конина'].includes(x)))meat+=n*d.cap
 }
 return veg>=s.split.veg&&meat>=s.split.meat
}
