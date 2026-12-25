from fixture import collection
import json
import unittest
from unittest.mock import patch
from cave import server, cookbook

class Recipes(unittest.TestCase):
    def setUp(self):
        self.doc=collection()
        mocked=patch.object(cookbook,'preview',return_value='data:image/jpeg;base64,YQ==')
        self.fetch=mocked.start()
        self.addCleanup(mocked.stop)
        self.raw=dict(photoUrl='https://example.org/plat.jpg',name='Canard aux figues',prep=10,cook=30,servings=4,
                      ingredients='2 magrets\n4 figues',steps='Préparer\nCuire',tags=['canard'])
        self.item={'uid':'test','summary':'RECETTE1 '+json.dumps(self.raw)}

    def test_import(self):
        initial=json.dumps(self.doc['wines'])
        self.assertEqual(cookbook.import_recipes(self.doc,[self.item,self.item]),(1,0))
        self.assertEqual(cookbook.import_recipes(self.doc,[dict(self.item,uid='2')]),(0,1))
        self.assertEqual(self.doc['recipes'][-1]['steps'],self.raw['steps'])
        self.assertEqual(json.dumps(self.doc['wines']),initial)
        for obj in [dict(self.raw,operation='delete'),dict(self.raw,prep=-1),dict(self.raw,tags=['bad']),{}]:
            with self.assertRaises((KeyError,ValueError)):
                cookbook.parse_recipe('RECETTE1 '+json.dumps(obj))

    def test_sync(self):
        with patch.object(server,'pending_items',return_value=[self.item]),patch.object(server,'read',return_value=self.doc),patch.object(server,'write',return_value=True) as write:
            self.assertEqual(server.sync_recipes(),(1,0))
            self.assertEqual(server.sync_recipes(),(0,0))
            write.assert_called_once()

    def test_photo(self):
        for url in ['',None,'http://example.org']:
            with self.assertRaises(ValueError):
                cookbook.parse_recipe('RECETTE1 '+json.dumps(dict(self.raw,photoUrl=url)))
        self.fetch.side_effect=ValueError
        self.assertEqual(cookbook.import_recipes(self.doc,[self.item]),(0,1))
        self.assertEqual(len(self.doc['recipes']),8)
        self.fetch.side_effect=None
        cookbook.import_recipes(self.doc,[dict(self.item,uid='retry')])
        recipe=self.doc['recipes'][-1]
        self.assertEqual(recipe['photo'],self.fetch.return_value)
        edit=dict(uid='edit',summary='RECETTEEDIT1 '+json.dumps(dict(id=recipe['id'],photoUrl=self.raw['photoUrl'])))
        self.fetch.side_effect=ValueError
        with patch.object(server,'read',return_value=self.doc),patch.object(server,'write',return_value=True) as write:
            server.sync_recipes([edit])
            server.sync_recipes([edit])
            write.assert_called_once()
        self.assertEqual(recipe['photo'],self.fetch.return_value)
        self.assertEqual(recipe['photoStatus'],'failed')
        self.fetch.side_effect=None
        self.fetch.return_value='data:image/jpeg;base64,Yg=='
        cookbook.import_recipes(self.doc,[dict(edit,uid='edit2')])
        self.assertEqual(recipe['photo'],self.fetch.return_value)
        self.assertEqual(len(self.doc['recipes']),9)

    def test_categories(self):
        for title,expected in [('Velouté aux champignons','entree'),('Salade de fruits','dessert'),
                               ('Flan pâtissier','dessert'),('Flan de courgettes','plat'),
                               ('Magret aux fruits rouges','plat'),('Saumon au citron','plat')]:
            self.assertEqual(cookbook.recipe_course(dict(name=title,tags=[])),expected)
        def parse(**fields):
            return cookbook.parse_recipe('RECETTE1 '+json.dumps(dict(self.raw,**fields)))
        self.assertEqual(parse(course='Entrée')['course'],'entree')
        self.assertEqual(parse(course='dessert',tags=[])['tags'],['dessert'])
        self.assertEqual(cookbook.recipe_course(parse(tags=['dessert'])),'dessert')
        self.assertEqual(cookbook.recipe_course(parse(course='plat',name='Salade')),'plat')
        with self.assertRaises(ValueError):
            parse(course='invalide')

    def test_sweet_matches(self):
        def wine(key,style,tags=None,quantity=1):
            return dict(id=key,name=key,appellation=style,tags=tags or [],quantity=quantity,
                        type='Rouge' if key=='rouge' else 'Blanc',year=2020)
        wines=[wine('sec','Jurançon sec',['epice']),wine('brut','Champagne brut',['epice']),
               wine('demi','Vouvray demi-sec'),wine('doux','Sauternes',quantity=0),
               wine('choix','Alsace',['dessert']),wine('rouge','Banyuls')]
        recipe=dict(id='r',name='Tarte au citron',ingredients='Citron',steps='Cuire',tags=['epice'])
        doc=dict(recipes=[recipe],wines=wines)
        info=cookbook.recipe_info(doc)
        self.assertEqual(info['menu']['r'],dict(course='dessert',wines=['demi','doux','choix','rouge']))
        sensor=cookbook.recipe_sensor(doc)[3]['recettes'][0]
        self.assertEqual(sensor['categorie'],'Dessert')
        self.assertEqual(sensor['tags'],['dessert'])
        self.assertEqual(recipe['tags'],['epice'])
        self.assertEqual(info['pairings']['r'],sensor['accords'])
        self.assertEqual({w['id'] for w in sensor['accords']},{'demi','choix','rouge'})
        recipe.update(name='Mousse au chocolat',ingredients='Chocolat noir')
        picks=cookbook.recipe_info(doc)['pairings']['r']
        self.assertEqual([w['id'] for w in picks],['rouge','choix'])
        self.assertIn('chocolat',picks[0]['raison'])
        doc['wines']=wines[:2]
        self.assertFalse(cookbook.recipe_info(doc)['pairings']['r'])

    def test_inventory(self):
        key,cfg,count,attrs=cookbook.recipe_sensor(self.doc)
        self.assertEqual((key,count),('recettes',8))
        self.assertTrue(all('photo' not in r for r in attrs['recettes']))
        for r in attrs['recettes']:
            self.assertEqual(len(r['accords']),3)
            self.assertTrue(all(w['quantity']>0 and w['raison'] for w in r['accords']))
        first=attrs['recettes'][0]['accords'][0]['id']
        for w in self.doc['wines']:
            w['quantity']=0 if w['id']==first else w['quantity']
        self.assertNotIn(first,[w['id'] for w in cookbook.recipe_info(self.doc)['pairings']['r1']])
        self.doc['wines']=[]
        self.assertEqual(cookbook.recipe_info(self.doc)['pairings']['r1'],[])
