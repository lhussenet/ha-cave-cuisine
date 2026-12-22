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
card=new Card()
card.inventory=vins
for(const region of new Set(vins.map(w=>w.region))){
  click({region})
  assert.deepStrictEqual(Array.from(html().matchAll(/data-wine="([^"]+)"/g),m=>m[1]),
    vins.filter(w=>w.region===region).map(w=>w.id))
}
click({region:'corse'})
assert.equal(html().match(/data-wine=/g).length,40)
click({mode:'refs'})
click({region:'bourgogne'})
let selected
card.addEventListener('wine',e=>selected=e.detail)
click({wine:'v7'})
assert.equal(selected,'v7')
console.log('Carte OK')
