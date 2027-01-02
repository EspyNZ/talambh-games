import numpy as np,cv2,numba as nb,sys
from scipy import ndimage as nd
from data import *
S=float(sys.argv[1]) if len(sys.argv)>1 else 4.4
OX,OY=10,10; UW,UH=1924,1967
W,H=int(UW*S),int(UH*S); rng=np.random.default_rng(7)
def fbm(w,h,cell,oct=5,gain=.5,seed=0):
    r=np.random.default_rng(seed); o=np.zeros((h,w),np.float32);a=1;t=0
    for i in range(oct):
        gw,gh=int(w/cell)+4,int(h/cell)+4
        g=r.standard_normal((gh,gw)).astype(np.float32)
        M=np.float32([[cell,0,-1.5*cell],[0,cell,-1.5*cell]])
        o+=a*cv2.warpAffine(g,M,(w,h),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT);t+=a*a;a*=gain;cell=max(cell/2,1.01)
    return o/np.sqrt(t)
def smooth(p,n=14):
    p=np.array(p,float);q=np.vstack([2*p[0]-p[1],p,2*p[-1]-p[-2]]);out=[]
    for i in range(1,len(q)-2):
        t=np.linspace(0,1,n,endpoint=False)[:,None];a,b,c,d=q[i-1:i+3]
        out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t**2+(3*b-a-3*c+d)*t**3))
    return np.vstack(out+[p[-1:]])
def px(p): return (np.asarray(p,float)+[OX,OY])*S
def meander(p,amp,seed):
    q=smooth(p,16);r=np.random.default_rng(seed);n=len(q)
    d=np.gradient(q,axis=0);d/=np.linalg.norm(d,axis=1)[:,None]+1e-9
    k=np.cumsum(np.r_[0,np.linalg.norm(np.diff(q,axis=0),axis=1)])
    w=sum(np.sin(k/l+r.uniform(0,6.3))*g for l,g in((3.2,.45),(6,1),(13,.9)))
    return q+np.c_[-d[:,1],d[:,0]]*(w*amp*np.sin(np.linspace(0,np.pi,n))**.5)[:,None]
# ---- land mask (map units)
def build_land():
    L=np.load('land0.npy').astype(np.uint8);L[:200,:425]=0;L[195:280,1560:1780]=0;L[1540:1820,1560:1790]=0
    big=cv2.morphologyEx(L,cv2.MORPH_OPEN,cv2.getStructuringElement(2,(15,15)))
    # remove ships / tiny label fragments
    lab,n=nd.label(L);sz=nd.sum(L,lab,range(n+1));sl=nd.find_objects(lab)
    islands=np.zeros_like(L)
    for i in range(1,n+1):
        y,x=sl[i-1];cx=(x.start+x.stop)/2;cy=(y.start+y.stop)/2
        ship=any(abs(cx-a)<14 and abs(cy-b)<14 for a,b in[(1300,183),(489,257),(419,401),(101,414),(821,502),(1133,564),(1668,646),(231,991),(511,1014),(84,1142),(1797,1199),(1355,1641),(1430,1790),(812,1844)])
        if sz[i]>300 and not ship: islands[lab==i]=1
    L=big&islands
    # small isles survive opening only partly: restore them
    for i in range(1,n+1):
        if 300<sz[i]<2500: L[(lab==i)&(islands==1)]=1
    def poly(p,v): cv2.fillPoly(L,[np.int32(smooth(p+[p[0]],10))],v)
    poly([(652,280),(690,290),(715,316),(690,308),(664,298)],0) # Cloudgerowa fjord
    poly([(275,678),(310,675),(346,690),(310,700),(280,696)],0) # Inbhir Fuar inlet
    poly([(1545,880),(1590,858),(1650,862),(1700,885),(1732,925),(1742,975),(1734,1030),(1712,1075),(1640,1080),(1560,1000)],1) # Star delta
    poly([(1218,322),(1232,338),(1226,356),(1212,350),(1208,332)],0)
    L=cv2.resize(L,None,fx=4,fy=4,interpolation=cv2.INTER_NEAREST)
    for pts,w0,w1 in FJ:
        q=smooth(pts,12);N=len(q)
        for i in range(N-1): cv2.line(L,tuple(int(v*64+32) for v in q[i]),tuple(int(v*64+32) for v in q[i+1]),0,max(2,int(4*(w0+(w1-w0)*i/N))),cv2.LINE_8,4)
    return (cv2.resize(L.astype(np.float32),None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA)>.5).astype(np.uint8)
