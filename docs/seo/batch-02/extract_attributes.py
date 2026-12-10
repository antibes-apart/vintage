"""Private attribute leads from the canonical archive. Never promotes seller claims."""
import argparse,collections,json,re,sqlite3,sys,unicodedata
from pathlib import Path
DEFAULT=Path(__file__).resolve().parents[1]/'batch-01'
if not DEFAULT.exists(): DEFAULT=Path(__file__).resolve().parents[2]/'batch01'/'src'
sys.path.insert(0,str(DEFAULT))
import normalize_archive as base
import archive_vocabulary as v

ATTRS=('model_collection','designer','dimension','capacity','weight','mark_token','colour_family','historical_colour_name','finish','shape','material','handle_type','lid_type','construction','maker_mark','origin_mark','origin_claim','identification_clue','photographic_view')
def spec(s):return v.vocab(s)
SPECIAL={
 'handle_type':spec(r"""
Integrated=poignees? integree?s?|integrated handles?|anse (?:pont|integree)|geintegreerde handvaten
Wooden=wooden handles?|manche(?:s)? (?:en )?(?:bois|teck)|poignees? en bois|houten handvat
Loop=loop handles?|poignees? en boucle|anses? ouvertes|loopvormige handgrepen
Removable=removable handles?|detachable handles?|manches? amovibles?|afneembare handgreep
Cast=cast handles?|anses? coulees?|poignee moulee
"""),
 'lid_type':spec(r"""
Glass lid=glass lid|couvercle en verre|glazen deksel
Recessed-water lid=doufeu lid|water lid|couvercle a reserve d eau|couvercle creux (?:a|pour) (?:eau|glacons)
Domed lid=domed lid|couvercle bombe|koepeldeksel
Cast iron lid=cast iron lid|couvercle en fonte|gietijzeren deksel
"""),
 'construction':spec(r"""
Ribbed base=ribbed (?:base|bottom)|fond nervure|fond strie|geribbelde bodem
Riveted=riveted handles?|manche rivete|riveted construction|geklonken handgrepen
Dovetailed=dovetail(?:ed)? (?:seam|joint)|assemblage en queue d aronde
Heat regulator=heat regulator|regulateur de chauffe
Sand cast=sand cast|moul(?:age|ee?) (?:au |en )sable
Hand hammered=hand hammered|martele(?:e)? a la main
Seamed=seamed construction|couture (?:soudee|visible)
"""),
 'identification_clue':spec(r"""
Lid present=with (?:its |a |the )?(?:original )?lid|avec (?:son |un |le )?couvercle|met (?:het |een )?deksel
Original box claimed=original box|boite (?:d origine|originale)
Induction compatibility claimed=induction
Patinated base=patinated base|fond patine
""")
}
# Color family is seller appearance description, not verified historical nomenclature.
COLOUR_NAMES=spec(r"""
Flame / Volcanique=flame|volcan(?:ic|ique)
Cerise=cerise
Dune=dune
""")
COLOURS=spec(r"""
Orange=flame|volcan(?:ic|ique)|orange|oranje|naranja|arancione
Red=rouges?|red|cerise|cherry|rood|rosso|rojo|vermelho
Blue=bleue?s?|blue|cobalt|azur|blauw|blau|azul|blu
Green=verte?s?|green|olive|forest|sauge|sage|groen|grun|verde
Yellow=jaunes?|yellow|moutarde|mustard|geel|gelb|giallo|amarillo
Brown=brune?s?|brown|marrons?|bruin|braun|marron
Black=noire?s?|black|zwart|schwarz|nero|negro|preto
Beige / cream=beige|creme|cream|dune|ivory|ivoire|elfenbein
White=blanche?s?|white|wit|weiss|bianco|blanco|branco
Grey=grise?s?|gre[ay]|grijs|grau|grigio
Purple=violette?s?|purple|aubergine
Pink=rose|pink|roze|rosa
Turquoise=turquoise|teal
""")
N=r'[0-9]+(?:[.,][0-9]+)?'
UNITS=r'mm|cm|inches?|kg|kilograms?|kilos?|grams?|gr|g|litres?|liters?|cl|ml|l'
Q=re.compile(r'(?<![\w/])(?P<n>'+N+r'(?:\s*(?:x|×|\*)\s*'+N+r'){0,2})\s*(?P<u>'+UNITS+r')\b',re.I)
AXES=spec(r"""
Lid-seat width=lid seat|assise du couvercle|portee du couvercle
Diameter=diameter|diametre|diametro|durchmesser|doorsnede|\u00f8
Height=height|hauteur|hoogte|altura|altezza|hohe
Depth=depth|profondeur|diepte|tiefe|profundidad
Length=length|longueur|lange|lengte|lunghezza|largo
Width=width|largeur|breite|breedte|larghezza|ancho
""")
MARK=re.compile(r'\b(?P<cue>marked|stamped|embossed|moulded|cast in|marqu(?:e|ee|age)|estampill(?:e|ee)|inscrit(?:e)?|ge(?:merkt|stempeld)|markiert|marking)\s+(?:(?:with|the|number|du|de|d un|est|un|d une|n|no)\s+){0,4}(?P<value>[1-9]\d{0,2}|[a-z])\b(?!\s*(?:'+UNITS+r')\b)')
SIZE=r'(?<!\w)(?:size|taille|maat|grosse|taglia|talla|tamanho|model(?:e)?|n[uú]mero|n[°º])\s*[: .-]?\s*(?P<value>[1-9]\d{0,2}|[a-z])\b(?!\s*(?:'+UNITS+r')\b)'
SIZE=re.compile(SIZE)
ORIGIN=re.compile(r'\b(?:made in|fabrique(?:e|s|es)? en|gemaakt in|hergestellt in|prodotto in|hecho en|fabricado em)\s+(france|frankrijk|frankreich|francia|franca|belgium|belgique|belgie|germany|allemagne|deutschland|italy|italie|italia|portugal|espagne|spain|espana|netherlands|pays bas|nederland)\b')
COUNTRY={**dict.fromkeys(('frankrijk','frankreich','francia','franca'),'france'),**dict.fromkeys(('belgium','belgique','belgie'),'belgium'),**dict.fromkeys(('germany','allemagne','deutschland'),'germany'),**dict.fromkeys(('italy','italie','italia'),'italy'),**dict.fromkeys(('spain','espagne','espana'),'spain'),**dict.fromkeys(('netherlands','pays bas','nederland'),'netherlands')}
MARK_SCOPE=re.compile(r'\b(?:marking|mark|marked|embossed|stamped|base stamp|marque|marqueee?|inscrit|inscription|estampille|grav[eé]|gemerkt|gestempeld|aufdruck)\b')
LID=re.compile(r'\b(?:lid|couvercle|deksel|deckel|coperchio|tapa)\b')
BASE=re.compile(r'\b(?:base|fond|underneath|dessous|unterseite|bodem|underside|bottom)\b')
NEGATE=re.compile(r'\b(?:no|not|sans|pas de|aucune?|without|zonder|sin|sem|ohne)\s+(?:a |de |the |aucun )?$')
DISCOVER=re.compile(r"\b(?:[Cc]ollection|[Ss]eries|[Ss]érie|[Mm]odèle|[Mm]odel|[Ll]igne)\s+[\"'«“]?(?P<name>[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÿ0-9-]{2,}(?:(?:[ -]| (?:de|du|des|of|del|della) )[A-ZÀ-ÖØ-Þ][A-Za-zÀ-ÿ0-9-]{2,}){0,3})")
DISCOVER_BAD={'Enamel','Cast Iron','Made','France','French','Vintage','Rare','Classic','Original','Excellent','Number','Condition','Complete','Set','Diameter','Dish','Cocotte','Casserole','Cast','Dutch','Oval','Round','Le Creuset','Cousances','Staub','Nomar','Fontignac','Mauviel','Enzo Mari','Raymond Loewy','Mama'}

