(()=>{
 const canvas=document.querySelector('canvas'),g=canvas.getContext('2d');
 const {sin,cos,sqrt,PI,random,pow,min,max}=Math,TAU=2*PI;
 const cfg=config.orb,reduce=matchMedia('(prefers-reduced-motion: reduce)');
 const capacity=62400;
 let count=33000,target=60,due=0,dtFrame=16.67,frames=0,sample=0;
 const ease=ms=>1-Math.exp(-dtFrame/ms);
 const points=new Float32Array(capacity*6);
 for(let i=0;i<points.length;i+=6){
   const a=random()*TAU,y=random()*2-1,r=sqrt(1-y*y);
   points.set([r*cos(a),y,r*sin(a),random(),random(),random()],i)
 }
 // Store each particle's location on the new shapes once.
 const forms=new Float32Array(capacity*12);
 for(let i=0;i<capacity;i++){
   const j=i*6,k=i*12;
   const x=points[j],y=points[j+1],z=points[j+2],u=points[j+3],v=points[j+4],q=points[j+5];
   const a=TAU*u,r=Math.sqrt(1-y*y);
   forms[k]=.053*r*16*sin(a)**3;
   forms[k+1]=-.053*r*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a)+2);
   forms[k+2]=.34*y;
   const arm=i%11,d=.92*u,branch=Math.floor(v*4)-1.5;
   const angle=TAU*arm/11+.13*sin(arm*17)+.14*sin(8*d+arm)+branch*max(0,d-.38)*.48;
   const fuzz=.038*(1-u)+.009;
   forms[k+3]=q<.25?.19*x:d*cos(angle)+fuzz*x;
   forms[k+4]=q<.25?.19*y:d*sin(angle)+fuzz*y;
   forms[k+5]=q<.25?.19*z:.24*d*sin(arm*4)+.04*z;
   const plane=i%3*PI/3,major=.94*cos(a),minor=.29*sin(a);
   forms[k+6]=q<.23?.17*x:major*cos(plane)-minor*sin(plane)+x*.018;
   forms[k+7]=q<.23?.17*y:major*sin(plane)+minor*cos(plane)+y*.018;
   forms[k+8]=q<.23?.17*z:.69*sin(a);
   const radius=.98*u**1.4,theta=(i%4)*PI/2+radius*5.8+(v-.5)*.8;
   forms[k+9]=radius*cos(theta)+.058*x;
   forms[k+10]=radius*sin(theta)+.058*y;
   forms[k+11]=z*(.04+.12*(1-radius)**5)
 }
 const stars=Array.from({length:350},()=>[random(),random(),random()]);
 let w,h,R,frame,last=-100,elapsed=0;
 function resize(){
   const d=min(1.5,devicePixelRatio||1);
   w=canvas.width=Math.round(canvas.clientWidth*d);
   h=canvas.height=Math.round(canvas.clientHeight*d);
   R=min(w,h)*.465;
   if(reduce.matches||!cfg.speed)paint(0)
 }
 const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x)};
 const opts=config.interaction;
 let px=0,py=0,inside=false,hold=null,hover=0,pull=0,ax=0,ay=0;
 let grabX=0,grabY=0,spring=0;
 let trail=[],waves=[];
 const menu=document.getElementById('modes');
 const compact=matchMedia('(max-aspect-ratio:3/2),(max-width:900px),(max-height:560px)');
 menu.open=!compact.matches;
 compact.addEventListener('change',()=>{menu.open=!compact.matches;panel.open=!compact.matches});
 const buttons=[...document.querySelectorAll('nav button')];
 let mode=0,weights=buttons.map((_,i)=>Number(i===0)),zoom=1,targetZoom=1;
 let activity=performance.now(),moved=activity,wake=-1e5,burst=-1e5,tap=-1e5,tx=0,ty=0;
 let spin=0,gust=0,sleep=0,charge=0,still=0,scanY=0;
 function touch(now){
   if(now-activity>=opts.idleSeconds*1000)wake=now;
   activity=now
 }
 buttons.forEach((button,j)=>button.addEventListener('click',()=>{
   if(compact.matches)menu.open=false;
   menu.querySelector('summary').textContent=button.textContent;
   mode=j;touch(performance.now());
   buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===j)));
   if(reduce.matches||!cfg.speed)paint(0)
 }));
 canvas.addEventListener('wheel',e=>{
   if(e.ctrlKey||e.metaKey)return;
   if(!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
   const delta=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?300:1);
   const nextZoom=min(2,max(.55,targetZoom*Math.exp(.0017*max(-180,min(180,delta)))));
   if(nextZoom===targetZoom)return;
   e.preventDefault();touch(performance.now());targetZoom=nextZoom;
   if(reduce.matches||!cfg.speed)paint(0)
 },{passive:false});
 canvas.addEventListener('contextmenu',e=>{if(inside)e.preventDefault()});
 function dynamics(now){
   const instant=reduce.matches||!cfg.speed;
   weights=weights.map((a,j)=>instant?Number(j===mode):a+(Number(j===mode)-a)*ease(230));
   zoom+=(targetZoom-zoom)*(instant?1:ease(85));
   const originalHeight=window.innerHeight*(window.innerHeight<=550 ? .42 : .52)*h/canvas.clientHeight;
   R=min(min(w,h)*.49,min(w,originalHeight)*.418*cfg.ringScale*(1+(cfg.scale-1)*weights[0]))*zoom;
   sleep+=((!hold&&now-activity>opts.idleSeconds*1000?1:0)-sleep)*ease(240);
   still+=((inside&&!hold?smooth((now-moved-650)/1300):0)-still)*ease(165);
   charge=hold&&!hold.drag?smooth((now-hold.start-220)/1350):charge*(1-ease(155));
   spin*=1-ease(760);gust*=1-ease(260)
 }
 function track(e){
   if(hold && hold.id!==e.pointerId)return;
   const box=canvas.getBoundingClientRect();
   const x=((e.clientX-box.left)/box.width-.5)*w/R;
   const y=((e.clientY-box.top)/box.height-.5)*h/R;
   const stamp=performance.now(),was=inside;
   inside=x*x+y*y<=1;
   if(inside||hold){
     touch(stamp);
     const dt=max(6,stamp-moved);
     if(was&&dt<150){
       const velocity=Math.hypot(x-px,y-py)/dt;
       gust=max(gust,smooth((velocity-.004)*130));
       if(x*x+y*y>.055)spin=min(3,max(-3,spin+1.6*(px*y-py*x)))
     }
     moved=stamp
   }
   if(hold && Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>3)hold.drag=true;
   if(inside||hold){
     px=max(-w/(2*R),min(w/(2*R),x));
     py=max(-h/(2*R),min(h/(2*R),y))
   }
   canvas.style.cursor=hold?'grabbing':inside?'grab':'';
   if((inside||hold)&&!reduce.matches&&opts.trailMs){
     const now=performance.now(),prev=trail.at(-1);
     if(!prev||now-prev.time>10){
       trail.push({x:px,y:py,time:now,cut:!prev||now-prev.time>110||Math.hypot(px-prev.x,py-prev.y)>.45});
       if(trail.length>100)trail.shift()
     }
   }
 }
 canvas.addEventListener('pointermove',track);
 canvas.addEventListener('pointerleave',()=>{inside=false});
 canvas.addEventListener('pointerdown',e=>{
   if(hold||e.button!==0)return;
   track(e);if(!inside)return;
   grabX=px;grabY=py;spring=pull=0;
   hold={start:performance.now(),id:e.pointerId,x:e.clientX,y:e.clientY,drag:false};
   canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing'
 });
 function release(e){
   if(!hold||e.pointerId!==hold.id)return;
   if(e.type==='pointerup'){
     track(e);
     if(!hold.drag&&inside&&!reduce.matches){
       const time=performance.now();
       if(time-tap<340&&Math.hypot(px-tx,py-ty)<.19){burst=time;tap=-1e5}
       else{tap=time;tx=px;ty=py}
       waves.push({x:px,y:py,time:performance.now()});if(waves.length>3)waves.shift()
     }
   }
   hold=null;
   if(e.pointerType!=='mouse'||e.type!=='pointerup')inside=false;
   canvas.style.cursor=inside?'grab':''
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,release);
 addEventListener('blur',()=>{hold=null;inside=false;canvas.style.cursor=''});
 function effects(now){
   hover+=((inside?1:0)-hover)*ease(inside?max(5,opts.responseMs||24):95);
   if(hold?.drag){
     ax=px;ay=py;spring=0;
     pull+=(1-pull)*ease(max(5,opts.responseMs||24))
   }else{
     // Damped oscillator, integrated in small steps even on slow devices.
     for(let remaining=dtFrame;remaining>0;remaining-=8){
       const dt=min(8,remaining)/1000;
       spring-=dt*(205*pull+14*spring);
       pull+=spring*dt
     }
   }
   trail=trail.filter(p=>now-p.time<opts.trailMs);
   waves=waves.filter(p=>now-p.time<1800);
   for(const p of waves)p.radius=(now-p.time)*.00165;
 }
 function overlay(now,mono){
   g.save();g.scale(R,R);g.lineCap='round';
   const strength=max(hover,pull);
   if(strength>.01){
     const grad=g.createRadialGradient(px,py,0,px,py,.24);
     grad.addColorStop(0,mono?'#ffffff':pull>.25?'#ffcd82':'#89e9ff');grad.addColorStop(1,mono?'#ffffff00':'#227aff00');
     g.globalAlpha=strength*.38;g.fillStyle=grad;g.fillRect(px-.25,py-.25,.5,.5)
   }
   for(let j=1;j<trail.length;j++){
     const a=trail[j-1],b=trail[j];if(b.cut)continue;
     const f=1-(now-b.time)/opts.trailMs;
     g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);
     g.strokeStyle=mono?'#ffffff':pull>.3?'#ffc372':'#59caff';
     g.lineWidth=.043*f;g.globalAlpha=.16*f;g.stroke();
     g.lineWidth=.009*f;g.globalAlpha=.85*f;g.strokeStyle=mono?'#ffffff':'#c8f6ff';g.stroke()
   }

   for(const p of waves)for(let k=0;k<min(opts.rings,5);k++){
     const r=p.radius-k*.16;if(r<=0||r>2.05)continue;
     g.beginPath();g.arc(p.x,p.y,r,0,TAU);
     g.strokeStyle=mono?'#ffffff':k===1?'#ffd391':'#95edff';
     g.globalAlpha=(1-r/2.05)*.14;g.lineWidth=.024;g.stroke();
     g.globalAlpha=(1-r/2.05)*.78;g.lineWidth=.005;g.stroke()
   }
   g.restore()
 }
 // Move only the canvas. Keep the player, timer and controls mounted.
 const focusButton=document.getElementById('focusMode');
 const chromeParts=[...document.querySelectorAll('body > header,body > details,body > div,body > footer,body > section')];
 const root=document.documentElement;
 let focused=false,backgroundPress=null,focusAudio=()=>{};
 function centerOrb(){
   if(!focused)return;
   const box=canvas.getBoundingClientRect();
   const matrix=getComputedStyle(canvas).transform;
   const dy=matrix==='none'?0:new DOMMatrixReadOnly(matrix).m42;
   canvas.style.transform='translateY('+(innerHeight/2-box.top-box.height/2+dy)+'px)'
 }
 function setFocus(on){
   if(focused===on)return;
   focused=on; backgroundPress=null;
   if(on)focusAudio();
   for(const node of chromeParts)node.inert=on;
   root.classList.toggle('orb-only',on);
   if(on)centerOrb();
   else{
     canvas.style.transform='';
     focusButton.focus({preventScroll:true})
   }
 }
 focusButton.addEventListener('click',()=>setFocus(true));
 addEventListener('resize',centerOrb);
 addEventListener('keydown',e=>{if(focused&&e.key==='Escape')setFocus(false)});
 function onParticles(e){
   const b=canvas.getBoundingClientRect();
   const x0=Math.round((e.clientX-b.left)*w/b.width),y0=Math.round((e.clientY-b.top)*h/b.height);
   const pad=Math.ceil((e.pointerType==='touch'?22:14)*w/b.width);
   if(!pixels)return Math.hypot(x0-w/2,y0-h/2)<R;
   for(let y=max(0,y0-pad);y<min(h,y0+pad);y++)
     for(let x=max(0,x0-pad);x<min(w,x0+pad);x++)
       if(pixels[(y*w+x)*4+3])return true;
   return false
 }
 addEventListener('pointerdown',e=>{
   if(!focused||!e.isPrimary||e.button!==0)return;
   if(!onParticles(e)){
     backgroundPress={id:e.pointerId,x:e.clientX,y:e.clientY};
     e.stopPropagation()
   }
 },true);
 addEventListener('pointerup',e=>{
   const start=backgroundPress;
   if(!start||start.id!==e.pointerId)return;
   backgroundPress=null;
   if(Math.hypot(start.x-e.clientX,start.y-e.clientY)<8)setFocus(false)
 },true);
 addEventListener('pointercancel',()=>{backgroundPress=null});
 function setupMusic(){
   const sound=document.getElementById('sound'),eq=document.getElementById('equalizer');
   const message=document.getElementById('musicStatus');
   const track=document.getElementById('track');
   let ctx,source,analyser,volume,bins,playing=false,reactive=false,serial=0;
   const light=document.getElementById('lightEQ'),color=document.getElementById('colorEQ'),pause=document.getElementById('pause');
   let motionOn=false,lightOn=false,colorOn=false,paused=false;
   pause.addEventListener('click',()=>{
     if(paused){
       paused=false;if(!playing&&!reactive)playing=true;
       return start(false)
     }
     paused=true;++serial;track.pause();reflect()
   });
   const slider=document.getElementById('volume'),levelText=document.getElementById('volumeText');
   const volumeKey='semidal.music.volume';
   let level=Math.round((config.audio.volume??.55)*100);
   try{
     const prev=localStorage.getItem(volumeKey);
     if(prev!==null&&Number.isFinite(Number(prev)))level=Number(prev)
   }catch{}
   slider.value=String(min(100,max(0,level)));
   function syncVolume(){
     level=Number(slider.value);
     levelText.textContent=level+'%';
     slider.setAttribute('aria-valuetext',level+'%');
     if(volume)volume.gain.setTargetAtTime(playing?level/100:0,ctx.currentTime,.015)
   }
   slider.addEventListener('input',()=>{
     syncVolume();
     try{localStorage.setItem(volumeKey,String(level))}catch{}
   });
   syncVolume();
   document.getElementById('nextTrack').addEventListener('click',()=>{
     if(local&&!localURLs.length){picker.click();return}
     paused=false;if(!playing&&!reactive)playing=true;
     failed=0;start(true,true)
   });
   let bass=0,avg=0,high=0,lastHit=-1e4;
   focusAudio=()=>{
     if(local&&!localURLs.length)return;
     reactive=motionOn||lightOn||colorOn;
     if(!paused&&!track.paused){reflect();return}
     paused=false;playing=true;failed=0;start(false)
   };
   function reflect(){
     pause.disabled=!paused&&!playing&&!reactive;
     pause.textContent=paused?'▶ Resume':'Ⅱ Pause';
     ticker.className=paused?'paused':'';
     for(const [button,on] of [[sound,playing],[eq,motionOn],[light,lightOn],[color,colorOn]]){
       button.setAttribute('aria-pressed',String(on));
       button.querySelector('span').textContent=on?'On':'Off'
     }
   }
   function fail(){
     ticker.hidden=true;++serial;paused=motionOn=lightOn=colorOn=playing=reactive=false;track.pause();reflect();
     message.textContent=track.error?'Track unavailable. Check the audio file.':'Audio unavailable. Tap to retry.'
   }
   let files=[],totalTracks=0,request;
   const ticker=document.getElementById('ticker');
   function titleFor(name){
     const base=name.replace(/\.[^.]+$/,'').replace(/_/g,' ').trim();
     const clean=base.replace(/^\d+[. )-]+/,'').replace(/^.*?\s+[-–—]\s+/,'').trim();
     return clean||base
   }
   function showTitle(name){
     const title=titleFor(name);
     ticker.hidden=false;ticker.title=title;ticker.setAttribute('aria-label',title);
     const line=document.createElement('div');
     line.style.animationDuration=Math.max(9,(title.length+8)*.32)+'s';
     for(let i=0;i<2;i++){
       const part=document.createElement('span');part.textContent=title;
       part.setAttribute('aria-hidden','true');line.append(part)
     }
     ticker.replaceChildren(line)
   }
   let folder=config.audio.folder,localURLs=[];
   const local=location.protocol==='file:';
   const picker=document.getElementById('localMusic'),browse=document.getElementById('browseMusic');
   browse.hidden=!local;
   browse.onclick=()=>picker.click();
   picker.onchange=()=>{
     const tracks=Array.from(picker.files).filter(f=>/\.(mp3|m4a|ogg|wav|aac|flac|opus|webm|mp4)$/i.test(f.name)).sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true}));
     if(!tracks.length)return;
     track.pause();localURLs.forEach(url=>URL.revokeObjectURL(url));
     localURLs=tracks.map(f=>URL.createObjectURL(f));
     files=tracks.map(f=>f.name);totalTracks=files.length;current=1;failed=0;
     picker.value='';paused=false;playing=true;start(true)
   };

   async function readList(url){
     const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),6500);
     try{
       const r=await fetch(url,{cache:'no-store',signal:ctrl.signal});
       if(!r.ok)throw Error('HTTP '+r.status);
       const raw=await r.text();
       if(raw.trim().startsWith('<?'))throw Error('PHP disabled');
       try{return JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw Error('Expected JSON, got a different page')}
     }finally{clearTimeout(timeout)}
   }
   function accept(data){
     if(localURLs.length)return;
     if(data?.error)throw Error(String(data.error));
     const names=Array.isArray(data)?data:data?.files;
     if(!Array.isArray(names))throw Error('Invalid playlist format');
     const valid=names.filter(n=>typeof n==='string'&&!/[\\/]/.test(n)&&/\.(mp3|m4a|ogg|wav|aac|flac|opus|webm|mp4)$/i.test(n));
     if(!valid.length)throw Error('No supported audio files in assets/');
     folder=typeof data.folder==='string'&&/^[a-zA-Z]+(?:\/[a-zA-Z]+)?$/.test(data.folder)?data.folder:config.audio.folder;
     files=valid;totalTracks=files.length;current=1
   }
   async function loadList(){
     if(files.length)return;
     if(!request)request=(async()=>{
       if(local)throw Error('Local preview: choose your music files.');
       if(config.audio.files?.length)return accept(config.audio.files);
       try{accept(await readList('playlist.php?v=4'))}
       catch(first){
         try{accept(await readList('assets/playlist.json'))}
         catch(second){throw Error('playlist.php: '+first.message+' · playlist.json: '+second.message)}
       }
     })().finally(()=>{request=null});
     await request
   }
   let current=1,failed=0;
   loadList().catch(()=>{browse.hidden=false});
   function advance(broken){
     if(paused||(!playing&&!reactive))return;
     if(broken&&++failed>=totalTracks){
       fail();browse.hidden=false;message.textContent='No playable tracks. Check the audio files.';return
     }
     current=current%totalTracks+1;
     start(true)
   }
   function toggle(isSound){
     if(isSound===true)playing=!playing;
     else if(isSound==='light')lightOn=!lightOn;
     else if(isSound==='color')colorOn=!colorOn;
     else motionOn=!motionOn;
     reactive=motionOn||lightOn||colorOn;
     if(!lightOn)lastHit=-1e4;
     if(paused){reflect();syncVolume();return}
     failed=0;
     return start(false)
   }
   async function start(change,skip=false){
     const id=++serial;
     message.textContent='';reflect();
     if(!playing&&!reactive){ticker.hidden=true;track.pause();return}
     if(change)ticker.hidden=true;
     try{
       if(!ctx){
         ctx=new (window.AudioContext||window.webkitAudioContext)();
         source=ctx.createMediaElementSource(track);
         analyser=ctx.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.48;
         bins=new Uint8Array(analyser.frequencyBinCount);
         volume=ctx.createGain();volume.gain.value=0;
         source.connect(analyser);analyser.connect(volume);volume.connect(ctx.destination)
       }
       syncVolume();
       if(!totalTracks){
         message.textContent='Loading playlist…';
         try{await Promise.all([ctx.resume(),loadList()])}
         catch(err){if(id===serial){fail();browse.hidden=false;message.textContent=err.message}return}
         if(id!==serial)return
       }
       if(skip)current=current%totalTracks+1;
       if(change||!track.getAttribute('src')||track.error||track.ended){
         track.src=localURLs[current-1]||folder+'/'+encodeURIComponent(files[current-1]);
         track.load()
       }
       if(track.paused)message.textContent='Loading music…';
       await Promise.all([ctx.resume(),track.play()]);
       if(id===serial){message.textContent='';showTitle(files[current-1])}
     }catch(e){
       if(id!==serial)return;
       if(e.name==='NotSupportedError'||track.error)advance(true);
       else fail()
     }
   }
   track.addEventListener('ended',()=>{failed=0;advance(false)});
   track.addEventListener('error',()=>{if(track.error)advance(true)});
   sound.addEventListener('click',()=>toggle(true));
   eq.addEventListener('click',()=>toggle(false));
   light.addEventListener('click',()=>toggle('light'));
   color.addEventListener('click',()=>toggle('color'));
   function band(lo,hi){
     const start=max(1,Math.floor(lo*analyser.fftSize/ctx.sampleRate));
     const end=min(bins.length,Math.ceil(hi*analyser.fftSize/ctx.sampleRate));
     let sum=0;for(let i=start;i<end;i++)sum+=bins[i];
     return sum/(255*max(1,end-start))
   }
   let midAvg=0,topAvg=0,prev=0,hues=[0,0,0];
   return now=>{
     let low=0,mid=0,top=0;
     const active=reactive&&analyser&&!track.paused&&!reduce.matches;
     if(active){
       analyser.getByteFrequencyData(bins);
       low=band(38,180);mid=band(180,1800);top=band(1800,9500)
     }
     const change=max(0,low-avg,1.35*(mid-midAvg),1.8*(top-topAvg));
     const rise=max(0,low*.42+mid*.35+top*.23-prev);
     prev=low*.42+mid*.35+top*.23;
     const onset=change*3.2+rise*4;
     const peak=min(1,onset*lightGain);
     if(active&&lightOn&&prev>.035&&peak>.31&&now-lastHit>650)lastHit=now;
     const bands=[low,mid,top],means=[avg,midAvg,topAvg];
     for(let k=0;k<3;k++){
       const desired=active&&colorOn?min(1,colorGain*(bands[k]*(.32+.13*k)+max(0,bands[k]-means[k])*3)):0;
       hues[k]+=(desired-hues[k])*ease(desired>hues[k]?38:190)
     }
     const kick=min(1,sensitivity*(low*.25+max(0,low-avg)*3.2+rise*1.5));
     avg+=(low-avg)*ease(560);midAvg+=(mid-midAvg)*ease(560);topAvg+=(top-topAvg)*ease(560);
     bass+=(kick-bass)*ease(kick>bass?16:185);
     high+=(min(1,peak*.66+lightGain*(mid*.13+top*.24))-high)*ease(55);
     meter.style.transform='scaleX('+min(1,prev+change)+')';
     return {level:active&&motionOn?bass:0,high:active&&lightOn?high:0,hit:active&&lightOn?lastHit:-1e4,hues:active&&colorOn?hues:null}
   }
 }
 const meter=document.getElementById('meter'),sens=document.getElementById('sensitivity');
 let sensitivity=1.6,lightGain=1.6,colorGain=1.6;
 const gains=[sens,document.getElementById('lightGain'),document.getElementById('colorGain')];
 function spectrum(base,hues){
   if(!hues)return base;
   const targets=[0xff653b,0x33faff,0xd66aff];
   return base.map((rgb,j)=>{
     let sum=0,r=0,g=0,b=0;
     for(let k=0;k<3;k++){
       const weight=hues[k]*(.08+.92*Math.exp(-((j-2*k)**2)*.9));
       sum+=weight;r+=weight*(targets[k]>>16);g+=weight*((targets[k]>>8)&255);b+=weight*(targets[k]&255)
     }
     if(sum<.001)return rgb;
     const a=min(1,sum*1.55),f=a/sum;
     return (Math.round((rgb>>16)*(1-a)+r*f)<<16)|(Math.round(((rgb>>8)&255)*(1-a)+g*f)<<8)|Math.round((rgb&255)*(1-a)+b*f)
   })
 }
 const sampleMusic=setupMusic();
 let flashStrength=.55,lastGlow=-1e4,previousMode=0,lastCycle=-1;
 function glow(now,t,hit){
   if(reduce.matches)return 0;
   const cycle=Math.floor(t/(cfg.cycleSeconds||14)+.76);
   const request=mode!==previousMode||(cycle!==lastCycle&&mode===0&&cycle>0)||hit>lastGlow||burst>lastGlow;
   if(request&&now-lastGlow>620)lastGlow=now;
   previousMode=mode;lastCycle=cycle;
   const age=now-lastGlow+70;
   return flashStrength*smooth(age/85)*(1-smooth((age-125)/560))
 }
 function drawGlow(t,amount,mono){
   if(amount<.001)return;
   g.save();
   for(const side of [-1,1]){
     const x=side*R*.22,y=side*R*.17;
     const halo=g.createRadialGradient(x,y,0,x,y,R*.68);
     halo.addColorStop(0,mono?'#ffffff':side<0?'#ffe6b4':'#aff7ff');
     halo.addColorStop(.38,mono?'#ffffff77':side<0?'#ffc37685':'#50cfff77');
     halo.addColorStop(1,mono?'#ffffff00':'#00112800');
     g.globalAlpha=amount*.77;g.fillStyle=halo;g.fillRect(x-R,y-R,2*R,2*R)
   }
   g.restore()
 }
 // Accumulate additive light in a single reusable layer instead of issuing
 // a separate fillRect and color change for every particle.
 const layer=document.createElement('canvas'),ink=layer.getContext('2d');
 let image,pixels;
 const cool=[0x27adff,0x6fcaff,0xbbd8ee,0xffdcab,0xffc676];
 const warm=[0xec344f,0xf34459,0xff6153,0xff9471,0xffbc97];
 function dot(x,y,s,c,alpha){
   const red=c>>16,green=(c>>8)&255,blue=c&255;
   const left=max(0,Math.floor(x)),right=min(w,Math.ceil(x+s));
   const bottom=min(h,Math.ceil(y+s));
   for(let b=max(0,Math.floor(y));b<bottom;b++){
     const a=alpha*(min(b+1,y+s)-max(b,y));
     for(let l=left;l<right;l++){
       const f=a*(min(l+1,x+s)-max(l,x)),p=(b*w+l)*4;
       pixels[p]+=red*f;pixels[p+1]+=green*f;pixels[p+2]+=blue*f;pixels[p+3]=255
     }
   }
 }
 function paint(t){
   const now=performance.now();effects(now);dynamics(now);
   const audio=sampleMusic(now),flare=max(glow(now,t,audio.hit),flashStrength*audio.high*.72);
   const [,dna,cell,scan,torus,heart,neuron,atom,galaxy]=weights;
   const pitch=.64+.43*sin(t*.71),cp=cos(pitch),sp=sin(pitch);
   const roll=t*.38,cr=cos(roll),sr=sin(roll);
   const tilt=.57+.28*sin(.85*t),ct=cos(tilt),st=sin(tilt);
   const breath=sleep*.055*sin(now*.0018);
   const blast=sin(PI*min(1,(now-burst)/1550))**2;
   const pulse=max(0,1-(now-wake)/850)**2;
   scanY=.94*sin(t*1.65);
   const phase=(t/(cfg.cycleSeconds||14))%1;
   const mix=weights[0]*smooth((phase-.18)/.12)*(1-smooth((phase-.73)/.21));
   g.setTransform(1,0,0,1,w/2,h/2);g.clearRect(-w/2,-h/2,w,h);
   g.globalCompositeOperation='lighter';
   for(const [x,y,z] of stars){
     g.fillStyle=z>.94?'#ffcd85':'#4fc4ff';
     g.globalAlpha=(.28+.22*sin(t*1.6+z*85))*sin(PI*y);
     const size=(.6+z*z*2.7)*R/380;
     g.fillRect((x-.5)*w+sin(t*.2+y*12)*10,(y-.5)*h,size,size)
   }
   const beat=.964+.063*max(0,sin(6*t))**12+.03*max(0,sin(6*t-1.6))**14;
   const ha=.43*sin(t),hc=cos(ha),hs=sin(ha),nc=cos(.13*t),ns=sin(.13*t);
   const ac=cos(t*.45),as=sin(t*.45),signal=(t*.57)%1,electron=(t*.36)%1;
   const turn=t*.31,A=cos(turn),B=sin(turn);
   const size=max(.52,R/210)*sqrt(48000/count);
   const brightness=max(0,cfg.brightness)*(1+audio.high*1.25+flare*1.95);
   if(!image||layer.width!==w||layer.height!==h){
     if(!w||!h)return;
     layer.width=w;layer.height=h;image=ink.createImageData(w,h);pixels=image.data
   }else pixels.fill(0);
   const mono=!audio.hues;
   const palette=spectrum(cell+heart>.5?warm:cool,audio.hues);
   for(let i=0;i<count*6;i+=6){
     const x=points[i]*A+points[i+2]*B,y=points[i+1],z=points[i+2]*A-points[i]*B;
     const u=points[i+3],v=points[i+4],q=points[i+5];
     const wave=sin(4*x+t)*cos(4*y-t*.57)+.65*sin(5*z+t*.87)*sin(4*y+t*.4);
     const r=.802+.094*wave+.046*sin(6*x+4*y+t*.8)+.045*(u-.5);
     let X=x*r,Y=y*r,Z=z;
     if(mix>.001){
       const a=3.6*y+1.6*sin(x*3+t*.72)+t*.87+.3*z;
       const b=.48+.34*sin(3*z+t*.9)+.15*cos(4*y-t);
       const dx=x*cos(a)-z*sin(a),dz=x*sin(a)+z*cos(a);
       const fx=dx*b+.19*sin(4*y+t)+.06*(u-.5);
       const fy=.77*y+.18*sin(4*dx+t*.84)+.06*(v-.5);

       X+=mix*(fx-X);Y+=mix*(fy-Y);Z+=mix*(dz-z)
     }
     if(dna>.001){
       const rung=q<.21,yy=rung?Math.round(y*15)/15:y;
       const theta=yy*6.8+t*.8,side=rung?2*u-1:(u>.5?1:-1);
       const dx=.36*side*cos(theta)+.042*z,dy=.91*yy+.013*x,dz=.36*side*sin(theta);
       X+=(dx-X)*dna;Y+=(dy-Y)*dna;Z+=(dz*2-Z)*dna
     }
     if(cell>.001){
       const radius2=x*x+z*z;
       const thickness=y*(.105+.88*radius2-.52*radius2*radius2);
       X+=(.89*x-X)*cell;
       Y+=(thickness*ct-.89*z*st-Y)*cell;
       Z+=(thickness*st+.89*z*ct-Z)*cell
     }
     if(torus>.001){
       const a=TAU*u+t*.55,b=TAU*v+3*a-t*1.6;
       const tube=.235+.025*sin(4*a-t*2)+.028*(q-.5);
       const radius=.68+tube*cos(b);
       const dx=radius*cos(a),dy=radius*sin(a),dz=tube*sin(b);
       const yy=dy*cp-dz*sp;
       X+=(dx*cr-yy*sr-X)*torus;
       Y+=(dx*sr+yy*cr-Y)*torus;
       Z+=(dy*sp+dz*cp-Z)*torus
     }
     const j=2*i;
     if(heart>.001){
       const hx=forms[j],hz=forms[j+2];
       X+=(beat*(hx*hc+hz*hs)-X)*heart;
       Y+=(beat*forms[j+1]-Y)*heart;
       Z+=(hz*hc-hx*hs-Z)*heart
     }
     if(neuron>.001){
       const nx=forms[j+3],ny=forms[j+4],nz=forms[j+5];
       X+=(nx*nc-ny*ns-X)*neuron;
       Y+=(nx*ns+ny*nc+nz*.28*sin(t)-Y)*neuron;
       Z+=(nz+1.6*max(0,1-18*Math.abs(u-signal))-Z)*neuron
     }
     if(atom>.001){
       const ex=forms[j+6],ey=forms[j+7],ez=forms[j+8];
       X+=(ex*ac-ey*as-X)*atom;
       Y+=(ex*as+ey*ac-Y)*atom;
       Z+=(ez+1.8*max(0,1-15*Math.abs(u-electron))-Z)*atom
     }
     if(galaxy>.001){
       const gx=forms[j+9],gy=forms[j+10],gz=forms[j+11];
       const depth=gx*B+gy*A;
       X+=(gx*A-gy*B-X)*galaxy;
       Y+=(depth*.64-gz*.77-Y)*galaxy;
       Z+=(depth*.77+gz*.64-Z)*galaxy
     }
     if(Math.abs(spin)>.01||gust>.01){
       const angle=spin*(1-X*X-Y*Y)+gust*.31*sin(7*y+t*5+u);
       const old=X;X=X*cos(angle)-Y*sin(angle);Y=old*sin(angle)+Y*cos(angle)
     }
     const factor=1+.175*audio.level+breath+blast*(.18+u*1.18)+pulse*.075;
     X*=factor;Y*=factor;
     if(hover>.01){
       const dx=X-px,dy=Y-py;
       const f=max(0,1-4.8*(dx*dx+dy*dy))*hover*(1-pull)*(opts.hover*(1-still)-1.9*still-2.2*charge);
       X+=dx*f*.52;Y+=dy*f*.52;Z+=f*.7
     }
     if(Math.abs(pull)>.001){
       const dx=grabX-X,dy=grabY-Y;
       const grip=1/(1+3.4*(dx*dx+dy*dy));
       const f=pull*min(.995,opts.magnet*(.40+.39*q)*(.12+.88*grip));
       X+=(ax-X)*f;Y+=(ay-Y)*f;Z+=f*.6
     }
     for(const p of waves){
       const dx=X-p.x,dy=Y-p.y,d=sqrt(dx*dx+dy*dy)+.001;
       const delta=d-p.radius;
       if(Math.abs(delta)<.15){
         const f=1-Math.abs(delta)/.15;
         const push=.075*f*f*(1-p.radius/3)/d;
         X+=dx*push;Y+=dy*push;Z+=f
       }
     }
     const light=-X*.65-Y*.88+.32*Z+.18*(v-.5)+mix*.67*sin(5*X+3*Y-t);
     const tone=min(4,max(0,Math.floor(2.3+light*3.3)));
     const lit=scan*max(0,1-Math.abs(Y-scanY)/.105);
     const color=mono?0xffffff:lit>.13?0x86ffeb:palette[tone];
     const alpha=min(1,brightness*(1+lit*5+charge*1.6+pulse*2+blast)*(.07+.28*q*q)*max(.05,.64+.36*Z+.4*Math.abs(light))*(1-.28*mix));
     const s=size*(.55+.95*v);
     dot(X*R+w/2,Y*R+h/2,s,color,alpha)
   }
   ink.putImageData(image,0,0);g.globalAlpha=1;g.drawImage(layer,-w/2,-h/2);
   if(hover>.01){
     const angle=Math.atan2(py,px);
     const rim=g.createConicGradient(angle,0,0);
     ['#aeeaff','#459beb60','#2274be00','#ffc88660','#aeeaff'].forEach((c,i)=>rim.addColorStop(i/4,mono?'#ffffff'+c.slice(7):c));
     g.strokeStyle=rim;
     for(let j=0;j<2;j++){
       g.beginPath();
       for(let k=0;k<=144;k++){
         const a=k*TAU/144;
         const radius=R*(.937+.018*sin(a*4+t*2+j)+.024*cos(a*3-t+j)+.012*j);
         g.lineTo(radius*cos(a),radius*sin(a))
       }
       g.globalAlpha=hover*(j ? .22:.52);g.lineWidth=max(1,R/390);g.stroke()
     }
   }
   if(scan>.01){
     const width=R*sqrt(1-scanY*scanY),sy=scanY*R;
     g.globalAlpha=scan*.85;g.fillStyle=mono?'#ffffff':'#73f7ef';g.fillRect(-width,sy,2*width,1.5);
     g.globalAlpha=scan*.09;g.fillRect(-width,sy-R*.025,width*2,R*.05)
   }
   drawGlow(t,flare,mono);overlay(now,mono)
 }
 const panel=document.getElementById('controls'),actual=document.getElementById('actual');
 panel.open=!matchMedia('(max-aspect-ratio:3/2),(max-width:900px),(max-height:560px)').matches;
 const defaults={lightGain:160,colorGain:160,sensitivity:160,flash:config.flash,fps:cfg.targetFPS||60,particles:cfg.particles,hover:Math.round(opts.hover*100)};
 const key='semidal.controls.1';
 let saved={};
 try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
 const sliders=[...gains,...panel.querySelectorAll('.tracks input[type=range]')];
 function update(save){
   const values={};
   for(const input of sliders){
     const n=Number(input.value);
     values[input.id]=n;
     const text=n.toLocaleString('en-US')+((gains.includes(input)||input.id==='hover'||input.id==='flash')?'%':'');
     if(gains.includes(input))document.getElementById(input.id+'Text').textContent=text;
     else input.previousElementSibling.textContent=text;
     input.setAttribute('aria-valuetext',text)
   }
   lightGain=values.lightGain/100;colorGain=values.colorGain/100;sensitivity=values.sensitivity/100;flashStrength=values.flash/100;count=values.particles;opts.hover=values.hover/100;
   if(target!==values.fps){target=values.fps;due=0}
   if(save)try{localStorage.setItem(key,JSON.stringify(values))}catch{}
   if(reduce.matches||!cfg.speed){actual.textContent='Motion paused';if(save)paint(0)}
 }
 for(const input of sliders){
   input.value=saved[input.id]??defaults[input.id];
   input.addEventListener('input',()=>{update(true);if(input.id==='flash'&&performance.now()-lastGlow>950)lastGlow=performance.now()})
 }
 document.getElementById('defaults').addEventListener('click',()=>{
   targetZoom=1;
   for(const input of sliders)input.value=defaults[input.id];
   update(true)
 });
 update(false);
 function loop(now){
   const interval=1000/target;
   if(now+.6>=due){
     dtFrame=min(80,now-last);last=now;
     due=(due===0||now-due>=interval?now:due)+interval;
     elapsed+=(1-.87*sleep)*dtFrame;
     paint(elapsed*.001*cfg.speed);
     if(!sample||now-sample>2200){sample=now;frames=0}
     else if(++frames&&now-sample>=1000){
       actual.textContent='Actual: '+Math.round(frames*1000/(now-sample))+' FPS';
       frames=0;sample=now
     }
   }
   frame=requestAnimationFrame(loop)
 }
 function reset(){cancelAnimationFrame(frame);resize();if(!reduce.matches&&cfg.speed)frame=requestAnimationFrame(loop)}
 addEventListener('resize',resize);reduce.addEventListener('change',reset);reset()
})();
