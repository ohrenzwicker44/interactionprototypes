/* =====================================================================
   PROGRAMM-TEXTE  –  HIER KANNST DU DIE TEXTE BEARBEITEN
   ---------------------------------------------------------------------
   Jeder Eintrag entspricht einem Programm (Reihenfolge = gen1 … gen6).
     jahr:       Position auf dem Jahresstrahl (zwischen JAHR_START und JAHR_ENDE)
     titel:      die Überschrift auf der Texttafel
     abschnitte: die Sinnabschnitte des Textes. Jeder Abschnitt hat
                   label: kleine Zwischenüberschrift (z. B. "Inhalt"; leer lassen = ohne)
                   text:  der Text. Eine Leerzeile (\n\n) beginnt einen neuen Absatz.
   (Alternativ geht auch ein einfaches  inhalt: "…"  statt abschnitte.)
   ===================================================================== */
const L1 = "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.";
const L2 = "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim.";
const L3 = "Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae ab illo inventore veritatis.";

const ABSCHNITTE = [
  { label: "Überschtift 1",       text: L1 + "\n\n" + L2 },
  { label: "Überschtift 2",  text: L3 },
  { label: "Überschtift 3",    text: L2 },
];

const PROGRAMME = [
  { jahr: 1960, titel: "Generation 1", abschnitte: ABSCHNITTE },   // sound/gen1.mp3
  { jahr: 1972, titel: "Generation 2", abschnitte: ABSCHNITTE },   // sound/gen2.mp3
  { jahr: 1984, titel: "Generation 3", abschnitte: ABSCHNITTE },   // sound/gen3.mp3
  { jahr: 1996, titel: "Generation 4", abschnitte: ABSCHNITTE },   // sound/gen4.mp3
  { jahr: 2008, titel: "Generation 5", abschnitte: ABSCHNITTE },   // sound/gen5.mp3
  { jahr: 2020, titel: "Generation 6", abschnitte: ABSCHNITTE },   // sound/gen6.mp3
];
/* ===================== ENDE DER PROGRAMM-TEXTE ===================== */


/* =====================================================================
   EINSTELLUNGEN
   ===================================================================== */
const CROSSFADE_SEK         = 0.5;   // Dauer des Crossfades
const STOPP_VERZOEGERUNG_MS = 250;   // so lange ohne Bewegung = "Regler steht"
const MAX_WINKEL            = 150;   // Regler dreht von -150° bis +150°
const JAHR_START = 1950;             // Anfang des Jahresstrahls
const JAHR_ENDE  = 2030;             // Ende des Jahresstrahls

// Audiodateien (relativ zu index.html)
const NOISE_PFAD = "sound/noise.mp3";
const PFADE      = PROGRAMME.map((_, i) => `sound/gen${i + 1}.mp3`);


/* =====================================================================
   ELEMENTE
   ===================================================================== */
const $ = id => document.getElementById(id);
const knob = $("knob"), needle = $("needle"), scaleEl = $("scale");
const startEl = $("startBtn").parentElement, startBtn = $("startBtn");
const lamp = $("lamp"), freqEl = $("freq"), statusEl = $("status");
const plate = $("plate"), metaEl = $("plateMeta"),
      titelEl = $("plateTitel"), inhaltEl = $("plateInhalt");

const proz = j => ((j - JAHR_START) / (JAHR_ENDE - JAHR_START)) * 100;
const fmt  = j => String(Math.round(j));


/* =====================================================================
   JAHRESSTRAHL AUFBAUEN
   ===================================================================== */
const markerEls = [];
(function baueSkala() {
  for (let j = JAHR_START; j <= JAHR_ENDE; j += 1) {
    const major = j % 10 === 0;
    const ganz  = j % 5 === 0;
    const t = document.createElement("div");
    t.className = "tick " + (major ? "major" : ganz ? "whole" : "half");
    t.style.left = proz(j) + "%";
    scaleEl.insertBefore(t, needle);
    if (major) {
      const n = document.createElement("div");
      n.className = "num";
      n.textContent = j;
      n.style.left = proz(j) + "%";
      scaleEl.insertBefore(n, needle);
    }
  }
  PROGRAMME.forEach((p, i) => {
    const s = document.createElement("div");
    s.className = "station";
    s.style.left = proz(p.jahr) + "%";
    s.innerHTML = `<i></i><span>${i + 1}</span>`;
    scaleEl.insertBefore(s, needle);
    markerEls.push(s);
  });
})();


