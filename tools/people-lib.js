/* 사람 모델 보기 · 자세 · 촬영 묶음 (tools 전용 — 게임이 불러오지 않는다). people-bake.py 가 만든 json 을 three.js r128 로 세운다. */
function B(s,T){var b=atob(s),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer)}
var LAB=window.LAB={back:['#1746b8','#fff',['교통경찰','POLICE']],front:['#fff','#1746b8',['교통경찰','POLICE'],1],police:['#1c2a4a','#fff',['경찰','POLICE']],policef:['#1c2a4a','#fff',['POLICE']]};
function labTex(k){var L=LAB[k],c=document.createElement('canvas');c.width=512;c.height=L[2].length>1?226:200;var x=c.getContext('2d');x.fillStyle=L[0];x.fillRect(0,0,c.width,c.height);if(L[3]){x.fillStyle='#1746b8';x.fillRect(12,12,c.width-24,c.height*.5)}x.fillStyle=L[1];x.textAlign='center';x.textBaseline='middle';L[2].forEach(function(t,i){var n=L[2].length;if(L[3])x.fillStyle=i?'#1746b8':'#fff';x.font='800 '+(n>1?(i?84:104):120)+'px "Malgun Gothic",sans-serif';x.fillText(t,256,c.height*(n>1?(i?.75:.32):.52),480)});var t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;return t}
var GR;function toon(o){if(!GR){GR=new THREE.DataTexture(new Uint8Array([186,186,186,214,255,255,255,255]),8,1,THREE.LuminanceFormat);GR.minFilter=GR.magFilter=THREE.NearestFilter;GR.needsUpdate=true}o.gradientMap=GR;return new THREE.MeshToonMaterial(o)}
// 외곽선: 같은 몸을 바깥으로 조금 부풀려 뒷면만 짙게 그린다
function ink(w){var m=new THREE.MeshBasicMaterial({color:new THREE.Color(0x221d24).convertSRGBToLinear(),side:THREE.BackSide,skinning:true,polygonOffset:true,polygonOffsetFactor:1.5,polygonOffsetUnits:6});m.onBeforeCompile=function(s){s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','vec3 transformed = position + normal*'+w.toFixed(5)+';')};m.customProgramCacheKey=function(){return'ink'+w.toFixed(5)};return m}
function lin(a){var o=new Float32Array(a.length);for(var i=0;i<a.length;i++){var v=a[i]/255;o[i]=Math.pow(v,2.2)}return o}
window.person=function(D){var g=new THREE.BufferGeometry(),p=B(D.pos,Int16Array),P=new Float32Array(p.length),i;for(i=0;i<p.length;i++)P[i]=p[i]*D.q;var n=B(D.nor,Int8Array),N=new Float32Array(n.length);for(i=0;i<n.length;i++)N[i]=n[i]/127;
g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('normal',new THREE.BufferAttribute(N,3));g.setAttribute('color',new THREE.BufferAttribute(lin(B(D.col,Uint8Array)),3));var a=B(D.si,Uint8Array),w=B(D.sw,Uint8Array),m=a.length/3,I=new Uint16Array(m*4),W=new Float32Array(m*4);for(i=0;i<m;i++)for(var k=0;k<3;k++){I[i*4+k]=a[i*3+k];W[i*4+k]=w[i*3+k]/255}g.setAttribute('skinIndex',new THREE.BufferAttribute(I,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(W,4));g.setIndex(new THREE.BufferAttribute(B(D.idx,Uint16Array),1));
var bs=D.bones.map(function(b){var o=new THREE.Bone();o.name=b[0];return o}),root=new THREE.Group(),by={};D.bones.forEach(function(b,i){by[b[0]]=bs[i];var q=b[1]<0?[0,0,0]:D.bones[b[1]][2];bs[i].position.set(b[2][0]-q[0],b[2][1]-q[1],b[2][2]-q[2]);(b[1]<0?root:bs[b[1]]).add(bs[i])});root.updateMatrixWorld(true);
var M=toon({vertexColors:true,skinning:true}),sm=new THREE.SkinnedMesh(g,M);sm.frustumCulled=false;sm.castShadow=sm.receiveShadow=true;root.add(sm);var sk=new THREE.Skeleton(bs);sm.bind(sk);if(window.INK!==0){var ol=new THREE.SkinnedMesh(g,ink(.0021*D.H/1.74+.0004));ol.frustumCulled=false;root.add(ol);ol.bind(sk);ol.name='ink'}
Object.keys(D.groups).forEach(function(k){var e=D.groups[k],h=new THREE.BufferGeometry(),q=B(e.pos,Int16Array),Q=new Float32Array(q.length);for(var i=0;i<q.length;i++)Q[i]=q[i]*D.q;h.setAttribute('position',new THREE.BufferAttribute(Q,3));var nn=B(e.nor,Int8Array),NN=new Float32Array(nn.length);for(i=0;i<nn.length;i++)NN[i]=nn[i]/127;h.setAttribute('normal',new THREE.BufferAttribute(NN,3));h.setAttribute('color',new THREE.BufferAttribute(lin(B(e.col,Uint8Array)),3));h.setIndex(new THREE.BufferAttribute(B(e.idx,Uint16Array),1));var mm;if(k.indexOf('label:')==0){var u=B(e.uv,Uint16Array),U=new Float32Array(u.length);for(i=0;i<u.length;i++)U[i]=u[i]/65535;h.setAttribute('uv',new THREE.BufferAttribute(U,2));mm=toon({map:labTex(k.slice(6))})}else mm=new THREE.MeshBasicMaterial({vertexColors:true});var x=new THREE.Mesh(h,mm),b=D.bones.filter(function(b){return b[0]==e.bone})[0][2];x.position.set(e.c[0]-b[0],e.c[1]-b[1],e.c[2]-b[2]);x.name=k;by[e.bone].add(x)});
root.userData.by=by;root.userData.D=D;root.userData.k=D.H/1.74;root.userData.c=(D.headBox[1][1]-D.headBox[0][1])/.36;return root};

// ── 자세 ── 팔은 「손이 갈 자리」로(팔꿈치는 저절로) 또는 관절값으로. 길이는 키에 맞춰 줄고 늘어난다.
var A35=35*Math.PI/180,V3=THREE.Vector3;
window.pose=function(r,p){p=p||{};var b=r.userData.by,D=r.userData.D,k=r.userData.k;
 function hinge(s){return new V3(Math.cos(A35),s*Math.sin(A35),0)}function dir(s){return new V3(s*Math.sin(A35),-Math.cos(A35),0)}
 function arm(s,n,q){q=q||{};var d=dir(s),H=hinge(s),Q=new THREE.Quaternion(),el=q.el||0;
  if(q.to){var bo=D.bones.filter(function(x){return x[0]==n+'Arm'})[0][2],S=new V3(bo[0],bo[1],bo[2]),e=D.bones.filter(function(x){return x[0]==n+'ForeArm'})[0][2],w=D.bones.filter(function(x){return x[0]==n+'Hand'})[0][2],a=S.distanceTo(new V3(e[0],e[1],e[2])),f=new V3(e[0],e[1],e[2]).distanceTo(new V3(w[0],w[1],w[2]));
   var ch=D.bones[1][2][1],T;if(q.rel=='head'){var hb=D.bones[3][2],c=r.userData.c;T=new V3(q.to[0]*c,hb[1]+q.to[1]*c,q.to[2]*c)}else T=new V3(S.x+q.to[0]*k,S.y+q.to[1]*k,S.z+q.to[2]*k);
   var v=T.clone().sub(S),L=Math.min(v.length(),(a+f)*.995);v.normalize();var ca=Math.max(-1,Math.min(1,(a*a+L*L-f*f)/(2*a*L))),al=Math.acos(ca),po=new V3(q.pole?q.pole[0]:s*.5,q.pole?q.pole[1]:-1,q.pole?q.pole[2]:-.3);po.sub(v.clone().multiplyScalar(po.dot(v))).normalize();
   var u=v.clone().multiplyScalar(Math.cos(al)).add(po.multiplyScalar(Math.sin(al))),E=u.clone().multiplyScalar(a),fd=v.clone().multiplyScalar(L).sub(E).normalize(),h=fd.clone().cross(u);if(h.length()<1e-4)h.copy(H);h.normalize();el=-Math.acos(Math.max(-1,Math.min(1,u.dot(fd))));
   var R=new THREE.Matrix4().makeBasis(d,H,d.clone().cross(H)),M=new THREE.Matrix4().makeBasis(u,h,u.clone().cross(h));M.multiply(R.transpose());Q.setFromRotationMatrix(M)}
  else{Q.setFromEuler(new THREE.Euler(q.x||0,q.y||0,q.z||0,'XYZ'));Q.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0,0,1),-s*A35))}
  b[n+'Arm'].quaternion.copy(Q);b[n+'ForeArm'].quaternion.setFromAxisAngle(H,el);b[n+'Hand'].quaternion.setFromAxisAngle(d,q.tw||0).multiply(new THREE.Quaternion().setFromAxisAngle(H,q.hd||0))}
 arm(1,'Left',p.L||{z:.07,x:.06,el:-.26});arm(-1,'Right',p.R||{z:-.07,x:.06,el:-.26});
 function leg(n,q){q=q||{};b[n+'UpLeg'].rotation.set(q.x||0,0,q.z||0);b[n+'Leg'].rotation.set(q.k||0,0,0)}leg('Left',p.l);leg('Right',p.r);
 b.Hips.rotation.set(p.px||0,p.py||0,p.pz||0);b.Spine.rotation.set(p.sx||0,p.sy||0,p.sz||0);b.Head.rotation.set(p.hx||0,p.hy||0,p.hz||0);if(b.Hips.userData.y0==null)b.Hips.userData.y0=b.Hips.position.y;b.Hips.position.y=b.Hips.userData.y0+(p.y||0)*k};
