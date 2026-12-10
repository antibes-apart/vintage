"""Public read-only check of the reviewed Cook & Collect route shortlist."""
import argparse,concurrent.futures,html.parser,json
from pathlib import Path
from urllib.parse import urljoin,urlparse
from urllib.request import Request,urlopen
ORIGIN='https://cookandcollect.eu'
class Head(html.parser.HTMLParser):
 def __init__(self):super().__init__();self.canonical=None;self.robots=None
 def handle_starttag(self,t,attrs):
  a=dict(attrs)
  if t=='link' and a.get('rel')=='canonical':self.canonical=a.get('href')
  if t=='meta' and a.get('name','').lower()=='robots': self.robots=a.get('content')
def check(path):
 if not path.startswith('/') or path.startswith('//'):raise ValueError('invalid route path')
 try:
  with urlopen(Request(ORIGIN+path,headers={'User-Agent':'CookCollect-SEO-Route-Check/1.0'}),timeout=10) as res:
   final=res.geturl();status=res.status
   if urlparse(final).netloc!='cookandcollect.eu':return {'path':path,'http':status,'canonical':None,'verified':False}
   h=Head();h.feed(res.read(262144).decode('utf-8','replace'))
   canonical=urljoin(final,h.canonical) if h.canonical else None
   return {'path':path,'http':status,'final_path':urlparse(final).path,'canonical':canonical,
           'robot_noindex':'noindex' in (h.robots or '').lower(),'verified':status==200 and canonical==ORIGIN+path and 'noindex' not in (h.robots or '').lower()}
 except OSError as err:
  return {'path':path,'http':getattr(err,'code',None),'canonical':None,'verified':False}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('routes',type=Path);p.add_argument('out',type=Path);a=p.parse_args()
 rules=json.loads(a.routes.read_text())['exact']
 paths=sorted({p for r in rules.values() for p in r.get('owners',[])+r.get('related',[])})
 with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:out=list(pool.map(check,paths))
 a.out.write_text(json.dumps({'scope':'public first-party HTML direct check','results':out},indent=2)+'\n')
 print([(x['path'],x['http'],x['verified']) for x in out])
