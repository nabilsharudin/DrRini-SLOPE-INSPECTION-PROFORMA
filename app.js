const form = document.querySelector('#inspectionForm');
const intro = document.querySelector('#intro');
const steps = [...document.querySelectorAll('.form-step')];
const stepItems = [...document.querySelectorAll('#stepList li')];
const nextButton = document.querySelector('#nextButton');
const backButton = document.querySelector('#backButton');
const progress = document.querySelector('#progress');
const mobileStep = document.querySelector('#mobileStep');
const toast = document.querySelector('#toast');
const DRAFT_KEY = 'sdeb-inspection-draft-v1';
const COMPLETE_KEY = 'sdeb-inspections-v1';
let currentStep = 0;
let photos = [];
let completedRecord = null;
let locationMap = null;
let locationMarker = null;
let accuracyCircle = null;
let gpsWatchId = null;
let gpsDeadline = null;
let bestPosition = null;

const riskMatrix = [[1,1,2,2,3],[1,2,3,3,4],[2,2,3,4,4],[2,3,4,4,5],[3,3,4,5,5]];
const riskNames = ['Zero risk','Low risk','Moderate risk','High risk','Very high risk'];
const frequency = ['18–24 months','18–24 months','12 months','6 months','6 months'];
const nextLabels = ['Continue to geometry','Continue to condition','Continue to damage','Review inspection'];

function notify(message){toast.textContent=message;toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),2200)}
function localDate(){const d=new Date();return new Intl.DateTimeFormat('en-MY',{day:'2-digit',month:'short',year:'numeric'}).format(d)}
document.querySelector('#todayLabel').textContent=localDate();

function formData(){
  const data={};
  new FormData(form).forEach((value,key)=>{if(key==='photos')return;if(data[key])data[key]=[].concat(data[key],value);else data[key]=value});
  data.photos=photos.map(p=>({name:p.name,data:p.data}));
  data.risk=calculateRisk();
  return data;
}
function saveDraft(){localStorage.setItem(DRAFT_KEY,JSON.stringify(formData()));document.querySelector('#saveState').textContent='Draft saved'}
function restoreDraft(){
  const raw=localStorage.getItem(DRAFT_KEY);if(!raw)return false;
  try{const data=JSON.parse(raw);Object.entries(data).forEach(([key,value])=>{if(['photos','risk'].includes(key))return;const fields=[...form.querySelectorAll(`[name="${key}"]`)];fields.forEach(field=>{if(field.type==='checkbox'||field.type==='radio')field.checked=[].concat(value).includes(field.value);else field.value=value})});photos=data.photos||[];renderPhotos();updateRisk();return true}catch{return false}
}
function openForm(){intro.hidden=true;document.querySelector('#successScreen').hidden=true;form.hidden=false;document.querySelector('#inspectionCode').textContent=(form.elements.slopeId.value||'NEW').toUpperCase();showStep(currentStep);capturePreciseLocation();window.scrollTo(0,0)}
document.querySelector('#startButton').addEventListener('click',()=>{restoreDraft();openForm()});
if(localStorage.getItem(DRAFT_KEY)){document.querySelector('#draftMessage').textContent='An unfinished inspection can be continued on this device.';document.querySelector('#startButton').textContent='Continue field inspection'}

function showStep(index){
  currentStep=Math.max(0,Math.min(4,index));steps.forEach((s,i)=>s.classList.toggle('active',i===currentStep));
  stepItems.forEach((item,i)=>{item.classList.toggle('active',i===currentStep);item.classList.toggle('complete',i<currentStep)});
  backButton.disabled=currentStep===0;nextButton.hidden=currentStep===4;backButton.hidden=currentStep===4;
  if(currentStep<4)nextButton.textContent=nextLabels[currentStep];
  progress.value=currentStep+1;mobileStep.textContent=`Step ${currentStep+1} of 5`;
  if(currentStep===4)renderReview();window.scrollTo({top:0,behavior:'smooth'});saveDraft();
}
nextButton.addEventListener('click',()=>{const required=[...steps[currentStep].querySelectorAll('[required]')];const invalid=required.find(el=>!el.checkValidity());if(invalid){invalid.reportValidity();return}showStep(currentStep+1)});
backButton.addEventListener('click',()=>showStep(currentStep-1));
document.querySelectorAll('[data-go]').forEach(button=>button.addEventListener('click',()=>showStep(Number(button.dataset.go))));
form.addEventListener('input',()=>{clearTimeout(window.saveTimer);window.saveTimer=setTimeout(saveDraft,250)});

