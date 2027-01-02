import json,numpy as np
e=json.load(open('eras.json'));pl=json.load(open('places_out.json'));nm=[p['n'] for p in pl]
rec=[dict(type='cultures',v=e['cul']),dict(type='thronates',v=e['realms'])]+[dict(type='age',**x) for x in e['eras']]
open('view/ages.json','w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in rec)+'\n]')
open('view/places.json','w').write(open('places_out.json').read())
from data import P
rd=json.load(open('roads.json'));nr=json.load(open('roads_km.json'));out=[]
import cv2
for t,(a,b,k,km) in zip(rd,nr):
    q=cv2.approxPolyDP(np.float32(t).reshape(-1,1,2)*10,4,False)[:,0]
    out.append(dict(a=nm.index(a),b=nm.index(b),k=k,km=km,p=[int(v) for v in np.round(q).ravel()]))
open('view/roads.json','w').write('[\n'+',\n'.join(json.dumps(r,separators=(',',':')) for r in out)+'\n]')
import os;print({f:os.path.getsize('view/'+f) for f in os.listdir('view') if f.endswith('json')},len(out))
