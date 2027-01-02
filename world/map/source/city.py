"""City models: one drawing style per people. Painted light from the left, ink outline, warm paper colours."""
import numpy as np,cv2
from icons import Can,var,INK,tree
PI=np.pi
def arc(x,y,rx,ry,a=PI,b=2*PI,n=13): t=np.linspace(a,b,n);return list(zip(x+rx*np.cos(t),y+ry*np.sin(t)))
class B:
    def __init__(s,c,r,u): s.c=c;s.r=r;s.u=u;s.lw=max(.55,u*.055)
    def box(s,x,y,w,h,col,shade=-1,f=.38):
        c=s.c;c.poly([(x-w/2,y),(x-w/2,y-h),(x+w/2,y-h),(x+w/2,y)],col,s.lw);k=x+w/2-w*f;c.poly([(k,y),(k,y-h),(x+w/2,y-h),(x+w/2,y)],var(col,shade,34),0)
        c.line([(x-w/2,y),(x-w/2,y-h),(x+w/2,y-h),(x+w/2,y),(x-w/2,y)],INK,s.lw)
    def win(s,x,y,w,h,col=(44,32,26)): s.c.poly([(x-w/2,y),(x-w/2,y-h),(x+w/2,y-h),(x+w/2,y)],col,0)
    def gable(s,x,y,w,h,roof,wall,rh=1.0,timber=False,thatch=False,snow=False):
        d=1 if s.r.random()<.5 else -1;c=s.c;g=w*.36;hr=h*rh;L,Rr=x-w/2,x+w/2
        # gable end on side d, long roof on other
        s.box(x,y,w,h,wall,-1,.0001)
        xe=(Rr-g,Rr) if d>0 else (L,L+g);ax=sum(xe)/2
        c.poly([(xe[0],y),(xe[0],y-h),(ax,y-h-hr),(xe[1],y-h),(xe[1],y)],var(wall,-1 if d>0 else .6,26),s.lw)
        o=w*.05;far=L-o if d>0 else Rr+o
        c.poly([(ax,y-h-hr),(xe[0] if d>0 else xe[1],y-h+o),(far,y-h+o),(far+(g*.42 if d>0 else -g*.42),y-h-hr)],var(roof,.5 if d<0 else 0,16),s.lw)
        if thatch: pass
        elif w>s.u*.8:
            for k in(.35,.7): yy=y-h-hr*(1-k);c.line([(far+(g*.42*(1-k)+o if d>0 else -g*.42*(1-k)-o),yy),((ax+(xe[0]-ax)*k) if d>0 else (ax+(xe[1]-ax)*k),yy)],var(roof,-1,24),s.lw*.5)
        if timber:
            for t in(.25,.6): X=(L+(w-g)*t) if d>0 else (L+g+(w-g)*t);c.line([(X,y),(X,y-h)],(74,48,34),s.lw*.9)
            c.line([(xe[0],y-h),(xe[1],y-h)],(74,48,34),s.lw*.9);c.line([(ax,y-h-hr),(ax,y-h*.4)],(74,48,34),s.lw*.9)
        s.win(ax,y-h*.15,w*.1,h*.45)
    def tower(s,x,y,w,h,wall,roof=None,rh=1.5,cren=False,win=True):
        s.box(x,y,w,h,wall)
        if cren:
            for i in(-.42,0,.42): s.c.poly([(x+i*w-w*.13,y-h+.1),(x+i*w-w*.13,y-h-w*.24),(x+i*w+w*.13,y-h-w*.24),(x+i*w+w*.13,y-h+.1)],wall,s.lw*.7)
        if roof is not None:
            s.c.poly([(x-w*.64,y-h),(x,y-h-w*rh),(x+w*.64,y-h)],roof,s.lw);s.c.poly([(x+w*.1,y-h),(x,y-h-w*rh),(x+w*.64,y-h)],var(roof,-1,30),0)
        if win: s.win(x-w*.05,y-h*.62,w*.16,min(h*.2,w*.5))
    def dome(s,x,y,w,col,k=1.0,tip=True):
        s.c.poly(arc(x,y,w/2,w*.55*k)+[(x-w/2,y)],col,s.lw);s.c.poly(arc(x+w*.12,y,w*.38,w*.5*k,1.55*PI,2*PI)+[(x+w*.12,y)],var(col,-1,26),0)
        if tip: s.c.line([(x,y-w*.55*k),(x,y-w*.55*k-w*.22)],INK,s.lw*1.1)
    def onion(s,x,y,w,col):
        q=[(x-w*.3,y),(x-w*.55,y-w*.35),(x-w*.45,y-w*.7),(x-w*.12,y-w*1.0),(x,y-w*1.5),(x+w*.12,y-w*1.0),(x+w*.45,y-w*.7),(x+w*.55,y-w*.35),(x+w*.3,y)]
        s.c.poly(q,col,s.lw);s.c.poly(q[4:]+[(x+w*.1,y)],var(col,-1,26),0)
    def wall(s,x,y,a,b,h,col,front,tw,roof=None,n=9,cren=False,gate=True):
        th=np.linspace(0,PI,n) if front else np.linspace(PI,2*PI,n);q=[(x+a*np.cos(t),y+b*np.sin(t)) for t in th]
        for p0,p1 in zip(q[:-1],q[1:]):
            mid=(p0[0]+p1[0])/2;s.c.poly([p0,p1,(p1[0],p1[1]-h),(p0[0],p0[1]-h)],var(col,-1,8 if mid<x else 36),s.lw)
        for i,p in enumerate(q):
            if i%2==0: s.tower(p[0],p[1]+h*.1,tw,h*1.55,col,roof,1.2,cren=roof is None,win=False)
        if front and gate: g=h*.42;s.c.poly([(x-g,y+b),(x-g,y+b-h*.5)]+arc(x,y+b-h*.5,g,g)+[(x+g,y+b)],(40,28,22),s.lw)
    def tree(s,x,y,k,h):
        im,ax,ay=tree(k,h*s.c.ss,s.r);ss=s.c.ss;X=int(x*ss)-ax;Y=int(y*ss)-ay;hh,ww=im.shape[:2]
        if X<0 or Y<0 or Y+hh>s.c.c.shape[0] or X+ww>s.c.c.shape[1]: return
        a=im[...,3:];m=s.c.c[Y:Y+hh,X:X+ww];s.c.c[Y:Y+hh,X:X+ww]=(m*(1-a)+im[...,:3]).astype(np.uint8);A=s.c.a[Y:Y+hh,X:X+ww];s.c.a[Y:Y+hh,X:X+ww]=np.maximum(A,(a[...,0]*255).astype(np.uint8))