function initLocationMap(){
  if(locationMap||!window.L)return;
  locationMap=L.map('locationMap',{zoomControl:true}).setView([1.4927,103.7414],9);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(locationMap);
  setTimeout(()=>locationMap.invalidateSize(),0);
}
function updateLocationMap(latitude,longitude,accuracy){
  initLocationMap();
  const latlng=[latitude,longitude];
  if(locationMap){
    if(!locationMarker){
      const icon=L.divIcon({className:'',html:'<div class="location-pin"></div>',iconSize:[18,18],iconAnchor:[9,9]});
      locationMarker=L.marker(latlng,{icon}).addTo(locationMap);
      accuracyCircle=L.circle(latlng,{radius:Math.max(accuracy,1),color:'#8fa910',weight:2,fillColor:'#b7d52a',fillOpacity:.2}).addTo(locationMap);
    }else{
      locationMarker.setLatLng(latlng);accuracyCircle.setLatLng(latlng).setRadius(Math.max(accuracy,1));
    }
    if(accuracy>0)locationMap.fitBounds(accuracyCircle.getBounds(),{padding:[35,35],maxZoom:18});else locationMap.setView(latlng,18);
  }
  document.querySelector('#accuracyReadout').textContent=accuracy>0?`Best reading: +/-${Math.round(accuracy)} m (target: 10 m)`:'Manually entered location';
  document.querySelector('#openMapLink').href=`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=18/${latitude}/${longitude}`;
}
function stopLocationWatch(){
  if(gpsWatchId!==null)navigator.geolocation.clearWatch(gpsWatchId);
  clearTimeout(gpsDeadline);gpsWatchId=null;gpsDeadline=null;
  document.querySelector('#gpsPanel').removeAttribute('aria-busy');
}
function capturePreciseLocation(){
  const status=document.querySelector('#gpsStatus');
  const panel=document.querySelector('#gpsPanel');
  initLocationMap();
  if(!window.L)document.querySelector('#accuracyReadout').textContent='Map needs an internet connection';
  if(!navigator.geolocation){status.textContent='GPS is unavailable. Enter the coordinates below.';return}
  stopLocationWatch();bestPosition=null;panel.setAttribute('aria-busy','true');
  status.textContent='Acquiring GPS and improving accuracy...';
  gpsWatchId=navigator.geolocation.watchPosition(pos=>{
    if(bestPosition&&pos.coords.accuracy>=bestPosition.coords.accuracy)return;
    bestPosition=pos;
    const accuracy=Math.round(pos.coords.accuracy);
    document.querySelector('#latitude').value=pos.coords.latitude.toFixed(6);
    document.querySelector('#longitude').value=pos.coords.longitude.toFixed(6);
    document.querySelector('#gpsAccuracy').value=accuracy;
    document.querySelector('#gpsCapturedAt').value=new Date(pos.timestamp).toISOString();
    updateLocationMap(pos.coords.latitude,pos.coords.longitude,pos.coords.accuracy);
    status.textContent=accuracy<=10?`10 m target reached - accuracy +/-${accuracy} m`:`Improving GPS - best accuracy +/-${accuracy} m`;
    saveDraft();
    if(accuracy<=10){stopLocationWatch();notify('High-accuracy GPS captured')}
  },err=>{
    const messages={1:'Location permission is off. Allow it or enter coordinates below.',2:'GPS position is unavailable. Move to an open area and retry.',3:'GPS is still searching for a better reading.'};
    if(err.code!==3||!bestPosition){status.textContent=messages[err.code]||'GPS could not be captured. Enter coordinates below.';stopLocationWatch()}
  },{enableHighAccuracy:true,timeout:12000,maximumAge:0});
  gpsDeadline=setTimeout(()=>{
    stopLocationWatch();
    if(bestPosition){const accuracy=Math.round(bestPosition.coords.accuracy);status.textContent=`Best available reading saved - accuracy +/-${accuracy} m`;notify(accuracy<=10?'10 m GPS target reached':'Best GPS reading saved')}
    else status.textContent='No GPS reading received. Retry outdoors or enter coordinates below.';
  },30000);
}
document.querySelector('#gpsButton').addEventListener('click',capturePreciseLocation);
['latitude','longitude'].forEach(id=>document.querySelector(`#${id}`).addEventListener('change',()=>{const lat=Number(document.querySelector('#latitude').value);const lon=Number(document.querySelector('#longitude').value);if(Number.isFinite(lat)&&Number.isFinite(lon))updateLocationMap(lat,lon,Number(document.querySelector('#gpsAccuracy').value)||0)}));

