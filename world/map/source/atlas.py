import json,numpy as np,zlib
from PIL import Image
from places import P
from city import model,ruin
S=10;DOWN={'capital':'city','city':'town','town':'village','village':'village','greathold':'hold','hold':'hold','fort':'fort'}
need={}
V3={'Cathair','Port Innis','Sorneezoh','Eisenkelch','Nabatea','Velthara','Karmouth','Alerantum','Ibossum','Ledgehome','Char','Drodod','Urakhet','Qhosheshel','Vetian','Ferrathorn','Zheva','Bonehaven','Flugaryl','Vopnafjor','Holdgropen','Cloudgerowa'}
LORE=set('Stonefast|Ardmore Glen|Glen Moraigh|Crag Gate|Ashwick|Holmtoft|Steinherz|Bergmauer|Grautal|Druimvath|Sturmvald|Greyhall-on-the-Vess|Tir Morcant|Ironhearth|Carvagh|Ardanford|Keldmouth|Threeford|Armouth|Saltmere|Corvane|Brackwater|Sebben|Port Meret|Ninefords|Ancharenne|Kani Vorath|Kani Desh|Kani Toran|Tennors Field|Hartford|Blackridge|The Witch\'s Shoulder|The Wudfaeder|The Three Rivers|Greymarch Moor|The Orrin Heights|The Blackshaft|The Star Lake|The White Reef|Ice Harbour|The Derwenwood|Orsena|The Descent|Qarth Amar|Duncarrow|Veltharne|Talloch|Ashmar|Dunbar|Iron Isle|Nahar Gate|Papyrine|The Griffon Eyries'.split('|'))
def key(cul,t,v): return f'{cul}.{t}.{v}'
NV={'capital':1,'city':2,'town':3,'village':4,'greathold':2,'hold':3,'fort':1}
out=[]
for p in P:
    h=zlib.crc32(p['n'].encode())
    q=dict(n=p['n'],x=p['x'],y=p['y'],t=p['t'],c=p['c'],r=p['r'],d=p['d'],e=p['e'],o=1 if p['n'] in V3 else 2 if p['n'] in LORE else 0);s=[]
    if p['t']!='mark':
        for ch in p['e']:
            if ch=='-': s.append('');continue
            t=p['t'] if p['t']!='ruin' else 'city'
            if ch in 'rb': k=key(ch,t,h%2)
            else:
                t=DOWN[t] if ch=='s' else t;k=key(p['c'],t,h%NV[t])
            need[k]=1;s.append(k)
    if p['t']=='mark': s=['' if ch=='-' else 'm' for ch in p['e']]
    q['s']=s;out.append(q)
ims={}
for k in need:
    c,t,v=k.split('.');sd=zlib.crc32(k.encode())%9999
    if c in 'rb': im=ruin({'greathold':'city','hold':'town','fort':'village'}.get(t,t),S,sd,c=='b')
    else:
        if c=='druim' and t in('town','city'): pass
        im=model(c,t,S,sd)
    a,ax,ay=im;rgb=a[...,:3]/np.maximum(a[...,3:],1e-3);g=rgb.mean(-1,keepdims=True);rgb=rgb*.84+g*np.float32([1.06,.99,.86])*.16
    al=a[...,3];ys,xs=np.nonzero(al>.02);y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    ims[k]=(np.dstack([rgb,al*255]).clip(0,255).astype(np.uint8)[y0:y1,x0:x1],ax-x0,ay-y0)
W=2048;x=y=rh=0;pos={};o=sorted(ims,key=lambda k:-ims[k][0].shape[0])
for k in o:
    h,w=ims[k][0].shape[:2]
    if x+w+2>W: x=0;y+=rh+2;rh=0
    pos[k]=[int(v) for v in (x,y,w,h,ims[k][1],ims[k][2])];x+=w+2;rh=max(rh,h)
A=np.zeros((y+rh,W,4),np.uint8)
for k,(x,y,w,h,_,_) in pos.items(): A[y:y+h,x:x+w]=ims[k][0]
Image.fromarray(A).save('view/cities.webp',quality=86,method=6)
ks=list(pos)
for q in out: q['s']=[ -1 if s=='' else (-2 if s=='m' else ks.index(s)) for s in q['s']]
NOTE={'Char':['Ancharenne','Ancharenne']}
json.dump(dict(s=S,sp=[pos[k] for k in ks]),open('view/sprites.json','w'),separators=(',',':'))
open('places_out.json','w').write('[\n'+',\n'.join(json.dumps(q,ensure_ascii=False,separators=(',',':')) for q in out)+'\n]')
import os;print(len(ks),A.shape,os.path.getsize('view/cities.webp'),os.path.getsize('places_out.json'))
