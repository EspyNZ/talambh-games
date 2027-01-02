import sys;sys.argv=['x','1']
import re
from terrain import *
L=build_land();sd=cv2.distanceTransform(L,2,5)
lk=np.zeros_like(L)
for n,x,y,a_,b,g in LAKES: cv2.ellipse(lk,(int(x),int(y)),(int(a_*.86),int(b*.86)),g,0,360,1,-1)
ld=cv2.distanceTransform(1-lk,2,5)
riv=np.ones_like(L)
for n,w,p in RIVERS: cv2.polylines(riv,[np.int32(smooth(p))],False,0,1)
rd=cv2.distanceTransform(riv,2,5)
Q={'capital':9,'city':7,'town':4.5,'village':3,'hold':4,'greathold':6,'fort':3,'ruin':8}
Y,X=np.mgrid[0:L.shape[0],0:L.shape[1]];s=open('places.py').read();pl=[p for p in P_ if p['t']!='mark' and p['n']!='Ancharenne']
for p in pl:
    x,y=p['x'],p['y'];r=Q[p['t']]*.85;rr=min(3.2,r*.6)
    if sd[y,x]>=r and ld[y,x]>=r and rd[y,x]>=rr: continue
    ok=(sd>=r)&(ld>=r)&(rd>=rr)
    for o in pl:
        if o is not p: ok&=np.hypot(X-o['x'],Y-o['y'])>(Q[o['t']]+Q[p['t']])*1.2
    d=np.where(ok,(X-x)**2+(Y-y)**2,1e9);j,i=np.unravel_index(d.argmin(),d.shape);print(p['n'],(x,y),'->',(i,j),round(d.min()**.5))
    a_=f"',{x},{y},";k=[m for m in re.finditer(re.escape(a_),s)];k=[m for m in k if s[:m.start()].endswith(p['n'].replace("'","\\'"))];assert len(k)==1
    s=s[:k[0].start()]+f"',{i},{j},"+s[k[0].end():];p['x'],p['y']=i,j
open('places.py','w').write(s)