function calculateRisk(){const rl=Number(document.querySelector('#rl').value);const rf=Number(document.querySelector('#rf').value);const score=riskMatrix[rf-1][rl-1];return{rl,rf,score,label:riskNames[score-1],frequency:frequency[score-1]}}
function updateRisk(){const r=calculateRisk();document.querySelector('#rlOutput').textContent=`${r.rl} — ${['Zero','Low','Moderate','Dangerous','Life safety'][r.rl-1]}`;document.querySelector('#rfOutput').textContent=`${r.rf} — ${['Very shallow','Small','Moderate','High','Very high'][r.rf-1]}`;const box=document.querySelector('#riskResult');box.className=`risk-result risk-${r.score}`;document.querySelector('#riskClass').textContent=r.score;document.querySelector('#riskLabel').textContent=r.label;document.querySelector('#frequencyLabel').textContent=`Inspect in ${r.frequency}`}
['rl','rf'].forEach(id=>document.querySelector(`#${id}`).addEventListener('input',updateRisk));

document.querySelector('#photoInput').addEventListener('change',event=>{const files=[...event.target.files].slice(0,6-photos.length);files.forEach(file=>{const reader=new FileReader();reader.onload=()=>{photos.push({name:file.name,data:reader.result});renderPhotos();saveDraft()};reader.readAsDataURL(file)});event.target.value=''});
function renderPhotos(){const grid=document.querySelector('#photoGrid');grid.innerHTML='';photos.forEach((photo,i)=>{const fig=document.createElement('figure');const img=document.createElement('img');img.src=photo.data;img.alt=`Site photo ${i+1}`;const cap=document.createElement('figcaption');cap.textContent=`Photo ${i+1}`;fig.append(img,cap);grid.append(fig)})}

