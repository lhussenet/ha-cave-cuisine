import os,tempfile,threading,json,http.client,unittest
from cave import server as app
from pathlib import Path

class TestCave(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        app.DATA=Path(tmp.name)
        app.DB=app.DATA/'db'
        app.init()
        class Local(app.Handler):
            trusted='127.0.0.1'
        self.server=app.ThreadingHTTPServer(('127.0.0.1',0),Local)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        threading.Thread(target=self.server.serve_forever,daemon=True).start()

    def request(self,doc=None,status=200,path='/api',headers={'X-Cave':'1'}):
        c=http.client.HTTPConnection(*self.server.server_address,timeout=3)
        c.request('POST' if doc else 'GET',path,json.dumps(doc) if doc else None,headers)
        r=c.getresponse()
        self.assertEqual(status,r.status)
        body=r.read()
        c.close()
        if path=='/api': return json.loads(body)
    def test_inventory(self):
        d=self.request()
        self.assertEqual((40,8),(len(d['wines']),len(d['recipes'])))
        def counts():
            stock=list(app.messages(self.request()['wines']))
            self.assertEqual(41,len(stock))
            return stock[0][2],sum(w['quantity'] for w in stock[0][3]['vins'] if w['region']=='bourgogne'),stock[7][2]
        self.assertEqual(counts(),(86,13,3))
        d['wines'][6]['quantity']-=1
        self.request(d)
        app.init()
        self.assertEqual(counts(),(85,12,2))
        self.request(d,409)
        d['wines'][6]['quantity']=-1
        self.request(d,400)
        self.request(d,403,headers={})
        for path in ['/','/app.js','/cave-card.js','/recipes.jpg']: self.request(path=path)
        self.request(path='/../server.py',status=404)
if __name__=='__main__':unittest.main()
