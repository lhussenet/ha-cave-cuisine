"""Home Assistant Ingress application. No network listener outside Ingress."""
import uuid, json, os, re, sqlite3, threading, time, urllib.request, hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

if __package__:
    from .photos import preview
    from .cookbook import PREFIXES as RECIPE_PREFIXES, import_recipes, recommendations, recipe_sensor
else:
    from photos import preview
    from cookbook import PREFIXES as RECIPE_PREFIXES, import_recipes, recommendations, recipe_sensor

ROOT = Path(__file__).parent
DATA = Path(os.getenv("CAVE_DATA","/data"))
DB = DATA / "cave.sqlite"
changed = threading.Event()
options = {}
regions = "champagne alsace bourgogne loire jura beaujolais rhone bordeaux sudouest languedoc provence corse".split()

def init():
    global options
    DATA.mkdir(exist_ok=True, parents=True)
    if (DATA/"options.json").exists():
        options = json.loads((DATA/"options.json").read_text())
    with sqlite3.connect(DB) as c:
        c.execute("CREATE TABLE IF NOT EXISTS cave(id INTEGER PRIMARY KEY, rev INTEGER, body TEXT)")
        c.execute("INSERT OR IGNORE INTO cave VALUES(1,1,?)",('{"wines":[],"recipes":[]}',))

def read():
    with sqlite3.connect(DB) as c:
        rev,body=c.execute("SELECT rev,body FROM cave WHERE id=1").fetchone()
    return dict(json.loads(body),rev=rev)

def valid_photo(value):
    return isinstance(value,str) and (not value or bool(re.fullmatch(
        r'data:image/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+',value)))

def valid_steps(steps):
    # Older backups and RECETTE1 imports use one line per step.
    if isinstance(steps,str):
        return True
    return isinstance(steps,list) and bool(steps) and all(
        isinstance(step,dict) and set(step)<= {'text','photo'}
        and isinstance(step.get('text'),str) and step['text'].strip()
        and valid_photo(step.get('photo','')) for step in steps)

def write(doc, internal=False, *, actor=None):
    for key in ("wines","recipes"):
        rows=doc[key]
        if not isinstance(rows,list) or len({r['id'] for r in rows})!=len(rows):
            raise ValueError()
        for r in rows:
            if not re.fullmatch(r'[A-Za-z0-9_-]{1,80}',r['id']) or not r['name'].strip():
                raise ValueError()
            if not isinstance(r['tags'],list) or not all(isinstance(t,str) for t in r['tags']):
                raise ValueError()
            if not valid_photo(r.get('photo','')):
                raise ValueError()
            if key=="wines":
                if (r['region'] not in regions or type(r['quantity']) is not int or
                    not 0<=r['quantity']<=9999 or type(r['year']) is not int or
                    r['type'] not in ['Rouge','Blanc','Rosé','Effervescent'] or not r['appellation'].strip()):
                    raise ValueError()
            elif not isinstance(r['ingredients'],str) or not valid_steps(r['steps']):
                raise ValueError()
    with sqlite3.connect(DB) as c:
        rev,old_body=c.execute("SELECT rev,body FROM cave WHERE id=1").fetchone()
        if rev!=doc['rev']:
            return False
        previous=json.loads(old_body)
        state=doc if internal else previous
        before={w['id']:w for w in previous['wines']}
        after={w['id']:w for w in doc['wines']}
        changes=[]
        now=int(time.time())
        for ident in dict.fromkeys([*before,*after]):
            old=before.get(ident,{}).get('quantity',0)
            new=after.get(ident,{}).get('quantity',0)
            if old==new:
                continue
            if not internal and doc.get('stockConfirmed') is not True:
                raise ValueError('Confirmation du stock requise')
            wine=(after if new>old else before)[ident]
            changes.append(dict(at=now,id=ident,name=wine['name'],year=wine['year'],
                                appellation=wine['appellation'],before=old,after=new))
            if actor:
                changes[-1]['actor'] = actor
        # Never accept a history sent by the client. The revision guards both writes.
        doc['movements']=changes+previous.get('movements',[])
        body=json.dumps(dict(wines=doc['wines'],recipes=doc['recipes'],movements=doc['movements'],
                             basket=state.get('basket',[]),seen=state.get('seen',[])),ensure_ascii=False)
        if actor and len(body.encode()) > 32*1024*1024:
            raise OverflowError()
        if not c.execute("UPDATE cave SET rev=rev+1,body=? WHERE id=1 AND rev=?",(body,doc['rev'])).rowcount:
            return False
    changed.set()
    return True

