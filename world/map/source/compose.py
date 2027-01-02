import sys;sys.argv=['x','3']
from terrain import *
from icons import tree
import json,os,time
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
t0=time.time()
out=np.load('base.npy').astype(np.float32);H,W=out.shape[:2]
xx=np.arange(W,dtype=np.float32)[None];yy=np.arange(H,dtype=np.float32)[:,None]
pap=np.float32([206,176,130])+(cv2.resize(fbm(W//4,H//4,30*S/4,6,.6,41),(W,H))*11)[...,None]+(fbm(W,H,1.6*S,3,.6,42)*4)[...,None]
wob=cv2.resize(fbm(W//4,H//4,22*S/4,5,.6,43),(W,H))*7*S
d=np.minimum(np.minimum(xx,W-xx),np.minimum(yy,H-yy));fade=np.clip((d+wob-26*S)/(16*S),0,1);fade=(fade*fade*(3-2*fade))[...,None]
vig=np.clip(1-d/(26*S),0,1)[...,None]**2;pap*=1-.38*vig
z_=np.load('geo.npz');land=np.unpackbits(z_['land'])[:H*W].reshape(H,W)
lf=cv2.GaussianBlur(cv2.dilate(land,np.ones((3,3),np.uint8)).astype(np.float32),(0,0),3*S)[...,None];fade=np.maximum(fade,np.clip(lf*2.2,0,1))
tone=out.mean(-1,keepdims=True);out=out*.88+tone*np.float32([1.05,.985,.86])*.12;out*=1+.035*cv2.resize(fbm(W//4,H//4,14*S/4,5,.65,44),(W,H))[...,None]
out=out*fade+pap*(1-fade);del pap,lf,tone,fade
a=out.clip(0,255).astype(np.uint8);del out;print('tone',round(time.time()-t0))
K=2;big=cv2.resize(a,None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC)
def strip(i):
    y0=i*1024;y1=min(big.shape[0],y0+1024);p0=max(0,y0-8);p1=min(big.shape[0],y1+8);s=big[p0:p1].astype(np.float32);b=cv2.GaussianBlur(s,(0,0),1.7);s+=(s-b)*1.1
    g=np.random.default_rng(i).standard_normal(s.shape[:2]).astype(np.float32);s+=(g*2.2+cv2.GaussianBlur(g,(0,0),1.6)*9)[...,None]
    return y0,s[y0-p0:y0-p0+y1-y0].clip(0,255).astype(np.uint8)
for y0,s in ThreadPoolExecutor(4).map(strip,range(-(-big.shape[0]//1024))): big[y0:y0+len(s)]=s
KL=json.load(open('kl.json'));S6=S*K;r=np.random.default_rng(77);TS=[tree(k,3.5*S6,r) for k in KL for _ in range(30)]
dim=a.reshape(-1,3)
for x,y,k in np.load('trees.npy'):
    im,ax,ay=TS[int(k)];h,w=im.shape[:2];x0=int(x*S6)-ax;y0=int(y*S6)-ay
    if x0<0 or y0<0 or y0+h>big.shape[0] or x0+w>big.shape[1]: continue
    m=big[y0:y0+h,x0:x0+w];big[y0:y0+h,x0:x0+w]=(m*(1-im[...,3:])+im[...,:3]*np.float32([.97,.95,.92])+4*im[...,3:]).clip(0,255).astype(np.uint8)
print('trees',round(time.time()-t0));os.makedirs('view/t',exist_ok=True)
np.save('full6.npy',big)
jobs=[];lv=big
for f in range(5,1,-1):
    if f<5: lv=cv2.resize(lv,(-(-lv.shape[1]//2),-(-lv.shape[0]//2)),interpolation=cv2.INTER_AREA)
    for y in range(0,lv.shape[0],1536):
        for x in range(0,lv.shape[1],1536): jobs.append((f,x,y,lv))
def save(j):
    f,x,y,l=j;c=l[y:y+1536,x:x+1536]
    if c.shape[:2]!=(1536,1536): c=cv2.copyMakeBorder(c,0,1536-c.shape[0],0,1536-c.shape[1],cv2.BORDER_CONSTANT,value=(134,114,84))
    Image.fromarray(c).save(f'view/t/{f}-{x//1536}-{y//1536}.webp',quality=74 if f==5 else 80,method=3)
list(ThreadPoolExecutor(4).map(save,jobs))
Image.fromarray(cv2.resize(lv,(1000,round(1000*H/W)),interpolation=cv2.INTER_AREA)).save('view/overview.webp',quality=78)
import glob;fs=glob.glob('view/t/*.webp');print(len(fs),sum(map(os.path.getsize,fs))/1e6,'MB',big.shape,round(time.time()-t0))
