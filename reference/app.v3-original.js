const LANGS={en:["English","en-IN","simple English"],hi:["हिन्दी","hi-IN","Hindi (Devanagari script; simple everyday Hindi, Hinglish words are fine)"],mr:["मराठी","mr-IN","Marathi"],ta:["தமிழ்","ta-IN","Tamil"],te:["తెలుగు","te-IN","Telugu"],bn:["বাংলা","bn-IN","Bengali"]};
const DEMO="Doctor ne kaha: dawai khane ke baad leni hai, paani khoob peena hai, aur saat din baad dobara check-up ke liye aana hai.";
const S={scr:"splash",lang:"en",theme:"dark",slow:false,review:false,text:"",ans:"",title:"",points:[],status:{},spoken:"",fb:null,tries:0,busy:false,err:"",rec:false,sec:0,hist:[],q:"",files:[],saved:false,help:false,tr:false};
let sample=null,dict=null,recog=null,timer=null;const $=s=>document.querySelector(s);
const esc=t=>String(t??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
(async()=>{try{sample=await claude.use("sample")}catch(e){}try{dict=await claude.use("dictation")}catch(e){}})();
const orb=(s,x="")=>`<div class="orb ${x}" style="--s:${s}px"><svg viewBox="0 0 100 60"><path d="M22 30q9-14 18 0M60 30q9-14 18 0" stroke="#e8ecff" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M42 44q8 8 16 0" stroke="#e8ecff" stroke-width="4" fill="none" stroke-linecap="round"/></svg><i class="ring"></i></div>`;
const micOrb=(s,x="")=>`<div class="orb ${x}" style="--s:${s}px"><span style="font-size:${s/2.6}px">🎙️</span></div>`;
function speak(t){try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang=LANGS[S.lang][1];u.rate=S.slow?.7:.9;speechSynthesis.speak(u)}catch(e){}}
function stopAll(){try{speechSynthesis.cancel()}catch(e){}}
function listen(key){
  if(S.rec)return;const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  const add=t=>{S[key]=(S[key]?S[key]+" ":"")+t;const ta=$("#tx");if(ta)ta.value=S[key]};
  const viaDict=()=>{if(!dict){S.rec=false;S.err="Voice typing isn’t available here. Please type instead.";render();return}
    S.rec=true;try{dict.onFinal(({text})=>add(text));dict.onState(({state})=>{if(state==="idle"&&S.rec){S.rec=false;render()}});dict.start().catch(()=>{S.rec=false;S.err="Microphone permission was denied.";render()})}catch(e){S.rec=false}};
  if(!SR){viaDict();return}
  try{recog=new SR();recog.lang=LANGS[S.lang][1];recog.continuous=true;recog.interimResults=false;
    recog.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)add(e.results[i][0].transcript)};
    recog.onerror=e=>{S.rec=false;if(e.error==="not-allowed"||e.error==="service-not-allowed")viaDict();else render()};
    recog.onend=()=>{if(S.rec){S.rec=false;render()}};recog.start();S.rec=true}catch(e){viaDict()}
}
function stopMic(){S.rec=false;clearInterval(timer);try{recog&&recog.stop()}catch(e){}try{dict&&dict.stop()}catch(e){}}
function startTimer(){clearInterval(timer);S.sec=0;timer=setInterval(()=>{S.sec++;const t=$("#tm");if(t)t.textContent=String(Math.floor(S.sec/60)).padStart(2,"0")+":"+String(S.sec%60).padStart(2,"0")},1000)}
async function ask(p){if(!sample)throw new Error("AI isn’t available in this view. Open the published link while signed in to claude.ai.");
  const r=await sample(p,{cache:false});const m=r.text.replace(/```json|```/g,"").trim();return JSON.parse(m.slice(m.indexOf("{"),m.lastIndexOf("}")+1))}
