(function(){
"use strict";

/* ===================== API helpers ===================== */
async function api(method, path, body){
  let res;
  try{
    res = await fetch(path, {
      method,
      headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  }catch(e){
    throw new Error("Impossible de contacter le serveur local de Nexium Partners. Vérifiez que `python paperloom/app.py` est bien lancé.");
  }
  let data = null;
  try{ data = await res.json(); }catch(e){ /* no body */ }
  if(!res.ok){
    const msg = (data && data.detail) ? data.detail : ("Erreur serveur (" + res.status + ")");
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

/* ===================== App state ===================== */
let state = { credits: 0, documents: [], library: [] };
let editingDocId = null;
let compareSelection = [];
let researchToken = 0;

async function refreshState(){
  state = await api("GET", "/api/state");
}

/* ===================== Theme ===================== */
const THEME_KEY = "paperloom.theme";
function applyTheme(mode){
  const root = document.documentElement;
  if(mode === "light" || mode === "dark"){ root.setAttribute("data-theme", mode); }
  else{ root.removeAttribute("data-theme"); }
}
(function initTheme(){
  let saved = null;
  try{ saved = localStorage.getItem(THEME_KEY); }catch(e){}
  applyTheme(saved);
})();
document.getElementById("themeBtn").addEventListener("click", function(){
  let current = null;
  try{ current = localStorage.getItem(THEME_KEY); }catch(e){}
  const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const effectiveNow = current || (prefersDark ? "dark" : "light");
  const next = effectiveNow === "dark" ? "light" : "dark";
  try{ localStorage.setItem(THEME_KEY, next); }catch(e){}
  applyTheme(next);
});

/* ===================== Toasts ===================== */
function toast(msg){
  const stack = document.getElementById("toastStack");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(()=>{ el.style.opacity="0"; el.style.transition="opacity .25s"; setTimeout(()=>el.remove(), 260); }, 2600);
}
function errorToast(err){
  toast(err && err.message ? err.message : "Une erreur est survenue.");
}

/* ===================== Modal confirm ===================== */
function confirmModal(title, body, confirmLabel, onConfirm){
  const scrim = document.createElement("div");
  scrim.className = "modal-scrim";
  scrim.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true">
      <h3>${escapeHtml(title)}</h3>
      <div class="muted" style="font-size:13.5px; line-height:1.5;">${escapeHtml(body)}</div>
      <div class="row gap-10" style="justify-content:flex-end;">
        <button class="btn" data-x="cancel">Annuler</button>
        <button class="btn danger" data-x="ok">${escapeHtml(confirmLabel)}</button>
      </div>
    </div>`;
  document.body.appendChild(scrim);
  scrim.addEventListener("click", function(e){
    if(e.target === scrim){ scrim.remove(); return; }
    const act = e.target.closest("[data-x]");
    if(!act) return;
    if(act.dataset.x === "ok"){ onConfirm(); }
    scrim.remove();
  });
}

function escapeHtml(s){
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function fmtDate(ts){
  const d = new Date(ts);
  return d.toLocaleDateString("fr-FR", { day:"2-digit", month:"short", year:"numeric" });
}
function wordCount(text){
  const t = (text||"").trim();
  if(!t) return 0;
  return t.split(/\s+/).filter(Boolean).length;
}
function normalize(s){
  return (s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
}
function debounce(fn, ms){
  let t = null;
  return function(...args){
    clearTimeout(t);
    t = setTimeout(()=>fn.apply(this,args), ms);
  };
}

/* ===================== Scoring (display only; source of truth is the server for citations) ===================== */
function computeDocScore(doc){
  const wc = wordCount(doc.content);
  const linked = (doc.citations||[]).length;
  if(wc === 0) return 0;
  let s = Math.round(Math.min(70, wc/12) + linked*7.5);
  return Math.max(0, Math.min(100, s));
}
function scoreBand(score){
  if(score >= 75) return { label:"Solide", cls:"success" };
  if(score >= 45) return { label:"À renforcer", cls:"warning" };
  return { label:"Insuffisant", cls:"critical" };
}
function ringColor(cls){
  if(cls==="success") return "var(--success)";
  if(cls==="warning") return "var(--warning)";
  return "var(--critical)";
}
function scoreRing(score){
  const band = scoreBand(score);
  const r = 18, c = 2*Math.PI*r;
  const off = c * (1 - score/100);
  return `<div class="score-ring">
    <svg width="46" height="46" viewBox="0 0 46 46">
      <circle cx="23" cy="23" r="${r}" fill="none" stroke="var(--border)" stroke-width="5"/>
      <circle cx="23" cy="23" r="${r}" fill="none" stroke="${ringColor(band.cls)}" stroke-width="5"
        stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${off}"/>
    </svg>
    <span>${score}</span>
  </div>`;
}

/* ===================== Nav / routing ===================== */
const VIEW_TITLES = {
  dashboard:"Tableau de bord",
  documents:"Mes documents",
  editor:"Document",
  guided:"Document guidé",
  research:"Recherche académique",
  refarticles:"Articles de référence",
  keywords:"Mots-clés de recherche",
  litreview:"Revue de littérature IA",
  library:"Bibliothèque",
  consensus:"Baromètre de consensus",
  citations:"Vérificateur de citations",
  compare:"Comparateur de documents",
  audit:"Audit qualité",
  style:"Indicateurs de style",
  similarity:"Similarité (locale)",
  rewrite:"Réécriture",
  datalab:"Atelier de données"
};
const VALID_VIEWS = Object.keys(VIEW_TITLES);

function currentView(){
  const h = (location.hash || "").replace("#","");
  return VALID_VIEWS.includes(h) ? h : "dashboard";
}
function navigate(view){
  if(location.hash === "#"+view){ render(); }
  else{ location.hash = view; }
}
window.addEventListener("hashchange", render);

document.querySelectorAll(".nav-item[data-view]").forEach(btn=>{
  btn.addEventListener("click", ()=> navigate(btn.dataset.view));
});
document.querySelector('[data-action="new-doc"]').addEventListener("click", ()=>{
  editingDocId = null;
  navigate("editor");
});

/* Mobile sidebar */
const sidebar = document.getElementById("sidebar");
const scrim = document.getElementById("scrim");
document.getElementById("menuBtn").addEventListener("click", ()=>{
  sidebar.classList.add("open"); scrim.classList.add("show");
});
scrim.addEventListener("click", ()=>{
  sidebar.classList.remove("open"); scrim.classList.remove("show");
});
function closeMobileNav(){ sidebar.classList.remove("open"); scrim.classList.remove("show"); }

/* ===================== Top bar: credits / avatar / bell ===================== */
function refreshTopbar(){
  document.getElementById("creditsValue").textContent = state.credits;
  document.getElementById("bellDot").style.display = state.credits <= 3 ? "inline-block" : "none";
}
document.getElementById("creditsChip").addEventListener("click", ()=>{
  confirmModal(
    "Recharger les crédits (démo)",
    "Ceci est un compteur local de démonstration : aucun paiement réel n'est effectué. 20 crédits seront ajoutés.",
    "Ajouter 20 crédits",
    async ()=>{
      try{
        await api("POST", "/api/credits/recharge");
        await refreshState();
        refreshTopbar();
        render();
        toast("20 crédits ajoutés (démo)");
      }catch(e){ errorToast(e); }
    }
  );
});
document.getElementById("bellBtn").addEventListener("click", ()=>{
  if(state.credits <= 3) toast("Crédits faibles : il vous reste " + state.credits + ".");
  else toast("Aucune nouvelle notification.");
});
document.getElementById("avatarBtn").addEventListener("click", function(e){
  e.stopPropagation();
  let existing = document.getElementById("avatarMenu");
  if(existing){ existing.remove(); return; }
  const menu = document.createElement("div");
  menu.className = "menu-pop";
  menu.id = "avatarMenu";
  menu.innerHTML = `
    <button data-x="reset">Réinitialiser les données de démo</button>
    <button data-x="about">À propos de Nexium Partners</button>
  `;
  this.parentElement.appendChild(menu);
  menu.addEventListener("click", function(ev){
    const b = ev.target.closest("button");
    if(!b) return;
    if(b.dataset.x === "reset"){
      confirmModal("Réinitialiser les données", "Tous les documents, références et crédits seront remplacés par les données d'exemple d'origine. Vos documents actuels seront perdus.", "Réinitialiser", async ()=>{
        try{
          await api("POST", "/api/reset");
          await refreshState();
          refreshTopbar();
          navigate("dashboard");
          render();
          toast("Données réinitialisées.");
        }catch(e){ errorToast(e); }
      });
    } else if(b.dataset.x === "about"){
      toast("Nexium Partners — application locale avec recherche académique en direct (OpenAlex / Crossref).");
    }
    menu.remove();
  });
});
document.addEventListener("click", function(e){
  const menu = document.getElementById("avatarMenu");
  if(menu && !e.target.closest("#avatarMenu") && e.target.id !== "avatarBtn"){ menu.remove(); }
});

/* ===================== Renderers ===================== */
const root = document.getElementById("viewRoot");

function render(){
  closeMobileNav();
  const view = currentView();
  document.getElementById("viewTitle").textContent = VIEW_TITLES[view];
  document.querySelectorAll(".nav-item[data-view]").forEach(b=>{
    b.classList.toggle("active", b.dataset.view === view);
  });
  refreshTopbar();

  if(view === "dashboard") return renderDashboard();
  if(view === "documents") return renderDocuments();
  if(view === "editor") return renderEditor();
  if(view === "research") return renderResearch();
  if(view === "library") return renderLibrary();
  if(view === "citations") return renderCitations();
  if(view === "compare") return renderCompare();
  if(view === "guided") return renderGuided();
  if(view === "refarticles") return renderRefArticles();
  if(view === "keywords") return renderKeywords();
  if(view === "litreview") return renderLitReviewAI();
  if(view === "consensus") return renderConsensus();
  if(view === "audit") return renderAudit();
  if(view === "style") return renderStyleIndicators();
  if(view === "similarity") return renderSimilarity();
  if(view === "rewrite") return renderRewrite();
  if(view === "datalab") return renderDatalab();
}

/* ---- Disclaimer banner (shared) ---- */
function disclaimerBanner(text){
  return `<div class="card pad" style="border-color: var(--warning); background: var(--warning-soft);">
    <div class="row gap-10" style="align-items:flex-start;">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" style="flex:none; margin-top:1px;"><circle cx="12" cy="12" r="9" stroke="var(--warning)" stroke-width="1.8"/><path d="M12 8v5M12 16v.1" stroke="var(--warning)" stroke-width="2" stroke-linecap="round"/></svg>
      <div style="font-size:12.5px; line-height:1.5; color:var(--ink);">${escapeHtml(text)}</div>
    </div>
  </div>`;
}

/* ---- Dashboard ---- */
function renderDashboard(){
  const docs = [...state.documents].sort((a,b)=>b.updatedAt-a.updatedAt);
  const verifiedCount = state.library.filter(l=>l.verified).length;
  const avgScore = docs.length ? Math.round(docs.reduce((s,d)=>s+computeDocScore(d),0)/docs.length) : null;

  root.innerHTML = `
    <div>
      <h1 style="font-size:24px; margin:0 0 4px;">Tableau de bord</h1>
      <div class="muted" style="font-size:14px;">Bonjour 👋 — voici le résumé de votre activité.</div>
    </div>

    <div class="stat-grid">
      <div class="card stat-card">
        <div class="stat-top"><div class="stat-icon">${iconDoc()}</div></div>
        <div class="stat-value num">${docs.length}</div>
        <div class="stat-label">Documents</div>
      </div>
      <div class="card stat-card">
        <div class="stat-top"><div class="stat-icon">${iconCheck()}</div></div>
        <div class="stat-value num">${verifiedCount}</div>
        <div class="stat-label">Citations vérifiées</div>
        <div class="stat-sub">sur ${state.library.length} dans la bibliothèque</div>
      </div>
      <div class="card stat-card">
        <div class="stat-top"><div class="stat-icon">${iconChart()}</div></div>
        <div class="stat-value num">${avgScore===null ? "—" : avgScore}</div>
        <div class="stat-label">Score moyen</div>
      </div>
      <div class="card stat-card">
        <div class="stat-top"><div class="stat-icon">${iconCoin()}</div></div>
        <div class="stat-value num">${state.credits}</div>
        <div class="stat-label">Crédits restants</div>
        <button class="btn" style="margin-top:4px;" id="rechargeBtn2">Recharger (démo)</button>
      </div>
    </div>

    <div class="card pad">
      <div class="section-head" style="margin-bottom:14px;">
        <h2>Documents récents</h2>
        <div class="row gap-10">
          <div class="search-box" style="width:220px;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.8"/><path d="M21 21l-4.5-4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
            <input class="input" id="dashSearch" placeholder="Rechercher un document…">
          </div>
          <button class="btn primary" id="dashNewDoc">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
            Nouveau document
          </button>
        </div>
      </div>
      <div id="dashDocList"></div>
    </div>
  `;

  document.getElementById("rechargeBtn2").addEventListener("click", ()=> document.getElementById("creditsChip").click());
  document.getElementById("dashNewDoc").addEventListener("click", ()=>{ editingDocId=null; navigate("editor"); });

  function paintList(filter){
    const q = normalize(filter||"");
    const filtered = q ? docs.filter(d=>normalize(d.title).includes(q)) : docs;
    const holder = document.getElementById("dashDocList");
    if(!docs.length){
      holder.innerHTML = emptyStateHtml("Aucun document pour le moment", "Créez votre premier document pour commencer à suivre vos citations et votre score.", "Créer votre premier document", "newDocEmpty");
      bindEmptyCta("newDocEmpty");
      return;
    }
    if(!filtered.length){
      holder.innerHTML = `<div class="muted" style="padding:24px 0; text-align:center;">Aucun document ne correspond à « ${escapeHtml(filter)} ».</div>`;
      return;
    }
    holder.innerHTML = `<div class="doc-grid">${filtered.map(docCardHtml).join("")}</div>`;
    bindDocCards(holder);
  }
  paintList("");
  document.getElementById("dashSearch").addEventListener("input", e=> paintList(e.target.value));
}

function iconDoc(){ return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M7 3h7l4 4v14H7z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`; }
function iconCheck(){ return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>`; }
function iconChart(){ return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><path d="M5 20V8M12 20V4M19 20v-6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`; }
function iconCoin(){ return `<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8"/></svg>`; }

function emptyStateHtml(title, body, cta, ctaId){
  return `<div class="empty-state">
    <svg class="empty-icon" width="44" height="44" viewBox="0 0 24 24" fill="none"><path d="M7 3h7l4 4v14H7z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
    <div>
      <div style="font-weight:600; font-size:15px; margin-bottom:4px;">${escapeHtml(title)}</div>
      <div class="muted" style="font-size:13.5px; max-width:360px;">${escapeHtml(body)}</div>
    </div>
    <button class="btn primary" id="${ctaId}">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
      ${escapeHtml(cta)}
    </button>
  </div>`;
}
function bindEmptyCta(id){
  const el = document.getElementById(id);
  if(el) el.addEventListener("click", ()=>{ editingDocId=null; navigate("editor"); });
}

function docCardHtml(d){
  const score = computeDocScore(d);
  const band = scoreBand(score);
  const snippet = (d.content||"").slice(0,120).replace(/\n/g," ");
  return `<div class="card doc-card" data-doc="${d.id}">
    <div class="doc-card-top">
      <div class="doc-title">${escapeHtml(d.title || "Sans titre")}</div>
      <span class="pill ${band.cls}">${score}</span>
    </div>
    <div class="doc-snippet">${escapeHtml(snippet) || "<em>Document vide.</em>"}</div>
    <div class="doc-meta">
      <span>${wordCount(d.content)} mots · ${(d.citations||[]).length} citation(s)</span>
      <span>${fmtDate(d.updatedAt)}</span>
    </div>
  </div>`;
}
function bindDocCards(scope){
  scope.querySelectorAll("[data-doc]").forEach(card=>{
    card.addEventListener("click", ()=>{ editingDocId = card.dataset.doc; navigate("editor"); });
  });
}

/* ---- Documents list (full) ---- */
function renderDocuments(){
  const docs = [...state.documents].sort((a,b)=>b.updatedAt-a.updatedAt);
  root.innerHTML = `
    <div class="section-head">
      <h1 style="font-size:22px; margin:0;">Mes documents</h1>
      <div class="row gap-10">
        <button class="btn" id="goCompareBtn" ${compareSelection.length<2?"disabled":""}>
          Comparer la sélection (${compareSelection.length})
        </button>
        <button class="btn primary" id="newDocTop">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
          Nouveau document
        </button>
      </div>
    </div>
    <div class="card pad">
      ${docs.length ? `<div class="doc-grid" id="docGridFull"></div>` : emptyStateHtml("Aucun document", "Vos documents apparaîtront ici dès que vous en créerez un.", "Créer un document", "emptyDocsTop")}
    </div>
  `;
  document.getElementById("newDocTop").addEventListener("click", ()=>{ editingDocId=null; navigate("editor"); });
  bindEmptyCta("emptyDocsTop");
  document.getElementById("goCompareBtn").addEventListener("click", ()=>{ if(compareSelection.length>=2) navigate("compare"); });

  const grid = document.getElementById("docGridFull");
  if(grid){
    grid.innerHTML = docs.map(d=>{
      const score = computeDocScore(d);
      const band = scoreBand(score);
      const checked = compareSelection.includes(d.id) ? "checked" : "";
      return `<div class="card doc-card" style="cursor:default;">
        <label class="checkbox-row" style="margin-bottom:-2px;">
          <input type="checkbox" data-cmp="${d.id}" ${checked}>
          Sélectionner pour comparer
        </label>
        <div data-doc="${d.id}" style="cursor:pointer; display:flex; flex-direction:column; gap:10px;">
          <div class="doc-card-top">
            <div class="doc-title">${escapeHtml(d.title || "Sans titre")}</div>
            <span class="pill ${band.cls}">${score}</span>
          </div>
          <div class="doc-snippet">${escapeHtml((d.content||"").slice(0,120).replace(/\n/g," ")) || "<em>Document vide.</em>"}</div>
          <div class="doc-meta">
            <span>${wordCount(d.content)} mots · ${(d.citations||[]).length} citation(s)</span>
            <span>${fmtDate(d.updatedAt)}</span>
          </div>
        </div>
      </div>`;
    }).join("");
    bindDocCards(grid);
    grid.querySelectorAll("[data-cmp]").forEach(cb=>{
      cb.addEventListener("click", e=> e.stopPropagation());
      cb.addEventListener("change", e=>{
        const id = e.target.dataset.cmp;
        if(e.target.checked){
          if(compareSelection.length >= 3){ e.target.checked = false; toast("Vous pouvez comparer 3 documents au maximum."); return; }
          compareSelection.push(id);
        } else {
          compareSelection = compareSelection.filter(x=>x!==id);
        }
        document.getElementById("goCompareBtn").disabled = compareSelection.length < 2;
        document.getElementById("goCompareBtn").textContent = `Comparer la sélection (${compareSelection.length})`;
      });
    });
  }
}

/* ---- Editor ---- */
function renderEditor(){
  const doc = editingDocId ? state.documents.find(d=>d.id===editingDocId) : null;
  const isNew = !doc;
  const draftTitle = doc ? doc.title : "";
  const draftContent = doc ? doc.content : "";
  const linked = doc ? (doc.citations||[]) : [];

  root.innerHTML = `
    <div class="section-head">
      <h1 style="font-size:22px; margin:0;">${isNew ? "Nouveau document" : "Modifier le document"}</h1>
      <div class="row gap-10">
        ${isNew ? "" : `<button class="btn danger" id="delDocBtn">Supprimer</button>`}
        <button class="btn" id="cancelEditBtn">Annuler</button>
        <button class="btn primary" id="saveDocBtn">Enregistrer</button>
      </div>
    </div>
    <div class="two-col">
      <div class="card pad" style="display:flex; flex-direction:column; gap:14px;">
        <div class="field">
          <label class="field-label" for="docTitle">Titre</label>
          <input class="input" id="docTitle" placeholder="Titre du document" value="${escapeHtml(draftTitle)}">
        </div>
        <div class="field">
          <label class="field-label" for="docContent">Contenu</label>
          <textarea class="input" id="docContent" style="min-height:260px;" placeholder="Rédigez ou collez votre texte ici…">${escapeHtml(draftContent)}</textarea>
        </div>
        <div id="pasteImportBanner"></div>
        <div class="row between faint" style="font-size:12.5px;">
          <span id="liveWordCount">${wordCount(draftContent)} mots</span>
          <span>Score estimé : <span id="liveScore" class="num">0</span>/100</span>
        </div>
      </div>
      <div class="card pad">
        <div class="row between" style="margin-bottom:10px;">
          <h2 style="font-size:15px; margin:0;">Citations liées</h2>
          <span class="faint" style="font-size:12px;" id="linkedCountLabel">${linked.length} liée(s)</span>
        </div>
        ${state.library.length ? `<div id="citeChecklist"></div>` : `<div class="muted" style="font-size:13px;">Votre bibliothèque est vide. Ajoutez des références depuis « Bibliothèque » ou « Recherche académique », ou via les suggestions ci-dessous.</div>`}
        <div style="margin-top:16px; padding-top:14px; border-top:1px solid var(--border);">
          <div class="row between" style="margin-bottom:8px;">
            <h2 style="font-size:14px; margin:0;">Suggestions en direct (d'après le titre)</h2>
            <button class="btn ghost" id="refreshSuggestBtn" style="font-size:12px; padding:4px 10px;">Rafraîchir</button>
          </div>
          <span class="faint" style="font-size:11.5px; display:block; margin-bottom:8px;">Recherche automatique sur OpenAlex/Crossref à partir des mots-clés du titre — à vérifier avant d'ajouter.</span>
          <div id="citeSuggestions"></div>
        </div>
      </div>
    </div>
  `;

  const linkedSet = new Set(linked);
  const checklistEl = document.getElementById("citeChecklist");
  function paintChecklist(){
    if(!checklistEl) return;
    checklistEl.innerHTML = state.library.map(l=>{
      const on = linkedSet.has(l.id);
      return `<label class="checklist-item" style="cursor:pointer;">
        <input type="checkbox" data-lib="${l.id}" ${on?"checked":""} style="margin-top:3px; accent-color:var(--primary);">
        <span>
          <div style="font-weight:500; font-size:13.5px;">${escapeHtml(l.title)}</div>
          <div class="faint" style="font-size:11.5px;">${escapeHtml(l.authors)} · ${escapeHtml(l.year)}</div>
        </span>
      </label>`;
    }).join("");
    checklistEl.querySelectorAll("[data-lib]").forEach(cb=>{
      cb.addEventListener("change", e=>{
        const id = e.target.dataset.lib;
        if(e.target.checked) linkedSet.add(id); else linkedSet.delete(id);
        document.getElementById("linkedCountLabel").textContent = linkedSet.size + " liée(s)";
        updateLiveScore();
      });
    });
  }
  paintChecklist();

  const suggestHolder = document.getElementById("citeSuggestions");
  let suggestToken = 0;
  async function runSuggestions(){
    const title = document.getElementById("docTitle").value.trim();
    const myToken = ++suggestToken;
    if(!title){
      suggestHolder.innerHTML = `<div class="muted" style="font-size:12.5px;">Ajoutez un titre pour voir des suggestions de citations.</div>`;
      return;
    }
    suggestHolder.innerHTML = `<div class="muted" style="font-size:12.5px;"><span class="spinner" style="display:inline-block; margin-right:8px; vertical-align:middle;"></span>Recherche de citations pertinentes…</div>`;
    let payload;
    try{
      let query = title;
      try{
        const decomposed = await api("POST", "/api/keywords/decompose", { text: title });
        if(decomposed.quick_search) query = decomposed.quick_search;
      }catch(e){ /* fall back to raw title */ }
      if(myToken !== suggestToken) return;
      payload = await api("GET", "/api/research?q=" + encodeURIComponent(query));
    }catch(e){
      if(myToken !== suggestToken) return;
      suggestHolder.innerHTML = `<div class="muted" style="font-size:12.5px;">${escapeHtml(e.message)}</div>`;
      return;
    }
    if(myToken !== suggestToken) return;
    const results = (payload.results || []).slice(0, 6);
    if(!results.length){
      suggestHolder.innerHTML = `<div class="muted" style="font-size:12.5px;">Aucune suggestion trouvée pour ce titre.</div>`;
      return;
    }
    suggestHolder.innerHTML = results.map((c, idx)=>{
      const already = state.library.some(l=>l.title===c.title && l.year===c.year);
      return `<div class="card" style="padding:10px 12px; margin-bottom:8px;">
        <div style="font-weight:500; font-size:13px; line-height:1.4;">${escapeHtml(c.title)}</div>
        <div class="faint" style="font-size:11.5px; margin:3px 0 6px;">${escapeHtml(c.authors || "Auteur(s) non précisé(s)")} · ${escapeHtml(c.year || "s.d.")}${c.cited_by ? " · " + c.cited_by + " citations" : ""}</div>
        <button class="btn ${already?"":"primary"}" data-suggest="${idx}" style="font-size:12px; padding:4px 10px;" ${already?"disabled":""}>
          ${already ? "Déjà dans la bibliothèque" : "Ajouter et lier"}
        </button>
      </div>`;
    }).join("");
    suggestHolder.querySelectorAll("[data-suggest]").forEach(btn=>{
      btn.addEventListener("click", async ()=>{
        const c = results[Number(btn.dataset.suggest)];
        try{
          const res = await api("POST", "/api/library/from-research", {
            title: c.title, authors: c.authors, year: c.year, venue: c.venue, doi: c.doi, link: c.link || ""
          });
          await refreshState();
          linkedSet.add(res.item.id);
          paintChecklist();
          updateLiveScore();
          document.getElementById("linkedCountLabel").textContent = linkedSet.size + " liée(s)";
          btn.textContent = "Déjà dans la bibliothèque";
          btn.disabled = true;
          btn.classList.remove("primary");
          toast(res.duplicate ? "Déjà présente — liée au document." : "Référence ajoutée et liée au document.");
        }catch(e){ errorToast(e); }
      });
    });
  }
  const debouncedSuggest = debounce(runSuggestions, 700);
  document.getElementById("docTitle").addEventListener("input", debouncedSuggest);
  document.getElementById("refreshSuggestBtn").addEventListener("click", runSuggestions);
  runSuggestions();

  function updateLiveScore(){
    const content = document.getElementById("docContent").value;
    const tempDoc = { content, citations: Array.from(linkedSet) };
    document.getElementById("liveWordCount").textContent = wordCount(content) + " mots";
    document.getElementById("liveScore").textContent = computeDocScore(tempDoc);
  }
  document.getElementById("docContent").addEventListener("input", updateLiveScore);
  updateLiveScore();

  const pasteBannerEl = document.getElementById("pasteImportBanner");
  document.getElementById("docContent").addEventListener("paste", (e)=>{
    const pasted = (e.clipboardData || window.clipboardData).getData("text");
    if(!pasted || pasted.length < 1200) return;
    pasteBannerEl.innerHTML = `
      <div class="card" style="padding:10px 12px; margin:4px 0 0; background:var(--primary-soft); display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
        <span style="font-size:12.5px; flex:1;">Ce texte collé ressemble à un article (${pasted.length} caractères). L'ajouter comme source à la bibliothèque, pour la Revue de littérature IA ?</span>
        <button class="btn primary" id="pasteImportYes" style="font-size:12px; padding:4px 10px;">Importer comme source</button>
        <button class="btn ghost" id="pasteImportNo" style="font-size:12px; padding:4px 10px;">Ignorer</button>
      </div>`;
    document.getElementById("pasteImportNo").addEventListener("click", ()=>{ pasteBannerEl.innerHTML = ""; });
    document.getElementById("pasteImportYes").addEventListener("click", async ()=>{
      try{
        const data = await api("POST", "/api/library/import", { text: pasted });
        await api("POST", "/api/library", {
          title: data.title, authors: data.authors, year: data.year, source: data.source,
          type: "Article", link: data.link || (data.doi ? ("https://doi.org/"+data.doi) : ""),
          notes: "Importé automatiquement depuis l'éditeur de document.",
          source_text: data.source_text,
        });
        await refreshState();
        pasteBannerEl.innerHTML = "";
        toast("Ajouté à la bibliothèque comme source (voir « Revue de littérature IA »).");
      }catch(err){ errorToast(err); }
    });
  });

  document.getElementById("cancelEditBtn").addEventListener("click", ()=> navigate("documents"));

  document.getElementById("saveDocBtn").addEventListener("click", async ()=>{
    const title = document.getElementById("docTitle").value.trim() || "Sans titre";
    const content = document.getElementById("docContent").value;
    const payload = { title, content, citations: Array.from(linkedSet) };
    try{
      if(isNew){
        await api("POST", "/api/documents", payload);
        toast("Document créé.");
      } else {
        await api("PUT", "/api/documents/" + doc.id, payload);
        toast("Document enregistré.");
      }
      await refreshState();
      navigate("documents");
    }catch(e){ errorToast(e); }
  });

  const delBtn = document.getElementById("delDocBtn");
  if(delBtn){
    delBtn.addEventListener("click", ()=>{
      confirmModal("Supprimer ce document ?", "Cette action est irréversible.", "Supprimer", async ()=>{
        try{
          await api("DELETE", "/api/documents/" + doc.id);
          compareSelection = compareSelection.filter(id=>id!==doc.id);
          await refreshState();
          toast("Document supprimé.");
          navigate("documents");
        }catch(e){ errorToast(e); }
      });
    });
  }
}

/* ---- Research (live) ---- */
function renderResearch(){
  root.innerHTML = `
    <div>
      <h1 style="font-size:22px; margin:0 0 6px;">Recherche académique</h1>
      <span class="note-chip">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"/><path d="M12 8v5M12 16.2v.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        Recherche en direct via OpenAlex (repli Crossref) — bases publiques réelles, des millions de publications
      </span>
    </div>
    <div class="search-box">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.8"/><path d="M21 21l-4.5-4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
      <input class="input" id="researchQuery" placeholder="Rechercher par titre, auteur, thème ou mot-clé…" autofocus>
    </div>
    <div class="row gap-10" style="align-items:center; flex-wrap:wrap;">
      <a id="scholarLink" class="btn ghost" href="https://scholar.google.com/scholar" target="_blank" rel="noopener noreferrer">Chercher aussi sur Google Scholar ↗</a>
      <button class="btn" id="saveFromScholarBtn">Enregistrer un article trouvé sur Scholar</button>
      <span class="faint" style="font-size:12px;">Google Scholar n'a pas d'API publique : ce lien ouvre votre recherche dans un nouvel onglet, les résultats n'y sont pas intégrés. Saisissez-le manuellement ici après l'avoir trouvé.</span>
    </div>
    <div id="researchStatus" class="muted" style="font-size:13px; display:none;"></div>
    <div id="researchResults" class="doc-grid"></div>
  `;

  const statusEl = document.getElementById("researchStatus");
  const holder = document.getElementById("researchResults");
  const input = document.getElementById("researchQuery");
  const scholarLink = document.getElementById("scholarLink");
  function updateScholarLink(q){
    scholarLink.href = q ? ("https://scholar.google.com/scholar?q=" + encodeURIComponent(q)) : "https://scholar.google.com/scholar";
  }

  function renderResultCard(c){
    const already = state.library.some(l=>l.title===c.title && l.year===c.year);
    return `<div class="card result-card">
      <div class="result-top">
        <div class="result-title">${escapeHtml(c.title)}</div>
        ${c.venue ? `<span class="pill neutral">${escapeHtml(c.venue.length>28?c.venue.slice(0,28)+"…":c.venue)}</span>` : ""}
      </div>
      <div class="result-meta">${escapeHtml(c.authors || "Auteur(s) non précisé(s)")} · ${escapeHtml(c.year || "s.d.")}${c.cited_by ? " · " + c.cited_by + " citations" : ""}</div>
      ${c.abstract ? `<div class="result-abs">${escapeHtml(c.abstract.slice(0,260))}${c.abstract.length>260?"…":""}</div>` : ""}
      <div class="row gap-10" style="margin-top:4px; align-items:center;">
        <button class="btn ${already?"":"primary"}" data-add ${already?"disabled":""}>
          ${already ? "Déjà dans la bibliothèque" : "Ajouter à la bibliothèque"}
        </button>
        ${c.doi
          ? `<a class="btn ghost" href="https://doi.org/${encodeURIComponent(c.doi)}" target="_blank" rel="noopener">DOI ↗</a>`
          : (c.link ? `<a class="btn ghost" href="${escapeHtml(c.link)}" target="_blank" rel="noopener">Voir la source ↗</a>` : "")}
      </div>
    </div>`;
  }

  async function runSearch(q){
    const myToken = ++researchToken;
    if(!q){
      statusEl.style.display = "none";
      holder.innerHTML = `<div class="muted" style="grid-column:1/-1; text-align:center; padding:30px 0;">Commencez à taper un sujet, un titre ou un nom d'auteur.</div>`;
      return;
    }
    statusEl.style.display = "flex";
    statusEl.innerHTML = `<span class="spinner" style="display:inline-block; margin-right:8px; vertical-align:middle;"></span>Recherche en cours sur OpenAlex…`;
    holder.innerHTML = "";
    let payload;
    try{
      payload = await api("GET", "/api/research?q=" + encodeURIComponent(q));
    }catch(e){
      if(myToken !== researchToken) return;
      statusEl.style.display = "none";
      holder.innerHTML = `<div class="muted" style="grid-column:1/-1; text-align:center; padding:30px 0;">${escapeHtml(e.message)}</div>`;
      return;
    }
    if(myToken !== researchToken) return; // a newer search superseded this one

    const { results, source } = payload;
    if(!results.length){
      statusEl.style.display = "none";
      holder.innerHTML = `<div class="muted" style="grid-column:1/-1; text-align:center; padding:30px 0;">Aucun résultat trouvé pour « ${escapeHtml(q)} » sur OpenAlex ni Crossref. Essayez des mots-clés plus généraux ou en anglais.</div>`;
      return;
    }
    statusEl.style.display = "block";
    statusEl.textContent = `${results.length} résultat(s) via ${source === "crossref" ? "Crossref" : "OpenAlex"}.`;
    holder.innerHTML = results.map(renderResultCard).join("");
    holder.querySelectorAll("[data-add]").forEach((btn, idx)=>{
      btn.addEventListener("click", async ()=>{
        const c = results[idx];
        try{
          const res = await api("POST", "/api/library/from-research", {
            title: c.title, authors: c.authors, year: c.year, venue: c.venue, doi: c.doi, link: c.link || ""
          });
          await refreshState();
          toast(res.duplicate ? "Déjà présente dans la bibliothèque." : "Référence ajoutée à la bibliothèque.");
          btn.textContent = "Déjà dans la bibliothèque";
          btn.disabled = true;
          btn.classList.remove("primary");
        }catch(e){ errorToast(e); }
      });
    });
  }

  const debounced = debounce((v)=> runSearch(v.trim()), 450);
  input.addEventListener("input", e=>{ updateScholarLink(e.target.value.trim()); debounced(e.target.value); });
  document.getElementById("saveFromScholarBtn").addEventListener("click", ()=>{
    openAddRefModal({
      heading: "Enregistrer un article trouvé sur Google Scholar",
      notice: "Complétez les champs avec les informations de l'article trouvé sur Google Scholar.",
      title: input.value.trim(),
      notes: "Trouvé via Google Scholar.",
    });
  });

  const handoff = sessionStorage.getItem("kwQuickSearch");
  if(handoff){
    sessionStorage.removeItem("kwQuickSearch");
    input.value = handoff;
    updateScholarLink(handoff);
    runSearch(handoff);
  }else{
    runSearch("");
  }
}

/* ---- Library ---- */
function renderLibrary(){
  root.innerHTML = `
    <div class="section-head">
      <h1 style="font-size:22px; margin:0;">Bibliothèque de références</h1>
      <button class="btn primary" id="addRefBtn">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
        Ajouter une référence
      </button>
    </div>
    <div id="libList"></div>
  `;
  function paint(){
    const holder = document.getElementById("libList");
    if(!state.library.length){
      holder.innerHTML = `<div class="card pad">${emptyStateHtml("Bibliothèque vide", "Ajoutez une référence manuellement ou depuis la recherche académique.", "Ajouter une référence", "emptyLibCta")}</div>`;
      bindEmptyLib();
      return;
    }
    const sorted = [...state.library].sort((a,b)=>b.addedAt-a.addedAt);
    holder.innerHTML = `<div class="doc-grid">${sorted.map(l=>{
      const band = scoreBand(l.score);
      return `<div class="card lib-card">
        <div class="row between" style="align-items:flex-start;">
          <div class="doc-title">${escapeHtml(l.title)}</div>
          <span class="pill ${l.verified?"success":band.cls}">${l.verified?"Vérifiée":"Non vérifiée"}</span>
        </div>
        <div class="faint" style="font-size:12px;">${escapeHtml(l.authors)} · ${escapeHtml(l.year)}</div>
        <div class="muted" style="font-size:12.5px;">${escapeHtml(l.source)} · ${escapeHtml(l.type)}</div>
        ${l.notes ? `<div class="faint" style="font-size:12px; font-style:italic;">“${escapeHtml(l.notes)}”</div>` : ""}
        <div class="row gap-8" style="margin-top:auto;">
          <button class="btn" data-check="${l.id}">Revérifier</button>
          <button class="btn danger" data-del="${l.id}">Retirer</button>
        </div>
      </div>`;
    }).join("")}</div>`;
    holder.querySelectorAll("[data-del]").forEach(b=>{
      b.addEventListener("click", ()=>{
        confirmModal("Retirer cette référence ?", "Elle sera retirée de la bibliothèque et de tout document qui la lie.", "Retirer", async ()=>{
          try{
            await api("DELETE", "/api/library/" + b.dataset.del);
            await refreshState();
            toast("Référence retirée.");
            paint();
          }catch(e){ errorToast(e); }
        });
      });
    });
    holder.querySelectorAll("[data-check]").forEach(b=>{
      b.addEventListener("click", async ()=>{
        try{
          const res = await api("PUT", "/api/library/" + b.dataset.check + "/reverify");
          await refreshState();
          toast(`Nouveau statut : ${res.analysis.status.label} (${res.analysis.score}/100)`);
          paint();
        }catch(e){ errorToast(e); }
      });
    });
  }
  function bindEmptyLib(){
    const el = document.getElementById("emptyLibCta");
    if(el) el.addEventListener("click", openAddRefModal);
  }
  document.getElementById("addRefBtn").addEventListener("click", openAddRefModal);
  paint();
}

function openAddRefModal(prefill){
  prefill = prefill || {};
  const scrim = document.createElement("div");
  scrim.className = "modal-scrim";
  scrim.innerHTML = `
    <div class="modal" style="max-width:480px;">
      <h3>${prefill.heading ? escapeHtml(prefill.heading) : "Ajouter une référence"}</h3>
      ${prefill.notice ? `<div class="faint" style="font-size:12px; margin:-4px 0 4px;">${escapeHtml(prefill.notice)}</div>` : ""}
      <div class="field"><label class="field-label">Titre *</label><input class="input" id="refTitle" value="${escapeHtml(prefill.title || "")}"></div>
      <div class="row gap-10">
        <div class="field grow"><label class="field-label">Auteur(s)</label><input class="input" id="refAuthors" placeholder="Nom, I." value="${escapeHtml(prefill.authors || "")}"></div>
        <div class="field" style="width:110px;"><label class="field-label">Année</label><input class="input" id="refYear" placeholder="2024" value="${escapeHtml(prefill.year || "")}"></div>
      </div>
      <div class="row gap-10">
        <div class="field grow"><label class="field-label">Source / revue</label><input class="input" id="refSource" placeholder="Revue, éditeur, vol." value="${escapeHtml(prefill.source || "")}"></div>
        <div class="field" style="width:140px;">
          <label class="field-label">Type</label>
          <select class="input" id="refType">
            <option>Article</option><option>Livre</option><option>Thèse</option><option>Rapport</option><option>Site web</option>
          </select>
        </div>
      </div>
      <div class="field"><label class="field-label">Lien / DOI (optionnel)</label><input class="input" id="refLink" placeholder="https:// ou DOI" value="${escapeHtml(prefill.link || "")}"></div>
      <div class="field"><label class="field-label">Notes (optionnel)</label><textarea class="input" id="refNotes" style="min-height:60px;">${escapeHtml(prefill.notes || "")}</textarea></div>
      <div class="row gap-10" style="justify-content:flex-end;">
        <button class="btn" data-x="cancel">Annuler</button>
        <button class="btn primary" data-x="save">Ajouter</button>
      </div>
    </div>`;
  document.body.appendChild(scrim);
  if(prefill.title) document.getElementById("refTitle").focus();
  scrim.addEventListener("click", async e=>{
    if(e.target===scrim){ scrim.remove(); return; }
    const act = e.target.closest("[data-x]");
    if(!act) return;
    if(act.dataset.x==="cancel"){ scrim.remove(); return; }
    if(act.dataset.x==="save"){
      const title = document.getElementById("refTitle").value.trim();
      if(!title){ toast("Le titre est obligatoire."); return; }
      const payload = {
        title,
        authors: document.getElementById("refAuthors").value.trim(),
        year: document.getElementById("refYear").value.trim(),
        source: document.getElementById("refSource").value.trim(),
        type: document.getElementById("refType").value,
        link: document.getElementById("refLink").value.trim(),
        notes: document.getElementById("refNotes").value.trim(),
      };
      try{
        const res = await api("POST", "/api/library", payload);
        await refreshState();
        scrim.remove();
        toast(`Référence ajoutée — ${res.analysis.status.label} (${res.analysis.score}/100)`);
        render();
      }catch(e){ errorToast(e); }
    }
  });
}

/* ---- Citation checker ---- */
function renderCitations(){
  root.innerHTML = `
    <h1 style="font-size:22px; margin:0;">Vérificateur de citations</h1>
    <div class="two-col">
      <div class="card pad" style="display:flex; flex-direction:column; gap:12px;">
        <div class="field">
          <label class="field-label">Collez une référence à analyser</label>
          <textarea class="input" id="citeInput" style="min-height:110px;" placeholder="Ex. Ouédraogo, K. (2021). La réforme de l'audit en zone UEMOA. Revue Africaine de Gouvernance, pp. 12-34."></textarea>
        </div>
        <div class="row gap-10">
          <button class="btn primary" id="runCheckBtn">Analyser (1 crédit)</button>
          <span class="faint" style="font-size:12.5px;">Crédits restants : <span class="num" id="citeCreditsLabel">${state.credits}</span></span>
        </div>
      </div>
      <div class="card pad" id="citeResultCard" style="min-height:160px; display:flex; align-items:center; justify-content:center;">
        <div class="muted" style="font-size:13.5px; text-align:center;">Le résultat de l'analyse apparaîtra ici.</div>
      </div>
    </div>
  `;
  let lastCheckedText = "";
  document.getElementById("runCheckBtn").addEventListener("click", async ()=>{
    const text = document.getElementById("citeInput").value.trim();
    if(!text){ toast("Collez d'abord une référence à analyser."); return; }
    let payload;
    try{
      payload = await api("POST", "/api/citations/check", { text });
    }catch(e){ errorToast(e); return; }
    lastCheckedText = text;
    await refreshState();
    document.getElementById("citeCreditsLabel").textContent = state.credits;
    refreshTopbar();
    const res = payload.analysis;
    const card = document.getElementById("citeResultCard");
    card.style.display = "block";
    card.innerHTML = `
      <div class="row gap-12" style="align-items:center; margin-bottom:12px;">
        ${scoreRing(res.score)}
        <div>
          <div style="font-weight:600;">${res.status.label}</div>
          <div class="faint" style="font-size:12px;">Score de complétude : ${res.score}/100</div>
        </div>
      </div>
      <div>
        ${res.checks.map(c=>`
          <div class="checklist-item">
            ${c.ok
              ? `<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="var(--success)" stroke-width="1.8"/><path d="M8 12.5l2.5 2.5L16 9.5" stroke="var(--success)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
              : `<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="var(--critical)" stroke-width="1.8"/><path d="M12 8v5M12 16v.1" stroke="var(--critical)" stroke-width="1.8" stroke-linecap="round"/></svg>`}
            <span>
              <div style="font-size:13.5px; font-weight:500;">${escapeHtml(c.label)}</div>
              ${!c.ok ? `<div class="faint" style="font-size:12px;">${escapeHtml(c.hint)}</div>` : ""}
            </span>
          </div>`).join("")}
      </div>
      <button class="btn" id="saveToLibBtn" style="margin-top:12px;">Enregistrer dans la bibliothèque</button>
    `;
    document.getElementById("saveToLibBtn").addEventListener("click", async ()=>{
      try{
        await api("POST", "/api/citations/save", { text: lastCheckedText });
        await refreshState();
        toast("Ajoutée à la bibliothèque.");
      }catch(e){ errorToast(e); }
    });
  });
}

/* ---- Compare ---- */
function renderCompare(){
  const docs = compareSelection.map(id=>state.documents.find(d=>d.id===id)).filter(Boolean);
  root.innerHTML = `
    <div class="section-head">
      <h1 style="font-size:22px; margin:0;">Comparateur de documents</h1>
      <button class="btn" id="goDocsBtn">Modifier la sélection</button>
    </div>
    ${docs.length < 2
      ? `<div class="card pad">${emptyStateHtml("Sélectionnez au moins 2 documents", "Rendez-vous dans « Mes documents » pour cocher les documents à comparer.", "Aller à mes documents", "goDocsEmpty")}</div>`
      : `<div class="card pad table-wrap">
          <table class="data-table">
            <thead><tr>
              <th>Critère</th>
              ${docs.map(d=>`<th>${escapeHtml(d.title)}</th>`).join("")}
            </tr></thead>
            <tbody>
              <tr><td>Score</td>${docs.map(d=>{const s=computeDocScore(d); const b=scoreBand(s); return `<td><span class="pill ${b.cls}">${s} — ${b.label}</span></td>`;}).join("")}</tr>
              <tr><td>Mots</td>${docs.map(d=>`<td class="num">${wordCount(d.content)}</td>`).join("")}</tr>
              <tr><td>Citations liées</td>${docs.map(d=>`<td class="num">${(d.citations||[]).length}</td>`).join("")}</tr>
              <tr><td>Créé le</td>${docs.map(d=>`<td>${fmtDate(d.createdAt)}</td>`).join("")}</tr>
              <tr><td>Mis à jour le</td>${docs.map(d=>`<td>${fmtDate(d.updatedAt)}</td>`).join("")}</tr>
            </tbody>
          </table>
        </div>`
    }
  `;
  document.getElementById("goDocsBtn").addEventListener("click", ()=> navigate("documents"));
  const emptyBtn = document.getElementById("goDocsEmpty");
  if(emptyBtn) emptyBtn.addEventListener("click", ()=> navigate("documents"));
}

/* ---- Document guidé (structured skeletons, rule-based — not a chat AI) ---- */
function renderGuided(){
  root.innerHTML = `
    <div>
      <h1 style="font-size:22px; margin:0 0 6px;">Document guidé</h1>
      <span class="note-chip">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"/><path d="M12 8v5M12 16.2v.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        Assistant de structuration par modèles (règles), pas une IA conversationnelle — il crée un squelette de plan que vous rédigez ensuite.
      </span>
    </div>
    <div id="templateGrid" class="doc-grid"></div>
  `;
  const grid = document.getElementById("templateGrid");
  grid.innerHTML = `<div class="muted" style="grid-column:1/-1;">Chargement des modèles…</div>`;
  api("GET", "/api/draft-templates").then(({templates})=>{
    grid.innerHTML = templates.map(t=>`
      <div class="card result-card">
        <div class="result-title">${escapeHtml(t.name)}</div>
        <div class="result-meta">${escapeHtml(t.description)}</div>
        <button class="btn primary" data-tpl="${t.id}" data-name="${escapeHtml(t.name)}">Créer à partir de ce modèle</button>
      </div>`).join("");
    grid.querySelectorAll("[data-tpl]").forEach(btn=>{
      btn.addEventListener("click", async ()=>{
        try{
          const doc = await api("POST", "/api/documents/draft", { template_id: btn.dataset.tpl, title: btn.dataset.name });
          await refreshState();
          editingDocId = doc.id;
          toast("Document créé à partir du modèle.");
          navigate("editor");
        }catch(e){ errorToast(e); }
      });
    });
  }).catch(e=>{ grid.innerHTML = `<div class="muted" style="grid-column:1/-1;">${escapeHtml(e.message)}</div>`; });
}

/* ---- Articles de référence (most-cited results for a topic) ---- */
function renderRefArticles(){
  root.innerHTML = `
    <div>
      <h1 style="font-size:22px; margin:0 0 6px;">Articles de référence</h1>
      <span class="note-chip">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"/><path d="M12 8v5M12 16.2v.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        Les publications les plus citées trouvées via OpenAlex/Crossref pour un sujet — un repère, pas une liste validée par des pairs.
      </span>
    </div>
    <div class="search-box">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.8"/><path d="M21 21l-4.5-4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
      <input class="input" id="refaQuery" placeholder="Sujet, domaine ou mot-clé…">
    </div>
    <div class="row gap-10" style="align-items:center; flex-wrap:wrap;">
      <a id="refaScholarLink" class="btn ghost" href="https://scholar.google.com/scholar" target="_blank" rel="noopener noreferrer">Chercher aussi sur Google Scholar ↗</a>
      <button class="btn" id="refaSaveFromScholarBtn">Enregistrer un article trouvé sur Scholar</button>
    </div>
    <div id="refaResults" class="doc-grid"></div>
  `;
  const holder = document.getElementById("refaResults");
  const input = document.getElementById("refaQuery");
  const scholarLink = document.getElementById("refaScholarLink");
  let token = 0;

  async function run(q){
    const my = ++token;
    if(!q){ holder.innerHTML = `<div class="muted" style="grid-column:1/-1; text-align:center; padding:30px 0;">Entrez un sujet pour voir les articles les plus cités.</div>`; return; }
    holder.innerHTML = `<div class="muted" style="grid-column:1/-1;"><span class="spinner" style="display:inline-block; margin-right:8px; vertical-align:middle;"></span>Recherche…</div>`;
    let payload;
    try{ payload = await api("GET", "/api/reference-articles?q=" + encodeURIComponent(q)); }
    catch(e){ if(my!==token) return; holder.innerHTML = `<div class="muted">${escapeHtml(e.message)}</div>`; return; }
    if(my !== token) return;
    if(!payload.results.length){ holder.innerHTML = `<div class="muted" style="grid-column:1/-1; text-align:center; padding:30px 0;">Aucun résultat pour « ${escapeHtml(q)} ».</div>`; return; }
    holder.innerHTML = payload.results.map(c=>`
      <div class="card result-card">
        <div class="result-top">
          <div class="result-title">${escapeHtml(c.title)}</div>
          <span class="pill neutral">${c.cited_by||0} citations</span>
        </div>
        <div class="result-meta">${escapeHtml(c.authors||"Auteur(s) non précisé(s)")} · ${escapeHtml(c.year||"s.d.")}${c.venue?" · "+escapeHtml(c.venue):""}</div>
        ${c.doi
          ? `<a class="btn ghost" href="https://doi.org/${encodeURIComponent(c.doi)}" target="_blank" rel="noopener">DOI ↗</a>`
          : (c.link ? `<a class="btn ghost" href="${escapeHtml(c.link)}" target="_blank" rel="noopener">Voir la source ↗</a>` : "")}
      </div>`).join("");
  }
  const debouncedRun = debounce((q)=> run(q), 450);
  input.addEventListener("input", e=>{
    const q = e.target.value.trim();
    scholarLink.href = q ? ("https://scholar.google.com/scholar?q=" + encodeURIComponent(q)) : "https://scholar.google.com/scholar";
    debouncedRun(q);
  });
  document.getElementById("refaSaveFromScholarBtn").addEventListener("click", ()=>{
    openAddRefModal({
      heading: "Enregistrer un article trouvé sur Google Scholar",
      notice: "Complétez les champs avec les informations de l'article trouvé sur Google Scholar.",
      title: input.value.trim(),
      notes: "Trouvé via Google Scholar.",
    });
  });
  run("");
}

/* ---- Mots-clés de recherche (rule-based subject -> keyword groups) ---- */
function renderKeywords(){
  root.innerHTML = `
    <h1 style="font-size:22px; margin:0;">Mots-clés de recherche</h1>
    ${disclaimerBanner("Découpage lexical par dictionnaire de synonymes/traductions (pas une IA) : chaque groupe réunit des mots-clés interchangeables pour un même concept. Vérifiez et ajustez les requêtes proposées avant de les utiliser dans une revue.")}
    <div class="card pad" style="display:flex; flex-direction:column; gap:12px;">
      <div class="field">
        <label class="field-label">Sujet / titre de recherche</label>
        <textarea class="input" id="kwInput" style="min-height:90px;" placeholder="Collez votre sujet de recherche…"></textarea>
      </div>
      <div><button class="btn primary" id="kwRunBtn">Décomposer en mots-clés</button></div>
    </div>
    <div id="kwResult"></div>
  `;
  const input = document.getElementById("kwInput");
  const holder = document.getElementById("kwResult");

  function copyBtn(text, label){
    return `<button class="btn ghost kw-copy" data-copy="${escapeHtml(text)}">${label || "Copier"}</button>`;
  }

  function renderResult(r){
    if(!r.groups.length){
      holder.innerHTML = `<div class="muted" style="padding:20px 0;">Aucun concept identifiable : essayez un sujet plus détaillé.</div>`;
      return;
    }
    const chips = (list, cls)=> list.map(t=>`<span class="pill ${cls||"neutral"}" style="margin:2px 4px 2px 0; display:inline-block;">${escapeHtml(t)}</span>`).join("");
    const groupsHtml = r.groups.map(g=>`
      <div class="card pad" style="margin-bottom:10px;">
        <div style="font-weight:600; margin-bottom:6px;">${escapeHtml(g.label)}${g.unlisted ? ' <span class="faint" style="font-weight:400; font-size:11.5px;">(terme hors dictionnaire — à vérifier)</span>' : ""}</div>
        <div>${chips(g.fr)}</div>
        ${g.en.length ? `<div style="margin-top:4px;">${chips(g.en, "info")}</div>` : ""}
      </div>`).join("");

    const facets = [];
    if(r.period) facets.push(`<span class="pill neutral">Période : ${escapeHtml(r.period.start)}–${escapeHtml(r.period.end)} (à utiliser comme filtre de dates, pas dans le texte de la requête)</span>`);
    if(r.case_terms.length) facets.push(`<span class="pill neutral">Spécifique à votre étude de cas : ${escapeHtml(r.case_terms.join(", "))} — retirez ce terme pour élargir la recherche à la littérature générale</span>`);

    holder.innerHTML = `
      ${facets.length ? `<div class="row gap-10" style="flex-wrap:wrap; margin:12px 0;">${facets.join("")}</div>` : ""}
      <h3 style="font-size:15px; margin:16px 0 8px;">Concepts et mots-clés interchangeables</h3>
      ${groupsHtml}
      <h3 style="font-size:15px; margin:16px 0 8px;">Requêtes booléennes suggérées</h3>
      <div class="card pad" style="margin-bottom:10px;">
        <div class="row gap-10" style="justify-content:space-between; align-items:flex-start;">
          <div style="font-size:12.5px; line-height:1.6; word-break:break-word;"><strong>FR</strong> — ${escapeHtml(r.query_fr)}</div>
          ${copyBtn(r.query_fr)}
        </div>
      </div>
      ${r.query_en ? `
      <div class="card pad" style="margin-bottom:10px;">
        <div class="row gap-10" style="justify-content:space-between; align-items:flex-start;">
          <div style="font-size:12.5px; line-height:1.6; word-break:break-word;"><strong>EN</strong> — ${escapeHtml(r.query_en)}</div>
          ${copyBtn(r.query_en)}
        </div>
      </div>` : ""}
      <div class="row gap-10" style="flex-wrap:wrap; margin-top:6px;">
        <button class="btn primary" id="kwSendToSearch">Rechercher dans l'app (OpenAlex)</button>
        <a class="btn ghost" id="kwScholarLink" target="_blank" rel="noopener noreferrer" href="https://scholar.google.com/scholar?q=${encodeURIComponent(r.query_fr)}">Essayer sur Google Scholar ↗</a>
      </div>
      <span class="faint" style="font-size:11.5px; display:block; margin-top:6px;">La syntaxe booléenne (OR/AND, guillemets) fonctionne sur Google Scholar, Scopus ou Web of Science. La recherche OpenAlex de cette application utilise une recherche en texte libre : le bouton ci-dessus lui envoie une version simplifiée des mots-clés.</span>
    `;

    holder.querySelectorAll(".kw-copy").forEach(btn=>{
      btn.addEventListener("click", async ()=>{
        const text = btn.dataset.copy;
        try{
          await navigator.clipboard.writeText(text);
          toast("Requête copiée.");
        }catch(e){ toast("Copie impossible : sélectionnez et copiez le texte manuellement."); }
      });
    });
    document.getElementById("kwSendToSearch").addEventListener("click", ()=>{
      sessionStorage.setItem("kwQuickSearch", r.quick_search);
      navigate("research");
    });
  }

  async function run(){
    const text = input.value.trim();
    if(!text){ toast("Collez d'abord un sujet de recherche."); return; }
    holder.innerHTML = `<div class="muted" style="padding:20px 0;"><span class="spinner" style="display:inline-block; margin-right:8px; vertical-align:middle;"></span>Décomposition…</div>`;
    try{
      const r = await api("POST", "/api/keywords/decompose", { text });
      renderResult(r);
    }catch(e){ errorToast(e); }
  }
  document.getElementById("kwRunBtn").addEventListener("click", run);
}

/* ---- Revue de littérature IA (import d'articles + génération par un vrai LLM) ---- */
function renderLitReviewAI(){
  root.innerHTML = `
    <h1 style="font-size:22px; margin:0;">Revue de littérature IA</h1>
    ${disclaimerBanner("Cet outil utilise un vrai modèle d'IA générative (Claude, via votre propre clé API Anthropic) pour produire un BROUILLON de revue de littérature structuré en APA 7, à partir des articles que vous sélectionnez. Relisez chaque citation et chaque affirmation, et reformulez le texte avec vos propres mots avant de le soumettre : une revue de littérature de thèse doit refléter votre propre analyse critique, pas un texte livré tel quel.")}

    <div class="card pad" style="margin-bottom:14px;">
      <h2 style="font-size:15px; margin:0 0 8px;">Clé API Anthropic</h2>
      <div class="faint" style="font-size:12px; margin-bottom:8px;">Nécessaire uniquement pour la génération du brouillon (étape 3). Obtenue sur <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener">console.anthropic.com</a>, stockée uniquement en local sur votre machine, jamais transmise ailleurs qu'à l'API Anthropic elle-même.</div>
      <div id="apiKeyStatus" class="faint" style="font-size:12.5px; margin-bottom:8px;">Vérification…</div>
      <div class="row gap-10">
        <input class="input" id="apiKeyInput" type="password" placeholder="sk-ant-…" style="flex:1;">
        <button class="btn" id="saveApiKeyBtn">Enregistrer</button>
      </div>
    </div>

    <div class="card pad" style="margin-bottom:14px;">
      <h2 style="font-size:15px; margin:0 0 8px;">1. Importer un article</h2>
      <div class="field">
        <label class="field-label">Coller un lien (page de la revue, HAL, DOI landing page, PDF en ligne…)</label>
        <div class="row gap-10">
          <input class="input" id="importUrl" placeholder="https://…" style="flex:1;">
          <button class="btn" id="importUrlBtn">Importer depuis ce lien</button>
        </div>
      </div>
      <div class="field" style="margin-top:10px;">
        <label class="field-label">…ou coller directement le texte de l'article</label>
        <textarea class="input" id="importText" style="min-height:90px;" placeholder="Collez ici le résumé ou le texte de l'article…"></textarea>
        <div style="margin-top:6px;"><button class="btn" id="importTextBtn">Importer ce texte</button></div>
      </div>
      <div id="importPreview" style="margin-top:12px;"></div>
    </div>

    <div class="card pad" style="margin-bottom:14px;">
      <h2 style="font-size:15px; margin:0 0 8px;">1bis. Import groupé (plusieurs articles d'un coup)</h2>
      <div class="field">
        <label class="field-label">Liens (un par ligne)</label>
        <textarea class="input" id="batchUrls" style="min-height:70px;" placeholder="https://…\nhttps://…"></textarea>
      </div>
      <div class="field" style="margin-top:10px;">
        <label class="field-label">…et/ou plusieurs textes d'articles, séparés par une ligne de tirets (---)</label>
        <textarea class="input" id="batchTexts" style="min-height:90px;" placeholder="Texte du premier article…\n\n---\n\nTexte du deuxième article…"></textarea>
      </div>
      <div style="margin-top:10px;"><button class="btn" id="importBatchBtn">Importer le lot</button></div>
      <div id="batchResult" style="margin-top:10px;"></div>
    </div>

    <div class="card pad" style="margin-bottom:14px;">
      <h2 style="font-size:15px; margin:0 0 8px;">1ter. Connexion à Zotero</h2>
      <div class="faint" style="font-size:12px; margin-bottom:8px;">Il n'existe pas d'API locale fiable pour lire directement votre bibliothèque Zotero : dans Zotero, clic droit sur une collection → « Exporter la collection… » → choisissez <strong>BibTeX</strong> ou <strong>RIS</strong>, puis chargez ou collez ce fichier ici. Toutes les références qu'il contient seront ajoutées automatiquement.</div>
      <input type="file" id="zoteroFile" accept=".bib,.ris,.txt" style="margin-bottom:8px;">
      <textarea class="input" id="zoteroContent" style="min-height:90px;" placeholder="…ou collez ici le contenu du fichier .bib / .ris"></textarea>
      <div style="margin-top:10px;"><button class="btn" id="importZoteroBtn">Importer depuis Zotero</button></div>
      <div id="zoteroResult" style="margin-top:10px;"></div>
    </div>

    <div class="card pad">
      <h2 style="font-size:15px; margin:0 0 8px;">2. Sélectionner les articles de la bibliothèque</h2>
      <div id="litLibraryList" style="max-height:280px; overflow:auto; margin-bottom:12px;"></div>
      <div class="field">
        <label class="field-label">Sujet / angle de la revue (optionnel)</label>
        <input class="input" id="litTopic" placeholder="Ex. Dépendance aux subventions et performance financière des sociétés d'État">
      </div>
      <div style="margin-top:10px;"><button class="btn primary" id="genLitReviewBtn">3. Générer le brouillon (IA)</button></div>
      <div id="litReviewStatus" style="margin-top:10px;"></div>
    </div>
  `;

  async function refreshApiKeyStatus(){
    const statusEl = document.getElementById("apiKeyStatus");
    try{
      const s = await api("GET", "/api/settings");
      statusEl.textContent = s.anthropic_api_key_set
        ? `Clé enregistrée (${s.anthropic_api_key_preview}).`
        : "Aucune clé enregistrée — la génération IA (étape 3) ne fonctionnera pas tant qu'elle n'est pas ajoutée.";
    }catch(e){ statusEl.textContent = "Impossible de vérifier l'état de la clé."; }
  }
  refreshApiKeyStatus();
  document.getElementById("saveApiKeyBtn").addEventListener("click", async ()=>{
    const key = document.getElementById("apiKeyInput").value.trim();
    try{
      await api("POST", "/api/settings", { anthropic_api_key: key });
      document.getElementById("apiKeyInput").value = "";
      await refreshApiKeyStatus();
      toast(key ? "Clé API enregistrée." : "Clé API supprimée.");
    }catch(e){ errorToast(e); }
  });

  const previewEl = document.getElementById("importPreview");
  function showImportPreview(data){
    previewEl.innerHTML = `
      <div class="card" style="padding:12px; background:var(--surface-2);">
        <div class="faint" style="font-size:11px; margin-bottom:8px;">Aperçu importé (${escapeHtml(data.extraction)}) — vérifiez et complétez avant d'ajouter.</div>
        <div class="field"><label class="field-label">Titre</label><input class="input" id="impTitle" value="${escapeHtml(data.title||"")}"></div>
        <div class="row gap-10">
          <div class="field grow"><label class="field-label">Auteur(s)</label><input class="input" id="impAuthors" value="${escapeHtml(data.authors||"")}"></div>
          <div class="field" style="width:100px;"><label class="field-label">Année</label><input class="input" id="impYear" value="${escapeHtml(data.year||"")}"></div>
        </div>
        <div class="field"><label class="field-label">Source / revue</label><input class="input" id="impSource" value="${escapeHtml(data.source||"")}"></div>
        <div class="field"><label class="field-label">Lien / DOI</label><input class="input" id="impLink" value="${escapeHtml(data.link || data.doi || "")}"></div>
        <div class="field"><label class="field-label">Résumé / extrait (utilisé comme source pour l'IA)</label><textarea class="input" id="impSourceText" style="min-height:80px;">${escapeHtml(data.source_text||"")}</textarea></div>
        <button class="btn primary" id="confirmImportBtn">Ajouter à la bibliothèque</button>
      </div>`;
    document.getElementById("confirmImportBtn").addEventListener("click", async ()=>{
      const title = document.getElementById("impTitle").value.trim();
      if(!title){ toast("Le titre est obligatoire."); return; }
      try{
        await api("POST", "/api/library", {
          title,
          authors: document.getElementById("impAuthors").value.trim(),
          year: document.getElementById("impYear").value.trim(),
          source: document.getElementById("impSource").value.trim(),
          type: "Article",
          link: document.getElementById("impLink").value.trim(),
          notes: "Importé dans Revue de littérature IA.",
          source_text: document.getElementById("impSourceText").value.trim(),
        });
        await refreshState();
        previewEl.innerHTML = "";
        document.getElementById("importUrl").value = "";
        document.getElementById("importText").value = "";
        paintLitLibraryList();
        toast("Article ajouté à la bibliothèque.");
      }catch(e){ errorToast(e); }
    });
  }

  document.getElementById("importUrlBtn").addEventListener("click", async ()=>{
    const url = document.getElementById("importUrl").value.trim();
    if(!url){ toast("Collez d'abord un lien."); return; }
    previewEl.innerHTML = `<div class="muted" style="font-size:12.5px;"><span class="spinner" style="display:inline-block; margin-right:8px; vertical-align:middle;"></span>Récupération du lien…</div>`;
    try{
      const data = await api("POST", "/api/library/import", { url });
      showImportPreview(data);
    }catch(e){ errorToast(e); previewEl.innerHTML = ""; }
  });
  document.getElementById("importTextBtn").addEventListener("click", async ()=>{
    const text = document.getElementById("importText").value.trim();
    if(!text){ toast("Collez d'abord le texte de l'article."); return; }
    try{
      const data = await api("POST", "/api/library/import", { text });
      showImportPreview(data);
    }catch(e){ errorToast(e); }
  });

  const litLibraryList = document.getElementById("litLibraryList");
  const litSelected = new Set();
  function paintLitLibraryList(){
    if(!state.library.length){
      litLibraryList.innerHTML = `<div class="muted" style="font-size:13px;">Votre bibliothèque est vide. Importez un article ci-dessus ou ajoutez-en depuis « Bibliothèque »/« Recherche académique ».</div>`;
      return;
    }
    litLibraryList.innerHTML = state.library.map(l=>`
      <label class="checklist-item" style="cursor:pointer;">
        <input type="checkbox" data-lit="${l.id}" ${litSelected.has(l.id)?"checked":""} style="margin-top:3px; accent-color:var(--primary);">
        <span>
          <div style="font-weight:500; font-size:13.5px;">${escapeHtml(l.title)}</div>
          <div class="faint" style="font-size:11.5px;">${escapeHtml(l.authors)} · ${escapeHtml(l.year)}${l.source_text ? " · extrait disponible" : ""}</div>
        </span>
      </label>`).join("");
    litLibraryList.querySelectorAll("[data-lit]").forEach(cb=>{
      cb.addEventListener("change", e=>{
        if(e.target.checked) litSelected.add(e.target.dataset.lit);
        else litSelected.delete(e.target.dataset.lit);
      });
    });
  }
  paintLitLibraryList();

  document.getElementById("importBatchBtn").addEventListener("click", async ()=>{
    const urls = document.getElementById("batchUrls").value;
    const texts = document.getElementById("batchTexts").value;
    const resultEl = document.getElementById("batchResult");
    if(!urls.trim() && !texts.trim()){ toast("Collez au moins un lien ou un texte."); return; }
    resultEl.innerHTML = `<div class="muted" style="font-size:12.5px;"><span class="spinner" style="display:inline-block; margin-right:8px; vertical-align:middle;"></span>Import du lot en cours…</div>`;
    try{
      const res = await api("POST", "/api/library/import-batch", { urls, texts });
      await refreshState();
      paintLitLibraryList();
      document.getElementById("batchUrls").value = "";
      document.getElementById("batchTexts").value = "";
      const okLine = `${res.created.length} référence(s) ajoutée(s).`;
      const errLines = res.errors.map(e=>`⚠ ${escapeHtml(e.input)} — ${escapeHtml(e.error)}`).join("<br>");
      resultEl.innerHTML = `<div style="font-size:12.5px;">${okLine}${res.errors.length ? "<br>"+errLines : ""}</div>`;
      toast(okLine);
    }catch(e){ errorToast(e); resultEl.innerHTML = ""; }
  });

  document.getElementById("zoteroFile").addEventListener("change", (e)=>{
    const file = e.target.files && e.target.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = ()=>{ document.getElementById("zoteroContent").value = reader.result; };
    reader.readAsText(file);
  });
  document.getElementById("importZoteroBtn").addEventListener("click", async ()=>{
    const content = document.getElementById("zoteroContent").value;
    const resultEl = document.getElementById("zoteroResult");
    if(!content.trim()){ toast("Chargez ou collez d'abord un fichier .bib ou .ris."); return; }
    resultEl.innerHTML = `<div class="muted" style="font-size:12.5px;"><span class="spinner" style="display:inline-block; margin-right:8px; vertical-align:middle;"></span>Import depuis Zotero…</div>`;
    try{
      const res = await api("POST", "/api/library/import-zotero", { content });
      await refreshState();
      paintLitLibraryList();
      document.getElementById("zoteroContent").value = "";
      document.getElementById("zoteroFile").value = "";
      resultEl.innerHTML = `<div style="font-size:12.5px;">${res.count} référence(s) importée(s) depuis Zotero.</div>`;
      toast(`${res.count} référence(s) importée(s) depuis Zotero.`);
    }catch(e){ errorToast(e); resultEl.innerHTML = ""; }
  });

  document.getElementById("genLitReviewBtn").addEventListener("click", async ()=>{
    const statusEl = document.getElementById("litReviewStatus");
    if(!litSelected.size){ toast("Sélectionnez au moins un article."); return; }
    statusEl.innerHTML = `<div class="muted" style="font-size:12.5px;"><span class="spinner" style="display:inline-block; margin-right:8px; vertical-align:middle;"></span>Génération en cours via l'API Anthropic… (peut prendre une minute)</div>`;
    try{
      const doc = await api("POST", "/api/documents/literature-review", {
        article_ids: Array.from(litSelected),
        topic: document.getElementById("litTopic").value.trim(),
      });
      await refreshState();
      statusEl.innerHTML = "";
      toast("Brouillon généré — ouverture dans l'éditeur.");
      editingDocId = doc.id;
      navigate("editor");
    }catch(e){
      statusEl.innerHTML = `<div class="muted" style="font-size:12.5px; color:var(--critical);">${escapeHtml(e.message)}</div>`;
    }
  });
}

/* ---- Baromètre de consensus (literature-coverage heuristic, not real consensus) ---- */
function renderConsensus(){
  root.innerHTML = `
    <div>
      <h1 style="font-size:22px; margin:0 0 6px;">Baromètre de consensus</h1>
    </div>
    ${disclaimerBanner("Ce baromètre décrit la couverture de la littérature trouvée via OpenAlex/Crossref (volume, citations moyennes, étendue temporelle). Ce n'est pas une mesure du consensus scientifique réel sur le sujet.")}
    <div class="search-box">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="1.8"/><path d="M21 21l-4.5-4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
      <input class="input" id="consQuery" placeholder="Sujet à analyser…">
    </div>
    <div id="consResult"></div>
  `;
  const holder = document.getElementById("consResult");
  const input = document.getElementById("consQuery");
  let token = 0;
  async function run(q){
    const my = ++token;
    if(!q){ holder.innerHTML = ""; return; }
    holder.innerHTML = `<div class="muted"><span class="spinner" style="display:inline-block; margin-right:8px; vertical-align:middle;"></span>Analyse…</div>`;
    let r;
    try{ r = await api("GET", "/api/consensus?q=" + encodeURIComponent(q)); }
    catch(e){ if(my!==token) return; holder.innerHTML = `<div class="muted">${escapeHtml(e.message)}</div>`; return; }
    if(my !== token) return;
    holder.innerHTML = `
      <div class="card pad">
        <div style="font-weight:600; margin-bottom:10px;">${escapeHtml(r.label)}</div>
        <div class="stat-grid">
          <div class="card stat-card"><div class="stat-value num">${r.result_count}</div><div class="stat-label">Publications trouvées</div></div>
          <div class="card stat-card"><div class="stat-value num">${r.avg_citations}</div><div class="stat-label">Citations moyennes</div></div>
          <div class="card stat-card"><div class="stat-value num">${r.year_min ?? "—"}–${r.year_max ?? "—"}</div><div class="stat-label">Étendue temporelle</div></div>
        </div>
      </div>`;
  }
  input.addEventListener("input", debounce(e=>run(e.target.value.trim()), 500));
}

/* ---- Audit qualité (real heuristic writing metrics) ---- */
function renderAudit(){
  root.innerHTML = `
    <h1 style="font-size:22px; margin:0;">Audit qualité</h1>
    <div class="two-col">
      <div class="card pad" style="display:flex; flex-direction:column; gap:12px;">
        <div class="field">
          <label class="field-label">Collez un texte à auditer</label>
          <textarea class="input" id="auditInput" style="min-height:220px;" placeholder="Collez un paragraphe ou un document entier…"></textarea>
        </div>
        <button class="btn primary" id="runAuditBtn">Analyser</button>
      </div>
      <div class="card pad" id="auditResultCard" style="min-height:160px; display:flex; align-items:center; justify-content:center;">
        <div class="muted" style="font-size:13.5px; text-align:center;">Le résultat de l'audit apparaîtra ici.</div>
      </div>
    </div>
  `;
  document.getElementById("runAuditBtn").addEventListener("click", async ()=>{
    const text = document.getElementById("auditInput").value.trim();
    if(!text){ toast("Collez d'abord un texte."); return; }
    let r;
    try{ r = await api("POST", "/api/quality-audit", { text }); } catch(e){ errorToast(e); return; }
    const card = document.getElementById("auditResultCard");
    card.style.display = "block";
    card.innerHTML = `
      <div class="stat-grid" style="margin-bottom:12px;">
        <div class="card stat-card"><div class="stat-value num">${r.readability_score}</div><div class="stat-label">${escapeHtml(r.readability_label)}</div></div>
        <div class="card stat-card"><div class="stat-value num">${r.avg_sentence_length}</div><div class="stat-label">Mots / phrase</div></div>
        <div class="card stat-card"><div class="stat-value num">${r.lexical_diversity}</div><div class="stat-label">Richesse lexicale</div></div>
        <div class="card stat-card"><div class="stat-value num">${r.passive_ratio}%</div><div class="stat-label">Tournures passives</div></div>
      </div>
      <div>${r.flags.map(f=>`
        <div class="checklist-item">
          ${f.ok
            ? `<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="var(--success)" stroke-width="1.8"/><path d="M8 12.5l2.5 2.5L16 9.5" stroke="var(--success)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
            : `<svg width="17" height="17" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="var(--warning)" stroke-width="1.8"/><path d="M12 8v5M12 16v.1" stroke="var(--warning)" stroke-width="1.8" stroke-linecap="round"/></svg>`}
          <span>
            <div style="font-size:13.5px; font-weight:500;">${escapeHtml(f.label)}</div>
            ${!f.ok ? `<div class="faint" style="font-size:12px;">${escapeHtml(f.hint)}</div>` : ""}
          </span>
        </div>`).join("")}
      </div>`;
  });
}

/* ---- Indicateurs de style (replaces "AI detection" — explicitly not one) ---- */
function renderStyleIndicators(){
  root.innerHTML = `
    <h1 style="font-size:22px; margin:0;">Indicateurs de style</h1>
    ${disclaimerBanner("Ces signaux sont purement statistiques et indicatifs. Aucun outil, y compris celui-ci, ne peut détecter de façon fiable si un texte a été écrit par une IA. Ne vous en servez pas pour accuser qui que ce soit de fraude.")}
    <div class="two-col">
      <div class="card pad" style="display:flex; flex-direction:column; gap:12px;">
        <div class="field">
          <label class="field-label">Collez un texte</label>
          <textarea class="input" id="styleInput" style="min-height:200px;"></textarea>
        </div>
        <button class="btn primary" id="runStyleBtn">Analyser</button>
      </div>
      <div class="card pad" id="styleResultCard" style="min-height:160px; display:flex; align-items:center; justify-content:center;">
        <div class="muted" style="font-size:13.5px; text-align:center;">Le résultat apparaîtra ici.</div>
      </div>
    </div>
  `;
  document.getElementById("runStyleBtn").addEventListener("click", async ()=>{
    const text = document.getElementById("styleInput").value.trim();
    if(!text){ toast("Collez d'abord un texte."); return; }
    let r;
    try{ r = await api("POST", "/api/style-indicators", { text }); } catch(e){ errorToast(e); return; }
    const card = document.getElementById("styleResultCard");
    card.style.display = "block";
    card.innerHTML = r.signals.map(s=>`
      <div class="row between" style="padding:10px 0; border-bottom:1px solid var(--border);">
        <div>
          <div style="font-size:13.5px; font-weight:500;">${escapeHtml(s.label)}</div>
          ${s.note ? `<div class="faint" style="font-size:12px;">${escapeHtml(s.note)}</div>` : ""}
        </div>
        <div class="num" style="font-weight:600;">${escapeHtml(String(s.value))}</div>
      </div>`).join("");
  });
}

/* ---- Similarité locale (replaces "plagiarism checker" — local corpus only) ---- */
function renderSimilarity(){
  root.innerHTML = `
    <h1 style="font-size:22px; margin:0;">Similarité (locale)</h1>
    ${disclaimerBanner("Comparaison locale uniquement, contre vos propres documents et références enregistrées. Aucune base de données externe ni le web ne sont consultés : ceci n'est pas un détecteur de plagiat académique complet.")}
    <div class="two-col">
      <div class="card pad" style="display:flex; flex-direction:column; gap:12px;">
        <div class="field">
          <label class="field-label">Collez un texte à comparer</label>
          <textarea class="input" id="simInput" style="min-height:200px;"></textarea>
        </div>
        <button class="btn primary" id="runSimBtn">Comparer à ma bibliothèque</button>
      </div>
      <div class="card pad" id="simResultCard" style="min-height:160px; display:flex; align-items:center; justify-content:center;">
        <div class="muted" style="font-size:13.5px; text-align:center;">Le résultat apparaîtra ici.</div>
      </div>
    </div>
  `;
  document.getElementById("runSimBtn").addEventListener("click", async ()=>{
    const text = document.getElementById("simInput").value.trim();
    if(!text){ toast("Collez d'abord un texte."); return; }
    let r;
    try{ r = await api("POST", "/api/similarity", { text }); } catch(e){ errorToast(e); return; }
    const card = document.getElementById("simResultCard");
    card.style.display = "block";
    if(!r.matches.length){
      card.innerHTML = `<div class="muted" style="text-align:center;">Aucun chevauchement notable avec vos documents ou références enregistrés.</div>`;
      return;
    }
    card.innerHTML = r.matches.map(m=>`
      <div class="row between" style="padding:10px 0; border-bottom:1px solid var(--border);">
        <div style="font-size:13.5px; font-weight:500;">${escapeHtml(m.label || "(sans titre)")}</div>
        <span class="pill ${m.overlap_pct>=50?"critical":m.overlap_pct>=20?"warning":"neutral"}">${m.overlap_pct}%</span>
      </div>`).join("");
  });
}

/* ---- Réécriture (mechanical synonym substitution — not generative AI) ---- */
function renderRewrite(){
  root.innerHTML = `
    <h1 style="font-size:22px; margin:0;">Réécriture</h1>
    ${disclaimerBanner("Reformulation mécanique par substitution de synonymes courants (pas une IA générative). Relisez et adaptez le résultat.")}
    <div class="two-col">
      <div class="card pad" style="display:flex; flex-direction:column; gap:12px;">
        <div class="field">
          <label class="field-label">Texte d'origine</label>
          <textarea class="input" id="rwInput" style="min-height:220px;"></textarea>
        </div>
        <button class="btn primary" id="runRwBtn">Reformuler</button>
      </div>
      <div class="card pad" style="display:flex; flex-direction:column; gap:12px;">
        <div class="field">
          <label class="field-label">Résultat</label>
          <textarea class="input" id="rwOutput" style="min-height:220px;" readonly placeholder="Le résultat apparaîtra ici."></textarea>
        </div>
        <span class="faint" id="rwMeta" style="font-size:12px;"></span>
      </div>
    </div>
  `;
  document.getElementById("runRwBtn").addEventListener("click", async ()=>{
    const text = document.getElementById("rwInput").value.trim();
    if(!text){ toast("Collez d'abord un texte."); return; }
    let r;
    try{ r = await api("POST", "/api/rewrite", { text }); } catch(e){ errorToast(e); return; }
    document.getElementById("rwOutput").value = r.rewritten;
    document.getElementById("rwMeta").textContent = r.changed_word_count + " mot(s) remplacé(s) par un synonyme.";
  });
}

/* ---- Atelier de données (real pandas-backed CSV stats) ---- */
function renderDatalab(){
  root.innerHTML = `
    <h1 style="font-size:22px; margin:0;">Atelier de données</h1>
    <div class="card pad" style="display:flex; flex-direction:column; gap:12px;">
      <div class="field">
        <label class="field-label">Collez des données CSV (première ligne = en-têtes)</label>
        <textarea class="input" id="csvInput" style="min-height:160px; font-family:var(--font-mono, monospace);" placeholder="colonne_a,colonne_b&#10;1,x&#10;2,y"></textarea>
      </div>
      <button class="btn primary" id="runCsvBtn" style="align-self:flex-start;">Analyser</button>
    </div>
    <div id="csvResult"></div>
  `;
  document.getElementById("runCsvBtn").addEventListener("click", async ()=>{
    const csv = document.getElementById("csvInput").value;
    if(!csv.trim()){ toast("Collez d'abord des données CSV."); return; }
    let r;
    try{ r = await api("POST", "/api/datalab/analyze", { csv }); } catch(e){ errorToast(e); return; }
    const holder = document.getElementById("csvResult");
    holder.innerHTML = `
      <div class="card pad table-wrap">
        <div class="faint" style="font-size:12.5px; margin-bottom:10px;">${r.row_count} ligne(s) · ${r.column_count} colonne(s)</div>
        <table class="data-table">
          <thead><tr><th>Colonne</th><th>Type</th><th>N</th><th>Moyenne / Top</th><th>Écart-type / Unique</th><th>Min / Fréq.</th><th>Max / —</th></tr></thead>
          <tbody>
            ${r.columns.map(c=> c.kind === "numérique" ? `
              <tr><td>${escapeHtml(c.name)}</td><td>${c.kind}</td><td class="num">${c.count}</td><td class="num">${c.mean}</td><td class="num">${c.std}</td><td class="num">${c.min}</td><td class="num">${c.max}</td></tr>
            ` : `
              <tr><td>${escapeHtml(c.name)}</td><td>${c.kind}</td><td class="num">${c.count}</td><td>${escapeHtml(c.top)}</td><td class="num">${c.unique}</td><td class="num">${c.top_freq}</td><td>—</td></tr>
            `).join("")}
          </tbody>
        </table>
      </div>`;
  });
}

/* ===================== Init ===================== */
(async function init(){
  try{
    await refreshState();
  }catch(e){
    root.innerHTML = `<div class="card pad" style="text-align:center;">
      <h2>Serveur introuvable</h2>
      <p class="muted">${escapeHtml(e.message)}</p>
    </div>`;
    return;
  }
  render();
})();
})();