# house per people -----------------------------------------------------------
def h_gallo(b,x,y,u): b.gable(x,y,u*b.r.uniform(.95,1.35),u*.5,(104,110,118),(158,154,144),1.0)
def h_cath(b,x,y,u):
    w=u*b.r.uniform(.6,.85);h=u*b.r.uniform(.8,1.5);b.gable(x,y,w,h,(92,88,96),(150,112,92) if b.r.random()<.6 else (186,168,140),.5)
    if b.r.random()<.35: b.box(x-w*.2,y-h*1.3,w*.16,h*.5,(104,70,58))
def h_reda(b,x,y,u):
    w=u*b.r.uniform(1.2,1.7);h=u*.3;c=b.c;b.box(x,y,w*.8,h,(146,132,112));q=[(x-w*.58,y-h*.25)]+arc(x,y-h*.3,w*.55,u*.62,1.02*PI,1.98*PI)+[(x+w*.58,y-h*.25)];c.poly(q,(112,122,70),b.lw)
    c.poly([(x+w*.1,y-h*.25)]+arc(x,y-h*.3,w*.55,u*.62,1.6*PI,1.98*PI)+[(x+w*.58,y-h*.25)],(88,98,56),0);b.win(x-w*.1,y,u*.16,h*.9)
def h_toit(b,x,y,u): b.gable(x,y,u*b.r.uniform(.8,1.1),u*b.r.uniform(.5,.85),(150,66,46) if b.r.random()<.75 else (122,82,54),(222,206,172),1.25,True)
def h_league(b,x,y,u):
    w=u*b.r.uniform(.75,1.05);h=u*b.r.uniform(.6,1.25);col=[(232,208,164),(226,180,138),(214,196,176),(220,170,132),(196,200,180)][b.r.integers(5)]
    b.box(x,y,w,h,col);b.c.poly([(x-w*.58,y-h),(x-w*.32,y-h-u*.32),(x+w*.32,y-h-u*.32),(x+w*.58,y-h)],(184,92,58),b.lw)
    for i in(-.25,.12): b.win(x+i*w,y-h*.45,w*.13,h*.28)
def h_marona(b,x,y,u):
    w=u*b.r.uniform(.9,1.3);h=u*.5;b.gable(x,y,w,h,(190,112,76),(232,222,198),.6)
def h_ibos(b,x,y,u):
    w=u*b.r.uniform(.45,.65);h=u*b.r.uniform(1.0,1.8);col=[(206,116,84),(222,184,122),(176,150,150),(230,214,180),(150,164,150)][b.r.integers(5)]
    b.box(x,y,w,h,col);b.c.poly([(x-w/2,y-h),(x-w/2,y-h-w*.3),(x-w*.2,y-h-w*.3),(x-w*.2,y-h-w*.62),(x+w*.2,y-h-w*.62),(x+w*.2,y-h-w*.3),(x+w/2,y-h-w*.3),(x+w/2,y-h)],col,b.lw)
    for k in(.3,.6,.85): b.win(x-w*.18,y-h*k,w*.16,h*.12);b.win(x+w*.18,y-h*k,w*.16,h*.12)
def h_flat(b,x,y,u,wall=(222,184,132),k=(.45,1.0)):
    w=u*b.r.uniform(.75,1.15);h=u*b.r.uniform(*k);b.box(x,y,w,h,var(wall,b.r.normal(),9));b.c.poly([(x-w/2,y-h),(x-w*.38,y-h-u*.13),(x+w*.6,y-h-u*.13),(x+w/2,y-h)],var(wall,1,22),b.lw*.8);b.win(x-w*.15,y,w*.16,h*.45)
