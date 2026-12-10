import argparse,collections,json,re,sqlite3,statistics,unicodedata,zipfile
from itertools import combinations
from pathlib import Path
C=collections.Counter
def norm(s):
 return ' '.join(''.join(c for c in unicodedata.normalize('NFKD',s or '') if not unicodedata.combining(c)).casefold().replace('œ','oe').split())
def vocab(spec):
 return {a:re.compile(r'(?<!\w)(?:'+p+r')(?!\w)') for a,p in (s.split('=',1) for s in spec.strip().split('\n'))}
brand=vocab(r'''
Le Creuset=le creuset
Cousances=couss?ances?
Staub=staub
Nomar=nomar
Fontignac=fontignac
Mauviel=mauviel
E. Dehillerin=(?:e\.? )?dehillerin
Gaillard=gaillard
Cuivralec=cuivralec
Le Cellier=le cellier
Lecellier=lecellier
Les Métaux Ouvrés=les metaux ouvres
Villedieu=villedieu
Alessi / Alfra=alessi|alfra
Émile Henry=emile henry
Invicta=invicta
Chasseur=chasseur
Descoware=descoware
FE Belgium=fe belgium|fonderie.em[a-z]+rie st.trond
DRU=dru|diepenbrock.{0,6}reigers
Peugeot=peugeot
Christofle=christofle
Couzon=couzon
Guy Degrenne=guy degrenne
Letang Rémy=letang remy|remy letang
Longwy=longwy
Gien=gien
Sarreguemines=sarreguemines
Laguiole Arbalète=laguiole arbalete|coutellerie laguiole
Bouillet Bourdelle=bouillet bourdelle
Duralex=duralex
Meissen=meissen
Herend=herend
Amefa=amefa
Villeroy & Boch=villeroy\s*(?:&|and|et)\s*boch
Tournus=tournus
Chomette=chomette
Morsø=morso|morsø
J&G Meakin=j\.?\s*&\s*g\.?\s*meakin
Argit=argit
George Fischer=george fischer
Devaux=devaux
VEMI=vemi
Sartori=sartori
Cuisine Royale=cuisine royale
Lallier=lallier
Saint Jean l’Aigle=saint jean l.aigle
Tropico Diffusion=tropico diffusion
''')
houses=vocab(r'''
Veuve Clicquot=veuve clicquot
Laurent-Perrier=laurent[ -]perri?er
Moët & Chandon=moet(?:\s*(?:&|and|et)\s*)chandon
Pommery=pommery
Taittinger=taittinger
Perrier-Jouët=perrier[ -]jouet
Mumm=(?:g[. ]+h[. ]+)?mumm
Ruinart=ruinart
Piper-Heidsieck=piper[ -]heidsieck
Nicolas Feuillatte=nich?olas feuillatte
Billecart-Salmon=billecart[ -]salmon
Bollinger=bollinger
Lanson=lanson
Krug=krug
Deutz=deutz
''')
models=vocab(r'''
La Mama=la ma[mn]a
Coquelle=coquelles?
Doufeu=doufeu
Harmonic=harmonic|6420
Belle Époque=belle[ -]epoque
Futura=futura
Grilladou=grilladou
Automijoteur=auto[ -]?mijoteur|gussbrater
Pulcina=pulcina
Fleurette=fleurette
Kyoto=kyoto
Paon=paon
Denver=denver
Screwpull=screwpull
Lausanne=lausanne
Holland=holland series
Colorama=colorama
Tatin=tatins?
''')
designers=vocab(r'''
Enzo Mari=enzo mari
Raymond Loewy=raymond loewy
Jean-Louis Barrault=jean[ -]louis barrault
Michele De Lucchi=mich?e[ll]+e de lucchi
Kristiina Lassus=kristiina lassus
Paul Bocuse (attribution/association lead only)=paul bocuse
''')
types=vocab(r'''
Fondue=fondue|caquelons?|bourguignonne|chocoladefondue
Champagne / wine cooler=champagne (?:bucket|cooler)|seau(?:x)? (?:a|de|pour) champagne|champagne[ -]?koeler|champagnerkuhler|secchiello(?: da| per)? champagne|wine (?:cooler|bucket)|seau a vin
Ice bucket=ice buckets?|seau(?:x)? a glace|ijsemmer|eiseimer
Food warmer=chauffe[ -]?plats?|food warmers?|table stove|tafelstoof|schotelwarmer|rechaud|hot plate
Trivet=trivets?|dessous de plat
Cocotte / Dutch oven=casserole dishe?s?|casserole(?:\s*\(\d+\))?$|braadpan(?:nen)?|dutch ovens?|cocottes?|daubieres?|roasters?
Saucepan=saucepans?|casseroles?(?: en cuivre| gradu[ée]es?)|sauteuses?|saucieres?
Grill / grill plate=grilladou|grill pans?|griddles?|placa.gratar|rare grill|grill(?:ing)? (?:plate|platter)|plaque(?: de cuisson)? striee
Frying pan / skillet=frying pans?|skillets?|poeles?|crepieres?|crepes.hersteller|saute pans?
Baking dish=baking dishe?s?|gratin dishes|oven dish(?:es)?|plats? (?:a|au|de) (?:four|gratin)|pannen oven|oven pannen
Cookware set=cooking pot sets?|cookware sets?|sets? de (?:casseroles|cocottes|poeles)
Kettle / teapot=kettles?|teapots?|bouilloires?|theieres?
Coffee & tea service=(?:coffee(?: and tea)?|tea) (?:services?|sets?|pots?)|cafe(?:tiere)?|cafetiere|espresso makers?
Plate / tableware=plates?|charger plates?|tureen|table services?|bowls?|cup and saucer|oyster sets?|assiettes?|escargot dishes?
Serving dish / tray=serving (?:plate|dish|tray)|fruit baskets?|plateaux?|corbeille
Seasoning & cutlery=salt and pepper shakers?|pepper mills?|poivriers?|saliere|cutlery|knife rests?|porte couteaux|moulins? a poivre
Bar accessory=cocktail shakers?|bottle coasters?|wine accessor(?:y|ies)|corkscrews?|tire.bouchon|screwpull
Figurine / decor=figurines?|sculptures?|figure \(|jewellery boxes?|vases?
Terrine=terrines?
''')
colors=vocab(r'''
Orange / Flame=flame|volcan(?:ic|ique)|orange
Red=rouges?|red|cerise|cherry|burgundy|bordeaux
Blue=bleue?s?|blue|cobalt|azur
Green=verte?s?|green|olive|forest|sauge|sage
Yellow=jaunes?|yellow|moutarde|mustard
Brown=brune?s?|brown|marrons?|chocolat
Black=noire?s?|black
Beige / cream=beige|creme|cream|dune
White=blanche?s?|white
Grey=grise?s?|gre[ay]
Purple=violette?s?|purple|aubergine
Pink=rose|pink
Turquoise=turquoise|teal
''')
materials=vocab(r'''
Cast iron=fonte|cast iron|iron \(cast/wrought\)|iron cast|gietijzer(?:en)?|gusseisen
Copper=cuivre|copper|kupfer|rame|cobre
Stainless steel=stainless steel|steel \(stainless\)|acier inox(?:ydable)?|inox
Silver plate=silver[ -]?plat(?:e|ed)|metal argente
Porcelain=porcelaines?|porcelain|porselein
Ceramic / stoneware=ceramic|ceramique|gres|stoneware|earthenware|faience|majolica
Aluminium=aluminium|aluminum
Plastic=plastic|plastique|acrylic
Brass=laiton|brass
Glass=glass|verre|crystal|cristal
Wood=wood|bois
''')
finishes=vocab(r'''
Enamel=emaill(?:e|ee|es|ees|age)|enamel(?:led|ed)?|geemailleerd
Matte=mat(?:te)?|matt
Gloss=brillant|brillante|glossy|shiny
Gradient=degrade|gradient|ombre|ombr(e|ee)|shaded
Tin-lined=etamee?s?|tin[ -]lined|etamage|revetement.{0,16}etain
Hammered=martelee?s?|hammered
Patina=patine|patina
''')
shapes=vocab(r'''
Oval=oval(?:e|es|s)?|ovaal
Round=round|ronde?s?|circulair(?:e)?
Rectangular=rectangul(?:ar|aire)|rechthoekig
Square=square|carre(?:e|es|s)?
Novelty=mushroom|pepper shaped|poivron|fish shaped|forme de poisson|coeur|heart shaped|pumpkin|citrouille
''')
extras=vocab(r'''
Lid/couvercle=couvercles?|lids?|deksel
Integrated handle=poignees? integree?s?|integrated handles?|anse (?:pont|integree)
Lid marking=(?:couvercle|lid).{0,35}(?:marque|inscrit|emboss|stamped|marking)|(?:marque|inscrit|emboss|stamped).{0,35}(?:couvercle|lid)
Base marking=(?:base|dessous|underneath|fond).{0,35}(?:marque|inscrit|emboss|stamped|marking)|(?:marque|inscrit|emboss|stamped).{0,35}(?:base|dessous|underneath|fond)
Made in France=made in france|fabriquee?s? en france
Marks vocabulary=mark(?:ed|ing|ings)|stamp(?:ed|s)?|inscri(?:t|ption)|marqu(?:e|ee|age)|logotyp\w+|emboss(?:ed)?
Induction claim=induction
Original box=boite (?:d.origine|originale)|original box
Unusual/rare claim=rares?|unusual|peu commun|atypique
Set components=fourchettes?|fourchette a fondue|skewers?|burners?|bruleurs?
Capacity=\d+(?:[.,]\d+)?\s*(?:l|litres?|liters?|cl|ml)\b
Weight=\d+(?:[.,]\d+)?\s*(?:kg|g|kilogram|grams?)\b
''')
markrx=re.compile(r'(?<!\w)(?:n(?:[°ºo]|r\.?|um(?:ero|ber))|marked|marquee?|modele|model|size|taille|marking|inscription)\s*[:.#º°-]?\s*([1-9]\d{0,2}|[a-h])\b')
dimrx=re.compile(r'(?<!\w)(\d+(?:[.,]\d+)?)(?:\s*(?:x|\*|×)\s*(\d+(?:[.,]\d+)?)){0,2}\s*(cm|mm)\b')
def hit(v,s):return {a for a,p in v.items() if p.search(s)}
def safe_brand(s):
 # Listing headers can contain actual manufacturers, style analogies, or mixed labels.
 chunks=re.split(r'[,;/]|(?=\bstyle\b)',s)
 return set().union(*(hit(brand,x) for x in chunks if x and not re.search(r'\b(?:style|similaire|inspiration|like|likely|probablement|possible|attribut)\b',x)))
def cats(v):
 return [(k,n) for k,n in sorted(v.items(),key=lambda x:(-x[1],x[0]))]
ap=argparse.ArgumentParser()
ap.add_argument('zip',type=Path);ap.add_argument('--json',action='store_true')
