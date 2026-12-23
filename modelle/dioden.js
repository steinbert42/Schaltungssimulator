/* Bauteilbibliothek: Dioden, LEDs und Z-Dioden.
   Große Buchstaben sind Spice-Parameter (IS, N, RS, BV, IBV, NBV), kleine die Grenzwerte aus dem Datenblatt:
     imax   größter Dauerstrom in A          usperr  höchste zulässige Sperrspannung in V
     pmax   größte Verlustleistung in W      uz      Z-Spannung bei 5 mA in V
   Die Durchbruchspannung BV liegt etwas über usperr, so wie bei echten Dioden auch.
   Eigene Modelle (.model bzw. .lib) kommen über die Profi-Ansicht dazu. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};

  function gleichrichter(name, usperr) { return { name: name, IS: 7e-9, N: 1.81, RS: 0.04, BV: usperr * 1.25, IBV: 1e-6, imax: 1, usperr: usperr }; }
  /* schein: Farbe des Lichts, steht in der CSS-Datei des Designs */
  function led(name, farbe, is, n, rs) { return { name: name, farbe: farbe, schein: 'var(--' + name.toLowerCase().replace('_', '-') + ')', IS: is, N: n, RS: rs, imax: 0.03, usperr: 5 }; }
  function z(name, uz) { return { name: name, uz: uz, IS: 1e-12, N: 1.3, RS: 1, BV: uz, IBV: 5e-3, NBV: 1.5, pmax: 0.5 }; }

  var LISTE = {
    diode: [
      gleichrichter('1N4001', 50), gleichrichter('1N4002', 100), gleichrichter('1N4004', 400), gleichrichter('1N4007', 1000),
      { name: '1N4148', IS: 2.52e-9, N: 1.752, RS: 0.568, BV: 110, IBV: 1e-6, imax: 0.2, usperr: 100 }
    ],
    /* Durchlassspannung bei 20 mA: rot 2,0 V, gelb 2,1 V, grün 2,2 V, blau 3,1 V, weiß 3,2 V */
    led: [
      led('LED_ROT', 'rot', 1.52e-18, 2, 4), led('LED_GELB', 'gelb', 2.2e-19, 2, 4), led('LED_GRUEN', 'grün', 3.2e-20, 2, 4),
      led('LED_BLAU', 'blau', 7e-19, 3, 8), led('LED_WEISS', 'weiß', 1.93e-19, 3, 8)
    ],
    zdiode: [['3V9', 3.9], ['4V7', 4.7], ['5V1', 5.1], ['5V6', 5.6], ['6V2', 6.2], ['6V8', 6.8], ['7V5', 7.5], ['8V2', 8.2], ['9V1', 9.1], ['10', 10], ['12', 12], ['15', 15], ['18', 18]]
      .map(function (p) { return z('BZX55C' + p[0], p[1]); })
  };

  function finde(name) {
    var gesucht = String(name).toUpperCase(), treffer = null;
    Object.keys(LISTE).forEach(function (art) {
      LISTE[art].forEach(function (m) { if (m.name.toUpperCase() === gesucht) treffer = m; });
    });
    return treffer;
  }

  /* Bauteilart zu einem Modell. Transistoren nennen sie selbst, Dioden sind am Namen oder an der Durchbruchspannung zu erkennen. */
  function artVon(m) { return m.art || (/LED/i.test(m.name) ? 'led' : m.BV && m.BV < 40 ? 'zdiode' : 'diode'); }

  /* Modell aus einer Datei übernehmen. Ein vorhandenes mit demselben Namen wird ersetzt. */
  function nimm(m) {
    var art = artVon(m), alt = finde(m.name);
    Object.keys(LISTE).forEach(function (a) { LISTE[a] = LISTE[a].filter(function (x) { return x !== alt; }); });
    var neu = Object.assign({ fremd: true }, STANDARD[art] || { IS: 1e-14, N: 1, RS: 0 }, m);
    if (art === 'led') { neu.farbe = neu.name; neu.schein = 'var(--led-gelb)'; }
    if (art === 'zdiode') neu.uz = neu.BV;
    LISTE[art].push(neu);
    return art;
  }
  /* Was in Spice gilt, wenn das Modell dazu nichts angibt */
  var BIPOLAR = { IS: 1e-16, BF: 100, BR: 1 }, MOSFET = { VTO: 0, KP: 2e-5, IS: 1e-14 };
  var STANDARD = { npn: BIPOLAR, pnp: BIPOLAR, nmos: MOSFET, pmos: MOSFET };

  SIM.bibliothek = {
    liste: function (art) { return LISTE[art] || []; }, finde: finde, artVon: artVon, nimm: nimm,
    dazu: function (listen) { Object.assign(LISTE, listen); } /* weitere Bauteilarten, siehe transistoren.js */
  };
})();