def h_nab(b,x,y,u): h_flat(b,x,y,u,(214,142,104))
def h_delta(b,x,y,u): h_flat(b,x,y,u,(210,178,124))
def h_ur(b,x,y,u): h_flat(b,x,y,u,(188,138,92),(.5,1.1))
def h_karv(b,x,y,u):
    w=u*b.r.uniform(1.0,1.5);h=u*b.r.uniform(.75,1.0);col=var((170,142,110),b.r.normal(),12);q=[(x-w/2,y)]+arc(x,y,w/2,h,PI,2*PI)+[(x+w/2,y)];b.c.poly(q,col,b.lw)
    b.c.poly([(x+w*.1,y)]+arc(x,y,w/2,h,1.6*PI,2*PI),var(col,-1,30),0)
    for t in(.2,.38,.62,.8): a=PI+PI*t;b.c.line([(x+(t-.5)*w*.9,y),(x+w*.5*np.cos(a),y+h*np.sin(a)),(x+w*.56*np.cos(a),y+h*1.22*np.sin(a))],(232,224,200),b.lw*1.1)
    b.c.poly([(x-w*.1,y),(x,y-h*.5),(x+w*.1,y)],(40,28,22),0)
def h_zheva(b,x,y,u): b.gable(x,y,u*b.r.uniform(.75,1.0),u*b.r.uniform(.55,.8),(70,62,74),(146,134,122),1.7,True)
def h_druim(b,x,y,u): b.gable(x,y,u*b.r.uniform(.9,1.3),u*.42,(112,104,104),(166,158,146),.8)
def h_comroi(b,x,y,u):
    w=u*b.r.uniform(.9,1.25);h=u*.3;b.box(x,y,w*.8,h,(178,152,116));b.c.poly([(x-w*.58,y-h*.6),(x,y-h-u*.8),(x+w*.58,y-h*.6)],(190,158,92),b.lw);b.c.poly([(x+w*.1,y-h*.6),(x,y-h-u*.8),(x+w*.58,y-h*.6)],(150,120,68),0);b.win(x,y,w*.16,h)
def h_derwen(b,x,y,u):
    w=u*b.r.uniform(1.3,1.9);s=b.r.uniform(-.12,.12)*u;h=u*.35;b.c.poly([(x-w/2,y),(x-w/2+s,y-h),(x+w/2+s,y-h),(x+w/2,y)],(128,100,68),b.lw);b.c.poly([(x-w*.6,y-h*.8),(x-w*.35+s,y-h-u*.55),(x+w*.1+s,y-h-u*.42),(x+w*.38+s,y-h-u*.6),(x+w*.6,y-h*.8)],(104,112,62),b.lw);b.win(x,y,u*.16,h)
def h_elf(b,x,y,u): b.tower(x,y,u*b.r.uniform(.22,.34),u*b.r.uniform(1.6,3.2),(236,232,222),(150,176,182),2.6)
def h_free(b,x,y,u): b.gable(x,y,u*b.r.uniform(1.0,1.4),u*.45,(124,92,62),(160,128,94),1.0)
HF=dict(gallo=h_gallo,cathair=h_cath,reda=h_reda,toit=h_toit,league=h_league,marona=h_marona,ibos=h_ibos,nab=h_nab,delta=h_delta,ur=h_ur,karv=h_karv,zheva=h_zheva,druim=h_druim,comroi=h_comroi,derwen=h_derwen,elf=h_elf,free=h_free)
HF['vetii']=h_league;HF['qhosh']=lambda b,x,y,u:(h_flat(b,x,y,u,(232,216,186)),b.r.random()<.25 and b.dome(x,y-u*.8,u*.7,(112,160,168)))
# great buildings ------------------------------------------------------------
def temple(b,x,y,w,h,col=(236,228,206),roof=(196,126,88),n=5):
    b.box(x,y,w*1.12,h*.14,col);y-=h*.14;b.box(x,y,w*.96,h*.62,(150,132,112))
    for i in range(n): X=x-w*.45+w*.9*i/(n-1);b.box(X,y,w*.075,h*.62,col)
    y-=h*.62;b.box(x,y,w*1.06,h*.1,col);y-=h*.1;b.c.poly([(x-w*.57,y),(x,y-h*.38),(x+w*.57,y)],col,b.lw);b.c.poly([(x-w*.57,y),(x,y-h*.38),(x+w*.57,y),(x+w*.5,y-h*.02),(x,y-h*.3),(x-w*.5,y-h*.02)],roof,b.lw*.5)
def castle(b,x,y,u,wall,roof,k=1.0,hill=True):
    if hill: b.c.poly([(x-u*2.9,y+u*.5),(x-u*2.2,y-u*.5),(x-u*1.3,y-u*1.05),(x+u*1.3,y-u*1.05),(x+u*2.1,y-u*.4),(x+u*2.8,y+u*.5)],(140,136,96),b.lw);b.c.poly([(x+u*.6,y-u*.2),(x+u*1.2,y-u*1.0),(x+u*2.1,y-u*.4),(x+u*2.8,y+u*.5),(x+u*.9,y+u*.5)],(112,108,78),0);y-=u*.9
    b.tower(x-u*.95,y,u*.55,u*2.3*k,wall,roof,1.7);b.tower(x+u*.95,y,u*.55,u*1.9*k,wall,roof,1.7);b.box(x,y,u*1.5,u*1.2,wall);b.tower(x+u*.1,y-u*.2,u*.8,u*3.2*k,wall,roof,1.7);b.box(x-u*.45,y,u*.9,u*.95,wall);b.c.poly([(x-u*.62,y),(x-u*.62,y-u*.35)]+arc(x-u*.45,y-u*.35,u*.17,u*.2)+[(x-u*.28,y)],(40,28,22),b.lw*.6)
def g_toit(b,x,y,u,t): castle(b,x,y,u*(1.15 if t=='capital' else .95),(186,176,158),(132,58,44))
def g_gallo(b,x,y,u,t):
    castle(b,x,y,u*.95,(128,126,122),(88,92,100),.85)
