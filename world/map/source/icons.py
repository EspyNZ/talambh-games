import cv2,numpy as np
INK=(38,28,22)
class Can:
    def __init__(s,w,h,ss=4): s.ss=ss;s.w=w;s.h=h;s.c=np.zeros((h*ss,w*ss,3),np.uint8);s.c[:]=(60,48,38);s.a=np.zeros((h*ss,w*ss),np.uint8)
    def poly(s,p,col,lw=.9,ink=INK):
        q=np.int32(np.array(p,float)*s.ss*16)
        cv2.fillPoly(s.c,[q],col,cv2.LINE_8,4);cv2.fillPoly(s.a,[q],255,cv2.LINE_8,4)
        if lw: 
            t=max(1,int(round(lw*s.ss)));cv2.polylines(s.c,[q],True,ink,t,cv2.LINE_8,4);cv2.polylines(s.a,[q],True,255,t,cv2.LINE_8,4)
    def line(s,p,col=INK,lw=.8):
        q=np.int32(np.array(p,float)*s.ss*16);t=max(1,int(round(lw*s.ss)))
        cv2.polylines(s.c,[q],False,col,t,cv2.LINE_8,4);cv2.polylines(s.a,[q],False,255,t,cv2.LINE_8,4)
    def out(s):
        a=s.a.astype(np.float32)/255;c=s.c.astype(np.float32)*a[...,None]
        a2=cv2.resize(a,(s.w,s.h),interpolation=cv2.INTER_AREA);c2=cv2.resize(c,(s.w,s.h),interpolation=cv2.INTER_AREA)
        return np.dstack([c2,a2])  # premultiplied
def var(c,r,k=14): return tuple(int(np.clip(v+k*r,0,255)) for v in c)
def tree(kind,u,r):
    """u = tree height px"""
    pal={'conifer':((62,84,54),(40,58,40)),'snow':((112,126,112),(62,80,72)),'dark':((56,64,50),(34,40,34)),'redpine':((128,64,44),(84,40,32)),'mix':((82,98,58),(52,66,42)),
    'broad':((104,112,58),(68,76,40)),'autumn':((146,108,54),(98,74,40)),'jungle':((70,98,50),(42,64,36)),'palm':((116,120,66),(76,80,44)),'cypress':((78,92,54),(48,60,38))}
    if kind=='cypress' and r.random()<.55: kind='olive'
    pal['olive']=((132,132,84),(86,88,54))
    if kind=='mix': kind=['conifer','broad','autumn'][r.integers(3)]
    if kind=='autumn' and r.random()<.45: kind='broad'
    a,b=pal[kind];n=r.normal();a=var(a,n,7);b=var(b,n,5);H=u*r.uniform(.8,1.15);w=int(H*1.3)+4;h=int(H)+4;c=Can(w,h);x=w/2;y=h-2;lw=max(.5,u*.055)
    if kind in('conifer','snow','dark','redpine'):
        half=H*.28;pts=[];pr=[]
        for i in range(4):
            t=i/3;pts.append((x-half*(.25+.75*t),y-H*.12-(1-t)*H*.66));pts.append((x-half*(.08+.5*t),y-H*.12-(1-t)*H*.66))
        for i in range(4):
            t=i/3;pr.append((x+half*(.25+.75*t),y-H*.12-(1-t)*H*.66));pr.append((x+half*(.08+.5*t),y-H*.12-(1-t)*H*.66))
        c.line([(x,y),(x,y-H*.15)],INK,lw*2);c.poly([(x,y-H)]+pts+pr[::-1],a,lw)
        c.poly([(x,y-H)]+[(x,y-H*.12)]+pr[::-1],b,0)
        if kind=='snow': c.poly([(x,y-H*.98),(x-half*.62,y-H*.42),(x-half*.05,y-H*.5)],(226,228,222),0)
    elif kind=='palm':
        q=r.uniform(-.12,.12)*H;tx,ty=x+q,y-H*.72;c.line([(x,y),(x+q*.3,y-H*.4),(tx,ty)],(96,70,46),lw*2.4)
        for t in (-2.9,-2.35,-1.57,-.8,-.25,.25,2.9):
            e=(tx+H*.42*np.cos(t),ty+H*.3*np.sin(t)+H*.06);m=(tx+H*.24*np.cos(t),ty+H*.28*np.sin(t)-H*.05);m2=(m[0],m[1]+H*.1);c.poly([(tx,ty),m,e,m2],a if t<-1.5 else b,lw*.7)
    elif kind=='cypress':
        c.line([(x,y),(x,y-H*.2)],INK,lw*2);w2=H*.14;c.poly([(x,y-H),(x-w2*.7,y-H*.7),(x-w2,y-H*.3),(x-w2*.5,y-H*.1),(x+w2*.5,y-H*.1),(x+w2,y-H*.3),(x+w2*.7,y-H*.7)],a,lw);c.poly([(x,y-H),(x,y-H*.1),(x+w2*.5,y-H*.1),(x+w2,y-H*.3),(x+w2*.7,y-H*.7)],b,0)
    else:
        if kind=='olive': H*=.72
        c.line([(x,y),(x,y-H*.35)],INK,lw*2);R=H*.34;th=np.linspace(0,2*np.pi,15)[:-1]
        ra=R*(1+.14*r.standard_normal(14));q=np.c_[x+ra*np.cos(th)*1.12,y-H*.58+ra*np.sin(th)*.95];c.poly(q,b,lw)
        c.poly(np.c_[x-R*.2+ra*.62*np.cos(th),y-H*.66+ra*.55*np.sin(th)],a,0)
    return c.out(),w//2,h-2
