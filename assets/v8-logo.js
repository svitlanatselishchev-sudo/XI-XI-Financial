/* 11:11 Strategy logo motion (mark + signature, separate). */
(function(){
// 11:11 Strategy logo motion v2. Mark and signature are separate; each animates on its own.
// Mark: viewBox 21 20 58 60 (design space 0..100). Pure functions of time.
const MK={X:[[25,33],[37,45],[55,63],[67,75]],H:[[56,49],[44.5,38.5],[38.5,44.5],[49,56]],H0:46,OFF:[-15,11,-9,17],
 TONE:['#efd59c','#e2c37e','#d9b86c','#b38d5a'],FLAT:'#d9b86c',COLON:'#f4f1ea',
 LTONE:['#c9a468','#b8935a','#a8823a','#8a6a2f'],LFLAT:'#a8823a',LCOLON:'#1c1f22',CY:[45.4,54.6],CR:1.95};
const cl=x=>Math.min(1,Math.max(0,x));
const ez={out3:t=>1-Math.pow(1-t,3),out5:t=>1-Math.pow(1-t,5),io3:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,
 spring:(t,w=9,z=.62)=>{if(t<=0)return 0;const wd=w*Math.sqrt(1-z*z);return 1-Math.exp(-z*w*t)*(Math.cos(wd*t)+(z*w/wd)*Math.sin(wd*t));}};
const lerp=(a,b,t)=>a+(b-a)*t;
function hex(h){return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16))}
function mix(a,b,t){const A=hex(a),B=hex(b);t=cl(t);return 'rgb('+A.map((v,i)=>Math.round(lerp(v,B[i],t))).join(',')+')'}
// state: a opacity, f flip-in (panel turns to face you), s settle, o open (may overshoot), c colon, sh sheen position (-1 = off)
function polys(st){return MK.X.map(([x0,x1],i)=>{
 const hl=lerp(MK.H0,MK.H[i][0],st.o),hr=lerp(MK.H0,MK.H[i][1],st.o);
 const dy=MK.OFF[i]*(1-st.s[i]);const cx=(x0+x1)/2,hw=(x1-x0)/2*Math.max(.02,st.f[i]);
 const ys=.82+.18*cl(st.f[i]); // depth: smaller while turning in
 const pts=[[cx-hw,50-hl/2*ys+dy],[cx+hw,50-hr/2*ys+dy],[cx+hw,50+hr/2*ys+dy],[cx-hw,50+hl/2*ys+dy]];
 const shade=1-cl(st.f[i]); // darker while edge-on
 const base=st.light?mix(MK.LFLAT,MK.LTONE[i],st.o):mix(MK.FLAT,MK.TONE[i],st.o);
 return {pts,fill:base,shade,op:st.a[i]};});}
function stateAt(t){
 const d=i=>i*.09;
 const a=[0,1,2,3].map(i=>ez.out3(cl((t-d(i))/.3)));
 const f=[0,1,2,3].map(i=>ez.spring(cl((t-d(i))/.85)*1.15,10,.6));
 const s=[0,1,2,3].map(i=>ez.spring(cl((t-.18-d(i))/1.0)*1.2,9,.58));
 const o=ez.spring(cl((t-1.2)/1.0)*1.2,10,.5);
 const c=cl((t-1.75)/.5);
 const sh=t<1.95?-1:cl((t-1.95)/.9);
 return {a,f,s,o,c,sh};}
