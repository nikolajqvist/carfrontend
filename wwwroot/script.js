(() => {
"use strict";

const API_PATH="/api/cardata/backup";
const LOCAL_API_BASE="https://localhost:7175/api/cardata/backup";

function apiCandidates(userId){
  const encoded=encodeURIComponent(userId);
  const urls=[];

  if(window.location.protocol==="http:"||window.location.protocol==="https:"){
    urls.push(`${window.location.origin}${API_PATH}/id/${encoded}`);
  }

  const local=`${LOCAL_API_BASE}/id/${encoded}`;
  if(!urls.includes(local))urls.push(local);

  return urls;
}

const state = {
  activeUser:null,
  users:new Map(),
  lastRawResponse:null,
  comparisonMetric:"averagePulse"
};

const fields = [
  {key:"testPersonNumber",label:"TestPersonNumber",type:"number",decimals:0},
  {key:"age",label:"Age",type:"number",unit:"år",decimals:0},
  {key:"gender",label:"Gender",type:"text"},
  {key:"pulseMeasurements",label:"Pulse Measurements",type:"number",unit:"målinger",decimals:0},
  {key:"averagePulse",label:"Average Pulse",type:"number",unit:"bpm",decimals:1},
  {key:"minPulse",label:"Min Pulse",type:"number",unit:"bpm",decimals:0},
  {key:"maxPulse",label:"Max Pulse",type:"number",unit:"bpm",decimals:0},
  {key:"bikeMeasurements",label:"Bike Measurements",type:"number",unit:"målinger",decimals:0},
  {key:"averageSpeed",label:"Average Speed",type:"number",decimals:2},
  {key:"maxSpeed",label:"Max Speed",type:"number",decimals:2},
  {key:"averageDistanceCurbSide",label:"Average Distance Curb Side",type:"number",decimals:5},
  {key:"minDistanceCurbSide",label:"Min Distance Curb Side",type:"number",decimals:5},
  {key:"averageHandleRotationY",label:"Average Handle Rotation Y",type:"number",decimals:5},
  {key:"headTransformMeasurements",label:"HeadTransform Measurements",type:"number",unit:"målinger",decimals:0},
  {key:"leftBrakeMeasurements",label:"LeftBrake Measurements",type:"number",unit:"målinger",decimals:0},
  {key:"leftBrakeEvents",label:"LeftBrake Events",type:"number",unit:"events",decimals:0},
  {key:"rightBrakeMeasurements",label:"RightBrake Measurements",type:"number",unit:"målinger",decimals:0},
  {key:"rightBrakeEvents",label:"RightBrake Events",type:"number",unit:"events",decimals:0},
  {key:"scenarioCount",label:"Scenario Count",type:"number",unit:"scenarier",decimals:0}
];

const colors=["#4cc9f0","#fbbf24","#8b9cff","#34d399","#fb7185","#c084fc","#f97316","#22d3ee"];
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];

function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]))}
function isNull(v){return v===null||v===undefined}
function getField(obj,key){
  if(!obj||typeof obj!=="object")return null;
  if(Object.prototype.hasOwnProperty.call(obj,key))return obj[key];
  const match=Object.keys(obj).find(k=>k.toLowerCase()===key.toLowerCase());
  return match?obj[match]:null;
}
function normalizeResponse(raw){
  const result={};
  fields.forEach(f=>result[f.key]=getField(raw,f.key));
  return result;
}
function formatNumber(v,decimals=2){
  if(isNull(v))return "Ingen data";
  const n=Number(v);if(!Number.isFinite(n))return "Ingen data";
  return n.toLocaleString("da-DK",{minimumFractionDigits:decimals,maximumFractionDigits:decimals});
}
function formatField(user,field){
  const value=user?.[field.key];
  if(isNull(value))return "Ingen data";
  if(field.type==="text")return String(value);
  return formatNumber(value,field.decimals)+(field.unit?` ${field.unit}`:"");
}
function fieldByKey(key){return fields.find(f=>f.key===key)}

