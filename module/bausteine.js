/* Bausteine, die mehrere Module brauchen: Bauteile, Leitungszüge, Steckfeld, Fehlersuche */
(function () {
  'use strict';
  var SIM = window.SIM;

  function L(x1, y1, x2, y2) { return { typ: 'leitung', a: [x1, y1], b: [x2, y2] }; }
  function lampe(id, u, p) { return { typ: 'lampe', id: id, u: u, p: p }; }
  function ohm(id, wert, werte) { return { typ: 'widerstand', id: id, wert: wert, werte: werte }; }

  function plan(breite, hoehe) { return { breite: breite, hoehe: hoehe, elemente: [], plaetze: [] }; }

  /* Gerade Strecke von a nach b mit Bauteilen darauf, dazwischen Leitungen.
     teile: [[Anfang, Ende, Bauteil oder 'platz'], …] mit den Koordinaten entlang der Strecke.
     Der Anschluss a eines Bauteils (Plus, Anode) liegt am Anfang, mit um: true am Ende. */
  function strang(p, a, b, teile) {
    var achse = a[0] === b[0] ? 1 : 0, jetzt = a[achse];
    function stelle(w) { return achse ? [a[0], w] : [w, a[1]]; }
    function leitung(bis) { if (bis !== jetzt) p.elemente.push({ typ: 'leitung', a: stelle(jetzt), b: stelle(bis) }); }
    (teile || []).forEach(function (t) {
      leitung(t[0]);
      var ende = { a: stelle(t[t[2].um ? 1 : 0]), b: stelle(t[t[2].um ? 0 : 1]) };
      if (t[2] === 'platz') p.plaetze.push(ende);
      else p.elemente.push(Object.assign(ende, t[2]));
      jetzt = t[1];
    });
    leitung(b[achse]);
  }

  /* Transistor mit der Mitte bei x, y. Die Basis (das Gate) liegt links bei x − 4, die beiden anderen Anschlüsse bei y − 3
     und y + 3. Oben liegt der an Plus: der Kollektor (Drain), bei PNP und P-Kanal der Emitter (Source). Neben dem Transistor
     Platz lassen: rechts stehen Name, Typ und der Pfeil U_CE, links unten der Pfeil U_BE. */
  function transistor(typ, id, x, y, mehr) {
    var oben = SIM.bauteile[typ].emitterOben ? 3 : -3;
    return Object.assign({ typ: typ, id: id, a: [x, y + oben], b: [x, y - oben], c: [x - 4, y] }, SIM.bauteile[typ].vorgabe, mehr);
  }

  /* Leeres Steckfeld für das Niveau Profi: 7 × 4 Rasterpunkte. Mit schrägen Plätzen lassen sich Brückenschaltungen
     als Raute aufbauen. */
  function steckfeld() { return SIM.steckfeld(7, 4); }
  function steckfeldSchraeg() { return SIM.steckfeld(7, 4, true); }

  /* ---------- Fehlersuche ----------
     faelle: [[Bauteil, 'offen' oder 'schluss'], …]. Genau einer davon ist eingebaut. */
  function zufall(liste) { return liste[Math.floor(Math.random() * liste.length)]; }
  function versteckeFehler(p, faelle) {
    var f = zufall(faelle);
    p.elemente.forEach(function (el) { if (el.id === f[0]) el.defekt = f[1]; });
    return p;
  }
  function istFall(schaltung, f) { return schaltung.finde(f[0]).defekt === f[1]; }
  /* Nach einer falschen Antwort sitzt ein anderer Fehler in der Schaltung */
  function versetze(faelle) {
    return function (schaltung) {
      var neu = zufall(faelle.filter(function (f) { return !istFall(schaltung, f); }));
      faelle.forEach(function (f) { delete schaltung.finde(f[0]).defekt; });
      schaltung.finde(neu[0]).defekt = neu[1];
    };
  }
  function istDefekt(id, art) { return function (z) { var d = z.el(id).defekt; return art ? d === art : !!d; }; }

  /* ---------- Prüfungen ---------- */
  function werteSind(z, typ, soll) {
    var ist = z.alle(typ).map(function (el) { return el.wert; }).sort(function (p, q) { return p - q; });
    return ist.length === soll.length && ist.every(function (w, k) { return z.nahe(w, soll[k], 0.001); });
  }
  /* Dieselbe Schaltung mit anderen Einstellungen, zum Beispiel mitWert(z, { S1: { zu: false } }) */
  function mitWert(z, aenderungen) {
    var s = new SIM.Schaltung(z.schaltung);
    Object.keys(aenderungen).forEach(function (id) { Object.assign(s.finde(id), aenderungen[id]); });
    return new SIM.Zustand(s, s.analysiere());
  }
  /* Ist das Bauteil direkt mit Minus der Quelle verbunden? */
  function anMinus(z, id, quelle) { return z.ok && z.erg.ideal(id).indexOf(z.erg.ideal(quelle)[1]) >= 0; }

  SIM.bausteine = {
    L: L, lampe: lampe, ohm: ohm, transistor: transistor, plan: plan, strang: strang, steckfeld: steckfeld, steckfeldSchraeg: steckfeldSchraeg,
    zufall: zufall, versteckeFehler: versteckeFehler, versetze: versetze, istDefekt: istDefekt, werteSind: werteSind, mitWert: mitWert, anMinus: anMinus
  };
})();
