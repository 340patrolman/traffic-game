# 「지구대 업무 구경」(patrol.html) 사람 한 장 — 형님 그림을 오려 쓴다. 결과는 js/patrol-people.js 에 base64
from rig import *; from PIL import Image; import base64,io
CWD,CHD=72,136; K=124/1761
def put(f,cx,by,k):                         # f: 0.5배 그림판 또는 원본 → 칸
    M=np.float32([[k,0,CWD/2-cx*k],[0,k,CHD-3-by*k]]); g=cv2.GaussianBlur(f,(0,0),max(.1,.42/k)); return cv2.warpAffine(g,M,(CWD,CHD),flags=cv2.INTER_LINEAR)
C=Cop('m','base',.25); Fw=Cop('f','base',.25); cells=[]
def stand(c,h): return c.draw(dict(hL=0,hR=0,kL=0,kR=0,aL=2,aR=-2,eL=-6,eR=-6,head=h))
k=K/.25; cx,by=(OX+285)*.25,(OY+1770)*.25
for i in range(8): p=walk(i/8); p.update(head=45); cells.append(put(C.draw(p),cx,by,k))
cells+= [put(stand(C,h),cx,by,k) for h in(45,0)]
man=pm(rd('fig_man'))
def hue(a,rgb):
    al=np.maximum(a[...,3:],1e-3); c=a[...,:3]/al; gr=np.clip((c[...,1]-np.maximum(c[...,0]*1.02,c[...,2]))*7,0,1)*(a[...,3]>.2); v=c.max(2); d=np.float32(rgb[::-1])/255*(v/.56)[...,None]; o=a.copy(); o[...,:3]=np.clip(c*(1-gr[...,None])+d*gr[...,None],0,1)*a[...,3:]; return o
def up(a,L,R):                                # 두 팔 들기
    sh=a.shape; aL=mask(sh,[(0,380),(70,395),(112,470),(112,840),(140,850),(140,960),(0,960)],1.5)[...,None]; aR=mask(sh,[(477,380),(404,395),(376,480),(384,820),(400,830),(400,950),(477,950)],1.5)[...,None]
    pad=300; P_=lambda x:cv2.copyMakeBorder(x,pad,20,pad,pad,cv2.BORDER_CONSTANT); b=P_(a*(1-aL)*(1-aR)); o=np.zeros_like(b); over(o,warp(P_(a*aL),rot((70+pad,400+pad),L))); over(o,warp(P_(a*aR),rot((410+pad,400+pad),R))); over(o,b); return o,pad
for rgb in(None,(150,74,58),(214,160,52)):
    m=man if rgb is None else hue(man,rgb); H=1674; cells.append(put(m,238,H,122/H)); u,pd=up(m,152,-152); cells.append(put(u,238+pd,H+pd,122/H*.92))
boy=pm(rd('fig_boy')); cells.append(put(boy,200,1220,88/1223)); girl=pm(rd('fig_girl')); cells.append(put(girl,250,1024,76/1027)); cells.append(put(stand(Fw,0),cx,by,k))
S_=np.concatenate(cells,1); al=np.maximum(S_[...,3:],1e-3); im=Image.fromarray((np.clip(np.dstack([np.clip(S_[...,2::-1]/al,0,1),S_[...,3]]),0,1)*255+.5).astype(np.uint8),'RGBA'); b=io.BytesIO(); im.save(b,'WEBP',quality=84,alpha_quality=90,method=6); print(len(cells),len(b.getvalue()))
bg=Image.new('RGB',im.size,(70,84,110)); bg.paste(im,(0,0),im); bg.save('ps.png')
open('patrol-people.js','w',encoding='utf-8',newline='').write('// 「지구대 업무 구경」 사람 그림 — 소유자가 준 그림을 오려 만든 한 장(칸 72×136 · 0~7 걷기 · 8 옆 · 9 앞 · 10·11 시민(선 것·팔 든 것) · 12·13 상대방 · 14·15 피해자 · 16 남자아이 · 17 여자아이 · 18 여경). 네트워크 요청 0\nwindow.TG_PATROL_PEOPLE={w:72,h:136,src:"data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()+'"};\n')
