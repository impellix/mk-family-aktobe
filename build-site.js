import {readFileSync,mkdirSync,writeFileSync,copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const read=path=>readFileSync(path,'utf8')
execFileSync(process.execPath,['portable.js'])
const html=read('portable.html').replace('data-engine="local"','data-engine="hosted"')
if(!html.includes('data-engine="hosted"'))throw Error('Missing site setting')
const code=['language','meaning','nlu','catalog','dialog','context','advisor','weights','neural','phrases','consult','intent','basket','engine','memory','guide','service','interpret'].map(f=>read('dist/'+f+'.js').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const shared=read('dist/qwen.js').slice(read('dist/qwen.js').indexOf('const qwenQuestions=')).replace(/^export /gm,'')
const cloud=['brain.js','cloud.js'].map(name=>read(name).replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const script=[code,shared,cloud,'const hostedAI=makeCloud()',read('worker.js'),"const sitePage="+JSON.stringify(html),"let siteCatalog", "export default {async fetch(req,env){siteCatalog??=catalog("+read('dist/menu.json')+");return handleSite(req,env.DB,siteCatalog,sitePage,hostedAI,env)}}"].join('\n')
mkdirSync('dist/server',{recursive:true})
writeFileSync('dist/server/index.js',script)
if(process.argv.includes('--hosted')){
 mkdirSync('dist/.openai',{recursive:true})
 copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
}