def g_cath(b,x,y,u,t):
    b.c.poly([(x-u*2.6,y+u*.3),(x-u*1.8,y-u*.9),(x+u*1.5,y-u*1.0),(x+u*2.6,y+u*.3)],(124,120,100),b.lw);castle(b,x-u*.3,y-u*.8,u*.9,(132,124,120),(74,76,88),.9,False)
    for dx,hh in((2.0,2.6),(2.5,2.1),(-2.3,2.3)):
        b.c.poly([(x+u*(dx-.14),y),(x+u*(dx-.09),y-u*hh),(x+u*(dx+.09),y-u*hh),(x+u*(dx+.14),y)],(142,82,64),b.lw)
        for i in range(4): b.c.poly([(p[0],p[1]) for p in arc(x+u*(dx+.16+i*.26),y-u*(hh+.25+i*.24),u*(.15+i*.07),u*(.12+i*.05),0,2*PI,10)],(150-i*6,144-i*6,138-i*6),b.lw*.35)
def g_reda(b,x,y,u,t):
    h_reda(b,x,y,u*1.9)
    b.c.poly([(x+u*1.3,y),(x+u*1.1,y-u*.32),(x+u*2.6,y-u*.38),(x+u*2.4,y)],(70,52,42),b.lw);b.c.line([(x+u*1.85,y-u*.35),(x+u*1.85,y-u*1.6)],INK,b.lw*1.3)
def g_league(b,x,y,u,t):
    b.box(x-u*.6,y,u*1.5,u*1.3,(232,212,170));b.c.poly([(x-u*1.45,y-u*1.3),(x-u*1.1,y-u*1.7),(x-u*.1,y-u*1.7),(x+u*.25,y-u*1.3)],(184,92,58),b.lw)
    for i in range(4): X=x-u*(1.15-i*.36);b.c.poly([(X-u*.11,y),(X-u*.11,y-u*.42)]+arc(X,y-u*.42,u*.11,u*.13)+[(X+u*.11,y)],(60,42,34),0)
    b.tower(x+u*.55,y,u*.46,u*3.4,(222,186,140),(170,80,54),1.6);b.win(x+u*.5,y-u*2.85,u*.24,u*.36)
    if t!='town': b.box(x+u*1.5,y,u*1.1,u*.9,(236,222,190));b.dome(x+u*1.5,y-u*.9,u*1.05,(176,96,66),1.15)
def g_marona(b,x,y,u,t):
    if t!='town':
        for i in range(6): X=x-u*3.4+i*u*.62;Y=y-u*1.0;b.box(X,Y,u*.14,u*1.0,(214,196,164))
        for i in range(5): X=x-u*3.09+i*u*.62;b.c.poly([(X-u*.31,y-u*1.9)]+[(X-u*.24,y-u*1.6)]+arc(X,y-u*1.6,u*.24,u*.2)+[(X+u*.24,y-u*1.6),(X+u*.31,y-u*1.9),(X+u*.31,y-u*2.15),(X-u*.31,y-u*2.15)],(222,206,174),b.lw*.7)
    temple(b,x-u*.2,y,u*2.0,u*1.7)
    if t!='town': b.box(x+u*1.7,y,u*1.3,u*1.0,(230,220,196));b.box(x+u*1.7,y-u*1.0,u*1.0,u*.3,(222,210,184));b.dome(x+u*1.7,y-u*1.3,u*1.15,(168,168,150),1.1)
def g_ibos(b,x,y,u,t):
    b.c.poly(arc(x+u*.2,y+u*.35,u*1.7,u*.55,0,2*PI,26),(112,152,156),b.lw);b.c.poly(arc(x+u*.2,y+u*.3,u*.6,u*.2,0,2*PI,20),(206,184,142),b.lw)
    b.tower(x+u*.2,y+u*.3,u*.5,u*2.2,(232,206,160),(150,70,60),1.5)
    for d in(-1.9,2.2): b.tower(x+u*d,y,u*.5,u*2.5,(214,190,150),(150,70,60),1.3)
    b.c.poly([(x-u*.9,y+u*.5),(x-u*.5,y+u*.5),(x-u*.56,y+u*.64),(x-u*.84,y+u*.64)],(88,58,42),b.lw);b.c.poly([(x-u*.7,y+u*.46),(x-u*.7,y-u*.1),(x-u*.42,y+u*.4)],(232,222,196),b.lw*.6)
def g_nab(b,x,y,u,t):
    R=(206,126,88);L=u*(3.5 if t=='capital' else 2.2);H=u*(4.0 if t=='capital' else 2.3);r=b.r
    top=[(x-L+2*L*i/10,y-H*(.55+.45*np.sin(PI*(i+.6)/11.2))*r.uniform(.9,1.08)) for i in range(11)]
    b.c.poly([(x-L*1.06,y)]+top+[(x+L*1.06,y)],R,b.lw);b.c.poly([(x+L*.35,y)]+top[7:]+[(x+L*1.06,y)],var(R,-1,26),0)
    for k in(.3,.52,.74): b.c.line([(x-L*(1-k*.25),y-H*k),(x+L*(1-k*.3),y-H*k*1.02)],(176,98,68),b.lw*.5)
    w=u*1.15;hh=H*.72
    b.box(x,y,w,hh*.55,(228,160,118));b.box(x,y-hh*.55,w*.92,hh*.1,(236,172,128))
    for i in(-.36,-.12,.12,.36): b.box(x+w*i,y,w*.1,hh*.52,(240,186,142))
    b.win(x,y,w*.16,hh*.38);b.box(x-w*.33,y-hh*.65,w*.2,hh*.24,(232,166,124));b.box(x+w*.33,y-hh*.65,w*.2,hh*.24,(226,158,116));b.box(x,y-hh*.65,w*.26,hh*.26,(240,186,142));b.c.poly([(x-w*.2,y-hh*.91),(x,y-hh*1.08),(x+w*.2,y-hh*.91)],(236,172,128),b.lw)
    for X in np.linspace(-.85,.85,8):
        if abs(X*L)<w*.75: continue
        for k in(.02,.2,.38,.56): 
            if r.random()<.85 and k<.62-.3*abs(X): b.win(x+X*L,y-H*k,u*.15,u*.28,(66,36,28))
