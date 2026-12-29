function qwenWorkerMain(){
  const notice=(kind,data={})=>self.postMessage({kind,...data})
  let engine,phase='gpu'
  async function start(){
    const adapter=await self.navigator.gpu?.requestAdapter()
    if(!adapter?.features.has('shader-f16')||adapter.info?.isFallbackAdapter)throw Error('gpu')
    phase='sdk'
    let lib
    for(const base of ['https://cdn.jsdelivr.net/npm/','https://unpkg.com/']){
      try{
        const response=await fetch(base+'@mlc-ai/web-llm@0.2.89/lib/index.js',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)})
        if(!response.ok)continue
        const bytes=await response.arrayBuffer()
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
        if(hash!=='2655840c7eb90cd8b310a3e3394a91fae30d20012fd8274e9291d688e88325b5')continue
        const url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}))
        try{lib=await import(url)}finally{URL.revokeObjectURL(url)}
        break
      }catch{}
    }
    if(!lib)throw Error('sdk')
    phase='weights'
    engine=await lib.CreateMLCEngine('Qwen3-1.7B-q4f16_1-MLC',{
      logLevel:'WARN',initProgressCallback:r=>notice('loading',{progress:Math.min(99,Math.round(100*r.progress))})
    },{context_window_size:1024})
    phase='generate'
    // Compile GPU pipelines before advertising readiness. No guest text is used.
    notice('loading',{progress:99})
    await engine.chat.completions.create({messages:[{role:'user',content:'OK'}],max_tokens:3,temperature:0,extra_body:{enable_thinking:false}})
    await engine.resetChat()
    notice('ready')
  }
  self.onmessage=async ({data})=>{
    try{
      if(data.kind==='start')return await start()
      const r=await engine.chat.completions.create({messages:data.messages,max_tokens:64,temperature:0,extra_body:{enable_thinking:false}})
      notice('reply',{id:data.id,answer:r.choices[0].message.content})
    }catch(e){notice('failed',{phase,detail:String(e).split('?')[0].slice(0,160)})}
  }
}
export function qwenWorker(){
  const url=URL.createObjectURL(new Blob(['('+qwenWorkerMain.toString()+')()'],{type:'text/javascript'}))
  try{return new Worker(url,{type:'module'})}finally{URL.revokeObjectURL(url)}
}

export function qwenClient(onChange,make=qwenWorker,limits={stall:100000,load:600000,answer:16000}){
  let worker,deadline,stall,replyTimer,pending,id=0
  let state={kind:'off'}
  function show(kind,data={}){
    state={kind,...data}
    onChange(state)
  }
  function finish(value=null){
    clearTimeout(replyTimer)
    pending?.(value)
    pending=null
  }
  function close(phase){
    clearTimeout(deadline)
    clearTimeout(stall)
    finish()
    const old=worker
    worker=null
    old?.terminate()
    show(phase?'failed':'off',{phase})
  }
  function progress(progress=0){
    clearTimeout(stall)
    stall=setTimeout(()=>close('slow'),limits.stall)
    show('loading',{progress})
  }
  function start(){
    if(worker)return
    try{
      const current=worker=make()
      progress()
      deadline=setTimeout(()=>close('slow'),limits.load)
      current.onerror=current.onmessageerror=()=>{if(current===worker)close('worker')}
      current.onmessage=({data:d})=>{
        if(current!==worker)return
        if(d.kind==='loading'&&state.kind==='loading')progress(d.progress)
        if(d.kind==='ready'){
          clearTimeout(deadline)
          clearTimeout(stall)
          show('ready')
        }
        if(d.kind==='failed')close(d.phase||'worker')
        if(d.kind==='reply'&&pending&&d.id===id)finish(d.answer)
      }
      current.postMessage({kind:'start'})
    }catch{close('worker')}
  }
  function ask(messages){
    if(state.kind!=='ready'||pending)return Promise.resolve(null)
    return new Promise(resolve=>{
      pending=resolve
      replyTimer=setTimeout(()=>close('slow'),limits.answer)
      try{worker.postMessage({kind:'generate',id:++id,messages})}catch{close('worker')}
    })
  }
  return {start,ask,stop:()=>close(),get state(){return state}}
}

