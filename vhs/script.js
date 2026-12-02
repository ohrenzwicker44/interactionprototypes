/* =====================================================================
   KASSETTEN-TITEL  –  HIER KANNST DU DIE TITEL BEARBEITEN
   ---------------------------------------------------------------------
   Jeder Eintrag ist eine Kassette. Die Reihenfolge bestimmt das Video:
     1. Eintrag  ->  videos/vhs1.mp4
     2. Eintrag  ->  videos/vhs2.mp4
     3. Eintrag  ->  videos/vhs3.mp4   … und so weiter.
   Mehr Kassetten: einfach weitere Zeilen hinzufügen.
   Weniger Kassetten: Zeilen löschen.
   ===================================================================== */
const KASSETTEN = [
  { titel: "Generationen in China" },   // videos/vhs1.mp4
  { titel: "Generationen in Indien" },   // videos/vhs2.mp4
  { titel: "Generationen in Japan" },   // videos/vhs3.mp4
  { titel: "Generationen in Ägypten" },   // videos/vhs4.mp4
  { titel: "Generationen in Nigeria" },   // videos/vhs5.mp4
  { titel: "Generationen in BRasilien" },   // videos/vhs6.mp4
];
/* ===================== ENDE DER KASSETTEN-TITEL ===================== */


/* =====================================================================
   EINSTELLUNGEN
   ===================================================================== */
const VIDEO_ORDNER = "videos";   // Ordnername (liegt neben index.html)
const DATEI_PREFIX = "vhs";      // vhs1.mp4, vhs2.mp4 …
const DATEI_ENDUNG = ".mp4";

// Der Pfad wird ab dem Ort von script.js berechnet, damit er auch dann stimmt,
// wenn die Seite ohne abschließenden Slash aufgerufen wird.
const BASIS = document.currentScript ? document.currentScript.src : location.href;
const videoUrl = i => new URL(`${VIDEO_ORDNER}/${DATEI_PREFIX}${i + 1}${DATEI_ENDUNG}`, BASIS).href;


/* =====================================================================
   FUNKTION
   - Kassette in den Schlitz ziehen   -> Video startet
   - Kassette wieder herausziehen     -> Video stoppt
   Es gibt keine weiteren Bedienelemente.
   ===================================================================== */
const $ = id => document.getElementById(id);
const screenEl = $("screen"), video = $("video"), slot = $("slot"),
      shelf = $("shelf"), statusEl = $("status");

let geladen = null;     // Kassette, die gerade im Schlitz steckt
let drag = null;


/* ---------- Bildrauschen (solange keine Kassette im Schlitz steckt) ---------- */
const noise = $("noise");
const nctx = noise.getContext("2d");
const nimg = nctx.createImageData(noise.width, noise.height);
let noiseTimer = null;

function zeichneRauschen() {
  const d = nimg.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (Math.random() * 230) | 0;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  nctx.putImageData(nimg, 0, 0);
}
function rauschenAn() {
  if (noiseTimer) return;
  zeichneRauschen();
  noiseTimer = setInterval(zeichneRauschen, 70);
}
function rauschenAus() {
  clearInterval(noiseTimer);
  noiseTimer = null;
}


/* ---------- Wiedergabe ---------- */
function startVideo(c) {
  video.src = videoUrl(c.i);
  video.load();
  screenEl.classList.add("on");
  setTimeout(() => { if (geladen) rauschenAus(); }, 450);   // nach dem Ausblenden anhalten
  video.play().catch(() => {});
}

function stopVideo() {
  video.pause();
  video.removeAttribute("src");
  video.load();
  screenEl.classList.remove("on");
  rauschenAn();
}

video.addEventListener("ended", () => { video.currentTime = 0; video.play().catch(() => {}); });
video.addEventListener("error", () => {
  if (!geladen || !video.getAttribute("src")) return;
  statusEl.textContent = "Video nicht gefunden / nicht lesbar: " + videoUrl(geladen.i);
  const c = geladen;
  geladen = null;
  stopVideo();
  zurueck(c);
});


rauschenAn();   // Start: keine Kassette -> Rauschen


/* ---------- Kassetten aufbauen ---------- */
KASSETTEN.forEach((k, i) => {
  const home = document.createElement("div");
  home.className = "home";
  const el = document.createElement("div");
  el.className = "cassette";
  el.innerHTML = `<div class="label"><span></span></div>`;
  el.querySelector("span").textContent = k.titel;
  home.appendChild(el);
  shelf.appendChild(home);
  const c = { i, el, home, state: "home" };    // state: home | dragging | moving | inserted
  el.addEventListener("pointerdown", e => greifen(e, c));
  el.addEventListener("pointermove", ziehen);
  el.addEventListener("pointerup", loslassen);
  el.addEventListener("pointercancel", loslassen);
});