LIST = 'todo.cave_cuisine'
TAGS = {'boeuf','canard','agneau','volaille','poisson','fruits de mer','fromage',
        'champignon','charcuterie','apero','epice','veau'}

def ha_request(path, payload=None):
    token = os.environ.get('SUPERVISOR_TOKEN')
    if not token:
        raise OSError()
    req = urllib.request.Request('http://supervisor/core/api/'+path,
        data=json.dumps(payload).encode() if payload else None,
        headers={'Authorization':'Bearer '+token,'Content-Type':'application/json','Accept':'application/json'})
    with urllib.request.urlopen(req,timeout=5) as resp:
        return json.load(resp)

def diagnostics():
    rows = read()['wines']
    _,_,total,attrs = next(messages(rows))
    report = [f"SQLite · {total} bouteilles, {attrs['references']} références en stock"]
    try:
        state = ha_request('states/sensor.cave_cuisine_bouteilles')
        wines = state['attributes'].get('vins')
        if isinstance(wines,list):
            same = str(total)==state['state'] and wines==attrs['vins']
            report.append(f"Home Assistant · {state['state']} bouteilles, {len(wines)} références dans vins")
            report.append("Inventaire identique à SQLite" if same else "Écart détecté. Vérifier MQTT et actualiser.")
        else:
            report.append("Attribut vins absent. Vérifier la publication MQTT.")
    except (OSError,KeyError,TypeError,ValueError,AttributeError) as exc:
        report.append("Capteur sensor.cave_cuisine_bouteilles inaccessible · "+str(getattr(exc,'code','API indisponible')))
    try:
        data = ha_request('mcp',{'jsonrpc':'2.0','id':1,'method':'tools/list','params':{}})
        tools = data['result']['tools']
        scripts = [t['name'] for t in tools if t['name'].lower().startswith('script__')]
        report.append('Scripts annoncés par /api/mcp · '+(', '.join(scripts) or 'aucun'))
        todo = next((t for t in tools if t['name'].lower()=='todo__get_items'),{})
        lists = todo.get('inputSchema',{}).get('properties',{}).get('todo_list',{}).get('enum',[])
        report.append('Listes annoncées en lecture · '+(', '.join(lists) or 'non précisées'))
    except (OSError,KeyError,TypeError,ValueError,AttributeError) as exc:
        report.append("Catalogue MCP non vérifiable · "+str(getattr(exc,'code','API indisponible')))
    return report


def pending_items():
    response = ha_request('services/todo/get_items?return_response',
                          {'entity_id':LIST,'status':['needs_action']})
    items = response['service_response'][LIST]['items']
    if not isinstance(items, list):
        raise ValueError()
    return items

def draft(raw):
    if not isinstance(raw,dict):
        raise ValueError()
    w = {}
    for key in ('name','appellation','region','type','grapes','aromas','notes'):
        value = raw.get(key) or ''
        if not isinstance(value,str) or len(value)>3000:
            raise ValueError()
        w[key] = value.strip()
    if not w['name'] or raw.get('operation','add') != 'add':
        raise ValueError()
    w['operation'] = raw.get('operation','add')
    w['quantity'] = raw.get('quantity',1)
    if type(w['quantity']) is not int or not 1<=w['quantity']<=9999:
        raise ValueError()
    for key in ('year','drinkFrom','drinkTo'):
        v = raw.get(key)
        if v in (None,''):
            w[key] = ''
        elif type(v) is int and 1900<=v<=2100:
            w[key] = v
        else:
            raise ValueError()
    tags = raw.get('tags') or []
    if not isinstance(tags,list) or not all(t in TAGS for t in tags):
        raise ValueError()
    w['tags'] = tags
    url = raw.get('photoUrl') or ''
    w['photoUrl'] = url if isinstance(url,str) and url.startswith('https://') and len(url)<=2048 else ''
    w['photo'] = ''
    return w

