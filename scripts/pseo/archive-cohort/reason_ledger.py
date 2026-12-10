"""Generate private French cohort admission and hold ledger from checked builds."""
import argparse,json
from pathlib import Path
p=argparse.ArgumentParser()
for k in ('baseline','manifest','output'):p.add_argument(k,type=Path)
a=p.parse_args()
read=lambda p:json.loads(p.read_text())
baseline=read(a.baseline);m=read(a.manifest)
old={x['route'] for x in baseline['archiveRoutes']}; routes=m['archiveRoutes']
assert old<={x['route'] for x in routes} and len(routes)==len({x['canonicalPath'] for x in routes})
reasons={
 'design-comparison':('Reconnaître les lignes La Mama et La Coquelle par la silhouette.', 'Le guide Le Creuset existant est le propriétaire de la comparaison; pas de nouveau guide général.'),
 'cousances-24-number':('Distinguer le numéro affiché des mesures nécessaires au remplacement.', 'Le guide français 24 existe et est, dans la vérification enregistrée, en HTTP 200 avec canonique identique. Ne pas répéter des cartes déjà présentes.'),
 'staub-candle-warmers':('Différencier un support à bougies d’un brûleur à fondue et d’un dessous-de-plat.', 'Le guide des fabricants possède déjà le contexte. Pas de nouvelle URL sans demande distincte.'),
 'dehillerin-mark':('Distinguer le nom de maison de la mention du pays.', 'Deux références de première main. Aucun lot strictement qualifié par les deux critères; module uniquement, pas de signal d’échelle.'),
 'lecellier-roles':('Lire le nom L. Lecellier et la gamme Cuivralec sans les transformer en deux fabricants.', 'Deux références de première main. Aucun lot strictement qualifié par les deux critères; module uniquement, pas de signal d’échelle.'),
 'cousances-owned-archive':('Rendre accessible l’exemple documenté de cinq casseroles et ses marques de corps.', 'La fiche d’archive publique reste seule canonique. Aucun lien d’achat pour l’objet archivé.')
}
out=[]
for r in routes:
 if r['route'] in old:continue
 family=r['intentId'].split(':')[1];assert family in reasons
 benefit,reason=reasons[family]
 out.append({'intent':family,'preview_route':r['route'],'retained_canonical':r['canonicalPath'],'decision':'private-existing-owner-module' if family!='cousances-owned-archive' else 'private-existing-archive-mirror',
             'buyer_question':benefit,'why_not_new_url':reason,'private_archive_support':(r.get('archiveAdmission') or {}).get('lots'),
             'admission_basis':(r.get('archiveAdmission') or {}).get('basis'),'production_eligible':False})
hold=[
 {'intent':'le-creuset-mark-26','decision':'hold-new-url','reason':'Six pistes textuelles explicites ne fixent ni le composant marqué ni les cotes comparables; conserver les preuves déjà revues dans leur aperçu séparé.'},
 {'intent':'full-model-mark-grid','decision':'hold-new-url','reason':'Un groupe d’annonces ou une combinaison de tags ne valide pas plusieurs objets, une cote ni une intention distincte. Éviter les routes proches du guide Le Creuset.'},
 {'intent':'champagne-house-split','decision':'hold-new-url','reason':'Une maison n’est pas le fabricant; pas d’intention distincte démontrée au-delà du guide et du produit existants.'},
 {'intent':'staub-warmer-standalone','decision':'hold-new-url','reason':'Dix pistes archive mesurées pour la famille, mais aucune demande autonome vérifiée. Tester d’abord le module propriétaire.'},
 {'intent':'french-copper-maker-only-from-auction-label','decision':'hold-new-url','reason':'Un libellé vendeur ou « Made in France » ne confirme pas le fabricant; ne pas relier cela à une collection commerciale.'},
 {'intent':'price-and-valuation','decision':'hold','reason':'Données transactionnelles vérifiées indisponibles. L’archive objet ne sert pas à reconstruire des prix.'}
]
assert len(out)==6
summary=dict(schema='CC-BATCH05-LEDGER/1',preview_only=True,prior_renderings=len(old),additional_renderings=len(out),
 total_renderings=len(routes),new_candidates_total=sum(r['mode']=='new' for r in routes),new_candidates_added=sum(r['route'] not in old and r['mode']=='new' for r in routes),production_writes=len(m['productionWrites']),admitted=out,held=hold)
a.output.write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
print({k:v for k,v in summary.items() if not isinstance(v,list)})
