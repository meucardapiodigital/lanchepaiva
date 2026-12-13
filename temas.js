/* =====================================================================
   TEMAS DO CARDÁPIO: Natal e Ano Novo   (sistema Lima Tech, 13/12/2026)
   O dono liga e desliga no painel › Dados da loja › Tema.
   Tudo que se mexe fica no FUNDO (tela atrás do cardápio, sem receber toque):
   nada passa na frente dos lanches, dos botões nem do pedido.
   O mesmo arquivo serve para as 3 lojas: data-loja = tri | top | pai
   ===================================================================== */
(() => {
"use strict";
const LOJA = (document.currentScript && document.currentScript.dataset.loja) || "tri", FUNDO = /[?&]base=1/.test(location.search);
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const COR = { natal: { tri: "#4a0910", top: "#6d0a12" }, anonovo: { tri: "#0a1130", top: "#0a1130", pai: "#0a1130" } };
const ANO = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() >= 6 ? 1 : 0); };   /* dezembro já deseja o ano que vem */

/* ---------- gorro do Papai Noel e chapéu de festa ---------- */
let nId = 0;
const gorro = () => { nId++; return `<svg class="tg-g" viewBox="0 0 250 180" aria-hidden="true"><defs><linearGradient id="tgV@" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4444a"/><stop offset=".5" stop-color="#d3121c"/><stop offset="1" stop-color="#8d0710"/></linearGradient><radialGradient id="tgB@" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".65" stop-color="#f6f3f1"/><stop offset="1" stop-color="#cfc6c4"/></radialGradient></defs><path d="M34 138C38 84 72 28 124 18c50-9 86 24 100 76-16-15-32-19-46-13 12 18 18 38 19 57z" fill="url(#tgV@)"/><path d="M178 81c-13-19-30-31-50-35 20 9 33 27 40 48 2 14 4 28 3 44h26c-1-19-7-39-19-57z" fill="#7d050e" opacity=".5"/><path d="M62 104c9-30 27-53 52-64" fill="none" stroke="#ff8a86" stroke-width="7" stroke-linecap="round" opacity=".5"/><g class="pp"><circle cx="224" cy="106" r="20" fill="url(#tgB@)"/><g fill="#fff"><circle cx="214" cy="95" r="7"/><circle cx="229" cy="91" r="7"/><circle cx="208" cy="108" r="6"/><circle cx="222" cy="104" r="8"/></g></g><g fill="#d9d0ce"><circle cx="26" cy="150" r="17"/><circle cx="206" cy="150" r="17"/><rect x="22" y="134" width="188" height="36" rx="18"/></g><g fill="#fff"><circle cx="27" cy="145" r="15"/><circle cx="48" cy="140" r="15"/><circle cx="70" cy="142" r="15"/><circle cx="92" cy="139" r="15"/><circle cx="115" cy="141" r="15"/><circle cx="138" cy="139" r="15"/><circle cx="160" cy="142" r="15"/><circle cx="183" cy="140" r="15"/><circle cx="204" cy="145" r="15"/><rect x="26" y="138" width="180" height="24" rx="12"/></g></svg>`.replace(/@/g, nId); };
const festa = () => { nId++; return `<svg class="tg-c" viewBox="0 0 160 190" aria-hidden="true"><defs><linearGradient id="tcA@" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b47c8"/><stop offset=".5" stop-color="#16277f"/><stop offset="1" stop-color="#0a1244"/></linearGradient><linearGradient id="tcB@" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#ffc93c"/><stop offset="1" stop-color="#c98700"/></linearGradient><clipPath id="tcC@"><path d="M80 26 146 160Q80 186 14 160Z"/></clipPath></defs>
<path d="M80 26 146 160Q80 186 14 160Z" fill="url(#tcA@)"/><g clip-path="url(#tcC@)"><path d="M20 80Q80 104 150 70l4 18Q82 124 16 100zM6 126q74 30 150-4l2 18q-76 34-156 6z" fill="url(#tcB@)"/><g fill="#fff3b0"><circle cx="82" cy="62" r="4"/><circle cx="60" cy="118" r="4.500"/><circle cx="104" cy="116" r="4.500"/><circle cx="84" cy="158" r="4"/></g><path d="M60 60 30 150" stroke="#7d95ff" stroke-width="8" opacity=".35"/></g>
<path d="M14 160Q80 186 146 160l2 12Q80 200 12 172z" fill="url(#tcB@)"/><g class="pf"><path d="m80 2 6 14 15-6-6 15 14 6-14 6 6 15-15-6-6 14-6-14-15 6 6-15-14-6 14-6-6-15 15 6z" fill="url(#tcB@)"/><circle cx="80" cy="31" r="8" fill="#fff6c9"/></g></svg>`.replace(/@/g, nId); };