def spans(title,desc):
 if title:yield 'title',0,title
 for i,s in enumerate(re.split(r'[\r\n•;]+|(?<=[.!?])\s+',desc or '')):
  if any(t for t,_ in base.safe_fragments(s)): yield 'description',i,s

def surface(t):
 lid=bool(LID.search(t)); b=bool(BASE.search(t))
 return 'lid' if lid and not b else 'base' if b and not lid else 'unknown'
def clean_number(n):return float(n.replace(',','.'))
def qmatches(raw):
 # Preserve decimal delimiters; fold punctuation only outside numeric spans.
 txt=raw.casefold()
 for m in Q.finditer(txt):
  prev=base.norm(txt[max(0,m.start()-43):m.start()]); after=base.norm(txt[m.end():m.end()+28])
  if NEGATE.search(prev):continue
  if re.search(r'\b(?:parcel|packaging|shipping weight|poids (?:du )?colis|colis|carton|emballage|verzendgewicht|package)\b',prev+' '+after):continue
  vals=[clean_number(x) for x in re.findall(N,m['n'])]; unit=m['u'].lower()
  attr='dimension' if unit in ('cm','mm','inch','inches') else 'weight' if unit in ('kg','kilogram','kilograms','kilo','kilos','g','gr','gram','grams') else 'capacity'
  if any(x<=0 for x in vals) or attr!='dimension' and len(vals)>1:continue
  if attr=='dimension' and any(x>(3000 if unit=='mm' else 300) for x in vals):continue
  if attr=='weight' and any(x>(100000 if unit in ('g','gr','gram','grams') else 100) for x in vals):continue
  if attr=='capacity' and any(x>(100000 if unit=='ml' else 10000 if unit=='cl' else 100) for x in vals):continue
  axes=[a for a,r in AXES.items() if r.search(prev[-30:])]
  axis=axes[0].lower().replace(' ','_') if len(axes)==1 and len(vals)==1 else 'unspecified'
  if attr!='dimension':axis=None
  scope=surface((prev+' '+after) if axis=='lid-seat_width' else prev[-27:]) if attr=='dimension' else 'unknown'
  if axis=='lid-seat_width': axis='lid_seat_width'
  extent='including_handles' if re.search(r'\b(?:including (?:both )?handles|avec (?:les )?poignees|poignees comprises)\b',prev+' '+after) else 'excluding_handles' if re.search(r'\b(?:excluding (?:the )?handles|sans (?:les )?(?:anses|poignees)|hors (?:anses|poignees))\b',prev+' '+after) else 'unspecified'
  yield attr,dict(values=vals,unit=unit,axis=axis,component=scope,extent=extent if attr=='dimension' else None,approximate=bool(re.search(r'\b(?:approx(?:imately)?|about|environ|ca|circa)\b',prev[-18:])))