async function fetchUser(userId){
  const id=Number(userId);

  if(!Number.isInteger(id)||id<=0){
    throw new Error("UserId skal være et positivt heltal.");
  }

  setApiStatus("","Henter data...");
  $("#fetchButton").disabled=true;

  const urls=apiCandidates(id);
  let lastError=null;

  try{
    for(const url of urls){
      const target=$("#apiTarget");
      if(target)target.textContent=url;

      try{
        const response=await fetch(url,{
          method:"GET",
          headers:{Accept:"application/json"},
          cache:"no-store"
        });

        if(!response.ok){
          let body="";
          try{body=await response.text()}catch(_){}

          if(response.status===400){
            throw new Error(`API'et blev kontaktet, men UserId ${id} gav 400 Bad Request.${body?" "+body:""}`);
          }

          if(response.status===404){
            throw new Error(`Endpoint blev ikke fundet: ${url}`);
          }

          throw new Error(`API returnerede ${response.status} ${response.statusText}.${body?" "+body:""}`);
        }

        const raw=await response.json();
        const user=normalizeResponse(raw);

        if(isNull(user.testPersonNumber)){
          throw new Error("API'et returnerede JSON, men feltet testPersonNumber mangler.");
        }

        state.lastRawResponse=raw;
        state.activeUser=user;
        state.users.set(String(user.testPersonNumber),user);

        setApiStatus("ok","Forbundet");
        renderEverything();
        return user;
      }catch(error){
        lastError=error;
      }
    }

    const context=
      window.location.protocol==="file:"
        ? "HTML-siden er åbnet som file://. Browseren kan blokere kaldet pga. CORS. Læg filen i ASP.NET-projektets wwwroot og åbn den via https://localhost:7175."
        : `Frontend kører fra ${window.location.origin}. Hvis API'et ligger på en anden origin, skal CORS tillade denne origin.`;

    throw new Error(`${lastError?.message||"Kunne ikke kontakte API'et"} ${context}`);
  }catch(error){
    setApiStatus("error","API-fejl");
    throw error;
  }finally{
    $("#fetchButton").disabled=false;
  }
}

function setApiStatus(mode,text){$("#apiDot").className="dot"+(mode?` ${mode}`:"");$("#apiStatus").textContent=text}
function renderEverything(){renderOverview();renderPersons();renderCompare();renderMeasurements();renderApi()}

function renderOverview(){
  const user=state.activeUser;if(!user)return;
  $("#kpiTestPerson").textContent=formatField(user,fieldByKey("testPersonNumber"));
  $("#kpiAveragePulse").textContent=formatField(user,fieldByKey("averagePulse"));
  $("#kpiAverageSpeed").textContent=formatField(user,fieldByKey("averageSpeed"));
  $("#kpiScenarioCount").textContent=formatField(user,fieldByKey("scenarioCount"));
  $("#personNumber").textContent=formatField(user,fieldByKey("testPersonNumber"));
  $("#personAge").textContent=formatField(user,fieldByKey("age"));
  $("#personGender").textContent=formatField(user,fieldByKey("gender"));

  const counts=[
    ["PulseData",user.pulseMeasurements],["BikeData",user.bikeMeasurements],["HeadTransform",user.headTransformMeasurements],
    ["LeftBrake",user.leftBrakeMeasurements],["RightBrake",user.rightBrakeMeasurements],["Scenario",user.scenarioCount]
  ];
  const nums=counts.map(x=>Number(x[1])).filter(Number.isFinite),max=Math.max(1,...nums);
  $("#measurementBars").innerHTML=counts.map(([label,value])=>{
    const n=Number(value),pct=Number.isFinite(n)?Math.min(100,n/max*100):0;
    return `<div class="bar-row"><span>${escapeHtml(label)}</span><div class="bar"><span style="width:${pct}%"></span></div><strong>${escapeHtml(isNull(value)?"Ingen data":formatNumber(value,0))}</strong></div>`;
  }).join("");

  $("#allMetrics").innerHTML=fields.map(f=>`<div class="metric-card"><span>${escapeHtml(f.label)}</span><strong>${escapeHtml(formatField(user,f))}</strong></div>`).join("");
  $("#message").className="notice ok";
  $("#message").innerHTML=`Data for testperson <strong>${escapeHtml(user.testPersonNumber)}</strong> blev hentet fra backend.`;
}

