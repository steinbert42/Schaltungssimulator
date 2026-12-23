/* Zahlen: Anzeige mit Komma und Einheitenvorsatz, Lesen und Schreiben der Spice-Schreibweise */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};

  var VORSAETZE = [
    { f: 1e9, z: 'G' }, { f: 1e6, z: 'M' }, { f: 1e3, z: 'k' }, { f: 1, z: '' },
    { f: 1e-3, z: 'm' }, { f: 1e-6, z: 'µ' }, { f: 1e-9, z: 'n' }, { f: 1e-12, z: 'p' }
  ];

  /* Feste Zahl an Nachkommastellen, deutsches Komma, kein "-0,00" */
  function dezimal(x, stellen) {
    var t = Math.abs(x).toFixed(stellen);
    var minus = x < 0 && Number(t) !== 0;
    return (minus ? '−' : '') + t.replace('.', ',');
  }

  /* Bauteilwert für die Beschriftung: 100 Ω, 1,5 kΩ, 12 V */
  function wert(x, einheit) {
    if (!isFinite(x)) return '– ' + einheit;
    if (x === 0) return '0 ' + einheit;
    /* Elkos beschriftet man in µF: 2200 µF, nicht 2,2 mF */
    if (einheit === 'F' && x >= 1e-6 * 0.9999999) return String(Number((x * 1e6).toPrecision(5))).replace('.', ',') + ' µF';
    var b = Math.abs(x), v = VORSAETZE[VORSAETZE.length - 1];
    for (var k = 0; k < VORSAETZE.length; k++) {
      if (b >= VORSAETZE[k].f * 0.9999999) { v = VORSAETZE[k]; break; }
    }
    var zahl = Number((x / v.f).toPrecision(4));
    return String(zahl).replace('.', ',').replace('-', '−') + ' ' + v.z + einheit;
  }

  /* Anzeige eines Messgeräts. Strom unter 0,1 A in mA, sonst in A. Kleine Ströme, zum Beispiel in eine Basis, mit drei
     Nachkommastellen. Was noch kleiner ist, sind Restströme und Ströme durch Spannungsmesser, sie zählen als null. */
  function messwert(x, einheit) {
    var b = Math.abs(x);
    if (einheit === 'A') {
      if (b < 0.09995) return { zahl: dezimal(x * 1000, b > 0.9995e-5 && b < 0.9995e-3 ? 3 : 1), einheit: 'mA' };
      return { zahl: dezimal(x, b < 0.9995 ? 3 : 2), einheit: 'A' };
    }
    return { zahl: dezimal(x, 2), einheit: einheit };
  }

  function messtext(x, einheit) {
    var m = messwert(x, einheit);
    return m.zahl + ' ' + m.einheit;
  }

  /* Winkel: −120° */
  function grad(x) { return (x < 0 ? '−' : '') + String(Number(Math.abs(x).toPrecision(5))).replace('.', ',') + '°'; }

  /* Zahl und Einheit in Texten nicht durch einen Zeilenumbruch trennen */
  function zusammen(text) {
    return String(text).replace(/(\d) (?=(?:[mkM]?[VAWΩ]|[µnp]F|k?Hz|m?s|%)(?![A-Za-zäöüß]))/g, '$1\u00a0');
  }

  /* Eingabe der Schüler: Komma oder Punkt, die passende Einheit dahinter ist erlaubt */
  function liesEingabe(text, einheit) {
    var t = String(text).trim().replace(/\s+/g, '').replace('−', '-');
    var m = /^([+-]?\d+(?:[.,]\d+)?|[+-]?[.,]\d+)(.*)$/.exec(t);
    if (!m) return NaN;
    if (m[2] !== '' && m[2] !== einheit && !(einheit === 'Ω' && /^ohm$/i.test(m[2])) && !(einheit === 'µF' && /^[uμ]F$/.test(m[2]))) return NaN;
    return parseFloat(m[1].replace(',', '.'));
  }

  /* 1.100 kann auch elfhundert heißen. Ergebnis: Zahl mit Tausenderpunkten gelesen oder NaN */
  function mitTausenderpunkt(text) {
    var m = /^\s*(\d{1,3}(?:\.\d{3})+)(?![\d.])/.exec(String(text));
    return m ? Number(m[1].replace(/\./g, '')) : NaN;
  }

  /* Spice-Schreibweise. Achtung: m = Milli, Meg = Mega. */
  var SPICE = [
    { f: 1e12, z: 'T' }, { f: 1e9, z: 'G' }, { f: 1e6, z: 'Meg' }, { f: 1e3, z: 'k' }, { f: 1, z: '' },
    { f: 1e-3, z: 'm' }, { f: 1e-6, z: 'u' }, { f: 1e-9, z: 'n' }, { f: 1e-12, z: 'p' }, { f: 1e-15, z: 'f' }
  ];

  function spice(x) {
    if (x === 0) return '0';
    var b = Math.abs(x);
    for (var k = 0; k < SPICE.length; k++) {
      if (b >= SPICE[k].f * 0.9999999) return String(Number((x / SPICE[k].f).toPrecision(10))) + SPICE[k].z;
    }
    return String(x);
  }

  function liesSpice(text) {
    var t = String(text).trim().replace(/µ|μ/g, 'u');
    var faktor = { t: 1e12, g: 1e9, meg: 1e6, k: 1e3, m: 1e-3, u: 1e-6, n: 1e-9, p: 1e-12, f: 1e-15 };
    /* Schreibweise 4k7 = 4,7 kΩ */
    var kurz = /^([+-]?\d+)(meg|[tgkmunpf])(\d+)$/i.exec(t);
    if (kurz) return parseFloat(kurz[1] + '.' + kurz[3]) * faktor[kurz[2].toLowerCase()];
    var m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(meg|[tgkmunpf])?[a-zΩ]*$/i.exec(t);
    if (!m) return NaN;
    return parseFloat(m[1]) * (m[2] ? faktor[m[2].toLowerCase()] : 1);
  }

  /* Text aus einer geöffneten Datei für die Anzeige entschärfen */
  SIM.sicher = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };

  SIM.zahlen = {
    dezimal: dezimal, wert: wert, messwert: messwert, messtext: messtext, grad: grad, zusammen: zusammen,
    liesEingabe: liesEingabe, mitTausenderpunkt: mitTausenderpunkt, spice: spice, liesSpice: liesSpice
  };
})();