const RULES=`You are SAMJH-CHECK, a gentle assistant for elderly, rural or low-literacy people in India. Never add advice, doses, or facts that are not in the ORIGINAL instructions. Only restate and check them. Use very simple words, short sentences, a kind tone. Never judge the person. Reply with JSON only, no markdown.`;
function go(s){stopAll();stopMic();S.scr=s;S.err="";render()}
function openSpeak(){S.text="";S.review=false;S.scr="listen";S.err="";render();listen("text");startTimer();render()}
function stopSpeak(){S.rec=false;stopMic();S.review=true;S.scr="type";S.err="";render()}
async function explain(){
  S.text=$("#tx")?$("#tx").value.trim():S.text;stopMic();
  if(S.text.length<8){S.err="Please speak or type the instructions you received.";render();return}
  S.busy=true;S.err="";render();
  try{const j=await ask(`${RULES}
Language for all text you write: ${LANGS[S.lang][2]}.
ORIGINAL instructions (may be mixed language or have speech-to-text errors): """${S.text}"""
Task: give a short "title", extract every key instruction (actions, deadlines, conditions, warnings) as separate points with a one-sentence simple version, and write "spoken": a warm 2-4 sentence simple explanation of all points, ending by asking the person to say back in their own words what they understood.
JSON: {"title":"...","points":[{"id":1,"original":"short paraphrase of the original point","simple":"simple version"}],"spoken":"..."}`);
    S.title=j.title;S.points=j.points;S.spoken=j.spoken;S.status={};S.points.forEach(p=>S.status[p.id]="pending");S.tries=0;S.fb=null;S.ans="";S.saved=false;S.tr=false;S.scr="explain"}
  catch(e){S.err="Sorry, something went wrong. "+(e.message||"")}
  S.busy=false;render();if(S.scr==="explain")speak(S.spoken)}
function startTeach(){S.ans="";S.scr="check";S.err="";stopAll();render()}
async function check(){
  S.ans=$("#tx")?$("#tx").value.trim():S.ans;stopMic();
  if(S.ans.length<3){S.err="Please say or type what you understood.";render();return}
  S.busy=true;S.err="";render();const open=S.points.filter(p=>S.status[p.id]!=="understood");
  try{const j=await ask(`${RULES}
Language for all text you write: ${LANGS[S.lang][2]}.
Points still to check: ${JSON.stringify(open.map(p=>({id:p.id,original:p.original,simple:p.simple})))}
The person said back (speech-to-text, may have errors; judge MEANING, not exact words): """${S.ans}"""
For each point decide "understood", "missed" (not mentioned) or "wrong" (mentioned incorrectly). For missed or wrong give "fix": a very simple re-explanation of ONLY that point, with an everyday example if helpful, never new advice. Write "spoken": a kind 2-3 sentence reply that first praises what they got right, then gently covers only the gaps, and asks for another try if gaps remain.
JSON: {"verdicts":[{"id":1,"status":"understood|missed|wrong","fix":"..."}],"spoken":"..."}`);
    j.verdicts.forEach(v=>{S.status[v.id]=v.status});S.fb=j;S.tries++;S.scr="result"}
  catch(e){S.err="Sorry, something went wrong. "+(e.message||"")}
  S.busy=false;render();if(S.scr==="result")speak(S.fb.spoken)}
