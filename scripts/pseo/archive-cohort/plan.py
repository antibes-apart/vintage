"""Private Batch 05 additive evidence registry and reason ledger. No site or DB writes."""
import argparse,json,re,sqlite3
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
parser=argparse.ArgumentParser()
parser.add_argument('--base',type=Path,default=(HERE.parent/'archive-preview' if (HERE.parent/'archive-preview').is_dir() else ROOT/'batch04/src'))
parser.add_argument('--out',type=Path,default=ROOT/'batch05/private')
args=parser.parse_args()
base=args.base
read=lambda p: json.loads(p.read_text())
registry=read(base/'reviewed-evidence.json')
families=read(base/'families.json')
existing={x['id']:x for x in registry['objects']}
guide='/fr/guides/'
reg={
 'la-mama':('model','La Mama'),'coquelle':('model','La Coquelle'),
 'le-creuset':('maker','Le Creuset'),'designer-model-compare':('intent','Comparer deux lignes de design'),
 'cousances':('maker','Cousances'),'cousances-size24':('intent','Lire le numéro 24'),
 'staub':('maker','Staub'),'staub-warmer-reference':('intent','Chauffe-plats à bougie Staub'),
 'dehillerin-mark-reference':('intent','Marque E. Dehillerin'),
 'lining-comparison-sample':('intent','Exemples au revêtement documenté'),
 'lecellier-mark-reference':('intent','Lire L. Lecellier et Cuivralec'),
 'owner-archive-refs-phase2':('collection','Archives déjà documentées')
}
for e,(k,l) in reg.items():
 if not any(x['id']==e for x in registry['entities']): registry['entities'].append({'id':e,'kind':k,'label':l})
def obj(i,slug,label,ids,facts,alt,prefix='items',photo='cover.jpg'):
 registry['objects'].append(dict(id=i,label=label,entityIds=ids,
  sourcePath='/fr/collection/'+slug+'.html',
  photo={'path':f'/{prefix}/{slug}/{photo}','purpose':'overview','alt':alt},facts=facts))
obj('lecreuset-la-mama-20','vintage-le-creuset-la-mama-cocotte-by-enzo-mari-si','Cocotte La Mama, format 20',
    ['le-creuset','la-mama','designer-model-compare'],
    [['Silhouette','Corps arrondi et poignées latérales pleines sur cet exemplaire.'],
     ['Identification','La fiche rapproche cette pièce de la ligne La Mama ; les poignées, le profil et les marques restent à contrôler sur une autre cocotte.']],
    'Cocotte La Mama au corps arrondi et deux poignées pleines')
obj('lecreuset-coquelle-jade','raymond-loewy-la-coquelle-cocotte-le-creuset-ename','Cocotte La Coquelle jade',
    ['le-creuset','coquelle','designer-model-compare'],
    [['Silhouette','Corps aux angles arrondis, anses en aile et prise ovale creuse sur le couvercle.'],
     ['Identification','La fiche associe cette forme à La Coquelle. La couleur seule ne distingue pas la ligne.']],
    'Cocotte La Coquelle jade; corps arrondi aux angles et anses saillantes','selection')
obj('cousances-round-24-a','cousances-cast-iron-dutch-oven-no-24-made-in-franc','Cocotte Cousances ronde, n° 24',
    ['cousances','cousances-size24'],
    [['Point de départ','La fiche identifie un n° 24. Mesurer l’ouverture et l’assise si le but est de remplacer un couvercle.']],
    'Cocotte ronde Cousances avec couvercle')
obj('cousances-round-24-b','vintage-cousances-cast-iron-dutch-oven-no-24-rare-','Autre cocotte Cousances, n° 24',
    ['cousances','cousances-size24'],
    [['Point de départ','Cette seconde fiche annonce aussi un n° 24. Le numéro identique ne garantit pas des couvercles interchangeables.']],
    'Autre cocotte Cousances n° 24, avec deux poignées latérales')
obj('staub-warmer-tableside','staub-cast-iron-tealight-food-warmer-vintage-19701','Chauffe-plat en fonte Staub',
    ['staub','staub-warmer-reference'],
    [['Fonction documentée','La fiche indique des bougies chauffe-plat placées sous le support. Ne pas traiter ce support comme un brûleur à fondue.']],
    'Chauffe-plat en fonte Staub, support ouvert pour bougies')
obj('staub-warmer-three','staub-cast-iron-tealight-holder-plate-warmer-rare','Support Staub à trois bougies',
    ['staub','staub-warmer-reference'],
    [['Logements','La fiche décrit trois emplacements pour bougies chauffe-plat. Compter les logements sur la pièce comparée.']],
    'Support en fonte Staub pour bougies chauffe-plat')