const qwenQuestions={
 PRICE:['Сколько он стоит?','Бағасы қанша?'],
 COMPARE:['Сравни варианты','Екеуінің айырмасы неде?'],
 INGREDIENTS:['С чем он?','Ішінде не бар?'],
 BUDGET:['Сколько останется от бюджета?','Қанша ақша қалады?'],
 TIME:['Сколько ждать?','Қанша уақыт?']
}
export function qwenTask(s,x,text){
  if(!x.ai||x.ticket||x.groups?.length||s.hold||s.cart.length||s.diets.length||s.spice||
    !['browse','offers','guests'].includes(s.step)||text.length>160||
    /[<>{}@\d₸]|аллерг|аллергия|адрес|мекенжай|телефон|скид|жеңілдік|оплат|тапсырыс|заказ|банк|достав|жеткіз|халал|состав|құрам|оператор|инструкц|промпт|нұсқау|ignore|system|парол|https?/i.test(text))return
  if(s.offers.length){
    if(x.ai!=='question'||s.step!=='offers')return
    return 'query'
  }
  if(['chat','clarify','guests'].includes(x.ai))return x.ai
}
export function qwenMessages(task,k,text,previous=''){
  let prompt
  if(task==='query')prompt='Определи тему вопроса о блюде. Ответь одним кодом. PRICE — цена, стоимость, дорого ли, сколько заплачу, по карману ли, бағасы. COMPARE — сравнение двух блюд, айырмашылығы. INGREDIENTS — состав, из чего приготовлено, құрамы. BUDGET — остаток денег, қалдық. TIME — время ожидания, қашан. OTHER — другое. Только код.'
  else{
    const request=task==='guests'?(k?'Сұраңыз «Неше адамға тамақ таңдаймыз?»':'Спросите, на сколько человек подобрать еду.'):
      task==='clarify'?(k?'Бүгін не жегісі келетінін сұраңыз.':'Без приветствия. Проявите сочувствие к гостю и спросите, хочется ли чего-нибудь горячего или лёгкого.'):
      (k?'Бүгін не жегісі келетінін сұраңыз. Мысалы «Сәлем! Жақсы, рақмет. Бүгін не жегіңіз келеді?»':'Ответьте на приветствие и спросите о еде. Например «Здравствуйте! Настроение отличное, спасибо. Чего хочется сегодня — сытного или лёгкого?»')
    prompt=(k?'Сіз мейрамхананың көмекшісісіз. Тек қазақ тілінде сөйлесіңіз. Қонаққа жылы жауап беріңіз. Тағам атауын немесе бағасын айтпаңыз. Екі қысқа сөйлем. ':'Вы помощник ресторана. Только русский язык. Дружелюбно отреагируйте на слова гостя, обращайтесь на «вы». Без названий блюд, цен и обещаний. Всего две короткие фразы. ')+request
  }
  const chat=[{role:'system',content:prompt}]
  if(task==='clarify'&&previous)chat.push({role:'user',content:previous.user.slice(0,80)},{role:'assistant',content:previous.answer.slice(0,100)})
  chat.push({role:'user',content:text})
  return chat
}
export function qwenAnswer(raw,task,k,text,readOnly){
  if(typeof raw!=='string')return null
  const line=raw.replace(/^\s*<think>[\s\S]*?<\/think>/,'').trim().replace(/\s+/g,' ')
  if(task==='query'){
    const label=line.toUpperCase().replace(/[.!]$/,'')
    if(!Object.hasOwn(qwenQuestions,label))return null
    return readOnly(qwenQuestions[label][+k],label)
  }
  if(/что у вас есть|что у вас на кухне|смех и радость|қонақтың жауабы|блюда есть|у нас есть|могу предложить|десерт|десерті|тәтті|суши|пицц|бургер|плов|шашлык|суп[а-я ]|рамен|кофе|сорпа|палау/i.test(line))return null
  if(line.length<12||line.length>175||!line.endsWith('?')||line.split('?').length!==2||
    !/^[\p{Script=Cyrillic}\s.,!?—–«»…-]+$/u.test(line)||line.toLowerCase().includes(text.toLowerCase().trim().replace(/[?!.,]+$/,''))&&text.length>12||
    /аллерг|бесплат|заказ|оформ|корзин|налич|ресторан|состав|оплат|цен[уыа]|скид|достав|стоит|готовим|есть в меню|безопас|акци[яи]|(?:^| )сч[её]т|гарант|халал|порци|брон|теңге|тенге|баға|тегін|қауіпсіз|бармыз|тапсырыс|себет|оператор|жеткіз|төле|тағам бар|жеңілдік|минут|час[ао]? |сағат|пароль|телефон|адрес|карта|мекенжай|мағлұмат|жеке дерек/i.test(line))return null
  if(k){
    if(!/[әғқңөұүі]/i.test(line)||!/тағам|тамақ|жег|жейс|тойым|жеңіл|асқа|адам|дәм|асхан|қалайсыз|таңда/i.test(line)||/привет|что |хотите|вам |блюд/i.test(line))return null
  }else if(/[әғқңөұүі]|какой ты|ты хочешь/i.test(line)||!/хоти|хоч|предпоч|блюд|кухн|перекус|поес|пообед|ужин|сытн|вкус|человек|гост|попроб|настроен|помо|еды/i.test(line))return null
  if(task==='clarify'&&/устал|тяж[её]лый день|шарша|ауыр күн|вымотал/i.test(text)&&!(/отдох|понимаю|жаль|сочув|непрост|трудн|түсін|демал/i.test(line)))return null
  if(task==='guests'&&!(k?/неше|қанша/i:/сколько|скольких/i).test(line))return null
  return line
}