function item(label,value){return value?`<div class="review-item"><span>${label}</span><strong>${escapeHtml(String(value))}</strong></div>`:''}
function escapeHtml(value){return value.replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#039;','"':'&quot;'}[c]))}
function renderReview(){const d=formData();document.querySelector('#reviewContent').innerHTML=`
  <section class="review-block"><h3>Site and inspection</h3><div class="review-grid">${item('Slope ID',d.slopeId||'Not entered')}${item('Inspector',d.inspector||'Not entered')}${item('Date',d.inspectionDate)}${item('Coordinates',d.latitude&&d.longitude?`${d.latitude}, ${d.longitude}`:'Not captured')}${item('Route / section',[d.route,d.section].filter(Boolean).join(' / '))}${item('Slope type',d.slopeType)}</div></section>
  <section class="review-block"><h3>Geometry and condition</h3><div class="review-grid">${item('Dimensions',d.height?`${d.height} m high · ${d.length||'—'} m long · ${d.angle||'—'}°`:'Not entered')}${item('Surface',d.surfaceCondition)}${item('Drainage',d.drainageCondition)}${item('Warning signs',[].concat(d.signs||[]).join(', ')||'None selected')}${item('Stabilisation',d.stabilisation)}</div></section>
  <section class="review-block risk-review"><h3>Response</h3><div class="review-grid">${item('Overall risk',`Class ${d.risk.score} — ${d.risk.label}`)}${item('Inspection frequency',d.risk.frequency)}${item('Photos',`${photos.length} attached`)}${item('Proposed repair',d.repairMethod||'Not entered')}</div></section>`}

form.addEventListener('submit',event=>{event.preventDefault();if(!document.querySelector('#confirmCheck').checked){document.querySelector('#confirmCheck').reportValidity();return}const record={...formData(),id:`SDEB-${Date.now()}`,completedAt:new Date().toISOString()};const records=JSON.parse(localStorage.getItem(COMPLETE_KEY)||'[]');records.push(record);localStorage.setItem(COMPLETE_KEY,JSON.stringify(records));localStorage.removeItem(DRAFT_KEY);completedRecord=record;form.hidden=true;const success=document.querySelector('#successScreen');success.hidden=false;document.querySelector('#successTitle').textContent=`${record.slopeId||'Slope'} inspection complete`;window.scrollTo(0,0)});
function reportValue(value,fallback='Not recorded'){if(Array.isArray(value))return value.length?value.join(', '):fallback;return value||fallback}
function reportField(label,value){return `<div class="fact"><span>${escapeHtml(label)}</span><strong>${escapeHtml(String(reportValue(value)))}</strong></div>`}
function buildReportHtml(record){
  const riskColors=['#40a744','#a8d431','#f2e524','#f2b31b','#f03b27'];
  const dimensions=[record.height&&`${record.height} m high`,record.length&&`${record.length} m long`,record.angle&&`${record.angle} degrees`].filter(Boolean).join(', ');
  const location=[record.latitude,record.longitude].filter(Boolean).join(', ');
  const photos=(record.photos||[]).map((photo,index)=>`<figure><img src="${photo.data}" alt="Site photo ${index+1}"><figcaption>Site photo ${index+1}${photo.name?` - ${escapeHtml(photo.name)}`:''}</figcaption></figure>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(record.slopeId||'Slope')}-inspection-report</title><style>
  @page{size:A4;margin:14mm 14mm 16mm}*{box-sizing:border-box}body{margin:0;color:#173447;font:10pt Arial,sans-serif;line-height:1.35;-webkit-print-color-adjust:exact;print-color-adjust:exact}header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #173447;padding-bottom:8mm;margin-bottom:7mm}.brand{display:flex;gap:4mm;align-items:center}.mark{width:12mm;height:12mm;background:#173447;color:#b7d52a;display:grid;place-items:center;font-weight:900;font-size:15pt}.brand h1{font-size:18pt;margin:0;letter-spacing:-.4pt}.brand p,.meta p{margin:1mm 0 0;color:#4e6572;font-size:8.5pt}.meta{text-align:right}.meta strong{display:block}.risk{display:grid;grid-template-columns:1fr 30mm;align-items:stretch;margin-bottom:7mm;border:1px solid #cbd5d8}.risk-copy{padding:5mm}.risk-copy span{display:block;color:#4e6572;font-size:8pt}.risk-copy strong{display:block;font-size:17pt;margin:1mm 0}.risk-score{display:grid;place-items:center;background:${riskColors[(record.risk?.score||1)-1]};font-size:28pt;font-weight:900;color:#173447}.section{break-inside:avoid;margin-bottom:6mm;padding-top:3mm}.photo-section{break-before:page;padding-top:14mm}.section h2{font-size:11pt;margin:0 0 3mm;padding:2.5mm 3mm;background:#e8eef0;border-left:3mm solid #173447}.facts{display:grid;grid-template-columns:1fr 1fr;border-left:1px solid #cbd5d8;border-top:1px solid #cbd5d8}.fact{min-height:15mm;padding:3mm;border-right:1px solid #cbd5d8;border-bottom:1px solid #cbd5d8}.fact span,.note span{display:block;color:#4e6572;font-size:7.5pt;margin-bottom:1mm}.fact strong{font-size:9.5pt}.note{border:1px solid #cbd5d8;padding:3mm;min-height:18mm;margin-top:2mm;white-space:pre-wrap}.photos{display:grid;grid-template-columns:1fr 1fr;gap:4mm}.photos figure{margin:0;break-inside:avoid;border:1px solid #cbd5d8}.photos img{display:block;width:100%;height:72mm;object-fit:cover}.photos figcaption{padding:2mm 3mm;color:#4e6572;font-size:8pt}.empty{padding:8mm;border:1px dashed #aebdc5;text-align:center;color:#4e6572}footer{margin-top:8mm;border-top:1px solid #cbd5d8;padding-top:2mm;display:flex;justify-content:space-between;color:#4e6572;font-size:7pt}@media screen{body{max-width:210mm;margin:12mm auto;padding:14mm;box-shadow:0 4px 30px #ccd2d5;background:white}html{background:#e8eef0}}
  </style></head><body><header><div class="brand"><div class="mark">S</div><div><h1>Slope inspection report</h1><p>Senai-Desaru Expressway Berhad</p></div></div><div class="meta"><strong>${escapeHtml(record.slopeId||'Unassigned slope')}</strong><p>${escapeHtml(record.id||'')}</p><p>Generated ${escapeHtml(new Date().toLocaleString('en-MY'))}</p></div></header>
  <section class="risk"><div class="risk-copy"><span>Overall slope risk</span><strong>${escapeHtml(record.risk?.label||'Not rated')}</strong><small>RL ${record.risk?.rl||'-'} / RF ${record.risk?.rf||'-'} - inspect in ${escapeHtml(record.risk?.frequency||'-')}</small></div><div class="risk-score">${record.risk?.score||'-'}</div></section>
  <section class="section"><h2>Inspection and location</h2><div class="facts">${reportField('Inspected by',record.inspector)}${reportField('Date and time',[record.inspectionDate,record.inspectionTime].filter(Boolean).join(' '))}${reportField('Weather',record.weather)}${reportField('GPS coordinates',location)}${reportField('GPS accuracy',record.gpsAccuracy?`+/-${record.gpsAccuracy} m`:'Not recorded')}${reportField('GPS captured at',record.gpsCapturedAt)}${reportField('Route / section',[record.route,record.section].filter(Boolean).join(' / '))}${reportField('Bound',record.bound)}${reportField('Slope name',record.slopeName)}${reportField('Slope type',record.slopeType)}${reportField('KM location',[record.startKm,record.endKm].filter(Boolean).join(' to '))}</div></section>
  <section class="section"><h2>Slope geometry</h2><div class="facts">${reportField('Dimensions',dimensions)}${reportField('Number of berms',record.berms)}${reportField('Berm type',record.bermType)}${reportField('Cross section',record.crossSection)}${reportField('Topographic position',record.topography)}</div></section>
  <section class="section"><h2>Condition observations</h2><div class="facts">${reportField('Surface condition',record.surfaceCondition)}${reportField('Drainage condition',record.drainageCondition)}${reportField('Distress condition',record.distress)}${reportField('Grass height',record.grassHeight)}${reportField('Warning signs',record.signs)}${reportField('Existing stabilisation',record.stabilisation)}</div></section>
  <section class="section"><h2>Damage and response</h2><div class="facts">${reportField('Slope update date',record.updateDate)}${reportField('Damage date',record.damageDate)}${reportField('Expected repair completion',record.repairDate)}</div><div class="note"><span>Slope mitigation</span>${escapeHtml(reportValue(record.mitigation))}</div><div class="note"><span>Proposed repair method</span>${escapeHtml(reportValue(record.repairMethod))}</div><div class="note"><span>Remarks</span>${escapeHtml(reportValue(record.remarks))}</div></section>
  <section class="section${photos?' photo-section':''}"><h2>Site photographs</h2>${photos?`<div class="photos">${photos}</div>`:'<div class="empty">No site photographs were attached.</div>'}</section><footer><span>SDEB slope inspection</span><span>${escapeHtml(record.slopeId||'Unassigned slope')}</span></footer></body></html>`
}
function printReport(record){const reportWindow=window.open('','_blank');if(!reportWindow){notify('Allow pop-ups to create the PDF report');return}reportWindow.document.open();reportWindow.document.write(buildReportHtml(record));reportWindow.document.close();reportWindow.focus();setTimeout(()=>reportWindow.print(),600)}
document.querySelector('#pdfButton').addEventListener('click',()=>{if(completedRecord)printReport(completedRecord)});
document.querySelector('#downloadButton').addEventListener('click',()=>{if(!completedRecord)return;const blob=new Blob([JSON.stringify(completedRecord,null,2)],{type:'application/json'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`${completedRecord.slopeId||'slope'}-inspection.json`;link.click();URL.revokeObjectURL(link.href)});
function resetForm(){if(!confirm('Clear the current draft and start again?'))return;localStorage.removeItem(DRAFT_KEY);form.reset();photos=[];renderPhotos();updateRisk();currentStep=0;location.reload()}
document.querySelector('#resetButton').addEventListener('click',resetForm);
document.querySelector('#newButton').addEventListener('click',()=>{form.reset();photos=[];currentStep=0;updateRisk();openForm()});

const now=new Date();form.elements.inspectionDate.valueAsDate=now;form.elements.inspectionTime.value=`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;updateRisk();