const FINAL={a:[1,1,1,1],f:[1,1,1,1],s:[1,1,1,1],o:1,c:1,sh:-1};
let _uid=0;
function drawMark(svg,st,opt={}){
 const ns='http://www.w3.org/2000/svg',mk=(n,at,p)=>{const e=document.createElementNS(ns,n);for(const k in at)e.setAttribute(k,at[k]);(p||svg).appendChild(e);return e;};
 if(opt.light)st={...st,light:1};
 if(!svg._p){if(!svg.getAttribute('viewBox'))svg.setAttribute('viewBox','21 20 58 60');const id='mk'+(++_uid);
  const defs=mk('defs',{});
  const g=mk('linearGradient',{id:id+'s',gradientUnits:'userSpaceOnUse',x1:0,y1:0,x2:16,y2:0},defs);
  [[0,0],[.5,.62],[1,0]].forEach(([o,a])=>mk('stop',{offset:o,'stop-color':opt.light?'#fff6dc':'#fffaf0','stop-opacity':a},g));
  svg._g=g;svg._p=[0,1,2,3].map(()=>mk('polygon',{}));svg._d=[0,1,2,3].map(()=>mk('polygon',{fill:'#000'}));
  svg._s=[0,1,2,3].map(()=>mk('polygon',{fill:`url(#${id}s)`}));
  svg._c=MK.CY.map(()=>mk('circle',{cx:50}));}
 polys(st).forEach((q,i)=>{const P=q.pts.map(v=>v.map(n=>n.toFixed(2)).join(',')).join(' ');
  svg._p[i].setAttribute('points',P);svg._p[i].setAttribute('fill',opt.mono||q.fill);svg._p[i].style.opacity=q.op;
  svg._d[i].setAttribute('points',P);svg._d[i].style.opacity=q.op*q.shade*.55;
  svg._s[i].setAttribute('points',P);svg._s[i].style.opacity=st.sh<0?0:q.op;});
 // sheen: diagonal band moving left to right across the columns
 const sx=st.sh<0?-99:lerp(10,96,st.sh),k=st.shK??1;
 svg._g.setAttribute('x1',sx-9);svg._g.setAttribute('x2',sx+9);svg._g.setAttribute('gradientTransform',`rotate(-16 ${sx} 50)`);
 svg._g.querySelectorAll('stop')[1].setAttribute('stop-opacity',(.62*k).toFixed(3));
 const cs=st.c<=0?0:ez.spring(st.c*1.1,14,.45);
 svg._c.forEach((c,i)=>{c.setAttribute('cy',MK.CY[i]);c.setAttribute('r',(MK.CR*cs).toFixed(3));c.setAttribute('fill',opt.colon||(opt.light?MK.LCOLON:MK.COLON));});}
// hover: columns fold in, reopen with spring, light sweeps
function hoverAt(k){const fold=k<.35?ez.io3(k/.35):1-ez.spring((k-.35)/.65*1.3,11,.5);
 return {a:[1,1,1,1],f:[1,1,1,1],s:[1,1,1,1],o:1-.6*fold,c:1,sh:k<.3?-1:cl((k-.3)/.7)};}

// Signature: pen-speed write-on. Glyph starts (font units at size 100) for "11:11 Strategy".
const SG={x:[0,22,44,58.4,80.4,102.4,117.1,174.1,194.1,223.6,252.7,272.7,292.7,317,344.4],
 dur:[.17,.17,.12,.17,.17,.16,.42,.16,.17,.2,.15,.16,.2,.26],lead:.25};
// map time -> pen x (font space). Each glyph eases within its slot; "S" is slower, a short lift between words.
function penX(t){let tt=t-SG.lead;if(tt<=0)return SG.x[0]-6;
 for(let i=0;i<SG.dur.length;i++){const d=SG.dur[i];if(tt<d){const p=ez.io3(tt/d);return lerp(SG.x[i],SG.x[i+1],p);}tt-=d;}
 return SG.x[SG.x.length-1]+40;}
const SIG_END=SG.lead+SG.dur.reduce((a,b)=>a+b,0); // ~3.0s
function sigAt(t){return {x:penX(t),wet:cl(1-(t-SIG_END)/.6),sh:t<SIG_END+.15?-1:cl((t-SIG_END-.15)/1.1)};}
const SIG_FINAL={x:999,wet:0,sh:-1};
function writeSig(svg,st){
 const x=st.x;const q=s=>svg.querySelector(s);
 q('.w-solid').setAttribute('width',Math.max(0,x-(+svg.dataset.x0)+2));
 q('.w-edge').setAttribute('x',x+2);
 // fresh ink: a bright, slightly heavier band just behind the pen
 const b=q('.w-band');b.setAttribute('x',x-26);b.style.opacity=st.wet;
 const g=q('.w-shim');const sx=st.sh<0?-999:lerp(-30,380,st.sh);
 g.setAttribute('x1',sx-30);g.setAttribute('x2',sx+30);g.setAttribute('gradientTransform',`rotate(-18 ${sx} 0)`);}