/* ---------- estilo ---------- */
const CSS = `
#temaFx{position:fixed;left:0;top:0;z-index:-1;pointer-events:none;display:none}
#temaLz{display:none;position:absolute;left:0;right:0;top:0;height:44px;overflow:hidden;pointer-events:none;z-index:1}#temaLz svg{position:absolute;left:50%;transform:translateX(-50%)}
#temaLz g{animation:tgPisca 2.4s ease-in-out infinite}@keyframes tgPisca{50%{opacity:.4}}#temaLz .hl{opacity:.22}
body.temaOn #temaFx,body.temaOn #temaLz{display:block}
.tcap{position:absolute;pointer-events:none;z-index:4;display:none;filter:drop-shadow(0 4px 4px rgba(0,0,0,.35))}.tcap svg{display:block;width:100%;height:auto;overflow:visible;animation:tgCai .9s cubic-bezier(.3,1.2,.5,1) .3s both}
body.temaOn .tcap{display:block}.tcap .tg-g,.tcap .tg-c{display:none}body.tNatal .tcap .tg-g,body.tAnonovo .tcap .tg-c{display:block}
@keyframes tgCai{0%{opacity:0;transform:translateY(-90px) rotate(-18deg)}60%{opacity:1;transform:translateY(5px) rotate(5deg)}100%{opacity:1;transform:none}}
.tcap .pp{transform-box:fill-box;transform-origin:30% -60%;animation:tgPomp 3.4s ease-in-out 1.6s infinite}@keyframes tgPomp{50%{transform:rotate(9deg)}}
.tcap .pf{transform-box:fill-box;transform-origin:50% 50%;animation:tgBri 2.6s ease-in-out infinite}@keyframes tgBri{50%{transform:rotate(22deg) scale(1.1)}}
.tfesta{display:none;width:max-content;max-width:100%;margin:14px auto 0;padding:8px 18px;border-radius:999px;font-weight:800;font-size:15px;line-height:1.2;text-align:center}
body.temaOn .tfesta{display:block}
body.tNatal .tfesta{background:linear-gradient(#23994f,#136a34);color:#fff;box-shadow:0 0 0 2px rgba(255,255,255,.75),0 8px 18px rgba(0,0,0,.3)}
body.tAnonovo .tfesta{background:linear-gradient(#ffe48a,#f0b21d);color:#131a3f;box-shadow:0 0 0 2px rgba(255,255,255,.6),0 8px 20px rgba(0,0,0,.35)}
`;
const CSSL = {
tri: `
body.temaOn #embers{display:none}body.temaOn header{padding-top:30px}body.temaOn .brand{overflow:visible!important;padding-top:26px!important}
#tri .tcap{width:84%;left:26%;top:-22%;transform:rotate(7deg)}body.temaOn #tri{height:152px}body.temaOn #tri .in2{top:30px}@media (max-width:480px){body.temaOn #tri{height:126px}body.temaOn #tri .in2{top:27px}}
#tri .tcap .tg-c,#intro .guy .tcap .tg-c{width:62%;margin-left:12%}
#intro .guy .tcap{width:78%;left:29%;top:-18.500%;transform:rotate(7deg)}
#tri .tcap{top:-27px;width:68px;left:22px}@media (max-width:480px){#tri .tcap{width:55px;left:18px;top:-21px}}
#hLogo .tcap{width:44%;left:33%;top:-15%;transform:rotate(9deg)}#hLogo .tcap .tg-c{width:48%;margin:-2% 0 0 18%}
body.tNatal{--bg:#3c070d;--card:#3a0a10;--line:rgba(255,120,110,.35);--or:#e0423a;--or2:#ff7a6b;--or3:#8f0f18;background:#4a0910}
body.tNatal::before{background:radial-gradient(90% 46% at 50% 0%,rgba(255,70,60,.42),transparent 72%),radial-gradient(120% 90% at 50% 50%,transparent 55%,rgba(25,0,3,.5)),repeating-linear-gradient(90deg,rgba(30,0,4,.34) 0 2px,transparent 2px 23vw),linear-gradient(170deg,#7d0f19,#4d0a12 55%,#3a070d)}
body.tNatal nav.cats{background:rgba(58,7,13,.95)}body.tNatal .chip.on{background:linear-gradient(#2aa35a,#157040);border-color:#4cc77c;box-shadow:0 4px 14px rgba(20,120,60,.45)}
body.tNatal .ribbon,body.tNatal .sh h2,body.tNatal .cb .ft,body.tNatal #intro .sub{background:linear-gradient(#e8443c,#ad101b);text-shadow:0 2px 0 #5c0810}body.tNatal .ribbon::before,body.tNatal .ribbon::after{background:#7d0a13}
body.tNatal .pr{background:linear-gradient(#2aa35a,#157040);box-shadow:0 3px 0 #0b4526;text-shadow:0 1px 0 #0b4526}
body.tNatal .dish{background:linear-gradient(100deg,rgba(38,4,8,.88),rgba(78,14,20,.84))}body.tNatal .promo{background:linear-gradient(160deg,#5a0d14,#2a0508);border-color:#e0423a}body.tNatal .cb{background:linear-gradient(#6b131b,#35080d)}
body.tNatal .notice{background:rgba(30,0,4,.4);border-color:rgba(255,150,140,.4);color:#ffe6dc}
body.tNatal #intro{background:radial-gradient(70% 55% at 50% 42%,#b5161f 0%,#6d0a12 62%,#3a060b 100%)}
body.tAnonovo{--bg:#0a1130;--card:#111a45;--line:rgba(255,205,90,.35);--or:#e9b02c;--or2:#ffd766;--or3:#a87400;background:#0a1130}
body.tAnonovo::before{background:radial-gradient(80% 42% at 50% 0%,rgba(92,120,255,.34),transparent 72%),radial-gradient(60% 36% at 88% 78%,rgba(255,196,60,.12),transparent 70%),linear-gradient(175deg,#16236a,#0c1440 50%,#070b24)}
body.tAnonovo nav.cats{background:rgba(9,15,46,.95)}body.tAnonovo .chip{color:#e8ecff;border-color:rgba(255,205,90,.4)}
body.tAnonovo .chip.on,body.tAnonovo .ribbon,body.tAnonovo .sh h2,body.tAnonovo .cb .ft,body.tAnonovo .pr,body.tAnonovo #intro .sub{background:linear-gradient(#ffe07a,#eaa90f);color:#131a3f;text-shadow:none;border-color:#ffe07a}body.tAnonovo .chip.on{box-shadow:0 4px 14px rgba(255,196,60,.35)}body.tAnonovo .pr{box-shadow:0 3px 0 #8a5f00}body.tAnonovo .pr small{color:#3a3a5a}
body.tAnonovo .ribbon::before,body.tAnonovo .ribbon::after{background:#a87400}
body.tAnonovo .dish{background:linear-gradient(100deg,rgba(6,10,34,.9),rgba(24,36,96,.84))}body.tAnonovo .dish .ds,body.tAnonovo .sh p{color:#cfd7ff}body.tAnonovo .promo{background:linear-gradient(160deg,#1a2768,#080d2b);border-color:#e9b02c}body.tAnonovo .cb{background:linear-gradient(#22307c,#0c1238)}
body.tAnonovo .notice{background:rgba(6,10,34,.5);border-color:rgba(255,205,90,.45);color:#eef1ff}
body.tAnonovo #intro{background:radial-gradient(70% 55% at 50% 42%,#2a3ea8 0%,#131d5c 60%,#070b24 100%)}
`,
top: `
body.temaOn header.wrap{padding-top:64px}
.tlg{position:relative;display:block;width:min(270px,68vw);margin:0 auto}.tlg .mlogo{width:100%}
body.temaOn .tlg{animation:boia 5s ease-in-out infinite}body.temaOn .tlg .mlogo{animation:none}
.tlg .tcap{width:40%;left:33%;top:-30%;transform:rotate(9deg)}.tlg .tcap .tg-c{width:54%;margin:-10% 0 0 20%}
body.tNatal{--verm:#c20f1b;--verm2:#8f0f18;background:#6d0a12}
body.tNatal::before{background:radial-gradient(90% 46% at 50% 4%,#c01822 0%,transparent 72%),linear-gradient(175deg,#940f19,#6d0a12 55%,#4d070d)}
body.tNatal .lado{background:repeating-linear-gradient(-45deg,#fff 0 13px,#d4121c 13px 26px)}
body.tNatal .chip.on,body.tNatal .px,body.tNatal .cbo .cv,body.tNatal .mz .tm span{background:#146b38;color:#fff}body.tNatal .tarja{background:#146b38;color:#fff}
body.tNatal #intro{background:radial-gradient(60% 45% at 50% 46%,#c01822,#6d0a12)}
body.tAnonovo{--verm:#1c2c86;--verm2:#121d5e;--cafe:#0e1640;background:#0a1130}
body.tAnonovo::before{background:radial-gradient(90% 46% at 50% 2%,#2a3ea8 0%,transparent 72%),linear-gradient(175deg,#16236a,#0c1440 50%,#070b24)}
body.tAnonovo .lado{background:repeating-linear-gradient(-45deg,#ffd24a 0 13px,#131d5c 13px 26px)}
body.tAnonovo .notice{background:rgba(6,10,34,.55)}body.tAnonovo .li .ds{color:#dbe1ff}body.tAnonovo .ht,body.tAnonovo .gira{filter:drop-shadow(0 4px 0 rgba(0,0,20,.4))}
body.tAnonovo .palco .chao{background:radial-gradient(closest-side,rgba(0,0,25,.6),transparent)}body.tAnonovo .cats{box-shadow:0 8px 18px rgba(0,0,30,.45)}
body.tAnonovo #intro{background:radial-gradient(60% 45% at 50% 46%,#2a3ea8,#0c1440)}
`,
pai: `
body.tAnonovo{background:#0a1130}
body.tAnonovo:before{content:"";position:fixed;inset:0;z-index:-2;background:radial-gradient(90% 50% at 50% 6%,#2a3ea8 0%,rgba(42,62,168,0) 72%),linear-gradient(178deg,#16236a,#0c1440 50%,#070b24)}
body.tAnonovo .hero{padding-top:50px}body.tAnonovo .logo{margin-top:48px}
body.tAnonovo .hero h1{color:#fff;text-shadow:0 3px 14px rgba(0,0,30,.5)}body.tAnonovo .tag{color:#ffe2a0}
body.tAnonovo .logo:before{background:radial-gradient(closest-side,rgba(255,205,80,.4),rgba(255,205,80,0))}
body.tAnonovo .bar{background:#0c1440;border-color:rgba(255,255,255,.14);box-shadow:0 8px 18px -10px rgba(0,0,20,.8)}
body.tAnonovo .cat{background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.2);color:#eef1ff}body.tAnonovo .cat.on{background:#ffcf45;border-color:#ffcf45;color:#131a3f;box-shadow:none}
body.tAnonovo .tg{color:#fff}body.tAnonovo .sh p,body.tAnonovo footer{color:#dbe1ff}body.tAnonovo footer b{color:#fff}
body.tAnonovo #fab{box-shadow:0 16px 36px rgba(0,0,20,.55)}
body.tAnonovo #intro{background:radial-gradient(80% 60% at 50% 45%,#2a3ea8,#0c1440)}
.logo .tcap{width:38%;left:34%;top:-29%;transform:rotate(9deg)}#intro .il .tcap{width:38%;left:34%;top:-29%;transform:rotate(9deg)}.tcap img{animation:none}
` };

