/* Messkurve: Jede Einstellung der Schaltung ergibt einen Messpunkt, so entsteht nach und nach die Kennlinie.
   Angabe im Auftrag:
     kennlinie: { x: { id, groesse: 'u' oder 'i', name, einheit, max, teil }, y: { … }, reihe: Bauteil, dessen Typ die Farbe bestimmt,
                  nur: Funktion(z), Messpunkte nur aufnehmen, wenn sie zutrifft }
   Bei der Einheit mA wird der Strom umgerechnet. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};
  var LINKS = 58, OBEN = 32, BREIT = 420, HOCH = 228, GANZ_B = 500, GANZ_H = 304;
  var FARBEN = ['var(--akzent)', 'var(--blau)', 'var(--rot)', 'var(--leise)'];

  var AUSSEHEN =
    '.messkurve{display:block;width:100%;background:var(--plan);border:1px solid var(--rand);border-radius:var(--ecke)}' +
    '.messkurve .gitter{stroke:var(--rand);stroke-width:1;fill:none;opacity:.8}.messkurve .achse{stroke:var(--leise);stroke-width:1.6;fill:none}' +
    '.messkurve text{fill:var(--leise);font:15px var(--schrift)}.messkurve .formel{font-style:italic;fill:var(--text)}.messkurve .index{font-size:12px}' +
    '.messkurve .kurve{fill:none;stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round}' +
    '.unterbild{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;margin-top:6px;font:14px/1.4 var(--schrift);color:var(--leise)}' +
    '.unterbild button{font:inherit;color:var(--text);background:var(--flaeche2);border:1px solid var(--rand);border-radius:var(--ecke);padding:3px 10px;cursor:pointer;margin-left:auto}';

  function Kennlinie(app) { this.app = app; this.titel = 'Messkurve'; }

  Kennlinie.prototype.plan = function () { return this.app.eigene ? null : this.app.schritt().kennlinie; };
  /* Die Messpunkte gehören zum Auftrag und bleiben beim Blättern erhalten */
  Kennlinie.prototype.reihen = function () { var st = this.app.auftraege.stand(); return st.messkurve = st.messkurve || []; };

  function lies(erg, achse) { return erg.kennwert(achse.groesse, achse.id, 'mittel') * (achse.einheit === 'mA' ? 1000 : 1); }

  /* Nach jeder Änderung der Schaltung: neuen Messpunkt aufnehmen */
  Kennlinie.prototype.merke = function () {
    var p = this.plan(), app = this.app, erg = app.ergebnis;
    if (!p) return;
    var reihen = this.reihen();
    reihen.forEach(function (q) { q.jetzt = null; });
    if (erg.status !== 'ok' || (p.nur && !p.nur(app.zustand()))) return;
    var x = lies(erg, p.x), y = lies(erg, p.y), el = p.reihe ? app.schaltung.finde(p.reihe) : null;
    var name = el ? SIM.bauteile[el.typ].beschriftung(el) : '';
    var r = reihen.filter(function (q) { return q.name === name; })[0];
    if (!r) reihen.push(r = { name: name, farbe: el && el.typ === 'led' ? SIM.modellVon(el).schein : FARBEN[reihen.length % FARBEN.length], punkte: [] });
    r.jetzt = [x, y];
    if (!r.punkte.some(function (q) { return Math.abs(q[0] - x) < 1e-4 * p.x.max && Math.abs(q[1] - y) < 1e-4 * p.y.max; })) {
      r.punkte.push([x, y]);
      r.punkte.sort(function (q, s) { return q[0] - s[0] || q[1] - s[1]; });
    }
  };

  function beschriftung(name, einheit) {
    var t = name.split('_');
    return '<tspan class="formel">' + t[0] + '</tspan>' + (t[1] ? '<tspan class="index" dy="4">' + t[1] + '</tspan><tspan dy="-4"> in ' : '<tspan> in ') + einheit + '</tspan>';
  }

  Kennlinie.prototype.html = function () {
    var p = this.plan(), k, g = '', texte = '', Z = SIM.zahlen;
    if (!p) return '';
    function X(w) { return LINKS + w / p.x.max * BREIT; }
    function Y(w) { return OBEN + HOCH - w / p.y.max * HOCH; }
    function stellen(teil) { return teil >= 1 ? 0 : teil >= 0.1 ? 1 : 2; }
    for (k = 0; k * p.x.teil <= p.x.max * 1.0001; k++) {
      g += 'M' + X(k * p.x.teil).toFixed(1) + ' ' + OBEN + ' V' + (OBEN + HOCH) + ' ';
      texte += '<text x="' + X(k * p.x.teil).toFixed(1) + '" y="' + (OBEN + HOCH + 18) + '" text-anchor="middle">' + Z.dezimal(k * p.x.teil, stellen(p.x.teil)) + '</text>';
    }
    for (k = 0; k * p.y.teil <= p.y.max * 1.0001; k++) {
      g += 'M' + LINKS + ' ' + Y(k * p.y.teil).toFixed(1) + ' H' + (LINKS + BREIT) + ' ';
      texte += '<text x="' + (LINKS - 8) + '" y="' + (Y(k * p.y.teil) + 5).toFixed(1) + '" text-anchor="end">' + Z.dezimal(k * p.y.teil, stellen(p.y.teil)) + '</text>';
    }
    var reihen = this.reihen(), kurven = reihen.map(function (r) {
      function q(s) { return X(s[0]).toFixed(1) + ' ' + Y(s[1]).toFixed(1); }
      return (r.punkte.length > 1 ? '<path class="kurve" stroke="' + r.farbe + '" d="M' + r.punkte.map(q).join(' L') + '"/>' : '') +
        r.punkte.map(function (s) { return '<circle cx="' + X(s[0]).toFixed(1) + '" cy="' + Y(s[1]).toFixed(1) + '" r="4" fill="' + r.farbe + '"/>'; }).join('') +
        (r.jetzt ? '<circle cx="' + X(r.jetzt[0]).toFixed(1) + '" cy="' + Y(r.jetzt[1]).toFixed(1) + '" r="8" fill="none" stroke="var(--text)" stroke-width="2"/>' : '');
    }).join('');
    var namen = reihen.filter(function (r) { return r.name; });
    return '<svg class="messkurve" viewBox="0 0 ' + GANZ_B + ' ' + GANZ_H + '" role="img" aria-label="Messkurve">' +
      '<defs><clipPath id="kurvenfeld"><rect x="' + (LINKS - 8) + '" y="' + (OBEN - 8) + '" width="' + (BREIT + 16) + '" height="' + (HOCH + 16) + '"/></clipPath></defs>' +
      '<path class="gitter" d="' + g + '"/><path class="achse" d="M' + LINKS + ' ' + OBEN + ' V' + (OBEN + HOCH) + ' H' + (LINKS + BREIT) + '"/>' + texte +
      '<text x="' + (LINKS + BREIT) + '" y="' + (GANZ_H - 8) + '" text-anchor="end">' + beschriftung(p.x.name, p.x.einheit) + '</text>' +
      '<text x="8" y="15">' + beschriftung(p.y.name, p.y.einheit) + '</text>' +
      '<g clip-path="url(#kurvenfeld)">' + kurven + '</g></svg>' +
      '<div class="unterbild">' + (namen.length > 1 ? namen.map(function (r) { return '<span><b style="color:' + r.farbe + '">●</b> ' + r.name + '</span>'; }).join('') : '<span>Der Kreis zeigt die aktuelle Einstellung.</span>') +
      '<button type="button" data-tat="loeschen">Punkte löschen</button></div>';
  };

  Kennlinie.prototype.augenblick = function () {};
  Kennlinie.prototype.periodeVorbei = function () {};

  Kennlinie.prototype.klick = function (e) {
    if (!e.target.closest('[data-tat=loeschen]')) return;
    this.app.auftraege.stand().messkurve = [];
    this.merke();
    this.app.bildGeaendert();
  };

  /* Wie viele verschiedene Messpunkte gibt es? Mit Grenzen: nur Punkte in diesem Bereich der x-Achse */
  Kennlinie.prototype.zahlPunkte = function (von, bis) {
    return this.reihen().reduce(function (n, r) {
      return n + r.punkte.filter(function (q) { return von === undefined || (q[0] >= von && q[0] <= bis); }).length;
    }, 0);
  };

  /* ---------- Kleine Kurvenbilder für Auswahlaufgaben ----------
     kurven: [{ f: Funktion von 0 bis 1, farbe }], Werte 0 (Nulllinie) bis 1 bzw. −1.
     o.x, o.y: Achsennamen, o.unten: Nulllinie unten statt in der Mitte */
  SIM.kurvenbild = function (kurven, o) {
    o = o || {};
    var B = 150, H = 84, l = 14, breit = 128, nullinie = o.unten ? 70 : 42, hoch = o.unten ? 58 : 32, html = '';
    kurven.forEach(function (k) {
      var p = [];
      for (var n = 0; n <= 120; n++) p.push((l + n / 120 * breit).toFixed(1) + ' ' + (nullinie - k.f(n / 120) * hoch).toFixed(1));
      html += '<path fill="none" stroke-width="2.4" stroke-linejoin="round" stroke="' + (k.farbe || 'var(--akzent)') + '" d="M' + p.join(' L') + '"/>';
    });
    function name(x, y, text, anker) { return text ? '<text x="' + x + '" y="' + y + '" text-anchor="' + anker + '" font-size="12" font-style="italic" fill="var(--leise)">' + text + '</text>' : ''; }
    return '<svg class="kurvenbild" viewBox="0 0 ' + B + ' ' + H + '" aria-hidden="true"><path fill="none" stroke="var(--leise)" stroke-width="1.2" d="M' + l + ' 6 V' + (o.unten ? nullinie : 78) + ' M' + l + ' ' + nullinie + ' H146"/>' + html +
      name(5, 14, o.y, 'middle') + name(146, nullinie + 12, o.x, 'end') + '</svg>';
  };

  SIM.Kennlinie = Kennlinie;
  SIM.Kennlinie.AUSSEHEN = AUSSEHEN;
})();
