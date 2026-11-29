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
const VIDEO_ORDNER = "videos";   // Ordnername (liegt neben index.html). Falls dein Ordner
                                 // "video" heißt, ändere es hier.
const DATEI_PREFIX = "vhs";      // vhs1.mp4, vhs2.mp4 …
const DATEI_ENDUNG = ".mp4";
const START_LAUTSTAERKE = 7;     // 0–10
const LADEZEIT_MS = 900;         // Rauschen, bevor das Video startet
const SPRUNG_SEK  = 10;          // Weite von REW / FF

// Der Pfad wird ab dem Ort von script.js berechnet, damit er auch dann stimmt,
// wenn die Seite ohne abschließenden Slash aufgerufen wird.
const BASIS = document.currentScript ? document.currentScript.src : location.href;
const videoUrl = i => new URL(`${VIDEO_ORDNER}/${DATEI_PREFIX}${i + 1}${DATEI_ENDUNG}`, BASIS).href;


/* =====================================================================
   ELEMENTE
   ===================================================================== */
const $ = id => document.getElementById(id);
const screenEl = $("screen"), video = $("video"), noise = $("noise"), osdEl = $("osd");
const slot = $("slot"), shelf = $("shelf"), statusEl = $("status");
const dispStatus = $("dispStatus"), dispTime = $("dispTime");
const btn = {};
document.querySelectorAll("[data-act]").forEach(b => btn[b.dataset.act] = b);


/* =====================================================================
   BILDSCHIRM: Rauschen, Modus, Bildschirmanzeige (OSD)
   ===================================================================== */
const nctx = noise.getContext("2d");
const nimg = nctx.createImageData(noise.width, noise.height);
let noiseTimer = null;

function zeichneRauschen() {
  const d = nimg.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (Math.random() * 210) | 0;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  nctx.putImageData(nimg, 0, 0);
}

function setMode(m) {                         // "static" | "black" | "video"
  screenEl.dataset.mode = m;
  if (m === "static" && !noiseTimer) {
    zeichneRauschen();
    noiseTimer = setInterval(zeichneRauschen, 70);
  } else if (m !== "static" && noiseTimer) {
    clearInterval(noiseTimer);
    noiseTimer = null;
  }
}

let osdTimer = null;
function osd(text, dauerhaft = false) {
  osdEl.textContent = text;
  osdEl.classList.add("show");
  clearTimeout(osdTimer);
  if (!dauerhaft) osdTimer = setTimeout(() => osdEl.classList.remove("show"), 1800);
}
function osdAus() { clearTimeout(osdTimer); osdEl.classList.remove("show"); }


/* =====================================================================
   ZUSTAND DES REKORDERS
   ===================================================================== */
let zustand = "none";        // none | load | stop | play | pause
let geladen = null;          // Kassette, die gerade im Laufwerk steckt
let ladeToken = 0;
let lautstaerke = START_LAUTSTAERKE;
video.volume = lautstaerke / 10;

const STATUS_TEXT = {
  none: "KEINE KASSETTE", load: "LADE …", stop: "STOP", play: "PLAY", pause: "PAUSE",
};

