"""Validate additive recipe imports and compute pairings for both MQTT and the UI."""
from datetime import date
import json
import re
import unicodedata
import uuid
import hashlib

if __package__:
    from .photos import preview
else:
    from photos import preview

PREFIXES = ('RECETTE1 ', 'RECETTEEDIT1 ')

def photo_url(obj):
    url = obj.get('photoUrl')
    if not isinstance(url,str) or not re.fullmatch(r'https://[!-~]{1,2040}',url):
        raise ValueError()
    return url


LABELS = dict(boeuf='bœuf', veau='veau', agneau='agneau', canard='canard',
              volaille='volaille', poisson='poisson', fromage='fromages',
              champignon='champignons', charcuterie='charcuterie',
              apero='apéritif', epice='plats épicés')
LABELS['fruits de mer'] = 'fruits de mer'
PROTEINS = set('boeuf veau agneau canard volaille poisson'.split()) | {'fruits de mer'}

def fold(value):
    return ' '.join(unicodedata.normalize('NFKD', value.casefold().replace('œ','oe'))
                    .encode('ascii','ignore').decode().split())

def parse_recipe(summary):
    if len(summary)>16000:
        raise ValueError()
    obj = json.loads(summary.removeprefix('RECETTE1 '))
    if not isinstance(obj,dict) or obj.get('operation','add')!='add':
        raise ValueError()
    recipe = dict(id=uuid.uuid4().hex,photo='')
    for key,limit in [('name',160),('ingredients',5000),('steps',9000)]:
        v = obj[key]
        if not isinstance(v,str) or not v.strip() or len(v)>limit:
            raise ValueError()
        recipe[key] = v.strip()
    for key,low,high in [('prep',0,1440),('cook',0,1440),('servings',1,100)]:
        if type(obj[key]) is not int or not low<=obj[key]<=high:
            raise ValueError()
        recipe[key] = obj[key]
    tags = obj['tags']
    if not isinstance(tags,list) or not tags or not all(t in LABELS for t in tags):
        raise ValueError()
    recipe['tags'] = list(dict.fromkeys(tags))
    recipe["photoUrl"] = photo_url(obj)
    return recipe

def import_recipes(doc, items):
    seen = set(doc.get('seen',[]))
    names = {fold(r['name']) for r in doc['recipes']}
    added = skipped = 0
    for item in items:
        try:
            uid,summary = item['uid'],item['summary'].strip()
            if not summary.startswith(PREFIXES) or not uid or uid in seen:
                continue
            editing = summary.startswith('RECETTEEDIT1 ')
            if editing:
                obj = json.loads(summary.removeprefix('RECETTEEDIT1 '))
                if not isinstance(obj,dict) or set(obj)!={'id','photoUrl'}:
                    raise ValueError()
                recipe = next((r for r in doc['recipes'] if r['id']==obj['id']),None)
                if recipe is None:
                    raise ValueError()
                url = photo_url(obj)
            else:
                recipe = parse_recipe(summary)
                name = fold(recipe['name'])
                if not name or name in names:
                    raise ValueError()
                url = recipe.pop('photoUrl')
            seen.add(uid)
            recipe['photoRequest'] = hashlib.sha256(url.encode()).hexdigest()[:16]
            try:
                recipe['photo'] = preview(url)
            except ValueError as exc:
                recipe['photoError'] = getattr(exc,'code','invalid')
                recipe['photoStatus'] = 'failed'
                print('Photo recette inaccessible, commande ignorée',recipe['photoError'],flush=True)
                skipped += 1
                continue
            recipe.pop('photoError',None)
            recipe['photoStatus'] = 'saved'
            if not editing:
                names.add(name)
                doc['recipes'].append(recipe)
                added += 1
        except (ValueError,TypeError,KeyError,AttributeError,RecursionError):
            skipped += 1
    if seen != set(doc.get('seen',[])):
        doc['seen'] = sorted(seen)
    return added, skipped

