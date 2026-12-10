"""Exact, fail-closed archive identity and media authorization registry. Offline."""
from argparse import ArgumentParser
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import json
import re
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

SITE='https://cookandcollect.eu'
CDN='https://images.cookandcollect.eu'
SLUG=re.compile(r'[a-z0-9][a-z0-9-]{0,180}\Z')
LOT=re.compile(r'catawiki-[a-f0-9]{16}\Z')
HASH=re.compile(r'[a-f0-9]{64}\Z')
REVIEW=re.compile(r'review:[a-z0-9][a-z0-9_-]{0,120}\Z')
ROUTE=re.compile(r'/(en|fr)/archive/([a-z0-9][a-z0-9-]{0,180})\.html\Z')
KEY=re.compile(r'archive/([a-z0-9][a-z0-9-]{0,180})/([1-9][0-9]{0,2})-([a-f0-9]{8,64})-([1-9][0-9]{1,3})\.(jpg|jpeg|webp|avif)\Z')
BASIS={'owner-confirmed-object-identity','documented-exact-source-identifier'}
OBSERVATION={'maker-mark','model-mark','construction','body-shape','dimension-axis','colour-family','set-composition','design-variant'}
RIGHTS_BASIS={'first-party-owner-grant','explicit-license-for-this-use'}
FORBIDDEN=re.compile(r'\b(?:catawiki|buyer|purchaser|order\s*id|seller\s*id)\b|[€£$]|@|https?://',re.I)


def jsonread(path): return json.loads(path.read_text(encoding='utf-8'))
def normalized(path):
    ids=set(); images=Counter()
    for line in path.read_text(encoding='utf-8').splitlines():
        row=json.loads(line)
        lid=row['lot_id']
        if not LOT.fullmatch(lid) or lid in ids or row['publication']!='private-only' or row['source_ref']!={'provider':'catawiki-object','record_id':lid}:
            raise ValueError('Invalid or duplicate private archive identity')
        ids.add(lid)
        sequences=set()
        for g in row['gallery']:
            h,n=g['image_id'],g['seq']
            if not HASH.fullmatch(h) or g['path']!=f'photos/{h}.webp' or type(n) is not int or n<1 or n in sequences:
                raise ValueError('Invalid gallery metadata')
            images[h]+=1;sequences.add(n)
    return ids,images


def routes(sitemap):
    out=set()
    for l in ET.parse(sitemap).getroot().findall('.//{*}url/{*}loc'):
        u=urlsplit(l.text or '')
        if u.scheme!='https' or u.netloc!='cookandcollect.eu' or u.query or u.fragment:
            raise ValueError('Unexpected public sitemap host/suffix')
        if m:=ROUTE.fullmatch(u.path):
            if m[2]=='index':continue
            if u.path in out: raise ValueError('Duplicate sitemap archive route')
            out.add(u.path)
    return out


def key_identity(key, slug):
    m = KEY.fullmatch(key or '')
    if not m or m[1]!=slug:raise ValueError('Invalid archive asset identity')
    return (m[2],int(m[4]))


def size(info,slug):
    n,maximum=key_identity(info.get('key'),slug)
    w,h=info.get('width'),info.get('height')
    # The CDN suffix names the long-edge profile, not a crop width.
    if type(w) is not int or type(h) is not int or min(w,h)<1 or max(w,h)>maximum:
        raise ValueError('Invalid archive asset geometry')
    return n,w,h


def read_photo(entry,slug,required_number=None):
    n,w,h=size(entry,slug)
    if required_number is not None and required_number!=n:raise ValueError('Mismatched variants')
    alt=entry.get('alt',{})
    if set(alt)!={'en','fr'} or any(not safe_text(x) for x in alt.values()):raise ValueError('Invalid localized alt text')
    result={'primary':entry['key'],'n':n,'width':w,'height':h,'alt':alt}
    if entry.get('small'):
        small=entry['small'];alt_n,sw,sh=size(small,slug)
        if alt_n!=n or sw>=w or abs(sh-h*sw/w)>1:raise ValueError('Invalid responsive asset pairing')
        result['small']={'key':small['key'],'width':sw,'height':sh}
    return result


def safe_text(v):
    return isinstance(v,str) and 1<=len(v)<=300 and v==v.strip() and all(ord(x)>=32 for x in v) and not re.search(r'[<>]',v) and not FORBIDDEN.search(v)


