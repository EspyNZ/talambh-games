from terrain import *
from icons import *
import json,time
from PIL import Image,ImageDraw,ImageFont
t0=time.time()
import resource
def log(*a): print(round(time.time()-t0),*a,'peakGB',round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1e6,1),flush=True)
yy=np.broadcast_to(np.arange(H,dtype=np.float32)[:,None],(H,W));xx=np.broadcast_to(np.arange(W,dtype=np.float32)[None],(H,W))
def blend(k,c):
    c=np.asarray(c,np.float32)
    for i in range(0,H,512):
        q=k[i:i+512].astype(np.float32)[...,None];t=tex[i:i+512];t+=((c[i:i+512] if c.ndim==3 else c)-t)*q
# --- coast: smooth SDF + fractal detail
L=build_land();sd=cv2.distanceTransform(L,2,5)-cv2.distanceTransform(1-L,2,5)
sd=cv2.GaussianBlur(sd.astype(np.float32),(0,0),1.3)
M=np.float32([[S,0,OX*S],[0,S,OY*S]])
sdf=cv2.warpAffine(sd,M,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT,borderValue=-60)
sdf+=fbm(W,H,14*S,7,.55,1)*3.0*np.clip((np.abs(sdf)+3)/6,.5,1)
land=sdf>0;del sdf
lab,n=nd.label(land);sz=np.bincount(lab.ravel());land=land&(sz[lab]>(6*S)**2);lab=None
# lakes
rough=fbm(W,H,8*S,5,.55,2)
lake=np.zeros((H,W),bool);salt=np.zeros((H,W),bool)
for n,x,y,a,b,ang in LAKES:
    cx,cy=px((x,y));t=np.deg2rad(ang);dx=xx-np.float32(cx);dy=yy-np.float32(cy);u=(dx*np.cos(t)+dy*np.sin(t))/(a*S);v=(-dx*np.sin(t)+dy*np.cos(t))/(b*S)
    m=np.sqrt(u*u+v*v)*2+rough*.22<1.72; lake|=m
    if n=='Salt lake' or (x,y) in((893,1101),(996,1108)): salt|=(np.sqrt(u*u+v*v)*2+rough*.22<2.35)&~m
RP=[(n,w,meander(p,1.7 if w>1.4 else 1.2,i)) for i,(n,w,p) in enumerate(RIVERS)]
drv=seg_dist([p for _,_,p in RP],W,H,0)/S
dlk=cv2.distanceTransform((~lake).astype(np.uint8),2,5)/S
dco=cv2.distanceTransform(land.astype(np.uint8),2,5)/S; dsea=cv2.distanceTransform((~land).astype(np.uint8),2,5)/S
pp=np.array([(p['x'],p['y']) for p in P],float);pr=1.0*np.array([{'capital':11,'city':8.5,'town':5.5,'village':3.6,'hold':5,'ruin':10,'fort':3.6}[p['tier']] for p in P])
dtn=np.full((H,W),99,np.float32)
for (x,y),r in zip(pp,pr):
    cx,cy=px((x,y));R=int(40*S);sl=np.s_[max(0,int(cy)-R):int(cy)+R,max(0,int(cx)-R):int(cx)+R]
    dtn[sl]=np.minimum(dtn[sl],np.hypot(xx[sl]-cx,(yy[sl]-cy)*1.3)/S-r)