/* =====================================================================
   AUDIO
   Einfache <audio>-Elemente mit relativen Pfaden (sound/gen1.mp3 …).
   Alle Loops laufen stumm mit und werden nur lauter/leiser geregelt –
   wie bei einem echten Radio, bei dem die Sender immer senden.
   ===================================================================== */
let ctx = null;            // nur wenn über http(s) geöffnet (für saubere Lautstärke auch auf iOS)
let noiseKanal = null;
let programmKanaele = [];
let audioBereit = false;
const fehler = [];

function meldeFehler(pfad) {
  if (!fehler.includes(pfad)) fehler.push(pfad);
  statusEl.textContent = "Datei nicht gefunden / nicht lesbar: " + fehler.join(", ");
}

function erstelleKanal(pfad) {
  const el = new Audio(pfad);
  el.loop = true;
  el.preload = "auto";
  el.addEventListener("error", () => meldeFehler(pfad));
  const kanal = { el, gain: null, level: 0, anim: false };

  if (ctx) {
    try {
      const src = ctx.createMediaElementSource(el);
      kanal.gain = ctx.createGain();
      kanal.gain.gain.value = 0;
      src.connect(kanal.gain).connect(ctx.destination);
    } catch (e) { kanal.gain = null; el.volume = 0; }
  } else {
    el.volume = 0;
  }
  return kanal;
}

function setLevel(k, v) {
  k.level = Math.max(0, Math.min(1, v));
  if (k.gain) k.gain.gain.value = k.level;
  else k.el.volume = k.level;
}

// kleiner Fader für alle Kanäle
let tickerLaeuft = false;
function fadeTo(k, ziel, dauerSek) {
  if (dauerSek <= 0) { k.anim = false; setLevel(k, ziel); return; }
  k.from = k.level; k.to = ziel;
  k.t0 = performance.now(); k.dur = dauerSek * 1000;
  k.anim = true;
  if (!tickerLaeuft) { tickerLaeuft = true; requestAnimationFrame(ticker); }
}
function ticker(now) {
  let aktiv = false;
  [noiseKanal, ...programmKanaele].forEach(k => {
    if (!k || !k.anim) return;
    const p = Math.min(1, (now - k.t0) / k.dur);
    setLevel(k, k.from + (k.to - k.from) * p);
    if (p >= 1) k.anim = false; else aktiv = true;
  });
  if (aktiv) requestAnimationFrame(ticker); else tickerLaeuft = false;
}

async function audioStarten() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC && location.protocol.startsWith("http")) {
    ctx = new AC();
    await ctx.resume();
  }
  noiseKanal = erstelleKanal(NOISE_PFAD);
  programmKanaele = PFADE.map(erstelleKanal);

  const alle = [noiseKanal, ...programmKanaele];
  await Promise.allSettled(alle.map(k => k.el.play()));

  audioBereit = true;
  lamp.classList.add("on");
  aktualisiereAudio(true);
}

/** Lautstärken je nach Zustand (dreht / steht) */
function aktualisiereAudio(sofort = false) {
  if (!audioBereit) return;
  const d = sofort ? 0 : CROSSFADE_SEK;
  fadeTo(noiseKanal, dreht ? 1 : 0, d);
  programmKanaele.forEach((k, i) => {
    fadeTo(k, (!dreht && i === aktuellerSender) ? 1 : 0, d);
  });
}


/* =====================================================================
   REGLER-ZUSTAND
   ===================================================================== */
const jahrAusWinkel = w => JAHR_START + ((w + MAX_WINKEL) / (MAX_WINKEL * 2)) * (JAHR_ENDE - JAHR_START);
const winkelAusJahr = j => -MAX_WINKEL + ((j - JAHR_START) / (JAHR_ENDE - JAHR_START)) * MAX_WINKEL * 2;

function naechsterSender(j) {
  let best = 0, dist = Infinity;
  PROGRAMME.forEach((p, i) => {
    const d = Math.abs(p.jahr - j);
    if (d < dist) { dist = d; best = i; }
  });
  return best;
}

let winkel = winkelAusJahr(PROGRAMME[0].jahr);
let aktuellerSender = naechsterSender(jahrAusWinkel(winkel));
let dreht = false;
let stoppTimer = null;
let zeigerGedrueckt = false;