def identity(w):
    return tuple(' '.join(str(w[k]).casefold().split())
                 for k in ('name','appellation','year','region','type'))

def apply_basket(doc):
    for entry in doc['basket']:
        w = entry.copy()
        if w.pop('operation') != 'add':
            raise ValueError('Écarte les anciennes demandes de retrait avant validation.')
        w.pop('photoUrl',None)
        if not w['year'] or not w['appellation'] or w['region'] not in regions or (
                w['type'] not in ('Rouge','Blanc','Rosé','Effervescent')) or (
                w['drinkFrom'] and w['drinkTo'] and w['drinkFrom']>w['drinkTo']):
            raise ValueError('Complète les fiches avant validation.')
        matches = [r for r in doc['wines'] if identity(r)==identity(w)]
        if len(matches)>1:
            raise ValueError('Plusieurs références identiques pour '+w['name'])
        if matches:
            if w['photo'] and not matches[0].get('photo'):
                matches[0]['photo'] = w['photo']
            matches[0]['quantity'] += w['quantity']
            if matches[0]['quantity']>9999:
                raise ValueError('Quantité maximale dépassée.')
        else:
            doc['wines'].append(w)
    doc['basket'] = []

def sync_recipes(items=None):
    if items is None:
        items = pending_items()
    if not any(isinstance(i,dict) and str(i.get('summary','')).strip().startswith(RECIPE_PREFIXES) for i in items):
        return 0,0
    doc = read()
    previous = doc.get("seen",[])
    added,skipped = import_recipes(doc,items)
    if doc.get("seen",[])!=previous and not write(doc, internal=True):
        raise OSError('Concurrent update')
    return added,skipped

WINE_EDIT_PREFIX = 'CAVEEDIT1 '
WINE_EDIT_FIELDS = {'photoUrl','tags','grapes','aromas','notes','drinkFrom','drinkTo'}

def wine_patch(summary, wines):
    """Validate a partial metadata update without allowing any stock or identity change."""
    if len(summary)>16000:
        raise ValueError()
    raw = json.loads(summary[len(WINE_EDIT_PREFIX):])
    if not isinstance(raw,dict) or set(raw)!={'id','changes'}:
        raise ValueError()
    ident, changes = raw['id'], raw['changes']
    if not isinstance(ident,str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,80}',ident):
        raise ValueError()
    wine = next((w for w in wines if w['id']==ident),None)
    if wine is None or not isinstance(changes,dict) or not changes or set(changes)-WINE_EDIT_FIELDS:
        raise ValueError()
    patch = {}
    for key,value in changes.items():
        if key=='photoUrl':
            if len(changes)!=1 or not isinstance(value,str) or not re.fullmatch(r'https://[!-~]{1,2040}',value):
                raise ValueError()
            patch[key] = value
        elif key=='tags':
            if not isinstance(value,list) or not all(isinstance(t,str) and t in TAGS for t in value):
                raise ValueError()
            patch[key] = list(dict.fromkeys(value))
        elif key in ('drinkFrom','drinkTo'):
            if value is None or value=='':
                patch[key] = ''
            elif type(value) is int and 1900<=value<=2100:
                patch[key] = value
            else:
                raise ValueError()
        else:
            if not isinstance(value,str) or len(value)>3000:
                raise ValueError()
            patch[key] = value.strip()
    start,end = patch.get('drinkFrom',wine.get('drinkFrom')),patch.get('drinkTo',wine.get('drinkTo'))
    if type(start) is int and type(end) is int and start>end:
        raise ValueError()
    return wine,patch