function renderMeasurements(){
  const user=state.activeUser;
  ["pulseMeasurements","averagePulse","minPulse","maxPulse","bikeMeasurements","averageSpeed","maxSpeed","averageDistanceCurbSide","minDistanceCurbSide","averageHandleRotationY","headTransformMeasurements","leftBrakeMeasurements","leftBrakeEvents","rightBrakeMeasurements","rightBrakeEvents","scenarioCount"].forEach(key=>{
    const el=$("#"+key);if(el)el.textContent=user?formatField(user,fieldByKey(key)):"–";
  });
}

function renderPersons(){
  const users=[...state.users.values()].sort((a,b)=>Number(a.testPersonNumber)-Number(b.testPersonNumber));
  if(!users.length){$("#personGrid").innerHTML='<div class="card empty">Ingen testpersoner hentet endnu.</div>';return}
  $("#personGrid").innerHTML=users.map(user=>`
    <article class="card">
      <div class="person-id">Testperson ${escapeHtml(user.testPersonNumber)}</div>
      <div class="person-sub">${escapeHtml(formatField(user,fieldByKey("age")))} · ${escapeHtml(formatField(user,fieldByKey("gender")))}</div>
      <div class="metrics-grid" style="margin-top:14px">
        <div class="metric-card"><span>Average Pulse</span><strong>${escapeHtml(formatField(user,fieldByKey("averagePulse")))}</strong></div>
        <div class="metric-card"><span>Average Speed</span><strong>${escapeHtml(formatField(user,fieldByKey("averageSpeed")))}</strong></div>
        <div class="metric-card"><span>Scenarios</span><strong>${escapeHtml(formatField(user,fieldByKey("scenarioCount")))}</strong></div>
      </div>
      <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">
        <button class="btn primary open-person" data-user="${escapeHtml(user.testPersonNumber)}">Vis</button>
        <button class="btn danger remove-person" data-user="${escapeHtml(user.testPersonNumber)}">Fjern</button>
      </div>
    </article>`).join("");
  $$(".open-person").forEach(b=>b.addEventListener("click",()=>{state.activeUser=state.users.get(b.dataset.user);renderEverything();showView("overview")}));
  $$(".remove-person").forEach(b=>b.addEventListener("click",()=>{state.users.delete(b.dataset.user);if(String(state.activeUser?.testPersonNumber)===b.dataset.user)state.activeUser=[...state.users.values()][0]||null;renderEverything()}));
}

function renderCompare(){
  const users=[...state.users.values()].sort((a,b)=>Number(a.testPersonNumber)-Number(b.testPersonNumber));
  const previous=new Set($$("#compareSelector input:checked").map(i=>i.value));
  if(!users.length){$("#compareSelector").innerHTML='<span class="muted">Ingen testpersoner indlæst.</span>';$("#compareHead").innerHTML="";$("#compareBody").innerHTML='<tr><td class="empty">Hent mindst to testpersoner først.</td></tr>';drawChart([]);return}
  $("#compareSelector").innerHTML=users.map((u,i)=>{
    const id=String(u.testPersonNumber),checked=previous.has(id)||(!previous.size&&i<2);
    return `<label class="compare-pill"><input type="checkbox" value="${escapeHtml(id)}" ${checked?"checked":""}>Testperson ${escapeHtml(id)}</label>`;
  }).join("");
  $$("#compareSelector input").forEach(input=>input.addEventListener("change",()=>{
    const checked=$$("#compareSelector input:checked");
    if(checked.length>8){input.checked=false;toast("Du kan sammenligne op til 8 testpersoner ad gangen.",true)}
    drawComparison();
  }));
  drawComparison();
}

function selectedCompareUsers(){return $$("#compareSelector input:checked").map(i=>state.users.get(i.value)).filter(Boolean)}

