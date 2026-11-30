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
  { titel: "Titel 1" },   // videos/vhs1.mp4
  { titel: "Titel 2" },   // videos/vhs2.mp4
  { titel: "Titel 3" },   // videos/vhs3.mp4
  { titel: "Titel 4" },   // videos/vhs4.mp4
  { titel: "Titel 5" },   // videos/vhs5.mp4
  { titel: "Titel 6" },   // videos/vhs6.mp4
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
   BEDIENUNG (ohne sichtbare Knöpfe)
   - Kassette in den Schlitz ziehen  -> Video startet
   - Klick auf den Bildschirm / Leertaste -> Pause / Weiter
   - Klick auf den Schlitz -> Kassette wird ausgeworfen
   ===================================================================== */
const $ = id => document.getElementById(id);
const screenEl = $("screen"), video = $("video"), slot = $("slot"),
      shelf = $("shelf"), statusEl = $("status");

let geladen = null;     // Kassette, die gerade im Schlitz steckt
let ladeToken = 0;


/* ---------- Wiedergabe ---------- */
function ladeVideo(c) {
  const token = ++ladeToken;
  video.src = videoUrl(c.i);
  video.load();
  screenEl.classList.add("on");
  setTimeout(() => {
    if (token !== ladeToken) return;           // inzwischen ausgeworfen
    video.play().catch(() => {});              // wird sonst per Klick gestartet
  }, 450);
}

function togglePlay() {
  if (!geladen || !video.getAttribute("src")) return;
  if (video.paused) video.play().catch(() => {}); else video.pause();
}

screenEl.addEventListener("click", togglePlay);
document.addEventListener("keydown", e => {
  if (e.code === "Space" && e.target === document.body) { e.preventDefault(); togglePlay(); }
});
slot.addEventListener("click", () => auswerfen());

video.addEventListener("ended", () => { video.currentTime = 0; });
video.addEventListener("error", () => {
  if (!geladen || !video.getAttribute("src")) return;
  statusEl.textContent = "Video nicht gefunden / nicht lesbar: " + videoUrl(geladen.i);
  auswerfen();
});


/* ---------- Kassetten aufbauen ---------- */
const kassetten = KASSETTEN.map((k, i) => {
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
  return c;
});


/* ---------- Ziehen ---------- */
let drag = null;

function ueberSlot(el) {
  const r = el.getBoundingClientRect(), s = slot.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  return cx > s.left - 60 && cx < s.right + 60 && cy > s.top - 90 && cy < s.bottom + 90;
}

function greifen(e, c) {
  if (drag || c.state !== "home") return;
  if (e.pointerType === "mouse" && e.button !== 0) return;
  const el = c.el, r = el.getBoundingClientRect();
  drag = { c, dx: e.clientX - r.left, dy: e.clientY - r.top };
  c.state = "dragging";
  c.home.classList.add("empty");
  el.style.position = "fixed";
  el.style.inset = "auto";
  el.style.left = r.left + "px";
  el.style.top = r.top + "px";
  el.style.width = r.width + "px";
  el.style.height = r.height + "px";
  el.style.transition = "transform .15s, box-shadow .15s";
  el.classList.add("held");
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
  el.style.transition = "left .45s cubic-bezier(.2,.8,.2,1), top .45s cubic-bezier(.2,.8,.2,1)," +
                        "width .45s, height .45s, transform .45s, box-shadow .45s, opacity .2s";
  el.style.left = h.left + "px";
  el.style.top = h.top + "px";
  el.style.width = h.width + "px";
  el.style.height = h.height + "px";
  el.style.transform = "none";
  el.style.opacity = "1";
  el.classList.remove("held");
  setTimeout(() => {
    el.removeAttribute("style");
    c.home.classList.remove("empty");
    c.state = "home";
  }, 480);
}


/* ---------- Einschieben / Auswerfen ---------- */
const FLACH = "perspective(500px) rotateX(78deg) scale(.9)";

function einschieben(c) {
  const el = c.el, s = slot.getBoundingClientRect();
  const w = parseFloat(el.style.width), h = parseFloat(el.style.height);
  c.state = "moving";
  geladen = c;
  statusEl.textContent = "";
  slot.classList.add("loaded");
  el.style.transition = "left .35s ease, top .35s ease, transform .5s ease .1s, opacity .25s ease .4s";
  el.style.left = (s.left + s.width / 2 - w / 2) + "px";
  el.style.top  = (s.top + s.height / 2 - h / 2) + "px";
  el.classList.remove("held");
  el.style.transform = FLACH;
  el.style.opacity = "0";
  setTimeout(() => {
    el.style.visibility = "hidden";
    c.state = "inserted";
    ladeVideo(c);
  }, 650);
}

let auswerfenLaeuft = false;
function auswerfen() {
  if (!geladen || auswerfenLaeuft || geladen.state !== "inserted") return;
  auswerfenLaeuft = true;
  const c = geladen, el = c.el;
  geladen = null;
  ladeToken++;
  video.pause();
  video.removeAttribute("src");
  video.load();
  screenEl.classList.remove("on");
  slot.classList.remove("loaded");

  // Kassette erscheint flach im Schlitz, richtet sich auf und fliegt zurück
  const s = slot.getBoundingClientRect();
  const w = parseFloat(el.style.width), h = parseFloat(el.style.height);
  c.state = "moving";
  el.style.transition = "none";
  el.style.left = (s.left + s.width / 2 - w / 2) + "px";
  el.style.top  = (s.top + s.height / 2 - h / 2) + "px";
  el.style.transform = FLACH;
  el.style.opacity = "0";
  el.style.visibility = "visible";
  void el.offsetHeight;                          // Reflow, damit die Animation startet
  el.style.transition = "transform .4s ease, opacity .25s ease";
  el.style.transform = "perspective(500px) rotateX(0deg) scale(1.02)";
  el.style.opacity = "1";
  setTimeout(() => {
    zurueck(c);
    setTimeout(() => { auswerfenLaeuft = false; }, 500);
  }, 380);
}
