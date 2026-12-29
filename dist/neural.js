import {intentWeights} from './weights.js'
const netIndex=new Map(intentWeights.words.map((v,i)=>[v,i]))
const unpackWeights=([scale,data])=>Float32Array.from(atob(data),ch=>((ch.charCodeAt(0)<<24)>>24)*scale)
const inputWeights=unpackWeights(intentWeights.a),outputWeights=unpackWeights(intentWeights.b)
// Quantized two-layer network. The only output is an intent, never text or an order.
export function inferIntent(t){
 const {hidden,labels}=intentWeights
 const ids=new Set()
 let count=0,hits=0
 for(const w of t.split(' ')){
  if(w.length<2)continue
  const word='^'+w+'$'
  for(let i=-1;i<word.length-2;i++){
   const ix=netIndex.get(i<0?word:word.slice(i,i+3))
   count++
   if(ix!=null){ids.add(ix);hits++}
  }
 }
 if(ids.size<4||hits<count*.44)return {kind:'none',score:0}
 const h=new Float32Array(hidden),y=new Float32Array(labels.length)
 for(const i of ids)for(let j=0;j<hidden;j++)h[j]+=inputWeights[i*hidden+j]
 for(let j=0;j<hidden;j++){
  const activation=Math.tanh(h[j]/Math.sqrt(ids.size))
  for(let k=0;k<y.length;k++)y[k]+=activation*outputWeights[j*y.length+k]
 }
 const best=Math.max(...y),score=1/y.reduce((a,b)=>a+Math.exp((b-best)/1.45),0)
 return {kind:score>=.72?labels[y.indexOf(best)]:'none',score}
}
