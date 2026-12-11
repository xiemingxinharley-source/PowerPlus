import { closeRouteMap, openRouteMap } from './route-map.js';
import { scanPhoto, startScan, stopScan } from './scanner.js';

const paths = {
 bolt:'<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8z"/>', battery:'<rect x="2" y="6" width="18" height="12" rx="2"/><path d="M22 10v4m-15-2h8m-4-4v8"/>',
 plan:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h4"/>', map:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2"/>',
 station:'<path d="M3 21h12M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16m0-8h3l2 5h2V9l-3-3M5 10h9"/>', user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>',
 arrow:'<path d="m9 6 6 6-6 6"/>', back:'<path d="m15 6-6 6 6 6"/>', plus:'<path d="M12 5v14M5 12h14"/>', bell:'<path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-9 12a3 3 0 0 0 6 0"/>',
 temp:'<path d="M9 15V5a3 3 0 0 1 6 0v10a5 5 0 1 1-6 0zm3 2V7"/><circle cx="12" cy="18" r="1"/>', cycles:'<path d="M20 7v4h-4M4 17v-4h4M5 9a7 7 0 0 1 12-4l3 4M4 15l3 4a7 7 0 0 0 12-4"/>',
 range:'<path d="m3 10 18-7-7 18-3-8-8-3z"/>', close:'<path d="m6 6 12 12M18 6 6 18"/>', check:'<path d="m5 12 4 4L19 6"/>', scan:'<path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5m5-8h3v3H8zm5 5h3v3h-3z"/>', bluetooth:'<path d="m6 6 12 12-6 4V2l6 4L6 18"/>'
};
const icon = (name,size=20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? paths.battery}</svg>`;
Object.assign(paths,{
 lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
 globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3h.01"/>',
 shield:'<path d="M12 3 4 6v5c0 5 3 8 8 10 5-2 8-5 8-10V6l-8-3z"/>',
 logout:'<path d="M10 5H5v14h5m3-7h8m-4-4 4 4-4 4"/>'
});
const safe = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const demoEmail='peter.lam@example.com';
const defaults = {battery:'BP-98247X',name:'Peter Lam',email:demoEmail,paired:false,reminders:true,bookings:[],chat:[]};
let state;
try { state = {...defaults,...JSON.parse(localStorage.getItem('powerplus-v1') || '{}')}; } catch { state={...defaults}; }
function save(){ localStorage.setItem('powerplus-v1',JSON.stringify(state)); }
const app=document.querySelector('#app');
const logo = '<img class="original-logo" src="assets/powerplus-logo.svg" alt="PowerPlus" width="187" height="214">';
const parking = [
 ['A01','occupied'],['A02','available'],['A03','available'],['A04','occupied'],
 ['B01','available'],['B02','occupied'],['B03','available'],['B04','available']
];
const batteryPattern = /^[A-Z0-9][A-Z0-9-]{3,39}$/;
let scannedBattery = '';
function session(){ return sessionStorage.getItem('powerplus-session') === 'active'; }
function linkBattery(value){
 const battery=value.trim().toUpperCase();
 if(!batteryPattern.test(battery))return false;
 state.battery=battery;
 state.paired=true;
 save();
 go('health');
 return true;
}
function flowHead(heading, back=''){
 return `<header class="flow-header">${back?`<button class="icon" data-go="${back}" aria-label="Back">${icon('back')}</button>`:'<span></span>'}${heading?`<h1>${heading}</h1>`:'<span></span>'}<span></span></header>`;
}
function flowButton(label,attributes='type="submit"'){
 return `<button class="button flow-button" ${attributes}>${label}</button>`;
}
const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let motionRoute;
function animatePage(route){
 const entered=motionRoute!==route;
 motionRoute=route;
 const content=app.querySelector('.page-content,.flow-shell .flow-screen');
 if(!entered||reduceMotion.matches||!content)return;
 content.classList.add('page-enter');
 const counts=Array.from(content.querySelectorAll('[data-count]'),element=>{
  const input=element.dataset.count;
  return {element,value:Number(input),digits:input.split('.')[1]?.length||0};
 });
 if(!counts.length)return;
 const start=performance.now();
 function frame(now){
  if(!content.isConnected)return;
  const progress=Math.min(1,(now-start)/570);
  for(const {element,value,digits} of counts)element.textContent=(value*(1-(1-progress)**3)).toFixed(digits);
  if(progress<1)requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
}
let requestedPage='health';
function login(){
 return `<section class="flow-screen login-screen"><div class="login-art">${logo}</div><div class="login-content"><h1>Welcome to PowerPlus</h1><p>Explore with a preconfigured demo account.</p><div class="demo-identity">${avatarImage()}<div><strong>${defaults.name}</strong><small>${demoEmail}</small><small>Demo battery · ${defaults.battery}</small></div></div><form class="form" data-form="login">${flowButton('Enter Demo')}</form></div></section>`;
}
function scanner(){
 return `${flowHead('Scan QR Code','link')}<div class="scanner-stage"><video playsinline muted aria-label="Battery QR camera preview"></video><div class="scan-target" aria-hidden="true"><i></i><i></i><i></i><i></i><div class="scan-beam"></div></div></div><p class="scan-guide">Center the battery QR code inside the frame.</p><output class="scan-status" aria-live="polite"></output><div class="scan-result" hidden></div><div class="scan-actions"><button class="scan-control" data-action="camera"><span>${icon('scan')}</span>Camera</button><label class="scan-control"><span>${icon('plus')}</span>Album<input type="file" accept="image/*" aria-label="Album"></label></div><div class="scan-links"><a href="assets/sample-battery-qr.png" download>Download sample QR</a><button class="text-button" data-go="link/number">Enter Number</button></div>`;
}
function scanStatus(message){
 const node=app.querySelector('.scan-status');
 if(node)node.textContent=message;
}
function foundQr(raw){
 const candidate=raw.trim().toUpperCase();
 if(!batteryPattern.test(candidate)){
  scanStatus('This QR code does not contain a valid battery passport ID.');
  return false;
 }
 scannedBattery=candidate;
 app.querySelector('.scanner-stage').dataset.scanState='found';
 const result=app.querySelector('.scan-result');
 result.hidden=false;
 result.innerHTML=`<span>Battery found <b>${safe(candidate)}</b></span>${act('Link Battery','link-scanned','primary')}`;
 scanStatus('');
 return true;
}
function parkingScreen(){
 const reserved = new Set(state.bookings.filter(b=>b.kind==='buddy' && !b.cancelled && b.buddyId===buddies[robot].id && b.time===selectedTime).map(b=>b.spot));
 const bays = parking.map(([id,status])=>{
  const occupied=status==='occupied'||reserved.has(id);
  return `<button class="parking-bay" data-action="spot-${id}" aria-label="${id}${occupied?' occupied':''}" aria-pressed="${spot===id}" ${occupied?'disabled':''}><span class="park-car" aria-hidden="true"></span><b>${id}</b></button>`;
 });
 return `<section class="flow-screen parking-screen">${flowHead('Choose Space','buddy/details')}<div class="parking-top"><p>${buddies[robot].place}</p><div class="parking-legend"><span><i></i> Available</span><span><i></i> Occupied</span></div></div><div class="parking-lot" aria-label="Parking layout"><div class="parking-column left">${bays.slice(0,4).join('')}</div><div class="parking-lane" aria-hidden="true"><span>↑</span><span>↑</span></div><div class="parking-column right">${bays.slice(4).join('')}</div></div><div class="parking-bottom"><p aria-live="polite">${spot?'Selected space '+spot:'Select an available space'}</p>${flowButton('Confirm',`type="button" data-action="book-buddy" ${spot?'':'disabled'}`)}</div></section>`;
}
const nav=[['plan','My Plan','plan'],['buddy','Call Buddy','map'],['health','Battery Health','bolt'],['station','Station','station'],['profile','My Profile','user']];
const metrics={
 voltage:['Voltage','370.4','V','Safe range 360–400 V','bolt','Voltage Fluctuation'],
 temperature:['Temperature','31.5','°C','88.7 °F','temp','Temperature Trend'],
 capacity:['Capacity','89','%','62.3 of 70 kWh','battery','Capacity Retention'],
 range:['Estimated Range','358','km','Approx. 2 hr 45 min','range','Estimated Range'],
 cycles:['Cycle Count','412','cycles','Moderate usage','cycles','Charging Cycles & Usage']
};
const buddies=[{id:'B-1024',place:'The West Kowloon Campus',coordinates:[22.30005,114.15788],destination:'Art Park Car Park, West Kowloon Cultural District, Hong Kong',distance:'0.8 km',charge:85,eta:'5 min'},{id:'B-1036',place:'Olympic Station',coordinates:[22.3148848,114.1622389],destination:'Olympian City 2 Car Park, Hong Kong',distance:'1.4 km',charge:72,eta:'8 min'},{id:'B-1042',place:'Elements Parking',coordinates:[22.304915,114.1622099],destination:'ELEMENTS Car Park, 1 Austin Road West, Hong Kong',distance:'2.1 km',charge:93,eta:'12 min'}];
const stations=['PowerPlus Central','PowerPlus Kowloon','PowerPlus East'];
const times=['09:00','10:30','13:00','14:30','16:00'];
const periods=['1 Day','1 Week','1 Month','1 Year','All'];
let period=1, robot=0, selectedTime='As soon as possible', spot='', service={}, notice;
const brand=(extra='')=>`<div class="brand ${extra}">${logo}</div>`;
const btn=(label,to,kind='',glyph='')=>`<button class="button ${kind}" data-go="${to}">${glyph?icon(glyph,17):''}${label}</button>`;
const act=(label,action,kind='')=>`<button class="button ${kind}" data-action="${action}">${label}</button>`;
const actionIcon=(label,action,glyph)=>`<button class="icon" aria-label="${label}" title="${label}" data-action="${action}">${icon(glyph,18)}</button>`;
const rows=items=>items.map(([label,value])=>`<div class="row"><span>${label}</span><b>${value}</b></div>`).join('');
const title=(heading,sub='',action='')=>`<div class="heading"><div><h1>${heading}</h1>${sub?`<p>${sub}</p>`:''}</div>${action}</div>`;
const card=(body,cls='')=>`<section class="card ${cls}">${body}</section>`;
const tabs=(items,active)=>`<div class="tabs">${items.map(([name,key])=>`<button data-go="${key}" aria-pressed="${active===key}">${name}</button>`).join('')}</div>`;
const selectOptions=(values,active)=>values.map(value=>`<option${value===active?' selected':''}>${safe(value)}</option>`).join('');
function page(){ return location.hash.slice(1) || 'health'; }
function go(to){ if(page()===to){render();return;} location.hash=to; }
function toast(message){
 document.querySelector('.notify')?.remove();
 const node=document.createElement('output');node.className='notify';node.textContent=message;
 app.append(node);clearTimeout(notice);notice=setTimeout(()=>node.remove(),3500);
}
function health(){
 const cards=Object.entries(metrics).map(([key,[label,value,unit,hint,glyph]])=>`<button class="metric" data-go="metric/${key}"><div class="metric-top"><span class="metric-icon">${icon(glyph,17)}</span>${icon('arrow',15)}</div><h3>${label}</h3><strong><span data-count="${value}">${value}</span><em>${unit}</em></strong><small>${hint}</small></button>`).join('');
 return title(`Hello, ${safe(state.name)}!`,'Here’s how your EV battery is doing.',btn('Link Battery','start','','plus'))+
 `<div class="hero-grid">${card(`<div class="card-head"><h2>Battery Health</h2><span class="pill"><span class="dot"></span> Good condition</span></div><div class="gauge" role="img" aria-label="Battery health 92 percent"><svg viewBox="0 0 220 220" aria-hidden="true"><defs><linearGradient id="ring" x2="1" y2="1"><stop stop-color="#8effc6"/><stop offset="100%" stop-color="#02dcb6"/></linearGradient></defs><circle cx="110" cy="110" r="96" stroke="#284139" stroke-width="7" fill="none"/><circle cx="110" cy="110" r="96" pathLength="100" stroke="url(#ring)" stroke-width="7" class="health-ring" stroke-dasharray="92 100" stroke-linecap="round" fill="none" transform="rotate(-90 110 110)" style="filter:drop-shadow(0 0 5px #22e8ac80)"/></svg><div class="gauge-content"><span class="battery-face"><svg width="30" height="23" viewBox="0 0 30 23" fill="currentColor"><circle cx="9" cy="8" r="2"/><circle cx="21" cy="8" r="2"/><path d="M9 14q6 8 12 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span><small>Battery Health</small><strong><span data-count="92">92</span>%</strong></div></div><div class="health-foot muted">Based on capacity, charge cycles and temperature</div>`,'health')}
 ${card(`<div class="card-head"><h2>Battery Info</h2><button class="text-button" data-action="battery-info">Details ${icon('arrow',14)}</button></div>${rows([['Passport ID',safe(state.battery)],['Model No.','2025‑LiPro‑A1'],['Manufacturing Date','Sep 2024'],['Unique Battery Code','1234567890EV']])}<div><span class="badge"><span class="dot"></span> Linked battery</span></div>`,'info')}</div>
 <h2 class="section">Battery Status</h2><div class="metrics">${cards}</div>
 <h2 class="section">Quick Actions</h2><div class="quick">${[['buddy','map','Call Buddy','Find and reserve a charging robot'],['station','station','PowerPlus Station','Book battery maintenance']].map(([to,glyph,label,desc])=>`<button class="metric" data-go="${to}"><span class="metric-icon">${icon(glyph,17)}</span><span><b>${label}</b><small>${desc}</small></span>${icon('arrow',16)}</button>`).join('')}</div>`;
}
function metricPeriods(){
 return `<div class="metric-periods" role="group" aria-label="Chart time period">${periods.map((label,i)=>`<button data-action="period-${i}" aria-pressed="${period===i}">${label}</button>`).join('')}</div>`;
}
function trendChart(key, name){
 const profile={
  voltage:{labels:[400,390,380,370,360],points:[18,63,39,15,93,55,29,86,45,43],marks:[4,6]},
  cycles:{labels:[420,400,380,360,340,320],points:[43,15,65,53,29,51,76,38,94,94],marks:[2,6,7]},
  range:{labels:[420,400,380,360,340,320],points:[64,59,75,52,65,80,59,72,63,38],marks:[5,9]}
 }[key];
 const top=profile.labels[0], bottom=profile.labels.at(-1);
 const points=profile.points.map((value,i)=>{
  const sample=period===1?value:Math.max(8,Math.min(96,value+((i+period)%5-2)*(period+2)));
  return {x:32+i*(308/(profile.points.length-1)),y:224-sample*1.95,value:Math.round(bottom+(top-bottom)*sample/100)};
 });
 const line=points.reduce((path,{x,y},i)=>{
  if(i===0)return `M ${x} ${y}`;
  const previous=points[i-1],mid=(previous.x+x)/2;
  if(key==='range')return `${path} C ${mid} ${previous.y}, ${mid} ${y}, ${x} ${y}`;
  const direction=Math.sign(y-previous.y);
  const radius=Math.min(7,Math.abs(y-previous.y)/2);
  return `${path} H ${mid-radius} Q ${mid} ${previous.y} ${mid} ${previous.y+direction*radius} V ${y-direction*radius} Q ${mid} ${y} ${mid+radius} ${y} H ${x}`;
 },'');
 return `<svg class="detail-trend" viewBox="0 0 352 244" role="img" aria-label="${name} · ${periods[period]} demo history">
 <defs><linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#25d2ad" stop-opacity=".56"/><stop offset="1" stop-color="#178d7c" stop-opacity=".24"/></linearGradient></defs>
 ${profile.labels.map((label,i)=>{const y=29+i*195/(profile.labels.length-1);return `<text x="2" y="${y+4}">${label}</text><path class="trend-grid" d="M 31 ${y} H 351"/>`;}).join('')}
 <path d="${line} L 340 224 H 32 Z" fill="url(#trend-fill)"/>
 <path d="${line}" class="trend-line"/>
 ${profile.marks.map(index=>{const {x,y,value}=points[index];const labelX=Math.min(x,328),labelY=Math.max(12,y-23);return `<circle cx="${x}" cy="${y}" r="3.5" class="trend-dot"/><rect x="${labelX-17}" y="${labelY-9}" width="34" height="18" rx="9" class="trend-label"/><text class="trend-label-text" x="${labelX}" y="${labelY+4}" text-anchor="middle">${value}</text>`;}).join('')}
 </svg>`;
}
function temperatureFace(mood){
 const eyes=mood==='distressed'?'<path d="m7 9 3 1m7-1-3 1"/>':'<circle cx="8" cy="9" r="1" fill="currentColor" stroke="none"/><circle cx="16" cy="9" r="1" fill="currentColor" stroke="none"/>';
 const mouths={distressed:'M8 16q4-5 8 0',uneasy:'M8.5 14.5h7',happy:'M7.5 13q4.5 7 9 0',smile:'M8 14q4 3 8 0',cry:'M8 17q4-6 8 0'};
 const tear=mood==='cry'?'<path d="M18 10c-2 2-2 3-1 3.5s2 0 1-3.5z" fill="currentColor" stroke="none"/>':'';
 return `<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" aria-hidden="true">${eyes}<path d="${mouths[mood]}"/>${tear}</svg>`;
}
function temperatureScale(value){
 const temperature=Number(value);
 const activeZone=temperature>=45?0:temperature>=35?1:temperature>=20?2:temperature>=5?3:4;
 const zones=[
  ['Overheating','45 °C and above','#ff4773','distressed'],
  ['Warm','35–44 °C','#42e6cc','uneasy'],
  ['Optimal Range','20–34 °C','#568bff','happy'],
  ['Cool & Safe','5–19 °C','#57c4ff','smile'],
  ['Too Cold','Below 5 °C','#b594ff','cry']
 ];
 return `<div class="temperature-scale" aria-label="Temperature zones"><div class="thermometer" style="--position:${activeZone*25}%"><i></i></div>${zones.map(([name,range,color,face],i)=>`<div class="temperature-zone ${i===activeZone?'current':''}" ${i===activeZone?'aria-current="true"':''} style="--zone:${color}"><div><b>${name}</b><small>${range}</small></div><span class="temperature-face" aria-hidden="true">${temperatureFace(face)}</span></div>`).join('')}</div>`;
}
function capacityChart(){
 const values=[62,76,70,59,86,74,66];
 const labels=period===1?['Mon','Tue','Wed','Thu','Fri','Sat','Sun']:['1','2','3','4','5','6','7'];
 return `<section class="detail-panel capacity-panel">${metricPeriods()}<div class="capacity-plot" role="img" aria-label="Capacity retention · ${periods[period]} demo history"><div class="capacity-axis" aria-hidden="true"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div><div class="capacity-bars">${values.map((value,i)=>`<div class="capacity-column"><div class="capacity-track" style="--level:${period===1?value:value+(i%3-1)*(period+3)}%;--extra:${[9,3,0,15,0,7,4][i]}%"><i></i><b></b></div><small>${labels[i]}</small></div>`).join('')}</div></div><div class="capacity-legend"><span>Normal</span><span>Degraded</span><span>Heavy Charge</span></div></section>`;
}
function metric(key){
 const [,value,unit,hint,glyph,name]=metrics[key];
 const descriptions={
  voltage:'Current voltage readings are within the safe range.',
  temperature:'Within the recommended operating range.',
  capacity:'Battery retains 89% of its original designed capacity.',
  range:'Estimated driving range at the current charge level.',
  cycles:'Equivalent full charging cycles recorded by this battery.'
 };
 const reading=`<div class="detail-reading ${key}"><div>${icon(glyph,29)}<strong data-count="${value}">${value}</strong><span>${unit}</span></div><p>${descriptions[key]}</p></div>`;
 let content;
 if(key==='temperature'){
  content=reading+temperatureScale(value);
 }else if(key==='capacity'){
  const details=[['Nominal Capacity','Original design capacity','70 kWh','battery',100],['Usable Capacity','Current operating capacity','62.3 kWh','battery',89],['Degradation Rate','Loss from original capacity','11%','cycles',11]];
  content=capacityChart()+reading+`<div class="capacity-details">${details.map(([label,description,amount,symbol,percentage])=>`<div class="detail-panel capacity-detail"><span class="metric-icon">${icon(symbol,17)}</span><div><b>${label}</b><small>${description}</small></div><strong>${amount}</strong><span class="capacity-ring" aria-hidden="true" style="--level:${percentage}%"></span></div>`).join('')}</div>`;
 }else{
  const chart=`<section class="detail-panel trend-panel">${trendChart(key,name)}${metricPeriods()}</section>`;
  const summary=key==='cycles'?`<div class="detail-summaries"><div class="detail-panel"><small>Usage Level</small><b>Moderate</b></div><div class="detail-panel"><small>Capacity Loss</small><b>11%</b></div></div>`:key==='range'?`<div class="detail-panel range-summary">${rows([['Estimated driving time',hint.replace('Approx. ','')],['Battery capacity','62.3 kWh']])}</div>`:'';
  content=reading+chart+summary;
 }
 return `<section class="flow-screen metric-screen metric-${key}">${flowHead(name,'health')}<div class="metric-content">${content}</div></section>`;
}
function onboarding(route){
 if(route==='start') return `<div class="flow-shell"><section class="flow-screen login-screen splash-screen"><div class="login-art">${logo}</div><div class="login-content">${flowButton('Start','type="button" data-go="link"')}</div></section></div>`;
 if(route==='link') return `<section class="flow-screen method-screen">${flowHead('',state.paired?'health':'login')}<div class="method-title"><h1>Link Your Battery</h1><p>Choose a connection method.</p></div><div class="pairing-methods">${[['Scan QR Code','scan','scan'],['Enter Number','number','battery'],['Connect via Bluetooth','bluetooth','bluetooth']].map(([label,key,glyph])=>`<button data-go="link/${key}"><span>${icon(glyph,32)}</span>${label}${icon('arrow',16)}</button>`).join('')}</div></section>`;
 const method=route.split('/')[1];
 if(method==='scan')return `<section class="flow-screen scanner-screen">${scanner()}</section>`;
 if(method==='bluetooth')return `<section class="flow-screen method-screen">${flowHead('Connect via Bluetooth','link')}<div class="pair-detail"><div class="pair-orbit">${icon('bluetooth',46)}</div><p class="pair-status" aria-live="polite">Pair with a sample PowerPlus battery.</p>${flowButton('Pair Demo Battery','type="button" data-action="pair"')}</div></section>`;
 return `<section class="flow-screen method-screen">${flowHead('Enter Number','link')}<div class="pair-detail"><div class="pair-orbit">${icon('battery',48)}</div><form class="form" data-form="link"><label>Battery passport ID<input name="battery" required minlength="4" maxlength="40" placeholder="BP-98247X" autocomplete="off"></label><output class="status" aria-live="polite"></output>${flowButton('Confirm')}</form></div></section>`;
}
function bookingCards(kind,filter='all'){
 const entries=state.bookings.filter(b=>b.kind===kind&& (filter==='all'||(filter==='cancelled')===b.cancelled));
 if(!entries.length)return card('<p>No bookings to show.</p>','portfolio-panel');
 return entries.map(b=>`<article class="portfolio-panel booking-card"><div class="booking-card-top"><span class="metric-icon">${icon(kind==='buddy'?'battery':'station')}</span><div><h3>${safe(b.title)}</h3><p>${safe(b.summary)}</p></div></div><div class="booking-card-foot"><span class="badge">${b.cancelled?'Cancelled':'Active'}</span>${b.cancelled?'':`<button class="text-button" data-action="cancel-${safe(b.id)}">Cancel Booking</button>`}</div></article>`).join('');
}
const portfolioPage=(label,back,body,extra='')=>`<section class="flow-screen portfolio-screen ${extra}">${flowHead(label,back)}<div class="portfolio-content">${body}</div></section>`;
let bookingFilter='all', buddyDuration=1, calendarOffset=0;
const robotIcon=`<svg viewBox="0 0 34 40" width="27" height="32" fill="none" aria-hidden="true"><rect x="6" y="3" width="22" height="32" rx="8" fill="#16997f" stroke="#65f8d0" stroke-width="1.5"/><rect x="10" y="7" width="14" height="9" rx="3" fill="#123a36"/><path d="M17 20l-4 5h4l-1 5 6-7h-5z" fill="#a3ffd9"/><path d="M4 15v9m26-9v9M13 36v2m8-2v2" stroke="#65f8d0" stroke-linecap="round" stroke-width="2"/></svg>`;
function buddyNavigation(booking){
 const location=booking.summary.split(' · ')[0];
 const robot=buddies.find(item=>item.id===booking.buddyId||item.place===location);
 const destination=booking.destination||robot?.destination||location+' Hong Kong';
 const params=new URLSearchParams({api:'1',destination,travelmode:'driving',dir_action:'navigate'});
 const url=safe('https://www.google.com/maps/dir/?'+params);
 return portfolioPage('Booking is Confirmed','buddy',`<div class="booking-route"><p>${safe(booking.summary)}</p>${robot?`<div class="live-route-map" data-route-map="${robot.coordinates}" role="region" aria-label="Driving route map"></div><p class="route-status" role="status">Show a route from your current location to the parking area.</p><button class="button primary" data-show-route>Show route from my location</button>`:'<p>Open Maps to find this booking destination.</p>'}<a class="text-button" href="${url}" target="_blank" rel="noopener">Open in Google Maps</a></div>`,'route-screen');
}
function buddyMap(b){
 const controls=`<div class="buddy-tools">${actionIcon('Find a Buddy','buddy-search','map')}<button class="icon" data-go="buddy/history" aria-label="My Bookings">${icon('plan',18)}</button></div>`;
 const selectedRobot=b.id;
 const pins=buddies.map((item,i)=>`<button class="buddy-pin pin-${i}" aria-label="Buddy ${item.id}" aria-pressed="${selectedRobot===item.id}" data-action="robot-${i}">${robotIcon}</button>`).join('');

 const quick=`<div class="buddy-sheet"><div class="buddy-sheet-head"><span class="robot-tile">${robotIcon}</span><div><h3>Buddy ${b.id}</h3><p>Battery Level · ${b.charge}%</p></div><span class="dot" title="Available"></span></div><div class="buddy-location">${icon('map',19)}<div><b>${b.place}</b><small>Pickup location</small></div></div><div class="buddy-sheet-foot"><div><small>Distance</small><b>${b.distance}</b></div><div><small>Pricing</small><b>HK$25/h</b></div>${btn('Book Now','buddy/details','primary')}</div></div>`;
 return `<section class="flow-screen portfolio-screen buddy-map-screen"><div class="buddy-map-stage"><div class="buddy-map-title"><h1>Call<br><span>Buddy</span> !</h1><p>Explore nearby charging options.</p></div>${controls}${pins}<span class="buddy-map-label">West Kowloon · Demo map</span></div>${quick}</section>`;
}
function buddy(route){
 const b=buddies[robot];
 if(route==='buddy/history')return portfolioPage('My Booking','buddy',`<div class="portfolio-switch">${['all','active','cancelled'].map(filter=>`<button data-action="bookings-${filter}" aria-pressed="${filter===bookingFilter}">${filter[0].toUpperCase()+filter.slice(1)}</button>`).join('')}</div>${bookingCards('buddy',bookingFilter)}`);
 if(route==='buddy/confirmed'){
  const booking=state.bookings.find(item=>item.kind==='buddy'&&!item.cancelled);
  return booking?buddyNavigation(booking):buddyMap(b);
 }
 if(route==='buddy/space')return parkingScreen();
 if(route==='buddy/details'){
  const arrivalTimes=['As soon as possible',...times];
  return portfolioPage('Booking Details','buddy',`<form class="form portfolio-form" data-form="buddy"><div class="portfolio-panel buddy-vehicle"><span class="robot-tile">${robotIcon}</span><div><h2>Buddy ${b.id}</h2><p>${b.charge}% · ${b.distance} · ${b.eta}</p></div><span class="badge">Available</span></div><fieldset class="duration-field"><legend>Select Charging Duration</legend><div class="duration-options">${[1,2,3,4].map(hours=>`<label><input type="radio" name="duration" value="${hours}" ${buddyDuration===hours?'checked':''}><span>${hours} h</span></label>`).join('')}</div></fieldset><fieldset class="portfolio-panel arrival-field"><legend>Estimated Arrival Time</legend><label><input type="radio" name="arrival" value="now" ${selectedTime===arrivalTimes[0]?'checked':''}> Send Buddy Now</label><label><input type="radio" name="arrival" value="later" ${selectedTime!==arrivalTimes[0]?'checked':''}> Schedule Charging</label><label>Charging time<select name="time">${selectOptions(times,selectedTime)}</select></label></fieldset><div class="portfolio-panel">${rows([['Charger','Buddy '+b.id],['Arrival estimate',b.eta],['Total Price',`<output data-buddy-price>HK$${25*buddyDuration}</output>`]])}</div><button class="button portfolio-outline" aria-label="Choose Space">Book</button></form>`);
 }
 return buddyMap(b);
}
function localDay(date=new Date()){
 return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function stationCalendar(){
 const today=localDay();
 const base=service.date||today;
 const [year,month]=base.split('-').map(Number);
 const start=new Date(year,month-1+calendarOffset,1);
 const days=new Date(start.getFullYear(),start.getMonth()+1,0).getDate();
 const dates=Array.from({length:days},(_,index)=>{
  const day=index+1, date=localDay(new Date(start.getFullYear(),start.getMonth(),day));
  return `<button type="button" data-action="date-${date}" aria-label="${date}" aria-pressed="${date===base}" ${date<today?'disabled':''}>${day}</button>`;
 }).join('');
 return `<div class="portfolio-panel station-calendar"><div class="calendar-head"><button type="button" class="icon" data-action="month-prev" aria-label="Previous month">${icon('back',16)}</button><b>${start.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</b><button type="button" class="icon" data-action="month-next" aria-label="Next month">${icon('arrow',16)}</button></div><div class="calendar-grid">${['S','M','T','W','T','F','S'].map(day=>`<small>${day}</small>`).join('')}${'<i></i>'.repeat(start.getDay())}${dates}</div></div>`;
}
function station(route){
 if(route==='station/history')return portfolioPage('Appointment History','station',bookingCards('station'));
 const steps=[['User Details','details'],['Time & Date','time'],['Payment','payment']];
 const step=steps.findIndex(([,path])=>route==='station/'+path);
 if((step===1&&!service.place)||(step===2&&(!service.date||!service.time)))return station('station/details');
 const banner=`<div class="station-cover"><h1>PowerPlus <span>Station</span></h1><nav class="portfolio-switch" aria-label="Station sections"><button data-go="station" aria-pressed="${step<0}">Instructions</button><button data-go="station/details" aria-pressed="${step>=0}">Service</button></nav></div>`;
 const progress=step<0?'':`<ol class="station-progress" aria-label="Booking progress">${steps.map(([text,path],i)=>`<li class="${i<=step?'reached':''}">${i<step?`<button data-go="station/${path}">${text}</button>`:`<span ${i===step?'aria-current="step"':''}>${text}</span>`}</li>`).join('')}</ol>`;
 let body;
 if(step===0){
  body=`<form class="form portfolio-form" data-form="service-details"><label>Battery Linked<input class="linked-pass" value="${safe(state.battery)}" readonly></label><label>Choose Service Station<select name="place">${selectOptions(stations,service.place)}</select></label><label>Service<select name="type">${selectOptions(['Battery diagnosis','Battery repair','Battery recycling'],service.type)}</select></label><label>Issue Description (Optional)<textarea name="issue" maxlength="500" placeholder="Describe the battery issue">${safe(service.issue)}</textarea></label>${flowButton('Continue')}</form>`;
 }else if(step===1){
  const selectedDate=service.date||localDay();
  body=`<form class="form portfolio-form" data-form="service-time"><h3>Appointment date</h3>${stationCalendar()}<input type="hidden" name="date" value="${safe(selectedDate)}"><h3>Time slot</h3><div class="time-grid">${times.map(time=>`<label><input type="radio" name="time" value="${time}" ${time===(service.time||times[0])?'checked':''}><span>${time}</span></label>`).join('')}</div>${flowButton('Continue')}</form>`;
 }else if(step===2){
  body=`<section class="portfolio-panel payment-summary"><h3>Order Summary</h3>${rows([['Station',safe(service.place)],['Service',safe(service.type)],['Appointment',safe(service.date+' · '+service.time)],['Deposit','HK$50']])}</section><section class="portfolio-panel"><h3>Payment Method</h3><div class="payment-card"><b>VISA</b><span>Demo card · •••• 4242</span></div><p class="payment-note">Demo payment. No charge is made.</p></section>${flowButton('Book','type="button" data-action="book-station"')}`;
 }else{
  const date=new Date();
  const days=Array.from({length:5},(_,i)=>{const d=new Date(date);d.setDate(d.getDate()+i);return `<span><small>${i?d.toLocaleDateString('en-GB',{month:'short'}):'Today'}</small><b>${d.getDate()}</b></span>`;}).join('');
  body=`<div class="station-intro"><h2>Repair, Recover, Reuse</h2><p>PowerPlus Station offers professional EV battery diagnostics and repair services.</p><div class="recycle-card"><span>${icon('cycles',23)}</span><div><b>65%</b><small>Recycled Materials Used</small></div></div><p>Battery recycling is available when a replacement is required. A HK$50 deposit secures your appointment and is deducted from the final bill.</p></div><div class="portfolio-panel"><div class="card-head"><h3>Earliest Appointment</h3></div><div class="station-timeline">${days}</div></div><div class="card-head"><h3>Appointment History</h3><button class="text-button" data-go="station/history">See All</button></div>${btn('Book Service','station/details','portfolio-outline')}`;
 }
 return `<section class="flow-screen portfolio-screen station-screen">${banner}<div class="portfolio-content">${progress}${body}</div></section>`;
}
const supportTopics=[
 ['Battery health','电池健康',/battery|health|capacity|temperature|电池|健康|容量|温度/i,'health'],
 ['Book a Buddy','预约 Buddy',/buddy|robot|parking|机器人|充电|车位/i,'buddy'],
 ['Book a repair','预约维修',/repair|station|service|deposit|维修|站点|订金/i,'station'],
 ['My insurance','查询保险',/insurance|policy|coverage|保险|保单/i,'plan/insurance']
];
function support(){
 const messages=state.chat.slice(-30);
 return title('AI Support','PowerPlus demo assistant')+card(`<div class="stack"><div class="chat support-log" role="log" aria-label="Support conversation"><div class="bubble">Hi! Ask me about your battery, a Buddy booking, repairs or insurance. 也可以用中文提问。</div>${messages.map(m=>`<div class="bubble ${m.mine?'mine':''}">${safe(m.text)}${supportTopics.some(topic=>topic[3]===m.route)?btn('Open page',m.route):''}</div>`).join('')}</div><div class="support-topics">${supportTopics.map(([label],i)=>act(label,'support-'+i)).join('')}</div><form class="form support-form" data-form="chat"><label>Message<input name="message" maxlength="300" required placeholder="Ask PowerPlus…"></label><button class="button primary">Send</button></form><small>Demo answers use information from the app.</small></div>`);
}
function chatReply(message){
 const chinese=/[\u3400-\u9fff]/.test(message);
 const topic=supportTopics.findIndex(([, ,pattern])=>pattern.test(message));
 const responses=[
  ['Your demo battery shows 92% health and 89% retained capacity. Open Battery Health to see the detailed readings.','示例电池健康度为 92%，容量保留率为 89%。打开 Battery Health 可查看详细读数。'],
  ['Open Call Buddy, select a robot, then choose a charging duration and a parking space.','打开 Call Buddy，选中机器人后，选择充电时长和停车位。'],
  ['Open Station to choose a service and appointment time. The demo shows an HK$50 deposit and charges nothing.','打开 Station，选择维修服务和预约时间。演示订金为 HK$50，不会扣款。'],
  ['Open My Plan → Insurance to see PowerPlus Protect demo coverage.','打开 My Plan → Insurance 查看 PowerPlus Protect 示例保障。']
 ];
 const text=responses[topic]?.[chinese?1:0]||(chinese?'我可以帮助你查看电池、预约 Buddy、预约维修或查询保险。你想了解哪一项？':'I can help with battery health, Buddy bookings, repairs or insurance. Which one are you interested in?');
 state.chat=[...state.chat,{mine:true,text:message},{mine:false,text,route:supportTopics[topic]?.[3]}].slice(-30);
 save();
 render();
 const log=app.querySelector('.support-log');
 log.scrollTop=log.scrollHeight;
 app.querySelector('[name="message"]').focus();
}
function plan(route){
 const insurance=route==='plan/insurance';

 return title('My Plan','Personalized battery management.',btn('AI Support','support','','help'))+tabs([['Battery Care','plan'],['Insurance','plan/insurance']],route)+
 (insurance?card(`<div class="stack"><h2>Battery Health Insurance</h2>${rows([['Plan status','Demo coverage'],['Plan','PowerPlus Protect'],['Policy ID','PP-260481'],['Coverage','Battery failure and degradation']])}${act('View Policy','policy')}</div>`):`<div class="stack">${card('<h2>Charging Behavior Summary</h2>'+rows([['Total sessions','12 this month'],['Average charge level','78%'],['Fast charging sessions','3']]))}${card('<h2>Charging Tips for This Month</h2><div class="stack"><p>For daily driving, follow your manufacturer’s charge limit. Reserve a full charge for longer trips when your vehicle recommends it.</p><p>When practical, let the battery cool before a fast-charge session.</p></div>')}${card(`<div class="split"><div><h2>Reminder Settings</h2><p>Show battery care reminders in PowerPlus.</p></div><button class="choice" aria-pressed="${state.reminders}" data-action="reminders">${state.reminders?'On':'Off'}</button></div>`)}</div>`);
}
function profileRow(label,glyph,target,action=false,value=''){
 return `<button class="profile-row" ${action?'data-action':'data-go'}="${target}">${icon(glyph,21)}<span>${label}</span>${value?`<small>${value}</small>`:''}${icon('arrow',16)}</button>`;
}
function avatarImage(className=''){
 const photo=state.avatar?.startsWith('data:image/jpeg;base64,')?state.avatar:'assets/peter-lam.png';
 return `<img class="profile-photo ${className}" src="${safe(photo)}" alt="" width="74" height="74">`;
}
function profile(){
 return `<section class="flow-screen profile-screen">${flowHead('My Profile')}<div class="profile-content">
 <button class="profile-header-card" data-action="edit-profile" aria-label="Edit Profile">${avatarImage()}<span><b>${safe(state.name)}</b><small>${safe(state.email || demoEmail)}</small></span></button>
 <div class="profile-group">${profileRow('Notifications','bell','notifications',true)}${profileRow('Security','lock','profile-security',true)}${profileRow('Documents','plan','profile-documents',true)}</div>
 <div class="profile-group">${profileRow('Language','globe','profile-language',true,'English')}${profileRow('Help','help','support')}${profileRow('Privacy Policy','shield','profile-privacy',true)}${profileRow('About Us','user','profile-about',true)}${profileRow('Log out','logout','logout',true)}</div></div></section>`;
}
function editProfile(){
 modal('Edit Profile',`<form class="form" data-form="profile"><div class="profile-editor-photo">${avatarImage()}<label>Profile photo<input type="file" accept="image/*" name="photo"></label></div><label>Display name<input name="name" value="${safe(state.name)}" maxlength="48" required></label><output class="status" aria-live="polite"></output><button class="button primary">Save Profile</button></form>`);
}
async function readAvatar(file){
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();
  image.src=url;
  await image.decode();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const size=Math.min(image.naturalWidth,image.naturalHeight);
  canvas.getContext('2d',{alpha:false}).drawImage(image,(image.naturalWidth-size)/2,(image.naturalHeight-size)/2,size,size,0,0,256,256);
  return canvas.toDataURL('image/jpeg',.85);
 }finally{URL.revokeObjectURL(url);}
}
function render(){
 closeRouteMap();
 const route=page(), root=route.split('/')[0];
 stopScan();
 scannedBattery='';
 if(!session() || root==='login'){
  if(root!=='login'){requestedPage=route;historyReplace('login');}
  app.innerHTML=`<main class="flow-shell">${login()}</main>`;
  document.title='PowerPlus — Log in';
  animatePage('login');
  return;
 }
 if(!state.paired && !['start','link'].includes(root)){
  historyReplace('link');
  render();
  return;
 }
 if(root==='link'||root==='start'){
  app.innerHTML=`<main class="flow-shell">${onboarding(route)}</main>`;
  document.title='PowerPlus — Link Your Battery';
  animatePage(route);
  return;
 }
 const key=route.split('/')[1];
 const supportRoute=root==='support'||route==='plan/chat';
 const view=supportRoute?support():root==='metric'&&Object.hasOwn(metrics,key)?metric(key):root==='start'||root==='link'?onboarding(route):root==='buddy'?buddy(route):root==='station'?station(route):root==='plan'?plan(route):root==='profile'?profile():health();
 const active=['buddy','station','plan','profile'].includes(root)?root:'health';
 const section=supportRoute?'AI Support':nav.find(([key])=>key===active)[1];
 app.innerHTML=`<div class="shell"><aside class="sidebar">${brand()}<nav class="nav" aria-label="PowerPlus">${nav.map(([key,label,glyph])=>`<button class="${active===key?'active':''}" ${active===key?'aria-current="page"':''} data-go="${key}">${icon(glyph)}${label}</button>`).join('')}</nav><button class="account" data-go="profile">${avatarImage('account-photo')}<span><b>${safe(state.name)}</b><small>My Profile</small></span></button></aside><main class="main ${active==='buddy'||active==='station'?'immersive':''}"><div class="top">${brand('mobile-brand')}<div class="crumb"><span>PowerPlus</span>${icon('arrow',14)}<b>${section}</b></div><div class="actions"><span class="badge"><span class="dot"></span> Demo mode</span><button class="icon" data-go="support" title="AI Support" aria-label="AI Support">${icon('help',18)}</button>${actionIcon('Notifications','notifications','bell')}</div></div><div class="page-content">${view}</div></main></div><dialog class="modal" id="modal"></dialog>`;
 document.title=`PowerPlus — ${section}`;
 animatePage(route);
 openRouteMap(app);
}
function historyReplace(route){ window.history.replaceState(null,'','#'+route); }
function modal(title,body){
 const dialog=document.querySelector('#modal');
 dialog.innerHTML=`<div class="card-head"><h2>${title}</h2><form method="dialog"><button class="icon" aria-label="Close">${icon('close',18)}</button></form></div>${body}`;
 dialog.showModal();
}
function booking(kind,title,summary,details={}){
 state.bookings.unshift({id:crypto.randomUUID(),kind,title,summary,cancelled:false,...details});
 save();
}
app.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(button&&!button.disabled){
  button.classList.remove('button-flash');
  void button.offsetWidth;
  button.classList.add('button-flash');
 }
 const control=event.target.closest('[data-go],[data-action]');
 if(!control)return;
 if(control.dataset.go){go(control.dataset.go);return;}
 const action=control.dataset.action;
 const [group,value]=action.split(/-(.*)/s);
 if(group==='support'){const topic=supportTopics[Number(value)];if(topic)chatReply(topic[0]);}
 else if(group==='period'){period=Number(value);render();app.querySelector(`[data-action="period-${value}"]`)?.focus();}
 else if(group==='bookings'){bookingFilter=value;render();}
 else if(group==='month'){calendarOffset+=value==='next'?1:-1;render();}
 else if(group==='date'){service.date=value;calendarOffset=0;render();app.querySelector(`[data-action="date-${value}"]`)?.focus();}
 else if(action==='buddy-search')modal('Find a Buddy',`<div class="stack">${buddies.map((item,i)=>act(item.place,'robot-'+i)).join('')}</div>`);
 else if(group==='robot'){robot=Number(value);selectedTime='As soon as possible';spot='';if(page()==='buddy/confirmed')go('buddy');else render();}
 else if(group==='spot'){spot=value;render();app.querySelector(`[data-action="spot-${value}"]`)?.focus();}
 else if(group==='cancel'){
  const b=state.bookings.find(b=>b.id===value);
  if(b)modal('Cancel booking?',`<div class="stack"><p>${safe(b.title)} · ${safe(b.summary)}</p>${act('Cancel Booking','confirm-'+b.id,'primary')}</div>`);
 } else if(group==='confirm'){
  const b=state.bookings.find(b=>b.id===value);
  if(b){b.cancelled=true;save();render();toast('Booking cancelled');}
 } else if(action==='battery-info')modal('Battery Information',rows([['Passport ID',safe(state.battery)],['Model','2025‑LiPro‑A1'],['Chemistry','Lithium-ion'],['Rated capacity','70 kWh'],['Manufactured','Sep 2024'],['Installation date','Oct 2024']]));
 else if(action==='notifications')modal('Notifications',state.reminders?'<p>Your monthly battery care summary is available in My Plan.</p>':'<p>No new notifications.</p>');
 else if(action==='pair'){
  const orbit=app.querySelector('.pair-orbit'), status=app.querySelector('.pair-status');
  control.disabled=true;
  orbit.classList.add('pairing');
  status.textContent='Connecting to BP-98247X…';
  setTimeout(()=>{
   if(control.isConnected&&page()==='link/bluetooth')linkBattery('BP-98247X');
  },reduceMotion.matches?0:1050);
 }
 else if(action==='edit-profile')editProfile();
 else if(action==='profile-security')modal('Security','<p>Your demo session is active on this device.</p>');
 else if(action==='profile-documents')modal('Documents',`<div class="stack">${btn('Linked Battery','link','','battery')}${btn('Charging Bookings','buddy/history','','map')}${btn('Service Appointments','station/history','','station')}</div>`);
 else if(action==='profile-language')modal('Language','<p>App language · English</p>');
 else if(action==='profile-privacy')modal('Privacy Policy','<p>The demo stores profile details and reservations in this browser. Camera frames are processed on your device.</p>');
 else if(action==='profile-about')modal('About Us','<p>PowerPlus brings EV battery monitoring, mobile charging and maintenance together.</p>');
 else if(action==='logout'){sessionStorage.removeItem('powerplus-session');go('login');}
 else if(action==='link-scanned'&&scannedBattery){linkBattery(scannedBattery);}
 else if(action==='camera'){
  const video=app.querySelector('.scanner-stage video');
  control.disabled=true;
  const stage=video.closest('.scanner-stage');
  stage.dataset.scanState='starting';
  scanStatus('Starting camera…');
  startScan(video,foundQr).then(()=>{
   if(video.isConnected && !scannedBattery && video.srcObject){stage.dataset.scanState='scanning';scanStatus('Camera ready. Point it at the QR code.');}
  }).catch(()=>{
   if(video.isConnected){stage.dataset.scanState='idle';scanStatus('Camera unavailable. Try Album or enter the battery number.');}
  }).finally(()=>{control.disabled=false;});
 }
 else if(action==='book-buddy'&&spot){
  const buddy=buddies[robot];
  booking('buddy','Buddy '+buddy.id,`${buddy.place} · ${selectedTime} · Space ${spot} · ${buddyDuration} h`,{buddyId:buddy.id,time:selectedTime,spot,destination:buddy.destination});
  spot='';go('buddy/confirmed');
 }else if(action==='book-station'&&service.date){
  booking('station',service.type,`${service.place} · ${service.date} at ${service.time} · Demo payment confirmed`);
  service={};go('station/history');
 }else if(action==='reminders'){state.reminders=!state.reminders;save();render();}
 else if(action==='policy')modal('Policy Summary','<p>PowerPlus Protect is a sample policy for battery failure and long-term capacity degradation.</p>');
});
app.addEventListener('input',event=>{
 const input=event.target;
 if(input.name==='duration')app.querySelector('[data-buddy-price]').textContent='HK$'+(25*Number(input.value));
 if(input.name==='time'&&input.form?.dataset.form==='service-time')service.time=input.value;
});
app.addEventListener('change',async event=>{
 const input=event.target;
 if(!input.closest('.scan-actions')||input.type!=='file'||!input.files[0])return;
 stopScan();
 const video=app.querySelector('.scanner-stage video');
 if(video){video.srcObject=null;video.closest('.scanner-stage').dataset.scanState='starting';}
 scannedBattery='';
 app.querySelector('.scan-result').hidden=true;
 scanStatus('Reading QR code…');
 try {
  const raw=await scanPhoto(input.files[0]);
  if(!input.isConnected)return;
  if(raw)foundQr(raw);
  else {video.closest('.scanner-stage').dataset.scanState='idle';scanStatus('No QR code found. Try a sharper image.');}
 }catch{
  if(input.isConnected){video.closest('.scanner-stage').dataset.scanState='idle';scanStatus('Could not read this image. Try a PNG or JPEG.');}
 }finally{input.value='';}
});
app.addEventListener('submit',async event=>{
 const form=event.target;
 if(!form.dataset.form)return;
 event.preventDefault();
 const data=Object.fromEntries(new FormData(form));
 switch(form.dataset.form){
 case 'login': {
  state.email=demoEmail;
  state.paired=true;
  save();
  sessionStorage.setItem('powerplus-session','active');
  const target=requestedPage;
  requestedPage='health';
  go(target);
  break;
 }
 case 'link':
  if(!linkBattery(data.battery))form.querySelector('output').textContent='Use 4–40 letters, numbers or hyphens.';
  break;
 case 'buddy': selectedTime=data.arrival==='later'?data.time:'As soon as possible';buddyDuration=Number(data.duration);spot='';go('buddy/space');break;
 case 'service-details': service={...service,...data};calendarOffset=0;go('station/time');break;
 case 'service-time': service={...service,...data};go('station/payment');break;
 case 'profile': {
  const name=data.name.trim();
  if(!name)break;
  const submit=form.querySelector('button[type="submit"],button:not([type])');
  submit.disabled=true;
  try{
   const photo=data.photo.size?await readAvatar(data.photo):state.avatar;
   if(!form.isConnected)break;
   Object.assign(state,{name,avatar:photo});
   save();render();toast('Profile saved');
  }catch{
   form.querySelector('output').textContent='Could not save the profile photo. Try a PNG or JPEG.';
  }finally{submit.disabled=false;}
  break;
 }
 case 'chat': {
  const message=data.message.trim();
  if(!message)break;
  chatReply(message);
  break;
 }
 }
});
window.addEventListener('hashchange',()=>{period=1;render();window.scrollTo(0,0);});
render();
