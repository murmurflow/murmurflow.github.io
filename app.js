'use strict'
const $ = id => document.getElementById(id)
const svg = (body,box='0 0 24 24') => '<svg aria-hidden="true" viewBox="'+box+'">'+body+'</svg>'
const play=svg('<path d="M6 3.5L21 12 6 20.5Z"/>')
const pause=svg('<path d="M5 4h5v16H5zM14 4h5v16h-5z"/>')
const stop=svg('<path d="M4 4h16v16H4z"/>')
const arrow=d=>svg('<path d="'+(d<0?'M20 12H4m7-7-7 7 7 7':'M4 12h16m-7-7 7 7-7 7')+'"/>')
const audio=$('audio')
const meta={...samples.audio}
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
const paperRef=document.querySelector('#listen .paper-ref').outerHTML
function player(key,title,ours=false){
 const sample=meta[key], dark=(key.startsWith('r')&&key.length===2)||key.startsWith('pace')
 const spec=sample.spec?'<div class="spec"><canvas aria-label="Spectrogram from 0 to 5 kHz. Brighter colors indicate a stronger signal." role="img"></canvas><span>5 kHz</span><span>0 Hz</span><div class="cursor"></div></div><div class="spectime"><span>0 s</span><span>'+time(sample.seconds)+'</span></div>':''
 let bars=''
 sample.peaks.forEach((v,i)=>{const h=Math.max(2,49*v/255);bars+='M'+(i*3+1)+' '+(50-h)+'v'+2*h})
 const graph='<svg aria-hidden="true" viewBox="0 0 600 100" preserveAspectRatio="none"><defs><path id="bars-'+key+'" d="'+bars+'" stroke-width="2.1" stroke-linecap="round"/><clipPath id="clip-'+key+'"><rect width="0" height="100"/></clipPath></defs><use href="#bars-'+key+'" stroke="'+(dark?'#8ebeb7':ours?'#54a68e':'#8ba6a2')+'"/><use href="#bars-'+key+'" stroke="'+(dark?'#e2f598':'#004a41')+'" clip-path="url(#clip-'+key+')"/></svg>'
 return '<div id="p-'+key+'" class="player '+(ours?'ours':'')+'" data-key="'+key+'">'+spec+
 '<div class="ptitle"><span>'+title+'</span>'+(key.startsWith('hub')?paperRef:'')+'<span class="time">'+time(sample.seconds)+'</span></div>'+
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
 trackWords(key,seconds)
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
 $('sequence').innerHTML=queue.length&&!queue.includes('contact')?stop+'Stop comparison':play+'Play all three'
 $('both').innerHTML=queue.includes('contact')?stop+'Stop comparison':play+'Play both'
}
function reset(){
 cancelAnimationFrame(cursorFrame)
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
 if(queue.length&&!queue.includes('contact')){reset();return}
 reset();queue=['rec','hub','flow'].map(k=>k+sentence);start(queue[0])
}
function bar(name,val,limit,pos=false,dec=1){
 return '<div class="bar '+(pos?'positive':'')+'">'+(name?'<span>'+name+'</span>':'')+'<div class="rail"><div class="fill" style="width:'+100*val/limit+'%"></div></div><b>'+val.toFixed(dec)+'%</b></div>'
}
function signal(i){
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
// Both clips retain their original timing. The contact player reuses sample two.
const study=samples.study
meta.contact={...meta.rec1,spec:study.contactSpec,src:meta.rec1.src||'audio/rec1.wav'}
const spokenWords=samples.pairs[1].split(' ')
function listenPanel(k,title,credit){
 const wordButtons=spokenWords.map((w,i)=>'<button data-at="'+i+'" aria-label="Play '+title+' from '+w+'">'+w+'</button>').join(' ')
 return '<div><div class="label">'+credit+'</div><div class="spokenWords" id="words-'+k+'">'+wordButtons+'</div>'+player(k,title)+'</div>'
}
function trackWords(k,seconds){
 const times=study.onsets[k]
 if(!times)return
 const currentWord=seconds>0?times.filter(x=>x<=seconds+.003).length-1:-1
 const group=$('words-'+k)
 if(group.dataset.active===String(currentWord))return
 group.dataset.active=currentWord
 Array.from(group.children).forEach((el,i)=>el.classList.toggle('saying',i===currentWord))
}
function playbackCursor(){
 if(audio.paused||!current)return
 progress(current,audio.currentTime)
 cursorFrame=requestAnimationFrame(playbackCursor)
}
let cursorFrame
audio.addEventListener('playing',()=>{cancelAnimationFrame(cursorFrame);playbackCursor()})
audio.addEventListener('pause',()=>cancelAnimationFrame(cursorFrame))
function buildListening(){
 display('compare',listenPanel('spoken','Ordinary speech','LJ Speech  /  Air microphone')+listenPanel('contact','Real NAM','StethoText  /  Contact microphone'))
 for(const k of ['spoken','contact']){
  document.querySelectorAll('#words-'+k+' button').forEach((el,i)=>el.onclick=()=>{
   reset();start(k,study.onsets[k][i])
  })
 }
 $('both').onclick=()=>{
  const running=queue.includes('contact')
  reset()
  if(!running){queue=['spoken','contact'];start('spoken')}
 }
 const voices=['S1','S2','S10']
 tabs('paceChoice',voices.map(v=>v+' · '+time(meta['pace'+v].seconds)),i=>display('pacePlayers',player('pace'+voices[i],'Speaker '+voices[i])))
}
// Points represent measured thresholds or controlled mixtures. Draw the selected value on every curve.
const colors=['#007462','#bb5026','#4964a4']
function drawPlot(id,series,idx,labels,cap,description){
 const left=39,width=404,top=15,height=162
 const X=v=>left+v*width,Y=v=>top+height*(1-v/cap)
 const line=(x,y,u,v,stroke,attr='')=>'<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+stroke+'" '+attr+'/>'
 const text=(x,y,s,anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+s+'</text>'
 let out='<title>'+description+'</title>'
 for(let y=0;y<=100;y+=25)out+=line(left,Y(y),left+width,Y(y),'#dbe5e0')+text(left-7,Y(y)+4,y,'end')
 labels.forEach(([t,l])=>out+=text(X(t),top+height+22,l))
 const x=X(series[0].points[idx][0])
 out+=line(x,top,x,top+height,'#244b45','stroke-dasharray="4 3" stroke-width="1.4"')
 for(const [i,row] of series.entries()){
  const points=row.points.map(([a,b])=>X(a).toFixed(2)+','+Y(b).toFixed(2)).join(' ')
  out+='<polyline fill="none" stroke="'+row.color+'" stroke-width="2.7" stroke-linejoin="round" points="'+points+'" '+(i===2?'stroke-dasharray="6 3"':'')+'/>'
  row.points.forEach(([a,b],j)=>{
   if(row.points.length>20&&j!==idx)return
   out+='<circle cx="'+X(a)+'" cy="'+Y(b)+'" r="'+(idx===j?5:2.6)+'" fill="'+row.color+'" stroke="white" stroke-width="1.1"/>'
  })
 }
 const box=$(id+'Plot')
 box.innerHTML='<svg viewBox="0 0 466 209" role="img" aria-label="'+description+'" fill="#496560">'+out+'</svg>'
 $(id==='spectrum'?'energyValues':'flowValues').innerHTML=series.map(row=>{
  let v=row.points[idx][1]
  let value=v>0&&v<.01?'&lt;0.01':v.toFixed(v<1?2:1)
  return '<div style="--series:'+row.color+'"><span>'+row.label+'</span><b>'+value+'%</b><small>'+row.note+'</small></div>'
 }).join('')
}
const powerSeries=[['murmur','NAM','11,269 clips'],['hifi','HiFiTTS-2','24,000 clips'],['lj','LJ Speech','13,100 clips']].map(([k,label,note],j)=>({color:colors[j],label,note,points:study.power[k].map((y,i)=>[i/128,y])}))
const guidanceSeries=[['Noisy input','Current spectrogram',1],['Prediction','Estimated final spectrogram',2]].map(([label,note,col],j)=>({color:colors[1-j],label,note,points:study.flow.map(x=>[x[0],x[col]])}))
function drawEnergy(){
 const i=Number($('frequency').value)
 const hz=i*31.25
 const label=hz>=1000&&hz%250===0?hz/1000+' kHz':hz.toLocaleString('en-US')+' Hz'
 $('cutoff').textContent=label
 $('frequency').setAttribute('aria-valuetext',label)
 drawPlot('spectrum',powerSeries,i,[[0,'0'],[.25,'1'],[.5,'2'],[.75,'3'],[1,'4 kHz']],100,'Median percentage of energy remaining at and above each frequency, from zero to four kilohertz.')
}
function drawFlow(){
 const i=Number($('flowStep').value),label=Math.round(study.flow[i][0]*100)+'%'
 $('flowValue').textContent=label
 $('flowStep').setAttribute('aria-valuetext',label)
 drawPlot('flow',guidanceSeries,i,[[0,'0%'],[.25,'25%'],[.5,'50%'],[.75,'75%'],[1,'100%']],110,'Phoneme error rate along the path from noise to the observed spectrogram. The two curves converge as noise decreases.')
}
function bindPlot(id,button,defaultValue,draw){
 const input=$(id)
 input.oninput=draw
 $(button).onclick=()=>{input.value=defaultValue;draw()}
 draw()
}
function soundContrast(i){
 const pair=study.confusions[i]
 const name=entry=>'/'+(entry[0]==='g'?'ɡ':entry[0])+'/'
 $('substitutions').innerHTML=pair.map(([sound,word,n,total],j)=>{
  const item=pair[j],other=pair[1-j],pc=100*n/total
  return '<div class="switchLine"><div><span>'+name(item)+' as in <em>'+word+'</em></span><span>read as '+name(other)+'</span><strong>'+pc.toFixed(1)+'%</strong></div><div class="rail"><div class="fill" style="width:'+pc+'%"></div></div><small>'+n+' of '+total+' occurrences</small></div>'
 }).join('')
 $('confusionText').textContent=[
  'The direction matters. About one in five occurrences of /ɡ/ was read as /k/. The reverse error occurred in fewer than one in twenty cases.',
  'The counts are close, but /z/ occurs less often. The recognizer replaced /z/ with /s/ more frequently as a share of all /z/ sounds.',
  'The recognizer made almost as many errors in each direction. Because /t/ was more common, a larger share of /d/ sounds was misread.'
 ][i]
}
function showSpeaker(index){
 const [name,seen,unseen,n,lo,hi,diff]=study.people[index]
 Array.from($('speakerChart').children).forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
 $('speakerData').innerHTML='<strong>'+name+' &nbsp; · &nbsp; '+n+' validation clips</strong><br>Accuracy dropped from '+seen.toFixed(2)+'% to '+unseen.toFixed(2)+'% when we left this speaker out. The difference was <b>'+diff.toFixed(2)+' points</b> (95% interval '+lo.toFixed(2)+' to '+hi.toFixed(2)+').'+(lo<=0?' The interval includes zero.':'')
}
function buildEvidence(){
 bindPlot('frequency','homeHz',32,drawEnergy)
 bindPlot('flowStep','midpoint',5,drawFlow)
 tabs('soundPairs',study.confusions.map(pair=>pair[0][1]+' / '+pair[1][1]),soundContrast)
 $('speakerChart').innerHTML=study.people.map(([id,seen,unseen,n,lo,hi,diff])=>{
  return '<button type="button" aria-label="'+id+', left out '+unseen+'%, included '+seen+'%"><b>'+id+'</b><span class="track"><span style="left:'+unseen/0.7+'%;width:'+(seen-unseen)/0.7+'%"></span></span><span>'+diff.toFixed(1)+' pts</span></button>'
 }).join('')
 Array.from($('speakerChart').children).forEach((b,i)=>b.onclick=()=>showSpeaker(i))
 showSpeaker(0)
 $('explained').innerHTML=bar('Fixed per token',study.explained[0],100)+bar('With context',study.explained[1],100,true)
}

artwork()
buildListening()
buildEvidence()
stepper('step','sentence',pairAt);pairAt(0)
$('quality').innerHTML=bar('HuBERT&nbsp;'+paperRef,111.2,120)+bar('MurmurFlow',38.9,120,true)
$('guide').innerHTML=bar('No guidance',45.99,50,false,2)+bar('With guidance',33.75,50,true,2)
tabs('experiment',['Frequency bands','Temporal detail'],signal)
tabs('conditions',['Quiet','Median','Loud'],i=>display('render',player('r'+i,['10th percentile','50th percentile','90th percentile'][i])))
plot()
stepper('teststep','transcript example',exampleAt);exampleAt(0)
$('beforeafter').innerHTML=[['S11','184 clips',21.14,18.80],['S12','209 clips',32.32,19.98],['Mean','393 clips',26.73,19.39]].map(([name,n,b,a])=>'<div class="group"><div class="topic">'+name+'<small>'+n+'</small></div>'+bar('',b,35,false,2)+bar('',a,35,true,2)+'</div>').join('')
paint()

// Keep the five sections within reach on a long listening page.
const quick=document.createElement('nav')
quick.className='quick'
quick.setAttribute('aria-label','Jump between experiments')
quick.append(document.querySelector('header .links').cloneNode(true))
document.body.append(quick)
const anchors=Array.from(quick.querySelectorAll('a'))
const sections=anchors.map(link=>document.querySelector(link.hash))
function followPage(){
 quick.hidden=scrollY<$('top').offsetHeight-52
 const active=sections.reduce((index,el,i)=>el.getBoundingClientRect().top<=80?i:index,0)
 anchors.forEach((link,i)=>{
  if(i===active)link.setAttribute('aria-current','location')
  else link.removeAttribute('aria-current')
 })
}
window.addEventListener('scroll',followPage,{passive:true})
window.addEventListener('resize',followPage)
followPage()
