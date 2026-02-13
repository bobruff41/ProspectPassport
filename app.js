// Prospect Passport MVP (offline-first recruiting tracker)

const STORAGE_KEY = "prospect_passport_v1";

const el = (id) => document.getElementById(id);

// Sidebar
const appMain = el("appMain");
const toggleSidebarBtn = el("toggleSidebar");

// Top actions
const newProspectBtn = el("newProspect");
const exportPdfBtn = el("exportPdf");
const exportJsonBtn = el("exportJson");
const importJsonBtn = el("importJson");
const importJsonPicker = el("importJsonPicker");

// Filters/search
const searchEl = el("search");
const filterYearEl = el("filterYear");
const filterPosEl = el("filterPos");
const filterPriorityEl = el("filterPriority");
const filterStatusEl = el("filterStatus");
const clearFiltersBtn = el("clearFilters");

// Quick lists
const quickDueBtn = el("quickDue");
const quickNoFilmBtn = el("quickNoFilm");
const quickNoGpaBtn = el("quickNoGpa");
const quickTopBtn = el("quickTop");

// Table
const rowsEl = el("rows");
const countEl = el("count");

// Status
const statusEl = el("status");

// Drawer
const drawer = el("drawer");
const drawerBackdrop = el("drawerBackdrop");
const drawerTitle = el("drawerTitle");
const drawerSub = el("drawerSub");
const closeDrawerBtn = el("closeDrawer");
const deleteProspectBtn = el("deleteProspect");
const saveProspectBtn = el("saveProspect");

// Form fields
const fName = el("fName");
const fYear = el("fYear");
const fPos = el("fPos");
const fSchool = el("fSchool");
const fHeight = el("fHeight");
const fWeight = el("fWeight");
const fGpa = el("fGpa");
const fTest = el("fTest");

const fPhone = el("fPhone");
const fEmail = el("fEmail");
const fGuardian = el("fGuardian");
const fGuardianPhone = el("fGuardianPhone");

const fPriority = el("fPriority");
const fStatus = el("fStatus");
const fTags = el("fTags");
const fNextDate = el("fNextDate");

const fHudl = el("fHudl");
const fHighlight = el("fHighlight");
const fNotes = el("fNotes");

// App state
let state = {
  prospects: [],
  ui: {
    sidebarHidden: false
  }
};

let currentId = null;

// ---------- Helpers ----------
function nowISODate(){
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth()+1).padStart(2,"0");
  const day = String(d.getDate()).padStart(2,"0");
  return `${y}-${m}-${day}`;
}

function escapeHtml(s){
  return String(s ?? "")
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;");
}

function normalizeTags(raw){
  return String(raw || "")
    .split(",")
    .map(t => t.trim())
    .filter(Boolean);
}

function toast(msg){
  statusEl.textContent = msg;
  setTimeout(updateStatus, 1400);
}

function updateStatus(){
  statusEl.textContent = navigator.onLine ? "Online (cached for offline)" : "Offline (running from cache)";
}

// ---------- Storage ----------
function load(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw){
    // seed 1 example
    state.prospects = [
      {
        id: crypto.randomUUID(),
        name: "Example Player",
        year: "2027",
        pos: "WR",
        school: "Liberty HS",
        height: "6'1",
        weight: "185",
        gpa: "3.4",
        test: "ACT 22",
        phone: "",
        email: "",
        guardian: "",
        guardianPhone: "",
        priority: "A",
        status: "Watch",
        tags: ["speed","press"],
        nextDate: "",
        hudl: "",
        highlight: "",
        notes: "Add strengths, fit notes, who to send to.",
        createdAt: Date.now(),
        updatedAt: Date.now()
      }
    ];
    save();
    return;
  }
  try{
    state = JSON.parse(raw);
    state.prospects ||= [];
    state.ui ||= { sidebarHidden:false };
  }catch{
    state = { prospects: [], ui:{sidebarHidden:false} };
  }
}

