// Build the isolated public demo. Never mount the private site's database here.
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const out='jury-dist/'
if(existsSync(out)) throw Error('Build in a clean folder without an existing jury-dist')
mkdirSync(out+'dist',{recursive:true})
for(const f of ["dist/advisor.js", "dist/app.js", "dist/art.js", "dist/basket.js", "dist/catalog.js", "dist/consult.js", "dist/context.js", "dist/dialog.js", "dist/engine.js", "dist/food.webp", "dist/guide.js", "dist/index.html", "dist/intent.js", "dist/interpret.js", "dist/language.js", "dist/meaning.js", "dist/memory.js", "dist/menu.json", "dist/neural.js", "dist/nlu.js", "dist/phrases.js", "dist/qwen.js", "dist/service.js", "dist/style.css", "dist/weights.js", "package.json", "portable.js", "worker.js", "cloud.js", "brain.js", "build-site.js"])copyFileSync(f,out+f)
function patch(path,changes){
 let value=readFileSync(out+path,'utf8').replaceAll('\r\n','\n')
 for(const [before,after] of changes){
  if(!value.includes(before))throw Error('Mismatched source in '+path)
  value=value.replace(before,()=>after)
 }
 writeFileSync(out+path,value)
}
patch("worker.js",[
 [
  "// Private Sites worker. The build supplies the same conversation engine and catalog as Node.\n",
  "// Jury site with its own D1. No shared operator access.\n"
 ],
 [
  " if(!req.headers.get('oai-authenticated-user-id'))return send({},403)\n const operator=!!env.MK_OPERATOR_EMAIL&&req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()===env.MK_OPERATOR_EMAIL\n",
  " const operator=false\n"
 ]
])
patch("dist/app.js",[
 [
  "try{local=JSON.parse(localStorage.getItem('mk-demo-v1'))||local}catch{}\nfunction save(){try{localStorage.setItem('mk-demo-v1',JSON.stringify(local))}catch{toast('Данные доступны только до закрытия вкладки')}}\n",
  "try{local=JSON.parse(localStorage.getItem('mk-jury-v37'))||local}catch{}\nfunction save(){try{localStorage.setItem('mk-jury-v37',JSON.stringify(local))}catch{toast('Данные доступны только до закрытия вкладки')}}\n"
 ],
 [
  " $('town').innerHTML=icon('pin',18)+L('Актобе','Ақтөбе')+' <span>'+clock(nowAktobe())+'</span>'\n",
  " $('town').innerHTML=icon('pin',18)+L('Демо · Актобе','Демо · Ақтөбе')+' <span>'+clock(nowAktobe())+'</span>'\n"
 ],
 [
  " if(hosted&&document.documentElement.dataset.operator!=='yes')$('desk').style.display='none'\n",
  " $('desk').style.display=''\n"
 ],
 [
  " $('stream').innerHTML='<div class=\"day\">'+L('Сегодня','Бүгін')+'</div><div class=\"msg hello\"><h2>'+L('Здравствуйте! Я помощник MK 👋','Сәлем! Мен MK көмекшісімін 👋')+'</h2><p>'+L('Помогу выбрать блюда из 8 ресторанов Актобе и собрать заказ под ваш вкус и бюджет.','Ақтөбедегі 8 мейрамханадан талғамыңыз бен бюджетіңізге сай тағам таңдауға көмектесемін.')+'</p><h3>'+L('Чего хочется сегодня?','Бүгін не жегіңіз келеді?')+'</h3><div class=\"cuisines\">'+\n",
  " $('stream').innerHTML='<div class=\"day\">'+L('Демо · Тестовое время 15:00','Демо · Сынақ уақыты 15:00')+'</div><div class=\"msg hello\"><h2>'+L('Здравствуйте! Я помощник MK 👋','Сәлем! Мен MK көмекшісімін 👋')+'</h2><p>'+L('Помогу выбрать блюда из 8 ресторанов Актобе и собрать заказ под ваш вкус и бюджет.','Ақтөбедегі 8 мейрамханадан талғамыңыз бен бюджетіңізге сай тағам таңдауға көмектесемін.')+'</p><h3>'+L('Чего хочется сегодня?','Бүгін не жегіңіз келеді?')+'</h3><div class=\"cuisines\">'+\n"
 ],
 [
  "    s=response.s;x=response.x;sid=response.sid\n",
  "    s=response.s;x=response.x;sid=response.sid\n    if(x.ticket){local.tickets.unshift(x.ticket);local.tickets.length=Math.min(100,local.tickets.length)}\n    if(x.metric)local.metrics[x.metric]=(local.metrics[x.metric]||0)+1\n    if(x.ticket||x.metric)save()\n"
 ],
 [
  "  if(!api&&done){let t=local.tickets.find(a=>a.number===done);if(t)t.done=true;save()}\n  let {tickets,metrics}=api?await post('desk',{key:deskKey,done}):local\n",
  "  if(done){let t=local.tickets.find(a=>a.number===done);if(t)t.done=true;save()}\n  let {tickets,metrics}=local\n"
 ],
 [
  "  modal('Панель оператора','<div class=\"info\">'+(hosted?'Общая очередь закрытого сайта':api?'Тестовая очередь сервера':'Тестовая очередь этого браузера')+' · Без оплаты и реальных доставок</div><div class=\"split\"><h3>Ожидают ответа · '+pending+' из '+tickets.length+'</h3><button data-reload>Обновить</button></div>'+\n",
  "  modal('Панель оператора','<div class=\"info\">'+('Тестовая очередь этого браузера')+' · Без оплаты и реальных доставок</div><div class=\"split\"><h3>Ожидают ответа · '+pending+' из '+tickets.length+'</h3><button data-reload>Обновить</button></div>'+\n"
 ]
])
patch("dist/catalog.js",[
 [
  "export const nowAktobe=()=>Math.floor(Date.now()/60000)+300\n",
  "export const nowAktobe=()=>Math.floor((Date.now()/60000+300)/1440)*1440+900\n"
 ]
])
execFileSync(process.execPath,['build-site.js'],{cwd:out})