log('fields')
# --- climate
q=4*S;gw,gh=int(W/q)+2,int(H/q)+2;gx,gy=np.meshgrid(np.arange(gw)*q/S-OX,np.arange(gh)*q/S-OY)
gx=gx+fbm(gw,gh,12,3,.5,3)*14;gy=gy+fbm(gw,gh,12,3,.5,4)*14
cp=np.array([(c[0],c[1]) for c in CLIM],float);wt=1/((gx[...,None]-cp[:,0])**2+(gy[...,None]-cp[:,1])**2+60)**2;wt/=wt.sum(-1,keepdims=True)
def up(a): return cv2.warpAffine(a.astype(np.float32),np.float32([[q,0,0],[0,q,0]]),(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
col=up(wt@np.array([c[2] for c in CLIM],float));dens=up(wt@np.array([c[3] for c in CLIM]));snow=up(wt@np.array([c[5] for c in CLIM],float))
kidx=[c[4] for c in CLIM];kinds=sorted(set(kidx));KW=np.stack([wt[...,[i for i,k in enumerate(kidx) if k==kk]].sum(-1) for kk in kinds],-1)
arid=np.clip((col[...,0]-172)/34,0,1)*np.clip((195-col[...,2])/40,0,1)*(1-np.clip(snow*2,0,1))
# --- peaks
delta=np.exp(-(((xx/S-OX-1660)/95)**2+((yy/S-OY-960)/115)**2)**2)
f=np.zeros((UH//2,UW//2),np.float32);Y,X=np.mgrid[0:UH//2,0:UW//2]*2.;X-=OX;Y-=OY
X=X+fbm(UW//2,UH//2,16,4,.5,5)*5;Y=Y+fbm(UW//2,UH//2,16,4,.5,6)*5
wn=fbm(UW//2,UH//2,24,3,.5,51);SP=[]
for n,p,h,w in RANGES:
    s0=smooth(p,8);L_=np.r_[0,np.cumsum(np.hypot(*np.diff(s0,axis=0).T))];sd_=1
    SP.append((n,p,h,w))
    if h<.6 or n=='Volcano': continue
    t=14.
    while t<L_[-1]-6:
        i=min(len(s0)-2,int(np.searchsorted(L_,t)));v=s0[i+1]-s0[max(0,i-1)];v=v/np.hypot(*v);a=np.deg2rad(rng.uniform(45,75))*sd_;c,q_=np.cos(a),np.sin(a)
        u=np.array([v[0]*c-v[1]*q_,v[0]*q_+v[1]*c]);ln=w*rng.uniform(1.25,2.1);b=s0[i];m_=b+u*ln*.5+rng.normal(0,2,2)
        SP.append(('spur',[tuple(b),tuple(m_),tuple(b+u*ln)],h*.62,w*.52));sd_*=-1;t+=rng.uniform(16,27)
for n,p,h,w in SP:
    s=smooth(p,8);d=np.full(f.shape,1e9)
    for a,b in s: d=np.minimum(d,(X-a)**2+(Y-b)**2)
    f=np.maximum(f,h*np.clip(1-(np.sqrt(d)/(w*1.4*np.maximum(.4,1+.28*wn)))**1.7,0,1))
def at(a,x,y): 
    u,v=px((x,y));return a[min(H-1,max(0,int(v))),min(W-1,max(0,int(u)))]
cand=rng.uniform((30,120),(1860,1905),(160000,2));acc=[];grid={}
fv=np.array([f[int((y+OY)/2),int((x+OX)/2)] for x,y in cand]);order=np.argsort(-(fv+rng.uniform(0,.35,len(fv))*(fv>0)))
hill=fbm(UW//2,UH//2,40,4,.5,8)
for i in order:
    x,y=cand[i];v=fv[i]
    if not at(land,x,y): continue
    co=at(dco,x,y);typ=0
    dr,dl,dt=at(drv,x,y),at(dlk,x,y),at(dtn,x,y)
    if v>.10:
        sp=4.2+8.5*v;A=(3.5+23*v**1.15)*rng.uniform(.78,1.18);R=sp*1.55
        if dr<R*.42 or dl<R*.55 or dt<R*.3-1 or co<R*.45: 
            R*=.45;A*=.36;sp*=.5
            if dr<R*.6 or dl<R*.6 or dt<0 or co<R*.5: continue
    else:
        typ=1;hv=hill[int((y+OY)/2),int((x+OX)/2)];ar=at(arid,x,y)
        if ar>.6:
            if rng.random()>.007 or at(delta,x,y)>.05: continue
            typ=2;A=rng.uniform(4,6.5);R=rng.uniform(4.5,7.5);sp=9
        else:
            if hv<.35 or rng.random()>.06: continue
            A=rng.uniform(2.,4.4);R=rng.uniform(5,8.5);sp=6
        if dr<R*.8 or dl<R*.8 or dt<R*.6 or co<R*.9: continue
    k=(int(x//14),int(y//14));bad=False
    for a in(-1,0,1):
        for b in(-1,0,1):
            for u in grid.get((k[0]+a,k[1]+b),()):
                if (u[0]-x)**2+(u[1]-y)**2<((u[2]+sp)*.5)**2: bad=True
    if bad: continue
    grid.setdefault(k,[]).append((x,y,sp));acc.append((*px((x,y)),R*S,A*S,typ))
pk=np.array(acc,np.float32);log('peaks',len(pk),(pk[:,4]==0).sum())
def prof(r):
    t=np.arange(720)/720;s=np.zeros(720)
    n=r.integers(5,8);c=np.sort((np.arange(n)+r.uniform(-.3,.3,n))/n)
    for ci in c: d=np.abs((t-ci+.5)%1-.5);s=np.maximum(s,r.uniform(.6,1.1)*np.clip(1-d*n*1.5,0,1))
    for k in(13,29,61): s+=.55/k**.55*np.sin(6.283*(k*t+r.random()))*.55
    return s-.35
pro=np.array([prof(rng) for _ in range(199)],np.float32)
z=np.zeros((H,W),np.float32);hat=np.zeros((H,W),np.float32);kind=np.zeros((H,W),np.uint8)
stamp(z,hat,kind,pk,pro)
z*=1+.10*rough*np.clip(z/(6*S),0,1)
z*=np.clip((dco)/5,0,1)*np.clip((drv-.8)/2.5,.0,1)*np.clip((dlk-.3)/3,0,1)
cl=np.clip(1.25+.9*cv2.resize(fbm(W//8,H//8,3*S,3,.5,9),(W,H)),.25,2.4)*(1-delta*.92)*S
base=np.where(land,cl,0)
edge=np.clip(dco/6,0,1);base=np.where(land,cl*(1-edge)+1.2*S*edge,0)
Z=z+base
gyv,gxv=np.gradient(z)
nrm=np.sqrt(gxv**2+gyv**2+1);lam=(gxv*.78+gyv*.25)/nrm  # light from the west; +x slope up => lit
lam=np.where(kind>0,lam,0);log('height')
# --- texture in ground space
paper=fbm(W,H,2.2*S,3,.6,11);blot=cv2.resize(fbm(W//4,H//4,22*S/4*1.,5,.55,12),(W,H));grain=rng.standard_normal((H,W),np.float32)
tex=col;del col
tex+= (blot*9+paper*4)[...,None]*np.float32([1,.95,.8])
# greener along rivers in arid land and across the delta
gr=np.clip(np.maximum(np.exp(-(drv/4.2)**2)*np.clip(arid*1.6,0,1),(delta*1.15*(drv<24))*np.clip(1.35-drv/24,0,1)),0,1)*.85
blend(gr,[124,136,68])
g2=fbm(W,H,1.1*S,2,.5,13);tex-=(np.clip(g2-1.0,0,1)*30*(1-arid*.6))[...,None]
ck=np.exp(-(((xx/S-OX-286)**2+(yy/S-OY-1436)**2)/15**2)**2).astype(np.float32);blend(.75*ck,[150,142,122]);dens*=1-ck;del ck
# dunes
wv=np.sin((yy*.9+xx*.35)/S/1.35+blot*3.2+cv2.resize(fbm(W//4,H//4,9*S/4,3,.5,14),(W,H))*2.0);dm=np.clip((arid-.45)*2.4,0,1)*(1-gr)*np.clip(blot+.75,0,1)*(kind==0)
tex-=(np.clip((wv-.80)*5,0,1)*dm*34)[...,None]*np.float32([.8,1,1.1]);tex+=(np.clip((-wv-.2),0,1)*dm*9)[...,None]
del wv,dm
hf=np.clip(z/(5*S),0,1)*(kind==1);rock=np.float32([162,142,114]);blend(.82*hf,rock);del hf
m2=(kind==3);tex[m2]=tex[m2]*.45+np.float32([190,120,78])*.55
# snow caps
sn=np.clip((z/S-15.5+rough*2.2+snow*13+lam*5)/2.4,0,1)*(kind==1)*np.where(snow>.4,1,np.clip(1-arid*.5,0,1))
# hatch from angle about each peak
sl=np.clip(np.sqrt(gxv**2+gyv**2)*1.2,0,1)
T=rng.uniform(0,1,(4096,)).astype(np.float32);hi=(hat*.17*1.0);a0=np.floor(hi).astype(np.int32);fr=hi-a0
n1=T[a0%4096]*(1-fr)+T[(a0+1)%4096]*fr
hi=hat*.42;a0=np.floor(hi).astype(np.int32);fr=hi-a0;n2=T[(a0*7)%4096]*(1-fr)+T[((a0+1)*7)%4096]*fr
shade=np.clip(-lam*1.15,0,1);lit=np.clip(lam,0,1)
ink=np.clip((n1*.6+n2*.4+shade*.62-.64+rough*.04)*4.5,0,1)*sl*(kind>0)*np.where(kind==2,.6,1)
blend((sn*(lit*.35+.75)).clip(0,1),[238,232,218])
tex*=(1-.50*shade*(kind>0))[...,None]; tex+=(lit*20*(kind>0))[...,None]
blend(ink*.62*(1-.35*sn),[52,38,28])
del ink,n1,n2,a0,fr,hi,T,sn,shade,lit,sl,lam,nrm,gxv,gyv,hat,kind,m2
rep=[]
for n,w,p in RP:
    if n=='d': continue
    v=np.array([f[int((y+OY)/2),int((x+OX)/2)] for x,y in p.clip(0,1900)]);k=int(len(v)*.3);rep.append((n,'head',round(float(v[:k].max()),2),'later',round(float(v[k:].max()),2)))
print(rep)
log('texture')
# salt crust, lakes
tex[salt]=tex[salt]*.35+np.float32([232,222,200])*.65
wat=np.float32([112,150,150])
def water(mask,aa): 
    global tex; tex=tex*(1-aa[...,None])+mask*aa[...,None]
# --- roads (A*) on 1-unit grid
from skimage.graph import MCP_Geometric
sm=lambda a:cv2.resize(a.astype(np.float32),(UW,UH),interpolation=cv2.INTER_AREA)
lz=sm(z)/S;ll=sm(land);cost=1+lz*.55+np.clip(5-sm(dco),0,5)*.5+(sm(drv)<1.4)*7+blot[::int(S),::int(S)][:UH,:UW].clip(0,2)*.0 if False else 1+lz*.55+np.clip(5-sm(dco),0,5)*.5+(sm(drv)<1.4)*7
cost+=np.clip(fbm(UW,UH,14,3,.5,21),0,2)*1.0
cost[(ll<.6)|(sm(lake)>.3)]=-1
byn={p['name']:p for p in P};roads=[];nr=[]
xy=np.array([(p['x'],p['y']) for p in P],float);DD=np.hypot(xy[:,None,0]-xy[None,:,0],xy[:,None,1]-xy[None,:,1])
rk_=np.array([{'capital':0,'city':0,'hold':1,'town':1,'ruin':1,'fort':2}.get(p['tier'],3) for p in P])
def rng_graph(ix,mx):
    E=[]
    for a_ in range(len(ix)):
        for b_ in range(a_):
            i_,j_=ix[a_],ix[b_];d=DD[i_,j_]
            if d<mx and not np.any(np.maximum(DD[i_,ix],DD[j_,ix])<d*.96): E.append((i_,j_))
    return E
big=[i for i in range(len(P)) if rk_[i]<=1];E1=rng_graph(big,190);E2=[e for e in rng_graph(list(range(len(P))),80) if rk_[e[0]]>1 or rk_[e[1]]>1]
for kk_,EE in((1,E1),(2,E2)):
    EE=sorted(EE,key=lambda e:DD[e])
    for i_,j_ in EE:
        A,B=P[i_],P[j_];x0=max(0,min(A['x'],B['x'])+OX-70);x1=max(A['x'],B['x'])+OX+70;y0=max(0,min(A['y'],B['y'])+OY-70);y1=max(A['y'],B['y'])+OY+70
        cs=cost[y0:y1,x0:x1].copy();s=(A['y']+OY-y0,A['x']+OX-x0);e=(B['y']+OY-y0,B['x']+OX-x0)
        for y,x in(s,e): q_=cs[y-3:y+4,x-3:x+4];q_[q_<0]=6
        try:
            m=MCP_Geometric(cs);m.find_costs([s],[e]);t=np.array(m.traceback(e),float)[:,::-1]+[x0,y0]
        except Exception: continue
        ln=np.hypot(*np.diff(t,axis=0).T).sum()
        if ln>DD[i_,j_]*1.9+6: continue
        for x,y in t.astype(int): cost[y,x]=min(cost[y,x],.5)
        k=np.pad(t,((4,4),(0,0)),'edge');t=np.stack([np.convolve(k[:,i],np.ones(9)/9,'valid') for i in(0,1)],1);t[0]=(A['x']+OX,A['y']+OY);t[-1]=(B['x']+OX,B['y']+OY)
        roads.append(t-[OX,OY]);nr.append((A['name'],B['name'],kk_,round(float(ln*KM))))
drd=seg_dist(roads,W,H,0)/S;log('roads',len(roads))
# --- fields near settlements
fr=np.clip(1-dtn/7,0,1)*(z<.6*S)*(drv>1.6)*(dlk>1)*(dco>2)*(dtn<99);ang=np.floor((xx/S+blot*4)/5.5)+31*np.floor((yy/S+paper*.0+blot*3)/3.4)
rh=np.sin(ang*12.9898)*43758.5453;rh-=np.floor(rh);foff=(rh>.36)*((fr>.12)|((delta>.5)&(drv>1.4)&(drv<9)&(dco>4)&(rh>.5)&(dtn>0)))*(fbm(W,H,9*S,2,.5,22)>-.3)*(1-np.clip(snow*2,0,1))*(1-arid*np.clip(drv/6-.6,0,1))
stripe=.5+.5*np.sin(np.where(rh>.68,xx*.5+yy*.9,xx*.95-yy*.2)/S*7.0)
fc=np.where(rh[...,None]>.68,np.float32([196,166,86]),np.float32([146,146,76]));a=(foff*.62)[...,None];tex=tex*(1-a)+(fc-stripe[...,None]*26)*a
del fc,a,stripe,ang
# --- rivers + lakes
rw=np.zeros((H,W),np.uint8);rk=np.zeros((H,W),np.uint8)
for n,w,p in RP:
    q8=px(p);N=len(q8)
    for i in range(N-1):
        t=i/N;ww=w*(1 if n=='d' else .22+.78*t**.55)*S*.92
        a,b=[tuple(int(v*8) for v in q8[j]) for j in(i,i+1)]
        cv2.line(rk,a,b,255,max(2,int(ww+S*.62)),cv2.LINE_AA,3);cv2.line(rw,a,b,255,max(1,int(ww)),cv2.LINE_AA,3)
lk=cv2.GaussianBlur(lake.astype(np.float32),(0,0),.8);lo=cv2.GaussianBlur((dlk<.36).astype(np.float32),(0,0),.8)
k=np.maximum(rk/255.*land,lo)[...,None]*.85;tex=tex*(1-k)+np.float32([58,56,48])*k
w_=np.maximum(rw/255.*land,lk)[...,None];wc=wat+(np.clip(g2-.9,0,1)*-34+paper*4)[...,None]+np.clip(1-cv2.distanceTransform(lake.astype(np.uint8),2,5)/S/4,0,1)[...,None]*lake[...,None]*14
tex=tex*(1-w_)+wc*w_;del k,w_,wc
if 0: aa=np.clip((.88-drd)*S*.9,0,1)*land*(1-snow*.2);blend(.72*aa,[84,60,38])
if 0: aa=np.clip((.56-drd)*S*.9,0,1)*land;blend(.95*aa,[226,204,158])
# --- sea
a=rng.standard_normal((int(H/(.62*S))+3,int(W/(5*S))+3)).astype(np.float32);sw=cv2.resize(a,(W,H),interpolation=cv2.INTER_CUBIC)
mapy=(yy+np.sin(xx/S/1.9+blot*4)*S*.55+blot*4*S);sw=cv2.remap(sw,xx,mapy.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
sea=np.float32([104,136,138])+(blot*7+paper*3)[...,None]+(np.clip(1-dsea/16,0,1)**1.5*20)[...,None]
wk=np.clip((sw-.95)*2.2,0,1)*np.clip(dsea/6,.15,1);sea+=(np.float32([44,66,72])-sea)*(.42*wk[...,None]);sea+=np.clip((-sw-1.1)*2,0,1)[...,None]*13
for d,wd,s_ in((2.2,.22,.42),(4.6,.2,.26),(7.6,.18,.15)):
    ln=np.clip(1-np.abs(dsea+rough*.35-d)/wd,0,1)*s_;sea+=(np.float32([40,58,62])-sea)*ln[...,None]
np.copyto(tex,sea,where=~land[...,None]);del sea,sw,mapy,wk;log('sea')
# --- canyons
q_=[meander(p,2.6,90+i) for i,p in enumerate(CANYONS)];mk=np.zeros((H,W),np.uint8)
for p in q_:
    N=len(p)
    for i in range(N-1):
        ww=(3.2+4.5*np.sin(np.pi*min(1,(i+4)/N))**.7*(1+.35*np.sin(i*.35)));a_,b_=[tuple(int(v*8) for v in px(p[k])) for k in(i,i+1)];cv2.line(mk,a_,b_,255,int(ww*S),cv2.LINE_AA,3)
mm=cv2.GaussianBlur(mk.astype(np.float32)/255,(0,0),.9*S)+rough*.20+cv2.resize(fbm(W//2,H//2,2.5*S/2,4,.6,61),(W,H))*.17;cm=(mm>.5)&(mk>=0)&(cv2.dilate(mk,np.ones((int(3*S),)*2,np.uint8))>0)
dn_=np.zeros((H,W),np.float32);run=np.zeros(W,np.float32)
for y in range(H): run=np.where(cm[y],run+1,0);dn_[y]=run
up_=np.zeros((H,W),np.float32);run=np.zeros(W,np.float32)
for y in range(H-1,-1,-1): run=np.where(cm[y],run+1,0);up_[y]=run
wallh=3.6*S;face=cm&(dn_<wallh+blot*S*.6);u_=dn_/S;band=.5+.5*np.sin(u_*5.2+rough*1.2)
cj=cv2.resize(rng.uniform(.72,1.1,(1,int(W/(.5*S))+1)).astype(np.float32),(W,1),interpolation=cv2.INTER_LINEAR)
fc_=(np.float32([196,116,70])*(1-band[...,None])+np.float32([150,80,50])*band[...,None])*cj[...,None]*(1-.10*u_[...,None]);tex=np.where(face[...,None],fc_,tex)
fl=cm&~face;k_=np.clip(1-up_/(2.2*S),0,1);tex=np.where(fl[...,None],np.float32([138,92,60])+(blot*8+grain*3)[...,None]-(k_*46)[...,None],tex)
thr=np.exp(-((dn_-wallh-(up_))/(1.0*S))**2)*fl;tex=tex*(1-.6*thr[...,None])+np.float32([96,124,82])*.6*thr[...,None]
ed=cv2.morphologyEx(cm.astype(np.uint8),cv2.MORPH_GRADIENT,np.ones((2,2),np.uint8)).astype(np.float32);ed=cv2.GaussianBlur(cv2.dilate(ed,np.ones((max(1,int(S*.28)),)*2,np.uint8)),(0,0),.6)*.8
tex=tex*(1-ed[...,None])+np.float32([60,32,22])*ed[...,None];np.save('canyon.npy',cm[::4,::4]);dens=dens*(~cm)
del fc_,thr,ed,mm,mk,dn_,up_,band,u_
log('canyon')
# --- project
src,cliff=project(Z,~land);yo=src
out=np.empty_like(tex)
for c_ in range(3): out[...,c_]=np.take_along_axis(tex[...,c_],yo,0)
del tex
cs=np.repeat(rng.uniform(.62,1.12,(1,int(W/(.45*S))+1)).astype(np.float32),1,0);cs=cv2.resize(cs,(W,1),interpolation=cv2.INTER_LINEAR)
cc=np.float32([138,106,74])*(cs[...,None]);out=np.where(cliff[...,None]>0,np.broadcast_to(cc,out.shape)+grain[...,None]*5,out)
j=np.zeros((H,W),np.float32);dj=(src[1:]-src[:-1]).astype(np.float32);zz=np.take_along_axis(z,yo,0)
j[1:]=np.clip((dj-1.5*S)/(3*S),0,1);jw=max(1,int(S*.42));j=cv2.dilate(j,cv2.getStructuringElement(2,(jw,jw)));j=cv2.GaussianBlur(j,(0,0),.55)*.88
out=out*(1-j[...,None])+np.float32([44,32,24])*j[...,None]
vl=np.take_along_axis(land,yo,0).astype(np.uint8);e=cv2.morphologyEx(vl,cv2.MORPH_GRADIENT,np.ones((3,3),np.uint8)).astype(np.float32);e=cv2.GaussianBlur(cv2.dilate(e,np.ones((max(1,int(S*.3)),)*2,np.uint8)),(0,0),.6)*.85
out=out*(1-e[...,None])+np.float32([46,34,26])*e[...,None]
log('project')
# --- sprites
def blit(sp,x,y):
    im,ax,ay=sp;h,w=im.shape[:2];x0=int(x)-ax;y0=int(y)-ay
    a,b=max(0,y0),max(0,x0);c,d=min(H,y0+h),min(W,x0+w)
    if c<=a or d<=b:return
    s=im[a-y0:c-y0,b-x0:d-x0];out[a:c,b:d]=out[a:c,b:d]*(1-s[...,3:])+s[...,:3]
TS={k:[tree(k,3.5*S,rng) for _ in range(30)] for k in kinds}
KL=list(TS);ID={id(TS[k][i]):a_*30+i for a_,k in enumerate(KL) for i in range(30)};json.dump(KL,open('kl.json','w'))
fn=cv2.resize(fbm(W//8,H//8,26*S/8,5,.55,31),(W,H));items=[]
step=1.55;ny,nx=int(UH/step),int(UW/step);ty,tx=np.mgrid[0:ny,0:nx]
tx=((tx+rng.uniform(0,1.1,tx.shape))*step*S).ravel().clip(0,W-1);ty=((ty+rng.uniform(0,1.1,ty.shape))*step*S).ravel().clip(0,H-1)
i=(ty.astype(int),tx.astype(int));dn=dens[i];ok=land[i]&(dco[i]>2)&(drv[i]>1.7)&(dlk[i]>1.6)&(dtn[i]>2.5)&(drd[i]>1.1)&(z[i]<5*S)&((delta[i]<.4)|((drv[i]<3.2)&(rng.random(len(tx))<.35)))
ff=fn[i];core=ff>1.35-2.35*dn;sc=rng.random(len(tx))<.012+.05*dn;riv=(drv[i]<5.5)&(arid[i]>.3)&(rng.random(len(tx))<.10)
ok&=((core&(rng.random(len(tx))<.80)&(dn>.04))|sc&(arid[i]<.75)|riv)&~((foff[i]>0)&(rng.random(len(tx))<.95));n=0
for x,y in zip(tx[ok],ty[ok]):
    kw=KW[min(gh-1,int(y/q)),min(gw-1,int(x/q))];kk=kinds[rng.choice(len(kinds),p=(kw**2)/(kw**2).sum())]
    items.append((y,x,TS[kk][rng.integers(30)],0))
log('trees',len(items))
keep=[]
for y,x,sp,t in sorted(items,key=lambda i:i[0]):
    yi,xi=int(min(H-1,y)),int(x);ys=y-Z[yi,xi]
    if src[int(max(0,min(H-1,ys-1))),xi]>y+1.5*S: continue
    keep.append((x/S,ys/S,ID[id(sp)]))
np.save('trees.npy',np.array(keep));np.save('base.npy',out.clip(0,255).astype(np.uint8))
if len(sys.argv)>2:
    for x,y,k in keep: blit(TS[KL[int(k)//30]][int(k)%30],x*S,y*S)
log('sprites')
np.savez_compressed('geo.npz',land=np.packbits(land),shape=land.shape);json.dump(nr,open('roads_km.json','w'))
json.dump([[list(map(float,q)) for q in r] for r in roads],open('roads.json','w'));np.save('out.npy',out.clip(0,255).astype(np.uint8))
Zs=Z[::4,::4];np.save('z.npy',Zs)
log('done',resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1e6)
