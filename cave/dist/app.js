let isAdmin=false
const guideUrl='https://github.com/lhussenet/ha-cave-cuisine/blob/main/cave/DOCS.md'
const restrictedActions=new Set(['edit-wine','delete-wine','delete-recipe','basket-discard','export','import','copy-stock','copy-edit-prompt'])
let movements=[],wines=[],recipes=[],rev=0,busy=false;

let view='home',activeId='',region='all',type='all',search='',recipeSearch='',courseFilter='all',photo='',editId='',toastTimer;
const $=s=>document.querySelector(s);
const e=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const id=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const regionName=r=>REGIONS.find(x=>x[0]===r)?.[1]||'Autre région';
const colors={'Rouge':'#78384a','Blanc':'#baa361','Rosé':'#d58f96','Effervescent':'#b0a65e'};
let basket=[],basketEdit='',syncStatus=''
async function basketRequest(action,fields={}){
  if(busy)return false
  busy=true;document.body.inert=true
  try{
    const response=await fetch('basket',{method:'POST',headers:{'Content-Type':'application/json','X-Cave':'1'},body:JSON.stringify({rev,action,...fields})})
    const data=await response.json()
    if(response.status===409){alert('La cave a changé. Recharge les données avant de recommencer.');location.reload();return false}
    if(!response.ok)throw Error(data.error||'')
    basket=data.basket;rev=data.rev
    if(data.wines)wines=data.wines
    if(data.movements)movements=data.movements
    if(data.pairings)readMenu(data)
    if(action==='sync')syncStatus=data.skipped?'Fiches ignorées ou invalides dans la liste Home Assistant · '+data.skipped:'Liste Cave Cuisine synchronisée.'
    return true
  }catch(err){
    if(action==='sync')syncStatus='Synchronisation impossible. Vérifie la liste Home Assistant todo.cave_cuisine. Le panier local reste disponible.'
    else alert(err.message||'Opération impossible. Vérifie les champs et la quantité.')
    return false
  }finally{busy=false;document.body.inert=false}
}
async function localPost(path,body){
  const res=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','X-Cave':'1'},body:JSON.stringify(body)})
  const result=await res.json()
  if(!res.ok)throw Error(result.error||'Service indisponible.')
  return result
}
function remotePhoto(w){
  return '<div class="field wide"><label for="f-photoUrl">Lien direct de la photo du producteur (HTTPS)</label><input id="f-photoUrl" name="photoUrl" type="text" value="'+e(w.photoUrl||'')+'"><div class="top-actions">'+btn('Charger l’image','preview-photo')+btn('Enlever la photo','clear-photo')+'</div><small>Vérifie le domaine avant le chargement. Seule la photo affichée sera enregistrée.</small></div>'
}
function showPhoto(value){
  photo=value
  const img=$('#photo-preview')
  img.hidden=!value
  if(value)img.src=value
  else img.removeAttribute('src')
}
function basketPage(){
  const cards=basket.map(w=>{
    const same=wines.filter(v=>['name','appellation','year','region','type'].every(k=>String(v[k]).trim().toLowerCase()===String(w[k]).trim().toLowerCase()))
    const stock=same.length===1?'En cave · '+same[0].quantity+(w.operation==='add'?' — ajout au stock existant':''):same.length?'Plusieurs références identiques':w.operation==='remove'?'Aucune correspondance':'Nouvelle référence'
    const complete=w.year&&w.appellation&&REGIONS.some(r=>r[0]===w.region)&&Object.hasOwn(colors,w.type)
    return '<article class="draft" data-entry="'+e(w.id)+'">'+(w.photo?'<img class="draft-photo" alt="Bouteille" src="'+e(w.photo)+'">':w.photoUrl?'<p>Photo proposée · ouvrir la fiche et choisir « Charger l’image ».</p>':'')+'<strong>'+ (w.operation==='remove'?'Ancien retrait à écarter · ':'Ajouter ')+w.quantity+' × '+e(w.name)+'</strong><p>'+e([w.appellation,w.year,w.type,regionName(w.region)].filter(Boolean).join(' · '))+'</p><p>'+e([w.grapes,w.aromas,w.tags.map(t=>TAGS[t]).join(', '),w.notes].filter(Boolean).join(' · '))+'</p><b>'+e(complete?stock:'Fiche à compléter')+'</b><div class="top-actions">'+btn('Vérifier et modifier','basket-edit')+(isAdmin?btn('Écarter','basket-discard'):'')+'</div></article>'
  }).join('')
  const total=op=>basket.reduce((n,w)=>n+(w.operation===op?w.quantity:0),0)
  return '<div class="topbar"><h1>Panier</h1><div class="top-actions">'+btn('Accueil','basket-home','home')+btn('Coller une fiche','basket-paste')+btn('Copier la consigne ChatGPT','basket-prompt')+'</div></div><p role="status">'+e(syncStatus)+'</p>'+
    (cards?'<p>Vérifie les fiches avant de modifier le stock. Le panier ajoute uniquement des bouteilles.</p>'+cards+'<div class="top-actions"><strong>Entrées +'+total('add')+'</strong>'+btn('Valider le panier','basket-confirm','check','primary')+'</div>':'<div class="notice">Panier vide. Envoie une photo de l’étiquette à ChatGPT avec la consigne copiée ici. La synchronisation est automatique.</div>')
}
let polling=false
async function watchInventory(){
  if(polling||busy||document.hidden||$('#overlay').firstChild)return
  polling=true
  const initial=rev
  try{
    const res=await fetch('revision',{cache:'no-store'})
    if(res.status===403){location.reload();return}
    if(!res.ok)return
    const status=await res.json()
    if(typeof status.admin==='boolean'&&status.admin!==isAdmin){location.reload();return}
    if(status.rev===initial||document.hidden||document.activeElement?.matches('input,textarea,select'))return
    const response=await fetch('api',{cache:'no-store'})
    if(!response.ok)return
    const data=await response.json()
    if(document.hidden||busy||rev!==initial||$('#overlay').firstChild||document.activeElement?.matches('input,textarea,select'))return
    const incoming=(data.basket||[]).some(row=>!basket.some(old=>old.id===row.id))
    isAdmin=data.admin===true;movements=data.movements||[];wines=data.wines;recipes=data.recipes;rev=data.rev;basket=data.basket||[];readMenu(data)
    render()
    if(incoming)toast('Nouvelle fiche dans le panier.')
  }catch{ /* Une reconnexion déclenchera une nouvelle lecture. */ }
  finally{polling=false}
}
function basketNotice(){
  if(!basket.length||view==='basket')return ''
  const count=basket.reduce((n,w)=>n+w.quantity,0)
  return '<button class="basket-notice" data-action="basket-sync">'+icon('bottle')+'<span>'+count+' bouteille'+(count>1?'s':'')+' à valider</span><strong>Voir le panier ›</strong></button>'
}
async function load(){
  const response=await fetch('api',{cache:'no-store'})
  if(response.status===403){
    $('#app').textContent='Compte non reconnu. Rouvre Ma cave depuis la barre latérale Home Assistant.'
    return
  }
  if(!response.ok)throw Error()
  const data=await response.json()
  isAdmin=data.admin===true;movements=data.movements||[];wines=data.wines;recipes=data.recipes;rev=data.rev;basket=data.basket||[];readMenu(data)
  $('#app').textContent='Ouverture de la cave…'
  await basketRequest('sync')
  if(typeof window.setInterval==='function'){window.setInterval(watchInventory,5000);document.addEventListener('visibilitychange',watchInventory)}
  if(basket.length)view='basket'
  render()
}
async function save(stockConfirmed=false,nextRecipes=recipes,change=null){
  if(busy)return false
  busy=true;document.body.inert=true
  try{
    const response=await fetch('api',{method:'POST',headers:{'Content-Type':'application/json','X-Cave':'1'},body:JSON.stringify(isAdmin?{rev,wines,recipes:nextRecipes,stockConfirmed}:{rev,stockConfirmed,...change})})
    if(response.status===403){alert('Droits insuffisants. Rouvre Ma cave depuis Home Assistant.');location.reload();return false}
    if(response.status===413&&nextRecipes!==recipes){alert('Collection trop volumineuse (32 Mio maximum). Réduis le nombre ou la taille des images.');return false}
    if(!response.ok)throw Error(response.status)
    const saved=await response.json();rev=saved.rev;movements=saved.movements||[];readMenu(saved)
    return true
  }catch(err){
    alert(err.message==='409'?'Un autre appareil a modifié la cave. Recharge les données et recommence.':'Échec de sauvegarde. Vérifie la connexion et la taille des photos.')
    if(nextRecipes===recipes)location.reload();return false
  }finally{busy=false;document.body.inert=false}
}
function toast(msg){const t=$('#toast');t.textContent=msg;t.className='toast show';clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.className='',3300)}
function icon(name){const paths={
glass:'<path d="M8 3h8l2 7a6 6 0 0 1-12 0l2-7zm4 13v5m-4 0h8M7 10h10"/>',home:'<path d="m3 10 9-7 9 7v11h-7v-7h-4v7H3z"/>',bottle:'<path d="M10 3h4v6l3 4v7a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-7l3-4zM7 15h10m-7-9h4"/>',book:'<path d="M5 4h13a2 2 0 0 1 2 2v14H6a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2zm1 16V4m4 5h6m-6 4h6"/>',map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',plus:'<path d="M12 5v14M5 12h14"/>',camera:'<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',users:'<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m5 10v-3a6 6 0 0 0-4-5"/>',back:'<path d="m14 6-6 6 6 6M8 12h13"/>',edit:'<path d="m15 4 5 5L9 20H4v-5zM13 6l5 5"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M10 2h4l1 3 3 1 3 2-1 4 1 4-3 2-3 1-1 3h-4l-1-3-3-1-3-2 1-4-1-4 3-2 3-1z"/>',check:'<path d="m5 12 4 4 10-10"/>',utensils:'<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18m13 0V3c-4 2-5 7-5 10h5"/>'};return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||'')+'</svg>'}
const btn=(label,action,ico='',cls='')=>'<button class="btn '+cls+'" data-action="'+action+'">'+(ico?icon(ico):'')+e(label)+'</button>';
function navButton(v,label,ico,mobile=false){return '<button class="'+(mobile?'':'nav-btn ') +((view===v||(v==='wines'&&view==='wine')||(v==='recipes'&&view==='recipe'))?'active':'')+'" data-nav="'+v+'">'+icon(ico)+'<span>'+label+'</span></button>'}
function brand(){return '<button class="brand" data-nav="home"><span class="brand-mark">'+icon('glass')+'</span><span><h2>Cave &amp; Cuisine</h2><small>Le plaisir des accords</small></span></button>'}
function guideLink(cls){
  return '<a class="'+cls+'" href="'+guideUrl+'" target="_blank" rel="noopener noreferrer">'+icon('book')+'<span>Guide</span></a>'
}
function shell(content){return '<div class="mobile-nav">'+brand()+'<div class="mobile-links">'+navButton('home','Accueil','home',true)+navButton('wines','Cave','bottle',true)+navButton('recipes','Recettes','book',true)+(isAdmin?navButton('settings','Paramètres','settings',true):guideLink('mobile-guide'))+'</div></div><div class="shell"><aside>'+brand()+'<div class="nav-label">Ma collection</div>'+navButton('home','Vue d’ensemble','home')+navButton('wines','Ma cave','bottle')+navButton('recipes','Mes recettes','book')+'<div class="nav-bottom">'+(isAdmin?navButton('settings','Paramètres','settings'):'')+guideLink('nav-btn guide')+'<p class="app-version">'+(isAdmin?'Administrateur':'Utilisateur')+' · 1.11.0</p></div></aside><main class="main">'+content+'</main></div>'}
function go(v,x=''){if(v==='settings'&&!isAdmin)return;view=v;activeId=x;if(v==='wines'&&x!=='return'){search='';type='all';region=x||'all'}render();window.scrollTo({top:0,behavior:'instant'})}
function stats(){let inventory=wines.filter(w=>w.quantity>0);return '<div class="stats">'+[
['bottle',wines.reduce((s,w)=>s+Number(w.quantity||0),0),'Bouteilles en cave'],['glass',inventory.length,'Références disponibles'],['map',new Set(inventory.map(w=>w.region)).size,'Régions viticoles'],['book',recipes.length,'Recettes maison']].map(([i,n,l])=>'<div class="stat"><span class="stat-icon">'+icon(i)+'</span><div><strong>'+n+'</strong><div class="stat-label">'+l+'</div></div></div>').join('')+'</div>'}
function bottle(w){if(w.photo)return '<img class="bottle-photo" src="'+e(w.photo)+'" alt="Photo de '+e(w.name)+'">';const col=w.type==='Rouge'?'#392c32':w.type==='Rosé'?'#b98c82':w.type==='Effervescent'?'#667448':'#9b9b61';return '<svg class="bottle" viewBox="0 0 56 160" aria-hidden="true"><defs><linearGradient id="glass'+e(w.id)+'"><stop stop-color="#161b15"/><stop offset=".3" stop-color="'+col+'"/><stop offset=".58" stop-color="'+col+'"/><stop offset="1" stop-color="#1e251b"/></linearGradient></defs><rect x="22" y="1" width="12" height="28" rx="2" fill="'+(w.type==='Rouge'?'#7b3444':'#c6af78')+'"/><path d="M22 28h12v19c0 8 15 13 15 24v81q0 7-7 7H14q-7 0-7-7V71c0-11 15-16 15-24z" fill="url(#glass'+e(w.id)+')"/><path d="M13 75v62" stroke="#fff" opacity=".14" stroke-width="3"/><rect x="9" y="90" width="38" height="43" rx="1" fill="#f3edda"/><path d="M12 95h32m-32 31h32" stroke="#ad9d7d" stroke-width=".7"/><path d="m28 100 5 7-5 7-5-7z" fill="'+(colors[w.type]||'#7c6d40')+'"/><text x="28" y="122" text-anchor="middle" font-family="Georgia" font-size="5" fill="#453e33">'+e(w.year)+'</text></svg>'}
const courses={entree:'Entrée',plat:'Plat',dessert:'Dessert'}
let pairings={},menu={}
function readMenu(data){
  pairings=data.pairings||{}
  menu=data.menu||{}
  for(const entry of Object.values(menu))entry.wines=new Set(entry.wines)
}
function courseOf(r){return menu[r.id]?.course||r.course||'plat'}
function foodTags(r){return courseOf(r)==='dessert'?[]:r.tags.filter(t=>t!=='dessert')}
function compatible(w,r){return menu[r.id]?.wines?.has(w.id)===true}
function matches(w,r){return w.quantity>0&&compatible(w,r)}
function wineCard(w){return '<button class="card wine-card" data-wine="'+e(w.id)+'"><div class="bottle-bg">'+bottle(w)+'</div><div class="wine-content"><div class="wine-type" style="color:'+colors[w.type]+'"><span class="dot" style="background:'+colors[w.type]+'"></span>'+e(w.type)+' · '+e(w.year)+'</div><h3>'+e(w.name)+'</h3><div class="wine-app">'+e(w.appellation)+' · '+e(regionName(w.region))+'</div><div class="wine-bottom"><span class="pill">'+w.quantity+' bouteille'+(w.quantity!==1?'s':'')+'</span><span class="muted">'+recipes.filter(r=>matches(w,r)).length+' accord(s)</span></div></div></button>'}
// Original covers share a 4 × 2 sheet. Backups imported by 1.9.0 lost
// imageIndex, but retained the original recipe identifiers r1 through r8.
function coverIndex(r){
  if(Number.isInteger(r.imageIndex)&&r.imageIndex>=0&&r.imageIndex<8)return r.imageIndex
  if(/^r[1-8]$/.test(r.id))return Number(r.id[1])-1
}
function photoHtml(r){
  if(r.photo)return '<div class="recipe-photo uploaded" role="img" aria-label="'+e(r.name)+'" style="background-image:url(&quot;'+e(r.photo)+'&quot;)"></div>'
  const index=coverIndex(r)
  if(index!==undefined){
    // Crop inside each tile so that adjacent dishes never show at the edges.
    const x=(index%4)*444+3,y=Math.floor(index/4)*444+3
    return '<div class="recipe-photo original" role="img" aria-label="'+e(r.name)+'">'+
      '<svg aria-hidden="true" viewBox="'+x+' '+y+' 437 437" preserveAspectRatio="xMidYMid slice">'+
      '<image href="recipes.jpg" width="1774" height="887"/></svg></div>'
  }
  return '<div class="recipe-photo empty">'+icon('utensils')+'</div>'
}
function recipeCard(r){let count=wines.filter(w=>matches(w,r)).length;return '<button class="card recipe-card" data-recipe="'+e(r.id)+'">'+photoHtml(r)+'<div class="recipe-content"><div class="course-label">'+courses[courseOf(r)]+'</div><h3>'+e(r.name)+'</h3><div class="recipe-meta"><span class="inline-icon">'+icon('clock')+duration(r.prep+r.cook)+'</span><span class="inline-icon">'+icon('users')+e(r.servings)+' pers.</span></div><div class="match-count">'+count+' vin'+(count!==1?'s':'')+' de votre cave</div></div></button>'}
function duration(n){n=Number(n)||0;return n>=60?Math.floor(n/60)+' h'+(n%60?' '+n%60:''):n+' min'}

function filteredWines(){let s=search.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');return wines.filter(w=>(region==='all'||w.region===region)&&(type==='all'||w.type===type)&&[w.name,w.appellation,w.year,w.grapes,regionName(w.region)].join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(s))}
const pendingStock=new Map()
function proposedStock(w){
  const draft=pendingStock.get(w.id)
  if(draft && draft.before===w.quantity)return draft.after
  pendingStock.delete(w.id)
  return w.quantity
}
function stockControls(w){
  const n=proposedStock(w),changed=n!==w.quantity
  const control=(action,sign,label,disabled=false)=>'<button data-action="qty-'+action+'" data-stock="'+e(w.id)+'" aria-label="'+label+' · '+e(w.name)+' '+e(w.year)+'"'+(disabled?' disabled':'')+'>'+sign+'</button>'
  return '<span class="pill'+(changed?' pending':'')+'" aria-live="polite">'+n+' bouteille'+(n!==1?'s':'')+'</span>'+
    control('minus','−','Retirer une bouteille',n===0)+control('plus','+','Ajouter une bouteille',n===9999)+
    (changed?control('apply',icon('check')+(view==='wine'?'Valider':''),'Valider le stock de '+w.quantity+' à '+n):'')
}
function stockCard(w){
  return '<article class="card stock-card"><div class="bottle-bg">'+bottle(w)+'</div>'+
    '<div class="wine-content"><div class="wine-type" style="color:'+colors[w.type]+'"><span class="dot" style="background:'+colors[w.type]+'"></span>'+e(w.type)+' · '+e(w.year)+'</div>'+
    '<h3><button data-wine="'+e(w.id)+'">'+e(w.name)+'</button></h3>'+
    '<div class="wine-app">'+e(w.appellation)+' · '+e(regionName(w.region))+'</div>'+
    '<small>'+recipes.filter(r=>matches(w,r)).length+' accord(s)</small></div>'+
    '<div class="stock-actions">'+stockControls(w)+'</div></article>'
}
function wineItems(){let list=filteredWines();return '<div class="count-text">'+list.length+' référence'+(list.length!==1?'s':'')+(region!=='all'?' · '+e(regionName(region)):'')+'</div><div class="wine-grid" style="margin-top:12px">'+(list.length?list.map(stockCard).join(''):'<div class="empty-state">Aucun vin ne correspond aux filtres.</div>')+'</div>'}
function wineFilter(id,label,symbol,value,options){
  return '<div class="wine-filter'+(value==='all'?'':' is-active')+'">'+icon(symbol)+
    '<select id="'+id+'-filter" aria-label="'+label+'">'+options+'</select></div>'
}
function filters(){return '<div class="filters wine-filters"><div class="search-wrap">'+icon('search')+'<input id="wine-search" placeholder="Rechercher un vin, une appellation…" aria-label="Rechercher un vin" value="'+e(search)+'"></div>'+wineFilter('region','Région','map',region,'<option value="all">Toutes les régions</option>'+REGIONS.map(r=>'<option value="'+r[0]+'" '+(region===r[0]?'selected':'')+'>'+e(r[1])+'</option>').join(''))+wineFilter('type','Type de vin','glass',type,'<option value="all">Tous les types</option>'+Object.keys(colors).map(t=>'<option '+(type===t?'selected':'')+'>'+t+'</option>').join(''))+((region!=='all'||type!=='all'||search)?btn('Effacer','clear-filters','','small'):'')+'</div>'}
function wineList(){return '<section id="wine-section"><div class="section-bar"><h2>'+ (region==='all'?'Ma sélection de vins':e(regionName(region)))+'</h2></div>'+filters()+'<div id="wine-items">'+wineItems()+'</div></section>'}
function home(){
  return '<cave-cuisine-card>'+btn('Panier ('+basket.length+')','basket-sync')+'</cave-cuisine-card>'
}
function winePage(){return '<div class="topbar"><div><div class="eyebrow">Collection de vins</div><h1>Ma cave</h1><p class="lede">Retrouvez et gérez toutes vos bouteilles.</p></div><div class="top-actions">'+btn('Ajouter','new-wine','plus','primary')+'</div></div>'+stats()+wineList()}
function wineDetail(w){if(!w)return '<div class="empty-state">Ce vin n’existe plus.</div>';const rr=recipes.filter(r=>compatible(w,r));let drink=w.drinkFrom&&w.drinkTo?e(w.drinkFrom)+' – '+e(w.drinkTo):'Non renseignée';return '<button class="back" data-action="back-wines">'+icon('back')+'Retour à la cave</button><div class="card detail-hero"><div class="detail-visual">'+bottle(w)+'</div><div class="detail-info"><div class="wine-type" style="color:'+colors[w.type]+'">'+e(w.type)+' · '+e(regionName(w.region))+'</div><h1>'+e(w.name)+'</h1><p class="lede">'+e(w.appellation)+' · Millésime '+e(w.year)+'</p><div class="detail-meta"><div><label>Cépages</label><strong>'+e(w.grapes||'Non renseignés')+'</strong></div><div><label>Fenêtre de dégustation estimée</label><strong>'+drink+'</strong></div><div><label>Température de service indicative</label><strong>'+({Rouge:'14–18 °C',Blanc:'9–12 °C',Rosé:'8–12 °C',Effervescent:'7–10 °C'}[w.type]||'À préciser')+'</strong></div><div class="detail-stock"><label>Stock de bouteilles</label><div class="stock-actions">'+stockControls(w)+'</div></div></div><div class="top-actions" style="justify-content:flex-start">'+(isAdmin?btn('Modifier la fiche','edit-wine','edit')+btn('Supprimer','delete-wine','','small danger'):'')+'</div></div></div><div class="detail-columns"><div class="card pad"><h2>Profil gustatif</h2><p>'+e(w.aromas||'À compléter')+'</p>'+(w.notes?'<h3 style="margin:18px 0 7px">Notes des administrateurs</h3><p class="note">'+e(w.notes)+'</p>':'')+'</div><div class="card pad"><h2>Accords mets &amp; vins</h2><div class="tags">'+w.tags.map(t=>'<span class="tag">'+e(TAGS[t]||t)+'</span>').join('')+'</div><p class="lede">Suggestions fondées sur le profil et les familles de mets.</p></div></div><div class="section-bar subhead"><h2>Mes recettes idéales</h2><span class="count-text">'+rr.length+' recette(s) compatible(s)</span></div><p class="match-rule">Suggestions selon les accords sélectionnés sur cette fiche, à ajuster selon votre goût.</p><div class="recipe-grid compact">'+(rr.length?rr.map(recipeCard).join(''):'<div class="empty-state">Aucune recette compatible. Ajoutez une recette ou modifiez les accords.</div>')+'</div>'}

function bestWines(r){
  const picks=(pairings[r.id]||[]).filter(p=>wines.some(w=>w.id===p.id&&w.quantity>0))
  const cards=picks.map((p,i)=>'<div><p class="pairing"><b>'+(i+1)+'</b> '+e(p.raison)+'</p>'+wineCard(wines.find(w=>w.id===p.id))+'</div>').join('')
  const empty=courseOf(r)==='dessert'?'Aucun vin adapté en stock. Vérifiez la mention « Desserts » sur vos fiches de vin.':'Aucun accord en stock. Vérifiez les familles de mets sur les fiches.'
  return '<div class="section-bar subhead"><h2>Les meilleurs accords de ma cave</h2></div><p class="match-rule">Sélection indicative selon les familles de mets, les ingrédients, le style du vin et sa période de dégustation.</p><div class="wine-grid">'+(cards||'<p>'+empty+'</p>')+'</div>'
}
function recipeItems(){
  const query=recipeSearch.trim().toLowerCase()
  const found=recipes.filter(r=>{
    const course=courseOf(r)
    if(courseFilter!=='all'&&courseFilter!==course)return false
    const tags=foodTags(r)
    return [r.name,r.ingredients,courses[course],...tags,...tags.map(t=>TAGS[t])].join(' ').toLowerCase().includes(query)
  })
  const cards=found.length?found.map(recipeCard).join(''):'<div class="empty-state">Aucune recette trouvée pour cette sélection.</div>'
  return '<p class="count-text" role="status">'+found.length+' recette'+(found.length===1?'':'s')+'</p><div class="recipe-grid">'+cards+'</div>'
}
function recipeList(){
  const filters=Object.entries({all:'Toutes',...courses}).map(([key,label])=>
    '<button data-action="filter-course" data-course="'+key+'" aria-pressed="'+(courseFilter===key)+'">'+label+(key==='all'?'':'s')+'</button>').join('')
  return '<div class="topbar"><div><div class="eyebrow">Carnet personnel</div><h1>Mes recettes</h1><p class="lede">Vos recettes favorites et les vins de votre cave pour les accompagner.</p></div><div class="top-actions">'+btn('Nouvelle recette','new-recipe','plus','primary')+'</div></div>'+
    '<div class="filters"><div class="search-wrap">'+icon('search')+'<input type="search" aria-label="Rechercher une recette ou un ingrédient" id="recipe-search" placeholder="Recette ou ingrédient…" value="'+e(recipeSearch)+'"></div>'+
    '<div class="course-filters" role="group" aria-label="Catégorie de recette">'+filters+'</div></div><div id="recipe-items">'+recipeItems()+'</div>'
}
function recipeDetail(r){if(!r)return '<div class="empty-state">Recette introuvable.</div>';const vw=wines.filter(w=>matches(w,r)&&!(pairings[r.id]||[]).some(p=>p.id===w.id));return '<button class="back" data-nav="recipes">'+icon('back')+'Retour aux recettes</button><div class="card recipe-hero">'+photoHtml(r)+'<div class="detail-info"><div class="eyebrow">'+courses[courseOf(r)]+'</div><h1>'+e(r.name)+'</h1><div class="recipe-meta"><span class="inline-icon">'+icon('clock')+' Préparation '+duration(r.prep)+'</span><span class="inline-icon">'+icon('clock')+' Cuisson '+duration(r.cook)+'</span><span class="inline-icon">'+icon('users')+' '+e(r.servings)+' pers.</span></div><div class="tags">'+foodTags(r).map(t=>'<span class="tag">'+e(TAGS[t]||t)+'</span>').join('')+'</div><div class="top-actions" style="justify-content:flex-start;margin-top:22px">'+btn('Modifier la recette','edit-recipe','edit','primary')+(isAdmin?btn('Supprimer','delete-recipe','','small danger'):'')+'</div></div></div><div class="recipe-sections"><div class="card pad"><h2>Ingrédients</h2><ul class="ingredients">'+r.ingredients.split('\n').filter(Boolean).map(x=>'<li><input type="checkbox" aria-label="'+e(x)+'"><span>'+e(x)+'</span></li>').join('')+'</ul></div><div class="card pad"><h2>Préparation</h2><ol class="steps">'+stepList(r.steps)+'</ol></div></div>'+bestWines(r)+'<div class="section-bar subhead"><h2>Autres accords</h2><span class="count-text">'+vw.length+' référence(s) compatible(s)</span></div><p class="match-rule">Vins disponibles adaptés à la famille principale du plat.</p><div class="wine-grid">'+(vw.length?vw.map(wineCard).join(''):'<div class="empty-state">Aucun autre vin disponible.</div>')+'</div>'}
function confirmStock(w,before,after){
  return confirm(w.name+' · '+w.year+'\nStock en bouteilles : '+before+' → '+after+'\nValider cette modification de la cave ?')
}
function movementLog(){
  const rows=movements.map(m=>{
    const delta=m.after-m.before
    const date=new Date(m.at*1000).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})
    return '<li><div><strong>'+e(m.name)+' · '+e(m.year)+'</strong><small>'+e(m.appellation)+' · '+date+(m.actor?' · '+e(m.actor):'')+'</small></div><div><b class="'+(delta>0?'in':'out')+'">'+(delta>0?'Ajout +':'Retrait ')+delta+'</b><small>'+m.before+' → '+m.after+' btl</small></div></li>'
  }).join('')
  return '<section class="card pad movement-log"><h2>Historique</h2>'+(rows?'<ul>'+rows+'</ul>':'<p>Aucun mouvement de bouteilles enregistré.</p>')+'</section>'
}
function settings(){if(!isAdmin)return '';return guideLink('btn')+'<div class="topbar"><div><div class="eyebrow">Ma collection</div><h1>Paramètres</h1><p class="lede">Conservez une copie de votre cave et de vos recettes.</p><a class="btn" href="cave-card.js" download="cave-card.js">Télécharger la carte Home Assistant</a></div></div><section class="card pad"><h2>Inventaire</h2><div class="support-actions">'+btn('Copier l’inventaire','copy-stock')+btn('Copier la consigne de mise à jour','copy-edit-prompt')+'</div></section><section class="card pad" style="margin-top:18px"><h2>Mes données</h2><p>Les données sont partagées sur le serveur Home Assistant. La page active se synchronise toutes les 5 secondes.</p><div class="support-actions">'+btn('Exporter en JSON','export','download','primary')+btn('Importer une sauvegarde','import','book')+'</div><input id="import-file" type="file" accept=".json,application/json" hidden><div class="notice">Exportez vos données avant tout remplacement de la collection.</div></section><section class="card pad" style="margin-top:18px"><h2>Reconnaissance des bouteilles</h2><p>Le scanner permet de photographier l’étiquette puis de compléter la fiche. Une analyse dans ChatGPT peut être importée manuellement depuis une réponse JSON. </p><div class="support-actions">'+btn('Ouvrir le scanner','scan','camera')+'</div></section>'+movementLog()}
function render(){
  for(const [key,draft] of pendingStock){
    if(wines.find(v=>v.id===key)?.quantity!==draft.before)pendingStock.delete(key)
  }
  const content=view==='basket'?basketPage():view==='home'?home():view==='wines'?winePage():view==='wine'?wineDetail(wines.find(w=>w.id===activeId)):view==='recipes'?recipeList():view==='recipe'?recipeDetail(recipes.find(r=>r.id===activeId)):isAdmin?settings():home();$('#app').innerHTML=shell(basketNotice()+content);const card=$('cave-cuisine-card');if(card){card.inventory=wines;card.addEventListener('select-region',event=>go('wines',event.detail))}}
function modal(title,body){$('#overlay').innerHTML='<div class="overlay" role="presentation"><section class="modal" role="dialog" aria-modal="true" aria-label="'+e(title)+'"><div class="modal-head"><h2>'+e(title)+'</h2><button class="close" data-action="close" aria-label="Fermer">×</button></div>'+body+'</section></div>';document.body.style.overflow='hidden'}
function close(){basketEdit=''; $('#overlay').innerHTML='';document.body.style.overflow='';photo='';editId=''}
const input=(label,key,value='',kind='text',extra='')=>'<div class="field"><label for="f-'+key+'">'+label+'</label><input id="f-'+key+'" name="'+key+'" type="'+kind+'" value="'+e(value)+'" '+extra+'></div>';
const area=(label,key,value='',extra='')=>'<div class="field wide"><label for="f-'+key+'">'+label+'</label><textarea id="f-'+key+'" name="'+key+'" '+extra+'>'+e(value)+'</textarea></div>';
function tagChecks(tags=[],recipe=false){return '<div class="field wide"><label>Accords / familles de mets</label><div class="check-tags">'+Object.entries(TAGS).filter(([k])=>!recipe||k!=='dessert').map(([k,v])=>'<label><input type="checkbox" name="tags" value="'+e(k)+'" '+(tags.includes(k)?'checked':'')+'>'+e(v)+'</label>').join('')+'</div></div>'}
function uploadHtml(isWine){return '<div class="field wide"><label>Photo '+(isWine?'de l’étiquette':'du plat')+'</label><div class="upload"><img id="photo-preview" alt="Aperçu de la photo" '+(photo?'src="'+e(photo)+'"':'hidden')+'><input id="photo-file" type="file" accept="image/*" '+(isWine?'capture="environment"':'')+'><span class="helper">Choisissez une photo ou utilisez l’appareil photo sur mobile.</span></div></div>'}
function wineForm(w={},preservePhoto=false){editId=w.id||'';photo=preservePhoto?photo:w.photo||'';modal(basketEdit?'Modifier la fiche du panier':editId?'Modifier le vin':'Ajouter un vin','<form id="wine-form"><div class="form-grid">'+uploadHtml(true)+remotePhoto(w)+input('Nom du domaine / cuvée','name',w.name,'text','required')+input('Appellation','appellation',w.appellation,'text','required')+'<div class="field"><label for="f-region">Région viticole</label><select name="region" id="f-region" required><option value="">Choisir une région</option>'+REGIONS.map(r=>'<option value="'+r[0]+'" '+(w.region===r[0]?'selected':'')+'>'+e(r[1])+'</option>').join('')+'</select></div><div class="field"><label for="f-type">Type de vin</label><select name="type" id="f-type" required><option value="">Choisir le type</option>'+Object.keys(colors).map(t=>'<option '+(w.type===t?'selected':'')+'>'+t+'</option>').join('')+'</select></div>'+input('Millésime','year',w.year||'','number','min="1900" max="2100" required')+input('Quantité','quantity',w.quantity??1,'number','min="'+(basketEdit?1:0)+'" max="9999" required')+input('Cépages','grapes',w.grapes)+input('Arômes et profil','aromas',w.aromas)+input('À boire à partir de','drinkFrom',w.drinkFrom||'','number','min="1900" max="2100"')+input('À boire avant','drinkTo',w.drinkTo||'','number','min="1900" max="2100"')+tagChecks(w.tags||[])+(isAdmin||basketEdit?area(basketEdit?'Notes du panier partagé':'Notes des administrateurs','notes',w.notes):'')+'</div><div class="modal-footer">'+btn('Annuler','close')+'<button type="submit" class="btn primary">'+icon('check')+(basketEdit?'Enregistrer dans le panier':'Enregistrer le vin')+'</button></div></form>')}
function courseFields(r){
  const current=r.id?courseOf(r):courseFilter==='all'?'plat':courseFilter
  const options=Object.entries(courses).map(([key,label])=>'<option value="'+key+'" '+(current===key?'selected':'')+'>'+label+'</option>').join('')
  return '<div class="field wide"><label for="f-course">Catégorie</label><select name="course" id="f-course">'+options+'</select></div>'+
    '<div class="wide" id="recipe-tags" '+(current==='dessert'?'hidden':'')+'>'+tagChecks(r.id?foodTags(r):[],true)+'</div>'+
    '<p class="wide dessert-note" id="dessert-note" '+(current!=='dessert'?'hidden':'')+'>Les accords avec les desserts sont sélectionnés automatiquement. Vous pouvez aussi cocher « Desserts » sur la fiche d’un vin.</p>'
}
function recipeForm(r={}){editId=r.id||'';photo=r.photo||'';modal(editId?'Modifier la recette':'Nouvelle recette','<form id="recipe-form"><div class="form-grid">'+uploadHtml(false)+input('Nom de la recette','name',r.name,'text','required')+input('Nombre de personnes','servings',r.servings||4,'number','min="1" max="100" required')+input('Préparation (minutes)','prep',r.prep??15,'number','min="0" max="1440" required')+input('Cuisson (minutes)','cook',r.cook??30,'number','min="0" max="1440" required')+courseFields(r)+area('Ingrédients (un par ligne)','ingredients',r.ingredients||'','required rows="6"')+stepFields()+'</div><div class="modal-footer">'+btn('Annuler','close')+'<button type="submit" class="btn primary">'+icon('check')+'Enregistrer la recette</button></div></form>');mountSteps(r.steps)}
const SCAN_PROMPT='Analyse l’étiquette de vin sur cette photo. Retourne exclusivement un objet JSON avec les clés name, appellation, region, type, year, grapes, aromas, drinkFrom, drinkTo, tags. region doit être parmi '+REGIONS.map(r=>r[0]).join(', ')+'. type doit être Rouge, Blanc, Rosé ou Effervescent. tags doit être un tableau de clés parmi '+Object.keys(TAGS).join(', ')+'. Utilise dessert uniquement pour un accord sucré adapté à cette cuvée. Propose systématiquement des accords mets-vins (tags), une période indicative de dégustation et les cépages quand ils sont connus. Vérifie la cuvée auprès du producteur si nécessaire, ne devine pas les cépages exacts et distingue les informations lues des suggestions. Pour les données inconnues, utiliser null ou une chaîne vide (tableau vide pour tags).';
function scan(){photo='';modal('Photographier une bouteille','<div class="notice">Vous pouvez analyser votre étiquette dans ChatGPT et importer le résultat JSON, ou remplir la fiche manuellement.</div><div class="form-grid" style="margin-top:16px">'+uploadHtml(true)+'</div><div class="scanner-tools">'+btn('Copier la consigne ChatGPT','copy-prompt','book')+'<a class="btn" href="https://chatgpt.com/" target="_blank" rel="noopener">Ouvrir ChatGPT</a>'+'</div><p class="helper">Dans ChatGPT, joignez votre photo et collez la consigne. Copiez le JSON obtenu ci-dessous, puis vérifiez les données avant d’enregistrer.</p><div class="field scanner-text"><label for="scan-json">Résultat JSON de ChatGPT</label><textarea id="scan-json" placeholder="{ &quot;name&quot;: &quot;…&quot;, &quot;appellation&quot;: &quot;…&quot; }"></textarea></div><div class="modal-footer">'+btn('Saisir manuellement','scan-manual')+btn('Importer les caractéristiques','scan-import','check','primary')+'</div>')}
function safePhoto(v){return typeof v==='string'&&/^data:image\/(jpeg|png|webp|gif);base64,/.test(v)?v:''}
function validateWine(w){return w&&typeof w.name==='string'&&typeof w.appellation==='string'&&REGIONS.some(r=>r[0]===w.region)&&Object.keys(colors).includes(w.type)&&Number.isFinite(Number(w.year))&&Number(w.year)>=1900&&Number(w.year)<=2100&&Number.isInteger(Number(w.quantity))&&Number(w.quantity)>=0&&Array.isArray(w.tags)}
function normalizeWine(w){return {id:String(w.id||id()),name:String(w.name||''),appellation:String(w.appellation||''),region:w.region,type:w.type,year:Number(w.year),quantity:Number(w.quantity),grapes:String(w.grapes||''),aromas:String(w.aromas||''),drinkFrom:Number(w.drinkFrom)||'',drinkTo:Number(w.drinkTo)||'',tags:w.tags.filter(t=>Object.hasOwn(TAGS,t)),notes:String(w.notes||''),photo:safePhoto(w.photo)}}
function normalizeRecipe(r){return {...(Object.hasOwn(courses,r.course)?{course:r.course}:{}),id:String(r.id||id()),name:String(r.name||''),prep:Math.max(0,Number(r.prep)||0),cook:Math.max(0,Number(r.cook)||0),servings:Math.max(1,Number(r.servings)||4),ingredients:String(r.ingredients||''),steps:recipeSteps(r.steps),imageIndex:coverIndex(r),tags:Array.isArray(r.tags)?r.tags.filter(t=>Object.hasOwn(TAGS,t)):[],photo:safePhoto(r.photo)}}
document.addEventListener('click',async ev=>{
const el=ev.target.closest('[data-nav],[data-wine],[data-recipe],[data-action]');if(!el){if(ev.target.classList.contains('overlay'))close();return}if(el.tagName==='BUTTON')ev.preventDefault();
if(el.dataset.nav){go(el.dataset.nav);return}
if(el.dataset.wine){go('wine',el.dataset.wine);return}
if(el.dataset.recipe){go('recipe',el.dataset.recipe);return}
const a=el.dataset.action;const w=wines.find(w=>w.id===(el.dataset.stock||activeId));const r=recipes.find(r=>r.id===activeId);
if(!isAdmin&&restrictedActions.has(a))return
switch(a){
case 'copy-edit-prompt':{
  const instruction='Consulte ma cave et récupère l’identifiant exact du vin. Pour modifier sa fiche sans changer le stock, ajoute à la liste Home Assistant Cave Cuisine un intitulé CAVEEDIT1 suivi d’un espace et d’un objet JSON compact {"id":"identifiant exact","changes":{...}}. Champs permis : tags (tableau parmi '+Object.keys(TAGS).join(', ')+'), grapes, aromas, notes (textes), drinkFrom et drinkTo (années entières indicatives). Pour une photo, envoie uniquement photoUrl dans changes avec une URL HTTPS directe du producteur après vérification de la cuvée et du millésime. En cas de doute, conserve la photo actuelle. Ne transmets que les champs à modifier. Ne jamais utiliser CAVE1 pour une correction. Vérifie les accords après synchronisation.'
  try{await navigator.clipboard.writeText(instruction);toast('Consigne copiée.')}catch{prompt('Copie cette consigne',instruction)}
  break
}
case 'copy-stock':{
  const stock=wines.filter(v=>v.quantity>0).map(({id,name,appellation,year,type,region,quantity,grapes,tags,drinkFrom,drinkTo})=>({id,name,appellation,year,type,region:regionName(region),quantity,grapes,tags,drinkFrom,drinkTo}))
  const value=JSON.stringify(stock)
  try{await navigator.clipboard.writeText(value);toast('Inventaire copié, sans photos ni notes.')}
  catch{modal('Copier l’inventaire','<textarea readonly rows="12" style="width:100%">'+e(value)+'</textarea>')}
  break
}
case 'clear-photo':showPhoto('');$('#photo-file').value='';$('#f-photoUrl').value='';break;
case 'preview-photo':{
  const field=$('#f-photoUrl')
  const url=field.value.trim()
  if(!url.startsWith('https://')){alert('Indique un lien HTTPS direct.');break}
  const previous=photo
  el.disabled=true;el.textContent='Chargement…'
  try{
    const result=await localPost('preview',{url})
    if(field.isConnected&&field.value.trim()===url&&photo===previous)showPhoto(result.photo)
  }catch(err){alert(err.message)}
  finally{el.disabled=false;el.textContent='Charger l’image'}
  break
}

case 'basket-home':go('home');break;
case 'basket-sync':await watchInventory();await basketRequest('sync');go('basket');break;
case 'basket-edit':basketEdit=el.closest('[data-entry]').dataset.entry;wineForm(basket.find(v=>v.id===basketEdit));break;
case 'basket-discard':if(confirm('Écarter cette fiche du panier ?')&&await basketRequest('discard',{id:el.closest('[data-entry]').dataset.entry}))render();break;
case 'basket-confirm':if(confirm('Appliquer tous les mouvements du panier à la cave ?')&&await basketRequest('confirm')){go('home');toast('Panier validé. Stock mis à jour.')}break;
case 'basket-paste':{
  const raw=prompt('Colle la fiche JSON de ChatGPT.')
  if(raw)try{const wine=JSON.parse(raw.trim().replace(/^CAVE1 +/,''));if(await basketRequest('paste',{wine}))render()}catch{alert('JSON illisible.')}
  break
}
case 'basket-prompt':{
  const instruction=SCAN_PROMPT.replace('Retourne exclusivement','Prépare')+' Ajoute quantity (entier, 1 par défaut), notes et operation add uniquement. Recherche une photo officielle du producteur correspondant à la cuvée et au millésime. Si elle est vérifiée, ajoute photoUrl (URL HTTPS directe JPEG, PNG ou WebP, sans redirection). Sinon omets cette clé. Utilise des nombres entiers pour les années connues. Si le nom manque, demande-le. Avec Home Assistant, ajoute à la liste Cave Cuisine un élément unique contenant le préfixe CAVE1 suivi d’une espace puis du JSON compact sur une ligne. Ne modifie jamais le stock. En cas d’échec, donne-moi le texte à coller dans le panier.'
  try{await navigator.clipboard.writeText(instruction);toast('Consigne copiée.')}catch{prompt('Copie cette consigne',instruction)}
  break
}

case 'close':close();break;
case 'new-wine':wineForm();break;
case 'filter-course':
  courseFilter=el.dataset.course
  for(const button of el.parentNode.children)button.setAttribute('aria-pressed',String(button===el))
  $('#recipe-items').innerHTML=recipeItems()
  break
case 'new-recipe':recipeForm();break;
case 'edit-wine':wineForm({...w,quantity:proposedStock(w)});break;
case 'edit-recipe':recipeForm(r);break;
case 'scan':scan();break;
case 'scan-manual':wineForm({},true);break;
case 'copy-prompt':try{await navigator.clipboard.writeText(SCAN_PROMPT);toast('Consigne copiée.')}catch{window.prompt('Copiez cette consigne :',SCAN_PROMPT)}break;
case 'scan-import':try{const raw=$('#scan-json').value.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'');const obj=JSON.parse(raw);if(!obj||typeof obj!=='object'||Array.isArray(obj))throw Error();wineForm({...obj,id:'',region:REGIONS.some(r=>r[0]===obj.region)?obj.region:'',type:Object.keys(colors).includes(obj.type)?obj.type:'',tags:Array.isArray(obj.tags)?obj.tags:[],year:obj.year||'',quantity:1},true);toast('Vérifiez les données avant d’enregistrer.')}catch{toast('JSON invalide. Copiez l’objet fourni par ChatGPT.')}break;
case 'qty-apply':{
  if(!w||busy||!el.dataset.stock)return
  const next=proposedStock(w)
  if(next===w.quantity)return
  w.quantity=next
  if(!await save(true,recipes,{action:'stock',item:{id:w.id,quantity:next}}))return
  pendingStock.delete(w.id)
  render()
  toast('Stock validé.')
  break
}
case 'qty-minus':
case 'qty-plus':{
  if(!w||busy)return
  const delta=a==='qty-plus'?1:-1
  if(!el.dataset.stock)return
  const next=proposedStock(w)+delta
  if(next<0||next>9999)return
  if(next===w.quantity)pendingStock.delete(w.id)
  else pendingStock.set(w.id,{before:w.quantity,after:next})
  const bar=el.closest('.stock-actions')
  bar.innerHTML=stockControls(w)
  bar.querySelector?.('[data-action="'+a+'"]')?.focus({preventScroll:true})
  break
}
case 'delete-wine':if(confirm('Supprimer la fiche '+w.name+' '+w.year+' et retirer son stock de '+w.quantity+' bouteille(s) ?')){wines=wines.filter(x=>x.id!==w.id);if(!await save(true))return;go('wines');toast('Vin supprimé.')}break;
case 'delete-recipe':if(confirm('Supprimer définitivement cette recette ?')){recipes=recipes.filter(x=>x.id!==r.id);if(!await save())return;go('recipes');toast('Recette supprimée.')}break;
case 'clear-filters':search='';type='all';region='all';render();break;
case 'back-wines':go('wines','return');break;
case 'export':{const b=new Blob([JSON.stringify({wines,recipes,movements},null,2)],{type:'application/json'});const url=URL.createObjectURL(b);const link=document.createElement('a');link.href=url;link.download='cave-cuisine-sauvegarde.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);break}
case 'import':$('#import-file').click();break;
}});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape')close()});
document.addEventListener('input',ev=>{if(ev.target.id==='wine-search'){search=ev.target.value;$('#wine-items').innerHTML=wineItems()}if(ev.target.id==='recipe-search'){recipeSearch=ev.target.value;$('#recipe-items').innerHTML=recipeItems()}});
document.addEventListener('change',async ev=>{const el=ev.target;if(el.id==='f-course'){
  $('#recipe-tags').hidden=el.value==='dessert'
  $('#dessert-note').hidden=el.value!=='dessert'
}
if(el.id==='region-filter'){region=el.value;render()}if(el.id==='type-filter'){type=el.value;render()}if(el.id==='photo-file'&&el.files[0]){el.disabled=true;try{const file=el.files[0];const value=await resizePhoto(file);if(!el.isConnected)return;photo=value;const preview=$('#photo-preview');if(preview){preview.hidden=false;preview.src=photo}}catch{toast('Impossible de lire cette image. Essayez un fichier JPG ou PNG.')}finally{el.disabled=false}}if(isAdmin&&el.id==='import-file'&&el.files[0]){try{const data=JSON.parse(await el.files[0].text());if(!Array.isArray(data.wines)||!Array.isArray(data.recipes)||!data.wines.every(validateWine)||!data.recipes.every(r=>typeof r.name==='string'&&typeof r.ingredients==='string'&&validSteps(r.steps)))throw Error();if(confirm('Remplacer la collection actuelle par cette sauvegarde ?')){wines=data.wines.map(normalizeWine);recipes=data.recipes.map(normalizeRecipe);if(!await save(true))return;go('home');toast('Sauvegarde importée.')}}catch{toast('Le fichier de sauvegarde est invalide.')}el.value=''}});
document.addEventListener('submit',async ev=>{if(!['wine-form','recipe-form'].includes(ev.target.id))return;ev.preventDefault();const f=new FormData(ev.target);const obj=Object.fromEntries(f);obj.tags=f.getAll('tags');if(ev.target.querySelector('[data-action=preview-photo]:disabled,#photo-file:disabled')){toast('Attends la fin du téléchargement.');return}obj.photo=photo;if(ev.target.id==='wine-form'){if(!isAdmin&&editId&&!basketEdit)return;obj.id=editId||id();const w=normalizeWine(obj);if(w.drinkFrom&&w.drinkTo&&w.drinkFrom>w.drinkTo){toast('Vérifiez la période de dégustation.');return}if(basketEdit){w.photoUrl=obj.photoUrl.trim();if(await basketRequest('edit',{id:basketEdit,wine:w})){close();render();toast('Fiche mise à jour dans le panier.')}return}if(!editId&&!confirmStock(w,0,w.quantity))return;if(editId)wines=wines.map(x=>x.id===editId?w:x);else wines.push(w);if(!isAdmin)delete w.notes;if(!await save(true,recipes,{action:'add-wine',item:w}))return;pendingStock.delete(w.id);close();go('wine',w.id);toast('Vin enregistré.')}else{obj.id=editId||id();
const rows=[...ev.target.querySelectorAll('.step-editor')]
if(rows.some(row=>row.dataset.loading)){toast('Attends la fin du chargement des images.');return}
obj.steps=rows.map(row=>({text:row.querySelector('textarea').value.trim(),photo:row.querySelector('img').getAttribute('src')||''}))
if(!validSteps(obj.steps)){toast('Renseigne le texte de chaque étape.');return}
if(obj.course==='dessert')obj.tags=['dessert']
const r=normalizeRecipe(obj)
const next=editId?recipes.map(x=>x.id===editId?{...x,...r}:x):[...recipes,r]
if(!await save(false,next,{action:'recipe',item:r}))return
if(courseFilter!=='all')courseFilter=r.course
recipes=next;close();go('recipe',r.id);toast('Recette enregistrée.')}});
load().catch(()=>$('#app').textContent='Connexion à la cave impossible. Rouvre le module dans Home Assistant.')