def import_wine_updates(doc, items):
    seen = set(doc.get('seen',[]))
    updated = skipped = 0
    for item in items:
        try:
            uid,summary = item['uid'],item['summary'].strip()
            if not summary.startswith(WINE_EDIT_PREFIX) or not uid or uid in seen:
                continue
            wine,patch = wine_patch(summary,doc['wines'])
            if 'photoUrl' in patch:
                url = patch.pop('photoUrl')
                seen.add(uid)
                wine['photoRequest'] = hashlib.sha256(url.encode()).hexdigest()[:16]
                try:
                    patch['photo'] = preview(url)
                except ValueError as exc:
                    wine['photoError'] = getattr(exc,'code','invalid')
                    wine['photoStatus'] = 'failed'
                    skipped += 1
                    continue
                wine.pop('photoError',None)
                wine['photoStatus'] = 'saved'
            wine.update(patch)
            seen.add(uid)
            updated += 1
        except (ValueError,TypeError,KeyError,AttributeError,RecursionError):
            skipped += 1
    if len(seen)>len(doc.get('seen',[])):
        doc['seen'] = sorted(seen)
    return updated,skipped

def sync_wine_updates(items=None):
    if items is None:
        items = pending_items()
    if not any(isinstance(i,dict) and str(i.get('summary','')).strip().startswith(WINE_EDIT_PREFIX) for i in items):
        return 0,0
    doc = read()
    previous = doc.get('seen',[])
    updated,skipped = import_wine_updates(doc,items)
    if doc.get('seen',[])!=previous and not write(doc, internal=True):
        raise OSError('Concurrent update')
    return updated,skipped

notification_changed = threading.Event()

def notify_basket(previous):
    rows = read().get('basket', [])
    current = tuple((w['id'],w['quantity']) for w in rows)
    if current == previous:
        return previous
    payload = {'notification_id':'cave_cuisine_panier'}
    action = 'dismiss'
    if rows:
        action = 'create'
        payload.update(title='Cave & Cuisine — Panier à valider',
                       message=f"{len(rows)} fiche(s) en attente. Ouvre Cave & Cuisine puis le panier pour vérifier les bouteilles. Le stock reste inchangé.")
    ha_request('services/persistent_notification/'+action,payload)
    return current

def notification_worker():
    previous = None
    while True:
        notification_changed.clear()
        try:
            previous = notify_basket(previous)
        except (OSError,ValueError,sqlite3.Error) as exc:
            print('Notification panier indisponible',type(exc).__name__)
        notification_changed.wait(60)

def sync_additions(items):
    if not any(isinstance(i,dict) and str(i.get('summary','')).strip().startswith('CAVE1 ') for i in items):
        return 0
    doc = read()
    before = len(doc.get('basket',[]))
    status,result = basket_action({'action':'sync','rev':doc['rev']},items)
    if status != 200:
        raise OSError('Panier modifié pendant la synchronisation')
    added = len(result['basket'])-before
    if added:
        print('Panier · nouvelles fiches',added,flush=True)
    return result['skipped']

refresh_requested = threading.Event()

def recipe_worker():
    while True:
        refresh_requested.clear()
        started=time.monotonic()
        try:
            items = pending_items()
            sync_additions(items)
            updated,_ = sync_wine_updates(items)
            if updated:
                print("Fiches de vin mises à jour",updated)
            added,_ = sync_recipes(items)
            if added:
                print('Recettes ajoutées',added)
        except (OSError,ValueError,KeyError,TypeError,sqlite3.Error) as exc:
            print("Import Cave Cuisine indisponible",type(exc).__name__,flush=True)
        # Share the active-page refresh across clients. Keep the background minute poll.
        refresh_requested.wait(60)
        time.sleep(max(0,4.8-(time.monotonic()-started)))

