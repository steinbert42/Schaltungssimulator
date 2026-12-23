/* Oszilloskop mit zwei Kanälen: 10 × 8 Teilungen, gemeinsame Nulllinie in der Bildmitte.
   Die Kanäle CH1 und CH2 sind Bauteile der Schaltung (Typ oszi). Zeit/Div und V/Div gehören zum Gerät.
   In der Zeitlupe läuft ein Zeiger über den Schirm, mit dem Finger lässt er sich auch von Hand stellen. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};

  var ZEIT = [5e-4, 1e-3, 2e-3, 5e-3, 1e-2, 2e-2, 5e-2];
  var SPANNUNG = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200];
  var TX = 50, TY = 40, BREIT = 10 * TX, HOCH = 8 * TY; /* Teilung in Pixel */
  var KANAELE = ['CH1', 'CH2'];

  /* Der Schirm bleibt in jedem Design dunkel, so wie bei einem echten Oszilloskop */
  var AUSSEHEN =
    '.schirm{display:block;width:100%;background:#07120f;border:1px solid var(--rand);border-radius:var(--ecke);touch-action:pan-y;user-select:none;-webkit-user-select:none}' +
    '.schirm.ziehbar{cursor:ew-resize}' +
    '.schirm .gitter{stroke:#24433b;stroke-width:1;fill:none}.schirm .achse{stroke:#4d7a6d;stroke-width:1.4;fill:none}' +
    '.schirm .spur{fill:none;stroke-width:2.6;stroke-linejoin:round}.schirm .kanal1{stroke:#facc15}.schirm .kanal2{stroke:#22d3ee}' +
    '.schirm .zeigerlinie{stroke:#dde3ee;stroke-width:1.4;stroke-dasharray:5 4}.schirm circle{stroke:none}.schirm circle.kanal1{fill:#facc15}.schirm circle.kanal2{fill:#22d3ee}' +
    '.schirm text{fill:#9aa5b8;font:15px var(--schrift)}' +
    '.einstellung{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:6px;font:14px/1.4 var(--schrift);color:var(--text)}' +
    '.einstellung>span{display:flex;align-items:center;gap:5px;white-space:nowrap}' +
    '.einstellung b{font-weight:600}.einstellung .kanal1 b{color:var(--kanal1)}.einstellung .kanal2 b{color:var(--kanal2)}.einstellung i{font-style:italic}.einstellung sub{line-height:0}' +
    '.einstellung button{font:inherit;color:inherit;background:var(--flaeche2);border:1px solid var(--rand);border-radius:var(--ecke);min-width:34px;padding:3px 7px;cursor:pointer}' +
    '.einstellung button:disabled{opacity:.4;cursor:default}' +
    '.einstellung .skala{min-width:66px;text-align:center;font-variant-numeric:tabular-nums}' +
    '.zeigerwerte{margin:4px 0 0;font:14px/1.4 var(--schrift);color:var(--leise);font-variant-numeric:tabular-nums;min-height:20px}' +
    '@media (pointer:coarse){.einstellung button{min-width:42px;padding:7px 9px}}';

  function Oszilloskop(app) {
    this.app = app; this.titel = 'Oszilloskop'; this.nr = 0;
    this.richteEin(null);
  }

  /* Einstellungen eines Auftrags: { zeit, v1, v2 } */
  Oszilloskop.prototype.richteEin = function (o) {
    o = o || {};
    this.zeit = o.zeit || 5e-3;
    this.v = { CH1: o.v1 || 10, CH2: o.v2 || o.v1 || 10 };
    this.ac = { CH1: false, CH2: false };
    this.nr = 0;
  };

  Oszilloskop.prototype.kanaele = function () {
    var s = this.app.schaltung;
    return KANAELE.map(function (id) { return s.finde(id); }).filter(Boolean);
  };

  /* Höhe auf dem Schirm für den Wert u an diesem Kanal */
  Oszilloskop.prototype.y = function (el, u) {
    var ruhe = this.ac[el.id] ? this.app.ergebnis.kennwert('u', el.id, 'mittel') : 0;
    return Math.max(-4000, Math.min(4000, HOCH / 2 - (u - ruhe) / this.v[el.id] * TY));
  };

  Oszilloskop.prototype.spur = function (el) {
    var erg = this.app.ergebnis, werte = erg.verlauf && erg.verlauf.u[el.id], self = this;
    if (!werte) { var y = self.y(el, erg.u[el.id] || 0).toFixed(1); return 'M0 ' + y + ' H' + BREIT; }
    var gesamt = 10 * this.zeit / erg.zeit.T * erg.zeit.n, weite = Math.max(1, Math.floor(gesamt / 900)), punkte = [];
    for (var k = 0; k < gesamt + weite; k += weite) punkte.push((k / gesamt * BREIT).toFixed(1) + ' ' + self.y(el, werte[k % erg.zeit.n]).toFixed(1));
    return 'M' + punkte.join(' L');
  };

  function gitter() {
    var g = '', a = 'M0 ' + HOCH / 2 + ' H' + BREIT + ' M' + BREIT / 2 + ' 0 V' + HOCH, k;
    for (k = 1; k < 10; k++) g += 'M' + k * TX + ' 0 V' + HOCH + ' ';
    for (k = 1; k < 8; k++) g += 'M0 ' + k * TY + ' H' + BREIT + ' ';
    for (k = 1; k < 50; k++) a += ' M' + k * TX / 5 + ' ' + (HOCH / 2 - 3) + ' v6';
    for (k = 1; k < 40; k++) a += ' M' + (BREIT / 2 - 3) + ' ' + k * TY / 5 + ' h6';
    return '<path class="gitter" d="' + g + '"/><path class="achse" d="' + a + '"/>';
  }

  Oszilloskop.prototype.html = function () {
    var self = this, app = this.app, kanaele = this.kanaele(), Z = SIM.zahlen, fest = app.niveau === 'einsteiger';
    var klasse = SIM.kanalklasse;
    function stufen(art, liste, wert) {
      var nr = liste.indexOf(wert), text = '<span class="skala">' + Z.wert(wert, art === 'zeit' ? 's' : 'V') + '/Div</span>';
      if (fest) return text;
      return '<button type="button" data-skala="' + art + '" data-stufe="-1"' + (nr === 0 ? ' disabled' : '') + ' aria-label="kleiner">−</button>' + text +
        '<button type="button" data-skala="' + art + '" data-stufe="1"' + (nr === liste.length - 1 ? ' disabled' : '') + ' aria-label="größer">+</button>';
    }
    return '<svg class="schirm' + (app.ergebnis.zeit ? ' ziehbar' : '') + '" viewBox="0 0 ' + BREIT + ' ' + HOCH + '" role="img" aria-label="Bildschirm des Oszilloskops">' +
      gitter() + kanaele.slice().reverse().map(function (el) { return '<path class="spur ' + klasse(el.id) + '" d="' + self.spur(el) + '"/>'; }).join('') +
      (kanaele.length ? '' : '<text x="' + BREIT / 2 + '" y="' + (HOCH / 2 - 14) + '" text-anchor="middle">Noch kein Kanal angeschlossen</text>') +
      '<g class="zeiger" style="display:none"><path class="zeigerlinie" d="M0 0 V' + HOCH + '"/>' +
      kanaele.map(function (el) { return '<circle class="' + klasse(el.id) + '" r="6"/>'; }).join('') + '</g></svg>' +
      '<div class="einstellung">' + kanaele.map(function (el) {
        return '<span class="' + klasse(el.id) + '"><b>' + el.id + '</b>' + (el.groesse ? SIM.setzeText('{' + el.groesse + '}') : '') + stufen(el.id, SPANNUNG, self.v[el.id]) +
          (fest ? '' : '<button type="button" data-kopplung="' + el.id + '" title="Kopplung: DC zeigt alles, AC nur den Wechselanteil">' + (self.ac[el.id] ? 'AC' : 'DC') + '</button>') + '</span>';
      }).join('') + '<span>' + (fest ? '' : '<b>Zeit</b>') + stufen('zeit', ZEIT, this.zeit) + '</span></div>' +
      (fest || !app.ergebnis.zeit ? '' : '<p class="zeigerwerte"></p>');
  };

  /* Zeiger der Zeitlupe */
  Oszilloskop.prototype.augenblick = function (ort) {
    var app = this.app, erg = app.ergebnis, zeiger = ort.querySelector('.zeiger'), text = ort.querySelector('.zeigerwerte'), self = this, Z = SIM.zahlen;
    if (!zeiger) return;
    var an = app.zeitlupe.an && !!erg.zeit, t = an ? this.nr * erg.zeit.T + app.zeitlupe.zeit() : 0, x = t / this.zeit * TX;
    zeiger.style.display = an && x <= BREIT ? '' : 'none';
    if (text) text.textContent = '';
    if (!an) return;
    zeiger.setAttribute('transform', 'translate(' + x.toFixed(1) + ' 0)');
    var punkte = zeiger.querySelectorAll('circle'), werte = [];
    this.kanaele().forEach(function (el, k) {
      punkte[k].setAttribute('cy', self.y(el, erg.u[el.id]).toFixed(1));
      werte.push(el.id + ': ' + Z.dezimal(erg.u[el.id] - (self.ac[el.id] ? erg.kennwert('u', el.id, 'mittel') : 0), 1) + ' V');
    });
    if (text) text.textContent = 'Zeiger bei ' + Z.dezimal(t * 1000, 1) + ' ms   ' + werte.join('   ');
  };

  /* Der Zeiger läuft über alle vollen Perioden auf dem Schirm */
  Oszilloskop.prototype.periodeVorbei = function () {
    this.nr = (this.nr + 1) % Math.max(1, Math.floor(10 * this.zeit / this.app.ergebnis.zeit.T + 1e-6));
  };

  Oszilloskop.prototype.klick = function (e) {
    var k = e.target.closest('button');
    if (!k) return;
    if (k.dataset.kopplung) this.ac[k.dataset.kopplung] = !this.ac[k.dataset.kopplung];
    else if (k.dataset.skala === 'zeit') { this.zeit = ZEIT[ZEIT.indexOf(this.zeit) + Number(k.dataset.stufe)]; this.nr = 0; }
    else if (k.dataset.skala) this.v[k.dataset.skala] = SPANNUNG[SPANNUNG.indexOf(this.v[k.dataset.skala]) + Number(k.dataset.stufe)];
    else return;
    this.app.bildGeaendert();
  };

  /* Finger oder Maus auf dem Schirm: Zeiger dorthin stellen */
  Oszilloskop.prototype.ziehe = function (e, schirm) {
    var zeit = this.app.ergebnis.zeit, m = schirm.getScreenCTM(), p = schirm.createSVGPoint();
    if (!zeit || !m || !this.app.zeitlupe.moeglich()) return;
    p.x = e.clientX; p.y = e.clientY;
    var t = Math.max(0, Math.min(0.9999, p.matrixTransform(m.inverse()).x / BREIT)) * 10 * this.zeit;
    this.nr = Math.floor(t / zeit.T + 1e-9);
    this.app.zeitlupe.stelle(t);
  };

  /* Für die Aufträge: Ist das Bild gut abzulesen? perioden: [kleinste, größte Zahl auf dem Schirm],
     die Kurve ist ganz zu sehen und mindestens "hoehe" Teilungen hoch */
  Oszilloskop.prototype.gutAblesbar = function (el, perioden, hoehe) {
    var erg = this.app.ergebnis;
    if (!el || !erg.zeit) return false;
    var oben = this.y(el, erg.kennwert('u', el.id, 'max')), unten = this.y(el, erg.kennwert('u', el.id, 'min')), zahl = 10 * this.zeit / erg.zeit.T;
    return oben >= 0 && unten <= HOCH && unten - oben >= hoehe * TY && zahl >= perioden[0] && zahl <= perioden[1];
  };

  SIM.Oszilloskop = Oszilloskop;
  SIM.Oszilloskop.AUSSEHEN = AUSSEHEN;
})();
