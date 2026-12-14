let importType = "appstate";
let outputValue = null;
const $ = id => document.getElementById(id);
async function api(url, options={}) {
  const response = await fetch(url, { cache:"no-store", ...options, headers:{ "Content-Type":"application/json", ...(options.headers||{}) } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}
function showError(message) { $("error").textContent = message || ""; }
function setConnected(data) {
  $("importCard").classList.toggle("hidden", data.connected);
  $("sessionCard").classList.toggle("hidden", !data.connected);
  $("state").textContent = data.connected ? "Connected" : "Not connected";
  $("state").classList.toggle("good", data.connected);
  if (data.connected) $("userID").textContent = data.userID || "Verified";
}
async function refresh() { try { setConnected(await api("/api/status")); } catch(e) { showError(e.message); } }
document.querySelectorAll(".tab").forEach(btn => btn.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(x => x.classList.remove("active"));
  btn.classList.add("active"); importType = btn.dataset.type;
  $("sessionInput").placeholder = importType === "appstate" ? "Paste FBState JSON array here..." : "Paste Cookie Header: c_user=...; xs=...";
}));
$("importBtn").addEventListener("click", async () => {
  showError(""); const btn = $("importBtn"); btn.disabled = true; btn.textContent = "Validating…";
  try { const result = await api("/api/import", { method:"POST", body:JSON.stringify({type:importType,value:$("sessionInput").value}) }); $("sessionInput").value=""; setConnected({connected:true,userID:result.userID}); }
  catch(e) { showError(e.message); }
  finally { btn.disabled=false; btn.textContent="Import & validate session"; }
});
async function loadOutput(type) {
  try { const data = await api("/api/export?type="+type); outputValue=data.value; $("output").textContent=typeof data.value==="string"?data.value:JSON.stringify(data.value,null,2); $("output").classList.remove("hidden"); }
  catch(e) { showError(e.message); }
}
$("cookieBtn").addEventListener("click",()=>loadOutput("cookie"));
$("stateBtn").addEventListener("click",()=>loadOutput("appstate"));
$("copyBtn").addEventListener("click",async()=>{if(outputValue===null)return;await navigator.clipboard.writeText(typeof outputValue==="string"?outputValue:JSON.stringify(outputValue,null,2));$("copyBtn").textContent="Copied";setTimeout(()=> $("copyBtn").textContent="Copy output",1200);});
$("downloadBtn").addEventListener("click",()=>{if(outputValue===null)return;const blob=new Blob([JSON.stringify(outputValue,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="hoonfca-session-export.json";a.click();URL.revokeObjectURL(a.href);});
$("clearBtn").addEventListener("click",async()=>{if(!confirm("Clear the active session from memory?"))return;await api("/api/clear",{method:"POST",body:"{}"});outputValue=null;$("output").textContent="";$("output").classList.add("hidden");await refresh();});
refresh();