function drawComparison(){
  const users=selectedCompareUsers();
  if(users.length<2){$("#compareHead").innerHTML="";$("#compareBody").innerHTML='<tr><td class="empty">Vælg mindst to testpersoner.</td></tr>';drawChart([]);return}
  $("#compareHead").innerHTML=`<tr><th>Parameter</th>${users.map(u=>`<th>Testperson ${escapeHtml(u.testPersonNumber)}</th>`).join("")}</tr>`;
  $("#compareBody").innerHTML=fields.map(f=>{
    const chartable=f.type==="number"&&f.key!=="testPersonNumber";
    const selected=state.comparisonMetric===f.key;
    return `<tr class="${chartable?`chartable${selected?" selected":""}`:""}" ${chartable?`data-key="${escapeHtml(f.key)}"`:""}>
      <td class="metric-label"><div class="metric-label-wrap"><span>${escapeHtml(f.label)}</span>${chartable?'<span class="graph-link">Vis graf</span>':'<span class="tag">Tekst</span>'}</div></td>
      ${users.map(u=>`<td>${escapeHtml(formatField(u,f))}</td>`).join("")}</tr>`;
  }).join("");
  $$("#compareBody tr.chartable").forEach(row=>row.addEventListener("click",()=>{
    state.comparisonMetric=row.dataset.key;drawComparison();$("#chartCard").scrollIntoView({behavior:"smooth",block:"nearest"});
  }));
  drawChart(users);
}

function drawChart(users){
  const svg=$("#metricChart"),summary=$("#chartSummary"),field=fieldByKey(state.comparisonMetric);
  if(!field||field.type!=="number"||users.length<2){svg.innerHTML='<text x="380" y="175" text-anchor="middle" class="axis-text">Vælg mindst to testpersoner og en numerisk parameter</text>';summary.innerHTML="";return}
  $("#chartTitle").textContent=`${field.label} – sammenligning`;$("#chartDescription").textContent=`Backend-felt: ${field.key}`;$("#metricTag").textContent=field.label;
  const points=users.map(u=>{const raw=u[field.key],n=isNull(raw)?null:Number(raw);return{user:u,value:Number.isFinite(n)?n:null}}),valid=points.filter(p=>p.value!==null);
  if(!valid.length){svg.innerHTML='<text x="380" y="165" text-anchor="middle" class="axis-text">Ingen data for denne parameter</text>';summary.innerHTML='<div class="summary-box"><span>Status</span><strong>Backend returnerer null</strong></div>';return}
  const values=valid.map(p=>p.value);let min=Math.min(0,...values),max=Math.max(0,...values);if(min===max){max=min===0?1:max+Math.max(1,Math.abs(max)*.15);if(min!==0)min-=Math.max(1,Math.abs(min)*.15)}const pad=(max-min)*.08;if(min<0)min-=pad;if(max>0)max+=pad;
  const L=72,R=730,T=28,B=268,W=R-L,H=B-T,ys=v=>B-((v-min)/(max-min))*H,zeroY=ys(0);let markup="";
  for(let i=0;i<=5;i++){const frac=i/5,val=max-frac*(max-min),y=T+frac*H;markup+=`<line x1="${L}" y1="${y}" x2="${R}" y2="${y}" class="gridline"/><text x="${L-10}" y="${y+4}" text-anchor="end" class="axis-text">${escapeHtml(formatNumber(val,field.decimals>2?2:field.decimals))}</text>`}
  markup+=`<line x1="${L}" y1="${T}" x2="${L}" y2="${B}" class="axis"/><line x1="${L}" y1="${zeroY}" x2="${R}" y2="${zeroY}" class="zero"/>`;
  const group=W/points.length,barW=Math.max(24,Math.min(76,group*.52));
  points.forEach((p,i)=>{const cx=L+group*i+group/2,x=cx-barW/2;if(p.value===null){markup+=`<line x1="${x}" y1="${zeroY}" x2="${x+barW}" y2="${zeroY}" stroke="#475569" stroke-width="3" stroke-dasharray="5 4"/><text x="${cx}" y="${Math.max(T+15,zeroY-12)}" text-anchor="middle" class="missing-text">Ingen data</text>`}else{const vy=ys(p.value),y=Math.min(zeroY,vy),h=Math.max(2,Math.abs(vy-zeroY)),labelY=p.value>=0?Math.max(T+13,vy-9):Math.min(B-4,vy+17);markup+=`<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="7" fill="${colors[i%colors.length]}"/><text x="${cx}" y="${labelY}" text-anchor="middle" class="value-text">${escapeHtml(formatNumber(p.value,field.decimals))}${field.unit?` ${escapeHtml(field.unit)}`:""}</text>`}markup+=`<text x="${cx}" y="298" text-anchor="middle" class="user-text">TP ${escapeHtml(p.user.testPersonNumber)}</text>`});
  svg.innerHTML=markup;
  const highest=valid.reduce((a,b)=>b.value>a.value?b:a),lowest=valid.reduce((a,b)=>b.value<a.value?b:a),average=values.reduce((a,b)=>a+b,0)/values.length;
  let diff="";if(valid.length===2){const a=valid[0],b=valid[1],d=b.value-a.value,pct=a.value!==0?d/Math.abs(a.value)*100:null;diff=`<div class="summary-box"><span>Forskel TP ${escapeHtml(a.user.testPersonNumber)} → TP ${escapeHtml(b.user.testPersonNumber)}</span><strong>${d>=0?"+":""}${escapeHtml(formatNumber(d,field.decimals))}${field.unit?` ${escapeHtml(field.unit)}`:""}${pct===null?"":` (${pct>=0?"+":""}${escapeHtml(formatNumber(pct,1))} %)`}</strong></div>`}
  summary.innerHTML=`<div class="summary-box"><span>Højeste</span><strong>TP ${escapeHtml(highest.user.testPersonNumber)} · ${escapeHtml(formatNumber(highest.value,field.decimals))}${field.unit?` ${escapeHtml(field.unit)}`:""}</strong></div><div class="summary-box"><span>Laveste</span><strong>TP ${escapeHtml(lowest.user.testPersonNumber)} · ${escapeHtml(formatNumber(lowest.value,field.decimals))}${field.unit?` ${escapeHtml(field.unit)}`:""}</strong></div><div class="summary-box"><span>Gennemsnit</span><strong>${escapeHtml(formatNumber(average,field.decimals))}${field.unit?` ${escapeHtml(field.unit)}`:""}</strong></div>${diff}`;
}