STY={'red':((150,80,54),(214,192,152)),'slate':((104,96,90),(196,180,150)),'hold':((112,104,96),(178,168,150)),'sand':((204,164,110),(226,196,146)),'north':((120,88,62),(172,146,112)),'dark':((70,64,72),(150,142,132)),'ruin':((176,150,112),(196,172,132))}
def house(c,x,y,s,st,r):
    roof,wall=STY[st];roof=var(roof,r.normal(),12);wall=var(wall,r.normal(),8);w=s*r.uniform(.85,1.25);h=s*.55;lw=max(.45,s*.075)
    if st=='sand':
        h=s*r.uniform(.6,1.05);c.poly([(x-w/2,y),(x-w/2,y-h),(x+w/2,y-h),(x+w/2,y)],wall,lw);c.poly([(x+w*.12,y),(x+w*.12,y-h),(x+w/2,y-h),(x+w/2,y)],var(roof,-1,18),0)
        if r.random()<.12: 
            th=np.linspace(np.pi,2*np.pi,9);c.poly(np.c_[x+w*.33*np.cos(th),y-h+w*.36*np.sin(th)],(106,142,146),lw)
        return
    d=1 if r.random()<.5 else -1;hr=h*(1.5 if st=='north' else 1.05)
    c.poly([(x-w/2,y),(x-w/2,y-h),(x+w/2,y-h),(x+w/2,y)],wall,lw)
    c.poly([(x+d*w*.1,y),(x+d*w*.1,y-h),(x+d*w*.5,y-h),(x+d*w*.5,y)],var(wall,-1,40),0)
    c.poly([(x-w*.6,y-h*.9),(x-w*.3*(1),y-h-hr),(x+w*.3,y-h-hr),(x+w*.6,y-h*.9)],roof,lw);
    if d>0:c.poly([(x+w*.1,y-h),(x+w*.12,y-h-hr*.9),(x+w*.3,y-h-hr*.9),(x+w*.55,y-h)],var(roof,-1,26),0)