def context_matches(t,lex):
 for label,pat in lex.items():
  for m in pat.finditer(t):
   prefix=t[max(0,m.start()-23):m.start()]
   if not NEGATE.search(prefix): yield label,m
def extract(src,title,description):
 seen=set();rows=[];names=set()
 def add(attr,val,field,i,confidence='catalogue_lead'):
  key=(attr,json.dumps(val,sort_keys=True),field,i)
  if key in seen:return
  seen.add(key);rows.append({'attribute':attr,'value':val,'confidence':confidence,'provenance':{'provider':'catawiki-object','record_id':src,'field':field,'fragment_index':i,'method':'cc-text/1'}})
 for field,i,raw in spans(title,description):
  t=base.norm(raw)
  if not t:continue
  for attr,lex in [('model_collection',v.models),('designer',v.designers),('colour_family',COLOURS),('historical_colour_name',COLOUR_NAMES),('finish',v.finishes),('shape',v.shapes),('material',v.materials),*SPECIAL.items()]:
   for label,m in context_matches(t,lex):
    if attr in ('colour_family','historical_colour_name') and label.lower() in ('dune','cerise','pink','beige / cream') and label.lower() in ('dune','cerise') and not re.search(r'\b(?:colour|color|couleur|email|enamel|farb|kleur|teinte|glaze|coloris)\b',t):continue
    if attr=='designer':
     value={'name':label.split(' (')[0],'relation':'seller_attribution' if re.search(r'\b(?:by|par|von|door|designed|dessine|dessinee|design)(?:\s+(?:by|par))?\s*$', t[max(0,m.start()-26):m.start()]) and 'association lead only' not in label else 'association_only'}
    elif attr=='historical_colour_name':value={'label':label,'official_name_verified':False}
    else:value=label
    add(attr,value,field,i)
  for m in DISCOVER.finditer(raw):
   nm=m['name'].strip()
   if nm not in DISCOVER_BAD and not any(p.search(base.norm(nm)) for p in list(v.models.values())+list(v.brand.values())+list(v.designers.values())):
    names.add((nm,field,i))
  for attr,val in qmatches(raw):add(attr,val,field,i)
  for m in MARK.finditer(t):
   add('mark_token',{'token':m['value'].upper(),'surface':surface(t),'kind':'mark_claim'},field,i)
  # Listing size/model numbers are not documented stamps.
  literal=''.join(c for c in unicodedata.normalize('NFKD',raw.lower()) if not unicodedata.combining(c))
  for m in SIZE.finditer(literal):
   if re.match(r'[.,]\d',literal[m.end():]):continue
   add('mark_token',{'token':m['value'].upper(),'surface':'unknown','kind':'size_or_model_label'},field,i)
  ms=MARK_SCOPE.search(t)
  for m in ORIGIN.finditer(t):
   add('origin_mark' if ms else 'origin_claim',{'country':COUNTRY.get(m.group(1),m.group(1)),'surface':surface(t) if ms else 'unknown','literal_verified':False},field,i)
  if ms:
   for label,pos,end in base.mentions(t,base.MAKERS):
    if abs(pos-ms.start())<=48 and not NEGATE.search(t[max(0,ms.start()-15):ms.start()]):
     add('maker_mark',{'maker_lead':label,'surface':surface(t),'literal_verified':False},field,i)
 return rows,names