# Dish cues, matching wine styles, and a short explanation of the pairing.
STYLES = [
    ('bourguignon','pommard|gevrey|pinot noir','Le pinot noir accompagne la sauce au vin et les champignons.'),
    ('osso buco|gremolata','chinon|saumur|morgon|fleurie','Un rouge souple et frais pour le veau et la tomate.'),
    ('cassoulet','minervois|cahors|madiran|corbieres','La structure du rouge équilibre le confit et la saucisse.'),
    ('saumon|asperge|citron','sancerre|riesling|sauvignon|chablis','La fraîcheur du blanc répond aux notes végétales ou citronnées.'),
    ('saint.jacques|poireau','meursault|pouilly.fuisse|blanc de blancs|chablis','La finesse du chardonnay préserve la délicatesse du plat.'),
    ('poulet|volaille','pouilly.fuisse|meursault|arbois chardonnay','La rondeur du chardonnay accompagne la chair de la volaille.'),
    ('magret|fruits rouges','pinot noir|morgon|patrimonio','Le fruit du rouge souligne le magret sans masquer la sauce.'),
    ('risotto|champignon|cepe|morille','arbois|gevrey|hautes.cotes|pessac','Un profil qui accompagne les notes de sous-bois.'),
    ('agneau|romarin','gigondas|pic saint.loup|bandol|syrah','Les notes épicées du rouge prolongent les saveurs rôties.'),
    ('curry|gingembre|piment|munster','gewurztraminer|jurancon','Un blanc aromatique face aux saveurs puissantes.'),
    ('comte|fromages','arbois|vouvray|riesling','Un blanc qui rafraîchit le palais entre deux bouchées.'),
]

def pairings(recipe, wines):
    tags = recipe['tags']
    main = next((t for t in tags if t in PROTEINS),None)
    dish = fold(recipe['name']+' '+recipe.get('ingredients',''))
    year = date.today().year
    ranked = []
    for wine in wines:
        common = [t for t in tags if t in wine['tags'] and t in LABELS]
        if wine['quantity']<=0 or not common or (main and main not in common):
            continue
        style = fold(wine['appellation']+' '+str(wine.get('grapes','')))
        score = 4*len(common)
        reason = 'Accord de la fiche avec '+', '.join(LABELS[t] for t in common)+'.'
        for food,profile,why in sorted(STYLES,key=lambda rule:not re.search(rule[0],fold(recipe['name']))):
            if re.search(food,dish) and re.search(profile,style):
                score += 12 if re.search(food,fold(recipe['name'])) else 5
                reason = why
                break
        start,end = wine.get('drinkFrom'),wine.get('drinkTo')
        if type(start) is int and type(end) is int:
            if start<=year<=end:
                score += 3
            else:
                score -= 4
                reason += ' Hors période indicative de dégustation.'
        if wine['type']=='Rouge' and main in ('boeuf','agneau','canard'):
            score += 2
        if wine['type']=='Blanc' and main in ('poisson','fruits de mer'):
            score += 2
        detail = {k:wine[k] for k in ('id','name','appellation','type','year','quantity')}
        ranked.append((-score,wine['appellation'],wine['id'],dict(detail,raison=reason)))
    return [entry[-1] for entry in sorted(ranked)[:3]]

def recommendations(doc):
    return {r['id']:pairings(r,doc['wines']) for r in doc['recipes']}

def recipe_sensor(doc):
    key = 'recettes'
    topic = 'cave_cuisine/recettes'
    config = dict(name='Recettes',unique_id='cave_cuisine_recettes',
                  default_entity_id='sensor.cave_cuisine_recettes',icon='mdi:book-open-page-variant',
                  device={'identifiers':['cave_cuisine'],'name':'Cave & Cuisine'},
                  availability_topic='cave_cuisine/status',state_topic=topic+'/state',
                  json_attributes_topic=topic+'/details')
    entries = []
    for r in doc['recipes']:
        # Publish only text. Step images belong in the private SQLite collection.
        steps = r['steps']
        if isinstance(steps,list):
            steps = '\n'.join(step['text'] for step in steps)
        entries.append(dict(id=r['id'],nom=r['name'],personnes=r.get('servings',4),
                            preparation_min=r.get('prep',0),cuisson_min=r.get('cook',0),
                            ingredients=r['ingredients'],etapes=steps,
                            tags=r['tags'],hasPhoto=bool(r.get('photo')),
                            photoStatus=r.get('photoStatus',''),photoError=r.get('photoError',''),photoRequest=r.get('photoRequest',''),
                            accords=pairings(r,doc['wines'])))
    return key,config,len(entries),{'recettes':entries}