/* ---------- Ziehen ---------- */
function ueberSlot(el) {
  const r = el.getBoundingClientRect(), s = slot.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  return cx > s.left - 60 && cx < s.right + 60 && cy > s.top - 90 && cy < s.bottom + 90;
}

function greifen(e, c) {
  if (drag) return;
  if (c.state !== "home" && c.state !== "inserted") return;
  if (e.pointerType === "mouse" && e.button !== 0) return;
  const el = c.el;

  if (c.state === "inserted") {
    // Kassette wird aus dem Schlitz gezogen -> Video stoppt
    geladen = null;
    stopVideo();
    const w = parseFloat(el.style.width), h = parseFloat(el.style.height);
    drag = { c, dx: w / 2, dy: h / 2 };
    el.style.transition = "transform .2s, box-shadow .2s";
    el.style.left = (e.clientX - w / 2) + "px";
    el.style.top  = (e.clientY - h / 2) + "px";
    el.style.transform = "";                  // Klasse "held" übernimmt
  } else {
    const r = el.getBoundingClientRect();
    drag = { c, dx: e.clientX - r.left, dy: e.clientY - r.top };
    c.home.classList.add("empty");
    el.style.position = "fixed";
    el.style.inset = "auto";
    el.style.left = r.left + "px";
    el.style.top = r.top + "px";
    el.style.width = r.width + "px";
    el.style.height = r.height + "px";
    el.style.transition = "transform .15s, box-shadow .15s";
  }
  c.state = "dragging";
  el.classList.add("held");
  el.classList.remove("inslot");
  el.setPointerCapture(e.pointerId);
  e.preventDefault();
}

function ziehen(e) {
  if (!drag) return;
  const el = drag.c.el;
  el.style.left = (e.clientX - drag.dx) + "px";
  el.style.top = (e.clientY - drag.dy) + "px";
  slot.classList.toggle("ready", !geladen && ueberSlot(el));
}

function loslassen() {
  if (!drag) return;
  const c = drag.c;
  drag = null;
  const ok = !geladen && ueberSlot(c.el);
  slot.classList.remove("ready");
  if (ok) einschieben(c); else zurueck(c);
}

/** Kassette fliegt zurück an ihren Platz */
function zurueck(c) {
  const el = c.el, h = c.home.getBoundingClientRect();
  c.state = "moving";
  c.home.classList.add("empty");
  el.style.transition = "left .45s cubic-bezier(.2,.8,.2,1), top .45s cubic-bezier(.2,.8,.2,1)," +
                        "width .45s, height .45s, transform .45s, box-shadow .45s";
  el.style.left = h.left + "px";
  el.style.top = h.top + "px";
  el.style.width = h.width + "px";
  el.style.height = h.height + "px";
  el.style.transform = "none";
  el.classList.remove("held");
  el.classList.remove("inslot");
  setTimeout(() => {
    el.removeAttribute("style");
    c.home.classList.remove("empty");
    c.state = "home";
  }, 480);
}


/* ---------- Einschieben ---------- */
// Die Kassette liegt in voller Größe im (kassettengroßen) Schlitz
// und lässt sich dort wieder herausziehen.
function slotMasse() {
  const s = slot.getBoundingClientRect();
  // Schlitz und Kassette sind exakt gleich groß
  return { w: s.width, h: s.height, left: s.left, top: s.top };
}

function einschieben(c) {
  const el = c.el, m = slotMasse();
  geladen = c;
  statusEl.textContent = "";
  c.state = "inserted";
  el.style.transition = "left .35s ease, top .35s ease, width .35s ease, height .35s ease," +
                        "transform .35s ease, box-shadow .35s";
  el.style.left = m.left + "px";
  el.style.top = m.top + "px";
  el.style.width = m.w + "px";
  el.style.height = m.h + "px";
  el.classList.remove("held");
  el.classList.add("inslot");
  el.style.transform = "none";
  startVideo(c);
}

// Beim Scrollen / Skalieren bleibt die Kassette im Schlitz
function haltInSlot() {
  if (!geladen || geladen.state !== "inserted") return;
  const el = geladen.el, m = slotMasse();
  el.style.transition = "none";
  el.style.left = m.left + "px";
  el.style.top = m.top + "px";
  el.style.width = m.w + "px";
  el.style.height = m.h + "px";
}
window.addEventListener("scroll", haltInSlot, { passive: true });
window.addEventListener("resize", haltInSlot);