function formatZeit(s) {
  s = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = String(m).padStart(2, "0"), ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function aktualisiereZeit() {
  dispTime.textContent = (zustand === "none" || zustand === "load") ? "--:--" : formatZeit(video.currentTime);
}

function setZ(z) {
  zustand = z;
  dispStatus.textContent = STATUS_TEXT[z];
  const bereit = z === "stop" || z === "play" || z === "pause";
  btn.play.disabled = btn.stop.disabled = btn.rew.disabled = btn.ff.disabled = !bereit;
  btn.eject.disabled = z === "none";
  btn.play.classList.toggle("on", z === "play");
  btn.play.textContent = z === "play" ? "Pause" : "Play";
  slot.classList.toggle("loaded", z !== "none");

  setMode(z === "none" || z === "load" ? "static" : z === "stop" ? "black" : "video");

  if (z === "none")       osd("Keine Kassette", true);
  else if (z === "load")  osd("Lade …", true);
  else if (z === "stop")  osd("Stop", true);
  else if (z === "pause") osd("Pause", true);
  else if (z === "play")  osd("Play");
  aktualisiereZeit();
}


/* =====================================================================
   WIEDERGABE
   ===================================================================== */
function ladeVideo(c) {
  const token = ++ladeToken;
  setZ("load");
  video.src = videoUrl(c.i);
  video.load();
  setTimeout(() => {
    if (token !== ladeToken) return;           // inzwischen ausgeworfen
    video.play().then(() => {
      if (token === ladeToken) setZ("play");
    }).catch(() => {
      if (token === ladeToken) setZ("stop");   // Browser blockiert Autoplay -> manuell starten
    });
  }, LADEZEIT_MS);
}

function togglePlay() {
  if (zustand === "play") {
    video.pause();
    setZ("pause");
  } else if (zustand === "stop" || zustand === "pause") {
    video.play().then(() => setZ("play")).catch(() => {});
  }
}

function stoppen() {
  if (zustand !== "play" && zustand !== "pause") return;
  video.pause();
  video.currentTime = 0;
  setZ("stop");
}

function springe(delta) {
  if (zustand !== "play" && zustand !== "pause" && zustand !== "stop") return;
  const dauer = video.duration || 0;
  video.currentTime = Math.min(Math.max(0, video.currentTime + delta), Math.max(0, dauer - 0.1));
  osd(delta < 0 ? "◀◀ Rew" : "Ff ▶▶");
  aktualisiereZeit();
}

function lauter(delta) {
  lautstaerke = Math.min(10, Math.max(0, lautstaerke + delta));
  video.volume = lautstaerke / 10;
  osd("Vol " + "■".repeat(lautstaerke) + "□".repeat(10 - lautstaerke));
}

video.addEventListener("timeupdate", aktualisiereZeit);
video.addEventListener("ended", () => { video.currentTime = 0; setZ("stop"); osd("Ende", true); });
video.addEventListener("error", () => {
  if (!geladen || !video.getAttribute("src")) return;
  statusEl.textContent = "Video nicht gefunden / nicht lesbar: " + videoUrl(geladen.i);
  setZ("none");
  osd("Datei fehlt", true);
});

btn.play.addEventListener("click", togglePlay);
btn.stop.addEventListener("click", stoppen);
btn.rew.addEventListener("click", () => springe(-SPRUNG_SEK));
btn.ff.addEventListener("click", () => springe(SPRUNG_SEK));
btn.eject.addEventListener("click", auswerfen);
btn.volm.addEventListener("click", () => lauter(-1));
btn.volp.addEventListener("click", () => lauter(1));

document.addEventListener("keydown", e => {
  if (e.code === "Space" && e.target === document.body) { e.preventDefault(); togglePlay(); }
});


/* =====================================================================
   KASSETTEN AUFBAUEN
   ===================================================================== */
const kassetten = KASSETTEN.map((k, i) => {
  const home = document.createElement("div");
  home.className = "home";
  const el = document.createElement("div");
  el.className = "cassette";
  el.innerHTML = `<div class="label"><span class="no"></span><span class="title"></span></div>`;
  el.querySelector(".no").textContent = String(i + 1).padStart(2, "0");
  el.querySelector(".title").textContent = k.titel;   // textContent: Sonderzeichen sind unkritisch
  home.appendChild(el);
  shelf.appendChild(home);
  const c = { i, el, home, state: "home" };           // state: home | dragging | moving | inserted
  el.addEventListener("pointerdown", e => greifen(e, c));
  el.addEventListener("pointermove", ziehen);
  el.addEventListener("pointerup", loslassen);
  el.addEventListener("pointercancel", loslassen);
  return c;
});


/* =====================================================================
   KASSETTEN ZIEHEN
   ===================================================================== */
let drag = null;

function ueberSlot(el) {
  const r = el.getBoundingClientRect(), s = slot.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  return cx > s.left - 50 && cx < s.right + 50 && cy > s.top - 70 && cy < s.bottom + 70;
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

/** Kassette fliegt zurück an ihren Platz im Archiv */
function zurueck(c, verzoegerung = 0) {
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
  }, 480 + verzoegerung);
}


/* =====================================================================
   EINSCHIEBEN / AUSWERFEN
   ===================================================================== */
const FLACH = "perspective(500px) rotateX(78deg) scale(.9)";

function einschieben(c) {
  const el = c.el, s = slot.getBoundingClientRect();
  const w = parseFloat(el.style.width), h = parseFloat(el.style.height);
  c.state = "moving";
  geladen = c;
  statusEl.textContent = "";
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
  setZ("none");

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


/* =====================================================================
   INIT
   ===================================================================== */
setZ("none");
