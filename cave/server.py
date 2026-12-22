"""Home Assistant Ingress application. No network listener outside Ingress."""
import json, os, re, sqlite3, threading, time, urllib.request, hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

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
    seed = (ROOT/"seed.json").read_text() if options.get("demo",True) else '{"wines":[],"recipes":[]}'
    with sqlite3.connect(DB) as c:
        c.execute("CREATE TABLE IF NOT EXISTS cave(id INTEGER PRIMARY KEY, rev INTEGER, body TEXT)")
        c.execute("INSERT OR IGNORE INTO cave VALUES(1,1,?)",(seed,))

def read():
    with sqlite3.connect(DB) as c:
        rev,body=c.execute("SELECT rev,body FROM cave WHERE id=1").fetchone()
    return dict(json.loads(body),rev=rev)

def write(doc):
    for key in ("wines","recipes"):
        rows=doc[key]
        if not isinstance(rows,list) or len({r['id'] for r in rows})!=len(rows):
            raise ValueError()
        for r in rows:
            if not re.fullmatch(r'[A-Za-z0-9_-]{1,80}',r['id']) or not r['name'].strip():
                raise ValueError()
            if not isinstance(r['tags'],list) or not all(isinstance(t,str) for t in r['tags']):
                raise ValueError()
            if r.get("photo") and not re.fullmatch(r'data:image/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+',r['photo']):
                raise ValueError()
            if key=="wines":
                if (r['region'] not in regions or type(r['quantity']) is not int or
                    not 0<=r['quantity']<=9999 or type(r['year']) is not int or
                    r['type'] not in ['Rouge','Blanc','Rosé','Effervescent'] or not r['appellation'].strip()):
                    raise ValueError()
            elif not all(isinstance(r[k],str) for k in ('ingredients','steps')):
                raise ValueError()
    body=json.dumps({k:doc[k] for k in ("wines","recipes")},ensure_ascii=False)
    with sqlite3.connect(DB) as c:
        if not c.execute("UPDATE cave SET rev=rev+1,body=? WHERE id=1 AND rev=?",(body,doc['rev'])).rowcount:
            return False
    changed.set()
    return True

def messages(wines):
    total=sum(w['quantity'] for w in wines)
    short=[{k:w[k] for k in ('id','region','appellation','name','type','year','quantity')} for w in wines if w['quantity']]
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
                items=list(messages(read()['wines']))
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

class Handler(BaseHTTPRequestHandler):
    trusted='172.30.32.2'
    def log_message(self,fmt,*args): pass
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
        if self.client_address[0]!=self.trusted: return self.reply(403,{})
        name=self.path.split('?')[0].removeprefix('/') or 'index.html'
        if name=='api': return self.reply(200,read())
        mime={'index.html':'text/html; charset=utf-8','recipes.jpg':'image/jpeg','style.css':'text/css','app.js':'text/javascript','data.js':'text/javascript','cave-card.js':'text/javascript'}.get(name)
        if not mime: return self.reply(404,{})
        self.reply(200,(ROOT/'dist'/name).read_bytes(),mime)
    def do_POST(self):
        if self.client_address[0]!=self.trusted or self.path!='/api' or self.headers.get('X-Cave')!='1':
            return self.reply(403,{})
        try:
            n=int(self.headers.get('Content-Length',0))
            if not 0<n<=32*1024*1024: return self.reply(413,{})
            doc=json.loads(self.rfile.read(n))
            if not write(doc): return self.reply(409,{})
            self.reply(200,{'rev':doc['rev']+1})
        except (ValueError,TypeError,KeyError,AttributeError):
            self.reply(400,{})
        except sqlite3.Error:
            self.reply(503,{})

if __name__=='__main__':
    init()
    if options.get('mqtt',True): threading.Thread(target=mqtt_worker,daemon=True).start()
    ThreadingHTTPServer(('0.0.0.0',8099),Handler).serve_forever()