def g_delta(b,x,y,u,t):
    s=(222,194,144);b.box(x+u*.2,y,u*2.0,u*.9,s)
    for d in(-.55,.95):
        X=x+u*d;b.c.poly([(X-u*.45,y),(X-u*.34,y-u*1.9),(X+u*.34,y-u*1.9),(X+u*.45,y)],s,b.lw);b.c.poly([(X+u*.1,y),(X+u*.1,y-u*1.9),(X+u*.34,y-u*1.9),(X+u*.45,y)],var(s,-1,34),0);b.box(X,y-u*1.9,u*.8,u*.14,(206,130,84))
    b.win(x+u*.2,y,u*.34,u*.7);b.c.poly([(x-u*1.45,y),(x-u*1.4,y-u*2.6),(x-u*1.31,y-u*2.85),(x-u*1.22,y-u*2.6),(x-u*1.17,y)],(232,210,166),b.lw)
    for d in(-2.0,1.9,2.4): b.tree(x+u*d,y+u*.1,'palm',u*1.5)
def g_ur(b,x,y,u,t):
    n=5 if t=='capital' else 4 if t=='city' else 3;w=u*(n*.95);yy=y;c0=(196,142,94)
    for i in range(n):
        h=u*.62;wi=w*(1-i*.19);q=[(x-wi/2,yy),(x-wi/2+h*.18,yy-h),(x+wi/2-h*.18,yy-h),(x+wi/2,yy)];col=[(196,142,94),(182,122,80),(206,156,104),(160,96,70),(96,132,150)][i%5];b.c.poly(q,col,b.lw);b.c.poly([(x+wi*.16,yy),(x+wi*.15,yy-h),q[2],q[3]],var(col,-1,32),0)
        for k in np.arange(-wi*.4,wi*.45,u*.3): b.c.line([(x+k,yy),(x+k*.97,yy-h)],var(col,-1,22),b.lw*.5)
        yy-=h
    b.c.poly([(x-u*.24,y+u*.08),(x-u*.13,yy),(x+u*.13,yy),(x+u*.24,y+u*.08)],(226,188,136),b.lw);b.box(x,yy,u*.7,u*.5,(88,122,142));b.win(x,yy,u*.2,u*.34)
def g_karv(b,x,y,u,t):
    for d,hh in((-1.5,2.3),(1.6,1.9))[:2 if t!='town' else 1]:
        X=x+u*d;b.c.poly([(X-u*.3,y),(X-u*.16,y-u*hh),(X+u*.16,y-u*hh),(X+u*.3,y)],(226,218,194),b.lw)
        for k in np.arange(.2,hh,.28): b.c.poly(arc(X+b.r.uniform(-.1,.1)*u,y-u*k,u*.11,u*.1,0,2*PI,9),(240,234,214),b.lw*.5);b.win(X+u*.02,y-u*k,u*.05,u*.05)
        b.c.line([(X-u*.3,y-u*hh*.9),(X-u*.45,y-u*hh*1.15)],(236,228,206),b.lw*1.8);b.c.line([(X+u*.3,y-u*hh*.9),(X+u*.45,y-u*hh*1.15)],(236,228,206),b.lw*1.8)
    w=u*2.7;h=u*1.35;b.c.poly([(x-w/2,y)]+arc(x,y,w/2,h)+[(x+w/2,y)],(150,118,88),b.lw);b.c.poly([(x+w*.1,y)]+arc(x,y,w/2,h,1.6*PI,2*PI),(118,90,68),0)
    for tt in np.linspace(.08,.92,8): a=PI+PI*tt;b.c.line([(x+(tt-.5)*w*.95,y),(x+w*.5*np.cos(a),y+h*np.sin(a)),(x+w*.55*np.cos(a),y+h*1.25*np.sin(a))],(238,232,212),b.lw*1.7)
    b.c.poly([(x-u*.25,y)]+arc(x,y-u*.35,u*.25,u*.3)+[(x+u*.25,y)],(40,28,22),b.lw)
def g_zheva(b,x,y,u,t):
    W=(132,124,120);R=(64,58,76);b.tower(x-u*1.0,y,u*.5,u*2.4,W,R,2.8);b.box(x,y,u*1.7,u*1.3,W);b.c.poly([(x-u*.95,y-u*1.3),(x-u*.5,y-u*2.2),(x+u*.5,y-u*2.2),(x+u*.95,y-u*1.3)],R,b.lw);b.tower(x+u*.1,y-u*.5,u*.6,u*2.5,W,None);b.onion(x+u*.1,y-u*3.0,u*.8,(84,92,96));b.tower(x+u*1.1,y,u*.45,u*1.9,W,R,2.8)
    for i in(-.5,-.1,.35): b.win(x+u*i,y-u*.35,u*.13,u*.5,(214,160,80))
