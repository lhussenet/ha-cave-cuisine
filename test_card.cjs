const assert=require('node:assert')
global.HTMLElement=class{attachShadow(){this.shadowRoot={}}}
global.customElements={get(){},define(k,c){global.Card=c}}
require('./cave/dist/cave-card.js')
let card=new Card()
card.setConfig({})
let vins=require('./cave/seed.json').wines
const update=()=>card.hass={states:{'sensor.cave_cuisine_bouteilles':{attributes:{vins}}}}
update()
const html=()=>card.shadowRoot.innerHTML
const click=dataset=>card.shadowRoot.onclick({target:{closest:()=>({dataset})}})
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
console.log('Carte OK')