function save(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ---------- Sidebar toggle (iPad-safe) ----------
function applySidebarHidden(hidden){
  appMain.classList.toggle("sidebarHidden", hidden);
  toggleSidebarBtn.textContent = hidden ? "Show Panel" : "Hide Panel";
}

function toggleSidebar(){
  state.ui.sidebarHidden = !state.ui.sidebarHidden;
  save();
  applySidebarHidden(state.ui.sidebarHidden);
}

toggleSidebarBtn.addEventListener("click", (e)=>{ e.preventDefault(); toggleSidebar(); });
toggleSidebarBtn.addEventListener("touchend", (e)=>{ e.preventDefault(); toggleSidebar(); }, { passive:false });

// ---------- Filters ----------
function yearsInData(){
  const ys = new Set(state.prospects.map(p => (p.year||"").trim()).filter(Boolean));
  const arr = Array.from(ys);
  arr.sort((a,b)=> Number(a)-Number(b));
  return arr;
}

function refreshYearFilter(){
  const keep = filterYearEl.value;
  filterYearEl.innerHTML = `<option value="">All</option>`;
  for (const y of yearsInData()){
    const opt = document.createElement("option");
    opt.value = y;
    opt.textContent = y;
    filterYearEl.appendChild(opt);
  }
  filterYearEl.value = keep;
}

function passesFilters(p){
  const q = (searchEl.value || "").trim().toLowerCase();
  const fy = filterYearEl.value;
  const fp = filterPosEl.value;
  const fpri = filterPriorityEl.value;
  const fst = filterStatusEl.value;

  if (fy && String(p.year||"") !== fy) return false;
  if (fp && String(p.pos||"").toUpperCase() !== fp.toUpperCase()) return false;
  if (fpri && String(p.priority||"") !== fpri) return false;
  if (fst && String(p.status||"") !== fst) return false;

  if (q){
    const hay = [
      p.name, p.school, p.pos, p.year,
      p.priority, p.status,
      (p.tags||[]).join(" "),
      p.hudl, p.highlight,
      p.notes
    ].join(" ").toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

function sortDefault(a,b){
  // Priority A->B->C, then year, then name
  const pri = {A:0,B:1,C:2};
  const pa = pri[a.priority] ?? 9;
  const pb = pri[b.priority] ?? 9;
  if (pa !== pb) return pa - pb;

  const ya = Number(a.year||9999);
  const yb = Number(b.year||9999);
  if (ya !== yb) return ya - yb;

  return String(a.name||"").localeCompare(String(b.name||""));
}

// ---------- Render ----------
function formatNext(p){
  if (!p.nextDate) return "";
  return p.nextDate;
}

function render(){
  refreshYearFilter();

  const filtered = state.prospects.filter(passesFilters).sort(sortDefault);
  countEl.textContent = String(filtered.length);

  rowsEl.innerHTML = "";
  for (const p of filtered){
    const tr = document.createElement("tr");

    const links = [];
    if (p.hudl) links.push(`<a class="linkBtn" href="${escapeHtml(p.hudl)}" target="_blank" rel="noreferrer">Hudl</a>`);
    if (p.highlight) links.push(`<a class="linkBtn" href="${escapeHtml(p.highlight)}" target="_blank" rel="noreferrer">Highlights</a>`);

    tr.innerHTML = `
      <td>
        <div style="font-weight:1000">${escapeHtml(p.name || "Unnamed")}</div>
        <small>${escapeHtml((p.tags||[]).slice(0,3).join(", "))}${(p.tags||[]).length>3 ? "…" : ""}</small>
      </td>
      <td>${escapeHtml(p.year || "")}</td>
      <td>${escapeHtml((p.pos||"").toUpperCase())}</td>
      <td>${escapeHtml(p.school || "")}</td>
      <td><span class="pill ${escapeHtml(p.priority || "C")}">${escapeHtml(p.priority || "C")}</span></td>
      <td>${escapeHtml(p.status || "")}</td>
      <td>${escapeHtml(formatNext(p))}</td>
      <td>
        <div class="actions">
          ${links.join("")}
          <button class="linkBtn" data-open="${p.id}">Open</button>
        </div>
      </td>
    `;

    rowsEl.appendChild(tr);
  }

  // bind open
  rowsEl.querySelectorAll("[data-open]").forEach(btn=>{
    btn.addEventListener("click", ()=> openProspect(btn.getAttribute("data-open")));
    btn.addEventListener("touchend", (e)=>{ e.preventDefault(); openProspect(btn.getAttribute("data-open")); }, { passive:false });
  });
}

// ---------- Drawer ----------
function openDrawer(){
  drawer.classList.remove("hidden");
  drawerBackdrop.classList.remove("hidden");
}

function closeDrawer(){
  drawer.classList.add("hidden");
  drawerBackdrop.classList.add("hidden");
  currentId = null;
}

closeDrawerBtn.onclick = closeDrawer;
drawerBackdrop.onclick = closeDrawer;

function blankProspect(){
  return {
    id: crypto.randomUUID(),
    name: "",
    year: "",
    pos: "",
    school: "",
    height: "",
    weight: "",
    gpa: "",
    test: "",
    phone: "",
    email: "",
    guardian: "",
    guardianPhone: "",
    priority: "B",
    status: "Watch",
    tags: [],
    nextDate: "",
    hudl: "",
    highlight: "",
    notes: "",
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
}

function fillForm(p){
  drawerTitle.textContent = p.name ? p.name : "New Prospect";
  drawerSub.textContent = p.school ? p.school : "Prospect Card";

  fName.value = p.name || "";
  fYear.value = p.year || "";
  fPos.value = p.pos || "";
  fSchool.value = p.school || "";
  fHeight.value = p.height || "";
  fWeight.value = p.weight || "";
  fGpa.value = p.gpa || "";
  fTest.value = p.test || "";

  fPhone.value = p.phone || "";
  fEmail.value = p.email || "";
  fGuardian.value = p.guardian || "";
  fGuardianPhone.value = p.guardianPhone || "";

  fPriority.value = p.priority || "B";
  fStatus.value = p.status || "Watch";
  fTags.value = (p.tags || []).join(", ");
  fNextDate.value = p.nextDate || "";

  fHudl.value = p.hudl || "";
  fHighlight.value = p.highlight || "";
  fNotes.value = p.notes || "";
}

function readFormInto(p){
  p.name = (fName.value || "").trim();
  p.year = (fYear.value || "").trim();
  p.pos = (fPos.value || "").trim().toUpperCase();
  p.school = (fSchool.value || "").trim();
  p.height = (fHeight.value || "").trim();
  p.weight = (fWeight.value || "").trim();
  p.gpa = (fGpa.value || "").trim();
  p.test = (fTest.value || "").trim();

  p.phone = (fPhone.value || "").trim();
  p.email = (fEmail.value || "").trim();
  p.guardian = (fGuardian.value || "").trim();
  p.guardianPhone = (fGuardianPhone.value || "").trim();

  p.priority = fPriority.value;
  p.status = fStatus.value;
  p.tags = normalizeTags(fTags.value);
  p.nextDate = fNextDate.value || "";

  p.hudl = (fHudl.value || "").trim();
  p.highlight = (fHighlight.value || "").trim();
  p.notes = (fNotes.value || "").trim();

  p.updatedAt = Date.now();
}

function openProspect(id){
  const p = state.prospects.find(x => x.id === id);
  if (!p) return;
  currentId = id;
  fillForm(p);
  openDrawer();
}

newProspectBtn.onclick = ()=>{
  const p = blankProspect();
  state.prospects.unshift(p);
  currentId = p.id;
  save();
  fillForm(p);
  openDrawer();
  refreshYearFilter();
  render();
  toast("New prospect created.");
};

saveProspectBtn.onclick = ()=>{
  if (!currentId) return;
  const p = state.prospects.find(x => x.id === currentId);
  if (!p) return;
  readFormInto(p);
  save();
  fillForm(p);
  render();
  toast("Saved.");
};

deleteProspectBtn.onclick = ()=>{
  if (!currentId) return;
  const p = state.prospects.find(x => x.id === currentId);
  if (!p) return;
  const ok = confirm(`Delete "${p.name || "this prospect"}"?`);
  if (!ok) return;

  state.prospects = state.prospects.filter(x => x.id !== currentId);
  save();
  closeDrawer();
  render();
  toast("Deleted.");
};

// ---------- Quick lists ----------
function setQuickQuery(fn, message){
  // clears filters and sets search to target subset (by temporarily filtering)
  // We implement by setting a special flag in memory:
  quickMode = fn;
  toast(message);
  render();
}

let quickMode = null;

function passesFiltersWithQuick(p){
  if (!passesFilters(p)) return false;
  if (!quickMode) return true;
  return quickMode(p);
}

function renderWithQuick(){
  refreshYearFilter();
  const filtered = state.prospects.filter(passesFiltersWithQuick).sort(sortDefault);
  countEl.textContent = String(filtered.length);
  rowsEl.innerHTML = "";
  for (const p of filtered){
    const tr = document.createElement("tr");
    const links = [];
    if (p.hudl) links.push(`<a class="linkBtn" href="${escapeHtml(p.hudl)}" target="_blank" rel="noreferrer">Hudl</a>`);
    if (p.highlight) links.push(`<a class="linkBtn" href="${escapeHtml(p.highlight)}" target="_blank" rel="noreferrer">Highlights</a>`);

    tr.innerHTML = `
      <td>
        <div style="font-weight:1000">${escapeHtml(p.name || "Unnamed")}</div>
        <small>${escapeHtml((p.tags||[]).slice(0,3).join(", "))}${(p.tags||[]).length>3 ? "…" : ""}</small>
      </td>
      <td>${escapeHtml(p.year || "")}</td>
      <td>${escapeHtml((p.pos||"").toUpperCase())}</td>
      <td>${escapeHtml(p.school || "")}</td>
      <td><span class="pill ${escapeHtml(p.priority || "C")}">${escapeHtml(p.priority || "C")}</span></td>
      <td>${escapeHtml(p.status || "")}</td>
      <td>${escapeHtml(formatNext(p))}</td>
      <td>
        <div class="actions">
          ${links.join("")}
          <button class="linkBtn" data-open="${p.id}">Open</button>
        </div>
      </td>
    `;
    rowsEl.appendChild(tr);
  }
  rowsEl.querySelectorAll("[data-open]").forEach(btn=>{
    btn.addEventListener("click", ()=> openProspect(btn.getAttribute("data-open")));
    btn.addEventListener("touchend", (e)=>{ e.preventDefault(); openProspect(btn.getAttribute("data-open")); }, { passive:false });
  });
}

function render(){
  // swap to quick renderer if active
  if (quickMode) return renderWithQuick();

  refreshYearFilter();
  const filtered = state.prospects.filter(passesFilters).sort(sortDefault);
  countEl.textContent = String(filtered.length);
  rowsEl.innerHTML = "";
  for (const p of filtered){
    const tr = document.createElement("tr");
    const links = [];
    if (p.hudl) links.push(`<a class="linkBtn" href="${escapeHtml(p.hudl)}" target="_blank" rel="noreferrer">Hudl</a>`);
    if (p.highlight) links.push(`<a class="linkBtn" href="${escapeHtml(p.highlight)}" target="_blank" rel="noreferrer">Highlights</a>`);

    tr.innerHTML = `
      <td>
        <div style="font-weight:1000">${escapeHtml(p.name || "Unnamed")}</div>
        <small>${escapeHtml((p.tags||[]).slice(0,3).join(", "))}${(p.tags||[]).length>3 ? "…" : ""}</small>
      </td>
      <td>${escapeHtml(p.year || "")}</td>
      <td>${escapeHtml((p.pos||"").toUpperCase())}</td>
      <td>${escapeHtml(p.school || "")}</td>
      <td><span class="pill ${escapeHtml(p.priority || "C")}">${escapeHtml(p.priority || "C")}</span></td>
      <td>${escapeHtml(p.status || "")}</td>
      <td>${escapeHtml(formatNext(p))}</td>
      <td>
        <div class="actions">
          ${links.join("")}
          <button class="linkBtn" data-open="${p.id}">Open</button>
        </div>
      </td>
    `;
    rowsEl.appendChild(tr);
  }
  rowsEl.querySelectorAll("[data-open]").forEach(btn=>{
    btn.addEventListener("click", ()=> openProspect(btn.getAttribute("data-open")));
    btn.addEventListener("touchend", (e)=>{ e.preventDefault(); openProspect(btn.getAttribute("data-open")); }, { passive:false });
  });
}

quickDueBtn.onclick = ()=>{
  const today = nowISODate();
  quickMode = (p)=> !!p.nextDate && p.nextDate <= today;
  toast("Showing: Next actions due.");
  render();
};
quickNoFilmBtn.onclick = ()=>{
  quickMode = (p)=> !p.hudl && !p.highlight;
  toast("Showing: Missing film links.");
  render();
};
quickNoGpaBtn.onclick = ()=>{
  quickMode = (p)=> !String(p.gpa||"").trim();
  toast("Showing: Missing GPA.");
  render();
};
quickTopBtn.onclick = ()=>{
  quickMode = (p)=> (p.priority || "C") === "A";
  toast("Showing: Priority A.");
  render();
};

// ---------- Filters events ----------
function clearQuickMode(){
  if (quickMode){
    quickMode = null;
    toast("Quick list cleared.");
  }
}

[searchEl, filterYearEl, filterPosEl, filterPriorityEl, filterStatusEl].forEach(x=>{
  x.addEventListener("input", ()=>{ clearQuickMode(); render(); });
  x.addEventListener("change", ()=>{ clearQuickMode(); render(); });
});

clearFiltersBtn.onclick = ()=>{
  searchEl.value = "";
  filterYearEl.value = "";
  filterPosEl.value = "";
  filterPriorityEl.value = "";
  filterStatusEl.value = "";
  quickMode = null;
  render();
  toast("Filters cleared.");
};

// ---------- Export / Import ----------
exportJsonBtn.onclick = ()=>{
  const payload = JSON.stringify(state, null, 2);
  const blob = new Blob([payload], { type:"application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "prospect-passport-backup.json";
  a.click();
  URL.revokeObjectURL(url);
};

importJsonBtn.onclick = ()=> importJsonPicker.click();

importJsonPicker.addEventListener("change", async ()=>{
  const file = importJsonPicker.files?.[0];
  if (!file) return;

  try{
    const text = await file.text();
    const obj = JSON.parse(text);

    if (!obj || !Array.isArray(obj.prospects)) throw new Error("Invalid backup format.");

    // merge by id: prefer imported
    const map = new Map(state.prospects.map(p => [p.id, p]));
    for (const p of obj.prospects){
      if (!p.id) p.id = crypto.randomUUID();
      map.set(p.id, p);
    }
    state.prospects = Array.from(map.values());
    state.ui ||= { sidebarHidden:false };

    save();
    refreshYearFilter();
    render();
    toast("Imported successfully.");
  }catch(err){
    alert("Import failed: " + (err?.message || "Bad file"));
  }finally{
    importJsonPicker.value = "";
  }
});

// Export PDF (print dialog -> Save as PDF)
exportPdfBtn.onclick = ()=>{
  const filtered = (quickMode ? state.prospects.filter(passesFiltersWithQuick) : state.prospects.filter(passesFilters)).sort(sortDefault);
  const html = buildPrintHtml(filtered);
  const w = window.open("", "_blank");
  if (!w) return alert("Popup blocked. Allow popups for PDF export.");
  w.document.write(html);
  w.document.close();
  setTimeout(()=> w.print(), 500);
};

function buildPrintHtml(list){
  const today = new Date().toLocaleString();
  const rows = list.map(p=>`
    <tr>
      <td><strong>${escapeHtml(p.name||"")}</strong><div class="small">${escapeHtml(p.school||"")}</div></td>
      <td>${escapeHtml(p.year||"")}</td>
      <td>${escapeHtml((p.pos||"").toUpperCase())}</td>
      <td>${escapeHtml(p.height||"")} / ${escapeHtml(p.weight||"")}</td>
      <td>${escapeHtml(p.gpa||"")}</td>
      <td>${escapeHtml(p.priority||"")}</td>
      <td>${escapeHtml(p.status||"")}</td>
      <td>${escapeHtml(p.nextDate||"")}</td>
      <td>
        ${p.hudl ? `<div class="small">Hudl: ${escapeHtml(p.hudl)}</div>` : ""}
        ${p.highlight ? `<div class="small">Highlights: ${escapeHtml(p.highlight)}</div>` : ""}
        ${p.tags?.length ? `<div class="small">Tags: ${escapeHtml(p.tags.join(", "))}</div>` : ""}
      </td>
    </tr>
  `).join("");

  return `
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Prospect Passport Export</title>
  <style>
    body{ font-family: system-ui,-apple-system,Segoe UI,Roboto,Arial; margin:24px; color:#111; }
    h1{ margin:0 0 6px 0; font-size:20px; }
    .meta{ color:#444; font-weight:700; margin-bottom:14px; }
    table{ width:100%; border-collapse:collapse; }
    th,td{ border-bottom:1px solid #eee; padding:10px 8px; text-align:left; vertical-align:top; }
    th{ font-size:12px; color:#444; text-transform:uppercase; letter-spacing:0.4px; }
    .small{ font-size:12px; color:#555; font-weight:700; }
    @media print{ body{ margin:14mm; } tr{ break-inside:avoid; } }
  </style>
</head>
<body>
  <h1>Prospect Passport</h1>
  <div class="meta">Exported ${escapeHtml(today)} • Count: ${list.length}</div>
  <table>
    <thead>
      <tr>
        <th>Prospect</th><th>Year</th><th>Pos</th><th>Ht/Wt</th><th>GPA</th><th>Pri</th><th>Status</th><th>Next</th><th>Links/Tags</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>
  `;
}

// ---------- Service Worker “auto refresh” (iPad/PWA) ----------
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data && event.data.type === "SW_UPDATED") {
      const key = "pp_last_sw_version";
      const last = localStorage.getItem(key);
      if (last !== event.data.version) {
        localStorage.setItem(key, event.data.version);
        window.location.reload();
      }
    }
  });
}

// ---------- Init ----------
function init(){
  load();
  applySidebarHidden(!!state.ui.sidebarHidden);

  updateStatus();
  window.addEventListener("online", updateStatus);
  window.addEventListener("offline", updateStatus);

  render();
}

init();
