'use strict'
const $ = id => document.getElementById(id)
const svg = (body,box='0 0 24 24') => '<svg aria-hidden="true" viewBox="'+box+'">'+body+'</svg>'
const play=svg('<path d="M6 3.5L21 12 6 20.5Z"/>')
const pause=svg('<path d="M5 4h5v16H5zM14 4h5v16h-5z"/>')
const stop=svg('<path d="M4 4h16v16H4z"/>')
const arrow=d=>svg('<path d="'+(d<0?'M20 12H4m7-7-7 7 7 7':'M4 12h16m-7-7 7 7-7 7')+'"/>')
const audio=$('audio')
const meta=samples.audio
let current='', queue=[], request=0
function artwork(){
 let lines=''
 for(let i=0;i<77;i++){
  const t=i/76
  let path=''
  for(let j=0;j<=250;j++){
   const x=j/250
   const y=260+(t-.5)*(125+45*Math.cos(8*x))+Math.sin(9*x-3.5*t+1)*47+
     Math.sin(13*x+2*t-2)*Math.exp(-((x-.72)**2)/.06)*(100+35*Math.cos(t*4))+
     Math.sin(18*x-4.4*t)*Math.exp(-((x-.81)**2)/.019)*77
   path+=(j?'L':'M')+(920*x).toFixed(1)+' '+y.toFixed(1)
  }
  lines+='<path d="'+path+'" stroke="hsl('+(74+102*t)+',75%,'+(74-16*t)+'%)" opacity="'+(.28+.36*Math.pow(Math.cos(t*5),2))+'"/>'
 }
 $('ribbon').innerHTML='<g fill="none" stroke-width=".92">'+lines+'</g>'
}
function stepper(id,label,update){
 $(id).innerHTML=[-1,1].map(d=>'<button type="button" aria-label="'+(d<0?'Previous ':'Next ')+label+'">'+arrow(d)+'</button>').join('')
 Array.from($(id).children).forEach((el,i)=>el.onclick=()=>{reset();update(i?1:-1)})
}
function tabs(id,options,choose,start=0){
 const group=$(id)
 group.innerHTML=options.map(name=>'<button type="button" aria-pressed="false">'+name+'</button>').join('')
 function pick(i){
  Array.from(group.children).forEach((btn,j)=>btn.setAttribute('aria-pressed',String(i===j)))
  choose(i)
 }
 Array.from(group.children).forEach((btn,i)=>btn.onclick=()=>{if(btn.getAttribute('aria-pressed')==='true')return;reset();pick(i)})
 pick(start)
}
function time(s){return s.toFixed(2)+' s'}
function player(key,title,ours=false){
 const sample=meta[key], dark=key.startsWith('r')&&key.length===2
 const spec=sample.spec?'<div class="spec"><canvas aria-label="Spectrogram from 0 to 5 kHz. Brighter colors indicate a stronger signal." role="img"></canvas><span>5 kHz</span><span>0 Hz</span><div class="cursor"></div></div><div class="spectime"><span>0 s</span><span>'+time(sample.seconds)+'</span></div>':''
 let bars=''
 sample.peaks.forEach((v,i)=>{const h=Math.max(2,49*v/255);bars+='M'+(i*3+1)+' '+(50-h)+'v'+2*h})
 const graph='<svg aria-hidden="true" viewBox="0 0 600 100" preserveAspectRatio="none"><defs><path id="bars-'+key+'" d="'+bars+'" stroke-width="2.1" stroke-linecap="round"/><clipPath id="clip-'+key+'"><rect width="0" height="100"/></clipPath></defs><use href="#bars-'+key+'" stroke="'+(dark?'#8ebeb7':ours?'#54a68e':'#8ba6a2')+'"/><use href="#bars-'+key+'" stroke="'+(dark?'#e2f598':'#004a41')+'" clip-path="url(#clip-'+key+')"/></svg>'
 return '<div id="p-'+key+'" class="player '+(ours?'ours':'')+'" data-key="'+key+'">'+spec+
 '<div class="ptitle"><span>'+title+'</span><span class="time">'+time(sample.seconds)+'</span></div>'+
 '<div class="transport"><button class="play" type="button" aria-label="Play '+title+'">'+play+'</button><div class="wave">'+graph+
 '<input type="range" min="0" max="'+sample.seconds+'" step="0.01" value="0" aria-label="Seek '+title+'"></div></div></div>'
}
function spectrogram(el){
 const cv=el.querySelector('canvas')
 if(!cv)return
 const raw=atob(meta[el.dataset.key].spec),w=raw.length/161,h=161
 cv.width=w;cv.height=h
 const c=cv.getContext('2d'),im=c.createImageData(w,h)
 const ramp=[[6,29,40],[11,59,69],[12,108,109],[43,163,143],[165,220,139],[254,236,141],[255,252,227]]
 for(let j=0;j<raw.length;j++){
  const t=raw.charCodeAt(j)*5.999/255,k=Math.floor(t)
  for(let i=0;i<3;i++)im.data[4*j+i]=ramp[k][i]+(ramp[k+1][i]-ramp[k][i])*(t-k)
  im.data[4*j+3]=255
 }
 c.putImageData(im,0,0)
}
function progress(key,seconds){
 const el=$('p-'+key)
 if(!el)return
 const d=meta[key].seconds,f=Math.min(1,seconds/d)
 el.querySelector('rect').setAttribute('width',600*f)
 const seek=el.querySelector('input')
 seek.value=seconds
 seek.setAttribute('aria-valuetext',time(seconds)+' of '+time(d))
 el.querySelector('.time').textContent=seconds>0?seconds.toFixed(1)+' / '+d.toFixed(1)+' s':time(d)
 const line=el.querySelector('.cursor')
 if(line)line.style.left=100*f+'%'
}
function paint(){
 document.querySelectorAll('.player').forEach(el=>{
  const active=el.dataset.key===current&&!audio.paused
  el.classList.toggle('active',active)
  const btn=el.querySelector('button')
  btn.innerHTML=active?pause:play
  btn.setAttribute('aria-label',(active?'Pause ':'Play ')+el.querySelector('.ptitle span').textContent)
 })
 $('sequence').innerHTML=queue.length?stop+'Stop comparison':play+'Play all three'
}
function reset(){
 request++;audio.pause()
 if(current)progress(current,0)
 current='';queue=[];paint()
}
function start(key,position=0,listen=true){
 if(key!==current){
  const previous=current
  audio.pause()
  current=key
  if(previous)progress(previous,0)
  audio.src=meta[key].src||'audio/'+key+'.wav'
 }
 const version=++request
 if(position>0&&position<meta[key].seconds){
  if(audio.readyState)audio.currentTime=position
  else audio.addEventListener('loadedmetadata',()=>{if(version===request)audio.currentTime=position},{once:true})
 }else audio.currentTime=0
 progress(key,position)
 if(listen)audio.play().catch(e=>{
  if(version!==request||e.name==='AbortError')return
  reset();$('notice').className='';$('notice').textContent='Playback failed. Open the full offline HTML file in a browser or keep the audio folder beside index.html.'
 })
 paint()
}
audio.ontimeupdate=()=>{if(current)progress(current,audio.currentTime)}
audio.onplay=audio.onpause=paint
audio.onended=()=>{
 if(queue.length>1){queue.shift();start(queue[0]);return}
 reset()
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('.play')
 if(!btn)return
 const key=btn.closest('.player').dataset.key
 queue=[]
 if(current===key&&!audio.paused){audio.pause();paint()}
 else start(key,current===key?audio.currentTime:0)
})
document.addEventListener('input',e=>{
 if(!e.target.matches('.wave input'))return
 const key=e.target.closest('.player').dataset.key
 const pos=Number(e.target.value)
 if(key!==current){reset();start(key,pos,false)}
 else{audio.currentTime=pos;progress(key,pos)}
})
function display(id,html){
 $(id).innerHTML=html
 $(id).querySelectorAll('.player').forEach(spectrogram)
}
let sentence=0
function pairAt(d){
 sentence=(sentence+d+samples.pairs.length)%samples.pairs.length
 $('counter').textContent='S1  /  Sentence '+(sentence+1)+' of '+samples.pairs.length
 $('prompt').textContent='“'+samples.pairs[sentence]+'”'
 display('triplet',player('rec'+sentence,'Recorded NAM')+player('hub'+sentence,'HuBERT')+player('flow'+sentence,'MurmurFlow',true))
}
$('sequence').onclick=()=>{
 if(queue.length){reset();return}
 reset();queue=['rec','hub','flow'].map(k=>k+sentence);start(queue[0])
}
function bar(name,val,limit,pos=false,dec=1){
 return '<div class="bar '+(pos?'positive':'')+'">'+(name?'<span>'+name+'</span>':'')+'<div class="rail"><div class="fill" style="width:'+100*val/limit+'%"></div></div><b>'+val.toFixed(dec)+'%</b></div>'
}
function signal(i){
 $('signalLabel').textContent=i===2?'StethoText  /  Three training speakers':'S1  /  Real NAM and listening examples'
 $('signalQuote').textContent=i===2?'“And there was a dog that barked.”':'“You may use this eBook for nearly any purpose.”'
 $('measure').textContent=i===2?'Duration of this recording':'Phoneme error rate  /  Lower is better'
 if(i===2){
  $('question').textContent='Same words, different pace'
  $('explain').textContent='Across ten speakers, articulation rates ranged from 8.2 to 12.3 phonemes per second of active speech. Pauses occupied 8% to 25% of recording time. MurmurFlow learns how phoneme and pause durations vary together.'
  const voices=['S1','S2','S10']
  $('per').innerHTML=voices.map(v=>'<div class="bar positive"><span>Speaker '+v+'</span><div class="rail"><div class="fill" style="width:'+100*meta['pace'+v].seconds/3+'%"></div></div><b>'+time(meta['pace'+v].seconds)+'</b></div>').join('')
  $('diagnostic').textContent='The bars show the three clips you can play here, including pauses. The ranges above summarize 11,018 aligned training recordings.'
  tabs('filters',voices,j=>display('filtered',player('pace'+voices[j],voices[j]+' · Recorded NAM')))
  return
 }
 const freq=i===0
 $('question').textContent=freq?'Low frequencies carry key cues':'Fast changes carry phonetic detail'
 $('explain').textContent=freq?'Masking bands above 2.3 kHz raised phoneme error rate by just one percentage point. Masking only the lowest eight mel bands, centered at 37–298 Hz, raised it from 20.6% to 30.1%.':'We shaped white noise with each recording’s spectral envelope. A longer analysis window blurs rapid changes in that envelope, making phonemes harder to recognize.'
 $('per').innerHTML=freq?bar('Unmasked',20.6,40,true)+bar('High bands off',21.6,40)+bar('Lowest group off',30.1,40):bar('25 ms window',23.4,40,true)+bar('64 ms window',35,40)
 $('diagnostic').textContent=freq?'We masked features at the recognizer input. The audio filters approximate the removed frequency ranges for listening.':'Both scores use reconstructed audio. Listen for the loss of detail as the window grows from 25 to 64 milliseconds.'
 const options=freq?['Original','Low-pass','Lowest band off']:['Original','25 ms','64 ms']
 tabs('filters',options,j=>{
  const k=(freq?['orig','lp6','no1']:['orig','nv25','nv64'])[j]
  display('filtered',player(k,({orig:'Recorded NAM',lp6:'Above 2.3 kHz removed',no1:'Lowest frequencies removed',nv25:'25 ms reconstruction',nv64:'64 ms reconstruction'})[k]))
 },freq?0:1)
}
function plot(){
 const X=x=>55+(x+6)*34,Y=y=>208-y*12.7-89
 const xy=(v,k=1)=>X(v[0])+','+Y(v[k])
 const points=samples.bins
 let out='<title>Generated versus reference level in decibels, relative to the speaker mean</title>'
 for(let x=-6;x<=6;x+=3){
  out+='<path d="M55 '+Y(x)+'H463M'+X(x)+' 30V208" stroke="#ffffff20"/><text x="'+X(x)+'" y="226" text-anchor="middle">'+x+'</text><text x="41" y="'+(Y(x)+4)+'" text-anchor="end">'+x+'</text>'
 }
 out+='<text x="55" y="15">Generated level (dB)</text><text x="259" y="249" text-anchor="middle">Reference level (dB)</text>'
 out+='<polygon fill="#538886" opacity=".83" points="'+[...points.map(v=>xy(v,2)),...points.slice().reverse().map(v=>xy(v,3))].join(' ')+'"/>'
 out+='<path d="M55 '+Y(-6)+'L463 '+Y(6)+'" stroke="#fff" stroke-dasharray="5 4" stroke-width="1.7"/><polyline fill="none" points="'+points.map(v=>xy(v)).join(' ')+'" stroke="#daef8e" stroke-width="2"/>'
 for(const p of points)out+='<circle cx="'+X(p[0])+'" cy="'+Y(p[1])+'" r="3.2" fill="#daef8e" stroke="#163e3c"><title>Reference '+p[0].toFixed(2)+' dB, generated '+p[1].toFixed(2)+' dB</title></circle>'
 $('plot').innerHTML='<svg viewBox="0 0 480 260" role="img" aria-label="Generated level closely follows reference level. Correlation 0.978." font-size="13" fill="#d2e5e1">'+out+'</svg>'
}
function diff(reference,hypothesis){
 const a=reference.split(' '),b=hypothesis.split(' ')
 const rows=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i+j))
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)rows[i][j]=Math.min(rows[i-1][j-1]+(a[i-1]!==b[j-1]),rows[i][j-1]+1,rows[i-1][j]+1)
 const o=[]
 let i=a.length,j=b.length
 while(i||j){
  if(i&&j&&rows[i][j]===rows[i-1][j-1]+(a[i-1]!==b[j-1])){
   o.unshift(a[i-1]===b[j-1]?b[j-1]:'<mark>'+b[j-1]+'</mark>');i--;j--
  }else if(j&&rows[i][j]===rows[i][j-1]+1){o.unshift('<mark>'+b[--j]+'</mark>')}
  else{i--;o.unshift('<mark class="missing" aria-label="Missing word">…</mark>')}
 }
 return [o.join(' '),rows[a.length][b.length]]
}
let example=0
function exampleAt(d){
 example=(example+d+samples.examples.length)%samples.examples.length
 const ex=samples.examples[example]
 $('example').textContent=ex.spk+'  /  Example '+(example+1)+' of '+samples.examples.length
 display('realtest',player('test'+example,'Held-out NAM'))
 const line=(key,name)=>{
  const [words,n]=diff(ex.ref,ex[key])
  const count=key==='ref'?'':n?n+' error'+(n===1?'':'s'):'Exact match'
  return '<div class="line"><div class="label">'+name+'<span class="'+(n?'':'ok')+'">'+count+'</span></div><p>'+words+'</p></div>'
 }
 $('words').innerHTML=line('ref','Reference')+line('before','Before')+line('after','After one minute')
}
artwork()
stepper('step','sentence',pairAt);pairAt(0)
$('quality').innerHTML=bar('HuBERT',111.2,120)+bar('MurmurFlow',38.9,120,true)
$('guide').innerHTML=bar('No guidance',45.99,50,false,2)+bar('With guidance',33.75,50,true,2)
tabs('experiment',['Frequency bands','Temporal detail','Speaker timing'],signal)
tabs('conditions',['Quiet','Median','Loud'],i=>display('render',player('r'+i,['10th percentile','50th percentile','90th percentile'][i])))
plot()
stepper('teststep','transcript example',exampleAt);exampleAt(0)
$('beforeafter').innerHTML=[['S11','184 clips',21.14,18.80],['S12','209 clips',32.32,19.98],['Mean','393 clips',26.73,19.39]].map(([name,n,b,a])=>'<div class="group"><div class="topic">'+name+'<small>'+n+'</small></div>'+bar('',b,35,false,2)+bar('',a,35,true,2)+'</div>').join('')
paint()