/* ---------- peças (criadas só quando um tema é ligado pela primeira vez) ---------- */
let feito = false;
function cria() {
  if (feito) return; feito = true;
  const s = document.createElement("style"); s.textContent = CSS + (CSSL[LOJA] || ""); document.head.appendChild(s);
  const c = document.createElement("canvas"); c.id = "temaFx"; c.setAttribute("aria-hidden", "true"); document.body.prepend(c);
  const z = document.createElement("div"); z.id = "temaLz"; z.setAttribute("aria-hidden", "true"); (LOJA === "top" && $("#pag0") || document.body).appendChild(z);
  const poe = p => { if (!p) return; const e = document.createElement("span"); e.className = "tcap"; e.setAttribute("aria-hidden", "true"); e.innerHTML = gorro() + festa(); p.appendChild(e); };
  const fx = document.createElement("div"); fx.className = "tfesta";
  if (LOJA === "tri") { poe($("#tri .in2")); poe($("#intro .guy")); poe($("#hLogo .tl3")); const a = $("header .ribbon"); a && a.after(fx); }
  if (LOJA === "top") { const m = $(".mlogo"); if (m) { const w = document.createElement("span"); w.className = "tlg"; m.replaceWith(w); w.appendChild(m); poe(w); w.after(fx); } }
  if (LOJA === "pai") { poe($(".logo")); poe($("#intro .il")); const a = $(".hero .tag"); a && a.after(fx); }
}
function luzes(t) {
  const n = Math.max(9, Math.round(innerWidth / 46)), W = n * 46, cs = t === "natal" ? ["#ffd54a", "#ff5a52", "#5fd38a", "#fff1c9"] : ["#ffd54a", "#fff6d8", "#ffbe2e", "#9fb4ff"]; let d = "M0 6", b = "";
  for (let i = 0; i < n; i++) { const x = i * 46; d += ` Q${x + 23} 30 ${x + 46} 6`; b += `<g transform="translate(${x + 23} 18)" style="animation-delay:${(i % 4) * .6}s"><circle class="hl" r="11" cy="9" fill="${cs[i % 4]}"/><rect x="-2.500" y="-1" width="5" height="5" rx="1" fill="${t === "natal" ? "#24492f" : "#8a6a1a"}"/><path d="M0 3c4.500 2 5 8.500 0 13-5-4.500-4.500-11 0-13z" fill="${cs[i % 4]}"/></g>`; }
  return `<svg viewBox="0 0 ${W} 44" width="${W}" height="44"><path d="${d}" fill="none" stroke="${t === "natal" ? "#2f5d3c" : "#b8943a"}" stroke-width="2.200"/>${b}</svg>`;
}

