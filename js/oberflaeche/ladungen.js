/* Wandernde Ladungen auf Leitungen und Bauteilen.
   Die Punkte haben überall denselben Abstand, ihre Geschwindigkeit ist proportional zum Strom.
   Deshalb kommen an einem Abzweig in jeder Sekunde so viele Punkte an, wie in den Zweigen weiterlaufen.
   Gezeichnet werden gepunktete Linien. Beim Wandern ändert sich nur stroke-dashoffset, das schaffen auch Tablets. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};
  var R = SIM.raster, A = SIM.anordnung;
  var RP = 20;             /* Pixel je Rastereinheit, zugleich der Abstand der Punkte */
  var TEMPO = 2.5;         /* Punkte je Sekunde beim größten Strom einer neuen Schaltung */
  var HOECHSTENS = 10, MINDESTENS = 0.03;

  function Ladungen(app) {
    this.app = app; this.schaltung = null;
    this.strecken = []; this.gruppen = []; this.pfade = [];
    this.phasen = {}; this.jeAmpere = 0;
  }

  Ladungen.prototype.sichtbar = function () { return !!this.app.anzeige.ladungen && !this.app.fehlerVersteckt(); };

  /* Alle Strecken, auf denen Ladungen liegen: Leitungsstücke und Bauteile. strom() liefert den Strom im Augenblick. */
  Ladungen.prototype.sammle = function () {
    var app = this.app, erg = app.ergebnis, liste = [];
    function ort(p) { return typeof p === 'string' ? p : R.schluessel(p); }
    function neu(name, punkte, strom, anfang, ende) {
      var laenge = 0;
      for (var k = 1; k < punkte.length; k++) laenge += Math.hypot(punkte[k][0] - punkte[k - 1][0], punkte[k][1] - punkte[k - 1][1]);
      if (laenge < 0.5) return;
      liste.push({
        name: name, punkte: punkte, strom: strom, anfang: ort(anfang || punkte[0]), ende: ort(ende || punkte[punkte.length - 1]),
        abstand: laenge * RP / Math.max(1, Math.round(laenge)) /* eine ganze Zahl von Punkten je Strecke, dann passen sie an den Ecken */
      });
    }
    /* Im Bipolartransistor laufen Kollektor- und Basisstrom in der Mitte zusammen und fließen gemeinsam aus dem Emitter
       heraus. Im MOSFET geht der Strom durch den Kanal. Das Gate ist davon getrennt, auf seinem Draht steht alles still. */
    function transistor(el) {
      var t = A.transistorlage(el), w = SIM.schaltzeichen[el.typ].wege, winkel = A.stelle(el).winkel * Math.PI / 180, steuer = erg.steuer[el.id], innen = el.id + ' innen';
      function dreh(p) {
        var x = p[0] / RP, y = (t.spiegeln ? -p[1] : p[1]) / RP;
        return [t.x + x * Math.cos(winkel) - y * Math.sin(winkel), t.y + x * Math.sin(winkel) + y * Math.cos(winkel)];
      }
      function haupt() { return erg.i[el.id] || 0; }
      function basis() { return erg.i[steuer] || 0; }
      var a = [el.a].concat(w.a.map(dreh)), b = w.b.map(dreh).concat([el.b]), c = [el.c].concat(w.c.map(dreh));
      if (/\.G$/.test(steuer)) { neu(el.id, a.concat(b), haupt); neu(steuer, c, basis); return; }
      neu(el.id, a, haupt, el.a, innen);
      neu(steuer, c, basis, el.c, innen);
      neu(el.id + '.E', b, function () { return haupt() + basis(); }, innen, el.b);
    }
    erg.stuecke.forEach(function (s) { neu(R.schluessel(s.von) + '-' + R.schluessel(s.nach), [s.von, s.nach], function () { return s.i; }); });
    app.schaltung.elemente.forEach(function (el) {
      var art = SIM.bauteile[el.typ].ladungen;
      if (art === false || (el.typ === 'schalter' && !el.zu) || el.raus) return;
      if (el.c) { transistor(el); return; }
      function strom() { return erg.i[el.id] || 0; }
      /* Die Messleitungen des Strommessers setzen neben dem Anschluss an, gehören aber zu diesem Knoten */
      var weg = A.weg(el), p = app.schaltung.enden(el);
      if (art !== 'bis zu den Platten') { neu(el.id, weg, strom, p[0], p[1]); return; }
      /* Durch einen Kondensator kommt keine Ladung hindurch, sie sammelt sich auf den Platten */
      var s = A.stelle(el), l = Math.hypot(s.nach[0] - s.von[0], s.nach[1] - s.von[1]), halb = SIM.schaltzeichen[el.typ].halb / RP;
      var ex = (s.nach[0] - s.von[0]) / l * halb, ey = (s.nach[1] - s.von[1]) / l * halb;
      neu(el.id + '.a', [s.von, [s.x - ex, s.y - ey]], strom);
      neu(el.id + '.b', [[s.x + ex, s.y + ey], s.nach], strom);
    });
    return liste;
  };

  /* Strecken ohne Abzweig dazwischen bilden eine Gruppe. Alle Punkte einer Gruppe laufen gemeinsam. */
  Ladungen.prototype.ordne = function () {
    var self = this, an = {}, gruppen = [];
    this.strecken = this.sammle();
    this.strecken.forEach(function (s) { (an[s.anfang] = an[s.anfang] || []).push(s); (an[s.ende] = an[s.ende] || []).push(s); });
    this.strecken.forEach(function (start) {
      if (start.gruppe) return;
      var g = { phase: self.phasen[start.name] || 0, strom: start.strom };
      gruppen.push(g);
      start.gruppe = g; start.sinn = 1;
      ['ende', 'anfang'].forEach(function (seite) {
        var s = start, k = start[seite];
        while (an[k].length === 2) {
          var n = an[k][0] === s ? an[k][1] : an[k][0];
          if (n === s || n.gruppe) break;
          /* gleicher Sinn, wenn die eine Strecke dort aufhört, wo die andere anfängt */
          n.sinn = (s.ende === k) === (n.anfang === k) ? s.sinn : -s.sinn;
          n.gruppe = g;
          k = n.anfang === k ? n.ende : n.anfang;
          s = n;
        }
      });
    });
    this.gruppen = gruppen;
  };

  /* Punkte je Sekunde und Ampere. Bleibt beim Verstellen gleich, damit mehr Strom auch schneller aussieht. */
  Ladungen.prototype.stelleTempo = function (groesster) {
    var v = groesster * this.jeAmpere;
    if (groesster < 1e-7) return;
    if (!this.jeAmpere || v < MINDESTENS) this.jeAmpere = TEMPO / groesster;
    else if (v > HOECHSTENS) this.jeAmpere = HOECHSTENS / groesster;
  };

  Ladungen.prototype.svg = function () {
    if (this.schaltung !== this.app.schaltung) { this.schaltung = this.app.schaltung; this.phasen = {}; this.jeAmpere = 0; }
    this.ordne();
    this.stelleTempo(this.app.ergebnis.groesster);
    return '<g class="ladungen">' + this.strecken.map(function (s) {
      return '<path d="M' + s.punkte.map(function (p) { return p[0] * RP + ' ' + p[1] * RP; }).join(' L') + '" stroke-dasharray="0.01 ' + (s.abstand - 0.01).toFixed(3) + '"/>';
    }).join('') + '</g>';
  };

  /* Nach dem Zeichnen des Plans: Pfade merken und in Bewegung setzen */
  Ladungen.prototype.verbinde = function (svg) {
    this.pfade = svg.querySelectorAll('.ladungen path');
    this.schritt(0);
    this.app.zeitlupe.takt();
  };

  Ladungen.prototype.schritt = function (dt) {
    var self = this;
    this.gruppen.forEach(function (g) { g.phase += g.strom() * self.jeAmpere * dt; g.phase -= Math.floor(g.phase); });
    this.strecken.forEach(function (s, nr) {
      var x = s.sinn * s.gruppe.phase;
      x -= Math.floor(x);
      self.phasen[s.name] = x;
      if (self.pfade[nr]) self.pfade[nr].setAttribute('stroke-dashoffset', ((1 - x) * s.abstand).toFixed(2));
    });
  };

  SIM.Ladungen = Ladungen;
})();
