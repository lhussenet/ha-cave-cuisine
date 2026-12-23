const assert=require('node:assert')
global.HTMLElement=class extends EventTarget{attachShadow(){this.shadowRoot=new EventTarget()}}
global.customElements={get(){},define(k,c){global.Card=c}}
require('./cave/dist/cave-card.js')
let card=new Card()
card.setConfig({})
let vins=require('./cave/seed.json').wines
const update=()=>card.hass={states:{'sensor.cave_cuisine_bouteilles':{attributes:{vins}}}}
update()
const html=()=>card.shadowRoot.innerHTML
// Dispatch through EventTarget so a plain onclick property cannot pass this test.
function click(dataset){
  const root=card.shadowRoot
  const key=Object.keys(dataset)[0]
  assert(html().includes('data-'+key+'="'+dataset[key]+'"'))
  const event=new Event('click',{bubbles:true,composed:true})
  const button={dataset}
  Object.defineProperty(event,'target',{value:{closest:selector=>selector==='button'?button:null}})
  root.dispatchEvent(event)
}
assert(html().includes('86 bouteilles'))
click({region:'bourgogne'})
assert(html().includes('6 références · 13 bouteilles'))
assert.equal(html().match(/data-wine=/g).length,6)
vins[6].quantity--
update()
assert(html().includes('85 bouteilles')&&html().includes('6 références · 12 bouteilles'))
click({region:'languedoc'})
assert(html().includes('Minervois'))
click({wine:'v36'})
assert(html().includes('Les Vignes de Tramontane'))
click({region:'all'})
assert.equal(html().match(/data-wine=/g).length,40)
// Test the embedded map together with the actual application navigation.
const vm=require('node:vm'),fs=require('node:fs')
const app={},handlers={}
const context={
  document:{body:{},addEventListener:(name,fn)=>handlers[name]=fn,
    querySelector:key=>key==='#app'?app:key==='cave-cuisine-card'&&app.innerHTML?.includes('<cave-cuisine-card>')?(card=new Card()):null},
  window:{scrollTo(){}},
  fetch:async url=>({ok:true,json:async()=>({wines:vins,recipes:[],rev:1,basket:[]})})
}
async function testHome(){
  await vm.runInNewContext(['data.js','app.js'].map(file=>fs.readFileSync('cave/dist/'+file,'utf8')).join('\n;'),context)
  const go=code=>vm.runInContext(code,context)
  for(const key of new Set(vins.map(w=>w.region))){
    go("search='introuvable';type='Rosé';region='corse';go('home')")
    assert(!html().includes('<section>')&&!html().includes('data-wine='))
    click({mode:'refs'})
    assert(!html().includes('data-wine='))
    click({region:key})
    assert.equal(go('view'),'wines')
    assert(app.innerHTML.includes('value="'+key+'" selected'))
    assert.deepStrictEqual(Array.from(app.innerHTML.matchAll(/data-wine="([^"]+)"/g),m=>m[1]),vins.filter(w=>w.region===key).map(w=>w.id))
  }
  go("go('wine','v40')")
  await handlers.click({target:{closest:()=>({dataset:{action:'back-wines'}})}})
  assert.equal(go('region'),'corse')
  go("go('wines')")
  assert.equal(go('region'),'all')
  assert.equal(go('filteredWines().length'),40)
  console.log('Carte et navigation OK')
}
testHome().catch(err=>{console.error(err);process.exitCode=1})
