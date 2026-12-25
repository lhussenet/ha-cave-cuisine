const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const handlers = {}, app = {}, overlay = {}, actions = []
let edited = false
const wine = {id:'sample', name:'Clos <test>',type:'Rouge',year:2022,region:'languedoc',appellation:'Minervois',quantity:2,tags:['canard'],operation:'add'}
const context = {
  document:{body:{style:{}},addEventListener:(name,fn)=>handlers[name]=fn,
    querySelector:key=>({'#app':app,'#overlay':overlay,'#toast':{}})[key]},
  window:{scrollTo(){},setInterval(fn,ms){assert.equal(ms,5000);handlers.tick=fn}},confirm:()=>true,setTimeout(){},clearTimeout(){},
  fetch:async (url,options)=>{
    if(url==='revision'){actions.push(url);return {ok:true,json:async()=>({rev:4})}}
    if(url==='api'&&options.method==='POST'){
      const data=JSON.parse(options.body)
      assert.equal(data.stockConfirmed,true)
      actions.push(data.wines[0].quantity)
      return {ok:true,json:async()=>({rev:5})}
    }
    if(url==='api')return {ok:true,json:async()=>edited?{admin:true,wines:[{...wine,tags:['fromage']}],recipes:[],rev:4}:{admin:true,wines:[],recipes:[],rev:1}}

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
  await vm.runInNewContext(['data.js','steps.js','app.js'].map(file=>fs.readFileSync('cave/dist/'+file,'utf8')).join('\n;'),context)
  const covers = new Set()
  for(let i=0;i<8;i++){
    const original = vm.runInContext(`photoHtml({id:'r${i+1}',imageIndex:${i}})`,context)
    assert.match(original,/recipes\.jpg/)
    assert.equal(vm.runInContext(`photoHtml({id:'r${i+1}'})`,context),original)
    covers.add(original)
  }
  assert.equal(covers.size,8)
  assert.equal(vm.runInContext("normalizeRecipe({id:'custom',imageIndex:0}).imageIndex",context),0)
  assert.match(vm.runInContext("photoHtml({id:'r1',photo:'data:image/jpeg;base64,YQ=='})",context),/uploaded/)
  assert.match(vm.runInContext("photoHtml({id:'custom'})",context),/recipe-photo empty/)
  assert.match(app.innerHTML,/Ajouter 2 × Clos &lt;test&gt;/)
  await click('basket-edit')
  assert.match(overlay.innerHTML,/Enregistrer dans le panier/)
  await click('close')
  assert.deepEqual(actions,['sync'])
  await click('basket-confirm')
  assert.deepEqual(actions,['sync','confirm'])
  assert.match(app.innerHTML,/Panier \(0\)/)
  edited=true
  context.document.hidden=true
  await handlers.tick()
  context.document.hidden=false
  overlay.firstChild={}
  await handlers.tick()
  overlay.firstChild=null
  assert.deepEqual(actions,['sync','confirm'])
  await handlers.tick()
  assert.deepEqual(actions,['sync','confirm','revision'])
  assert.equal(vm.runInNewContext('wines[0].quantity',context),2)
  assert.equal(vm.runInNewContext('wines[0].tags.join(",")',context),'fromage')
  vm.runInContext("go('wines')",context)
  assert.equal(app.innerHTML.match(/data-action="new-wine"/g).length,1)
  assert.doesNotMatch(app.innerHTML,/Actualiser|Scanner une étiquette|Ajouter un vin/)
  const bar={}
  const quick=action=>handlers.click({target:{closest:()=>({dataset:{action,stock:'sample'},closest:()=>bar})}})
  context.confirm=()=>false
  await quick('qty-minus')
  assert.equal(vm.runInContext('wines[0].quantity',context),2)
  assert.match(bar.innerHTML,/1 bouteille</)
  assert.match(bar.innerHTML,/qty-apply/)
  await quick('qty-plus')
  assert.doesNotMatch(bar.innerHTML,/qty-apply/)
  await quick('qty-plus')
  assert.match(bar.innerHTML,/3 bouteilles/)
  assert.equal(actions.at(-1),'revision')
  vm.runInContext("wines.push({...wines[0],id:'second'})",context)
  await handlers.click({target:{closest:()=>({dataset:{action:'qty-minus',stock:'second'},closest:()=>bar})}})
  await quick('qty-apply')
  assert.equal(vm.runInContext('wines[1].quantity',context),2)
  assert.equal(vm.runInContext('proposedStock(wines[1])',context),1)
  assert.equal(vm.runInContext('pendingStock.size',context),1)
  assert.equal(actions.at(-1),3)
  vm.runInContext("go('wine','sample')",context)
  assert.match(app.innerHTML,/data-action="qty-plus" data-stock="sample"/)
  assert.doesNotMatch(app.innerHTML,/qty-apply/)
  context.confirm=()=>assert.fail('Unexpected confirmation')
  await quick('qty-plus')
  await quick('qty-plus')
  assert.match(bar.innerHTML,/Valider/)
  assert.equal(actions.at(-1),3)
  await quick('qty-apply')
  assert.equal(actions.at(-1),5)
  assert.doesNotMatch(app.innerHTML,/qty-apply/)
  vm.runInContext("go('settings')",context)
  assert.match(app.innerHTML,/Historique/)
  assert.doesNotMatch(app.innerHTML,/Collection fictive|Tester la communication/)
  vm.runInContext("isAdmin=false;go('wine','sample')",context)
  assert.doesNotMatch(app.innerHTML,/data-nav="settings"|delete-wine|edit-wine/)
  assert.match(app.innerHTML,/qty-minus/)
  assert.match(app.innerHTML,/DOCS.md/)
  vm.runInContext("go('settings')",context)
  assert.equal(vm.runInContext('view',context),'wine')
  await click('delete-wine')
  assert.equal(vm.runInContext('wines.length',context),2)
  vm.runInContext("recipes=[{id:'p',name:'Plat',tags:[],ingredients:'Sel',steps:'Saler'}];go('recipe','p')",context)
  assert.match(app.innerHTML,/edit-recipe/)
  assert.doesNotMatch(app.innerHTML,/delete-recipe/)
  vm.runInContext(`
    recipes.push({...recipes[0],id:'d',name:'Crème',ingredients:'Vanille',tags:['epice']})
    readMenu({menu:{p:{course:'plat',wines:[]},d:{course:'dessert',wines:['sample']}}})
    courseFilter='dessert'
    recipeSearch='vanille'
    go('recipes')
  `,context)
  assert.match(app.innerHTML,/data-course="dessert" aria-pressed="true"/)
  assert.match(app.innerHTML,/data-recipe="d"/)
  assert.doesNotMatch(app.innerHTML,/data-recipe="p"/)
  assert.equal(vm.runInContext("compatible({id:'sample'},recipes[1])",context),true)
  assert.match(vm.runInContext("recipeSearch='sel';recipeItems()",context),/Aucune recette/)
  assert.match(vm.runInContext("courseFilter='all';recipeItems()",context),/data-recipe="p"/)
  assert.match(vm.runInContext("courseFields(recipes[1])",context),/value="dessert" selected/)
  assert.match(vm.runInContext("tagChecks(['dessert'])",context),/value="dessert" checked/)
  assert.equal(vm.runInContext("normalizeRecipe({...recipes[1],course:'dessert'}).course",context),'dessert')
  console.log('Panier et actualisation des fiches OK')
}
run().catch(error=>{console.error(error);process.exitCode=1})
