from fixture import collection
import os,tempfile,threading,json,http.client,unittest
from cave import server as app
from pathlib import Path

ADMIN={'X-Cave':'1','X-Remote-User-Id':'owner','X-Remote-User-Display-Name':'Lou',
       'X-Remote-User-Groups':'system-users,system-admin'}
MEMBER={'X-Cave':'1','X-Remote-User-Id':'family','X-Remote-User-Display-Name':'Camille',
        'X-Remote-User-Groups':'system-users'}

class TestCave(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        app.DATA=Path(tmp.name)
        app.DB=app.DATA/'db'
        app.init()
        self.assertEqual(app.read(),dict(rev=1,wines=[],recipes=[]))
        with app.sqlite3.connect(app.DB) as db:
            db.execute("UPDATE cave SET body=? WHERE id=1",(json.dumps(collection()),))
        class Local(app.Handler):
            trusted='127.0.0.1'
        self.server=app.ThreadingHTTPServer(('127.0.0.1',0),Local)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        threading.Thread(target=self.server.serve_forever,daemon=True).start()

    def request(self,doc=None,status=200,path='/api',headers=ADMIN):
        c=http.client.HTTPConnection(*self.server.server_address,timeout=3)
        c.request('POST' if doc else 'GET',path,json.dumps(doc) if doc else None,headers)
        r=c.getresponse()
        self.assertEqual(status,r.status)
        body=r.read()
        c.close()
        if path in ('/api','/basket','/preview','/diagnostic','/wine-sync'): return json.loads(body)
    def test_ingress_permissions(self):
        self.request(headers={'X-Remote-User-Groups':'system-admin'},status=403)
        self.request({'rev':1},headers={'X-Cave':'1'},status=403)
        self.assertTrue(self.request()['admin'])
        self.assertFalse(self.request(headers={'X-Remote-User-Id':'u'})['admin'])
        self.assertFalse(self.request(headers={**MEMBER,'X-Remote-User-Groups':'system-admin-fake'})['admin'])
        doc=self.request()
        doc['wines'][0]['notes']='Réservé aux administrateurs'
        self.request(doc)
        guest=self.request(headers=MEMBER)
        self.assertNotIn('notes',guest['wines'][0])
        self.assertNotIn('movements',guest)
        self.assertNotIn('seen',guest)
        guest['admin']=True
        guest['stockConfirmed']=True
        self.request(guest,403,headers=MEMBER)
        guest['recipes'].pop()
        guest['wines'].pop()
        self.request(guest,403,headers=MEMBER)
        for endpoint in ('/diagnostic','/wine-sync','/recipes-sync'):
            self.request({'sync':True},403,path=endpoint,headers=MEMBER)
        self.request({'action':'discard','id':'x','rev':2},403,path='/basket',headers=MEMBER)
        self.assertEqual(self.request()['rev'],2)
        doc=self.request()
        doc['stockConfirmed']=True
        doc['wines'].pop()
        doc['recipes'].pop()
        self.request(doc)
        self.assertEqual(self.request()['movements'][0]['actor'],'Lou')

    def test_member_changes(self):
        def change(action,item,status=200,rev=None):
            data=dict(rev=rev or app.read()['rev'],action=action,item=item,stockConfirmed=True)
            result=self.request(data,status,headers=MEMBER)
            self.assertNotIn('movements',result)
        change('stock',dict(id='v1',quantity=3))
        self.assertEqual(self.request()['movements'][0]['actor'],'Camille')
        change('stock',dict(id='v1',quantity=6),409,rev=1)
        change('stock',dict(id='v1',quantity=1,actor='Lou'),403)
        change('delete',dict(id='v1'),403)
        change('stock',dict(id='v1',quantity=-1),400)
        wine=dict(id='new',region='loire',appellation='Saumur',name='Test',type='Blanc',year=2023,quantity=1,tags=[])
        change('add-wine',wine)
        change('add-wine',wine,403)
        self.assertEqual(app.read()['wines'][0]['quantity'],3)
        recipe=dict(id='plat',name='Salade',servings=2,prep=5,cook=0,ingredients='Laitue',steps=[dict(text='Laver')],tags=[])
        change('recipe',recipe)
        change('recipe',dict(recipe,prep=7,course='plat'))
        self.assertEqual(self.request(headers=MEMBER)['menu']['plat']['course'],'plat')
        change('recipe',dict(recipe,course='invalide'),400)
        change('recipe',dict(recipe,servings='invalide'),400)
        self.assertEqual(app.read()['recipes'][-1]['prep'],7)
        self.assertEqual(len(app.read()['recipes']),9)
        def basket(action,**fields):
            return self.request(dict(rev=app.read()['rev'],action=action,**fields),path='/basket',headers=MEMBER)
        basket('paste',wine=wine)
        result=basket('confirm')
        self.assertNotIn('movements',result)
        self.assertNotIn('notes',result['wines'][-1])
        self.assertEqual(app.read()['movements'][0]['actor'],'Camille')
        self.assertEqual(app.read()['wines'][-1]['quantity'],2)

    def test_auto_basket(self):
        from unittest.mock import patch
        initial=app.read()
        item={'uid':'auto','summary':'CAVE1 {"name":"Moulin-à-Vent","quantity":2}'}
        app.notification_changed.clear()
        with patch.object(app,'ha_request') as call:
            app.sync_additions([item,item])
            self.assertTrue(app.notification_changed.is_set())
            key=app.notify_basket(())
            self.assertEqual(call.call_args.args[0],'services/persistent_notification/create')
            app.sync_additions([item])
            self.assertEqual(app.notify_basket(key),key)
            call.assert_called_once()
            current=app.read()
            self.assertEqual(current['wines'],initial['wines'])
            self.assertEqual(len(current['basket']),1)
            app.basket_action(dict(action='discard',id=current['basket'][0]['id'],rev=current['rev']))
            self.assertEqual(app.notify_basket(key),())
            self.assertEqual(call.call_args.args[0],'services/persistent_notification/dismiss')
            app.sync_additions([item])
            self.assertEqual(app.read()['basket'],[])

    def test_steps(self):
        doc=self.request()
        steps=[dict(text='Mélanger',photo='data:image/jpeg;base64,YQ=='),dict(text='Servir')]
        doc['recipes'][0]['steps']=steps
        self.request(doc)
        app.init()
        current=self.request()
        self.assertEqual(current['recipes'][0]['steps'], steps)
        self.assertIsInstance(current['recipes'][1]['steps'],str)
        from cave.cookbook import recipe_sensor
        attrs=recipe_sensor(current)[3]
        self.assertNotIn('base64',json.dumps(attrs))
        self.assertEqual(attrs['recettes'][0]['etapes'],'Mélanger\nServir')
        for bad in ([],[{}],[dict(text=' ')],[dict(text='A',photo='https://invalid')]):
            current['recipes'][0]['steps']=bad
            self.request(current,400)
        self.assertEqual(self.request()['recipes'][0]['steps'],steps)

    def test_inventory(self):
        d=self.request()
        self.assertEqual((40,8),(len(d['wines']),len(d['recipes'])))
        def counts():
            stock=list(app.messages(self.request()['wines']))
            self.assertEqual(41,len(stock))
            return stock[0][2],sum(w['quantity'] for w in stock[0][3]['vins'] if w['region']=='bourgogne'),stock[7][2]
        self.assertEqual(counts(),(86,13,3))
        d['wines'][6]['quantity']-=1
        self.request(d,400)
        self.assertEqual(counts(),(86,13,3))
        d['stockConfirmed']=True
        d['movements']=[{'fake':True}]
        self.request(d)
        app.init()
        self.assertEqual(counts(),(85,12,2))
        self.request(d,409)
        log=self.request()['movements']
        self.assertEqual([(m['before'],m['after']) for m in log],[(3,2)])
        deleted=self.request()
        deleted['stockConfirmed']=True
        del deleted['wines'][6]
        self.request(deleted)
        self.assertEqual([m['after'] for m in self.request()['movements']],[0,2])
        d['wines'][6]['quantity']=-1
        self.request(d,400)
        self.request(d,403,headers={})
        for path in ['/','/app.js','/cave-card.js','/steps.js','/recipes.jpg']: self.request(path=path)
        self.request(path='/../server.py',status=404)

    def test_basket(self):
        from unittest.mock import patch
        from io import BytesIO
        doc = self.request()
        wine = dict(name='Domaine de test',appellation='Minervois',region='languedoc',
                    type='Rouge',year=2022,quantity=3,tags=['canard'])
        items = [{'summary':'CAVE1 '+json.dumps(wine),'uid':'a'},
                 {'summary':'CAVE1 {','uid':'b'}]
        body = {'service_response':{app.LIST:{'items':items}}}
        def fetch(req,timeout):
            self.assertEqual(json.loads(req.data)['entity_id'],'todo.cave_cuisine')
            self.assertEqual(req.get_header('Authorization'),'Bearer test')
            return BytesIO(json.dumps(body).encode())
        def post(action,rev,status=200,**fields):
            return self.request(dict(action=action,rev=rev,**fields),status,'/basket')
        with patch.dict(os.environ,SUPERVISOR_TOKEN='test'),patch.object(app.urllib.request,'urlopen',fetch):
            result = post('sync',1)
            self.assertEqual(result['skipped'],1)
            self.assertEqual(self.request()['wines'],doc['wines'])
            ident = result['basket'][0]['id']
            app.init()
            self.assertEqual(post('sync',2),result)
            self.request(dict(doc,rev=2,basket=[]))
            self.assertEqual(len(self.request()['basket']),1)
            post('edit',3,id=ident,wine=dict(wine,quantity=2))
            post('confirm',3,409)
            saved = post('confirm',4)
            self.assertEqual(saved['wines'][-1]['quantity'],2)
            self.assertEqual(post('sync',5)['basket'],[])
            items[0]['uid']='new'
            card = post('sync',5)['basket'][0]
            post('discard',6,id=card['id'])
            self.assertEqual(post('sync',7)['basket'],[])
        post('paste',7,wine=wine)
        post('paste',8,400,wine=dict(wine,operation='remove',quantity=6))
        post('paste',8,wine=dict(wine,quantity=9999))
        post('confirm',9,400)
        self.assertEqual(self.request()['wines'],saved['wines'])
        self.assertEqual(len(self.request()['basket']),2)
        post('edit',9,id=self.request()['basket'][1]['id'],wine=dict(wine,quantity=1))
        merged = post('confirm',10)
        self.assertEqual(len(merged['wines']),41)
        self.assertEqual(merged['wines'][-1]['quantity'],6)
        self.assertEqual([(m['before'],m['after']) for m in merged['movements']],[(2,6),(0,2)])
        post('paste',11,400,wine=dict(wine,quantity=-1))
        post('paste',11,wine={'name':'Inconnu'})
        post('confirm',12,400)
        with patch.object(app,'pending_items',side_effect=OSError):
            post('sync',12,503)
        self.assertEqual(self.request()['rev'],12)
        self.request({'action':'confirm','rev':12},403,'/basket',{})

    def test_mcp_photo(self):
        from unittest.mock import patch
        w=app.read()['wines'][0]
        def command(uid, **changes):
            return dict(uid=uid,summary='CAVEEDIT1 '+json.dumps(dict(id=w['id'],changes=changes)))
        url='https://producer.example/bottle.jpg?k=123'
        photo='data:image/jpeg;base64,YQ=='
        item=command('success',photoUrl=url)
        with patch.object(app,'preview',return_value=photo) as fetch:
            self.assertEqual(app.sync_wine_updates([item,item,command('bad',photoUrl=url,notes='no'),
                command('http',photoUrl='http://localhost')]),(1,2))
            fetch.assert_called_once_with(url)
        saved=app.read()['wines'][0]
        self.assertEqual(saved['photo'],photo)
        self.assertEqual(saved['photoStatus'],'saved')
        self.assertEqual(saved['quantity'],w['quantity'])
        bad=command('fail',photoUrl=url+'4')
        with patch.object(app,'preview',side_effect=ValueError) as fetch:
            self.assertEqual(app.sync_wine_updates([bad]),(0,1))
            self.assertEqual(app.sync_wine_updates([bad,item]),(0,0))
            fetch.assert_called_once()
        wines=app.read()['wines']
        self.assertEqual(wines[0]['photo'],photo)
        attrs=next(app.messages(wines))[3]
        self.assertEqual(attrs['vins'][0]['photoStatus'],'failed')
        self.assertNotIn(url,json.dumps(attrs))
        self.assertNotIn(photo,json.dumps(attrs))

    def test_wine_metadata_updates(self):
        from unittest.mock import patch
        initial=self.request()
        target=next(w for w in initial['wines'] if w['id']=='v4')
        target['tags']=[]
        target['notes']='Note à conserver'
        self.request(initial)
        before=self.request()
        self.assertNotIn('v4',[w['id'] for w in before['pairings']['r3']])
        def edit(uid,changes,ident='v4'):
            return {'uid':uid,'summary':'CAVEEDIT1 '+json.dumps({'id':ident,'changes':changes})}
        command=edit('edit1',{'tags':['poisson','fruits de mer','poisson'],'drinkFrom':2023,'drinkTo':2029})
        invalid=[
            edit('bad-stock',{'quantity':99}),
            edit('bad-identity',{'name':'Autre vin'}),
            edit('bad-tags',{'tags':['inconnu']}),
            edit('bad-range',{'drinkFrom':2030,'drinkTo':2020}),
            edit('bad-id',{'tags':['fromage']},'absent'),
            edit('bad-date',{'drinkFrom':True}),
            edit('empty',{}),
        ]
        items=[command,command,*invalid,{'uid':'add','summary':'CAVE1 {"name":"Autre"}'}]
        with patch.object(app,'pending_items',return_value=items):
            self.assertEqual(self.request({'sync':True},path='/wine-sync'),{'updated':1,'skipped':len(invalid)})
            after=self.request()
            self.assertEqual(self.request({'sync':True},path='/wine-sync'),{'updated':0,'skipped':len(invalid)})
            self.assertEqual(self.request()['rev'],after['rev'])
            # Basket ignores edits and accepts only the new entry.
            basket=self.request({'action':'sync','rev':after['rev']},path='/basket')
            self.assertEqual((len(basket['basket']),basket['skipped']),(1,0))
        changed=next(w for w in after['wines'] if w['id']=='v4')
        self.assertEqual(changed['tags'],['poisson','fruits de mer'])
        self.assertEqual(changed['drinkTo'],2029)
        self.assertEqual(changed['notes'],'Note à conserver')
        self.assertEqual(changed['grapes'],target['grapes'])
        self.assertEqual([(w['id'],w['quantity']) for w in before['wines']],
                         [(w['id'],w['quantity']) for w in after['wines']])
        self.assertEqual(before['recipes'],after['recipes'])
        self.assertEqual([w for w in before['wines'] if w['id']!='v4'],
                         [w for w in after['wines'] if w['id']!='v4'])
        self.assertIn('v4',[w['id'] for w in after['pairings']['r3']])
        attrs=next(app.messages(after['wines']))[3]
        published=next(w for w in attrs['vins'] if w['id']=='v4')
        self.assertEqual(published['tags'],changed['tags'])
        self.assertEqual(published['drinkTo'],2029)
        self.assertNotIn('notes',published)
        self.assertNotIn('photo',published)
        app.init()
        with patch.object(app,'pending_items',return_value=[command]):
            self.assertEqual(app.sync_wine_updates(),(0,0))
        new=edit('new',{'tags':['fromage']})
        with patch.object(app,'pending_items',return_value=[new]),patch.object(app,'write',return_value=False):
            self.assertEqual(self.request({'sync':True},503,path='/wine-sync'),{})
        self.assertEqual(next(w for w in self.request()['wines'] if w['id']=='v4')['tags'],changed['tags'])
        self.request({'sync':True},403,path='/wine-sync',headers={})

    def test_wrong_mime(self):
        from cave import photos
        from unittest.mock import patch
        import io
        buf=io.BytesIO()
        photos.Image.new('RGB',(5,5)).save(buf,'JPEG')
        with patch.object(photos.socket,'getaddrinfo',return_value=[(None,None,None,None,('1.1.1.1',443))]), \
             patch.object(photos.socket,'create_connection'), patch.object(photos.ssl,'create_default_context'), \
             patch.object(photos.http.client,'HTTPSConnection') as conn:
            res=conn.return_value.getresponse.return_value.__enter__.return_value
            res.status=200
            res.headers.get_content_type.return_value='text/plain'
            res.getheader.return_value='0'
            res.read1.side_effect=[buf.getvalue(),b'',b'<html>Access denied</html>',b'']
            url='https://producer.example/photo.jpg'
            self.assertTrue(photos.preview(url).startswith('data:image/jpeg;base64,'))
            with self.assertRaises(photos.PhotoError) as err:
                photos.preview(url)
            self.assertEqual(err.exception.code,'html')

    def test_redirect_private(self):
        from cave import photos
        from unittest.mock import patch
        with patch.object(photos.socket,'getaddrinfo',side_effect=[
                [(None,None,None,None,('1.1.1.1',443))],[(None,None,None,None,('127.0.0.1',443))]]), \
             patch.object(photos.socket,'create_connection') as connect, \
             patch.object(photos.ssl,'create_default_context'), \
             patch.object(photos.http.client,'HTTPSConnection') as conn:
            res=conn.return_value.getresponse.return_value.__enter__.return_value
            res.status=302
            res.getheader.return_value='https://private.example/test'
            with self.assertRaises(ValueError):
                photos.download('https://public.example/test')
            connect.assert_called_once()

    def test_photo(self):
        from cave import photos
        from io import BytesIO
        from unittest.mock import patch
        from PIL import Image
        data = BytesIO()
        Image.new('RGBA',(480,1200)).save(data,'PNG')
        url = 'https://producer.example/photo.png'
        with patch.object(photos,'download',return_value=data.getvalue()):
            photo = self.request({'url':url},path='/preview')['photo']
        self.assertTrue(photo.startswith('data:image/jpeg;base64,'))
        for invalid in ['https://localhost/a','http://example.org','https://127.0.0.1/',
                        'https://10.0.0.1/a','https://[::1]/','https://169.254.169.254/']:
            self.request({'url':invalid},400,'/preview')
        with patch.object(photos,'download',return_value=b'<!doctype html>'):
            self.request({'url':url},400,'/preview')
        wine = dict(name='Exemple',appellation='Minervois',region='languedoc',
                    type='Rouge',year=2022,quantity=1,photoUrl=url)
        entry = self.request(dict(action='paste',wine=wine,rev=1),path='/basket')['basket'][0]
        self.assertEqual(entry['photoUrl'],url)
        self.request(dict(action='edit',wine=dict(entry,photo=photo),id=entry['id'],rev=2),path='/basket')
        self.assertEqual(len(app.read()['wines']),40)
        self.request(dict(action='confirm',rev=3),path='/basket')
        app.init()
        last = app.read()['wines'][-1]
        self.assertEqual(last['photo'],photo)
        self.assertNotIn('photoUrl',last)
        self.assertNotIn(photo,json.dumps(list(app.messages([last]))))

    def test_diagnostic(self):
        from unittest.mock import patch
        attrs = next(app.messages(app.read()['wines']))[3]
        tools = [{'name':'script__consulter_cave'}, {'name':'todo__get_items',
                 'inputSchema':{'properties':{'todo_list':{'enum':['Cave Cuisine']}}}}]
        with patch.object(app,'ha_request',side_effect=[{'state':'86','attributes':attrs},
                                                       {'result':{'tools':tools}}]) as api:
            report = self.request({'check':1},path='/diagnostic')
            self.assertIn('identique',report[2])
            self.assertIn('consulter_cave',report[3])
            self.assertIn('Cave Cuisine',report[4])
            self.assertEqual(api.call_args.args[1]['method'],'tools/list')
        with patch.object(app,'ha_request',side_effect=OSError):
            self.assertIn('inaccessible',app.diagnostics()[1])
        self.assertEqual(app.read()['rev'],1)

if __name__=='__main__':unittest.main()