/* ---------- efeitos no fundo: 30 quadros por segundo, param sozinhos com a tela apagada ---------- */
let FX = null; const R = Math.random;
function paraFx() { if (!FX) return; cancelAnimationFrame(FX.r); removeEventListener("resize", FX.t); FX = null; const c = $("#temaFx"); c && c.getContext("2d").clearRect(0, 0, c.width, c.height); }
function ligaFx(tema) {
  paraFx(); const c = $("#temaFx"), x = c.getContext("2d"), N = FX = { r: 0 }; let W, H, ant = 0, pts = [];
  const neve = y => { const z = R(); return { x: R() * W, y: y == null ? -12 : y, r: 1.1 + z * 2.5, v: 14 + z * 26, a: .28 + z * .5, f: R() * 6.3, b: 8 + R() * 16, g: z > .8 }; };
  const ouro = y => { const z = R(); return { x: R() * W, y: y == null ? -10 : y, w: 2 + z * 3, v: 12 + z * 20, a: .25 + z * .4, f: R() * 6.3, b: 6 + R() * 12, c: ["#ffd54a", "#fff3c0", "#f0b21d", "#b9c6ff"][R() * 4 | 0] }; };
  N.t = () => { const d = Math.min(2, devicePixelRatio || 1); if (W === innerWidth && Math.abs(H - innerHeight) < 120) return; W = innerWidth; H = innerHeight + 120; c.width = W * d; c.height = H * d; c.style.width = W + "px"; c.style.height = H + "px"; x.setTransform(d, 0, 0, d, 0, 0);
    pts = tema === "natal" ? Array.from({ length: Math.min(90, Math.round(W * H / 7600)) }, () => neve(R() * H)) : Array.from({ length: Math.min(44, Math.round(W * H / 11000)) }, () => ouro(R() * H)); };
  N.t(); addEventListener("resize", N.t);
  /* fogos: sobe um rastro, abre em flor e apaga devagar; no máximo 2 por vez */
  const PAL = [["#ffd54a", "#fff3c0"], ["#ff7a6b", "#ffd0c4"], ["#8fb0ff", "#e3ebff"], ["#7be0a6", "#dcffe9"], ["#e59bff", "#f8e2ff"]]; let fogos = [], prox = .5;
  const lanca = () => { const y = H * (.1 + R() * .42); fogos.push({ x: W * (.12 + R() * .76), y: H * .95, ty: y, vy: -(H * .95 - y) / .95, c: PAL[R() * PAL.length | 0], t: 0, p: null }); };
  const abre = f => { const n = 30 + (R() * 12 | 0), v = 120 + R() * 70; f.p = Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + R() * .12, q = v * (i % 3 ? 1 : .58) * (.9 + R() * .2); return { x: f.x, y: f.ty, vx: Math.cos(a) * q, vy: Math.sin(a) * q, c: f.c[i % 3 ? 0 : 1] }; }); f.t = 0; };
  const passo = t => {
    if (FX !== N) return; N.r = requestAnimationFrame(passo); if (t - ant < 30) return; const dt = Math.min(.06, (t - ant) / 1000); ant = t; x.clearRect(0, 0, W, H);
    if (tema === "natal") for (let i = 0; i < pts.length; i++) { const f = pts[i]; f.y += f.v * dt; f.f += dt * .7; if (f.y > H + 12) { pts[i] = neve(); continue; } const px = f.x + Math.sin(f.f) * f.b; x.globalAlpha = f.a;
      if (f.g) { x.save(); x.translate(px, f.y); x.rotate(f.f * .5); x.strokeStyle = "#fff"; x.lineWidth = 1.1; x.beginPath(); for (let k = 0; k < 3; k++) { const q = k * Math.PI / 3, s = f.r * 1.9; x.moveTo(-Math.cos(q) * s, -Math.sin(q) * s); x.lineTo(Math.cos(q) * s, Math.sin(q) * s); } x.stroke(); x.restore(); }
      else { x.fillStyle = "#fff"; x.beginPath(); x.arc(px, f.y, f.r, 0, 6.3); x.fill(); } }
    else {
      for (let i = 0; i < pts.length; i++) { const f = pts[i]; f.y += f.v * dt; f.f += dt * 1.6; if (f.y > H + 10) { pts[i] = ouro(); continue; } x.globalAlpha = f.a; x.fillStyle = f.c; const s = Math.abs(Math.cos(f.f)) * f.w + .6; x.fillRect(f.x + Math.sin(f.f * .5) * f.b - s / 2, f.y, s, f.w * 1.5); }
      prox -= dt; if (prox <= 0 && fogos.length < 2) { lanca(); prox = 1.2 + R() * 1.4; }
      x.lineCap = "round"; fogos = fogos.filter(f => { f.t += dt;
        if (!f.p) { f.y += f.vy * dt; x.globalAlpha = .55; x.strokeStyle = f.c[1]; x.lineWidth = 2; x.beginPath(); x.moveTo(f.x, f.y); x.lineTo(f.x, f.y + 16); x.stroke(); if (f.y <= f.ty) abre(f); return true; }
        const k = 1 - f.t / 1.9; if (k <= 0) return false; const at = Math.pow(.2, dt);
        f.p.forEach(p => { p.vx *= at; p.vy = p.vy * at + 26 * dt; const ox = p.x, oy = p.y; p.x += p.vx * dt; p.y += p.vy * dt; x.globalAlpha = .8 * k; x.strokeStyle = p.c; x.lineWidth = 2.4; x.beginPath(); x.moveTo(ox - p.vx * .13, oy - p.vy * .13); x.lineTo(p.x, p.y); x.stroke(); }); return true; });
    }
    x.globalAlpha = 1;
  };
  N.r = requestAnimationFrame(passo);
}

