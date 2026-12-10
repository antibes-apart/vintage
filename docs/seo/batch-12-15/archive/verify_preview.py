"""Private before/after harness using Vintage's existing archive renderer."""
import argparse, json, shutil, subprocess
from pathlib import Path
from xml.etree import ElementTree as ET
def urls(p):
 return {e.text for e in ET.parse(p).getroot().findall('./{*}url/{*}loc')}
def run(a):
 a.out.mkdir(mode=0o700,parents=True,exist_ok=False)
 src=a.out/'input';shutil.copytree(a.site/'archive',src)
 specs=sorted((a.preview/'private-preview-input').glob('*/info.json'))
 known=[]
 steps=[]
 for i in range(len(specs)+1):
  if i:
   p=specs[i-1];shutil.copytree(p.parent,src/p.parent.name);known.append(p.parent.name)
  dest=a.out/str(i);dest.mkdir()
  shutil.copyfile(a.site/'robots.txt',dest/'robots.txt')
  # Assets are scoped to this machine-only harness, not a deployment tree.
  if i:shutil.copytree(a.preview/'private-preview-media'/'img',dest/'img')
  script='const fs=require("node:fs");const p=process.argv;const m=require(p[1]);console.log(JSON.stringify(m.buildArchive({sourceDir:p[2],outRoot:p[3],manifest:JSON.parse(fs.readFileSync(p[4],"utf8"))})))'
  stats=json.loads(subprocess.check_output(['node','-e',script,str((a.site/'build-archive.js').resolve()),str(src.resolve()),str(dest.resolve()),str((a.site/'manifest.json').resolve())]))
  loc=urls(dest/'sitemap-archive.xml')
  if i:
   expected={f'https://cookandcollect.eu/{lang}/archive/{known[-1]}.html' for lang in ('fr','en')}
   assert loc-previous==expected and not previous-loc
   altered=0
   for lang,marker in [('en','not for sale'),('fr','pas à vendre')]:
    p=dest/lang/'archive'
    for old in (a.out/str(i-1)/lang/'archive').glob('*.html'):
     if old.name!='index.html':altered+=int(old.read_bytes()!=(p/old.name).read_bytes())
    page=p/(known[-1]+'.html')
    text=page.read_text()
    assert f'content="{known[-1]}"' in text and 'hreflang="fr"' in text and 'hreflang="en"' in text
    assert (marker in text.lower() or 'non disponible à la vente' in text.lower() or 'not available for purchase' in text.lower())
    assert f'{known[-1]}.html' in (p/'index.html').read_text()
    assert all(f'https://cookandcollect.eu/{lg}/archive/{known[-1]}.html' in text for lg in ('en','fr'))
   steps.append({'added_object_count':1,'new_private_routes':2,'parent_hubs_updated':2,'sitemap_urls_after':len(loc),'existing_object_pages_changed':altered})
  previous=loc
  # The staged renderer emits production-shaped SEO metadata for testing only.
  (dest/'robots.txt').write_text('User-agent: *\nDisallow: /\n')
 print(json.dumps({'baseline':len(loc)-2*len(specs),'preview_steps':steps,'published':0}))
if __name__=='__main__':
 p=argparse.ArgumentParser()
 for k in ('site','preview','out'):p.add_argument('--'+k,required=True,type=Path)
 run(p.parse_args())