FJ=[([(1060,535),(1068,495),(1056,458),(1074,428)],9,4),([(1124,528),(1130,484),(1110,452)],9,4),([(1186,515),(1176,472),(1192,440),(1178,412)],10,4),([(1246,482),(1230,444),(1240,408)],9,4),([(1322,438),(1302,398),(1308,362)],8,4),
([(1118,292),(1162,274),(1192,288)],9,4),([(1232,192),(1216,232),(1226,256)],7,4),([(1378,296),(1334,314),(1302,310)],8,4),([(1475,372),(1438,382),(1412,372)],12,5),([(1170,180),(1176,214),(1192,240)],7,4),
([(915,438),(952,450),(978,438)],8,4),([(912,505),(948,492),(970,468)],8,4),([(1020,384),(1040,386),(1062,378)],8,4),([(1010,545),(1014,512),(1004,488)],8,4),([(1160,318),(1150,332),(1134,340)],8,4),
([(800,278),(760,286),(742,272)],8,4),([(636,352),(676,362),(702,352)],8,4),([(788,384),(752,386),(736,368)],8,4),([(700,484),(712,446),(704,424)],7,4),([(630,310),(660,318),(676,336)],6,3),
([(92,672),(130,670),(156,660)],7,4),([(150,812),(190,826),(214,824)],6,3),([(180,535),(232,550),(262,538)],9,4),([(580,598),(540,622),(516,614)],8,4),([(1410,596),(1372,606),(1354,598)],7,4),([(1138,575),(1136,606),(1146,622)],6,3),([(1290,550),(1300,578),(1292,596)],6,3),
([(420,990),(416,950),(408,922),(399,904)],15,9)]

def seg_dist(polys,w,h,maxd):
    """distance in px to polylines, returns dist"""
    m=np.full((h,w),255,np.uint8)
    for p in polys: cv2.polylines(m,[np.int32(px(p)*8)],False,0,1,cv2.LINE_8,3)
    return cv2.distanceTransform(m,cv2.DIST_L2,5)
@nb.njit(cache=True)
def stamp(h,hat,kind,pk,prof):
    HH,WW=h.shape
    for i in range(pk.shape[0]):
        cx,cy,R,A,typ=pk[i,0],pk[i,1],pk[i,2],pk[i,3],pk[i,4]
        p=prof[i%prof.shape[0]]
        R2=R*1.5
        for y in range(max(0,int(cy-R2)),min(HH,int(cy+R2)+1)):
            for x in range(max(0,int(cx-R2)),min(WW,int(cx+R2)+1)):
                dx=x-cx;dy=y-cy;r=np.sqrt(dx*dx+dy*dy)
                if r>R2: continue
                rn=r/R
                a=np.arctan2(dy,dx)/6.2831853+.5+ .035*np.sin(rn*7+p[3]*9)*rn
                a=a%1.0
                f=a*720;j=int(f);fr=f-j
                spur=p[j%720]*(1-fr)+p[(j+1)%720]*fr
                q=rn/(1+.42*spur)
                if q>=1: continue
                v=A*(1-q)*(.86+.14*(1-q)) if typ<2 else min(A*.62,A*(1-q)*1.9)
                v+=A*.05*spur*q*(1-q)*4
                if v>h[y,x]:
                    h[y,x]=v;hat[y,x]=a*(1000)+ (i*37)%997;kind[y,x]=int(typ)+1+ (0 if q>.0 else 0)
@nb.njit(parallel=True,cache=True)
def project(z,sea):
    HH,WW=z.shape
    src=np.empty((HH,WW),np.int32);cl=np.zeros((HH,WW),np.uint8)
    for x in nb.prange(WW):
        for y in range(HH): src[y,x]=y
        for y in range(HH-1):
            lo=y-z[y,x];hi=y+1-z[y+1,x]
            a=int(np.floor(lo));b=int(np.floor(hi))
            if b>a:
                c=1 if (not sea[y,x]) and sea[y+1,x] else 0
                for r in range(max(a,0),min(b,HH)): src[r,x]=y;cl[r,x]=c
    return src,cl