function zeichne() {
  const j = jahrAusWinkel(winkel);
  knob.style.transform = `rotate(${winkel}deg)`;
  needle.style.left = proz(j) + "%";
  freqEl.textContent = fmt(j);
  const s = naechsterSender(j);
  markerEls.forEach((m, i) => m.classList.toggle("active", i === s));
  knob.setAttribute("aria-valuenow", s + 1);
}

function zeigeText(i) {
  const p = PROGRAMME[i];
  metaEl.textContent = `Programm ${i + 1} · ${fmt(p.jahr)}`;
  titelEl.textContent = p.titel;
  // Text in Sinnabschnitte und Absätze gliedern
  inhaltEl.textContent = "";
  const abschnitte = p.abschnitte || [{ label: "", text: p.inhalt || "" }];
  abschnitte.forEach(a => {
    const sek = document.createElement("div");
    sek.className = "sektion";
    const lab = document.createElement("div");
    lab.className = "sektion-label";
    lab.textContent = a.label || "";
    const body = document.createElement("div");
    body.className = "sektion-text";
    String(a.text).split(/\n\s*\n/).forEach(absatz => {
      const par = document.createElement("p");
      par.textContent = absatz.trim();
      body.appendChild(par);
    });
    sek.append(lab, body);
    inhaltEl.appendChild(sek);
  });
}

function beiBewegung() {
  const warSchon = dreht;
  dreht = true;
  zeichne();
  if (!warSchon) {
    plate.classList.add("tuning");
    aktualisiereAudio();            // Crossfade: Programm -> Rauschen
  }
  clearTimeout(stoppTimer);
  if (!zeigerGedrueckt) planeStopp();
}

function planeStopp() {
  clearTimeout(stoppTimer);
  stoppTimer = setTimeout(beiStopp, STOPP_VERZOEGERUNG_MS);
}

function beiStopp() {
  dreht = false;
  aktuellerSender = naechsterSender(jahrAusWinkel(winkel));
  zeigeText(aktuellerSender);
  plate.classList.remove("tuning");
  aktualisiereAudio();              // Crossfade: Rauschen -> Programm
}

function setzeWinkel(neu) {
  const b = Math.max(-MAX_WINKEL, Math.min(MAX_WINKEL, neu));
  if (b === winkel) return;
  winkel = b;
  beiBewegung();
}


/* =====================================================================
   EINGABE: Ziehen (Maus/Touch), Mausrad, Tastatur
   ===================================================================== */
let letzterZeigerWinkel = 0;

function zeigerWinkel(e) {
  const r = knob.getBoundingClientRect();
  return Math.atan2(e.clientY - (r.top + r.height / 2),
                    e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
}

knob.addEventListener("pointerdown", e => {
  zeigerGedrueckt = true;
  knob.setPointerCapture(e.pointerId);
  letzterZeigerWinkel = zeigerWinkel(e);
  e.preventDefault();
});

knob.addEventListener("pointermove", e => {
  if (!zeigerGedrueckt) return;
  const w = zeigerWinkel(e);
  let diff = w - letzterZeigerWinkel;
  if (diff > 180) diff -= 360;
  if (diff < -180) diff += 360;
  letzterZeigerWinkel = w;
  setzeWinkel(winkel + diff);
});

function zeigerLos() {
  if (!zeigerGedrueckt) return;
  zeigerGedrueckt = false;
  if (dreht) planeStopp();
}
knob.addEventListener("pointerup", zeigerLos);
knob.addEventListener("pointercancel", zeigerLos);

knob.addEventListener("wheel", e => {
  e.preventDefault();
  setzeWinkel(winkel + e.deltaY * 0.25);
}, { passive: false });

knob.addEventListener("keydown", e => {
  if (e.key === "ArrowRight" || e.key === "ArrowUp")   { setzeWinkel(winkel + 4); e.preventDefault(); }
  if (e.key === "ArrowLeft"  || e.key === "ArrowDown") { setzeWinkel(winkel - 4); e.preventDefault(); }
});


/* =====================================================================
   START (Browser erlauben Ton erst nach einem Klick)
   ===================================================================== */
startBtn.addEventListener("click", async () => {
  startBtn.disabled = true;
  startBtn.textContent = "Lade …";
  try {
    await audioStarten();
  } catch (err) {
    console.error(err);
    statusEl.textContent = "Audio konnte nicht gestartet werden: " + err.message;
  }
  startEl.style.display = "none";
});


/* =====================================================================
   INIT
   ===================================================================== */
zeichne();
zeigeText(aktuellerSender);