def run(db,normal,output):
 ids={row['lot_id']:row for line in normal.read_text().splitlines() if (row:=json.loads(line))}
 prepared=[]; discoveries=collections.defaultdict(list); aggregates=collections.defaultdict(set)
 for lot,title,desc in db.execute("SELECT id,title,description FROM objects WHERE source='catawiki' ORDER BY id"):
  obj=ids.get(lot)
  if obj is None:raise ValueError('canonical and normalized ID mismatch')
  rr,nn=extract(lot,title,desc)
  for name,field,i in nn:discoveries[base.norm(name)].append((lot,name,field,i))
  prepared.append((lot,rr))
 if len(prepared)!=len(ids):raise ValueError('canonical and normalized count mismatch')
 bylot=dict(prepared); new={}
 for name,mentions in sorted(discoveries.items()):
  support=len({lr[0] for lr in mentions})
  if support<1:continue
  display=min(x[1] for x in mentions);new[display]=support
  for lot,nm,field,i in sorted(set(mentions)):
   bylot[lot].append({'attribute':'model_collection','value':{'name':display,'discovered':True,'listing_support':support},'confidence':'unresolved_label','provenance':{'provider':'catawiki-object','record_id':lot,'field':field,'fragment_index':i,'method':'cc-explicit-model-label/1'}})
 for lot,attrs in prepared:
  for a in attrs:aggregates[a['attribute']].add(lot)
 output.mkdir(mode=0o700,parents=True,exist_ok=True)
 with open(output/'text-leads.jsonl','w') as f:
  for lot,row in prepared:f.write(json.dumps({'lot_id':lot,'claims':row},ensure_ascii=False,sort_keys=True)+'\n')
 report={'lots':len(prepared),'covered':{a:len(aggregates[a]) for a in ATTRS if a!='photographic_view'},'model_discovery_provisional':new,'claims':sum(len(row) for _,row in prepared)}
 (output/'text-summary.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
 return report
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('db',type=Path);p.add_argument('normalized',type=Path);p.add_argument('output',type=Path);a=p.parse_args()
 with sqlite3.connect(a.db.resolve().as_uri()+'?mode=ro&immutable=1',uri=True) as db: print(json.dumps(run(db,a.normalized,a.output),indent=2))
