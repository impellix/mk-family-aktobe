import http from 'node:http'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID,timingSafeEqual} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {catalog,money} from './dist/catalog.js'
import {fresh} from './dist/engine.js'
import {restaurantReply} from './dist/service.js'

const root=new URL('./dist/',import.meta.url)
const c=catalog(JSON.parse(readFileSync(new URL('menu.json',root))))
export function whatsapp(c,x,k=false){
 const L=(a,b)=>k?b:a
 const footer=[]
 if(x.groups.length&&!x.groups.some(g=>g.over))footer.push(L('Выберите вариант ','Нұсқаны таңдаңыз ')+x.groups.map((_,i)=>i+1).join(' / '))
 else if(x.choices?.length)footer.push(x.choices.join('  /  '))
 if(x.ticket?.number)footer.push(L('Обращение №','Өтінім №')+x.ticket.number)
 const options=x.groups.map((g,i)=>{
  const lines=g.lines.map(([id,n])=>c.by[id].name+' × '+n+' · '+money(c.by[id].price_kzt*n))
  return [(i+1)+'. '+g.reason,...lines,'∑ '+money(c.subtotal(g.lines))].join('\n')
 })
 let body=[x.text,...options].join('\n\n')
 const end=footer.join('\n')
 const limit=1550-end.length
 if(body.length>limit){
  const keep=body.split('\n').filter(t=>/₸|итого|барлыгы|барлығы|бюджет|^.{0,5}\d\d:\d\d|оператор|аллерг|состав|құрам/i.test(t)).slice(-6).join('\n')
  const note=L('Подробности сокращены.','Мәлімет қысқартылды.')
  body=body.slice(0,Math.max(0,limit-keep.length-note.length-12))+'…\n'+note+'\n'+keep.slice(-Math.max(1,limit-note.length-10))
 }
 return [body,end].filter(Boolean).join('\n\n')
}
const eq=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b))
export function app(env=process.env,file='orders.sqlite'){
 const sql=new DatabaseSync(file),sessions=new Map()
 sql.exec('CREATE TABLE IF NOT EXISTS event (id INTEGER PRIMARY KEY, body TEXT, done INTEGER DEFAULT 0); CREATE TABLE IF NOT EXISTS metric (name TEXT PRIMARY KEY, n INTEGER)')
 const key=env.OPERATOR_KEY||randomUUID()
 function processText(session,text){
  const s=sessions.get(session)?.state||fresh()
  const x=restaurantReply(c,s,text)
  sessions.set(session,{state:s,ts:Date.now()})
  if(x.ticket){
   x.ticket.ts=Date.now();x.ticket.channel='web'
   x.ticket.number=Number(sql.prepare('INSERT INTO event(body) VALUES(?)').run(JSON.stringify(x.ticket)).lastInsertRowid)
  }
  if(x.metric)sql.prepare('INSERT INTO metric VALUES(?,1) ON CONFLICT(name) DO UPDATE SET n=n+1').run(x.metric)
  return {s,x}
 }
 const handler=async(req,res)=>{
  const path=req.url
  const send=(obj,status=200,type='application/json')=>{
   res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})
   res.end(type==='application/json'?JSON.stringify(obj):obj)
  }
  try{
   if(req.method==='GET'){
    const types={'/':'text/html','/index.html':'text/html','/phrases.js':'text/javascript','/weights.js':'text/javascript','/neural.js':'text/javascript','/consult.js':'text/javascript','/advisor.js':'text/javascript','/context.js':'text/javascript','/language.js':'text/javascript','/dialog.js':'text/javascript','/art.js':'text/javascript','/qwen.js':'text/javascript','/app.js':'text/javascript','/catalog.js':'text/javascript','/engine.js':'text/javascript','/meaning.js':'text/javascript','/guide.js':'text/javascript','/service.js':'text/javascript','/memory.js':'text/javascript','/nlu.js':'text/javascript','/style.css':'text/css','/food.webp':'image/webp','/menu.json':'text/plain'}
    if(!Object.hasOwn(types,path))return send({},404)
    let body=readFileSync(new URL(path==='/'?'index.html':path.slice(1),root))
    if(path==='/index.html'||path==='/')body=body.toString().replace('data-engine="local"','data-engine="server"')
    return send(body,200,types[path])
   }
   if(req.method!=='POST')return send({},405)
   let buf=''
   req.setEncoding('utf8')
   for await(let chunk of req){buf+=chunk;if(buf.length>16000)return send({},413)}
   for(let [k,v] of sessions)if(v.ts<Date.now()-3600000)sessions.delete(k)
   if(sessions.size>1000&&!['/api/desk','/api/resume'].includes(path))return send({},429)
   if(!req.headers['content-type']?.startsWith('application/json'))return send({},415)
   const data=JSON.parse(buf)
   if(path==='/api/resume'){
    const sid=data.sid
    const session=typeof sid==='string'&&/^[a-f0-9-]{36}$/.test(sid)&&sessions.get(sid)
    return send(session?{sid,s:session.state}:{})
   }
   if(path==='/api/chat'){
    if(typeof data.text!=='string'||!data.text.trim()||data.text.length>400)return send({},400)
    const sid=typeof data.sid==='string'&&/^[a-f0-9-]{36}$/.test(data.sid)&&sessions.has(data.sid)?data.sid:randomUUID()
    return send({sid,...processText(sid,data.text)})
   }
   if(path==='/api/desk'){
    if(!eq(data.key,key))return send({},403)
    if(Number.isSafeInteger(data.done))sql.prepare('UPDATE event SET done=1 WHERE id=?').run(data.done)
    const tickets=sql.prepare('SELECT * FROM event ORDER BY id DESC LIMIT 100').all().map(e=>({...JSON.parse(e.body),number:e.id,done:!!e.done}))
    return send({tickets,metrics:Object.fromEntries(sql.prepare('SELECT * FROM metric').all().map(e=>[e.name,e.n]))})
   }
   send({},404)
  }catch{send({error:'Проверьте данные запроса'},400)}
 }
 const server=http.createServer(handler)
 return {server,key}

}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const {server,key}=app()
 server.listen(Number(process.env.PORT||3088),'127.0.0.1',()=>{
  console.log('http://127.0.0.1:'+server.address().port)
  if(!process.env.OPERATOR_KEY)console.log('Ключ оператора на время сеанса:',key)
 })
}
