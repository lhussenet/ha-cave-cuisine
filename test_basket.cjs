const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const handlers = {}, app = {}, overlay = {}, actions = []
let edited = false
const wine = {id:'sample', name:'Clos <test>',type:'Rouge',year:2022,region:'languedoc',appellation:'Minervois',quantity:2,tags:['canard'],operation:'add'}
const context = {
  document:{body:{style:{}},addEventListener:(name,fn)=>handlers[name]=fn,
    querySelector:key=>({'#app':app,'#overlay':overlay,'#toast':{}})[key]},
  window:{scrollTo(){}},confirm:()=>true,setTimeout(){},clearTimeout(){},
  fetch:async (url,options)=>{
    if(url==='api')return {ok:true,json:async()=>edited?{wines:[{...wine,tags:['fromage']}],recipes:[],rev:4}:{wines:[],recipes:[],rev:1}}
    if(url==='wine-sync'){edited=true;actions.push(url);return {ok:true,json:async()=>({updated:1,skipped:0})}}
    assert.equal(url,'basket')
    const {action}=JSON.parse(options.body)
    actions.push(action)
    return {ok:true,json:async()=>action==='sync'?{rev:2,basket:[wine]}:{rev:3,basket:[],wines:[wine]}}
  }
}
function click(action){
  return handlers.click({target:{closest:()=>({dataset:{action},closest:()=>({dataset:{entry:'sample'}})})}})
}
async function run(){
  await vm.runInNewContext(['data.js','app.js'].map(file=>fs.readFileSync('cave/dist/'+file,'utf8')).join('\n;'),context)
  assert.match(app.innerHTML,/Ajouter 2 × Clos &lt;test&gt;/)
  await click('basket-edit')
  assert.match(overlay.innerHTML,/Enregistrer dans le panier/)
  await click('close')
  assert.deepEqual(actions,['sync'])
  await click('basket-confirm')
  assert.deepEqual(actions,['sync','confirm'])
  assert.match(app.innerHTML,/Panier \(0\)/)
  await click('refresh-wines')
  assert.deepEqual(actions,['sync','confirm','wine-sync'])
  assert.equal(vm.runInNewContext('wines[0].quantity',context),2)
  assert.equal(vm.runInNewContext('wines[0].tags.join(",")',context),'fromage')
  console.log('Panier et actualisation des fiches OK')
}
run().catch(error=>{console.error(error);process.exitCode=1})