def g_druim(b,x,y,u,t):
    g=u*(1.45 if t in('capital','greathold') else 1.05 if t=='hold' else .8);q=[(-2.7,0),(-2.2,-1.5),(-1.5,-2.2),(-.8,-3.7),(-.1,-3.1),(.5,-3.9),(1.2,-2.6),(1.9,-1.9),(2.7,0)]
    b.c.poly([(x+a*g,y+c*g) for a,c in q],(152,138,122),b.lw);b.c.poly([(x+a*g,y+c*g) for a,c in[(.5,0),(.2,-2),(.5,-3.9),(1.2,-2.6),(1.9,-1.9),(2.7,0)]],(114,102,92),0)
    b.c.poly([(x+a*g,y+c*g) for a,c in[(-1.1,-3.0),(-.8,-3.7),(-.45,-3.35),(-.7,-2.9)]],(236,232,222),0);b.c.poly([(x+a*g,y+c*g) for a,c in[(.25,-3.45),(.5,-3.9),(.78,-3.4),(.5,-3.1)]],(226,222,214),0)
    for i in range(9): k=-2.1+4.2*i/8;b.c.line([(x+g*k,y-g*.2),(x+g*k*.7,y-g*(1.7-abs(k)*.35))],(84,70,60),b.lw*.5)
    S=(184,176,162)
    for d in(-1.3,1.3): b.tower(x+g*d,y,g*.6,g*2.0,S,None,cren=True)
    b.box(x,y,g*2.0,g*1.55,S,f=.25);b.box(x,y-g*1.55,g*2.2,g*.2,(200,192,178))
    for i in(-.78,.78): b.box(x+g*i,y,g*.22,g*1.5,(204,196,182))
    b.c.poly([(x-g*.52,y),(x-g*.52,y-g*.55),(x-g*.3,y-g*1.15),(x+g*.3,y-g*1.15),(x+g*.52,y-g*.55),(x+g*.52,y)],(34,24,20),b.lw);b.c.poly([(x-g*.3,y),(x-g*.3,y-g*.4),(x-g*.16,y-g*.75),(x+g*.16,y-g*.75),(x+g*.3,y-g*.4),(x+g*.3,y)],(222,150,66),0)
    for X,Y in((-1.9,-.5),(1.95,-.6),(-1.6,-1.2),(1.5,-1.9),(-.6,-2.3)): b.win(x+g*X,y+g*Y,g*.1,g*.14,(232,170,80))