var S=Math.sin,C=Math.cos,PI2=Math.PI*2;
function mix(a,b){var o={},k;for(k in a)o[k]=a[k];for(k in b)o[k]=b[k];return o}
// 걷기: 두 걸음 돌이. amp = 보폭
function walkP(ph,amp,kn){var s=S(ph),c=C(ph);return{l:{x:-amp*s,k:.08+kn*Math.max(0,C(ph))*(1)*.9},r:{x:amp*s,k:.08+kn*Math.max(0,-C(ph))*.9},L:{x:amp*.85*s,z:.10,el:-.25-.18*Math.max(0,-s)},R:{x:-amp*.85*s,z:-.10,el:-.25-.18*Math.max(0,s)},y:-.018+.016*Math.abs(c),sy:.07*s,py:-.05*s,pz:.02*c,sz:-.02*c}}
window.MO={
 stand:function(t){return{y:0,sx:.012*S(PI2*t),hy:.05*S(PI2*t)}},
 walk:function(t){return walkP(PI2*t*2,.46,.95)},
 look:function(t){return mix(walkP(PI2*t*2,.44,.92),{hy:.62*S(PI2*t),hx:.05})},   // 두 번 걷는 동안 좌우를 한 번씩 살핀다
 baton:function(t){var p=walkP(PI2*t*2,.42,.9);p.hy=.55*S(PI2*t);p.R={to:[-.10,-.33,.26],hd:.0,pole:[-.6,-1,-.4]};return p},
 cold:function(t){var p=walkP(PI2*t*2,.36,.8),q=.018*S(PI2*t*8);p.hy=.32*S(PI2*t);p.hx=.14;p.sx=.07;p.L={to:[-.13,-.20+q,.25],pole:[.8,-1,-.2]};p.R={to:[.13,-.20-q,.25],pole:[-.8,-1,-.2]};return p},
 hot:function(t){var p=walkP(PI2*t*2,.36,.8),q=.30*S(PI2*t*6);p.hy=.45*S(PI2*t);p.hx=-.05;p.sx=.03;p.R={to:[.02,-.02,.33],pole:[-1,-1,-.1],hd:q};return p},
 wind:function(t){var p=walkP(PI2*t*2,.40,.95),g=.03*S(PI2*t*3)+.02*S(PI2*t*5);p.px=.05;p.sx=.24+g;p.hx=.02;p.hy=.18*S(PI2*t);p.R={rel:'head',to:[-.155,.235,.10],pole:[-1,-.3,-.1]};p.L=mix(p.L,{z:.30+g});return p},
 rain:function(t){var p=walkP(PI2*t*2,.42,.95);p.hy=.42*S(PI2*t);p.hx=.10;p.sx=.05;return p},
 snow:function(t){var p=walkP(PI2*t*2,.38,1.25);p.hy=.40*S(PI2*t);p.hx=.06;p.sx=.06;p.L=mix(p.L,{z:.24});p.R=mix(p.R,{z:-.24});return p},
 salute:function(t){var e=t<.25?t/.25:t>.8?(1-t)/.2:1;e=e*e*(3-2*e);return{R:{rel:'head',to:[-.155-.10*(1-e),.215-.55*(1-e),.115],pole:[-1,-.25,-.15],tw:-.4},hx:.02,sx:-.02}},
 stop:function(t){var q=.02*S(PI2*t);return{R:{to:[-.06,.02+q,.50],pole:[-.7,-1,0],hd:-1.35,tw:0},L:{z:.12,el:-.2},sx:-.03,l:{x:-.10},r:{x:.10,k:.05}}},
 go:function(t){var a=PI2*t;return{R:{to:[-.36+.20*S(a),.04+.14*C(a),.26],pole:[-.6,-1,-.1]},L:{to:[.40,.0,.10],pole:[.3,-1,-.3]},hy:-.25,sy:-.06}},
 point:function(t){var q=.012*S(PI2*t);return{R:{to:[-.42,.10+q,.26],pole:[-.4,-1,-.3]},L:{z:.10,el:-.2},hy:-.35,sy:-.10}},
 raise:function(t){var q=.03*S(PI2*t);return{R:{to:[-.10+q,.60,.03],pole:[-1,.1,0]},hx:-.04,L:{z:.12,el:-.2}}},
 raisewalk:function(t){var p=walkP(PI2*t*2,.40,.9);p.R={to:[-.09,.60,.03],pole:[-1,.1,0]};p.hy=.55*S(PI2*t);return p},
 wave:function(t){var q=S(PI2*t*2);return{R:{to:[-.26+.09*q,.28,.12],pole:[-1,-.6,0]},hz:.06*S(PI2*t),hx:-.03}},
 cheer:function(t){var j=Math.abs(S(PI2*t));return{R:{to:[-.22,.52,.04],pole:[-1,0,0]},L:{to:[.22,.52,.04],pole:[1,0,0]},y:.10*j-.02,l:{x:-.30*j,k:.6*j},r:{x:-.08*j,k:.5*j},hx:-.08}},
 think:function(t){return{R:{rel:'head',to:[-.035,-.020,.150],pole:[-.5,-1,.1]},L:{to:[-.20,-.24,.17],pole:[1,-1,-.2]},hz:-.10+.03*S(PI2*t),hx:.05,hy:.12}},
 tablet:function(t){return{L:{to:[-.09,-.22,.29],pole:[.8,-1,-.2]},R:{to:[.05+.02*S(PI2*t*3),-.17+.012*C(PI2*t*3),.29],pole:[-.9,-1,-.2]},hx:.24,hy:.06}},
 worry:function(t){return{L:{rel:'head',to:[.125,.02,.10],pole:[1,-.8,.1]},R:{rel:'head',to:[-.125,.02,.10],pole:[-1,-.8,.1]},hx:.08,hz:.05*S(PI2*t)}},
 run:function(t){var p=walkP(PI2*t*2,.78,1.5);p.sx=.16;p.L.el=-1.35;p.R.el=-1.35;p.y=-.02+.05*Math.abs(C(PI2*t*2));return p},
 hold:function(t){var p=walkP(PI2*t*2,.36,.8);p.L={to:[.20,-.36,.02],pole:[.3,-1,-.3]};p.hy=.45*S(PI2*t);return p}
};
// ── 손에 쥐는 것 ──
window.prop=function(r,n){var b=r.userData.by,k=Math.pow(r.userData.k,.7),g=new THREE.Group();function m(geo,c,e,o){var q=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:new THREE.Color(c).convertSRGBToLinear(),emissive:e?new THREE.Color(e).convertSRGBToLinear():0,emissiveIntensity:e?.7:0,roughness:.5,transparent:!!o,opacity:o||1,side:o?2:0}));q.castShadow=!o;return q}
 var W={baton:function(){var a=m(new THREE.CylinderGeometry(.016,.019,.13,14),'#20242c'),c=m(new THREE.CylinderGeometry(.022,.022,.30,16),'#ff3b2f','#ff2a1c'),d=m(new THREE.SphereGeometry(.022,14,10),'#ff3b2f','#ff2a1c');c.position.y=.215;d.position.y=.365;g.add(a,c,d);g.rotation.set(Math.PI/2+.5,0,0);g.position.set(-.028*k*1,-.075*k,.0)},
 tablet:function(){var a=m(new THREE.BoxGeometry(.20,.27,.012),'#23283a'),c=m(new THREE.BoxGeometry(.18,.25,.004),'#dff0ff','#7fb6ff');c.position.z=.0075;g.add(a,c)},
 umbrella:function(){var a=m(new THREE.CylinderGeometry(.007,.007,.86,10),'#8a93a3'),d=m(new THREE.SphereGeometry(.52,28,10,0,PI2,0,1.12),'#bfe6ff',0,.42);d.position.y=.08;d.scale.y=.72;a.position.y=.05;g.add(a,d)}};W[n]();var hand=b[(n=='tablet'?'Left':'Right')+'Hand'];hand.add(g);
 if(n=='umbrella'||n=='tablet'){r.userData.up=r.userData.up||[];r.userData.up.push([g,hand,n])}else g.scale.setScalar(k);return g};
