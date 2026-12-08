/* =====================================================================
   GESTÃO · Lanche Paiva
   Cardápio editável + Financeiro + Relatório do contador
   • Usa o mesmo banco (DB) do cardápio e do painel.
   • No cardápio (index.html): aplica as edições feitas pelo dono.
   • No painel (painel.html): cria as telas "Editar cardápio",
     "Financeiro" e "Contador / IR" no menu lateral.
   ===================================================================== */
(function () {
"use strict";
const ID = LOJA_ID, ON = DB.modo === "online", DEMO = DB.modo === "demo";
/* o painel usa uma conexão própria (window.FBAPP, login separado por loja); o cardápio usa a padrão */
const FS = ON ? (window.FBAPP || firebase.app()).firestore() : null, LJ = ON ? FS.collection("lojas").doc(ID) : null;
const lsG = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const clone = o => JSON.parse(JSON.stringify(o || {}));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* ---------- modo demonstração: guarda no navegador e avisa as outras abas ---------- */
const SUBS = {}; let BC = null;
try { BC = new BroadcastChannel("gestao_" + ID); BC.onmessage = e => avisa(e.data); } catch (e) {}
function avisa(k) { (SUBS[k] || []).forEach(f => f()); }
addEventListener("storage", e => { for (const k in SUBS) if (e.key === "demo_" + k + "_" + ID) avisa(k); });
function dSub(k, d, cb) { const f = () => cb(lsG("demo_" + k + "_" + ID, d)); (SUBS[k] = SUBS[k] || new Set()).add(f); setTimeout(f, 0); return () => SUBS[k].delete(f); }
function dSet(k, v) { const ok = lsS("demo_" + k + "_" + ID, v); BC && BC.postMessage(k); avisa(k); if (!ok) throw new Error("Sem espaço neste navegador para salvar (fotos muito grandes?)."); }
const semServidor = () => { throw new Error("Sem conexão com o servidor. Verifique a internet e recarregue a página."); };

/* ---------- banco ---------- */
const API = {
  ouvirCardapio(cb) {
    if (ON) return LJ.collection("config").doc("cardapio").onSnapshot(s => cb(s.exists ? s.data() : {}), e => { console.warn(e); cb(null); });
    if (DEMO) return dSub("cardapio", {}, cb); cb(null); return () => {};
  },
  async salvarCardapio(ed) {
    ed = { ...ed, atualizado: Date.now() };
    if (ON) return LJ.collection("config").doc("cardapio").set(ed);
    if (DEMO) return dSet("cardapio", ed); semServidor();
  },
  ouvirFotos(cb) {
    if (ON) return LJ.collection("config").where("tipo", "==", "foto").onSnapshot(q => { const o = {}; q.forEach(d => o[d.id] = d.data().img); cb(o); }, e => { console.warn(e); cb(null); });
    if (DEMO) return dSub("fotos", {}, cb); cb(null); return () => {};
  },
  async salvarFoto(id, img) {
    if (ON) return LJ.collection("config").doc(id).set({ tipo: "foto", img, em: Date.now() });
    if (DEMO) { const o = lsG("demo_fotos_" + ID, {}); o[id] = img; return dSet("fotos", o); } semServidor();
  },
  async apagarFoto(id) {
    if (!id) return;
    if (ON) return LJ.collection("config").doc(id).delete();
    if (DEMO) { const o = lsG("demo_fotos_" + ID, {}); delete o[id]; dSet("fotos", o); }
  },
  ouvirLanc(cb) {
    if (ON) return LJ.collection("lancamentos").onSnapshot(q => cb(q.docs.map(d => ({ ...d.data(), id: d.id }))), e => { console.warn(e); cb(null, e); });
    if (DEMO) return dSub("lanc", [], cb); cb(null); return () => {};
  },
  async salvarLanc(l) {
    if (ON) { const c = LJ.collection("lancamentos"), ref = l.id ? c.doc(l.id) : c.doc(), x = { ...l, id: ref.id }; await ref.set(x); return x; }
    if (!DEMO) semServidor();
    const a = lsG("demo_lanc_" + ID, []), x = { ...l, id: l.id || "l" + uid() }, i = a.findIndex(y => y.id === x.id);
    if (i >= 0) a[i] = x; else a.push(x); dSet("lanc", a); return x;
  },
  async apagarLanc(id) {
    if (ON) return LJ.collection("lancamentos").doc(id).delete();
    if (DEMO) dSet("lanc", lsG("demo_lanc_" + ID, []).filter(x => x.id !== id));
  },
  /* mesas do salão: config/mesas = { lista: ["1","2",…], ocupadas: { "5": { id, num, t } } }
     a lista é editada no painel (➕/✕); "ocupadas" é escrita pelo painel e o cardápio lê para bloquear a mesa até o pagamento */
  ouvirMesas(cb) {
    if (ON) return LJ.collection("config").doc("mesas").onSnapshot(s => cb(s.exists ? s.data() : {}), e => { console.warn(e); cb(null); });
    if (DEMO) return dSub("mesas", {}, cb); cb(null); return () => {};
  },
  async salvarMesas(l) {
    const lista = l.map(String);
    if (ON) return LJ.collection("config").doc("mesas").set({ lista, atualizado: Date.now() }, { mergeFields: ["lista", "atualizado"] });
    if (DEMO) return dSet("mesas", { ...lsG("demo_mesas_" + ID, {}), lista }); semServidor();
  },
  async salvarOcupadas(ocupadas) {
    if (ON) return LJ.collection("config").doc("mesas").set({ ocupadas, atualizado: Date.now() }, { mergeFields: ["ocupadas", "atualizado"] });
    if (DEMO) return dSet("mesas", { ...lsG("demo_mesas_" + ID, {}), ocupadas }); semServidor();
  },
  async pedidos(a, b) {
    if (ON) { const q = await LJ.collection("pedidos").where("dia", ">=", a).where("dia", "<=", b).get(); return q.docs.map(d => d.data()); }
    return lsG("demo_pedidos_" + ID, []).filter(p => p.dia >= a && p.dia <= b);
  }
};

/* ---------- regras das edições (usadas pelo cardápio e pelo painel) ----------
   cardapio = {
     itens:      { "Seção|Nome original": { n, d, p:[{l,v}], foto, oculto } },
     novos:      [ { uid, s, n, d, p:[{l,v}], ad, foto, oculto } ],
     pizza:      { "Sabor": { d, v:[média, grande, família], oculto } },
     pizzaNovos: [ { uid, n, d, v:[média, grande, família], oculto } ],
     adicionais: [ { n, v } ]
   } */
const precos = (p, base) => (Array.isArray(p) ? p : []).map((x, i) => [String((x && x.l) ?? (base && base[i] ? base[i][0] : "")), Number(x && x.v) || 0]);
/* opções que o cliente escolhe (sabores do refrigerante, complementos da salada, leite do suco…)
   gravadas como op: [ { t, o:[{n,v}], min:0|1, max } ] em itens[chave].op ou novos[].op (o Firestore não aceita lista dentro de lista) */
const limpaOp = a => (Array.isArray(a) ? a : []).map(g => {
  const o = (Array.isArray(g && g.o) ? g.o : []).filter(x => x && String(x.n || "").trim()).map(x => [String(x.n).trim(), Number(x.v) || 0]);
  const min = g && Number(g.min) > 0 ? 1 : 0, max = Math.max(1, Math.min(o.length, Number(g && g.max) || 1));
  return { t: String((g && g.t) || "").trim(), o, min, max, h: min ? (max > 1 ? `escolha até ${max}` : "escolha 1") : (max > 1 ? "opcional · escolha quantos quiser" : "opcional · escolha 1") };
}).filter(g => g.t && g.o.length);
const opDe = g => (Array.isArray(g) ? g : []).filter(x => x && x.t !== "Adicionais").map(x => ({ t: x.t, o: (x.o || []).map(([n, v]) => ({ n, v: Number(v) || 0 })), min: x.min > 0 ? 1 : 0, max: Number(x.max) || 1 }));

/* =====================================================================
   1) CARDÁPIO DO CLIENTE
   ===================================================================== */
function liga(o) {
  const ORIG = o.ITENS.map(it => ({ ...it })), OPZ = o.PZ.map(z => z.slice()), OAD = o.AD.map(a => a.slice()), OSEC = o.SECOES.map(s => s.slice());
  let ED = lsG("cache_cardapio_" + ID, {}) || {}, FT = lsG("cache_fotos_" + ID, {}) || {};
  const GAD = { t: "Adicionais", o: o.AD, min: 0, max: 99, h: "opcional · escolha quantos quiser" };
  function aplica() {
    const mi = ED.itens || {};
    const l = ORIG.map(it => {
      const v = mi[it.key]; if (!v) return { ...it }; if (v.oculto) return null;
      const n = { ...it };
      if (v.n) n.n = v.n;
      if (typeof v.d === "string") n.d = v.d;
      if (Array.isArray(v.p) && v.p.length === it.p.length) n.p = precos(v.p, it.p).map((x, i) => [it.pz ? it.p[i][0] : x[0], x[1]]);
      if (v.foto && FT[v.foto]) n.foto = FT[v.foto];
      if (Array.isArray(v.op) && !it.pz) n.g = [...(it.g || []).filter(g => g.t === "Adicionais"), ...limpaOp(v.op)];
      return n;
    }).filter(Boolean);
    (ED.novos || []).forEach(v => {
      if (v.oculto || !v.n || !Array.isArray(v.p) || !v.p.length) return;
      l.push({ s: v.s, n: v.n, d: v.d || "", p: precos(v.p), g: [...(v.ad ? [GAD] : []), ...limpaOp(v.op)], id: "n" + v.uid, key: "novo|" + v.uid, foto: (v.foto && FT[v.foto]) || "" });
    });
    o.ITENS.splice(0, o.ITENS.length, ...l);
    /* refrigerantes com sabor cadastrado: o cliente escolhe o sabor na hora, não precisa mais escrever nas observações */
    o.SECOES.forEach((s, i) => { if (s[0] !== "refri" && s[0] !== "suco") return; const s0 = OSEC[i];
      if (s[0] === "refri") s[2] = l.some(it => it.s === "refri" && (it.g || []).some(g => /sabor/i.test(g.t))) ? "Toque no refrigerante para escolher o sabor." : s0[2];
      if (s[0] === "suco") s[2] = l.some(it => it.s === "suco" && (it.g || []).some(g => /leite/i.test(g.t))) ? "500 ml ou 1 litro · com ou sem leite" : "500 ml ou 1 litro"; });
    const pz = ED.pizza || {};
    const zz = OPZ.filter(z => !(pz[z[0]] && pz[z[0]].oculto)).map(z => {
      const v = pz[z[0]]; if (!v) return z.slice();
      return [z[0], typeof v.d === "string" ? v.d : z[1], ...(Array.isArray(v.v) && v.v.length === 3 ? v.v.map(Number) : z.slice(2))];
    });
    (ED.pizzaNovos || []).forEach(v => { if (!v.oculto && v.n && Array.isArray(v.v) && v.v.length === 3) zz.push([v.n, v.d || "", ...v.v.map(Number)]); });
    o.PZ.splice(0, o.PZ.length, ...zz);
    const ad = Array.isArray(ED.adicionais) ? ED.adicionais.filter(a => a && a.n).map(a => [String(a.n), Number(a.v) || 0]) : OAD.map(a => a.slice());
    o.AD.splice(0, o.AD.length, ...ad);
  }
  aplica();
  let t = null;
  const refaz = () => { clearTimeout(t); t = setTimeout(() => { aplica(); try { o.refaz(); } catch (e) { console.warn(e); } }, 30); };
  API.ouvirCardapio(ed => { if (!ed || JSON.stringify(ed) === JSON.stringify(ED)) return; ED = ed; lsS("cache_cardapio_" + ID, ed); refaz(); });
  API.ouvirFotos(f => { if (!f || JSON.stringify(f) === JSON.stringify(FT)) return; FT = f; if (!lsS("cache_fotos_" + ID, f)) try { localStorage.removeItem("cache_fotos_" + ID); } catch (e) {} refaz(); });
  window.EDICOES.orig = { ITENS: ORIG, PZ: OPZ, AD: OAD, SECOES: o.SECOES };
  const st = document.createElement("style");
  st.textContent = ".it .fz{width:64px;height:64px;border-radius:14px;object-fit:cover;flex:none;box-shadow:0 2px 8px rgba(0,0,0,.12)}"
    + "#txL{display:none;justify-content:space-between;padding:10px 4px 0;font-size:14px;font-weight:700;color:var(--mut,#7c6656)}#txL.on{display:flex}#txL small{display:block;font-weight:600;font-size:12px}"
    + "#fBairroS{grid-column:1/-1}#fBairroS+#fBairro{grid-column:1/-1}";
  document.head.appendChild(st);

  /* ---------- bairros e taxa de entrega ---------- */
  const fmt = v => "R$ " + Number(v || 0).toFixed(2).replace(".", ",");
  const ent = () => ED.entrega || {};
  const bairros = () => (ent().bairros || []).filter(b => b && b.n && !b.oculto);
  const taxa = (nome, sub) => { const b = bairros().find(x => x.n === nome); if (!b) return 0; const g = Number(ent().gratisAcima) || 0; return g > 0 && sub >= g ? 0 : Number(b.taxa) || 0; };
  let LAST = { sub: 0, mod: "" }, SIG = "";
  function montaSel() {
    const inp = document.getElementById("fBairro"); if (!inp) return;
    const l = bairros(), sig = JSON.stringify([l, !!ent().outros, ent().gratisAcima || 0]); if (sig === SIG && (l.length ? document.getElementById("fBairroS") : true)) return; SIG = sig;
    let s = document.getElementById("fBairroS");
    if (!l.length) { if (s) s.remove(); inp.style.display = ""; inp.placeholder = "Bairro"; return; }
    if (!s) { s = document.createElement("select"); s.id = "fBairroS"; s.className = "in2"; s.setAttribute("aria-label", "Bairro"); inp.parentNode.insertBefore(s, inp);
      s.onchange = () => { const out = s.value === "__outro"; inp.style.display = out ? "" : "none"; inp.value = out ? "" : s.value; if (out) inp.focus(); mostraTaxa(LAST.sub, LAST.mod); }; }
    const g = Number(ent().gratisAcima) || 0;
    s.innerHTML = `<option value="">Escolha o seu bairro${g > 0 ? ` · entrega grátis acima de ${fmt(g)}` : ""}</option>` + l.map(b => `<option value="${String(b.n).replace(/"/g, "&quot;")}">${String(b.n).replace(/</g, "&lt;")} · ${Number(b.taxa) > 0 ? fmt(b.taxa) : "entrega grátis"}</option>`).join("")
      + (ent().outros ? `<option value="__outro">Outro bairro (taxa combinada no WhatsApp)</option>` : "");
    inp.placeholder = "Digite o seu bairro"; sincroniza();
  }
  function sincroniza() { /* coloca no seletor o bairro salvo no celular do cliente */
    const inp = document.getElementById("fBairro"), s = document.getElementById("fBairroS"); if (!inp || !s) return;
    if (bairros().some(b => b.n === inp.value)) { s.value = inp.value; inp.style.display = "none"; }
    else if (inp.value && ent().outros) { s.value = "__outro"; inp.style.display = ""; }
    else { s.value = ""; inp.value = ""; inp.style.display = "none"; }
  }
  function mostraTaxa(sub, mod) {
    const sync = sub === undefined; if (!sync) LAST.sub = sub; if (mod !== undefined) LAST.mod = mod;
    montaSel(); if (sync) sincroniza();
    const tot = document.querySelector("#mC .tot"); if (!tot) return;
    let ln = document.getElementById("txL"); if (!ln) { ln = document.createElement("div"); ln.id = "txL"; tot.parentNode.insertBefore(ln, tot); }
    const nome = (document.getElementById("fBairro") || {}).value || "", ativo = LAST.mod === "entrega" && bairros().length > 0;
    const tx = ativo ? taxa(nome, LAST.sub) : 0, g = Number(ent().gratisAcima) || 0, s = document.getElementById("fBairroS");
    ln.classList.toggle("on", ativo);
    ln.innerHTML = !ativo ? "" : s && s.value === "__outro" ? `<span>🛵 Taxa de entrega</span><span>a combinar</span>`
      : !nome ? `<span>🛵 Taxa de entrega<small>escolha o bairro</small></span><span>—</span>`
      : `<span>🛵 Taxa de entrega · ${nome.replace(/</g, "&lt;")}${g > 0 && LAST.sub >= g ? "<small>grátis acima de " + fmt(g) + " 🎉</small>" : g > 0 && tx > 0 ? `<small>falta ${fmt(g - LAST.sub)} para a entrega grátis</small>` : ""}</span><span>${tx > 0 ? fmt(tx) : "grátis"}</span>`;
    const tt = document.getElementById("tot"); if (tt) tt.textContent = fmt(LAST.sub + tx);
  }
  window.EDICOES.taxa = taxa; window.EDICOES.mostraTaxa = mostraTaxa;
}
window.EDICOES = { liga, api: API, taxa: () => 0, mostraTaxa: () => {} };

/* =====================================================================
   2) PAINEL DO DONO
   ===================================================================== */
if (!document.getElementById("sb") || typeof mostra !== "function") return;

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const R = v => (Number(v) < -0.004 ? "− " : "") + "R$ " + Math.abs(Number(v || 0)).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const R2 = v => Number(v || 0).toFixed(2).replace(".", ",");
const num = s => { s = String(s ?? "").trim().replace(/[^\d,.-]/g, ""); if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); const n = parseFloat(s); return isFinite(n) ? Math.round(n * 100) / 100 : NaN; };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hoje = () => hojeISO();
const addDias = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const fimMes = ym => { const [y, m] = ym.split("-").map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
const dBR = iso => iso ? iso.split("-").reverse().join("/") : "";
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const nomeMes = ym => { const [y, m] = ym.split("-"); return MESES[+m - 1] + " de " + y; };
function aviso(t, ms) { const e = $("#gToast"); e.textContent = t; e.classList.add("on"); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove("on"), ms || 2200); }
const erroTxt = e => { const c = (e && (e.code || e.message)) || ""; return /permission/i.test(c) ? "O banco recusou a gravação (permissão). Confira as regras do Firestore para esta loja." : (e && e.message) || "Não foi possível salvar."; };

/* ---------- estilos das telas novas ---------- */
const css = document.createElement("style");
css.textContent = `
.gv{display:none}
.gk{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:4px 0 14px}
.gk div{padding:13px 15px;border-radius:16px;background:var(--cbg,var(--pn));border:1px solid var(--ln2,var(--ln))}
.gk small{display:block;font-size:12px;font-weight:700;color:var(--mu)}.gk b{display:block;font-size:21px;font-weight:800;margin-top:2px;font-variant-numeric:tabular-nums}
.gk .pos b{color:#22c55e}.gk .neg b{color:#ef4444}
.gcard{padding:14px 16px;border-radius:16px;background:var(--cbg,var(--pn));border:1px solid var(--ln2,var(--ln));margin-bottom:14px}
.gcard h4{font-size:14.5px;margin-bottom:10px;color:var(--tx)}
.ggrid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.ggrid .gcard{margin-bottom:0}.ggrid{margin-bottom:14px}
.gbar{display:grid;grid-template-columns:130px 1fr 96px;gap:10px;align-items:center;font-size:13px;margin:7px 0}
.gbar i{display:block;height:10px;border-radius:6px;background:var(--y);min-width:2px}.gbar.r i{background:#ef4444}
.gbar span:last-child{text-align:right;font-weight:800;font-variant-numeric:tabular-nums}
.gper{display:flex;gap:6px;flex-wrap:wrap}.gper button.on{background:var(--y);color:#1a1205;border-color:var(--y)}
.gtb{width:100%;border-collapse:collapse;font-size:13px}.gtb th{text-align:left;color:var(--mu);font-weight:700;padding:6px 8px;border-bottom:1px solid var(--ln2,var(--ln))}
.gtb td{padding:8px;border-bottom:1px solid var(--ln2,var(--ln));vertical-align:middle}.gtb td.v,.gtb th.v{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.gtb .neg{color:#ef4444}.gtb .pos{color:#22c55e}
.gx{padding:6px 9px;border-radius:10px;border:1px solid var(--ln2,var(--ln));font-size:12px;font-weight:700}
.gx.ok{border-color:#22c55e;color:#22c55e}.gx.rm{color:#ef4444}
.gvz{color:var(--mu);font-size:13px;padding:6px 0}
.gir{display:flex;align-items:center;gap:12px;padding:10px 14px;border-top:1px solid var(--ln2,var(--ln))}
.gir .ft{width:52px;height:52px;border-radius:12px;object-fit:cover;flex:none;background:rgba(255,255,255,.06);display:grid;place-items:center;font-size:24px}
.gir .nm{flex:1;min-width:0}.gir .nm b{display:block;font-size:14.5px}.gir .nm small{display:block;color:var(--mu);font-size:12.5px;margin-top:2px}
.gir.off{opacity:.5}.gtag{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:800;background:rgba(242,183,5,.18);color:var(--y2,#ffd54a);vertical-align:middle}
.gtag.nv{background:rgba(34,197,94,.18);color:#4ade80}.gtag.oc{background:rgba(239,68,68,.18);color:#f87171}
#gMdl .bx{width:min(560px,100%);max-height:92vh;overflow:auto}
.gfm label{display:block;font-size:12.5px;font-weight:800;color:var(--mu);margin:12px 0 5px}
.gfm input:not([type=checkbox]):not([type=file]),.gfm textarea,.gfm select,#gCard input,#gFin input,#gCont input,#gCont select{width:100%;padding:11px 12px;border-radius:12px;border:1px solid var(--ln2,var(--ln));background:var(--mbg,#110505);color:var(--tx);font:inherit;font-size:14.5px}
#gCard .ih input,#gFin .ih input,#gCont .ih input,#gCont .ih select{width:auto;flex:1 1 180px}
.gfm textarea{resize:vertical;min-height:64px}
.gfoto{display:flex;gap:14px;align-items:center}.gfoto .pv{width:110px;height:110px;border-radius:16px;object-fit:cover;flex:none;background:rgba(255,255,255,.06);display:grid;place-items:center;font-size:40px}
.gfoto .bt{display:flex;flex-direction:column;gap:6px;align-items:flex-start}.gfoto small{color:var(--mu);font-size:12px}
.gpr{display:grid;grid-template-columns:1fr 130px 34px;gap:8px;margin-bottom:8px}.gpr.um{grid-template-columns:160px}.gpr.pz{grid-template-columns:1fr 1fr 1fr}
.gpz{padding:12px;border-radius:14px;border:1px solid var(--ln2,var(--ln));margin-bottom:10px}.gpz .top2{display:flex;gap:8px;align-items:center;margin-bottom:8px}.gpz .top2 b{flex:1}
.gfb{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}.gfb .big{flex:1 1 200px;width:auto}
.gck{display:flex;align-items:center;gap:8px;margin-top:12px;font-size:14px;font-weight:700}.gck input{width:18px;height:18px}
.gerr{color:#f87171;font-size:13px;font-weight:700;margin-top:10px;min-height:16px}
#gToast{position:fixed;left:50%;bottom:22px;z-index:90;transform:translate(-50%,160%);padding:12px 18px;border-radius:14px;background:#16a34a;color:#fff;font-weight:800;font-size:14px;transition:transform .3s;box-shadow:0 10px 24px rgba(0,0,0,.3);max-width:92vw}
#gToast.on{transform:translate(-50%,0)}
.gir small.gop{color:var(--y2,#ffd54a);font-weight:700}
.gexc{margin-top:14px;border-radius:16px;border:1px dashed var(--ln2,var(--ln));padding:10px 4px}.gexc summary{cursor:pointer;font-weight:800;font-size:14px;color:var(--mu);padding:4px 10px}
.gopg{padding:12px;border-radius:14px;border:1px solid var(--ln2,var(--ln));margin-bottom:10px;background:rgba(255,255,255,.02)}.gopg .top2{display:flex;gap:8px;align-items:center;margin-bottom:8px}
.gopg .gck{margin-top:6px}.gopv{display:grid;grid-template-columns:1fr 110px 34px;gap:8px;margin-bottom:8px}
.gmx{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:8px}.gmx th{font-size:11.5px;color:var(--mu);font-weight:800;padding:4px;text-align:center;line-height:1.2}.gmx th:first-child{text-align:left}
.gmx td{padding:4px;border-top:1px solid var(--ln2,var(--ln));text-align:center}.gmx td:first-child{text-align:left}.gmx td input[type=checkbox]{width:20px;height:20px}
#gMb .gmx td input.mxn{width:100%;min-width:110px;padding:8px 10px}#gMb .gmx td input.mxv{width:84px;padding:8px 10px}
.gmxw{overflow-x:auto}
@media(max-width:700px){.ggrid{grid-template-columns:1fr}.gbar{grid-template-columns:96px 1fr 84px}.gtb .hm{display:none}.gfoto .pv{width:90px;height:90px}.gpr{grid-template-columns:1fr 100px 34px}}
`;
document.head.appendChild(css);

/* ---------- menu e telas ---------- */
/* ordem: … Motoboys · Editar cardápio · Bairros e taxas · Impressora · Financeiro · Contador / IR */
$("#bImp").insertAdjacentHTML("beforebegin",
  `<button class="vbtn" id="gbCard">🍔 Editar cardápio</button><button class="vbtn" id="gbBair">🛵 Bairros e taxas</button>`);
$("#bImp").insertAdjacentHTML("afterend",
  `<button class="vbtn" id="gbFin">💰 Financeiro</button><button class="vbtn" id="gbCont">📑 Contador / IR</button>`);
$(".mn").insertAdjacentHTML("beforeend", `
<section id="gCard" class="vw gv">
  <div class="ih"><input id="gcBusca" placeholder="🔎 Buscar produto"><button class="tb" id="gcNovo">➕ Novo produto</button><button class="tb" id="gcPz">🍕 Sabores de pizza</button><button class="tb" id="gcAd">🧀 Adicionais</button><button class="tb" data-gmx="refri">🥤 Sabores de refri</button><button class="tb" data-gmx="salada">🍓 Complementos da salada</button><button class="tb" data-gleite>🥛 Suco com leite</button><button class="tb" id="gcBr">🛵 Bairros e taxas</button><a class="tb" href="index.html" target="_blank" style="text-decoration:none">👀 Ver cardápio</a></div>
  <div class="inf">Toque em <b>Editar</b> para mudar nome, descrição, preço, foto ou as <b>opções que o cliente escolhe</b> (sabores, complementos…). Ao salvar, o cardápio dos clientes muda na hora, em todos os celulares. <b>Ocultar</b> tira o produto do cardápio até você mostrar de novo. <b>Excluir</b> tira o produto de vez (dá para trazer de volta lá embaixo, em "Produtos excluídos"). Para esgotar só por hoje, use <b>Itens do dia</b>.</div>
  <div id="gcLista"><div class="vazio">Carregando cardápio…</div></div>
</section>
<section id="gFin" class="vw gv">
  <div class="ih"><div class="gper" id="gfPer"><button class="tb" data-per="hoje">Hoje</button><button class="tb" data-per="7">7 dias</button><button class="tb" data-per="mes">Este mês</button><button class="tb" data-per="ant">Mês passado</button></div><input type="month" id="gfMes" aria-label="Escolher mês"></div>
  <div class="ih"><button class="tb" id="gfDesp">➖ Lançar despesa</button><button class="tb" id="gfEnt">➕ Lançar entrada</button><button class="tb" id="gfConta">📅 Conta a pagar</button></div>
  <div class="inf">As <b>vendas entram sozinhas</b> quando o pedido é concluído no painel (entregue, retirado, servido ou mesa liberada), já separadas por forma de pagamento. Aqui você lança o resto: compras, gás, salários, aluguel e contas.</div>
  <div class="gk" id="gfK"></div>
  <div class="ggrid"><div class="gcard"><h4>Vendas por forma de pagamento</h4><div id="gfPag"></div></div><div class="gcard"><h4>Despesas por categoria</h4><div id="gfCat"></div></div></div>
  <div class="gcard"><h4>📅 Contas a pagar</h4><div id="gfContas"></div></div>
  <div class="gcard"><h4>Vendas por dia</h4><div id="gfDias"></div></div>
  <div class="gcard"><h4>Despesas e entradas lançadas no período</h4><div id="gfLanc"></div></div>
</section>
<section id="gCont" class="vw gv">
  <div class="ih"><select id="gtTipo" aria-label="Tipo de relatório"><option value="mes">Relatório do mês</option><option value="ano">Relatório do ano (imposto de renda)</option></select><input type="month" id="gtMes" aria-label="Mês"><select id="gtAno" aria-label="Ano" style="display:none"></select></div>
  <div class="ih"><button class="tb" id="gtPdf">🖨️ Gerar PDF para o contador</button><button class="tb" id="gtCsv">📊 Baixar planilha (Excel)</button></div>
  <div class="inf">Escolha o mês (ou o ano, para a declaração), confira o resumo e envie o <b>PDF</b> ou a <b>planilha</b> para o seu contador. No PDF, escolha <b>Salvar como PDF</b> na janela de impressão. É um relatório gerencial: não substitui nota fiscal.</div>
  <div id="gtPrev"><div class="vazio">Carregando…</div></div>
</section>
<div id="gMdl" class="mdl"><div class="bx"><div class="mh"><h3 id="gMt"></h3><button class="xx" data-gx aria-label="Fechar">✕</button></div><div id="gMb" class="gfm"></div></div></div>
<div id="gToast" role="status"></div>`);

const VIEWS = { gcard: ["gCard", "gbCard", "Editar cardápio"], gfin: ["gFin", "gbFin", "Financeiro"], gcont: ["gCont", "gbCont", "Contador / IR"] };
const M0 = mostra;
mostra = function (v) {
  const g = VIEWS[v]; M0(g ? "__g" : v);
  Object.entries(VIEWS).forEach(([k, [s, b]]) => { $("#" + s).style.display = k === v ? "block" : "none"; $("#" + b).classList.toggle("on", k === v); });
  if (g) { VIEW = v; $("#vt").textContent = g[2]; ABRE[v](); }
};
$("#gbCard").onclick = () => mostra(VIEW === "gcard" ? "pedidos" : "gcard");
$("#gbFin").onclick = () => mostra(VIEW === "gfin" ? "pedidos" : "gfin");
$("#gbCont").onclick = () => mostra(VIEW === "gcont" ? "pedidos" : "gcont");
const abreM = (t, h) => { $("#gMt").textContent = t; $("#gMb").innerHTML = h; $("#gMdl").classList.add("on"); };
const fechaM = () => $("#gMdl").classList.remove("on");
$("#gMdl").addEventListener("click", e => { if (e.target.id === "gMdl" || e.target.closest("[data-gx]")) fechaM(); });

/* =====================================================================
   2a) EDITAR CARDÁPIO
   ===================================================================== */
let ED = {}, FT = {}, BASE = null, ligadoCard = false, PRONTO = false;
const naoPronto = () => { if (PRONTO) return false; alert("Aguarde um instante: o cardápio ainda está carregando. Se demorar, confira a internet e recarregue a página."); return true; };
const CAT0 = (typeof CATALOGO !== "undefined" && Array.isArray(CATALOGO.itens)) ? CATALOGO.itens.map(x => ({ ...x })) : null;
const EMO = { combo: "🍔", sand: "🍔", pizza: "🍕", batata: "🍟", refeicao: "🍽️", sopa: "🍲", suco: "🧃", vita: "🥤", salada: "🍓", refri: "🥤" };
const secTit = s => { const x = BASE && BASE.SECOES.find(z => z[0] === s); return x ? x[1] : s; };

function carregaBase() {
  if (BASE) return Promise.resolve(BASE);
  return new Promise((ok, er) => {
    const f = document.createElement("iframe");
    f.src = "index.html?base=1"; f.style.cssText = "position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;border:0"; f.setAttribute("aria-hidden", "true"); f.tabIndex = -1;
    let n = 0; const tenta = () => {
      try { const o = f.contentWindow.EDICOES && f.contentWindow.EDICOES.orig; if (o) { BASE = JSON.parse(JSON.stringify(o)); f.remove(); ok(BASE); return; } } catch (e) { f.remove(); er(e); return; }
      if (++n > 60) { f.remove(); er(new Error("tempo")); return; } setTimeout(tenta, 150);
    };
    f.onload = tenta; document.body.appendChild(f);
  });
}
function ligaCardapio() {
  if (ligadoCard) return; ligadoCard = true;
  API.ouvirCardapio(e => { if (!e) return; ED = e; PRONTO = true; atualizaCatPainel(); if (VIEW === "gcard") desenhaCard(); });
  API.ouvirFotos(f => { if (!f) return; FT = f; if (VIEW === "gcard") desenhaCard(); });
}
/* "Itens do dia" e a busca do painel passam a mostrar os nomes/preços editados e os produtos novos */
function atualizaCatPainel() {
  if (!CAT0) return;
  const mi = ED.itens || {}, pz = ED.pizza || {}, pr = p => precos(p).map(x => R2(x[1])).join(" / ");
  const l = CAT0.map(c => {
    if (c.cat === "Sabores de Pizza") { const v = pz[c.key.split("|")[1]]; if (!v) return { ...c }; if (v.oculto) return null; return { ...c, preco: Array.isArray(v.v) ? v.v.map(R2).join(" / ") : c.preco }; }
    const v = mi[c.key]; if (!v) return { ...c }; if (v.oculto) return null;
    return { ...c, nome: v.n || c.nome, preco: Array.isArray(v.p) ? pr(v.p) : c.preco };
  }).filter(Boolean);
  const cats = [...new Set(CAT0.map(c => c.cat))];
  (ED.novos || []).filter(v => !v.oculto && v.n).forEach(v => {
    const cat = secTit(v.s), i = l.map(x => x.cat).lastIndexOf(cat), it = { cat, nome: v.n, preco: pr(v.p), key: "novo|" + v.uid, planilha: true };
    if (i >= 0 && cats.includes(cat)) l.splice(i + 1, 0, it); else l.push(it);
  });
  (ED.pizzaNovos || []).filter(v => !v.oculto && v.n).forEach(v => {
    const i = l.map(x => x.cat).lastIndexOf("Sabores de Pizza"), it = { cat: "Sabores de Pizza", nome: v.n, preco: v.v.map(R2).join(" / "), key: "Sabores de Pizza|" + v.n, planilha: true };
    if (i >= 0) l.splice(i + 1, 0, it); else l.push(it);
  });
  CATALOGO.itens.splice(0, CATALOGO.itens.length, ...l);
  if (CAT.length) { CAT = CATALOGO.itens; if (VIEW === "itens") desenhaItens(); }
}
function itemEd(it) { /* item original + edição */
  const v = (ED.itens || {})[it.key] || {};
  return { n: v.n || it.n, d: typeof v.d === "string" ? v.d : (it.d || ""), p: Array.isArray(v.p) && v.p.length === it.p.length ? precos(v.p, it.p).map((x, i) => [it.pz ? it.p[i][0] : x[0], x[1]]) : it.p, foto: v.foto || "", oculto: !!v.oculto, excluido: !!v.excluido,
    op: Array.isArray(v.op) ? clone(v.op) : opDe(it.g), editado: !!(v.n || typeof v.d === "string" || v.p || v.foto || Array.isArray(v.op)) };
}
/* opções atuais de um produto (base ou novo), já no formato gravado */
const opItem = x => x.novo ? (Array.isArray(x.v.op) ? clone(x.v.op) : []) : itemEd(x.it).op;
/* todos os produtos de uma seção (base e novos), sem os excluídos */
const itensSec = s => BASE.ITENS.filter(i => i.s === s).map(it => ({ novo: false, key: it.key, it, e: itemEd(it) })).filter(x => !x.e.excluido).map(x => ({ ...x, n: x.e.n }))
  .concat((ED.novos || []).filter(v => v.s === s && v.n).map(v => ({ novo: true, key: "novo|" + v.uid, uid: v.uid, v, n: v.n })));
/* grava as opções de um produto dentro de uma cópia do cardápio (ed) */
function poeOp(ed, x, op) {
  if (x.novo) { const v = (ed.novos || []).find(y => y.uid === x.uid); if (v) { if (op.length) v.op = op; else delete v.op; } return; }
  ed.itens = ed.itens || {}; const v = ed.itens[x.key] || {};
  if (JSON.stringify(limpaOp(op)) === JSON.stringify(limpaOp(opDe(x.it.g)))) delete v.op; else v.op = op;
  if (Object.keys(v).length) ed.itens[x.key] = v; else delete ed.itens[x.key];
}
const fotoHtml = (id, s, cls) => id && FT[id] ? `<img class="${cls}" src="${FT[id]}" alt="">` : `<span class="${cls}">${EMO[s] || "🍔"}</span>`;
const prTxt = p => p.length > 1 ? p.map(([l, v]) => `${l.split(" · ")[0] || "—"} ${R(v)}`).join(" · ") : R(p[0][1]);
async function abreCard() {
  ligaCardapio();
  try { await carregaBase(); } catch (e) { $("#gcLista").innerHTML = `<div class="vazio">Não consegui abrir o cardápio para editar. Abra o painel pelo endereço do site (https://…/painel.html), não pelo arquivo do computador.</div>`; return; }
  atualizaCatPainel(); desenhaCard();
}
function desenhaCard() {
  if (!BASE) return;
  const q = $("#gcBusca").value.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const ok = t => !q || t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(q);
  $("#gcLista").innerHTML = BASE.SECOES.map(([s, tit]) => {
    const base = BASE.ITENS.filter(i => i.s === s).map(it => ({ it, e: itemEd(it) })).filter(x => !x.e.excluido && (ok(x.e.n) || ok(x.it.n)));
    const nov = (ED.novos || []).filter(v => v.s === s && ok(v.n));
    if (!base.length && !nov.length) return "";
    const opTxt = op => { const l = limpaOp(op); return l.length ? `<small class="gop">${l.map(g => `${esc(g.t)}: ${esc(g.o.map(x => x[0]).join(", "))}`).join(" · ")}</small>` : ""; };
    const lin = base.map(({ it, e }) => `<div class="gir${e.oculto ? " off" : ""}">${fotoHtml(e.foto, s, "ft")}<div class="nm"><b>${esc(e.n)}${e.oculto ? `<span class="gtag oc">oculto</span>` : e.editado ? `<span class="gtag">editado</span>` : ""}</b><small>${esc(prTxt(e.p))}</small>${it.pz ? "" : opTxt(e.op)}</div>
      <button class="gx" data-ged="${esc(it.key)}">✏️ Editar</button><button class="gx" data-goc="${esc(it.key)}">${e.oculto ? "👁️ Mostrar" : "🙈 Ocultar"}</button>${it.pz ? "" : `<button class="gx rm" data-gexc="${esc(it.key)}" title="Excluir do cardápio">🗑️ Excluir</button>`}</div>`).join("")
      + nov.map(v => `<div class="gir${v.oculto ? " off" : ""}">${fotoHtml(v.foto, s, "ft")}<div class="nm"><b>${esc(v.n)}<span class="gtag nv">novo</span>${v.oculto ? `<span class="gtag oc">oculto</span>` : ""}</b><small>${esc(prTxt(precos(v.p)))}</small>${opTxt(v.op)}</div>
      <button class="gx" data-gnv="${esc(v.uid)}">✏️ Editar</button><button class="gx" data-gnoc="${esc(v.uid)}">${v.oculto ? "👁️ Mostrar" : "🙈 Ocultar"}</button><button class="gx rm" data-gnexc="${esc(v.uid)}" title="Excluir do cardápio">🗑️ Excluir</button></div>`).join("");
    const atalho = s === "pizza" ? `<div class="gir"><span class="ft">🍕</span><div class="nm"><b>Sabores de pizza</b><small>Preços por tamanho, descrição e sabores novos</small></div><button class="gx" data-gpz>✏️ Editar sabores</button></div>`
      : s === "refri" ? `<div class="gir"><span class="ft">🥤</span><div class="nm"><b>Sabores de refrigerante</b><small>Quais sabores tem hoje em cada tamanho (lata, 1 litro, 2 litros…)</small></div><button class="gx" data-gmx="refri">✏️ Editar sabores</button></div>`
      : s === "salada" ? `<div class="gir"><span class="ft">🍓</span><div class="nm"><b>Complementos da salada de frutas</b><small>Granola, leite condensado, creme… com ou sem valor</small></div><button class="gx" data-gmx="salada">✏️ Editar complementos</button></div>`
      : s === "suco" ? `<div class="gir"><span class="ft">🥛</span><div class="nm"><b>Suco com leite</b><small>Quais sucos podem ser feitos com leite e o valor do leite</small></div><button class="gx" data-gleite>✏️ Editar</button></div>` : "";
    return `<div class="grp"><h3>${esc(tit)}<small>${base.length + nov.length} produto(s)</small></h3>${atalho}${lin}</div>`;
  }).join("") || `<div class="vazio">Nenhum produto encontrado.</div>`;
  /* produtos excluídos: somem do cardápio e desta lista; ficam aqui embaixo caso queira trazer de volta */
  const exc = BASE.ITENS.filter(it => !it.pz && itemEd(it).excluido);
  if (exc.length && !q) $("#gcLista").insertAdjacentHTML("beforeend", `<details class="grp gexc"><summary>🗑️ Produtos excluídos (${exc.length}) · toque para ver e trazer de volta</summary>${exc.map(it => `<div class="gir off"><span class="ft">${EMO[it.s] || "🍔"}</span><div class="nm"><b>${esc(itemEd(it).n)}</b><small>${esc(secTit(it.s))}</small></div><button class="gx" data-grest="${esc(it.key)}">↺ Trazer de volta</button></div>`).join("")}</details>`);
}
$("#gcBusca").oninput = desenhaCard;

/* ---------- formulário de produto ---------- */
let FORM = null;
function formProduto(f) {
  FORM = f;
  const cats = BASE.SECOES.filter(([s]) => s !== "pizza");
  const fotoAtual = f.fotoNova || (!f.removeFoto && f.foto && FT[f.foto]) || "";
  abreM(f.novo ? (f.uid ? "Editar produto novo" : "Novo produto") : "Editar produto", `
    <div class="gfoto">${fotoAtual ? `<img class="pv" src="${fotoAtual}" alt="">` : `<span class="pv">${EMO[f.s] || "🍔"}</span>`}
      <div class="bt"><label class="tb" style="cursor:pointer">📷 ${fotoAtual ? "Trocar foto" : "Colocar foto"}<input type="file" accept="image/*" id="gfFile" hidden></label>${fotoAtual ? `<button class="tb" id="gfRm">🗑️ Remover foto</button>` : ""}<small>Pode tirar na hora com o celular. A foto é reduzida sozinha.</small></div></div>
    ${f.novo ? `<label for="gfCat">Categoria</label><select id="gfCat">${cats.map(([s, t]) => `<option value="${s}"${s === f.s ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>` : ""}
    <label for="gfN">Nome</label><input id="gfN" value="${esc(f.n)}" maxlength="80">
    <label for="gfD">Descrição <em style="font-weight:600">(opcional)</em></label><textarea id="gfD" maxlength="300">${esc(f.d)}</textarea>
    <label>${f.p.length > 1 || f.novo ? "Tamanhos e preços" : "Preço"}</label>
    <div id="gfP">${f.p.map(([l, v], i) => `<div class="gpr${!f.novo && f.p.length === 1 ? " um" : ""}">${!f.novo && f.p.length === 1 ? "" : `<input class="gl" value="${esc(l)}" placeholder="Tamanho (ex.: 500 ml)${f.p.length === 1 ? " · opcional" : ""}"${f.lockL ? " disabled" : ""}>`}<input class="gpv" inputmode="decimal" value="${v || v === 0 ? R2(v) : ""}" placeholder="0,00">${f.novo && f.p.length > 1 ? `<button class="gx rm" data-gpr="${i}" aria-label="Tirar tamanho">✕</button>` : "<span></span>"}</div>`).join("")}</div>
    ${f.novo ? `<button class="gx" id="gfMaisP">➕ Outro tamanho</button>${f.s === "sand" || f.s === "combo" ? `<label class="gck"><input type="checkbox" id="gfAd"${f.ad ? " checked" : ""}> Aceita adicionais (ovo, bacon, queijo…)</label>` : ""}` : ""}
    ${f.lockL ? "" : `<label>Opções que o cliente escolhe <em style="font-weight:600">(opcional · ex.: sabor do refrigerante, complemento da salada)</em></label>
    <div id="gfOp">${(f.op || []).map((g, gi) => `<div class="gopg"><div class="top2"><input class="got" value="${esc(g.t)}" placeholder="Nome da escolha (ex.: Sabor, Complemento)" maxlength="40"><button class="gx rm" data-gopdel="${gi}" aria-label="Tirar esta escolha">✕</button></div>
      ${(g.o || []).map((o, oi) => `<div class="gopv"><input class="gon" value="${esc(o.n)}" placeholder="Opção (ex.: Granola)" maxlength="40"><input class="gov" inputmode="decimal" value="${o.v > 0 ? R2(o.v) : ""}" placeholder="grátis" aria-label="Valor a mais"><button class="gx rm" data-goprm="${gi}|${oi}" aria-label="Tirar opção">✕</button></div>`).join("")}
      <button class="gx" data-gopadd="${gi}">➕ Opção</button>
      <label class="gck"><input type="checkbox" class="gomin"${g.min ? " checked" : ""}> O cliente é obrigado a escolher</label>
      <label class="gck"><input type="checkbox" class="gomax"${g.max > 1 ? " checked" : ""}> Pode escolher mais de uma opção</label></div>`).join("")}</div>
    <button class="gx" id="gfOpNovo">➕ Nova escolha (sabores, complementos…)</button>`}
    <div class="gerr" id="gfErr"></div>
    <div class="gfb"><button class="big" id="gfSalva">💾 Salvar no cardápio</button>
      ${!f.novo && f.editado ? `<button class="tb" id="gfOrig">↺ Voltar ao original</button>` : ""}${(f.novo && f.uid) || (!f.novo && !f.lockL) ? `<button class="tb" id="gfDel" style="color:#ef4444">🗑️ Excluir produto</button>` : ""}</div>`);
}
const leForm = () => { FORM.n = $("#gfN").value; FORM.d = $("#gfD").value; FORM.p = $$("#gfP .gpr").map(r => [r.querySelector(".gl") ? r.querySelector(".gl").value : "", num(r.querySelector(".gpv").value)]); if ($("#gfCat")) FORM.s = $("#gfCat").value; if ($("#gfAd")) FORM.ad = $("#gfAd").checked;
  if ($("#gfOp")) FORM.op = $$("#gfOp .gopg").map(b => ({ t: b.querySelector(".got").value, o: [...b.querySelectorAll(".gopv")].map(r => ({ n: r.querySelector(".gon").value, v: num(r.querySelector(".gov").value) || 0 })), min: b.querySelector(".gomin").checked ? 1 : 0, max: b.querySelector(".gomax").checked ? 99 : 1 })); };
const opLimpa = op => (op || []).map(g => { const o = g.o.filter(x => String(x.n).trim()).map(x => ({ n: String(x.n).trim(), v: x.v > 0 ? x.v : 0 })); return { t: String(g.t).trim(), o, min: g.min ? 1 : 0, max: g.max > 1 ? Math.max(1, o.length) : 1 }; }).filter(g => g.t || g.o.length);
function editaBase(key) {
  const it = BASE.ITENS.find(i => i.key === key); if (!it) return; const e = itemEd(it);
  formProduto({ novo: false, key, s: it.s, n: e.n, d: e.d, p: e.p.map(x => x.slice()), lockL: !!it.pz, foto: e.foto, editado: e.editado, op: e.op });
}
function editaNovo(u) {
  const v = (ED.novos || []).find(x => x.uid === u);
  formProduto(v ? { novo: true, uid: u, s: v.s, n: v.n, d: v.d || "", p: precos(v.p), ad: !!v.ad, foto: v.foto || "", op: clone(v.op || []) } : { novo: true, s: "sand", n: "", d: "", p: [["", ""]], ad: true, foto: "", op: [] });
}
function reduzFoto(file) {
  return new Promise((ok, er) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const tenta = (M, q) => { const s = Math.min(1, M / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
        let d = c.toDataURL("image/webp", q); if (!d.startsWith("data:image/webp")) d = c.toDataURL("image/jpeg", q); return d; };
      let d = tenta(640, .74); if (d.length > 180000) d = tenta(520, .66); if (d.length > 180000) d = tenta(420, .6);
      URL.revokeObjectURL(u); ok(d);
    };
    im.onerror = () => { URL.revokeObjectURL(u); er(new Error("Não consegui abrir essa imagem. Tente uma foto JPG ou PNG.")); };
    im.src = u;
  });
}
async function salvaProduto() {
  if (naoPronto()) return;
  leForm(); const f = FORM, err = t => { $("#gfErr").textContent = t; };
  const n = f.n.trim(), d = f.d.trim();
  if (!n) return err("Escreva o nome do produto.");
  if (f.p.some(([, v]) => !(v > 0))) return err("Confira os preços: todos precisam ser maiores que zero (ex.: 15,00).");
  if ((f.novo || f.p.length > 1) && f.p.length > 1 && f.p.some(([l]) => !String(l).trim())) return err("Dê um nome para cada tamanho (ex.: 500 ml, Grande).");
  const op = opLimpa(f.op);
  { const sn = op.find(g => !g.t), sv = op.find(g => g.t && !g.o.length);
    if (sn) return err("Dê um nome para cada escolha (ex.: Sabor, Complemento).");
    if (sv) return err(`Coloque pelo menos uma opção em "${sv.t}" ou tire essa escolha no ✕.`); }
  const b = $("#gfSalva"); b.disabled = true; b.textContent = "Salvando…";
  try {
    let foto = f.foto || "";
    if (f.fotoNova) { const id = "foto_" + uid(); await API.salvarFoto(id, f.fotoNova); if (foto) API.apagarFoto(foto).catch(() => {}); foto = id; }
    else if (f.removeFoto && foto) { API.apagarFoto(foto).catch(() => {}); foto = ""; }
    const ed = clone(ED), p = f.p.map(([l, v]) => ({ l: String(l || "").trim(), v }));
    if (f.novo) {
      ed.novos = ed.novos || []; const u = f.uid || uid(), i = ed.novos.findIndex(x => x.uid === u), ant = i >= 0 ? ed.novos[i] : {};
      const x = { uid: u, s: f.s, n, d, p, ad: !!f.ad, foto, oculto: !!ant.oculto };
      if (op.length) x.op = op;
      if (i >= 0) ed.novos[i] = x; else ed.novos.push(x);
    } else {
      const it = BASE.ITENS.find(i => i.key === f.key), ant = (ed.itens || {})[f.key] || {}, v = {};
      if (n !== it.n) v.n = n; if (d !== (it.d || "")) v.d = d;
      if (p.some((x, i) => x.v !== it.p[i][1] || (!it.pz && x.l !== it.p[i][0]))) v.p = p;
      if (foto) v.foto = foto; if (ant.oculto) v.oculto = true;
      if (!it.pz && JSON.stringify(limpaOp(op)) !== JSON.stringify(limpaOp(opDe(it.g)))) v.op = op;
      ed.itens = ed.itens || {}; if (Object.keys(v).length) ed.itens[f.key] = v; else delete ed.itens[f.key];
    }
    await API.salvarCardapio(ed); ED = ed; atualizaCatPainel(); fechaM(); desenhaCard(); aviso("✔ Cardápio atualizado para os clientes");
  } catch (e) { console.warn(e); err(erroTxt(e)); b.disabled = false; b.textContent = "💾 Salvar no cardápio"; }
}
async function salvaED(ed, msg) { if (naoPronto()) return false; try { await API.salvarCardapio(ed); ED = ed; atualizaCatPainel(); desenhaCard(); msg && aviso(msg); return true; } catch (e) { alert(erroTxt(e)); return false; } }

/* ---------- excluir produto ---------- */
async function excluiBase(key) {
  const it = BASE.ITENS.find(i => i.key === key); if (!it || naoPronto()) return;
  if (!confirm(`Excluir "${itemEd(it).n}" do cardápio?\n\nEle some do cardápio dos clientes na hora. Se mudar de ideia, dá para trazer de volta em "Produtos excluídos", no fim da lista.`)) return;
  const ed = clone(ED); ed.itens = ed.itens || {}; ed.itens[key] = { ...(ed.itens[key] || {}), oculto: true, excluido: true };
  salvaED(ed, "🗑️ Produto excluído do cardápio");
}
async function excluiNovo(u) {
  const v = (ED.novos || []).find(x => x.uid === u); if (!v || naoPronto()) return false;
  if (!confirm(`Excluir "${v.n}" do cardápio?\n\nEste produto foi criado por você e será apagado de vez.`)) return false;
  const ed = clone(ED); if (v.foto) API.apagarFoto(v.foto).catch(() => {}); ed.novos = (ed.novos || []).filter(x => x.uid !== u);
  return salvaED(ed, "🗑️ Produto excluído");
}
function restauraBase(key) {
  const ed = clone(ED); ed.itens = ed.itens || {}; const v = ed.itens[key] || {}; delete v.excluido; delete v.oculto;
  if (Object.keys(v).length) ed.itens[key] = v; else delete ed.itens[key];
  salvaED(ed, "↺ Produto de volta no cardápio");
}

/* ---------- sabores do refrigerante e complementos da salada (tabela: opção × produto) ---------- */
const MX_CFG = {
  refri: { tit: "🥤 Sabores de refrigerante", grupo: "Sabor", re: /sabor/i, preco: false, ex: "Ex.: Coca-Cola", novo: "Novo sabor", ok: "✔ Sabores de refrigerante atualizados",
    txt: "Marque em quais tamanhos cada sabor está disponível. No cardápio, o cliente escolhe o sabor ao pedir o refrigerante (não precisa mais escrever nas observações). Acabou um sabor? É só desmarcar.", marca: x => !/[aá]gua/i.test(x.n) },
  salada: { tit: "🍓 Complementos da salada de frutas", grupo: "Complemento", re: /complement/i, preco: true, ex: "Ex.: Granola", novo: "Novo complemento", ok: "✔ Complementos da salada atualizados",
    txt: "Cadastre os complementos e marque em quais saladas eles aparecem. Deixe o valor em branco quando o complemento já está incluso no preço.", marca: x => !/simples/i.test(x.n) }
};
let MXF = null;
function abreMatriz(s) {
  ligaCardapio(); if (!BASE || naoPronto()) return;
  const cfg = MX_CFG[s], cols = itensSec(s), linhas = []; let min = 1, max = 1, achou = false;
  cols.forEach(x => { const g = opItem(x).find(g => cfg.re.test(g.t)); if (!g) return;
    if (!achou) { achou = true; min = g.min ? 1 : 0; max = g.max > 1 ? 99 : 1; }
    (g.o || []).forEach(o => { let l = linhas.find(y => y.n.toLowerCase() === String(o.n).toLowerCase()); if (!l) { l = { n: String(o.n), v: Number(o.v) || 0, em: [] }; linhas.push(l); } l.em.push(x.key); }); });
  if (s === "refri") { min = 1; max = 1; }
  if (!linhas.length) linhas.push({ n: "", v: 0, em: cols.filter(cfg.marca).map(x => x.key) });
  MXF = { s, cols, linhas, min, max }; desenhaMatriz();
}
function leMatriz() { if (!MXF) return; MXF.linhas = $$("#gMb tr[data-mxl]").map(r => ({ n: r.querySelector(".mxn").value, v: r.querySelector(".mxv") && r.querySelector(".mxv").value.trim() ? num(r.querySelector(".mxv").value) : 0, em: [...r.querySelectorAll(".mxc")].filter(c => c.checked).map(c => c.dataset.k) }));
  if ($("#gmxMin")) MXF.min = $("#gmxMin").checked ? 1 : 0; if ($("#gmxMax")) MXF.max = $("#gmxMax").checked ? 99 : 1; }
function desenhaMatriz() {
  const f = MXF, cfg = MX_CFG[f.s], curto = n => String(n).replace(/^refrigerante\s*/i, "").replace(/^salada de frutas\s*/i, "") || n;
  if (!f.cols.length) { abreM(cfg.tit, `<p class="mp">Não há produtos nesta categoria no cardápio.</p>`); return; }
  abreM(cfg.tit, `<p class="mp" style="margin-bottom:12px">${cfg.txt}</p>
    <div class="gmxw"><table class="gmx"><tr><th>${cfg.grupo}</th>${cfg.preco ? "<th>Valor a mais</th>" : ""}${f.cols.map(x => `<th>${esc(curto(x.n))}</th>`).join("")}<th></th></tr>
    ${f.linhas.map((l, i) => `<tr data-mxl="${i}"><td><input class="mxn" value="${esc(l.n)}" placeholder="${cfg.ex}" maxlength="40"></td>${cfg.preco ? `<td><input class="mxv" inputmode="decimal" value="${l.v > 0 ? R2(l.v) : ""}" placeholder="incluso"></td>` : ""}${f.cols.map(x => `<td><input type="checkbox" class="mxc" data-k="${esc(x.key)}"${l.em.includes(x.key) ? " checked" : ""} aria-label="${esc(l.n || cfg.grupo)} em ${esc(x.n)}"></td>`).join("")}<td><button class="gx rm" data-gmxdel="${i}" aria-label="Tirar">✕</button></td></tr>`).join("")}
    </table></div>
    <button class="gx" id="gmxNovo">➕ ${cfg.novo}</button>
    ${cfg.preco ? `<label class="gck"><input type="checkbox" id="gmxMin"${f.min ? " checked" : ""}> O cliente é obrigado a escolher um complemento</label><label class="gck"><input type="checkbox" id="gmxMax"${f.max > 1 ? " checked" : ""}> O cliente pode escolher mais de um complemento</label>` : ""}
    <div class="gerr" id="gfErr"></div><div class="gfb"><button class="big" id="gmxSalva">💾 Salvar no cardápio</button></div>`);
}
async function salvaMatriz() {
  leMatriz(); const f = MXF, cfg = MX_CFG[f.s], err = t => { $("#gfErr").textContent = t; };
  const l = f.linhas.filter(x => String(x.n).trim()).map(x => ({ ...x, n: String(x.n).trim().replace(/\s+/g, " ") }));
  if (l.some(x => isNaN(x.v) || x.v < 0)) return err("Confira os valores (ex.: 2,00). Deixe em branco quando não cobra a mais.");
  const vistos = new Set(); for (const x of l) { const k = x.n.toLowerCase(); if (vistos.has(k)) return err(`"${x.n}" está repetido.`); vistos.add(k); }
  const ed = clone(ED);
  f.cols.forEach(x => { const ops = l.filter(y => y.em.includes(x.key)).map(y => ({ n: y.n, v: cfg.preco && y.v > 0 ? y.v : 0 }));
    const outros = opItem(x).filter(g => !cfg.re.test(g.t));
    poeOp(ed, x, [...(ops.length ? [{ t: cfg.grupo, o: ops, min: f.min ? 1 : 0, max: f.max > 1 ? ops.length : 1 }] : []), ...outros]); });
  if (await salvaED(ed, cfg.ok)) fechaM();
}

/* ---------- suco com leite ---------- */
let LTF = null;
const ehLeite = g => /leite/i.test(g.t) || (g.o || []).some(o => /leite/i.test(o.n));
function abreLeite() {
  ligaCardapio(); if (!BASE || naoPronto()) return;
  let v = 5; const l = itensSec("suco").map(x => { const g = opItem(x).find(ehLeite), c = g && (g.o || []).find(o => /com leite/i.test(o.n)); if (c && c.v > 0) v = c.v; return { x, on: !!c }; });
  LTF = { l, v }; desenhaLeite();
}
function desenhaLeite() {
  abreM("🥛 Suco com leite", `<p class="mp" style="margin-bottom:12px">Marque os sucos que podem ser feitos com leite. No cardápio, o cliente escolhe <b>Sem leite</b> ou <b>Com leite</b> ao pedir esses sucos (é obrigatório escolher, para a cozinha não errar). Os sucos desmarcados saem só sem leite.</p>
    <label for="gltV">Valor do leite (R$) <em style="font-weight:600">(0,00 = sem custo)</em></label><input id="gltV" inputmode="decimal" value="${R2(LTF.v)}" placeholder="0,00">
    <label>Sucos que podem ser com leite</label><div class="cbar" style="margin:0 0 4px"><button class="gx" id="gltTodos">☑️ Marcar todos</button><button class="gx" id="gltNenhum">Desmarcar todos</button></div>
    ${LTF.l.map((y, i) => `<label class="gck"><input type="checkbox" class="gltC" data-i="${i}"${y.on ? " checked" : ""}> ${esc(y.x.n)}</label>`).join("") || `<p class="gvz">Não há sucos no cardápio.</p>`}
    <div class="gerr" id="gfErr"></div><div class="gfb"><button class="big" id="gltSalva">💾 Salvar no cardápio</button></div>`);
}
async function salvaLeite() {
  const t = $("#gltV").value.trim(), v = t ? num(t) : 0; if (isNaN(v) || v < 0) { $("#gfErr").textContent = "Confira o valor do leite (ex.: 5,00)."; return; }
  $$("#gMb .gltC").forEach(c => { LTF.l[+c.dataset.i].on = c.checked; }); LTF.v = v;
  const ed = clone(ED);
  LTF.l.forEach(({ x, on }) => poeOp(ed, x, [...(on ? [{ t: "Leite", o: [{ n: "Sem leite", v: 0 }, { n: "Com leite", v }], min: 1, max: 1 }] : []), ...opItem(x).filter(g => !ehLeite(g))]));
  if (await salvaED(ed, "✔ Sucos com leite atualizados")) fechaM();
}

/* ---------- sabores de pizza ---------- */
let PZF = [];
function abrePizza() {
  const pz = ED.pizza || {};
  PZF = BASE.PZ.map(z => { const v = pz[z[0]] || {}; return { base: true, n: z[0], d: typeof v.d === "string" ? v.d : z[1], v: Array.isArray(v.v) ? v.v.slice() : z.slice(2), oculto: !!v.oculto, del: !!v.excluido }; })
    .concat((ED.pizzaNovos || []).map(v => ({ base: false, uid: v.uid, n: v.n, d: v.d || "", v: v.v.slice(), oculto: !!v.oculto })));
  desenhaPizza();
}
function lePizza() { $$("#gMb .gpz").forEach(b => { const z = PZF[+b.dataset.i]; if (!z) return; if (!z.base) z.n = b.querySelector(".pn").value; z.d = b.querySelector(".pd").value; z.v = [...b.querySelectorAll(".pv2")].map(x => num(x.value)); z.oculto = !b.querySelector(".pc").checked; }); }
function desenhaPizza() {
  const exc = PZF.map((z, i) => [z, i]).filter(([z]) => z.del);
  abreM("🍕 Sabores de pizza", `<p class="mp" style="margin-bottom:12px">Preço de cada sabor em cada tamanho (Média · Grande · Família). Com mais de um sabor, o cardápio cobra o sabor mais caro. O <b>✕</b> exclui o sabor do cardápio.</p>
    ${PZF.map((z, i) => z.del ? "" : `<div class="gpz" data-i="${i}"><div class="top2">${z.base ? `<b>${esc(z.n)}</b>` : `<input class="pn" value="${esc(z.n)}" placeholder="Nome do sabor">`}<label class="gck" style="margin:0"><input type="checkbox" class="pc"${z.oculto ? "" : " checked"}> No cardápio</label><button class="gx rm" data-gpzdel="${i}" aria-label="Excluir sabor">✕</button></div>
      <input class="pd" value="${esc(z.d)}" placeholder="Ingredientes" style="margin-bottom:8px"><div class="gpr pz">${["Média", "Grande", "Família"].map((t, k) => `<input class="pv2" inputmode="decimal" value="${z.v[k] > 0 ? R2(z.v[k]) : ""}" placeholder="${t}" aria-label="${t}">`).join("")}</div></div>`).join("")}
    <button class="gx" id="gpzNovo">➕ Novo sabor</button>
    ${exc.length ? `<details class="gexc"><summary>🗑️ Sabores excluídos (${exc.length})</summary>${exc.map(([z, i]) => `<div class="gir off"><span class="ft">🍕</span><div class="nm"><b>${esc(z.n)}</b></div><button class="gx" data-gpzrest="${i}">↺ Trazer de volta</button></div>`).join("")}</details>` : ""}
    <div class="gerr" id="gfErr"></div><div class="gfb"><button class="big" id="gpzSalva">💾 Salvar sabores</button></div>`);
}
async function salvaPizza() {
  lePizza();
  if (PZF.some(z => !z.del && !z.oculto && (!String(z.n).trim() || z.v.some(v => !(v > 0))))) { $("#gfErr").textContent = "Confira: cada sabor precisa de nome e dos 3 preços."; return; }
  const ed = clone(ED); ed.pizza = {}; ed.pizzaNovos = [];
  PZF.forEach(z => {
    if (z.base && z.del) { ed.pizza[z.n] = { oculto: true, excluido: true }; return; }
    if (z.base) { const o = BASE.PZ.find(x => x[0] === z.n), v = {}; if (z.d !== o[1]) v.d = z.d; if (z.v.some((x, k) => x !== o[2 + k])) v.v = z.v; if (z.oculto) v.oculto = true; if (Object.keys(v).length) ed.pizza[z.n] = v; }
    else if (String(z.n).trim()) ed.pizzaNovos.push({ uid: z.uid || uid(), n: z.n.trim(), d: z.d.trim(), v: z.v.map(x => x > 0 ? x : 0), oculto: z.oculto });
  });
  if (await salvaED(ed, "✔ Sabores de pizza atualizados")) fechaM();
}

/* ---------- adicionais ---------- */
let ADF = [];
function abreAd() { ADF = (Array.isArray(ED.adicionais) ? ED.adicionais.map(a => [a.n, a.v]) : BASE.AD.map(a => a.slice())); desenhaAd(); }
function leAd() { ADF = $$("#gMb .gpr").map(r => [r.querySelector(".gl").value, num(r.querySelector(".gpv").value)]); }
function desenhaAd() {
  abreM("🧀 Adicionais dos sanduíches", `<p class="mp" style="margin-bottom:12px">Aparecem para o cliente escolher em todos os sanduíches.</p>
    ${ADF.map(([n, v], i) => `<div class="gpr"><input class="gl" value="${esc(n)}" placeholder="Nome (ex.: Bacon)"><input class="gpv" inputmode="decimal" value="${v > 0 ? R2(v) : ""}" placeholder="0,00"><button class="gx rm" data-gaddel="${i}" aria-label="Tirar">✕</button></div>`).join("")}
    <button class="gx" id="gadNovo">➕ Novo adicional</button><div class="gerr" id="gfErr"></div><div class="gfb"><button class="big" id="gadSalva">💾 Salvar adicionais</button></div>`);
}
async function salvaAd() {
  leAd(); const l = ADF.filter(([n]) => String(n).trim());
  if (l.some(([, v]) => !(v >= 0) || isNaN(v))) { $("#gfErr").textContent = "Confira os preços dos adicionais."; return; }
  const ed = clone(ED); ed.adicionais = l.map(([n, v]) => ({ n: n.trim(), v }));
  if (await salvaED(ed, "✔ Adicionais atualizados")) fechaM();
}

/* ---------- bairros e taxas de entrega ---------- */
let BRF = [];
function abreBairros() {
  ligaCardapio();
  const e = ED.entrega || {};
  BRF = (e.bairros || []).map(b => ({ n: b.n, t: Number(b.taxa) || 0, oc: !!b.oculto }));
  if (!BRF.length) BRF.push({ n: "", t: "", oc: false });
  desenhaBairros(!!e.outros, Number(e.gratisAcima) || 0);
}
function leBairros() { BRF = $$("#gMb .gbr").map(r => ({ n: r.querySelector(".bn").value, t: num(r.querySelector(".bt2").value), oc: !r.querySelector(".bc").checked })); }
function desenhaBairros(outros, gratis) {
  abreM("🛵 Bairros e taxas de entrega", `<p class="mp" style="margin-bottom:12px">O cliente escolhe o bairro numa lista no cardápio e a taxa entra sozinha no total do pedido. Deixe a taxa em <b>0</b> para entrega grátis naquele bairro. Desmarque <b>Atende</b> para parar de entregar num bairro sem apagar.</p>
    <div class="gpr" style="grid-template-columns:1fr 110px 80px 34px;font-size:12px;font-weight:800;color:var(--mu);margin-bottom:4px"><span>Bairro</span><span>Taxa (R$)</span><span>Atende</span><span></span></div>
    <div id="gbrL">${BRF.map((b, i) => `<div class="gpr gbr" style="grid-template-columns:1fr 110px 80px 34px;align-items:center"><input class="bn" value="${esc(b.n)}" placeholder="Ex.: Coroado"><input class="bt2" inputmode="decimal" value="${b.t === "" || isNaN(b.t) ? "" : R2(b.t)}" placeholder="0,00"><label class="gck" style="margin:0;justify-content:center"><input type="checkbox" class="bc"${b.oc ? "" : " checked"}></label><button class="gx rm" data-gbrdel="${i}" aria-label="Tirar bairro">✕</button></div>`).join("")}</div>
    <button class="gx" id="gbrNovo">➕ Outro bairro</button>
    <label for="gbrVarios">Colar vários de uma vez <em style="font-weight:600">(opcional · um por linha: Bairro - 5,00)</em></label><textarea id="gbrVarios" placeholder="Coroado - 5,00&#10;Zumbi - 7,00&#10;São José - 8,00"></textarea><button class="gx" id="gbrAdd" style="margin-top:6px">➕ Adicionar da lista</button>
    <label for="gbrGr">Entrega grátis a partir de (R$) <em style="font-weight:600">(opcional · deixe vazio se não tiver)</em></label><input id="gbrGr" inputmode="decimal" value="${gratis > 0 ? R2(gratis) : ""}" placeholder="Ex.: 80,00">
    <label class="gck"><input type="checkbox" id="gbrOut"${outros ? " checked" : ""}> Aceitar bairro fora da lista (a taxa é combinada pelo WhatsApp)</label>
    <div class="gerr" id="gfErr"></div><div class="gfb"><button class="big" id="gbrSalva">💾 Salvar bairros</button></div>`);
}
async function salvaBairros() {
  leBairros(); const err = t => $("#gfErr").textContent = t;
  const l = BRF.filter(b => String(b.n).trim()).map(b => ({ n: String(b.n).trim().replace(/\s+/g, " "), t: isNaN(b.t) ? 0 : b.t, oc: b.oc }));
  if (l.some(b => b.t < 0)) return err("A taxa não pode ser negativa.");
  const vistos = new Set(); for (const b of l) { const k = b.n.toLowerCase(); if (vistos.has(k)) return err(`O bairro "${b.n}" está repetido.`); vistos.add(k); }
  const g = $("#gbrGr").value.trim() ? num($("#gbrGr").value) : 0; if (isNaN(g) || g < 0) return err("Confira o valor da entrega grátis.");
  l.sort((a, b) => a.n.localeCompare(b.n, "pt-BR"));
  const ed = clone(ED); ed.entrega = { bairros: l.map(b => ({ n: b.n, taxa: b.t, ...(b.oc ? { oculto: true } : {}) })), outros: $("#gbrOut").checked, gratisAcima: g };
  if (await salvaED(ed, `✔ ${l.filter(b => !b.oc).length} bairro(s) no cardápio`)) fechaM();
}
$("#gbBair").onclick = () => { if (VIEW !== "pedidos" && !VIEWS[VIEW]) mostra("pedidos"); document.body.classList.remove("sbOpen"); abreBairros(); };

/* =====================================================================
   2b) FINANCEIRO
   ===================================================================== */
const CAT_DESP = ["Compras / insumos", "Bebidas", "Embalagens", "Gás", "Salários / funcionários", "Motoboys", "Aluguel", "Energia", "Água", "Internet / telefone", "Impostos e taxas", "Taxas da maquininha", "Manutenção", "Marketing", "Retirada do dono (pró-labore)", "Outras despesas"];
const CAT_ENT = ["Venda fora do sistema", "Dinheiro colocado pelo dono", "Outras entradas"];
const FPS = ["Pix", "Crédito", "Débito", "Dinheiro"];
let LANC = [], ligadoLanc = false, erroLanc = "", PER = { tipo: "mes" }, PEDS = [], PEDK = "";
function ligaLanc() {
  if (ligadoLanc) return; ligadoLanc = true;
  API.ouvirLanc((l, e) => { if (!l) { erroLanc = e ? "Não consegui ler os lançamentos. Confira as regras do Firestore (coleção lancamentos)." : ""; } else { erroLanc = ""; LANC = l; } if (VIEW === "gfin") desenhaFin(); if (VIEW === "gcont") gerarRel(); });
}
const formaPag = s => {
  s = String(s || "").replace(/\s*\(.*\)\s*$/, "").trim().toLowerCase();
  if (/cr[eé]d/.test(s)) return "Crédito"; if (/d[eé]b/.test(s)) return "Débito"; if (/pix/.test(s)) return "Pix"; if (/dinh/.test(s)) return "Dinheiro";
  return s ? s[0].toUpperCase() + s.slice(1) : "Não informado";
};
const ehPedido = p => p && !p.alteraDe && !p.alteracaoDe && p.tipo !== "alteracao";
const concluido = p => p.status === "entregue" || !!p.mesaLib;
/* resumo das vendas: total, por forma de pagamento e por dia */
function resumoVendas(peds) {
  const r = { total: 0, n: 0, fp: {}, dia: {}, andamento: 0, nAnd: 0, canc: 0, taxas: 0, nEnt: 0 };
  peds.filter(ehPedido).forEach(p => {
    const t = Number(p.total) || 0;
    if (p.status === "cancelado") { r.canc++; return; }
    if (!concluido(p)) { r.andamento += t; r.nAnd++; return; }
    r.total += t; r.n++; if (Number(p.taxa) > 0) { r.taxas += Number(p.taxa); r.nEnt++; } const d = r.dia[p.dia] = r.dia[p.dia] || { v: 0, n: 0 }; d.v += t; d.n++;
    let resto = t;
    (Array.isArray(p.pagamentos) ? p.pagamentos : []).forEach(x => { const v = Math.min(Number(x.v) || 0, resto); if (v > 0) { const k = formaPag(x.fp); r.fp[k] = (r.fp[k] || 0) + v; resto -= v; } });
    if (resto > 0.004) { const k = formaPag(p.pag); r.fp[k] = (r.fp[k] || 0) + resto; }
  });
  return r;
}
function resumoLanc(a, b) {
  const l = LANC.filter(x => x.pago !== false && x.data >= a && x.data <= b);
  const ent = l.filter(x => x.tipo === "entrada"), desp = l.filter(x => x.tipo === "despesa"), cat = {};
  desp.forEach(x => cat[x.cat || "Outras despesas"] = (cat[x.cat || "Outras despesas"] || 0) + (Number(x.valor) || 0));
  const soma = a => a.reduce((s, x) => s + (Number(x.valor) || 0), 0);
  return { l: l.sort((x, y) => (y.data || "").localeCompare(x.data || "") || (y.criado || 0) - (x.criado || 0)), ent: soma(ent), desp: soma(desp), cat };
}
function periodo() {
  const h = hoje(), ym = h.slice(0, 7);
  if (PER.tipo === "hoje") return { a: h, b: h, t: "Hoje" };
  if (PER.tipo === "7") return { a: addDias(h, -6), b: h, t: "Últimos 7 dias" };
  if (PER.tipo === "ant") { const p = addDias(ym + "-01", -1).slice(0, 7); return { a: p + "-01", b: fimMes(p), t: nomeMes(p) }; }
  if (PER.tipo === "m") return { a: PER.ym + "-01", b: fimMes(PER.ym), t: nomeMes(PER.ym) };
  return { a: ym + "-01", b: h, t: nomeMes(ym) };
}
/* pedidos de dias anteriores vêm do banco; os de hoje já estão no painel (PED) e atualizam na hora */
async function pedidosDe(a, b) {
  const h = hoje(), k = a + "_" + b + "_" + h;
  if (k !== PEDK) { PEDK = k; PEDS = b < h ? await API.pedidos(a, b) : a < h ? await API.pedidos(a, addDias(h, -1)) : []; }
  const hj = (a <= h && b >= h) ? (Array.isArray(PED) ? PED.filter(p => p.dia === h) : []) : [];
  return PEDS.filter(p => p.dia !== h).concat(hj);
}
const barras = (o, red) => { const e = Object.entries(o).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]), m = Math.max(...e.map(x => x[1]), 1);
  return e.length ? e.map(([k, v]) => `<div class="gbar${red ? " r" : ""}"><span>${esc(k)}</span><span><i style="width:${(v / m * 100).toFixed(1)}%"></i></span><span>${R(v)}</span></div>`).join("") : `<div class="gvz">Nada no período.</div>`; };
let finT = null;
async function desenhaFin() {
  const P = periodo(); $$("#gfPer button").forEach(b => b.classList.toggle("on", b.dataset.per === PER.tipo)); $("#gfMes").value = PER.tipo === "m" ? PER.ym : "";
  let peds; try { peds = await pedidosDe(P.a, P.b); } catch (e) { console.warn(e); $("#gfK").innerHTML = `<div class="neg"><small>Erro</small><b style="font-size:14px">Não consegui ler os pedidos. Verifique a internet.</b></div>`; return; }
  const v = resumoVendas(peds), l = resumoLanc(P.a, P.b), res = v.total + l.ent - l.desp;
  $("#gfK").innerHTML = `<div><small>Vendas · ${esc(P.t)}</small><b>${R(v.total)}</b></div><div><small>Pedidos concluídos</small><b>${v.n}</b></div><div><small>Ticket médio</small><b>${R(v.n ? v.total / v.n : 0)}</b></div>
    <div><small>Outras entradas</small><b>${R(l.ent)}</b></div><div class="neg"><small>Despesas</small><b>${R(l.desp)}</b></div><div class="${res >= 0 ? "pos" : "neg"}"><small>Resultado (sobrou)</small><b>${R(res)}</b></div>`
    + (v.taxas ? `<div><small>Taxas de entrega (já nas vendas)</small><b>${R(v.taxas)}</b></div>` : "")
    + (v.nAnd ? `<div><small>Em andamento (ainda não conta)</small><b>${R(v.andamento)}</b></div>` : "");
  $("#gfPag").innerHTML = barras(v.fp); $("#gfCat").innerHTML = barras(l.cat, true);
  const contas = LANC.filter(x => x.tipo === "despesa" && x.pago === false).sort((x, y) => (x.venc || "").localeCompare(y.venc || "")), h = hoje();
  $("#gfContas").innerHTML = erroLanc ? `<div class="gvz">${esc(erroLanc)}</div>` : contas.length ? `<table class="gtb"><tr><th>Vence</th><th>Conta</th><th class="hm">Categoria</th><th class="v">Valor</th><th></th></tr>${contas.map(x => `<tr><td class="${x.venc < h ? "neg" : ""}">${dBR(x.venc)}${x.venc < h ? " ⚠️" : x.venc === h ? " (hoje)" : ""}</td><td>${esc(x.desc)}</td><td class="hm">${esc(x.cat)}</td><td class="v">${R(x.valor)}</td><td class="v"><button class="gx ok" data-gpg="${esc(x.id)}">✅ Paguei</button> <button class="gx rm" data-gdl="${esc(x.id)}" aria-label="Apagar">✕</button></td></tr>`).join("")}</table>` : `<div class="gvz">Nenhuma conta em aberto. 👍</div>`;
  const dias = Object.keys(v.dia).sort().reverse();
  $("#gfDias").innerHTML = dias.length ? `<table class="gtb"><tr><th>Dia</th><th class="v">Pedidos</th><th class="v">Vendas</th><th class="v hm">Ticket médio</th></tr>${dias.map(d => `<tr><td>${dBR(d)}</td><td class="v">${v.dia[d].n}</td><td class="v">${R(v.dia[d].v)}</td><td class="v hm">${R(v.dia[d].v / v.dia[d].n)}</td></tr>`).join("")}</table>` : `<div class="gvz">Nenhum pedido concluído no período.</div>`;
  $("#gfLanc").innerHTML = erroLanc ? `<div class="gvz">${esc(erroLanc)}</div>` : l.l.length ? `<table class="gtb"><tr><th>Data</th><th>Descrição</th><th class="hm">Categoria</th><th class="v">Valor</th><th></th></tr>${l.l.map(x => `<tr><td>${dBR(x.data)}</td><td>${esc(x.desc)}</td><td class="hm">${esc(x.cat)}</td><td class="v ${x.tipo === "despesa" ? "neg" : "pos"}">${x.tipo === "despesa" ? "− " : "+ "}${R(x.valor)}</td><td class="v"><button class="gx rm" data-gdl="${esc(x.id)}" aria-label="Apagar">✕</button></td></tr>`).join("")}</table>` : `<div class="gvz">Nenhuma despesa ou entrada lançada no período.</div>`;
}
const agendaFin = () => { clearTimeout(finT); finT = setTimeout(() => { if (VIEW === "gfin") desenhaFin(); }, 600); };
const pd0 = window.posDesenha; window.posDesenha = function () { try { pd0 && pd0.apply(this, arguments); } catch (e) { console.warn(e); } if (VIEW === "gfin") agendaFin(); };
function formLanc(tipo) {
  const conta = tipo === "conta", desp = tipo !== "entrada", cats = desp ? CAT_DESP : CAT_ENT;
  abreM(conta ? "📅 Nova conta a pagar" : desp ? "➖ Nova despesa" : "➕ Nova entrada", `
    <label for="glD">Descrição</label><input id="glD" placeholder="${conta ? "Ex.: Conta de luz de dezembro" : desp ? "Ex.: Compra no atacadão" : "Ex.: Venda de marmita por fora"}" maxlength="100">
    <label for="glV">Valor (R$)</label><input id="glV" inputmode="decimal" placeholder="0,00">
    <label for="glC">Categoria</label><select id="glC">${cats.map(c => `<option>${esc(c)}</option>`).join("")}</select>
    <label for="glDt">${conta ? "Vencimento" : "Data"}</label><input id="glDt" type="date" value="${hoje()}">
    ${desp && !conta ? `<label for="glF">Pago com</label><select id="glF"><option value="">—</option>${FPS.map(f => `<option>${f}</option>`).join("")}<option>Boleto</option><option>Transferência</option></select>` : ""}
    <div class="gerr" id="gfErr"></div><div class="gfb"><button class="big" id="glSalva" data-tipo="${tipo}">💾 Salvar</button></div>`);
  setTimeout(() => $("#glD").focus(), 50);
}
async function salvaLanc(tipo) {
  const d = $("#glD").value.trim(), v = num($("#glV").value), dt = $("#glDt").value, err = t => $("#gfErr").textContent = t;
  if (!d) return err("Escreva uma descrição."); if (!(v > 0)) return err("Digite o valor (ex.: 150,00)."); if (!dt) return err("Escolha a data.");
  const conta = tipo === "conta", x = { tipo: tipo === "entrada" ? "entrada" : "despesa", desc: d, valor: v, cat: $("#glC").value, criado: Date.now(), pago: !conta };
  if (conta) { x.venc = dt; x.data = ""; } else { x.data = dt; if ($("#glF")) x.forma = $("#glF").value; }
  const b = $("#glSalva"); b.disabled = true;
  try { await API.salvarLanc(x); fechaM(); aviso(conta ? "✔ Conta a pagar salva" : "✔ Lançamento salvo"); desenhaFin(); } catch (e) { err(erroTxt(e)); b.disabled = false; }
}

/* =====================================================================
   2c) RELATÓRIO DO CONTADOR / IMPOSTO DE RENDA
   ===================================================================== */
let REL = null;
function montaAnos() { const y = +hoje().slice(0, 4); $("#gtAno").innerHTML = [y, y - 1, y - 2].map(a => `<option>${a}</option>`).join(""); }
async function gerarRel() {
  const tipo = $("#gtTipo").value, h = hoje();
  $("#gtMes").style.display = tipo === "mes" ? "" : "none"; $("#gtAno").style.display = tipo === "ano" ? "" : "none";
  if (!$("#gtMes").value) $("#gtMes").value = addDias(h.slice(0, 7) + "-01", -1).slice(0, 7);
  let a, b, titulo;
  if (tipo === "mes") { const ym = $("#gtMes").value; a = ym + "-01"; b = fimMes(ym); titulo = "Relatório de " + nomeMes(ym); }
  else { const y = $("#gtAno").value; a = y + "-01-01"; b = y + "-12-31"; titulo = "Relatório anual de " + y; }
  if (b > h) b = h;
  $("#gtPrev").innerHTML = `<div class="vazio">Calculando…</div>`;
  let peds; try { peds = a > h ? [] : await API.pedidos(a, b); } catch (e) { $("#gtPrev").innerHTML = `<div class="vazio">Não consegui ler os pedidos. Verifique a internet.</div>`; return; }
  const v = resumoVendas(peds), l = resumoLanc(a, b), res = v.total + l.ent - l.desp;
  const linhas = {}; /* por dia (mês) ou por mês (ano) */
  const k = d => tipo === "mes" ? d : d.slice(0, 7);
  Object.entries(v.dia).forEach(([d, x]) => { const o = linhas[k(d)] = linhas[k(d)] || { v: 0, n: 0, e: 0, d: 0 }; o.v += x.v; o.n += x.n; });
  l.l.forEach(x => { const o = linhas[k(x.data)] = linhas[k(x.data)] || { v: 0, n: 0, e: 0, d: 0 }; if (x.tipo === "despesa") o.d += +x.valor || 0; else o.e += +x.valor || 0; });
  if (tipo === "ano") for (let m = 1; m <= 12; m++) { const ym = a.slice(0, 4) + "-" + String(m).padStart(2, "0"); if (ym <= h.slice(0, 7)) linhas[ym] = linhas[ym] || { v: 0, n: 0, e: 0, d: 0 }; }
  REL = { tipo, a, b, titulo, v, l, res, linhas, gerado: new Date().toLocaleString("pt-BR", { timeZone: "America/Manaus" }) };
  $("#gtPrev").innerHTML = relHtml(REL, false);
}
function relHtml(r, imp) {
  const ks = Object.keys(r.linhas).sort(), lbl = x => r.tipo === "mes" ? dBR(x) : MESES[+x.slice(5) - 1][0].toUpperCase() + MESES[+x.slice(5) - 1].slice(1);
  const tb = (cab, rows, cls) => `<table class="${cls}"><tr>${cab.map((c, i) => `<th${i ? ' class="v"' : ""}>${c}</th>`).join("")}</tr>${rows.join("")}</table>`;
  const cls = imp ? "t" : "gtb", box = (t, h) => imp ? `<h2>${t}</h2>${h}` : `<div class="gcard"><h4>${t}</h4>${h}</div>`;
  const fp = Object.entries(r.v.fp).sort((x, y) => y[1] - x[1]), cat = Object.entries(r.l.cat).sort((x, y) => y[1] - x[1]);
  return (imp ? `<h1>Lanche Paiva</h1><p class="s">${esc(r.titulo)} · período de ${dBR(r.a)} a ${dBR(r.b)}<br>Gerado em ${esc(r.gerado)} pelo painel de gestão</p>` : "")
    + (imp ? "" : `<div class="gk"><div><small>Receita de vendas</small><b>${R(r.v.total)}</b></div><div><small>Outras entradas</small><b>${R(r.l.ent)}</b></div><div class="neg"><small>Despesas</small><b>${R(r.l.desp)}</b></div><div class="${r.res >= 0 ? "pos" : "neg"}"><small>Resultado</small><b>${R(r.res)}</b></div></div>`)
    + box("1. Resumo", tb(["Item", "Valor"], [
      `<tr><td>Receita bruta de vendas (${r.v.n} pedidos concluídos)</td><td class="v">${R(r.v.total)}</td></tr>`,
      ...(r.v.taxas ? [`<tr><td>&nbsp;&nbsp;dos quais taxas de entrega (${r.v.nEnt} entregas)</td><td class="v">${R(r.v.taxas)}</td></tr>`] : []),
      `<tr><td>Outras entradas</td><td class="v">${R(r.l.ent)}</td></tr>`,
      `<tr><td><b>Total de entradas</b></td><td class="v"><b>${R(r.v.total + r.l.ent)}</b></td></tr>`,
      `<tr><td>Total de despesas pagas</td><td class="v">− ${R(r.l.desp)}</td></tr>`,
      `<tr><td><b>Resultado do período</b></td><td class="v"><b>${R(r.res)}</b></td></tr>`,
      `<tr><td>Ticket médio por pedido</td><td class="v">${R(r.v.n ? r.v.total / r.v.n : 0)}</td></tr>`], cls))
    + box("2. Receita por forma de pagamento", fp.length ? tb(["Forma de pagamento", "Valor", "%"], fp.map(([k2, x]) => `<tr><td>${esc(k2)}</td><td class="v">${R(x)}</td><td class="v">${(x / r.v.total * 100).toFixed(1).replace(".", ",")}%</td></tr>`), cls) : `<p class="gvz">Sem vendas no período.</p>`)
    + box("3. Despesas por categoria", cat.length ? tb(["Categoria", "Valor", "%"], cat.map(([k2, x]) => `<tr><td>${esc(k2)}</td><td class="v">${R(x)}</td><td class="v">${(x / r.l.desp * 100).toFixed(1).replace(".", ",")}%</td></tr>`), cls) : `<p class="gvz">Nenhuma despesa lançada.</p>`)
    + box(r.tipo === "mes" ? "4. Movimento por dia" : "4. Movimento mês a mês", ks.length ? tb([r.tipo === "mes" ? "Dia" : "Mês", "Pedidos", "Vendas", "Outras entradas", "Despesas", "Resultado"], ks.map(x => { const o = r.linhas[x]; return `<tr><td>${lbl(x)}</td><td class="v">${o.n}</td><td class="v">${R(o.v)}</td><td class="v">${R(o.e)}</td><td class="v">${R(o.d)}</td><td class="v">${R(o.v + o.e - o.d)}</td></tr>`; }), cls) : `<p class="gvz">Sem movimento.</p>`)
    + box("5. Despesas e entradas lançadas", r.l.l.length ? tb(["Data", "Tipo", "Categoria", "Descrição", "Valor"], r.l.l.slice().reverse().map(x => `<tr><td>${dBR(x.data)}</td><td class="v">${x.tipo === "despesa" ? "Despesa" : "Entrada"}</td><td class="v">${esc(x.cat)}</td><td class="v">${esc(x.desc)}${x.forma ? " · " + esc(x.forma) : ""}</td><td class="v">${x.tipo === "despesa" ? "− " : ""}${R(x.valor)}</td></tr>`), cls) : `<p class="gvz">Nenhum lançamento.</p>`)
    + `<p class="${imp ? "n" : "gvz"}">Relatório gerencial gerado a partir dos pedidos concluídos no sistema e dos lançamentos feitos pelo proprietário. Não substitui notas fiscais nem livros contábeis. Pedidos cancelados (${r.v.canc}) não entram na receita.</p>`;
}
function pdfRel() {
  if (!REL) return; const w = window.open("", "_blank");
  if (!w) { alert("O navegador bloqueou a janela. Permita pop-ups para este site e tente de novo."); return; }
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Lanche Paiva - ${esc(REL.titulo)}</title><style>
    @page{size:A4;margin:16mm 14mm}body{font:12.5px/1.45 Arial,Helvetica,sans-serif;color:#111;margin:0 auto;max-width:780px;padding:16px}
    h1{font-size:22px;margin:0}.s{color:#555;margin:4px 0 14px}h2{font-size:14px;margin:18px 0 6px;padding-bottom:4px;border-bottom:2px solid #d81f27}
    table.t{width:100%;border-collapse:collapse}table.t th{text-align:left;background:#f4f4f4;padding:6px;border:1px solid #ddd;font-size:11.5px}
    table.t td{padding:5px 6px;border:1px solid #ddd}.v{text-align:right;white-space:nowrap}.n{margin-top:20px;font-size:10.5px;color:#666}.gvz{color:#666}
    </style></head><body>${relHtml(REL, true)}<script>onload=()=>setTimeout(()=>print(),300)<\/script></body></html>`);
  w.document.close();
}
function csvRel() {
  if (!REL) return; const r = REL, c = v => { v = String(v ?? ""); return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }, n = v => Number(v || 0).toFixed(2).replace(".", ",");
  const L = [["Lanche Paiva", r.titulo], ["Período", dBR(r.a) + " a " + dBR(r.b)], ["Gerado em", r.gerado], [],
    ["RESUMO"], ["Receita bruta de vendas", n(r.v.total)], ["Pedidos concluídos", r.v.n], ["Taxas de entrega (incluídas na receita)", n(r.v.taxas)],["Outras entradas", n(r.l.ent)], ["Despesas pagas", n(r.l.desp)], ["Resultado", n(r.res)], [],
    ["RECEITA POR FORMA DE PAGAMENTO"], ...Object.entries(r.v.fp).map(([k, v]) => [k, n(v)]), [],
    ["DESPESAS POR CATEGORIA"], ...Object.entries(r.l.cat).map(([k, v]) => [k, n(v)]), [],
    [r.tipo === "mes" ? "MOVIMENTO POR DIA" : "MOVIMENTO MÊS A MÊS"], [r.tipo === "mes" ? "Dia" : "Mês", "Pedidos", "Vendas", "Outras entradas", "Despesas", "Resultado"],
    ...Object.keys(r.linhas).sort().map(k => { const o = r.linhas[k]; return [r.tipo === "mes" ? dBR(k) : k, o.n, n(o.v), n(o.e), n(o.d), n(o.v + o.e - o.d)]; }), [],
    ["LANÇAMENTOS"], ["Data", "Tipo", "Categoria", "Descrição", "Forma", "Valor"],
    ...r.l.l.slice().reverse().map(x => [dBR(x.data), x.tipo === "despesa" ? "Despesa" : "Entrada", x.cat, x.desc, x.forma || "", (x.tipo === "despesa" ? "-" : "") + n(x.valor)])];
  const blob = new Blob(["﻿" + L.map(l => l.map(c).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `Lanche-Paiva-${r.tipo === "mes" ? r.a.slice(0, 7) : r.a.slice(0, 4)}.csv`;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------- abrir cada tela ---------- */
const ABRE = {
  gcard: abreCard,
  gfin: () => { ligaLanc(); PEDK = ""; desenhaFin(); },
  gcont: () => { ligaLanc(); if (!$("#gtAno").options.length) montaAnos(); gerarRel(); }
};
$("#gtTipo").onchange = gerarRel; $("#gtMes").onchange = gerarRel; $("#gtAno").onchange = gerarRel;
$("#gtPdf").onclick = pdfRel; $("#gtCsv").onclick = csvRel;
$("#gfMes").onchange = e => { if (e.target.value) { PER = { tipo: "m", ym: e.target.value }; desenhaFin(); } };
$("#gfDesp").onclick = () => formLanc("despesa"); $("#gfEnt").onclick = () => formLanc("entrada"); $("#gfConta").onclick = () => formLanc("conta");
$("#gcNovo").onclick = () => BASE && editaNovo(null);
$("#gcPz").onclick = () => BASE && abrePizza();
$("#gcAd").onclick = () => BASE && abreAd();
$("#gcBr").onclick = abreBairros;

/* ---------- cliques ---------- */
document.addEventListener("click", async e => {
  const t = e.target.closest("button"); if (!t) return; const d = t.dataset;
  if (d.per) { PER = { tipo: d.per }; desenhaFin(); return; }
  if (d.ged) { editaBase(d.ged); return; }
  if (d.gnv) { editaNovo(d.gnv); return; }
  if (d.goc !== undefined) { const ed = clone(ED); ed.itens = ed.itens || {}; const v = ed.itens[d.goc] || {}; v.oculto = !v.oculto; if (!v.oculto) delete v.oculto; if (Object.keys(v).length) ed.itens[d.goc] = v; else delete ed.itens[d.goc]; salvaED(ed, v.oculto ? "🙈 Produto oculto no cardápio" : "👁️ Produto de volta no cardápio"); return; }
  if (d.gnoc) { const ed = clone(ED), v = (ed.novos || []).find(x => x.uid === d.gnoc); if (v) { v.oculto = !v.oculto; salvaED(ed, v.oculto ? "🙈 Produto oculto no cardápio" : "👁️ Produto de volta no cardápio"); } return; }
  if (d.gpz !== undefined) { abrePizza(); return; }
  if (t.id === "gfSalva") { salvaProduto(); return; }
  if (t.id === "gfRm") { leForm(); FORM.fotoNova = ""; FORM.removeFoto = true; formProduto(FORM); return; }
  if (t.id === "gfMaisP") { leForm(); FORM.p.push(["", ""]); formProduto(FORM); return; }
  if (d.gpr) { leForm(); FORM.p.splice(+d.gpr, 1); formProduto(FORM); return; }
  if (t.id === "gfOrig") { if (!confirm("Voltar este produto ao original (nome, descrição, preço, foto e opções)?")) return; const ed = clone(ED); const ant = (ed.itens || {})[FORM.key] || {}; if (ant.foto) API.apagarFoto(ant.foto).catch(() => {}); if (ant.oculto) ed.itens[FORM.key] = { oculto: true }; else if (ed.itens) delete ed.itens[FORM.key]; if (await salvaED(ed, "↺ Produto voltou ao original")) fechaM(); return; }
  if (t.id === "gfDel") { if (FORM.novo) { if (await excluiNovo(FORM.uid)) fechaM(); } else { fechaM(); excluiBase(FORM.key); } return; }
  if (t.id === "gpzNovo") { lePizza(); PZF.push({ base: false, n: "", d: "", v: [0, 0, 0], oculto: false }); desenhaPizza(); return; }
  if (d.gpzdel) { lePizza(); const z = PZF[+d.gpzdel]; if (!z || !confirm(`Excluir o sabor "${z.n || "novo"}"?\n\nVale depois de tocar em Salvar sabores.`)) return; if (z.base) z.del = true; else PZF.splice(+d.gpzdel, 1); desenhaPizza(); return; }
  if (d.gpzrest) { lePizza(); const z = PZF[+d.gpzrest]; if (z) z.del = false; desenhaPizza(); return; }
  if (d.gexc) { excluiBase(d.gexc); return; }
  if (d.gnexc) { excluiNovo(d.gnexc); return; }
  if (d.grest) { restauraBase(d.grest); return; }
  if (d.gmx) { if (VIEW !== "gcard") mostra("gcard"); abreMatriz(d.gmx); return; }
  if (d.gleite !== undefined) { if (VIEW !== "gcard") mostra("gcard"); abreLeite(); return; }
  if (t.id === "gmxNovo") { leMatriz(); MXF.linhas.push({ n: "", v: 0, em: MXF.cols.filter(MX_CFG[MXF.s].marca).map(x => x.key) }); desenhaMatriz(); const ns = $$("#gMb .mxn"); ns[ns.length - 1].focus(); return; }
  if (d.gmxdel) { leMatriz(); MXF.linhas.splice(+d.gmxdel, 1); desenhaMatriz(); return; }
  if (t.id === "gmxSalva") { salvaMatriz(); return; }
  if (t.id === "gltTodos" || t.id === "gltNenhum") { $$("#gMb .gltC").forEach(c => c.checked = t.id === "gltTodos"); return; }
  if (t.id === "gltSalva") { salvaLeite(); return; }
  if (t.id === "gfOpNovo") { leForm(); FORM.op = FORM.op || []; FORM.op.push({ t: "", o: [{ n: "", v: 0 }, { n: "", v: 0 }], min: 1, max: 1 }); formProduto(FORM); const ts = $$("#gMb .got"); ts[ts.length - 1].focus(); return; }
  if (d.gopdel) { leForm(); FORM.op.splice(+d.gopdel, 1); formProduto(FORM); return; }
  if (d.gopadd) { leForm(); FORM.op[+d.gopadd].o.push({ n: "", v: 0 }); formProduto(FORM); const g = $$("#gMb .gopg")[+d.gopadd], ns = g ? g.querySelectorAll(".gon") : []; ns.length && ns[ns.length - 1].focus(); return; }
  if (d.goprm) { leForm(); const [a, b] = d.goprm.split("|").map(Number); FORM.op[a].o.splice(b, 1); formProduto(FORM); return; }
  if (t.id === "gpzSalva") { salvaPizza(); return; }
  if (t.id === "gadNovo") { leAd(); ADF.push(["", 0]); desenhaAd(); return; }
  if (d.gaddel) { leAd(); ADF.splice(+d.gaddel, 1); desenhaAd(); return; }
  if (t.id === "gadSalva") { salvaAd(); return; }
  if (t.id === "glSalva") { salvaLanc(d.tipo); return; }
  if (t.id === "gbrNovo") { leBairros(); BRF.push({ n: "", t: "", oc: false }); const o = $("#gbrOut").checked, g = $("#gbrGr").value; desenhaBairros(o, num(g) || 0); const ns = $$("#gMb .bn"); ns[ns.length - 1].focus(); return; }
  if (d.gbrdel) { leBairros(); BRF.splice(+d.gbrdel, 1); desenhaBairros($("#gbrOut").checked, num($("#gbrGr").value) || 0); return; }
  if (t.id === "gbrAdd") { leBairros(); BRF = BRF.filter(b => String(b.n).trim());
    $("#gbrVarios").value.split(/\n/).map(s => s.trim()).filter(Boolean).forEach(s => { const m = s.match(/^(.*?)[\s;:\-–=]+(?:R\$\s*)?([\d.,]+)\s*$/), n = (m ? m[1] : s).trim(), v = m ? num(m[2]) : 0;
      const ex = BRF.find(b => b.n.toLowerCase() === n.toLowerCase()); if (ex) ex.t = v; else if (n) BRF.push({ n, t: v, oc: false }); });
    desenhaBairros($("#gbrOut").checked, num($("#gbrGr").value) || 0); return; }
  if (t.id === "gbrSalva") { salvaBairros(); return; }
  if (d.gpg) { const x = LANC.find(y => y.id === d.gpg); if (x && confirm(`Marcar "${x.desc}" (${R(x.valor)}) como paga hoje?`)) { try { await API.salvarLanc({ ...x, pago: true, data: hoje() }); aviso("✔ Conta paga: entrou nas despesas de hoje"); } catch (er) { alert(erroTxt(er)); } } return; }
  if (d.gdl) { const x = LANC.find(y => y.id === d.gdl); if (x && confirm(`Apagar "${x.desc}" (${R(x.valor)})?`)) { try { await API.apagarLanc(x.id); aviso("Lançamento apagado"); } catch (er) { alert(erroTxt(er)); } } return; }
});
document.addEventListener("change", async e => {
  if (e.target.id !== "gfFile" || !e.target.files[0]) return;
  leForm(); try { FORM.fotoNova = await reduzFoto(e.target.files[0]); FORM.removeFoto = false; formProduto(FORM); } catch (er) { $("#gfErr").textContent = er.message; }
});
/* os nomes editados já aparecem em "Itens do dia" logo que o painel abre */
setTimeout(() => { ligaCardapio(); carregaBase().then(atualizaCatPainel).catch(() => {}); }, 1200);
/* mesas do salão (➕/✕ e bloqueio da mesa até o pagamento) */
if (typeof ligaMesas === "function") ligaMesas(API);
})();