def g_zik(b,x,y,u,t):
    k={'city':1.0,'town':.72,'village':.52}[t];L=u*3.3*k;H=u*3.6*k;r=b.r;R=(192,112,70)
    for side in(-1,1):
        q=[(x+side*L*1.15,y),(x+side*L*1.2,y-H*.9),(x+side*L*.95,y-H*1.02),(x+side*L*.36,y-H*.98),(x+side*L*.28,y-H*.6),(x+side*L*.34,y-H*.3),(x+side*L*.22,y)]
        b.c.poly(q,R if side<0 else (160,88,58),b.lw)
        for j in(.2,.4,.62,.8): b.c.line([(x+side*L*1.17,y-H*j),(x+side*L*.32,y-H*j*1.02)],(142,76,50),b.lw*.6)
    b.c.poly([(x-L*.24,y),(x-L*.32,y-H*.3),(x+L*.32,y-H*.3),(x+L*.24,y)],(96,60,44),0)
    for j,sg in((.34,.1),(.56,.13),(.84,.1)):
        t_=np.linspace(0,1,9);b.c.line([(x-L*.36+L*.72*v,y-H*j+H*sg*4*v*(1-v)) for v in t_],(232,206,158),b.lw*1.6)
    n=int(16*k+3)
    for i in range(n):
        side=-1 if i%2 else 1;X=x+side*L*r.uniform(.4,1.02);Y=y-H*(.1+.78*((i//2+.5)/(n/2)))+r.uniform(-.1,.1)*u;w=u*.46;h=u*.42
        b.c.line([(X,Y-h),(X,Y-h-u*.5)],(232,206,158),b.lw*.7);b.box(X,Y,w,h,(206,170,116));b.c.poly(arc(X,Y-h,w*.72,u*.3)+[(X-w*.72,Y-h)],(126,142,84) if r.random()<.7 else (176,92,72),b.lw);b.win(X,Y-h*.2,w*.24,h*.4,(240,196,104))
def g_comroi(b,x,y,u,t): h_comroi(b,x,y,u*1.9);b.c.line([(x+u*1.6,y),(x+u*1.6,y-u*2.2)],INK,b.lw*1.4);b.c.poly([(x+u*1.6,y-u*2.2),(x+u*2.3,y-u*2.0),(x+u*1.6,y-u*1.7)],(150,50,40),b.lw)
def g_derwen(b,x,y,u,t): b.tree(x,y-u*.4,'broad',u*4.2);h_derwen(b,x+u*.3,y,u*1.6)
def g_elf(b,x,y,u,t):
    for d,h,w in((-2.2,3.2,.4),(2.3,2.9,.4),(-1.3,4.6,.5),(1.35,5.0,.5),(0,7.0,.75)): b.tower(x+u*d,y,u*w,u*h,(238,234,224),(146,178,186),3.0);b.box(x+u*d,y-u*h*.72,u*w*1.35,u*.12,(206,196,160))
    b.c.line(arc(x-u*.65,y-u*3.3,u*.65,u*.4),(224,218,200),b.lw*2.2);b.c.line(arc(x+u*.67,y-u*3.6,u*.67,u*.4),(224,218,200),b.lw*2.2)
def g_free(b,x,y,u,t): h_free(b,x,y,u*1.8);b.tower(x+u*1.5,y,u*.4,u*1.9,(150,120,88),(96,70,52),1.3)
GF=dict(gallo=g_gallo,cathair=g_cath,reda=g_reda,toit=g_toit,league=g_league,marona=g_marona,ibos=g_ibos,nab=g_nab,delta=g_delta,ur=g_ur,karv=g_karv,zheva=g_zheva,druim=g_druim,comroi=g_comroi,derwen=g_derwen,elf=g_elf,free=g_free,vetii=g_league)
def g_qhosh(b,x,y,u,t): b.box(x,y,u*2.2,u*1.1,(236,224,196));b.dome(x,y-u*1.1,u*1.7,(104,156,166),1.1);b.tower(x-u*1.5,y,u*.34,u*3.0,(238,228,204),(104,156,166),1.3);b.tower(x+u*1.5,y,u*.34,u*3.0,(238,228,204),(104,156,166),1.3)
GF['qhosh']=g_qhosh
WALL=dict(gallo=((136,134,128),None),cathair=((146,136,126),None),toit=((178,168,148),(128,58,44)),league=((222,202,162),None),marona=((226,214,188),(184,106,72)),ibos=((212,188,148),(150,70,60)),nab=((210,150,110),None),delta=((206,174,120),None),ur=((184,132,86),None),zheva=((122,116,114),(64,58,76)),druim=((174,166,152),None),elf=((234,230,220),(146,178,186)),vetii=((222,202,162),None),qhosh=((232,218,188),None))
FLORA=dict(gallo='conifer',cathair=None,reda='mix',toit='broad',league='broad',marona='cypress',ibos='cypress',nab='palm',delta='palm',ur='palm',karv=None,zheva='dark',druim='conifer',comroi='broad',derwen='broad',elf='cypress',free='conifer',vetii='cypress',qhosh='palm')
TI={'capital':(11.5,5.2,78),'city':(8.2,3.8,40),'town':(5.2,2.2,15),'village':(3.2,1.2,5),'fort':(3.6,1.2,3)}
def model(cul,tier,S,seed):
    """returns premultiplied RGBA float, anchor x,y. S px per map unit"""
    r=np.random.default_rng(seed);u=S*1.55*(1.12 if tier=='village' else 1)
    if tier in('hold','greathold') or cul=='zik' or (cul=='druim' and tier=='capital'):
        w=int(u*(10 if tier in('capital','greathold') else 8));h=int(u*(8 if tier in('capital','greathold') else 6));c=Can(w,h,3);b=B(c,r,u);x,y=w/2,h-u*1.0;cap=tier=='capital'
        if cul=='zik': g_zik(b,x,y,u*1.0,tier)
        else:
            if cap: u*=1.15;b.u=u
            g_druim(b,x,y,u*(1.0 if tier!='hold' else .9),tier)
        for i in range(5 if cul!='zik' else 0): b.tree(x+r.uniform(-4,4)*u*.8,y+r.uniform(.1,.5)*u,'conifer',u*1.1)
        return c.out(),w//2,int(y)
    a,bb,n=TI[tier];a*=S;bb*=S
    if cul=='nab' and tier=='capital': n=26
    w=int(2*a+7*u);h=int(2*bb+(13 if cul=='elf' else 12 if cul=='nab' else 9.5)*u);c=Can(w,h,3);b=B(c,r,u);x=w/2;y=h-bb-1.0*u
    walled=tier in('capital','city','fort') and cul in WALL and cul!='nab';wh=u*.62
    if walled: b.wall(x,y,a,bb,wh,WALL[cul][0],False,u*.5,WALL[cul][1],gate=False)
    elif cul=='comroi' and tier!='village':
        for t_ in np.linspace(PI,2*PI,40): X,Y=x+a*1.1*np.cos(t_),y+bb*1.3*np.sin(t_);c.poly([(X-u*.07,Y),(X-u*.07,Y-u*.55),(X,Y-u*.7),(X+u*.07,Y-u*.55),(X+u*.07,Y)],(128,94,62),b.lw*.7)
    if tier=='fort': GF[cul](b,x,y+bb*.3,u*.95,'town');walled and b.wall(x,y,a,bb,wh,WALL[cul][0],True,u*.5,WALL[cul][1]);return c.out(),w//2,int(y)
    G=[]
    if tier in('capital','city'): G=[(x,y-bb*.12)]
    elif tier=='town': G=[(x-u*.1,y-bb*.35)]
    gr={'capital':u*(1.75 if cul=='nab' else 1.3),'city':u*1.12,'town':u*.8}.get(tier,0);pts=[];k=0
    keep={'nab':(3.5,2.6),'ur':(2.8,1.2)}.get(cul,(2.1 if tier!='town' else 1.5,1.0))
    while len(pts)<n and k<5000:
        k+=1;t_=r.uniform(0,2*PI);q=np.sqrt(r.random())*.93;X=x+a*q*np.cos(t_);Y=y+bb*q*np.sin(t_)
        if G and abs(X-G[0][0])<gr*keep[0] and G[0][1]-gr*.2<Y+u*.0 and Y<G[0][1]+gr*.55: continue
        if all(((X-o[0])/1.15)**2+((Y-o[1])*1.8)**2>(u*.82)**2 for o in pts): pts.append((X,Y))
    it=[(p[1],0,p) for p in pts]+[(g[1]+gr*.3,1,g) for g in G]
    fl=FLORA.get(cul)
    if fl:
        for i in range({'capital':10,'city':8,'town':6,'village':4}[tier]): t_=r.uniform(0,2*PI);q=r.uniform(.85,1.12);it.append((y+bb*q*np.sin(t_),2,(x+a*q*np.cos(t_),y+bb*q*np.sin(t_))))
    for _,t_,p in sorted(it,key=lambda v:v[0]):
        if t_==1: GF[cul](b,p[0],p[1]+gr*.3,gr,tier)
        elif t_==2: b.tree(p[0],p[1],fl,u*1.05)
        else: HF[cul](b,p[0],p[1],u)
    if walled: b.wall(x,y,a,bb,wh,WALL[cul][0],True,u*.5,WALL[cul][1])
    elif cul=='comroi' and tier!='village':
        for t_ in np.linspace(0,PI,40): X,Y=x+a*1.1*np.cos(t_),y+bb*1.3*np.sin(t_);c.poly([(X-u*.07,Y),(X-u*.07,Y-u*.55),(X,Y-u*.7),(X+u*.07,Y-u*.55),(X+u*.07,Y)],(128,94,62),b.lw*.7)
    return c.out(),w//2,int(y)
def ruin(tier,S,seed,burn=False):
    r=np.random.default_rng(seed);u=S*1.5;a,bb,n={'capital':(9.5,4,34),'city':(7.5,3.2,26),'town':(4.6,1.8,11)}.get(tier,(3,1.1,5));a*=S;bb*=S;w=int(2*a+5*u);h=int(2*bb+9*u);c=Can(w,h,3);b=B(c,r,u);x=w/2;y=h-bb-u
    P=sorted([(x+a*np.sqrt(q)*np.cos(t),y+bb*np.sqrt(q)*np.sin(t)) for q,t in zip(r.random(n),r.uniform(0,2*PI,n))],key=lambda p:p[1]);W=(206,186,152) if not burn else (150,130,118)
    for X,Y in P:
        k=1-min(1,abs(X-x)/a);ww=u*r.uniform(.4,.8);hh=u*(.3+(3.4 if tier in('capital','city') else 1.4)*k*r.uniform(.35,1.1));j=[(X-ww/2,Y),(X-ww/2,Y-hh*r.uniform(.7,1)),(X-ww*.15,Y-hh*r.uniform(.8,1.1)),(X+ww*.1,Y-hh*r.uniform(.6,.85)),(X+ww/2,Y-hh*r.uniform(.5,.9)),(X+ww/2,Y)]
        col=var(W,r.normal(),9);c.poly(j,col,b.lw);c.poly([(X+ww*.1,Y),j[3],j[4],j[5]],var(col,-1,48),0)
        if hh>u*1.2: b.win(X-ww*.08,Y-hh*.4,ww*.24,hh*.18)
        if burn and r.random()<.6:
            f=u*r.uniform(.6,1.3);Y2=Y-hh*.6
            for s_,cc in((1,(206,84,36)),(.6,(240,170,62))): c.poly([(X-f*.3*s_,Y2),(X-f*.36*s_,Y2-f*.4*s_),(X-f*.1*s_,Y2-f*.7*s_),(X+f*.05*s_,Y2-f*1.3*s_),(X+f*.2*s_,Y2-f*.6*s_),(X+f*.34*s_,Y2-f*.4*s_),(X+f*.26*s_,Y2)],cc,b.lw*.5 if s_==1 else 0)
    return c.out(),w//2,int(y)
if __name__=='__main__':
    S=9;rows=[];cs=['cathair','gallo','reda','free','druim','toit','league','marona','ibos','comroi','derwen','nab','delta','ur','zik','karv','zheva','qhosh','elf']
    cells=[]
    for cu in cs:
        tt='capital' if cu in('cathair','druim','toit','marona','nab','ur','karv','zheva','elf') else 'city'
        if cu in('reda','free','comroi','derwen','gallo'): tt='town' if cu!='gallo' else 'city'
        for t in(tt,'town' if tt!='town' else 'village','village'): 
            if cu=='zik' and t=='capital': t='city'
            cells.append((cu,t,model(cu if t!='hold' else 'druim',t if not(cu=='druim' and t=='town') else 'hold',S,5)[0]))
    cells+= [('r','capital',ruin('capital',S,3)[0]),('b','capital',ruin('capital',S,3,True)[0])]
    W=2000;can=np.full((2600,W,3),(178,172,128),np.float32);x=y=0;rh=0
    for cu,t,im in cells:
        h,w=im.shape[:2]
        if x+w>W: x=0;y+=rh;rh=0
        if y+h>2600: break
        s=can[y:y+h,x:x+w];can[y:y+h,x:x+w]=s*(1-im[...,3:])+im[...,:3];x+=w;rh=max(rh,h)
    cv2.imwrite('cities.png',can[:y+rh,:,::-1]);print(y+rh)
