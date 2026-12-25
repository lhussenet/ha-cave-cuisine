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
              apero='apéritif', epice='plats épicés', dessert='desserts')
LABELS['fruits de mer'] = 'fruits de mer'
PROTEINS = set('boeuf veau agneau canard volaille poisson'.split()) | {'fruits de mer'}

def fold(value):
    return ' '.join(unicodedata.normalize('NFKD', value.casefold().replace('œ','oe').replace('‑','-'))
                    .encode('ascii','ignore').decode().split())

COURSES = {'entree': 'Entrée', 'plat': 'Plat', 'dessert': 'Dessert'}


def recipe_course(recipe):
    """Classify older recipes without rewriting the household's data."""
    if 'course' in recipe:
        return recipe['course']
    name = fold(recipe['name'])
    if 'dessert' in recipe['tags'] or re.search(
            r'\b(desserts?|tiramisu|clafoutis|panna cotta|creme brulee|creme caramel|'
            r'flan (?:patissier|parisien|au caramel|a la vanille)|gateau au chocolat|'
            r'mousse au chocolat|fondant au chocolat|brownies?|cheesecake|profiteroles?|'
            r'fondant au caramel|moelleux au chocolat|creme anglaise|paris.brest|'
            r'riz au lait|macarons?|mille.feuille|fraisier|pavlova|tarte au sucre|'
            r'sorbets?|glaces? (?:au|a la|aux)|salade de fruits|ile flottante|'
            r'tartes? tatin|(?:tarte(?:lette)?s?|gateaux?|crumble|mousse|crepes?) '
            r'.*(?:pommes?|poires?|fraises?|framboises?|fruits|citron|chocolat|sucre|vanille))\b', name):
        return 'dessert'
    if re.match(r'(?:entree|salade|veloute|soupe|gaspacho|terrine|verrines?|'
                r'carpaccio|saint.jacques|foie gras|huitres|bruschetta)\b', name):
        return 'entree'
    return 'plat'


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
    if 'course' in obj:
        course = fold(obj['course']) if isinstance(obj['course'],str) else ''
        if course not in COURSES:
            raise ValueError()
        recipe['course'] = course
    tags = obj.get('tags',[])
    if tags==[] and recipe.get('course')=='dessert':
        tags = ['dessert']
    if not isinstance(tags,list) or not tags or not all(t in LABELS for t in tags):
        raise ValueError()
    recipe['tags'] = list(dict.fromkeys(tags))
    if recipe_course(recipe)=='dessert':
        recipe['tags'] = ['dessert']
    elif 'dessert' in tags:
        raise ValueError()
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

def dessert_pairing(wine, chocolate):
    # Neither a fruity aroma nor a grape variety establishes sweetness.
    style = fold(wine['appellation']+' '+wine['name'])
    explicit = 'dessert' in wine['tags']
    if not re.search(r'\b(?:sec|brut|extra.dry|dry|zero dosage)\b',style):
        if re.search(r'\b(?:banyuls|maury|porto|rivesaltes grenat)\b',style):
            if chocolate and wine['type']=='Rouge':
                return 16, 'La douceur et les notes de fruits noirs accompagnent le chocolat.'
            return 7, 'La douceur de ce vin accompagne les desserts riches.'
        if re.search(r'\b(?:sauternes|barsac|monbazillac|coteaux du layon|bonnezeaux|'
                     r'quarts de chaume|vendanges tardives|liquoreux|moelleux|doux|'
                     r'muscat de (?:beaumes|rivesaltes|frontignan|lunel|mireval))\b',style):
            return 12, 'La douceur du vin équilibre le sucre du dessert.'
    if explicit:
        return 10, 'La fiche de ce vin recommande un accord avec les desserts.'
    if not chocolate and re.search(r'\bdemi[ -]?sec\b',style):
        return 5, 'À essayer si le dessert est peu sucré, pour préserver la fraîcheur du demi-sec.'
    return None


def recipe_matches(recipe, wines):
    course = recipe_course(recipe)
    tags = [t for t in recipe['tags'] if t!='dessert' and t in LABELS]
    main = next((t for t in tags if t in PROTEINS),None)
    title = fold(recipe['name'])
    dish = title+' '+fold(recipe.get('ingredients',''))
    chocolate = bool(re.search(r'chocolat|cacao|brownie',dish))
    if course!='dessert':
        rules = sorted(STYLES,key=lambda rule:not re.search(rule[0],title))
    year = date.today().year
    ranked = []
    compatible = []
    for wine in wines:
        if course=='dessert':
            match = dessert_pairing(wine,chocolate)
            if not match:
                continue
            score,reason = match
        else:
            common = [t for t in tags if t in wine['tags']]
            if not common or (main and main not in common):
                continue
            style = fold(wine['appellation']+' '+str(wine.get('grapes','')))
            score = 4*len(common)
            reason = 'Accord de la fiche avec '+', '.join(LABELS[t] for t in common)+'.'
            for food,profile,why in rules:
                if re.search(food,dish) and re.search(profile,style):
                    score += 12 if re.search(food,title) else 5
                    reason = why
                    break
            if wine['type']=='Rouge' and main in ('boeuf','agneau','canard'):
                score += 2
            if wine['type']=='Blanc' and main in ('poisson','fruits de mer'):
                score += 2
        compatible.append(wine['id'])
        if wine['quantity']<=0:
            continue
        start,end = wine.get('drinkFrom'),wine.get('drinkTo')
        if type(start) is int and type(end) is int:
            if start<=year<=end:
                score += 3
            else:
                score -= 4
                reason += ' Hors période indicative de dégustation.'
        detail = {k:wine[k] for k in ('id','name','appellation','type','year','quantity')}
        ranked.append((-score,wine['appellation'],wine['id'],dict(detail,raison=reason)))
    return dict(course=course,wines=compatible), [entry[-1] for entry in sorted(ranked)[:3]]


def recipe_info(doc):
    menu, picks = {}, {}
    for recipe in doc['recipes']:
        key = recipe['id']
        menu[key], picks[key] = recipe_matches(recipe,doc['wines'])
    return dict(menu=menu,pairings=picks)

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
        menu,picks = recipe_matches(r,doc['wines'])
        course = menu['course']
        entries.append(dict(categorie=COURSES[course],id=r['id'],nom=r['name'],personnes=r.get('servings',4),
                            preparation_min=r.get('prep',0),cuisson_min=r.get('cook',0),
                            ingredients=r['ingredients'],etapes=steps,
                            tags=['dessert'] if course=='dessert' else r['tags'],hasPhoto=bool(r.get('photo')),
                            photoStatus=r.get('photoStatus',''),photoError=r.get('photoError',''),photoRequest=r.get('photoRequest',''),
                            accords=picks))
    return key,config,len(entries),{'recettes':entries}
