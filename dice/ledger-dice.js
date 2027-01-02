/* Ledger Dice · dependency-free orthographic renderer. Supply the included data object. */
function LedgerDice(data){
 const TAU=2*Math.PI, {cos,sin,abs,pow}=Math, dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
 const images=new Map()
 async function texture(name,n){
  let key=name+n
  if(!images.has(key)){
   let image=new Image()
   image.theme=name;image.src=data.themes[name][n]
   images.set(key,image.decode().then(()=>image))
  }
  return images.get(key)
 }
 function transform(f,n,[a,b,c]){
  let s=n===4?-1:1;if(n===4)a-=1.89
  return v=>{
   let x=dot(v,f.r),y=dot(v,f.u)*s,z=dot(v,f.m)*s
   let p=x*cos(b)+z*sin(b),q=z*cos(b)-x*sin(b)
   let Y=y*cos(a)-q*sin(a),Z=q*cos(a)+y*sin(a)
   return [p*cos(c)-Y*sin(c),-Y*cos(c)-p*sin(c),Z]
  }
 }
 function paint(ctx,image,n,value,x,y,r,angles,air=0,time=0){
  const faces=data.dice[n],up=faces.find(f=>f.value===value),turn=transform(up,n,angles)
  const [tone,alpha,width,shine,power]=({
    Bloodglass:['170,241,246',.19,.004,1.12,32],
    Caldera:['192,154,214',.12,.003,.55,36],
    Wildwood:['241,225,159',.2,.006,1.05,40],
    Solstice:['93,166,235',.32,.005,1.4,41],
    Frostrose:['255,243,253',.7,.014,1.3,32],
    Clockwork:['236,184,139',.13,.003,.99,32],
    Sunmilk:['255,210,115',.48,.009,1.37,26],
    Atlas:['205,158,77',.38,.008,.41,12],
    Eclipse:['158,95,99',.28,.006,.95,44],
    Astral:['226,236,255',.68,.016,1.15,30],
    Nightshade:['27,14,39',.95,.021,.22,10]
   })[image.theme]||['220,220,220',.35,.009,.9,22]
  const lunar=image.theme==="Eclipse", magma=image.theme==="Caldera"
  const forest=image.theme==="Wildwood",ruby=image.theme==="Bloodglass",brass=image.theme==="Clockwork"
  const glass=["Bloodglass","Wildwood","Eclipse","Solstice","Frostrose","Sunmilk"].includes(image.theme)
  const parts=faces.map((f,i)=>({f,i,m:turn(f.m),v:f.vs.map(turn)})).filter(p=>p.m[2]>.002).sort((a,b)=>a.m[2]-b.m[2])
  ctx.save()
  ctx.translate(x,y)
  if(magma||forest||ruby||brass)ctx.lineJoin="round"
  ctx.save();ctx.translate(r*(.12+air*.42),r*(.58+air*.64));ctx.scale(1,.57)
  let shadow=ctx.createRadialGradient(0,0,0,0,0,1.15*r)
  shadow.addColorStop(0,'rgba(0,0,0,.8)');shadow.addColorStop(.64,'rgba(0,0,0,.39)');shadow.addColorStop(1,'rgba(0,0,0,0)')
  ctx.globalAlpha*=(1-air*.6)*(glass?.44:1);ctx.fillStyle=shadow;ctx.fillRect(-1.15*r,-1.15*r,2.3*r,2.3*r);ctx.restore()
  if(glass){
   // Tint behind the transparent textures. Internal planes follow the back of the rotating solid.
   let blue=image.theme==='Solstice',pink=image.theme==='Frostrose'
   let glow=ctx.createRadialGradient(0,0,0,0,0,r*.84)
   let c=ruby?'74,160,173':forest?'99,99,41':lunar?'121,2,31':blue?'0,104,255':pink?'189,217,255':'255,191,35'
   glow.addColorStop(0,'rgba('+c+',.56)');glow.addColorStop(.62,'rgba('+c+',.22)');glow.addColorStop(1,'rgba('+c+',0)')
   ctx.save();ctx.translate(.02*r,.67*r);ctx.scale(1,.47);ctx.fillStyle=glow;if(!ruby&&!forest)ctx.fillRect(-r,-r,r*2,r*2);ctx.restore()
   const shell=faces.map(f=>({v:f.vs.map(turn),m:turn(f.m)})).filter(p=>p.m[2]<=.002)
   for(let {v,m} of shell){
    let p=new Path2D()
    v.forEach(([a,b],i)=>i?p.lineTo(a*r,b*r):p.moveTo(a*r,b*r));p.closePath()
    let b=.4*m[0]-.82*m[1]-.35*m[2]
    ctx.fillStyle=ruby?(b>.32?'#cdfafa99':'#01192392'):forest?(b>.34?'#9583318c':'#32341368'):lunar?(b>.34?'#910622b8':'#1e050cb3'):b>.24?'rgba('+c+','+(.24+b*.49)+')':blue?'#0007299a':pink?'#847aa950':'#b353112e';ctx.fill(p)
    ctx.lineWidth=r*.014;ctx.strokeStyle=lunar?'#a55a4a45':blue?'#5fa8fb9f':'#fffbee87';ctx.stroke(p)
    ctx.save();ctx.clip(p)
    const [a,d]=v[0], [e,g]=v[1]
    ctx.beginPath();ctx.moveTo(a*r,d*r);ctx.lineTo(e*r,g*r);ctx.lineTo(-.25*m[0]*r,-.32*m[1]*r);ctx.closePath()
    ctx.fillStyle=lunar?'#3e001652':blue?'#002b6452':'#fffbf029';ctx.fill();ctx.restore()
   }
  }
  for(let {f,i,v,m:[mx,my,mz]} of parts){
   let A=v[0],B=v[1],C=v[2],u=f.uv[0],w=f.uv[1],z=f.uv[2]
   let h=w[0]-u[0],j=w[1]-u[1],k=z[0]-u[0],l=z[1]-u[1],det=(h*l-k*j)
   let [ax,ay]=[0,1].map(t=>r*((B[t]-A[t])*l-(C[t]-A[t])*j)/det)
   let [bx,by]=[0,1].map(t=>r*((C[t]-A[t])*h-(B[t]-A[t])*k)/det)
   const path=new Path2D()
   v.forEach(([vx,vy],idx)=>idx?path.lineTo(vx*r,vy*r):path.moveTo(vx*r,vy*r));path.closePath()
   ctx.save();ctx.clip(path)
   ctx.save()
   ctx.transform(ax,ay,bx,by,r*A[0]-ax*u[0]-bx*u[1],r*A[1]-ay*u[0]-by*u[1])
   let cols=Math.min(4,Math.ceil(Math.sqrt(faces.length))),size=image.width/cols
   ctx.drawImage(image,i%cols*size,Math.floor(i/cols)*size,size,size,0,0,1,1)
   ctx.restore()
   let light=-mx*.42-my*.68+mz*.6
   let gloss=Math.pow(Math.max(0,-mx*.37-my*.43+mz*.823),power)
   let rim=(1-mz)**3
   ctx.fillStyle='rgba(4,3,21,'+Math.max(0,Math.min(.73,.52*(1-mz)+.17*(.5-light)))*(glass?.75:magma?.59:1)+')';ctx.fill(path)
   let sheen=ctx.createLinearGradient(-r,-r,r,r)
   sheen.addColorStop(0,'rgba(210,246,255,'+(.13+.4*rim+.5*gloss)+')')
   sheen.addColorStop(.48,'rgba(210,244,255,'+(.03+.18*gloss+.07*rim)+')')
   sheen.addColorStop(.5,'rgba(183,216,255,'+(.13*rim+.02)+')')
   sheen.addColorStop(1,'rgba(131,172,255,'+(.32*rim+.08*gloss)+')')
   ctx.globalAlpha*=Math.min(1,shine)*(glass?.68:1);ctx.fillStyle=sheen;ctx.fill(path);
   if(glass&&!ruby&&!forest){
    let blue=image.theme==='Solstice'
    let spot=ctx.createRadialGradient(r*.03,r*.5,.01*r,0,r*.46,.76*r)
    spot.addColorStop(0,lunar?'#e5002a20':blue?'#06b4ff7a':'#fffde28b');spot.addColorStop(.48,lunar?'#93012112':blue?'#009dff18':'#ffffff15');spot.addColorStop(1,'#ffffff00')
    ctx.fillStyle=spot;ctx.fill(path)
    let glint=ctx.createLinearGradient(-r*.76,-r,r*.87,.71*r)
    let bright=Math.max(0,Math.min(1,.5-.52*mx-.34*my))
    for(let [u,a] of [[0,.82],[.2,.15],[.235,.46],[.248,.055],[.61,0],[.81,.03],[1,.24]]){
      glint.addColorStop(u,'rgba(221,248,255,'+a*bright+')')
    }
    ctx.fillStyle=glint;ctx.fill(path)
    ctx.strokeStyle='rgba(213,246,255,'+(.07+rim*.36+gloss*.49)+')';ctx.lineWidth=r*.027;ctx.stroke(path)
   }
   if(forest||ruby||brass||magma){
    let k=Math.min(1,Math.max(.01,.43-.54*mx-.27*my))
    ctx.globalAlpha*=magma?.49:1
    let box=ctx.createLinearGradient(-r,r*.1,r,-r*.45)
    for(let [p,l] of [[0,.04],[.19,.04],[.20,.81],[.38,.1],[.385,.005],[.68,0],[.94,.27],[1,.53]])
       box.addColorStop(p,'rgba(214,240,255,'+l*(.27+rim+gloss)*k+')')
    ctx.fillStyle=box;ctx.fill(path)
    ctx.strokeStyle='rgba(236,246,255,'+(.035+rim*.22+gloss*.4)+')';ctx.lineWidth=r*(forest?.036:.018);ctx.stroke(path)
   }

   ctx.restore()
      if(lunar&&mz>.15){
    // Moving reflection on fine inclusions. Anchor each spark to its own face.
    ctx.save();ctx.clip(path)
    const center=v.reduce((p,q)=>[p[0]+q[0]/v.length,p[1]+q[1]/v.length],[0,0])
    for(let j=0;j<29;j++){
     let a=v[j%v.length],b=v[(j+1)%v.length],q=(.754877*j+.23*i)%1,k=.62+.32*((j*.319+i*.739)%1)
     let intensity=Math.max(0,cos(1.893*j+i*7.1+mx*5-my*7+mz*4+angles[2]*2+time*2.25))**22
     if(intensity<.05)continue
     let x=r*((1-k)*center[0]+k*(q*a[0]+(1-q)*b[0])),y=r*((1-k)*center[1]+k*(q*a[1]+(1-q)*b[1]))
     let s=r*(.003+.006*intensity)*Math.min(1,mz*2)
     ctx.fillStyle='rgba(255,240,183,'+(.16+.84*intensity)+')'
     ctx.fillRect(x-s,y-s,s*2,s*1.65)
     if(intensity>.79&&j%4===0){
      ctx.fillStyle='#ffe49c44';ctx.beginPath();ctx.arc(x,y,s*3,0,TAU);ctx.fill()
      ctx.beginPath();ctx.moveTo(x,y-s*4);ctx.lineTo(x+s*.58,y-s*.54);ctx.lineTo(x+s*3.5,y);ctx.lineTo(x+s*.58,y+s*.54);ctx.lineTo(x,y+s*4);ctx.lineTo(x-s*.58,y+s*.54);ctx.lineTo(x-s*3.5,y);ctx.lineTo(x-s*.58,y-s*.54);ctx.closePath();ctx.fillStyle='#fffbdd';ctx.fill()
     }
    }
    ctx.restore()
   }
   ctx.strokeStyle='rgba('+tone+','+Math.min(1,alpha+.1*gloss+.1*rim)+')';ctx.lineWidth=Math.max(.4,r*width);ctx.stroke(path)
   for(let j=0;j<v.length;j++){
    let [a,b]=v[j],[c,d]=v[(j+1)%v.length],spec=Math.pow(Math.max(0,1-Math.abs((a+c)*.5+(d+b)*.24+.48)),8)
    if(spec>.08&&shine>.3){ctx.beginPath();ctx.moveTo(a*r,b*r);ctx.lineTo(c*r,d*r);ctx.strokeStyle='rgba(255,254,240,'+spec*.79*shine+')';ctx.lineWidth=r*.017;ctx.stroke()}
   }
  }
  ctx.restore()
 }
 const randomInt=n=>{let a=new Uint32Array(1);do{crypto.getRandomValues(a)}while(a[0]>=4294967296-4294967296%n);return a[0]%n}
 // Impact resonances: body Hz, decay, inharmonic ratios, noise, damping, pitch drift, secondary click.
 const voices={
  Bloodglass:[720,.036,2.34,4.32,.23,.48,-.13,.013],
  Caldera:[146,.042,2.72,5.2,.73,.19,-.32,.022],
  Wildwood:[364,.023,1.62,3.14,.36,.35,-.06,.017],
  Solstice:[992,.068,2.61,3.85,.12,.58,.026,0],
  Astral:[1250,.084,1.506,3.14,.11,.22,.03,.036],
  Nightshade:[232,.046,1.24,2.45,.53,.08,-.3,0],
  Clockwork:[1690,.013,1.47,2.2,.51,.86,-.04,.034],
  Atlas:[485,.015,2.47,4.1,.83,.28,-.14,.021],
  Sunmilk:[624,.053,1.97,3.09,.13,.18,-.19,.009],
  Eclipse:[276,.083,1.506,3.56,.14,.12,-.085,0],
  Frostrose:[1470,.048,1.837,3.18,.15,.62,-.012,.019]
 }
 let audio,master
 function mute(off){if(master)master.gain.setTargetAtTime(off?0:1,audio.currentTime,.006)}
 function unlock(){
  if(!window.AudioContext)return
  try{
   if(!audio){
    audio=new AudioContext()
    master=audio.createGain();master.connect(audio.destination)
   }
   mute(false);audio.resume().catch(()=>{})
  }catch{}
 }
 function impact(name,n,sr,hit){
  let [freq,decay,p,q,grain,damp,bend,after]=voices[name]
  freq*=({4:1.21,6:1.09,8:1.035,10:.98,12:.93,20:.865,100:.8})[n]*(1+.025*hit)
  let d=new Float32Array(Math.ceil(sr*(decay*5+after))),lp=0,peak=.01
  for(let i=0;i<d.length;i++){
   let t=i/sr,phase=TAU*freq*(t+.013*bend*(t/.013-1+Math.exp(-t/.013)))
   lp+=damp*(Math.random()*2-1-lp)
   let strike=(.55*sin(phase)+.34*sin(p*phase)*Math.exp(-21*t)+.23*sin(q*phase)*Math.exp(-64*t))*Math.exp(-t/decay)
   let air=lp*Math.exp(-(name==='Atlas'?92:165)*t)
   let echo=after&&t>after?sin(phase*1.22)*.37*Math.exp(-(t-after)*121)*(1-Math.exp(-(t-after)*4800)):0
   let v=((1-grain)*strike+grain*air+echo)*(1-Math.exp(-1850*t))*Math.min(1,(d.length-i)/90)
   d[i]=v;peak=Math.max(peak,Math.abs(v))
  }
  const level=({Eclipse:.068,Caldera:.094,Atlas:.098,Solstice:.044,Frostrose:.04,Astral:.036,Clockwork:.065,Nightshade:.083})[name]||.066
  for(let i=0;i<d.length;i++)d[i]*=level/peak
  return d
 }
 function clack(name,n,hit,count){
  if(!audio||!master)return
  let a=audio,d=impact(name,n,a.sampleRate,hit),s=a.createBufferSource(),buf=a.createBuffer(1,d.length,a.sampleRate)
  let g=a.createGain();g.gain.value=[0,1,.42,.19,.073][hit]/count**.65
  buf.getChannelData(0).set(d);s.buffer=buf;s.connect(g);g.connect(master);s.start()
 }
 const palettes={
  Solstice:['#56d5ff','#ffbd81'],Bloodglass:['#fa224f','#62ebd8'],Caldera:['#ff5c13','#ffcb74'],
  Wildwood:['#9ac76a','#f4c55c'],Astral:['#c492ff','#8ef7ff'],Nightshade:['#9873ab','#422d64'],
  Clockwork:['#e5833e','#ffe1a2'],Atlas:['#bb8054','#f9e2ac'],Sunmilk:['#ffbb20','#fff3b4'],
  Eclipse:['#e14a65','#ffd798'],Frostrose:['#ee609d','#c4eaff']
 }
 function effect(c,name,x,y,r,t,index){
  let [a,b]=palettes[name],fade=sin(Math.PI*t),s=1-(1-t)**2
  c.save();c.translate(x,y);c.scale(r,r);c.lineCap='round';c.lineJoin='round'
  function ring(radius,col,width=.015,start=0,span=TAU){c.beginPath();c.arc(0,0,radius,start,start+span);c.lineWidth=width;c.strokeStyle=col;c.stroke()}
  function line(points,col,width){c.beginPath();points.forEach(([u,v],i)=>i?c.lineTo(u,v):c.moveTo(u,v));c.lineWidth=width;c.strokeStyle=col;c.stroke()}
  function gem(rx,ry,col){c.beginPath();c.moveTo(0,-ry);c.lineTo(rx,0);c.lineTo(0,ry);c.lineTo(-rx,0);c.closePath();c.fillStyle=col;c.fill()}
  c.globalAlpha=fade*.91
  if(name==='Solstice'){
   c.save();c.scale(1,.53);ring(.32+.84*s,a,.025);ring(.2+.8*s,b,.011);ring(.17+.62*s,'#c5f8ff',.02,t*5,2.2);c.restore()
  }else if(name==='Clockwork'){
   for(let k=0;k<2;k++){
    c.save();c.rotate((k?1:-1)*t*1.45);let radius=k?.43*s:.82*s
    ring(radius,a,.056);ring(radius,b,.012)
    for(let j=0;j<(k?12:24);j++){c.rotate(TAU/(k?12:24));line([[0,radius],[0,radius+.08]],k?b:a,.067)}
    c.restore()
   }
  }else if(name==='Eclipse'){
   let v=.27+.53*s
   ring(v,a,.07);ring(v,b,.027);ring(v-.035,b,.048,1.2+t,2.2)
   c.save();c.beginPath();c.arc(0,0,v,0,TAU);c.clip();c.fillStyle='#200f23';c.beginPath();c.arc((t-.43)*1.47,-.1,v*.96,0,TAU);c.fill();c.restore()
  }else if(name==='Atlas'){
   c.rotate(t*.6);ring(.78*s,b);ring(.85*s,a,.027)
   for(let j=0;j<8;j++){c.rotate(Math.PI/4);c.save();c.translate(0,-.46*s);gem(.065,(j%2?.26:.49)*s,j%2?a:b);c.restore()}
  }else if(name==='Astral'){
   let pts=Array.from({length:7},(_,i)=>[cos(i*TAU/7+s)*.77*s,sin(i*TAU/7+s)*.77*s])
   line(pts.slice(0,1+Math.ceil(t*9)),a,.012)
   for(let [u,v] of pts){c.save();c.translate(u,v);gem(.035,.12,b);gem(.1,.023,b);c.restore()}
  }else if(name==='Sunmilk'){
   for(let i=0;i<16;i++){c.rotate(TAU/16);c.save();c.translate(0,.87*s);gem(.03,(i%2?.15:.33)*fade,i%2?a:b);c.restore()}
   ring(.6*s,b,.045)
  }else if(name==='Bloodglass'){
    for(let i=0;i<6;i++){c.rotate(TAU/6);line([[0,0],[.09,.26],[-.11,.43],[.18,.86]],i%2?a:b,.012)}
  }else if(name==='Frostrose'){
   for(let i=0;i<6;i++){c.rotate(TAU/6);line([[0,0],[0,.92*s]],b,.022);line([[-.2,.78*s],[0,.55*s],[.2,.78*s]],b,.02)}
  }
  for(let i=0;i<18;i++){
   let k=(i*0.618+index*.27)%1,ph=i*2.4+index,z=cos(ph),l=sin(ph),dx=z*(.38+.91*s)*(.53+.46*k),dy=l*(.32+.84*s)*(.55+.45*k)
   c.save();c.globalAlpha=fade*(.47+.53*k)
   if(name==='Wildwood') {dx+=t*.6;dy+=t*.52-.16}
   if(name==='Caldera'||name==='Nightshade') {dy=l*.45-t*(.43+.65*k);dx=.62*z+sin(t*6+ph)*t*.27}
   if(name==='Bloodglass')dy+=t*t*.48
   c.translate(dx,dy);c.rotate(ph+3*t*(i%2?1:-1));let col=i%3?a:b
   if(name==='Wildwood'||name==='Frostrose'){
    c.beginPath();c.moveTo(0,-.14);c.quadraticCurveTo(.16,.02,0,.14);c.quadraticCurveTo(-.09,.02,0,-.14);c.fillStyle=col;c.fill();line([[0,.13],[0,-.08]],i%3?b:a,.007)
   }else if(name==='Nightshade'){
    c.globalAlpha*=.48;let g=c.createRadialGradient(0,0,0,0,0,.39)
    g.addColorStop(0,col);g.addColorStop(1,col+'00');c.fillStyle=g;c.fillRect(-.4,-.4,.8,.8)
   }else if(name==='Caldera'){c.rotate(-ph-3*t*(i%2?1:-1));gem(.012+.021*k,.028+.085*k,col)}
   else if(name==='Bloodglass'){gem(.02+.045*k,.043+.133*k,col)}
   else if(name==='Solstice'){ring(.014+.038*k,col,.013)}
   else {gem(.011+.014*k,.044+.038*k,col);gem(.046,.012,col)}
   c.restore()
  }
  c.restore()
 }
 const active=new WeakMap()
 function cancel(canvas){active.delete(canvas)}
 function dismiss(canvas,theme,poses,hold=1450){
  const token={};active.set(canvas,token)
  let start=performance.now()+hold,ctx=canvas.getContext('2d')
  function tick(now){
   if(active.get(canvas)!==token)return
   let t=Math.min(1,Math.max(0,(now-start)/720))
   ctx.clearRect(0,0,canvas.clientWidth,canvas.clientHeight)
   if(t>=1){cancel(canvas);return}
   poses.forEach(([image,n,v,x,y,r,angle],i)=>{
    if(t<.78){
     ctx.save();ctx.globalAlpha=(1-(t/.78)**1.65)
     let drift=theme==='Caldera'||theme==='Nightshade'?-r*t*.42:theme==='Wildwood'?r*t*.25:0
     paint(ctx,image,n,v,x,y+drift,r*(1-t*t*(theme==='Clockwork'?.97:.5)),[angle[0],angle[1],angle[2]+(theme==='Clockwork'?t*t*1.5:0)])
     ctx.restore()
    }
    effect(ctx,theme,x,y,r,t,i)
   })
   requestAnimationFrame(tick)
  }
  if(theme==='Eclipse'){
   let last=0
   function holdGlint(now){
    if(active.get(canvas)!==token)return
    if(now>=start){tick(now);return}
    if(now-last>50){
     last=now;ctx.clearRect(0,0,canvas.clientWidth,canvas.clientHeight)
     for(const pose of poses)paint(ctx,...pose,0,now/1000)
    }
    requestAnimationFrame(holdGlint)
   }
   requestAnimationFrame(holdGlint)
  }else setTimeout(()=>{if(active.get(canvas)===token)requestAnimationFrame(tick)},hold)
 }
 function jobs(sides,values){
  const out=[]
  values.forEach(v=>{
   if(!Number.isInteger(v)||v<1||v>sides)throw RangeError('Invalid die value')
   if(sides===100)out.push([100,Math.floor(v%100/10)*10],[10,v%10||10])
   else out.push([sides,v])
  })
  return out
 }
 async function roll({canvas,theme='Solstice',sides=20,count=1,values,sound=false,vanish=true,size=1,offset=0,dpr=2}){
  if(!data.themes[theme]?.[sides]||!Number.isInteger(count)||count<1||count>6||values&&(!Array.isArray(values)||!values.length||values.length>6))throw RangeError('Invalid roll')
  cancel(canvas);if(sound)unlock()
  values=values||Array.from({length:count},()=>1+randomInt(sides))
  let list=jobs(sides,values),dice=await Promise.all(list.map(async ([n,v],i)=>({n,v,image:await texture(theme,n),delay:50*i,spin:(i%2?-1:1)*(1+Math.random()*1.3),angle:(Math.random()-.5)*.36,hit:-1})))
  const ctx=canvas.getContext('2d'),start=performance.now(),reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let poses=[];await new Promise((done,fail)=>{
   function frame(now){
    try{
    let W=canvas.clientWidth,H=canvas.clientHeight,scale=Math.min(devicePixelRatio||1,dpr)
    if(canvas.width!==Math.round(W*scale)||canvas.height!==Math.round(H*scale)){canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale)}
    ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,W,H)
    let cols=Math.min(dice.length,W>H*1.1?4:2)
    if(dice.length==3&&W>H*.9)cols=3
    let rows=Math.ceil(dice.length/cols),r=Math.min(119,W/(cols*2.37),(H-26)/(rows*2.4))*size,finished=true
    dice.forEach(({n,v,image,delay,spin,angle},i)=>{
     let t=reduced?1:Math.min(1,(now-start-delay)/1310)
     if(t<1)finished=false
     if(t<0)return
     let line=Math.floor(i/cols),number=Math.min(dice.length-line*cols,cols)
     let endX=W/2+offset*r+(i%cols-(number-1)/2)*2.26*r,endY=H/2+(line-(rows-1)/2)*2.2*r
     let travel=(1-t)**2.45,breaks=[0,.4,.66,.84,.95,1],bounce=breaks.findIndex(x=>x>t)-1
     if(bounce<0)bounce=5
     let f=bounce===5?1:(t-breaks[bounce])/(breaks[bounce+1]-breaks[bounce])
     let air=4*f*(1-f)*.42**bounce
     if(t===1)poses[i]=[image,n,v,endX,endY,r,[n===4?.52:.19,0,angle]];if(bounce>dice[i].hit){dice[i].hit=bounce;if(sound&&!reduced&&bounce>0&&bounce<5)clack(theme,n,bounce,dice.length)}
     let x=endX+((i%2?W+r:-r)-endX)*travel,y=endY+(H*.83-endY)*travel-r*air*.76
     let turn=(1-t)**2*TAU
     paint(ctx,image,n,v,x,y,r*(1+air*.16),[(n===4?.52:.19)+turn*spin,turn*1.28+Math.sin(t*19)*.18*(1-t),angle+turn*.77],air,now/1000)
    })
    if(finished)done();else requestAnimationFrame(frame)
    }catch(e){fail(e)}
   }
   requestAnimationFrame(frame)
  })
  if(vanish&&!reduced)dismiss(canvas,theme,poses);else if(theme==="Eclipse"&&!reduced)shimmer(canvas,poses);return {values,total:values.reduce((a,b)=>a+b,0)}
 }
 function shimmer(canvas,poses){
  if(typeof window==='undefined'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const token={};active.set(canvas,token)
  const ctx=canvas.getContext('2d')
  let prev=0
  function twinkle(now){
   if(active.get(canvas)!==token)return
   if(now-prev>50){
    prev=now
    ctx.clearRect(0,0,canvas.clientWidth,canvas.clientHeight)
    for(let pose of poses)paint(ctx,...pose,0,now/1000)
   }
   requestAnimationFrame(twinkle)
  }
  requestAnimationFrame(twinkle)
 }
 return {roll,paint,texture,transform,jobs,cancel,mute,effect,impact,shimmer}
}