const done=()=>S.points.filter(p=>S.status[p.id]==="understood").length;
const pct=()=>S.points.length?Math.round(done()/S.points.length*100):0;
const sumText=()=>S.points.map((p,i)=>(i+1)+". "+p.simple).join(" ");
function save(){if(S.saved)return;S.saved=true;S.hist.unshift({title:S.title||"Session",pct:pct(),ts:new Date().toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"}),points:JSON.parse(JSON.stringify(S.points)),status:{...S.status}})}
const hdr=(back,title,right="")=>`<div class="hd"><button class="ic" id="${back}" aria-label="Back">‹</button><b>${title}</b><span style="width:40px;text-align:right">${right}</span></div>`;
const err=()=>S.err?`<div class="err">${esc(S.err)}</div>`:"";
const busy=t=>`<p class="mute c"><span class="spin"></span>${t}</p>`;
const dotsFor=n=>`<div class="dots">${[0,1,2].map(i=>`<i style="${i===n?"background:var(--g1)":i===0&&n!==0?"background:var(--line)":""}"></i>`).join("")}</div>`;

function render(){
  document.documentElement.dataset.theme=S.theme;
  const s=$("#scr"),n=$("#nav"),sc=S.scr;let h="";
  const navOn=["home","history","learn","settings"].includes(sc);n.style.display=navOn?"flex":"none";
  if(navOn)n.innerHTML=[["home","🏠","Home"],["history","🕒","History"],["learn","📖","Learn"],["settings","⚙️","Settings"]].map(([k,i,l])=>`<button data-k="${k}" class="${sc===k?"on":""}"><span>${i}</span>${l}</button>`).join("");
  if(sc==="splash")h=`<div class="sp"></div><div class="c"><div class="logoS">S<b>✓</b></div><h1 style="font-size:34px;letter-spacing:2px;margin-top:8px">SAMJH-CHECK</h1><div class="mute" style="letter-spacing:2px;font-size:11px;margin-top:6px">— UNDERSTAND · VERIFY · PROCEED —</div></div><div class="sp"></div><div class="c mute">Your AI companion<br>for better understanding.</div>${dotsFor(0)}`;
  if(sc==="welcome")h=`<div class="sp"></div><div class="c" style="margin-top:30px">${orb(150,"pulse")}<h2 style="margin-top:28px;font-size:26px">Welcome to<br>SAMJH-CHECK!</h2><p class="mute">Understand complex content<br>in simple words.</p>${dotsFor(0)}</div><div class="sp"></div><button class="btn" id="gs">Get Started →</button><button class="btn ghost" style="margin-top:10px" id="gs2">Continue as Guest</button>`;
  if(sc==="home")h=`<div class="hd"><button class="ic" id="m">☰</button><div style="flex:1;padding-left:10px"><b style="font-size:20px">Hello, there!</b><div class="mute" style="font-size:12px">I’m your SAMJH-CHECK AI ✨</div></div><button class="ic" id="av" style="background:var(--card);border-radius:50%">👤</button></div>
    <div style="margin:10px 0 4px">${orb(120)}</div><div class="glass" style="margin:12px 0"><b>What would you like<br>to understand today?</b></div>
    <button class="row hi" id="o1"><span class="ri">🎙</span><span><b>Speak</b><small>Tap to talk</small></span><span class="ch">▮▮▮</span></button>
    <button class="row" id="o2"><span class="ri">📄</span><span><b>Upload Document</b><small>Text file, PDF, image, etc.</small></span><span class="ch">›</span></button>
    <button class="row" id="o3"><span class="ri">Tx</span><span><b>Type Instructions</b><small>Write what you want to know</small></span><span class="ch">›</span></button>
    <label class="row" style="margin-bottom:6px"><span class="ri">🌐</span><span style="flex:1"><small>Your preferred language</small><select id="lg" style="border:0;background:transparent;padding:0;font-weight:700;width:auto">${Object.entries(LANGS).map(([k,v])=>`<option value="${k}" ${k===S.lang?"selected":""}>${v[0]}</option>`).join("")}</select></span></label>
    ${err()}<button class="btn ghost" id="demo" style="margin-top:6px">Try a demo (doctor’s instructions)</button>`;
  if(sc==="listen")h=`${hdr("back","Listening…")}<div class="c mute" style="margin:-6px 0 0">Speak clearly, I’m here to help!</div><div class="sp"></div>
    <div style="display:flex;align-items:center;justify-content:center;gap:8px"><div class="bars ${S.rec?"on":""}">${Array.from({length:8},(_,i)=>`<i style="animation-delay:${i*.1}s"></i>`).join("")}</div>${micOrb(140,S.rec?"pulse":"")}<div class="bars ${S.rec?"on":""}">${Array.from({length:8},(_,i)=>`<i style="animation-delay:${i*.1}s"></i>`).join("")}</div></div>
    <div class="c" style="margin-top:20px;font-size:20px" id="tm">00:00</div>${err()}<div class="sp"></div>
    <button class="btn ghost" id="stop">▣ &nbsp;Tap to stop</button>`;
  if(sc==="type")h=`${hdr("back",S.review?"Check What I Heard":"Type Instructions")}<p class="c mute">${S.review?"Fix any mistakes, then submit.":"Ask anything or paste your content here."}</p>
    <textarea id="tx" maxlength="2000" placeholder="E.g. Explain this topic in simple words...">${esc(S.text)}</textarea><div class="mute" style="text-align:right;margin:4px 0 12px" id="cnt">${S.text.length}/2000</div>${err()}
    ${S.busy?busy("Understanding the instructions…"):`<button class="btn" id="sub">Submit →</button>${S.review?`<button class="btn ghost" style="margin-top:10px" id="again">🎙 Speak again</button>`:""}`}`;
  if(sc==="upload")h=`${hdr("back","Upload Document")}<p class="c mute">Add a text file to get started.</p>
    <div class="drop" id="dz"><div style="font-size:40px">☁️</div><div style="margin-top:6px">Tap to upload<br><span class="mute">or drag &amp; drop</span></div></div><input type="file" id="fi" accept=".txt,.md,.csv,.pdf,.png,.jpg,.jpeg,.docx" hidden>
    <p class="mute c" style="margin:8px 0 14px">Supported: PDF, JPG, PNG, DOCX, TXT</p>
    <b>Recent Files</b><div style="margin:8px 0">${S.files.length?S.files.map((f,i)=>`<div class="row"><span class="ri">📄</span><span style="flex:1"><b>${esc(f.name)}</b><small>${(f.size/1024).toFixed(1)} KB</small></span><button data-del="${i}" aria-label="Remove">🗑</button></div>`).join(""):`<div class="mute">No files yet.</div>`}</div>${err()}
    ${S.busy?busy("Reading the file…"):`<button class="btn" id="an" ${S.files.length?"":"disabled"}>Upload &amp; Analyze →</button>`}`;
  if(sc==="explain")h=`<div class="hd"><button class="ic" id="back">‹</button><span><button class="ic" id="sp">🔊</button><button class="ic" id="tr0">🌐</button></span></div>
    <div><span class="tag">Simple Explanation</span></div>
    <div class="glass" style="margin:12px 0"><div style="display:flex;gap:12px"><div style="flex:none;margin-top:4px">${orb(54)}</div><div><b>${esc(S.title)}</b><p style="margin:6px 0 0;font-size:15px">${esc(S.spoken)}</p></div></div>
    <b style="display:block;margin:14px 0 4px">Key Points:</b>${S.points.map(p=>`<div class="kp"><u>✔</u><span>${esc(p.simple)}</span></div>`).join("")}</div>
    ${S.tr?`<div class="glass" style="margin-bottom:10px"><div class="mute" style="margin-bottom:6px">Explain in:</div><select id="trs">${Object.entries(LANGS).map(([k,v])=>`<option value="${k}" ${k===S.lang?"selected":""}>${v[0]}</option>`).join("")}</select></div>`:""}${err()}<div class="sp"></div>
    <button class="btn ghost" id="la" style="margin-bottom:10px">▶ Listen Again</button>
    ${S.busy?busy("Translating…"):`<div style="display:flex;gap:10px"><button class="btn ghost" id="tr" style="flex:1">文A Translate</button><button class="btn" id="cmu" style="flex:1.6">Check My Understanding</button></div>`}`;
  if(sc==="check")h=`<div class="hd"><button class="ic" id="back">‹</button><div style="flex:1;padding:0 12px"><div class="bar"><i style="width:${Math.min(100,(S.tries+1)/3*100)}%"></i></div></div><span class="mute">${Math.min(S.tries+1,3)}/3</span></div>
    <div class="glass c" style="margin-top:8px"><div style="font-size:34px">❓</div><b>${S.tries?"Try once more. Tell me again in your own words.":"Now tell me what you understood, in your own words."}</b></div>
    <div class="c" style="margin:14px 0 8px"><button id="mc" aria-label="Speak" style="background:none">${micOrb(96,S.rec?"pulse":"")}</button><div class="mute">${S.rec?"Listening… tap to stop":"Tap the mic to speak"}</div></div>
    <textarea id="tx" style="min-height:100px" placeholder="…or type what you understood">${esc(S.ans)}</textarea>${err()}<div class="sp"></div>
    ${S.busy?busy("Checking what you understood…"):`<button class="btn" id="sa" style="margin-top:12px">Submit Answer →</button>`}`;
  if(sc==="result"){const left=S.points.length-done(),p=pct(),circ=2*Math.PI*70;
    h=`<div class="hd"><button class="ic" id="back">‹</button><b>Results</b><span style="width:40px"></span></div>
    <div class="ring2">${p>=80?`<div style="inset:-30px 0 auto 0;height:30px;font-size:26px;align-items:end">👑</div>`:""}<svg width="170" height="170"><circle cx="85" cy="85" r="70" stroke="var(--line)" stroke-width="10" fill="none"/><circle cx="85" cy="85" r="70" stroke="url(#gg)" stroke-width="10" fill="none" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${circ*(1-p/100)}"/><defs><linearGradient id="gg"><stop offset="0" stop-color="#b58cff"/><stop offset="1" stop-color="#5fa8ff"/></linearGradient></defs></svg><div><span><b style="font-size:38px">${p}%</b><br><span class="mute" style="font-size:12px">Understanding Score</span></span></div></div>
    <div class="glass" style="margin:14px 0"><div style="display:flex;justify-content:space-between;padding:6px 0"><span>✅ Correct Answers</span><b>${done()}/${S.points.length}</b></div><div style="display:flex;justify-content:space-between;padding:6px 0"><span>⚠️ Topics to Review</span><b>${left}</b></div></div>
    ${left?S.points.filter(q=>S.status[q.id]!=="understood").map(q=>{const v=S.fb.verdicts.find(x=>x.id===q.id);return `<div class="glass kp ${S.status[q.id]}" style="margin-bottom:8px;display:block"><b>${esc(q.simple)}</b><div class="mute" style="margin-top:4px">💡 ${esc(v?v.fix:"")}</div></div>`}).join(""):""}
    <div class="c" style="margin:8px 0 14px"><b style="font-size:20px">${left?"Almost there!":"Great job!"}</b><div class="mute">${left?"Let’s go over the missed points.":"You’ve understood well!"}</div></div><div class="sp"></div>
    <div style="display:flex;gap:10px"><button class="btn" id="learn" style="flex:1">↻ ${left?"Try Again":"Learn Again"}</button><button class="btn ghost" id="listen" style="flex:1">▶ Listen Again</button></div>
    <button class="btn ghost" style="margin-top:10px" id="cl">View my checklist</button>`}
  if(sc==="checklist")h=`${hdr("back","My Checklist")}<div class="c mute" style="margin-bottom:6px">Tick each one when it is done</div>
    ${S.points.map(p=>`<label class="chk"><input type="checkbox"><div>${esc(p.simple)}${S.status[p.id]!=="understood"?`<div class="mute">⚠ Still unclear. Please ask the staff again.</div>`:""}</div></label>`).join("")}<div class="sp"></div>
    <button class="btn" style="margin-top:14px" id="sum">🔊 Play my voice summary</button>`;
  if(sc==="history"){const L=S.hist.filter(x=>x.title.toLowerCase().includes(S.q.toLowerCase()));
    h=`<div class="hd"><b style="font-size:20px;margin:0 auto">History</b></div><input id="q" class="row" style="color:var(--ink);font:inherit;outline:0" placeholder="🔍  Search your history..." value="${esc(S.q)}">
    ${L.length?L.map((x,i)=>`<button class="row" data-h="${S.hist.indexOf(x)}"><span class="ri">📘</span><span style="flex:1"><b>${esc(x.title)}</b><small>${x.ts} · Score: ${x.pct}%</small></span><span class="ch">›</span></button>`).join(""):`<div class="mute c" style="margin-top:50px">${S.hist.length?"No matches.":"Nothing here yet. Finished sessions will appear here."}</div>`}`}
  if(sc==="learn")h=`<div class="hd"><b style="font-size:20px;margin:0 auto">Learn</b></div><div class="c" style="margin:8px 0">${orb(90)}</div><div class="glass c"><b>Hear → Understand → Explain → Verify → Improve</b></div>
    ${[["🎙","Tell me","Speak or type the instructions you received."],["💬","I explain","I say it in simple words, in your language."],["🗣","You explain","Say it back in your own words."],["✅","I check","I find what you missed and explain only that."]].map(r=>`<div class="row" style="margin-top:9px"><span class="ri">${r[0]}</span><span><b>${r[1]}</b><small>${r[2]}</small></span></div>`).join("")}
    <p class="mute c" style="margin-top:10px">SAMJH-CHECK only repeats and checks what you give it. It never adds medical or financial advice.</p>`;
  if(sc==="settings")h=`<div class="c" style="margin-top:6px"><div class="orb" style="--s:78px"><span style="font-size:36px">👤</span></div><div style="position:relative;top:-14px;font-size:20px">👑</div><b>SAMJH-CHECK User</b><div class="mute">Learn · Grow · Achieve</div></div>
    <div class="glass" style="padding:2px 6px;margin-top:10px"><label class="set"><span>🌐</span>Language Preference<em><select id="lg" style="border:0;background:transparent;padding:0;width:auto;color:var(--mute)">${Object.entries(LANGS).map(([k,v])=>`<option value="${k}" ${k===S.lang?"selected":""}>${v[0]}</option>`).join("")}</select></em></label>
    <button class="set" id="th"><span>🌓</span>Appearance<em>${S.theme==="dark"?"Dark Mode":"Light Mode"} ›</em></button>
    <button class="set" id="vs"><span>🎙</span>Voice Settings<em>${S.slow?"Slow voice":"Normal voice"} ›</em></button>
    <button class="set" id="pd"><span>🔒</span>Privacy &amp; Data<em>Clear history ›</em></button>
    <button class="set" id="hp" style="border:0"><span>❔</span>Help &amp; Support<em>›</em></button></div>
    ${S.help?`<p class="mute" style="margin-top:10px">Tap the mic and say the instructions you received. Fix any mistakes in the text, then I explain them simply. Your history stays only in this visit.</p>`:""}`;
  s.innerHTML=h;
  const on=(id,f)=>{const e=$("#"+id);if(e)e.onclick=f};
  document.querySelectorAll("nav button").forEach(b=>b.onclick=()=>go(b.dataset.k));
  document.querySelectorAll("#lg").forEach(e=>e.onchange=()=>{S.lang=e.value});
  on("gs",()=>go("home"));on("gs2",()=>go("home"));on("m",()=>go("settings"));on("av",()=>go("settings"));
  on("back",()=>go(sc==="listen"||sc==="type"||sc==="upload"||sc==="explain"?"home":sc==="check"?"explain":sc==="result"?"explain":S.hist.length?"history":"home"));
  on("o1",openSpeak);on("o2",()=>go("upload"));on("o3",()=>{S.text="";S.review=false;go("type")});
  on("demo",()=>{S.lang="hi";S.text=DEMO;S.review=true;go("type")});
  on("stop",stopSpeak);on("again",()=>{S.text=$("#tx").value;openSpeak()});
  const tx=$("#tx");if(tx&&sc==="type")tx.oninput=()=>{$("#cnt").textContent=tx.value.length+"/2000"};
  on("sub",explain);
  on("dz",()=>$("#fi").click());
  const fi=$("#fi");if(fi)fi.onchange=()=>{const f=fi.files[0];if(f){S.files.unshift(f);render()}};
  document.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{S.files.splice(+b.dataset.del,1);render()});
  on("an",async()=>{const f=S.files[0];if(!/\.(txt|md|csv)$/i.test(f.name)){S.err="Reading PDFs, images and Word files isn’t in this prototype yet. Please use a text file, or type or speak the instructions.";render();return}
    S.busy=true;S.err="";render();try{S.text=(await f.text()).slice(0,2000)}catch(e){}S.busy=false;S.review=true;go("type")});
  on("sp",()=>speak(S.spoken));on("la",()=>speak(S.spoken));on("cmu",startTeach);
  on("tr0",()=>{S.tr=!S.tr;render()});on("tr",()=>{S.tr=true;render()});
  const ts=$("#trs");if(ts)ts.onchange=()=>{S.lang=ts.value;explain()};
  on("mc",()=>{if(S.rec){stopMic();render()}else{S.ans=$("#tx").value;listen("ans");render()}});
  on("sa",check);
  on("learn",()=>{if(pct()===100){S.scr="explain";render();speak(S.spoken)}else startTeach()});on("listen",()=>speak(S.fb.spoken));
  on("cl",()=>{save();go("checklist")});on("sum",()=>speak(sumText()));
  const q=$("#q");if(q)q.oninput=()=>{S.q=q.value;const p=q.selectionStart;render();const q2=$("#q");q2.focus();q2.setSelectionRange(p,p)};
  document.querySelectorAll("[data-h]").forEach(b=>b.onclick=()=>{const x=S.hist[+b.dataset.h];S.points=x.points;S.status=x.status;S.title=x.title;S.saved=true;go("checklist")});
  on("th",()=>{S.theme=S.theme==="dark"?"light":"dark";render()});on("vs",()=>{S.slow=!S.slow;render()});
  on("pd",()=>{S.hist=[];render()});on("hp",()=>{S.help=!S.help;render()});
}
render();setTimeout(()=>{if(S.scr==="splash")go("welcome")},2400);