// 우산·판은 손이 어떻게 돌아가도 세워 둔다
window.upright=function(r){(r.userData.up||[]).forEach(function(u){u[0].quaternion.identity();r.updateMatrixWorld(true);var q=new THREE.Quaternion();u[1].getWorldQuaternion(q);var w=new THREE.Quaternion();r.getWorldQuaternion(w);var t=w.clone();if(u[2]=='tablet')t.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-2.45,Math.PI,0)));u[0].quaternion.copy(q.invert().multiply(t));var o=new V3(u[2]=='tablet'?-.10:0,u[2]=='tablet'?.0:.40,u[2]=='tablet'?.07:.02);o.applyQuaternion(u[0].quaternion.clone().multiply(t.clone().invert()).multiply(w));u[0].position.copy(o)})};
window.stage=function(W,H,al){var r=new THREE.WebGLRenderer({canvas:c,antialias:true,alpha:true,preserveDrawingBuffer:true});r.setPixelRatio(1);r.setSize(W,H);r.setClearColor(0,0);r.outputEncoding=THREE.sRGBEncoding;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;var s=new THREE.Scene();s.add(new THREE.HemisphereLight(0xffffff,0xd6d4e6,.50));var d=new THREE.DirectionalLight(0xfffaf0,.62);d.position.set(-2.5,4,4);s.userData.key=d;d.castShadow=true;d.shadow.mapSize.set(2048,2048);d.shadow.bias=-.0012;d.shadow.normalBias=.012;d.shadow.radius=4;var k=d.shadow.camera;k.left=k.bottom=-2.4;k.right=k.top=2.4;s.add(d);return {r:r,s:s}};
