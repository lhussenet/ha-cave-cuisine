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
// Natural Earth 1:10m via QGIS, simplified metropolitan France and Corsica.
const land='M525.3,427.1 525.3,437.9 523.4,441.7 521.5,441.4 521.1,442.7 523.5,443.4 520.6,445.6 520.8,448.4 518.8,449.3 518.8,451.1 520.1,450.2 519.2,452.6 514.9,451.2 515.7,449.9 513.9,448.7 514.3,447.8 512.9,448.7 504.7,444.5 504.9,440.9 509.0,438.4 499.9,436.0 504.3,432.7 503.1,431.8 505.0,429.1 503.6,427.9 498.2,428.8 497.5,426.4 499.9,425.9 502.9,422.5 501.4,420.2 496.6,418.2 497.8,417.3 496.8,417.3 496.3,414.3 501.0,412.6 498.2,411.3 499.2,410.1 498.4,409.5 496.4,410.1 496.4,408.0 500.0,406.1 501.7,399.5 504.4,400.3 505.0,398.3 513.3,395.9 515.6,392.8 519.7,393.2 521.5,395.3 523.2,392.0 522.0,388.1 523.8,384.1 523.4,380.8 526.0,380.2 527.4,381.4 528.1,388.4 526.7,396.8 529.6,400.2 530.6,418.6 525.3,427.1ZM417.6,380.0 418.2,380.9 415.3,381.0 417.6,380.0ZM124.8,216.8 128.5,218.3 125.0,218.0 124.8,216.8ZM33.9,139.9 32.6,141.3 31.1,140.8 32.5,139.8 33.9,139.9ZM94.7,188.1 101.3,191.7 96.0,191.3 94.7,188.1ZM130.8,205.6 132.7,206.9 132.8,209.0 129.2,206.6 127.5,203.5 130.8,203.9 130.8,205.6ZM163.2,248.9 165.6,253.5 164.5,257.2 158.7,250.1 157.8,246.7 163.2,248.9ZM263.8,403.3 265.5,400.0 264.1,398.2 258.1,396.4 255.5,396.8 254.2,398.8 251.2,393.8 244.8,393.9 242.6,391.1 230.2,387.8 227.9,388.1 227.5,394.9 218.8,394.9 217.6,393.4 215.0,395.6 211.4,393.0 204.3,394.9 201.6,393.5 200.1,390.0 197.6,390.4 194.6,387.9 191.2,390.2 187.4,389.4 186.3,391.0 180.4,386.1 179.8,383.4 173.5,383.3 166.5,380.7 161.0,377.9 161.9,376.2 159.8,376.9 159.2,379.5 156.8,379.4 155.0,377.4 157.1,375.0 157.9,370.3 152.6,368.5 150.5,370.1 149.3,367.9 146.1,368.0 144.6,364.0 149.1,363.4 155.4,355.5 158.6,341.9 162.9,312.5 165.3,307.7 170.1,307.5 169.4,305.4 165.7,302.8 162.7,309.4 166.8,271.4 168.7,268.0 179.5,278.7 181.3,287.1 186.3,293.1 187.4,297.6 187.3,294.0 185.3,291.9 188.8,293.1 183.3,288.6 181.6,278.8 177.0,270.4 168.8,263.9 163.2,261.8 163.8,258.1 166.0,257.5 172.0,261.4 167.3,257.5 166.4,254.8 169.1,253.2 167.8,248.2 169.9,247.6 167.6,243.4 164.5,241.7 165.5,238.9 168.1,237.0 167.5,235.3 165.6,234.6 163.4,236.5 159.0,233.4 156.3,233.9 155.2,231.0 150.3,230.0 144.8,225.6 144.6,227.2 143.6,222.8 140.7,218.6 133.3,212.2 133.5,209.2 137.9,203.4 136.6,200.9 129.4,198.7 132.0,197.6 132.4,192.7 140.1,192.4 141.8,194.2 146.9,195.7 137.3,190.9 132.6,191.2 128.1,194.2 119.2,191.8 122.8,191.5 121.3,189.7 120.5,190.9 118.7,188.1 124.2,186.7 120.8,183.4 125.2,182.7 116.1,182.1 117.2,181.7 118.0,180.6 114.5,182.8 109.8,183.0 106.7,180.4 112.4,180.7 114.2,178.4 114.3,177.6 113.6,176.7 113.5,178.5 111.2,177.3 112.2,177.1 110.8,176.7 106.3,178.8 104.5,175.8 105.6,180.3 103.2,178.3 101.1,179.6 99.4,178.7 99.4,182.2 100.7,184.0 99.1,184.0 98.8,178.7 96.8,176.9 97.3,175.1 99.8,174.0 99.6,172.8 97.0,172.2 98.2,173.7 96.0,176.1 91.4,174.3 94.0,174.6 91.4,173.7 94.0,170.4 90.6,172.6 91.2,173.4 88.4,174.0 85.6,170.7 74.6,169.8 70.9,165.4 68.4,167.4 65.1,164.3 65.8,166.8 63.3,166.5 64.4,168.0 63.3,169.2 57.0,169.5 57.8,167.0 54.8,162.1 51.5,159.8 50.2,160.7 44.8,159.2 45.8,157.7 59.9,155.9 59.3,152.4 56.7,150.8 53.1,150.3 50.6,153.2 51.0,149.9 48.3,148.4 50.0,148.2 51.0,145.7 52.1,148.0 63.2,147.5 58.6,146.8 60.4,145.0 54.2,146.2 59.7,142.0 43.9,146.0 43.1,141.0 44.4,136.8 50.0,136.0 48.9,134.5 51.6,134.5 50.4,133.3 57.9,131.1 59.2,132.8 63.0,132.4 63.7,130.6 67.4,130.9 70.5,128.8 71.1,132.1 73.3,131.2 74.6,133.3 74.4,130.9 75.1,131.5 76.1,128.7 84.2,130.7 83.9,128.7 85.6,128.5 83.8,126.2 86.1,124.0 90.1,125.5 96.3,122.7 96.1,126.1 100.1,122.4 101.0,124.6 99.3,127.6 101.4,124.7 103.3,124.9 102.2,126.3 105.9,127.2 105.4,128.7 114.4,138.6 114.6,137.2 122.0,133.0 121.0,132.4 124.5,132.4 126.9,130.3 128.0,131.2 126.4,133.3 129.1,132.4 130.3,135.4 131.1,133.9 131.7,135.4 133.4,134.2 132.7,133.0 135.8,132.4 138.3,138.4 139.3,137.3 138.3,135.1 139.2,135.7 136.6,132.7 138.4,130.6 142.9,129.7 142.3,132.8 144.5,133.9 159.5,132.7 156.5,131.8 152.8,128.1 151.1,123.6 153.1,119.8 153.0,115.7 154.3,115.5 151.4,115.7 150.9,112.5 152.2,110.7 150.8,107.5 153.0,107.1 150.4,107.4 147.8,101.3 143.8,100.1 143.7,97.1 141.5,93.6 143.1,89.7 139.4,87.2 139.8,85.1 151.0,88.4 157.7,85.7 162.7,86.4 163.9,89.5 161.2,92.4 165.6,98.7 165.4,101.3 167.6,101.8 169.1,99.5 173.6,99.7 191.6,101.9 198.1,104.7 206.0,102.3 211.1,98.7 219.6,97.1 222.4,95.3 214.3,96.6 209.2,95.3 208.2,93.5 211.4,86.6 213.6,84.9 225.9,79.3 245.5,74.7 255.4,67.2 257.3,63.6 262.5,64.5 258.0,60.8 258.4,57.6 260.4,56.4 258.5,55.2 259.3,49.5 260.4,48.9 258.7,43.2 260.2,38.2 259.3,34.8 270.9,29.1 291.3,25.1 294.3,30.7 293.5,35.8 297.1,37.4 300.3,41.2 304.2,42.1 305.8,40.1 311.1,38.5 315.5,42.4 316.8,49.8 319.9,51.4 323.8,50.1 324.6,51.6 328.3,52.0 331.3,59.9 333.3,57.8 341.7,57.9 345.9,61.7 348.3,61.6 345.9,67.4 347.7,67.4 348.7,70.4 346.3,71.9 346.1,74.1 356.1,75.9 363.9,73.5 364.8,69.3 369.3,65.9 371.2,66.8 368.3,74.8 370.8,76.8 370.5,82.1 374.5,81.9 381.4,86.8 384.4,86.6 385.8,87.9 385.7,90.0 388.9,90.2 391.1,95.0 401.0,92.8 408.3,97.6 412.3,97.1 414.2,95.2 423.3,96.5 427.0,98.3 429.2,101.3 428.5,102.6 433.5,107.6 433.9,110.0 437.5,110.5 437.9,107.8 440.7,107.9 443.9,109.0 445.0,112.3 446.3,110.8 452.9,112.4 456.2,109.7 459.8,110.3 461.3,113.3 465.5,115.4 475.3,115.5 484.4,118.8 480.7,125.5 476.6,127.7 471.1,133.9 471.3,138.1 468.7,143.1 469.1,146.0 463.4,155.7 463.2,158.6 464.7,162.3 462.6,166.2 461.0,173.9 463.5,179.3 460.0,181.1 460.8,181.5 459.5,183.8 457.7,183.4 456.8,185.9 451.7,186.7 449.3,185.5 449.7,183.5 442.7,183.5 443.3,185.1 439.1,189.4 443.7,188.8 445.1,190.0 442.2,192.2 442.1,194.2 433.0,201.6 432.2,204.1 424.6,207.5 424.2,215.5 413.6,223.3 414.3,224.5 411.6,228.5 411.6,230.6 414.2,232.7 412.6,238.2 408.2,239.7 409.0,241.5 408.2,243.3 413.3,242.9 419.2,238.4 417.1,234.5 419.9,231.6 426.0,229.3 430.5,228.9 436.4,231.2 435.1,233.8 437.7,237.1 435.6,242.3 439.2,244.1 438.5,246.8 440.7,246.9 444.4,252.3 441.9,255.3 436.8,256.6 436.3,259.3 437.3,262.3 442.4,264.8 443.0,270.5 449.1,274.9 445.7,283.4 442.2,283.8 438.3,287.3 434.6,286.1 430.1,288.4 431.8,291.4 434.2,292.4 434.9,297.1 443.8,300.6 445.5,306.9 443.0,306.5 438.0,313.5 440.8,317.8 439.0,320.6 443.0,326.4 454.9,331.5 465.9,329.3 467.1,334.0 459.8,342.9 460.7,346.1 458.5,348.3 456.3,348.2 454.8,350.8 448.8,352.2 448.3,356.6 442.8,356.9 440.0,362.2 435.0,362.6 434.0,365.6 429.7,369.2 433.2,369.0 432.7,372.1 423.3,374.5 422.4,377.0 416.2,376.2 414.8,377.8 415.7,379.4 412.6,379.5 414.0,377.9 410.5,377.6 407.6,375.1 405.5,375.7 407.9,377.5 404.7,379.0 402.2,377.5 403.2,376.3 398.5,373.1 396.4,373.9 393.4,371.6 387.4,371.5 388.2,369.1 385.6,365.4 383.7,366.6 376.8,366.2 375.8,364.2 376.5,363.0 381.5,362.2 383.3,359.9 383.2,358.8 380.4,359.6 376.6,356.4 375.9,358.2 377.3,362.1 371.1,362.5 371.1,364.9 372.2,364.9 370.7,366.0 367.4,362.4 366.8,357.9 365.2,355.5 366.8,362.4 369.5,365.8 361.7,365.2 360.9,364.7 361.3,362.1 359.0,360.9 348.6,360.8 346.1,359.6 345.2,356.7 340.0,357.2 328.8,364.5 325.1,368.6 320.7,368.5 315.9,371.3 311.5,376.3 308.9,383.5 308.9,394.9 309.4,400.6 312.3,401.9 313.8,406.0 305.3,404.3 297.1,407.1 295.4,408.6 296.1,410.1 292.2,409.5 291.1,410.7 283.0,406.1 278.3,406.7 273.9,409.7 271.1,405.8 263.8,403.3ZM163.0,241.9 154.5,239.9 152.7,237.9 161.1,239.9 163.0,241.9Z'
const positions=[[342,114,-26,-4,'end'],[460,148,0,-34,'middle'],[359,195,-26,-6,'end'],[188,186,0,-34,'middle'],[406,215,26,2,'start'],[359,247,-26,2,'end'],[350,312,28,5,'start'],[181,300,-25,4,'end'],[242,350,-24,14,'end'],[305,378,0,39,'middle'],[405,368,27,-4,'start'],[515,420,-26,6,'end']]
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
    :host{display:block;container-type:inline-size;color:#fbf8ef;font:15px system-ui}
    *{box-sizing:border-box}button{background:none;border:none;color:inherit;font:inherit;cursor:pointer;padding:0}
    ha-card{display:block;background:#263e34;color:#fbf8ef;border:1px solid #304d40;border-radius:16px;overflow:hidden}
    header,.row,.switch,.head{display:flex;align-items:center;gap:12px}
    header{flex-wrap:wrap;padding:18px 24px;border-bottom:1px solid #dfc89840}
    header strong{font:600 clamp(21px,3cqw,29px)/1.15 Georgia,serif;letter-spacing:-.02em}
    header small{color:#d3decf;margin-top:5px}
    .grid{background:radial-gradient(ellipse at 50% 45%,#395a49 0%,#263e34 76%)}
    ::slotted(button){background:#fbf8ef;color:#263e34;border:1px solid #dfc898;font:600 14px system-ui;padding:10px 15px;border-radius:10px}
    button:focus-visible{outline:2px solid #f1d59d;outline-offset:3px}
    section{background:#263e34}
    strong{font-size:21px}small{display:block;color:#d3decf;font-size:13px;margin-top:3px}
    .switch{margin-left:auto;background:#192f27;border-radius:30px;gap:0;padding:3px}
    .switch button{font-size:13px;border-radius:24px;padding:8px 12px}
    .active,.pin.on b{background:#dfc898;color:#192f27}
    .grid{display:grid;grid-template-columns:55% 45%}
    .solo{display:block}
    .solo .map{max-width:clamp(530px,calc(119dvh - 200px),1100px);margin:8px auto}
    .pin:focus-visible{outline:3px solid #fff;outline-offset:3px;border-radius:50%}
    .map{container-type:inline-size;position:relative;align-self:center;aspect-ratio:565/470;margin:10px 5px}
    svg{width:100%;height:100%}.pin{position:absolute;transform:translate(-50%,-50%);width:7.08%;aspect-ratio:1;display:grid;place-items:center}
    .pin b{background:#fffaf0;color:#663246;border:1.5px solid #debf83;border-radius:50%;display:grid;place-items:center;width:100%;height:100%;font-size:clamp(11px,3.35cqw,21px);box-shadow:0 2px 6px #10271d50;transition:background .15s,box-shadow .15s}
    .pin.on b,.pin:hover b,.pin:focus-visible b{background:#733d4d;color:white;box-shadow:0 0 0 3px #dfc89899}
    .pin span{position:absolute;white-space:nowrap;font-size:clamp(9px,2.77cqw,17px);font-weight:600;text-shadow:0 1px 3px #142c22,0 0 5px #142c22}
    .on span,.head strong{color:#efdaaa}
    section{border-left:1px solid #ffffff26;padding:16px;min-width:0}
    .head{justify-content:space-between;margin-bottom:12px}.head button{font-size:24px;width:32px}
    .list{max-height:clamp(295px,39cqw,480px);overflow:auto;scrollbar-width:thin}
    .row{width:100%;padding:11px 3px;border-top:1px solid #ffffff22;text-align:left;gap:10px}
    .row:hover{background:#ffffff0b}.row div{flex:1;overflow-wrap:anywhere}
    .row i{width:14px;height:34px;background:linear-gradient(90deg,#181a1b,#fff3,#0005),linear-gradient(var(--c) 0 14%,#313a24 14% 52%,#fff0cc 52% 85%,#283025 85%);clip-path:polygon(32% 0,68% 0,68% 28%,100% 42%,100% 100%,0 100%,0 42%,32% 28%)}
    em{font-size:13px;font-style:normal;padding:4px 7px;background:#ffffff12;border:1px solid #ffffff25;border-radius:7px;white-space:nowrap}
    @container(max-width:720px){.grid{display:block}section{border-left:0;border-top:1px solid #ffffff26}.pin span{font-size:clamp(9px,2.77cqw,16px)}.pin b{font-size:clamp(10px,3.5cqw,18px)}header{flex-wrap:wrap;padding:14px}header>div:first-child{width:100%}.switch{margin:0 auto 0 0}.switch button{padding:9px 8px;font-size:12px}::slotted(button){font-size:12px;padding:9px}.list{max-height:320px}}
    @container(max-width:350px){header{gap:8px;padding:10px}.switch button{padding:8px 6px;font-size:11px}}
    </style>
    <ha-card><header><div><strong>Ma cave · ${label(qty(a),'bouteille')}</strong><small>${label(a.length,'référence')} en stock</small></div>
    <div class="switch">${[['bottles','Bouteilles'],['refs','Références']].map(([m,t])=>`<button data-mode="${m}" aria-pressed="${this.mode===m}" class="${this.mode===m?'active':''}">${t}</button>`).join('')}</div>${this.direct?'<slot></slot>':''}</header>
    <div class="grid ${this.direct?'solo':''}"><div class="map"><svg viewBox="0 0 565 470" aria-hidden="true">
      <defs>
        <linearGradient id="sage" x2=".8" y2="1"><stop stop-color="#678572"/><stop offset="1" stop-color="#416451"/></linearGradient>
        <path id="land" d="${land}"/>
        <clipPath id="coast"><use href="#land"/></clipPath>
        <pattern id="lines" width="38" height="38" patternUnits="userSpaceOnUse"><path d="M0 38V0H38" stroke="#fff" opacity=".095" fill="none" stroke-width=".65"/></pattern>
      </defs>
      <use href="#land" fill="#132d23" opacity=".45" transform="translate(0 4)"/>
      <use href="#land" fill="url(#sage)" stroke="#dfc898" stroke-width="1.25" stroke-linejoin="round"/>
      <g clip-path="url(#coast)">
        <rect width="565" height="470" fill="url(#lines)"/>
        <path d="M123 203 Q154 206 174 188 T211 183 Q233 188 249 174 T277 190 C299 205 280 232 311 257 L338 288 M205 94 Q222 102 241 110 T275 122 Q285 144 303 142 T343 165 L363 174 M414 238 Q386 255 364 257 Q355 282 371 301 L368 321 L354 342 L369 366 M376 204 Q391 220 363 257 M174 263 L187 302 Q208 310 218 332 T253 351 L240 377" fill="none" stroke="#c6d9c8" opacity=".47" stroke-width="1.35" stroke-linecap="round"/>
      </g>
      <g transform="translate(74 74)" fill="#e1cfaa" text-anchor="middle" font-family="Georgia,serif">
        <text y="-25" font-size="11">N</text><circle r="16" stroke="currentColor" stroke-width=".6" opacity=".5" fill="none"/>
        <path d="M0 -21L4 -4L19 0L4 4L0 21L-4 4L-19 0L-4 -4Z" opacity=".45"/><path d="M0 -21L4 0H-4Z"/><circle r="2"/>
      </g>
      <text transform="translate(82 296) rotate(-53)" fill="#d2dfd3" opacity=".68" font-size="10" letter-spacing="2" font-family="Georgia,serif" text-anchor="middle" font-style="italic">Océan Atlantique</text>
      </svg>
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