obj('copper-origin-only','vintage-copper-pan-made-in-france-brass-handle-pro','Poêle en cuivre, marquage d’origine',
    ['copper','dehillerin-mark-reference','lecellier-mark-reference'],
    [['Inscription','La fiche signale « Made in France ». La mention du pays ne révèle pas à elle seule l’atelier.']],
    'Poêle en cuivre française, manche long')
s=next(x for x in registry['objects'] if 'e-dehillerin-copper-saute-pan-' in x['sourcePath'])
s['entityIds'].extend(['dehillerin-mark-reference','lining-comparison-sample'])
s['facts'].append(['Attribution de la fiche','Cette sauteuse est documentée par Cook & Collect comme une pièce E. Dehillerin. Demander une photo de la marque séparément du revêtement.'])
s=next(x for x in registry['objects'] if 'l-lecellier-cuivralec-graduated-' in x['sourcePath'])
s['entityIds'].extend(['lecellier-mark-reference','lining-comparison-sample'])
s['facts'].append(['Nom de maison et gamme','La fiche associe le nom L. Lecellier au nom Cuivralec sur cet ensemble. Ne pas traiter le nom de gamme comme un fabricant différent.'])
registry['objects'].append(dict(id='cousances-set-archive',label='Série Cousances de cinq casseroles',entityIds=['cousances','owner-archive-refs-phase2'],
 sourcePath='/fr/archive/cousances-set-of-five-shaded-red-enamelled-saucepans-2d330f.html',
 photo={'path':'https://images.cookandcollect.eu/archive/cousances-set-of-five-shaded-red-enamelled-saucepans-2d330f/1-07566822-1600.jpg','purpose':'overview',
        'alt':'Cinq casseroles Cousances émaillées rouges avec manche en bois','variant':'https://images.cookandcollect.eu/archive/cousances-set-of-five-shaded-red-enamelled-saucepans-2d330f/1-f06b1a55-800.jpg'},
 facts=[['Marques','La fiche d’archive documente plusieurs numéros portés par le corps, dont 16, 18 et 20.'],
        ['Comparaison','Un numéro sur une casserole ne désigne pas nécessairement la même cote sur une cocotte. Identifier le type et l’axe à mesurer avant de comparer.']]))
def family(i,k,entity,owner,title,description,rule=None):
 f={'id':i,'kind':k,'locale':'fr','pathPrefix':'/fr/guides/preview-'+i,'requiredEntityIds':[entity],
     'minObjects':1 if k=='archive-object' else 2,'title':title,'description':description}
 if owner:f['ownerPath']=guide+owner+'.html'
 if rule:f['archiveRule']={'where':rule,'minimumLots':1}
 families.append(f)
family('design-comparison','identification','designer-model-compare','vintage-le-creuset','La Mama ou La Coquelle : comparer les formes',
       'Comparer corps, anses et prise de couvercle sans attribuer une cocotte d’après la couleur seule.',
       {'model_collection':['la-mama','coquelle']})
family('cousances-24-number','identification','cousances-size24','cocotte-cousances-24-dimensions','Cousances n° 24 : vérifier avant de remplacer un couvercle',
       'Comparer les deux exemples documentés, puis mesurer l’ouverture et l’assise de la pièce à équiper.',
       {'manufacturer':['cousances'],'category':['cocotte-dutch-oven']})
family('staub-candle-warmers','entity','staub-warmer-reference','european-enamelled-cast-iron-makers','Reconnaître un chauffe-plat Staub à bougies',
       'Distinguer le support chauffant du dessous-de-plat et du brûleur à fondue, à partir de deux pièces documentées.',
       {'manufacturer':['staub'],'category':['food-warmer']})
family('dehillerin-mark','attribute','dehillerin-mark-reference','e-dehillerin-copper-cookware','Cuivre : distinguer une signature E. Dehillerin et une mention d’origine',
       'Deux exemples permettent de séparer la marque de la maison et le simple pays de fabrication.',
       {'manufacturer':['e-dehillerin'],'material':['copper']})
family('lecellier-roles','attribute','lecellier-mark-reference','lecellier-cuivralec','L. Lecellier et Cuivralec : reconnaître deux mentions liées',
       'Comparer les marques du lot documenté avec un cuivre identifiable seulement par son pays.',
       {'manufacturer':['lecellier','l-lecellier','cuivralec'],'material':['copper']})
family('cousances-owned-archive','archive-object','owner-archive-refs-phase2',None,'Fiche d’archive : {entity}',
       'Cinq casseroles documentées, à consulter comme références de marquage et non comme stock.')
for f in families:
 if f['id']=='lining-module':f['requiredEntityIds'].append('lining-comparison-sample')
 if f['id'] in {'dehillerin-mark','lecellier-roles'}:f['archiveRule']['firstPartyFallback']=f['requiredEntityIds']
dest=args.out
dest.mkdir(parents=True,exist_ok=True)
for n,v in [('registry.json',registry),('families.json',families)]:
 (dest/n).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
