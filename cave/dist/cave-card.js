(()=>{
const REGIONS=[
['champagne','Champagne',4.05,49.05,'#b79558'],
['alsace','Alsace',7.4,48.15,'#af9a50'],
['bourgogne','Bourgogne',4.82,47.02,'#7c3c4d'],
['loire','Vallée de la Loire',0.15,47.35,'#9b9f62'],
['jura','Jura',5.73,46.76,'#b48057'],
['beaujolais','Beaujolais',4.65,46.15,'#b06470'],
['rhone','Vallée du Rhône',4.78,44.55,'#8e4e53'],
['bordeaux','Bordeaux',-0.58,44.83,'#783646'],
['sudouest','Sud-Ouest',1.25,43.72,'#a27154'],
['languedoc','Languedoc-Roussillon',3.04,43.18,'#c28e66'],
['provence','Provence',5.85,43.42,'#d59c99'],
['corse','Corse',9.05,42.15,'#bdad82']
];
const e=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function mapPoint(lon,lat){return [((lon+5.4)*34+22),((51.25-lat)*44+18)]}
const outline=[[-4.8,48.5],[-4.4,48.7],[-3.4,48.8],[-2.8,48.6],[-1.85,48.7],[-1.7,49.12],[-1.85,49.67],[-1.26,49.71],[-.9,49.39],[.1,49.44],[.55,49.65],[1.3,50.05],[1.6,50.7],[1.8,50.94],[2.5,51.08],[2.58,50.8],[3.17,50.75],[3.72,50.33],[4.15,49.96],[4.8,49.99],[5.3,49.55],[5.75,49.56],[6.26,49.49],[6.75,49.16],[7.54,49.05],[8.2,48.98],[7.73,48.42],[7.52,47.78],[7.1,47.59],[6.82,47.48],[6.94,47.17],[6.45,46.6],[6.05,46.41],[6.13,46.18],[6.9,45.95],[7.12,45.77],[7.09,45.13],[6.68,44.79],[6.91,44.39],[7.66,44.12],[7.52,43.8],[7.12,43.66],[6.55,43.2],[5.87,43.1],[5.36,43.18],[4.77,43.38],[4.3,43.56],[3.6,43.42],[3.1,43.04],[3.05,42.71],[3.23,42.44],[2.6,42.36],[1.75,42.57],[1.42,42.62],[.68,42.76],[.15,42.69],[-.7,42.86],[-1.37,43.05],[-1.77,43.38],[-1.49,43.6],[-1.32,44.35],[-1.17,44.65],[-1.25,45.18],[-.9,45.5],[-1.1,46],[-1.56,46.3],[-1.95,46.68],[-2.12,47.12],[-2.49,47.42],[-3.1,47.67],[-3.97,47.82],[-4.42,48],[-4.77,48.2],[-4.55,48.39]];
const corsica=[[9.29,43.02],[9.48,42.64],[9.57,42.14],[9.35,41.45],[9.04,41.36],[8.7,41.57],[8.66,41.98],[8.57,42.36],[8.8,42.61],[9.2,42.72]];
function polygon(p){return p.map((a,i)=>(i?'L':'M')+mapPoint(...a).map(n=>n.toFixed(1)).join(',')).join(' ')+'Z'}
const positions=[[339,100,-25,-14,'end'],[460,148,0,-29,'middle'],[350,199,-24,-13,'end'],[206,186,0,-29,'middle'],[398,217,25,5,'start'],[347,252,-26,5,'end'],[350,312,28,5,'start'],[181,300,-25,4,'end'],[244,349,-23,18,'end'],[305,378,0,39,'middle'],[405,368,0,37,'middle'],[515,420,-28,6,'end']]
class CaveCarte extends HTMLElement {
  constructor(){
    super()
    this.attachShadow({mode:'open'})
    this.selected='all'
    this.mode='bottles'
    this.shadowRoot.addEventListener('click',ev=>{
      const b=ev.target.closest('button')
      if(!b)return
      if(this.direct && b.dataset.region){
        this.dispatchEvent(new CustomEvent('select-region',{detail:b.dataset.region}))
        return
      }
      if(b.dataset.region)this.selected=b.dataset.region===this.selected?'all':b.dataset.region
      if(b.dataset.mode)this.mode=b.dataset.mode
      if(b.dataset.wine)this.open=this.open===b.dataset.wine?'':b.dataset.wine
      this.draw()
    })
  }
  setConfig(config){this.config=config;this.selected=config.region||'all';this.last=null}
  getCardSize(){return 9}
  getGridOptions(){return {columns:12,rows:'auto'}}
  set hass(h){
    const s=h.states[this.config?.entity||'sensor.cave_cuisine_bouteilles']
    if(s&&this.last===s)return
    this.last=s
    this.rows=s&&!['unavailable','unknown'].includes(s.state)?s.attributes.vins:null
    this.draw()
  }
  set inventory(rows){this.direct=true;this.rows=rows;this.draw()}
  draw(){
    const a=this.rows?.filter(w=>w.quantity>0)
    if(!a){this.shadowRoot.innerHTML='<ha-card style="display:block;padding:20px">Stock indisponible. Vérifie le capteur MQTT de la cave.</ha-card>';return}
    const qty=rows=>rows.reduce((s,w)=>s+Number(w.quantity),0)
    const current=REGIONS.find(r=>r[0]===this.selected)
    const list=a.filter(w=>!current||w.region===current[0])
    const label=(n,s)=>n+' '+s+(n===1?'':'s')
    this.shadowRoot.innerHTML=`
    <style>
    :host{display:block;container-type:inline-size;color:#f4f6fb;font:15px system-ui}
    *{box-sizing:border-box}button{background:none;border:none;color:inherit;font:inherit;cursor:pointer;padding:0}
    ha-card{display:block;background:linear-gradient(130deg,#202631,#10141b);border:1px solid #414a55;border-radius:20px;overflow:hidden;color:inherit}
    header,.row,.switch,.head{display:flex;align-items:center;gap:12px}
    header{flex-wrap:wrap;padding:18px;border-bottom:1px solid #ffffff25}
    strong{font-size:21px}small{display:block;color:#bbc4ce;font-size:13px;margin-top:3px}
    .switch{margin-left:auto;background:#0f151d;border-radius:30px;gap:0;padding:3px}
    .switch button{font-size:13px;border-radius:24px;padding:8px 12px}
    .active,.pin.on b{background:#a4dafa;color:#09293e}
    .grid{display:grid;grid-template-columns:55% 45%}
    .solo{display:block}
    .solo .map{max-width:clamp(530px,calc(119dvh - 200px),1100px);margin:10px auto}
    .pin:focus-visible{outline:3px solid #fff;outline-offset:3px;border-radius:50%}
    .map{position:relative;align-self:center;aspect-ratio:565/470;margin:10px 5px}
    svg{width:100%;height:100%}.pin{position:absolute;transform:translate(-50%,-50%);width:7.3%;aspect-ratio:1;display:grid;place-items:center}
    .pin b{background:#951844;border-radius:50%;display:grid;place-items:center;width:100%;height:100%;font-size:clamp(11px,1.9cqw,18px);box-shadow:0 0 0 1px #ffffff38}
    .pin.on b,.pin:hover b{box-shadow:0 0 0 3px #82cfff88,0 0 15px #81d1ff80}
    .pin span{position:absolute;white-space:nowrap;font-size:clamp(10px,1.55cqw,16px);font-weight:600;text-shadow:0 1px 3px #10141b}
    .on span,.head strong{color:#a4dafa}
    section{border-left:1px solid #ffffff26;padding:16px;min-width:0}
    .head{justify-content:space-between;margin-bottom:12px}.head button{font-size:24px;width:32px}
    .list{max-height:clamp(295px,39cqw,480px);overflow:auto;scrollbar-width:thin}
    .row{width:100%;padding:11px 3px;border-top:1px solid #ffffff22;text-align:left;gap:10px}
    .row:hover{background:#ffffff0b}.row div{flex:1;overflow-wrap:anywhere}
    .row i{width:14px;height:34px;background:linear-gradient(90deg,#181a1b,#fff3,#0005),linear-gradient(var(--c) 0 14%,#313a24 14% 52%,#fff0cc 52% 85%,#283025 85%);clip-path:polygon(32% 0,68% 0,68% 28%,100% 42%,100% 100%,0 100%,0 42%,32% 28%)}
    em{font-size:13px;font-style:normal;padding:4px 7px;background:#ffffff12;border:1px solid #ffffff25;border-radius:7px;white-space:nowrap}
    @container(max-width:720px){.grid{display:block}section{border-left:0;border-top:1px solid #ffffff26}.pin span{font-size:clamp(9px,2.9cqw,16px)}.pin b{font-size:clamp(10px,3.5cqw,18px)}header{flex-wrap:wrap;padding:14px}.switch{margin:0 auto}.list{max-height:320px}}
    </style>
    <ha-card><header><div><strong>Ma cave · ${label(qty(a),'bouteille')}</strong><small>${label(a.length,'référence')} en stock</small></div>
    <div class="switch">${[['bottles','Bouteilles'],['refs','Références']].map(([m,t])=>`<button data-mode="${m}" class="${this.mode===m?'active':''}">${t}</button>`).join('')}</div>${this.direct?'<slot></slot>':''}</header>
    <div class="grid ${this.direct?'solo':''}"><div class="map"><svg viewBox="0 0 565 470"><path fill="#34485c" stroke="#adc4dc" stroke-width="2" d="${polygon(outline)} ${polygon(corsica)}"/></svg>
    ${REGIONS.map(([key,title],i)=>{
      const [x,y,dx,dy,anchor]=positions[i],rows=a.filter(w=>w.region===key)
      const n=this.mode==='bottles'?qty(rows):rows.length
      return `<button class="pin ${this.selected===key?'on':''}" data-region="${key}" aria-label="${title} · ${n}" style="left:${x/5.65}%;top:${y/4.7}%"><b>${n}</b><span style="left:${50+dx*2.5}%;top:${50+dy*2.5}%;transform:translate(${anchor==='end'?-100:anchor==='middle'?-50:0}%,-50%)">${({loire:'Loire',languedoc:'Languedoc',rhone:'Rhône'})[key]||title}</span></button>`
    }).join('')}</div>
    ${this.direct?'':`<section><div class="head"><div><strong>${current?.[1]||'Tous les vins'}</strong><small>${label(list.length,'référence')} · ${label(qty(list),'bouteille')}</small></div>${current?'<button data-region="all" aria-label="Toutes les régions">×</button>':''}</div>
    <div class="list">${list.map(w=>`<button class="row" data-wine="${e(w.id)}"><i style="--c:${w.type==='Rouge'?'#bc2353':'#d7ad55'}"></i><div><b>${e(w.appellation)}</b><small>${e(w.year)} · ${e(w.type)}</small>${this.open===w.id?'<small>'+e(w.name)+'</small>':''}</div><em>${e(w.quantity)} btl</em> ›</button>`).join('')||'Aucune bouteille en stock'}</div></section>`}</div></ha-card>`
  }
}
if(!customElements.get('cave-cuisine-card'))customElements.define('cave-cuisine-card',CaveCarte)
})()