def tower(c,x,y,w,h,st,cone=True):
    roof,wall=STY[st];lw=max(.5,w*.1)
    c.poly([(x-w/2,y),(x-w/2,y-h),(x+w/2,y-h),(x+w/2,y)],wall,lw);c.poly([(x+w*.05,y),(x+w*.05,y-h),(x+w/2,y-h),(x+w/2,y)],var(wall,-1,46),0)
    c.poly([(x-w*.12,y-h*.55),(x-w*.12,y-h*.75),(x+w*.06,y-h*.75),(x+w*.06,y-h*.55)],INK,0)
    if st=='sand' and cone:
        th=np.linspace(np.pi,2*np.pi,11);c.poly(np.c_[x+w*.55*np.cos(th),y-h+w*.8*np.sin(th)],(98,140,146),lw)
    elif cone: c.poly([(x-w*.65,y-h),(x,y-h-w*1.5),(x+w*.65,y-h)],roof,lw);c.poly([(x+w*.05,y-h),(x,y-h-w*1.5),(x+w*.65,y-h)],var(roof,-1,28),0)
    else:
        for i in(-.42,0,.42): c.poly([(x+i*w-w*.12,y-h),(x+i*w-w*.12,y-h-w*.22),(x+i*w+w*.12,y-h-w*.22),(x+i*w+w*.12,y-h)],wall,lw*.7)
def wall(c,x,y,a,b,st,s,front):
    _,wl=STY[st];th=np.linspace(0,np.pi,9) if front else np.linspace(np.pi,2*np.pi,9)
    q=[(x+a*np.cos(t),y+b*np.sin(t)) for t in th];hh=s*.75
    for p0,p1 in zip(q[:-1],q[1:]): 
        c.poly([p0,p1,(p1[0],p1[1]-hh),(p0[0],p0[1]-hh)],var(wl,-1,22 if (p0[0]+p1[0])/2<x else 52),max(.5,s*.08))
    for i,p in enumerate(q):
        if i%2==0: tower(c,p[0],p[1]+s*.1,s*.55,s*1.25,st,False)