// --- Site players (v8). Mark and signature stay separate. Reduced motion: static finished state.
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var fine=matchMedia('(hover: hover) and (pointer: fine)').matches;
var P=[],running=false;
function markPlayer(svg){
 var light=svg.getAttribute('data-mark')==='light',t0=null,hov=null,vis=false;
 var T={x:0,y:0,tx:0,ty:0};
 svg.innerHTML='';svg._p=null;
 var host=svg.closest('a')||svg;
 if(fine){host.addEventListener('pointerenter',function(){if(t0!==null&&performance.now()-t0>2600&&hov===null)hov=performance.now();});}
 host.addEventListener('focus',function(){if(t0!==null&&performance.now()-t0>2600&&hov===null)hov=performance.now();});
 var p={svg:svg,start:function(){if(t0===null)t0=performance.now();},
  aim:function(cx,cy){var r=svg.getBoundingClientRect();if(!r.width)return;var dx=(cx-(r.left+r.width/2))/innerWidth,dy=(cy-(r.top+r.height/2))/innerHeight;T.tx=Math.max(-1,Math.min(1,dx*2.2));T.ty=Math.max(-1,Math.min(1,dy*2.2));},
  draw:function(now){
   if(t0===null){drawMark(svg,stateAt(0),{light:light});return;}
   var t=(now-t0)/1000,st=stateAt(t);
   if(t>4){var idle=((t-4)%7)/7;if(idle<.16)st=Object.assign({},FINAL,{sh:idle/.16,shK:.8});}
   if(hov!==null){var k=(now-hov)/1000;if(k>=1)hov=null;else st=hoverAt(k);}
   T.x+=(T.tx-T.x)*.08;T.y+=(T.ty-T.y)*.08;
   if(fine)svg.style.transform='perspective(600px) rotateY('+(T.x*16).toFixed(2)+'deg) rotateX('+(-T.y*10).toFixed(2)+'deg)';
   drawMark(svg,st,{light:light});}};
 drawMark(svg,stateAt(0),{light:light});
 return p;}
function sigPlayer(svg){var t0=null;var p={svg:svg,start:function(){if(t0===null)t0=performance.now()+120;},
 draw:function(now){var t=t0===null?0:Math.max(0,(now-t0)/1000);writeSig(svg,t0===null?{x:-9,wet:1,sh:-1}:sigAt(t));}};
 writeSig(svg,{x:-9,wet:1,sh:-1});return p;}
function loop(now){P.forEach(function(p){if(p.vis)p.draw(now);});if(!document.hidden)requestAnimationFrame(loop);else running=false;}
function go(){if(!running){running=true;requestAnimationFrame(loop);}}
function init(){
 if(reduce)return;
 var io=new IntersectionObserver(function(es){es.forEach(function(e){var p=e.target._pl;if(!p)return;p.vis=e.isIntersecting;if(e.isIntersecting)p.start();});},{threshold:.35});
 document.querySelectorAll('svg[data-mark]').forEach(function(s){var p=markPlayer(s);s._pl=p;P.push(p);io.observe(s);});
 document.querySelectorAll('svg[data-sig]').forEach(function(s){var p=sigPlayer(s);s._pl=p;P.push(p);io.observe(s);});
 if(fine)addEventListener('pointermove',function(e){P.forEach(function(p){if(p.aim)p.aim(e.clientX,e.clientY);});},{passive:true});
 document.addEventListener('visibilitychange',function(){if(!document.hidden)go();});
 go();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();

})();
