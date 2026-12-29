import {readFileSync as read,writeFileSync} from 'node:fs'
function load(x){return read(new URL('./dist/'+x,import.meta.url),'utf8')}
let code=['language','meaning','nlu','catalog','dialog','context','advisor','weights','neural','phrases','consult','intent','basket','engine','memory','guide','service','art','qwen','app'].map(file=>load(file+'.js').replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
const css=load('style.css').replace('food.webp','data:image/webp;base64,'+read(new URL('./dist/food.webp',import.meta.url)).toString('base64'))
const html=load('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>').replace('<script type="module" src="app.js"></script>',()=>'<script type="module">window.MK_DATA='+load('menu.json').replaceAll('<','\\u003c')+';\n'+code+'</script>')
writeFileSync(process.argv[2]||'portable.html',html)