def basket_action(req,items=None,*,actor=None):
    doc = read()
    if doc['rev']!=req['rev']:
        return 409, {}
    rows = doc.setdefault('basket',[])
    action = req['action']
    skipped = 0
    if action=='sync':
        try:
            if items is None:
                items = pending_items()
        except (OSError,ValueError,TypeError,KeyError):
            return 503, {}
        seen = set(doc.get('seen',[]))
        for item in items:
            try:
                uid, summary = item['uid'], item['summary'].strip()
                if not uid or uid in seen or summary.startswith(RECIPE_PREFIXES+(WINE_EDIT_PREFIX,)):
                    continue
                if not summary.startswith('CAVE1 ') or len(summary)>16000:
                    raise ValueError()
                wine = draft(json.loads(summary[6:]))
                rows.append(dict(wine,id=uuid.uuid4().hex))
                seen.add(uid)
            except (KeyError,ValueError,TypeError,AttributeError,RecursionError):
                skipped += 1
        if len(seen)==len(doc.get('seen',[])):
            return 200, dict(rev=doc['rev'],basket=rows,skipped=skipped)
        doc['seen'] = sorted(seen)
    elif action=='paste':
        rows.append(dict(draft(req['wine']),id=uuid.uuid4().hex))
    elif action in ('discard','edit'):
        old = next((w for w in rows if w['id']==req['id']),None)
        if not old:
            raise ValueError()
        if action=='discard':
            rows.remove(old)
        else:
            w = draft(dict(req['wine'],operation=old['operation']))
            photo = req['wine'].get('photo','')
            if not valid_photo(photo):
                raise ValueError()
            old.update(w,photo=photo)
    elif action=='confirm' and rows:
        apply_basket(doc)
    else:
        raise ValueError()
    if not write(doc, internal=True, actor=actor):
        return 409, {}
    notification_changed.set()
    result = dict(rev=doc['rev']+1,basket=doc['basket'],skipped=skipped)
    if action=='confirm':
        result['wines'] = doc['wines']
        result['movements'] = doc['movements']
        result['pairings'] = recommendations(doc)
    return 200, result

def messages(wines):
    total=sum(w['quantity'] for w in wines)
    short=[dict({k:w[k] for k in ('id','region','appellation','name','type','year','quantity')},
                hasPhoto=bool(w.get('photo')),photoStatus=w.get('photoStatus',''),
                photoError=w.get('photoError',''),photoRequest=w.get('photoRequest',''),tags=w.get('tags',[]),grapes=w.get('grapes',''),
                drinkFrom=w.get('drinkFrom',''),drinkTo=w.get('drinkTo','')) for w in wines if w['quantity']]
    for key,name,qty,attrs in [('bouteilles','Bouteilles',total,{'references':len(short),'vins':short})]+[
        ('vin_'+hashlib.sha256(w['id'].encode()).hexdigest()[:16],
         f"{w['appellation']} {w['year']} {w['type']} · {w['name']}"[:150],w['quantity'],{}) for w in wines]:
        topic='cave_cuisine/'+key
        cfg=dict(name=name,unique_id='cave_cuisine_'+key,default_entity_id='sensor.cave_cuisine_'+key,
                 state_topic=topic+'/state',availability_topic='cave_cuisine/status',
                 unit_of_measurement='btl',icon='mdi:glass-wine',
                 device={'identifiers':['cave_cuisine'],'name':'Cave & Cuisine'})
        if attrs:
            cfg['json_attributes_topic']=topic+'/details'
        yield key,cfg,qty,attrs

def mqtt_worker():
    import paho.mqtt.client as mqtt
    while True:
        try:
            req=urllib.request.Request('http://supervisor/services/mqtt',headers={'Authorization':'Bearer '+os.environ['SUPERVISOR_TOKEN']})
            with urllib.request.urlopen(req,timeout=8) as resp:
                m=json.load(resp)['data']
            client=mqtt.Client(mqtt.CallbackAPIVersion.VERSION2,client_id='ha_cave_cuisine')
            if m.get('ssl'): client.tls_set()
            client.username_pw_set(m['username'],m['password'])
            client.will_set('cave_cuisine/status','offline',1,True)
            def connected(c,u,flags,reason,props):
                if not reason.is_failure:
                    c.subscribe('homeassistant/status')
                    changed.set()
            client.on_connect=connected
            client.on_message=lambda c,u,msg: changed.set() if msg.payload==b'online' else None
            client.connect(m['host'],int(m['port']),45)
            client.loop_start()
            history=DATA/'published.json'
            old=set(json.loads(history.read_text())) if history.exists() else set()
            def send(topic,body):
                info=client.publish(topic,body,qos=1,retain=True)
                info.wait_for_publish(8)
                if not info.is_published(): raise TimeoutError()
            while True:
                changed.wait(60)
                if not client.is_connected(): raise ConnectionError()
                if not changed.is_set(): continue
                changed.clear()
                doc=read()
                items=list(messages(doc['wines']))+[recipe_sensor(doc)]
                keys={row[0] for row in items}
                for key in old-keys:
                    send('homeassistant/sensor/cave_cuisine/'+key+'/config','')
                    send('cave_cuisine/'+key+'/state','')
                for key,cfg,qty,attrs in items:
                    send('homeassistant/sensor/cave_cuisine/'+key+'/config',json.dumps(cfg))
                    if attrs: send(cfg['json_attributes_topic'],json.dumps(attrs,ensure_ascii=False))
                    send(cfg['state_topic'],str(qty))
                send('cave_cuisine/status','online')
                if keys!=old:
                    history.with_suffix('.tmp').write_text(json.dumps(sorted(keys)))
                    history.with_suffix('.tmp').replace(history)
                    old=keys
                print('MQTT : stock publié',items[0][2])
        except Exception as exc:
            print("MQTT indisponible, nouvel essai dans 30 s",type(exc).__name__)
            if 'client' in locals():
                client.disconnect()
                client.loop_stop()
            time.sleep(30)