def icon(tier,st,S,r):
    s=S*2.05  # house size
    a,b,n={'capital':(13,6.6,75),'city':(9.5,4.8,40),'town':(5.8,2.7,15),'village':(3.4,1.5,5),'hold':(8,3,0),'ruin':(12,5,0),'fort':(4.5,1.6,0)}[tier];a*=S;b*=S
    w=int(2*a+6*S);h=int(2*b+17*S);c=Can(w,h);x=w/2;y=h-b-2*S
    if tier in('capital','city','town','village'):
        walled=tier in('capital','city')
        if walled: wall(c,x,y,a,b,st,s*1.05,False)
        pts=[];k=0
        while len(pts)<n and k<4000:
            k+=1;t=r.uniform(0,6.283);q=np.sqrt(r.uniform(0,1))*.9;p=(x+a*q*np.cos(t),y+b*q*np.sin(t))
            if all(((p[0]-o[0])/1.1)**2+((p[1]-o[1])*1.9)**2>(s*.8)**2 for o in pts): pts.append(p)
        big=[]
        if tier=='capital': big=[(x-s*1.5,y-s*.5,s*.95,s*3.2),(x,y-s*.3,s*1.35,s*4.1),(x+s*1.5,y-s*.4,s*.95,s*2.9)]
        elif tier=='city': big=[(x-s*.7,y-s*.2,s*.8,s*2.4),(x+s*.6,y,s*.95,s*2.9)]
        elif tier=='town': big=[(x+s*.3,y-s*.2,s*.7,s*1.8)]
        it=[(p[1],0,p) for p in pts if all(abs(p[0]-g[0])>s*.7 or p[1]>g[1] or p[1]<g[1]-s for g in big)]+[(g[1],1,g) for g in big]
        for _,t,p in sorted(it,key=lambda q:q[0]):
            if t: tower(c,*p,st)
            else: house(c,p[0],p[1],s,st,r)
        if walled: wall(c,x,y,a,b,st,s*1.05,True)
    elif tier in('hold','fort'):
        roof,wl=STY[st];g=s*(1.25 if tier=='hold' else .9);y=h-2*S
        if tier=='hold':
            q=[(x-g*2.4,y),(x-g*2.1,y-g*1.5),(x-g*1.3,y-g*2.1),(x-g*.6,y-g*3.3),(x+g*.3,y-g*2.9),(x+g*1.2,y-g*2.3),(x+g*2,y-g*1.4),(x+g*2.5,y)]
            c.poly(q,(150,134,114),S*.32);c.poly([(x+g*.3,y),(x-g*.1,y-g*3),(x+g*.3,y-g*2.9),(x+g*1.2,y-g*2.3),(x+g*2,y-g*1.4),(x+g*2.5,y)],(112,98,84),0)
            for i in range(9): u=-2+4*i/8;c.line([(x+g*u,y-g*.2),(x+g*u*.72,y-g*(1.6-abs(u)*.35))],(78,64,52),S*.13)
        tower(c,x-g*1.25,y,g*.62,g*2.1,st,False);tower(c,x+g*1.25,y,g*.62,g*2.1,st,False)
        c.poly([(x-g,y),(x-g,y-g*1.5),(x+g,y-g*1.5),(x+g,y)],wl,S*.26)
        th=np.linspace(np.pi,2*np.pi,11);arc=[(x-g*.55,y)]+[(x+g*.55*np.cos(t),y-g*.55+g*.55*np.sin(t)) for t in th]+[(x+g*.55,y)]
        c.poly(arc,(34,24,20),S*.2);
        if tier=='hold': c.poly([(x-g*.3,y),(x-g*.3,y-g*.4),(x+g*.3,y-g*.4),(x+g*.3,y)],(206,140,62),0)
    elif tier=='ruin':
        roof,wl=STY[st];lw=S*.2
        for i in range(26):
            t=r.uniform(0,6.28);q=np.sqrt(r.random());X=x+a*q*np.cos(t);Y=y+b*q*np.sin(t)
            pts.append((X,Y)) if i else None or (pts:=[(X,Y)])
        for X,Y in sorted(pts,key=lambda p:p[1]):
            k=1-min(1,abs(X-x)/a);W=s*r.uniform(.45,.9);Hh=s*(.35+3.1*k*r.uniform(.4,1.1))
            j=[(X-W/2,Y),(X-W/2,Y-Hh*r.uniform(.7,1)),(X-W*.15,Y-Hh*r.uniform(.8,1.1)),(X+W*.1,Y-Hh*r.uniform(.6,.85)),(X+W/2,Y-Hh*r.uniform(.5,.9)),(X+W/2,Y)]
            c.poly(j,var(wl,r.normal(),12),lw);c.poly([(X+W*.1,Y),j[3],j[4],j[5]],var(wl,-1,52),0)
            if Hh>s*1.3: c.poly([(X-W*.2,Y-Hh*.35),(X-W*.2,Y-Hh*.55),(X+W*.05,Y-Hh*.55),(X+W*.05,Y-Hh*.35)],INK,0)
        th=np.linspace(np.pi,1.75*np.pi,9);c.line([(x+s*2.4+s*np.cos(t),y+b*.4-s*1.6+s*np.sin(t)) for t in th],wl,S*.7)
    return c.out(),w//2,int(y)
def ship(S,r):
    k=S*1.0;w=int(9*k);h=int(9*k);c=Can(w,h);x=w/2;y=h-2*k;lw=S*.16
    c.line([(x,y),(x,y-6*k)],INK,S*.2)
    c.poly([(x-2*k,y-1.7*k),(x-1.5*k,y-3.6*k),(x-1.8*k,y-5.3*k),(x+1.6*k,y-5.3*k),(x+2.2*k,y-3.5*k),(x+1.7*k,y-1.7*k)],(222,206,172),lw)
    c.poly([(x-3.4*k,y-1.4*k),(x-2.2*k,y+.5*k),(x+2.2*k,y+.5*k),(x+3.6*k,y-1.6*k),(x+2.4*k,y-.8*k),(x-2.2*k,y-.8*k)],(112,74,48),lw)
    for d in(-1,1): c.line([(x-3.6*k,y+(.9)*k),(x+3.8*k,y+.9*k)],(196,206,196),S*.14)
    return c.out(),w//2,int(y)