function renderApi(){
  const originInfo=$("#originInfo");

  if(originInfo){
    if(window.location.protocol==="file:"){
      originInfo.className="notice error";
      originInfo.innerHTML="<strong>Frontend kører som file://</strong><br>Det kan blokere fetch til API'et. Placér HTML-filen i ASP.NET-projektets <code>wwwroot</code> og åbn den via backend.";
    }else{
      originInfo.className="notice ok";
      originInfo.innerHTML="<strong>Frontend origin:</strong> "+escapeHtml(window.location.origin)+"<br><strong>Samme-origin endpoint:</strong> "+escapeHtml(window.location.origin+API_PATH+"/id/{userId}");
    }
  }

  $("#jsonBox").textContent=state.lastRawResponse?JSON.stringify(state.lastRawResponse,null,2):"Ingen response hentet endnu.";
}
function showView(name){$$('.view').forEach(v=>v.classList.remove('active'));$$('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===name));$("#view-"+name)?.classList.add('active');if(name==='persons')renderPersons();if(name==='compare')renderCompare();if(name==='measurements')renderMeasurements();if(name==='api')renderApi();window.scrollTo({top:0,behavior:'smooth'})}
function toast(message,error=false){const t=$("#toast");t.textContent=message;t.className="toast show"+(error?" error":"");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.className="toast",3000)}

$$('.nav button').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
$("#fetchForm").addEventListener('submit',async e=>{e.preventDefault();try{const user=await fetchUser($("#userIdInput").value);toast(`Testperson ${user.testPersonNumber} hentet.`)}catch(err){$("#message").className='notice error';$("#message").textContent=err.message;toast(err.message,true)}});
$("#personFetchForm").addEventListener('submit',async e=>{e.preventDefault();try{const user=await fetchUser($("#personIdInput").value);$("#personIdInput").value='';renderPersons();toast(`Testperson ${user.testPersonNumber} tilføjet.`)}catch(err){toast(err.message,true)}});

renderEverything();

if(window.location.protocol==="file:"){
  $("#message").className="notice error";
  $("#message").innerHTML="<strong>Siden er åbnet direkte som en fil.</strong> Browseren kan blokere forbindelsen til jeres lokale HTTPS API. Placér HTML-filen i ASP.NET-projektets <code>wwwroot</code>, aktivér static files i Program.cs og åbn siden gennem https://localhost:7175.";
}

})();