def member_change(request):
    """Apply one permitted edit to server data. Members never submit a replacement library."""
    if set(request) != {'rev','action','item','stockConfirmed'}:
        raise PermissionError()
    doc = read()
    if request['rev'] != doc['rev']:
        return None
    item, action = request['item'], request['action']
    if not isinstance(item,dict) or not isinstance(item.get('id'),str):
        raise ValueError()
    doc['stockConfirmed'] = request['stockConfirmed']
    if action == 'stock':
        if set(item) != {'id','quantity'}:
            raise PermissionError()
        wine = next((w for w in doc['wines'] if w['id']==item['id']),None)
        if not wine:
            raise ValueError()
        wine['quantity'] = item['quantity']
    elif action == 'add-wine':
        allowed = {'id','name','region','appellation','type','year','quantity','grapes',
                   'aromas','drinkFrom','drinkTo','tags','photo'}
        if set(item)-allowed or any(w['id']==item['id'] for w in doc['wines']):
            raise PermissionError()
        if not 1900<=item['year']<=2100 or any(not isinstance(item.get(k,''),str)
                                                 for k in ('grapes','aromas')):
            raise ValueError()
        for key in ('drinkFrom','drinkTo'):
            value = item.get(key,'')
            if value != '' and (type(value) is not int or not 1900<=value<=2100):
                raise ValueError()
        doc['wines'].append(item)
    elif action == 'recipe':
        allowed = {'id','name','servings','prep','cook','tags','ingredients','steps','photo','imageIndex'}
        if set(item)-allowed:
            raise PermissionError()
        for key, low, high in [('servings',1,100),('prep',0,1440),('cook',0,1440)]:
            if type(item[key]) is not int or not low<=item[key]<=high:
                raise ValueError()
        if 'imageIndex' in item and (type(item['imageIndex']) is not int or not 0<=item['imageIndex']<8):
            raise ValueError()
        if not item['ingredients'].strip() or not item['steps']:
            raise ValueError()
        previous = next((r for r in doc['recipes'] if r['id']==item['id']),None)
        if previous is None:
            doc['recipes'].append(item)
        else:
            previous.update(item)
    else:
        raise PermissionError()
    return doc


def public_wines(wines):
    return [{k:v for k,v in wine.items() if k!='notes'} for wine in wines]