let ATUAL = "", corAntes = null;
const TEMAS = window.TEMAS = {
  get atual() { return ATUAL; },
  aplica(t) {
    t = t === "natal" || t === "anonovo" ? t : ""; if (FUNDO || t === ATUAL) return; ATUAL = t; const b = document.body.classList, mt = $('meta[name="theme-color"]');
    if (t) cria(); b.toggle("temaOn", !!t); b.toggle("tNatal", t === "natal"); b.toggle("tAnonovo", t === "anonovo");
    if (mt) { if (t) { if (corAntes == null) corAntes = mt.content; mt.content = COR[t][LOJA] || corAntes; } else if (corAntes != null) { mt.content = corAntes; corAntes = null; } }
    if (!t) { paraFx(); return; }
    $("#temaLz").innerHTML = luzes(t); $$(".tfesta").forEach(e => e.textContent = t === "natal" ? "🎄 Feliz Natal! 🎄" : `✨ Feliz ${ANO()}! ✨`); ligaFx(t);
  },
  fala: () => ATUAL === "natal" ? "Feliz Natal, chefia! 🎅 Toca no que quiser que eu te mostro" : ATUAL === "anonovo" ? `Feliz ${ANO()}, chefia! 🥳 Toca no que quiser que eu te mostro` : ""
};
})();