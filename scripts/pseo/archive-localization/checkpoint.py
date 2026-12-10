"""Add public commerce/owner routes from a local saved first-party sitemap."""
import json,re,sys
from pathlib import Path
from urllib.parse import urlparse
import xml.etree.ElementTree as ET
source=Path(sys.argv[1])
out=Path(sys.argv[2])
data=json.loads(source.read_text())
occupied=set(data['occupied'])
for filename in sys.argv[3:]:
 for x in ET.parse(filename).getroot().findall('.//{*}url/{*}loc'):
  u=urlparse(x.text)
  if (u.scheme,u.netloc)==('https','cookandcollect.eu') and re.fullmatch(r'/(en|fr|nl|de|it|es|pt)/(?:[a-z0-9-]+/)*[a-z0-9][a-z0-9-]*\.html',u.path) and not(u.query or u.fragment):
   occupied.add(u.path)
data['occupied']=sorted(occupied)
out.write_text(json.dumps(data,ensure_ascii=False)+'\n')