class Handler(BaseHTTPRequestHandler):
    trusted='172.30.32.2'
    def log_message(self,fmt,*args): pass

    def identify(self):
        # Supervisor strips client-supplied identity headers and sets its own.
        if self.client_address[0] != self.trusted:
            return False
        uid = self.headers.get('X-Remote-User-Id','').strip()
        if not uid:
            return False
        groups = self.headers.get('X-Remote-User-Groups','').split(',')
        self.admin = 'system-admin' in {group.strip() for group in groups}
        name = (self.headers.get('X-Remote-User-Display-Name') or
                self.headers.get('X-Remote-User-Name') or 'Utilisateur')
        # BaseHTTPRequestHandler decodes header bytes as latin-1.
        try:
            name = name.encode('latin-1').decode('utf-8')
        except UnicodeError:
            pass
        self.actor = name.strip()[:120] or 'Utilisateur'
        return True

    def reply(self,status,data,mime='application/json'):
        if not isinstance(data,bytes): data=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'")
        self.end_headers()
        self.wfile.write(data)
    def do_GET(self):
        if not self.identify(): return self.reply(403,{})
        name=self.path.split('?')[0].removeprefix('/') or 'index.html'
        if name=='revision':
            refresh_requested.set()
            with sqlite3.connect(DB) as c:
                return self.reply(200,{'admin':self.admin,'rev':c.execute('SELECT rev FROM cave WHERE id=1').fetchone()[0]})
        if name=='api':
            doc=read()
            doc.pop('seen',None)
            if not self.admin:
                doc.pop('movements',None)
                doc['wines'] = public_wines(doc['wines'])
            return self.reply(200,dict(doc,admin=self.admin,pairings=recommendations(doc)))
        mime={'index.html':'text/html; charset=utf-8','steps.js':'text/javascript','recipes.jpg':'image/jpeg','style.css':'text/css','app.js':'text/javascript','data.js':'text/javascript','cave-card.js':'text/javascript'}.get(name)
        if not mime: return self.reply(404,{})
        self.reply(200,(ROOT/'dist'/name).read_bytes(),mime)
    def do_POST(self):
        if not self.identify() or self.path not in ('/api','/basket','/preview','/diagnostic','/recipes-sync','/wine-sync') or self.headers.get('X-Cave')!='1':
            return self.reply(403,{})
        try:
            if not self.admin and self.path in ('/diagnostic','/recipes-sync','/wine-sync'):
                return self.reply(403,{})
            n=int(self.headers.get('Content-Length',0))
            if not 0<n<=32*1024*1024: return self.reply(413,{})
            doc=json.loads(self.rfile.read(n))
            if self.path=='/wine-sync':
                try:
                    items=pending_items()
                    updated,skipped=sync_wine_updates(items)
                    skipped+=sync_additions(items)
                except (OSError,ValueError,KeyError,TypeError):
                    return self.reply(503,{})
                return self.reply(200,dict(updated=updated,skipped=skipped))
            if self.path=='/recipes-sync':
                try:
                    added,skipped=sync_recipes()
                except (OSError,ValueError,KeyError,TypeError):
                    return self.reply(503,{})
                return self.reply(200,dict(added=added,skipped=skipped))
            if self.path=='/diagnostic':
                return self.reply(200,diagnostics())
            if self.path=='/preview':
                try:
                    return self.reply(200,{'photo':preview(doc['url'])})
                except ValueError as exc:
                    return self.reply(400,{'error':str(exc)})
            if self.path=='/basket':
                try:
                    if not self.admin and doc.get('action')=='discard':
                        return self.reply(403,{})
                    status, result = basket_action(doc,actor=self.actor)
                    if not self.admin:
                        result.pop('movements',None)
                        if 'wines' in result:
                            result['wines'] = public_wines(result['wines'])
                    return self.reply(status,result)
                except ValueError as exc:
                    return self.reply(400,{'error':str(exc)})
            if not self.admin:
                doc = member_change(doc)
                if doc is None:
                    return self.reply(409,{})
            if not write(doc,actor=self.actor): return self.reply(409,{})
            result = dict(rev=doc['rev']+1,pairings=recommendations(doc))
            if self.admin:
                result['movements'] = doc['movements']
            self.reply(200,result)
        except PermissionError:
            self.reply(403,{})
        except OverflowError:
            self.reply(413,{})
        except (ValueError,TypeError,KeyError,AttributeError):
            self.reply(400,{})
        except sqlite3.Error:
            self.reply(503,{})

if __name__=='__main__':
    init()
    threading.Thread(target=notification_worker,daemon=True).start()
    threading.Thread(target=recipe_worker,daemon=True).start()
    if options.get('mqtt',True): threading.Thread(target=mqtt_worker,daemon=True).start()
    ThreadingHTTPServer(('0.0.0.0',8099),Handler).serve_forever()