class PageMetadata(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.canonicals=[]
        self.noindex=False
    def handle_starttag(self, tag, attrs):
        values=dict(attrs)
        if tag=='link' and 'canonical' in (values.get('rel') or '').lower().split():
            self.canonicals.append(values.get('href'))
        if tag=='meta' and (values.get('name') or '').lower() in {'robots','googlebot'} and {'noindex','none'} & set((values.get('content') or '').lower().replace(',',' ').split()):
            self.noindex=True


def site_registry(site, live):
    out={}
    archive=site/'archive'
    for f in sorted(archive.glob('*/info.json')):
        if f.is_symlink() or f.parent.is_symlink():raise ValueError('Untrusted archive source path')
        j=jsonread(f);s=j.get('slug','')
        if not SLUG.fullmatch(s) or s!=f.parent.name or s in out:raise ValueError('Archive identity mismatch')
        verified=[]
        for lang in ('fr','en'):
            rel=f'/{lang}/archive/{s}.html'
            if rel not in live: continue
            page=site/rel.lstrip('/')
            if not page.is_file() or page.is_symlink():continue
            meta=PageMetadata()
            meta.feed(page.read_text(encoding='utf-8'))
            if meta.canonicals==[SITE+rel] and not meta.noindex:
                verified.append(rel)
        assets=[read_photo(p,s) for p in j.get('photos',[])]
        if len({a['n'] for a in assets})!=len(assets):raise ValueError('Duplicate photo in archive record')
        counts={k:len(j.get(k,[])) for k in ('markings','dimensions','archive_findings') if isinstance(j.get(k),list)}
        out[s]={'routes':verified,'photos':assets,'fields':counts}
    return out


def approved(approval, slug, p):
    expected={'object_id','primary','scope','decision','basis','review_ref','assets'}
    if set(approval)!=expected or approval['object_id']!=slug or approval['primary']!=p['primary'] or approval['decision']!='allow' or approval['scope']!='first-party-web-image' or approval['basis'] not in RIGHTS_BASIS or not REVIEW.fullmatch(approval['review_ref']):
        raise ValueError('Image right or review scope not explicitly authorized')
    check={p['primary']:(p['width'],p['height'])}
    if 'small' in p:
        x=p['small'];check[x['key']]=(x['width'],x['height'])
    inventory={}
    for v in approval['assets']:
        if set(v)!={'key','width','height','sha256','verified_on_first_party'} or v['key'] not in check or v['key'] in inventory or not HASH.fullmatch(v['sha256']) or v['verified_on_first_party'] is not True:
            raise ValueError('Unverified or unrelated asset')
        if check[v['key']]!=(v['width'],v['height']):raise ValueError('Pinned asset dimensions differ')
        inventory[v['key']]=v
    main=inventory.get(p['primary'])
    if main is None:raise ValueError('Main asset not byte verified')
    small=p.get('small',{}).get('key')
    variant=inventory.get(small)
    if variant and variant['sha256']==main['sha256']:raise ValueError('Duplicate bytes cannot claim differing geometry')
    return main,variant


def build(known, images, catalog, live, review):
    if set(review)-{'exact_links','new_candidates','image_rights'}:raise ValueError('Unexpected approval registry fields')
    exact, occupied={},set()
    for a in review.get('exact_links',[]):
        if set(a)!={'lot_id','archive_slug','basis','review_ref'}:raise ValueError('Invalid correspondence')
        lid,s=a['lot_id'],a['archive_slug']
        if lid not in known or lid in exact or s not in catalog or not catalog[s]['routes'] or s in occupied or a['basis'] not in BASIS or not REVIEW.fullmatch(a['review_ref']):
            raise ValueError('Cannot merge ambiguous/not-public archive correspondence')
        exact[lid]=s;occupied.add(s)
    new,newslugs,held={},set(),Counter()
    for a in review.get('new_candidates',[]):
        if set(a)!={'lot_id','archive_slug','basis','review_ref','observations','rights_mode','route_distinct','not_current_inventory'}:
            raise ValueError('Invalid new-record review fields')
        lid,s=a['lot_id'],a['archive_slug']
        if lid not in known or lid in exact or lid in new or not SLUG.fullmatch(s) or s in newslugs or a['basis'] not in BASIS or not REVIEW.fullmatch(a['review_ref']):
            raise ValueError('Invalid/ambiguous new-record identity')
        new[lid]=False;newslugs.add(s)
        if s in catalog or any(ROUTE.fullmatch(x) and ROUTE.fullmatch(x)[2]==s for x in live):
            held['existing-route-or-object-record']+=1;continue
        obs=a['observations']
        if not obs or any(set(o)!={'kind','source','review_ref'} or o['kind'] not in OBSERVATION or o['source'] not in {'direct-owner-observation','reviewed-first-party-record'} or not REVIEW.fullmatch(o['review_ref']) for o in obs):
            held['no-differentiated-reviewed-observation']+=1;continue
        # A new item need not ship photos. A text-only preview requires positive disclosure
        # approval of owner observations, never consent inferred from a marketplace record.
        if a['rights_mode']!='text-only-rights-cleared':
            held['no-reviewed-disclosure-scope']+=1;continue
        if a['route_distinct'] is not True or a['not_current_inventory'] is not True:
            held['no-separation-from-existing-intent-or-current-listing']+=1;continue
        new[lid]={'archive_slug':s,'review_ref':a['review_ref'],'proposed_paths':[f'/{lang}/archive/{s}.html' for lang in ('fr','en')]}
    approvals={}
    for a in review.get('image_rights',[]):
        k=(a['object_id'],a['primary'])
        if k in approvals:raise ValueError('Conflicting media rights reviews')
        approvals[k]=a
    public_routes={r:{'kind':'archive','ownerId':s,'verified':True} for s,d in catalog.items() for r in d['routes']}
    assets,accepted,digests={},set(),set()
    for s,x in catalog.items():
        if not x['routes']:continue
        for p in x['photos']:
            a=approvals.get((s,p['primary']))
            if not a:continue
            accepted.add((s,p['primary']))
            primary,variant=approved(a,s,p)
            # Exact byte reuse never implies physical identity. Suppress duplicate image bytes.
            if primary['sha256'] in digests: continue
            digests.add(primary['sha256'])
            v=[]
            if variant and variant['sha256'] not in digests:
                digests.add(variant['sha256'])
                v.append({'path':CDN+'/'+variant['key'],'width':variant['width'],'height':variant['height'],'sha256':variant['sha256'],'verified':True})
            assets[CDN+'/'+primary['key']]={'rights':'cleared','ownerId':s,'width':primary['width'],'height':primary['height'],'variants':v}
    if accepted != approvals.keys():raise ValueError('Rights review does not name a known individually reviewed public asset')
    disposition=Counter()
    private_rows={}
    for lid in sorted(known):
        state='reuse-existing-public-record' if lid in exact else 'new-text-preview-review-only' if new.get(lid) else 'held-private-evidence-only'
        disposition[state]+=1
        private_rows[lid]={'disposition':state}
        if lid in exact:private_rows[lid]['archive_slug']=exact[lid]
        if new.get(lid):private_rows[lid].update(new[lid])
    report={'normalized_lots':len(known),'dispositions':dict(sorted(disposition.items())),'matches_by_reviewed_exact_id':len(exact),'new_text_preview_candidates':sum(bool(x) for x in new.values()),
       'live_archive_records':sum(bool(x['routes']) for x in catalog.values()),'sitemap_matching_archive_routes':len(public_routes),
       'archive_route_coverage_pending':len(live-set(public_routes)),'catalogue_gallery_references':sum(images.values()),
       'distinct_catalogue_image_hashes':len(images),'existing_archive_images':sum(len(x['photos']) for x in catalog.values()),
       'existing_responsive_pairs':sum('small' in p for x in catalog.values() for p in x['photos']),
       'rights_cleared_embeds':len(assets),'rights_cleared_responsive_variants':sum(len(p['variants']) for p in assets.values()),'held_reasons':dict(held),'released':0}
    assert sum(disposition.values())==len(known)
    evidence={s:{'sourcePaths':x['routes'],'fieldCounts':x.get('fields',{}),'use':'source-link-only','requiresFieldReview':True}
              for s,x in catalog.items() if x['routes']}
    return private_rows,{'routes':public_routes,'assets':assets,'evidence':evidence},report


def main():
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('--normalized',type=Path,required=True)
    cli.add_argument('--site',type=Path,required=True);cli.add_argument('--archive-sitemap',type=Path,required=True)
    cli.add_argument('--review',type=Path);cli.add_argument('--private-output',type=Path,required=True)
    arg=cli.parse_args()
    ids,img=normalized(arg.normalized)
    live=routes(arg.archive_sitemap);catalog=site_registry(arg.site,live)
    rows,registry,report=build(ids,img,catalog,live,jsonread(arg.review) if arg.review else {})
    if 'private' not in arg.private_output.resolve().parts:
        cli.error('Choose an explicitly private output directory')
    arg.private_output.mkdir(mode=0o700,parents=True,exist_ok=False)
    for name,p in [('lot-dispositions.json',rows),('authorized-first-party-registry.json',registry),('counts.json',report)]:
        path=arg.private_output/name
        with path.open('x') as out: json.dump(p,out,ensure_ascii=False,indent=2,sort_keys=True)
        path.chmod(0o600)
    print(json.dumps(report,indent=2,sort_keys=True))

if __name__=='__main__':main()
