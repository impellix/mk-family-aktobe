// Private Sites worker. The build supplies the same conversation engine and catalog as Node.
// Only the existing access policy and a signed-in visitor can reach the cross-device queue.
export async function handleSite(req,db,c,page,ai,env){
 const send=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}})
 if(!req.headers.get('oai-authenticated-user-id'))return send({},403)
 const operator=!!env.MK_OPERATOR_EMAIL&&req.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()===env.MK_OPERATOR_EMAIL
 const url=new URL(req.url)
 if(url.pathname==='/api/desk'&&!operator)return send({},403)
 if(req.method==='GET'&&['/','/index.html'].includes(url.pathname))
  return new Response(page.replace('data-engine="hosted"','data-engine="hosted" data-operator="'+(operator?'yes':'no')+'" data-cloud="'+ai.status(env)+'"'),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})
 if(req.method!=='POST'||!['/api/chat','/api/resume','/api/desk'].includes(url.pathname))return send({},404)
 const source=req.headers.get('origin')
 if(source&&new URL(source).host!==url.host)return send({},403)
 if(!req.headers.get('content-type')?.startsWith('application/json'))return send({},415)
 const raw=await req.text()
 if(raw.length>4096)return send({},413)
 let input
 try{input=JSON.parse(raw)}catch{return send({},400)}
 if(!input||typeof input!=='object')return send({},400)
 const stmt=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql)
 if(url.pathname==='/api/desk'){
  if(Number.isSafeInteger(input.done))await stmt('UPDATE demo_orders SET done=1 WHERE id=?',input.done).run()
  const [queue,metrics]=await db.batch([
   stmt('SELECT * FROM demo_orders ORDER BY id DESC LIMIT 100'),
   stmt('SELECT * FROM demo_metrics ORDER BY hits DESC LIMIT 100')
  ])
  return send({tickets:queue.results.map(row=>({...JSON.parse(row.body),number:row.id,done:!!row.done})),metrics:Object.fromEntries(metrics.results.map(r=>[r.label,r.hits]))})
 }
 const now=Date.now()
 const row=typeof input.sid==='string'&&/^[a-f0-9-]{36}$/.test(input.sid)?await stmt('SELECT body,revision FROM demo_sessions WHERE id=? AND expires>?',input.sid,now).first():null
 if(url.pathname==='/api/resume')return send(row?{sid:input.sid,s:JSON.parse(row.body)}:{})
 if(typeof input.text!=='string'||input.text.length>400||!input.text.trim())return send({},400)
 const sid=row?input.sid:crypto.randomUUID(),s=row?JSON.parse(row.body):fresh()
 const pending=s.aiEdit
 delete s.aiEdit
 const before=structuredClone(s)
 const approved=pending&&pending.label===input.text&&pending.cart===JSON.stringify(s.cart)
 const action=approved?pending.command:input.text
 const recall=transcriptIndex(action)
 let x
 if(recall!=null&&!s.hold&&!privateInput(action)&&!parse(action,s).allergy){
  if(!s.lockLanguage)s.k=/[әғқңөұүіһ]|хабарлама|жаздым|айттым|сурадым/i.test(action)
  s.choices??=[]
  x={recall,text:transcriptAnswer([],recall,s.k),choices:s.choices,groups:[]}
 }else if(approved){
  const trial=structuredClone(s)
  x=restaurantReply(c,trial,action)
  if(x.ticket||trial.hold||pending.expected!==JSON.stringify(trial.cart)){
   x={text:s.k?'Өзгерісті қайта тексеріңіз. Себет өзгерген жоқ.':'Проверьте правку ещё раз. Корзина осталась прежней.',choices:[],groups:[],ticket:null}
  }else swapObject(s,trial)
 }else x=restaurantReply(c,s,action)
 // Every enabled user message gets a single interpretation before commit.
 // A locally computed draft is also the fallback on network or quota failure.
 if(input.allowAI!==false)await ai.understand(env,c,before,s,x,input.text,row?input.history:[],nowAktobe())
 const rev=crypto.randomUUID()
 // All side effects are conditional on the same successful revision update.
 const ops=[row?stmt('UPDATE demo_sessions SET revision=?,body=?,expires=? WHERE id=? AND revision=?',rev,JSON.stringify(s),now+3600000,sid,row.revision):
  stmt('INSERT INTO demo_sessions(id,revision,body,expires) VALUES (?,?,?,?)',sid,rev,JSON.stringify(s),now+3600000)]
 const guard=' WHERE EXISTS (SELECT id FROM demo_sessions WHERE id=? AND revision=?)'
 if(x.ticket){
  x.ticket.ts=now;x.ticket.channel='web'
  ops.push(stmt('INSERT INTO demo_orders(body) SELECT ?'+guard+' RETURNING id',JSON.stringify(x.ticket),sid,rev))
 }
 if(x.metric)ops.push(stmt('INSERT INTO demo_metrics(label,hits) SELECT ?,1'+guard+' ON CONFLICT(label) DO UPDATE SET hits=hits+1',x.metric,sid,rev))
 if(!row)ops.push(stmt('DELETE FROM demo_sessions WHERE expires<=?',now))
 if(x.ticket)ops.push(stmt('DELETE FROM demo_orders WHERE id <= (SELECT MAX(id)-100 FROM demo_orders)'))
 const results=await db.batch(ops)
 if(!results[0].meta.changes)return send({},409)
 if(x.ticket)x.ticket.number=results[1].results[0].id
 return send({sid,s,x,cloud:ai.status(env)})
}
