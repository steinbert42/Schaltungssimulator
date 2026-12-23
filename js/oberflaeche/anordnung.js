/* Anordnung auf dem Schaltplan:
   - Messleitungen der Messgeräte führen (rechtwinklig, über einen freien Kanal)
   - freie Stellen für die Schilder der Tastköpfe suchen
   - Schaltplan aus einer fremden Netzliste zeichnen
   - Lage als Kommentarzeilen in die Netzliste schreiben und wieder lesen */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};
  var R = SIM.raster;

  /* Weg eines Bauteils: gerade von a nach b oder über einen Kanal (h = waagrecht bei y, v = senkrecht bei x) */
  function weg(el) {
    if (!el.kanal) return [el.a, el.b];
    return el.kanal.art === 'h'
      ? [el.a, [el.a[0], el.kanal.wo], [el.b[0], el.kanal.wo], el.b]
      : [el.a, [el.kanal.wo, el.a[1]], [el.kanal.wo, el.b[1]], el.b];
  }

  /* Mitte und Richtung (Grad, von a nach b) des Schaltzeichens */
  function stelle(el) {
    var w = weg(el), p = w.length === 4 ? w[1] : w[0], q = w.length === 4 ? w[2] : w[1];
    return {
      x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, von: p, nach: q,
      winkel: Math.round(Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI)
    };
  }

  function kasten(x, y, bx, by) { return { x1: x - bx, x2: x + bx, y1: y - by, y2: y + by }; }
  /* Geht die Strecke von p nach q durch den Kasten f? */
  function schneidet(f, p, q) {
    if (!(Math.max(Math.min(p[0], q[0]), f.x1) < Math.min(Math.max(p[0], q[0]), f.x2) + 1e-9 &&
      Math.max(Math.min(p[1], q[1]), f.y1) < Math.min(Math.max(p[1], q[1]), f.y2) + 1e-9)) return false;
    if (p[0] === q[0] || p[1] === q[1]) return true;
    var ecken = [[f.x1, f.y1], [f.x2, f.y1], [f.x1, f.y2], [f.x2, f.y2]].map(function (e) { return R.seite(e, p, q); });
    return Math.min.apply(null, ecken) < 0 && Math.max.apply(null, ecken) > 0;
  }
  function ueberlappt(f, g) { return f.x1 < g.x2 && f.x2 > g.x1 && f.y1 < g.y2 && f.y2 > g.y1; }
  /* Kreuzen sich die Strecken p–q und r–s? Berühren zählt nicht. */
  function kreuzen(p, q, r, s) { return R.seite(p, r, s) * R.seite(q, r, s) < 0 && R.seite(r, p, q) * R.seite(s, p, q) < 0; }

  /* Vergrößerung der Beschriftung auf kleinen Schirmen, gemessen in schaltplan.js */
  var schrift = 1;
  function setzeSchrift(lupe) { schrift = lupe; }

  /* Fläche der Beschriftung: über einem liegenden, rechts neben einem stehenden Schaltzeichen. Lange Angaben wie
     12 V / 6 W brauchen mehr Platz, ebenso Messwerte bei Wechselspannung (wechsel), z. B. 12,00 V mit Index RMS. */
  function schildflaeche(el, s, waagrecht, wechsel) {
    var zeichen = el.typ && !el.knapp ? SIM.bauteile[el.typ].beschriftung(el).length * schrift : 0, messwert = !!el.kanal && wechsel, ende = Math.max(messwert ? 5.4 : 4.5, 1.4 + 0.37 * zeichen);
    if (waagrecht && el.phase) return kasten(s.x, s.y - 2.15, Math.max(1.8, 0.18 * (zeichen + 3)), 0.95); /* Phasenlage in der zweiten Zeile */
    return waagrecht ? kasten(s.x, s.y - 1.7, Math.max(messwert ? 2.8 : 1.8, 0.18 * (zeichen + 3)), 0.5) : kasten(s.x + (1.3 + ende) / 2, s.y, (ende - 1.3) / 2, 0.9);
  }

  /* ---------- Schräge Bauteile und Leitungen ---------- */
  /* Geht es nach rechts unten (sonst nach rechts oben)? */
  function faellt(el) { return (el.b[0] - el.a[0]) * (el.b[1] - el.a[1]) > 0; }

  /* Die Beschriftung eines schrägen Bauteils steht neben der Schräge, bei einer Raute außen. Liegt im selben Kästchen
     unten oder links noch ein Bauteil, ist dort dessen Beschriftung, dann kommt sie auf die andere Seite.
     Ergebnis: Richtung von der Mitte zur Beschriftung (Einheitsvektor) */
  function schildrichtung(schaltung, el) {
    var l = R.laenge(el.a, el.b), n = [(el.a[1] - el.b[1]) / l, (el.b[0] - el.a[0]) / l], summe = 0, m = R.mitte(el);
    if (SIM.istMessgeraet(el)) return n[1] < 0 ? n : [-n[0], -n[1]]; /* Plus und Minus stehen auf der unteren Seite */
    schaltung.elemente.forEach(function (f) {
      if (f.id === el.id || SIM.anMessleitung(f)) return;
      if (R.schraeg(f)) {
        [[f.a, f.b], [f.b, f.a]].forEach(function (e) {
          if (R.gleich(e[0], el.a) || R.gleich(e[0], el.b)) summe += Math.sign(R.seite(e[1], el.a, el.b));
        });
      } else if (schaltung.feld && f.typ !== 'leitung') {
        var o = R.mitte(f), dx = o[0] - m[0], dy = o[1] - m[1];
        if (Math.abs(dx) + Math.abs(dy) === 3) summe += (dx < 0 || dy > 0 ? 2.5 : 0.5) * Math.sign(R.seite(o, el.a, el.b));
      }
    });
    return summe > 0 || (!summe && n[0] < 0) ? [-n[0], -n[1]] : n;
  }

  /* Text unter dem Kennzeichen eines schrägen Bauteils. In fertigen Zeichnungen ist dafür kein Platz, bei Dioden
     genügt das Kennzeichen. */
  function schraegerWert(schaltung, el) { return schaltung.feld && el.typ !== 'diode' ? SIM.bauteile[el.typ].beschriftung(el) : ''; }

  function schraegesSchild(schaltung, el, s) {
    var n = schildrichtung(schaltung, el), wert = schraegerWert(schaltung, el), b = Math.max(0.45 * el.id.length, 0.37 * wert.length) / 2, h = wert ? 0.8 : 0.4;
    var weg = 1.1 + (SIM.schaltzeichen[el.typ].schildweg || 0) / 20;
    return kasten(s.x + n[0] * weg + Math.sign(n[0]) * b, s.y + n[1] * weg + (n[1] > 0 ? h : 0.2 - h), b, h);
  }

  /* Liegt dort, wo ein gerades Bauteil seine Beschriftung hat, etwas Schräges, rückt sie zur Seite.
     Ergebnis: Verschiebung [x, y] in Rastereinheiten */
  function schildversatz(schaltung, s) {
    var waagrecht = s.winkel % 180 === 0, nah = null;
    if (!schaltung.feld || !schaltung.feld[2]) return [0, 0];
    schaltung.elemente.forEach(function (f) {
      if (!R.schraeg(f) || SIM.anMessleitung(f)) return;
      var m = R.mitte(f), dx = m[0] - s.x, dy = m[1] - s.y;
      if (waagrecht ? Math.abs(dx) < 1.5 && dy < 0 && dy > -4 : Math.abs(dy) < 1.5 && dx > 0 && dx < 4) nah = f;
    });
    return !nah ? [0, 0] : waagrecht ? [faellt(nah) ? -1.2 : 1.2, 0] : [0, faellt(nah) ? 1.7 : -1.7];
  }

  /* Bauteile, neben denen ein Spannungspfeil stehen kann. Transistoren haben zwei, siehe transistorflaechen(). */
  function mitSpannungspfeil(el) { return !SIM.istMessgeraet(el) && el.typ !== 'schalter' && el.typ !== 'leitung' && !SIM.istTransistor(el); }

  /* ---------- Transistoren ----------
     seite: Von der Mitte aus gesehen liegt die Basis links (−1) oder rechts (1), beim liegenden Transistor oben (−1) oder
     unten (1). emitter: ebenso für den Emitter, −1 ist oben bzw. links. spiegeln: Das Schaltzeichen muss gespiegelt
     werden, damit seine Basis auf der richtigen Seite liegt. */
  function transistorlage(el) {
    var m = R.mitte(el), steht = el.a[0] === el.b[0], achse = steht ? 0 : 1;
    return { x: m[0], y: m[1], steht: steht, seite: Math.sign(el.c[achse] - m[achse]), emitter: Math.sign(el.b[1 - achse] - m[1 - achse]), spiegeln: R.seite(el.c, el.a, el.b) < 0 };
  }

  /* Schaltzeichen, Beschriftung und die Pfeile U_CE und U_BE. Die Beschriftung steht oben neben dem Anschlussdraht,
     der Basis gegenüber. */
  function transistorflaechen(el) {
    var t = transistorlage(el), s = t.seite, lang = Math.max(1.4, 0.4 * schrift * SIM.bauteile[el.typ].beschriftung(el).length);
    function flaeche(x1, x2, y1, y2) { return { x1: t.x + Math.min(x1, x2), x2: t.x + Math.max(x1, x2), y1: t.y + y1, y2: t.y + y2 }; }
    if (!t.steht) return [kasten(t.x, t.y + 0.6 * s, 1.9, 1.4), kasten(t.x, t.y - 1.1 * s, (lang + 1.5) / 2, 0.5)];
    return [flaeche(-0.4 * s, 1.9 * s, -1.9, 1.9), flaeche(-0.4 * s, (-0.6 - lang) * s, -3.05, -1.4), flaeche(-1 * s, -3.4 * s, -1.2, 1.2),
      t.emitter > 0 ? flaeche(s, 3.4 * s, 0.4, 2.4) : flaeche(s, 3.4 * s, -2.4, -0.4)];
  }

  /* Steht links dicht neben dem Schaltzeichen s noch eines, reicht dessen Beschriftung bis an den Spannungspfeil.
     Der Name der Spannung steht dann nicht daneben, sondern über oder unter dem Pfeil. Ergebnis: Lage des Namens in
     Rastereinheiten von der Mitte aus, negativ ist oben. 0: links ist frei */
  function engLinks(schaltung, s) {
    var seite = 0, weit = 0;
    schaltung.elemente.forEach(function (el) {
      if (SIM.bauteile[el.typ].tastkopf || (el.typ === 'leitung' && !R.schraeg(el))) return;
      var n = stelle(el);
      if (n.winkel % 180 === 0 || n.x >= s.x || s.x - n.x >= (el.kanal ? 8.5 : 6.5) || Math.abs(n.y - s.y) >= 1.5) return; /* Messwerte sind länger */
      if (!seite) seite = -1;
      if (n.winkel % 90 && !faellt(el) && s.x - n.x < 4) seite = 1; /* eine Schräge, die oben ankommt */
      /* ein Messgerät an diesem Bauteil: Der Name kommt über seine Messleitung */
      if (el.kanal && el.a[0] === s.x && el.b[0] === s.x && Math.abs(el.a[1] - s.y) < 2 && Math.abs(el.b[1] - s.y) < 2) weit = 0.6;
    });
    return seite * (1.95 + weit);
  }

  function mitWechselspannung(schaltung) { return schaltung.elemente.some(function (el) { return el.typ === 'wechselquelle' || el.typ === 'pwm'; }); }

  /* Flächen, die Schaltzeichen, Beschriftung und Spannungspfeil belegen (in Rastereinheiten) */
  function belegteFlaechen(schaltung) {
    var flaechen = [], wechsel = mitWechselspannung(schaltung);
    schaltung.elemente.forEach(function (el) {
      if (el.typ === 'leitung' || SIM.bauteile[el.typ].tastkopf) return;
      if (el.c) { flaechen = flaechen.concat(transistorflaechen(el)); return; }
      var s = stelle(el), waagrecht = s.winkel % 180 === 0;
      if (s.winkel % 90) { flaechen.push(kasten(s.x, s.y, 1.1, 1.1), schraegesSchild(schaltung, el, s)); return; }
      var schild = schildflaeche(el, s, waagrecht, wechsel), v = el.kanal ? [0, 0] : schildversatz(schaltung, s);
      flaechen.push(waagrecht ? kasten(s.x, s.y, 1.4, 1.1) : kasten(s.x, s.y, 1.1, 1.4), { x1: schild.x1 + v[0], x2: schild.x2 + v[0], y1: schild.y1 + v[1], y2: schild.y2 + v[1] });
      if (mitSpannungspfeil(el)) {
        flaechen.push(waagrecht ? kasten(s.x, s.y + 1.7, 1.3, 0.5) : kasten(s.x - 2.1, s.y, 1, 1.3));
        var eng = waagrecht ? 0 : engLinks(schaltung, s);
        if (eng) flaechen.push(kasten(s.x - 1.2, s.y + eng, 0.8, 0.4));
      }
    });
    /* Freie Plätze einer fertigen Zeichnung bleiben frei, dort kommt noch ein Bauteil hin */
    if (!schaltung.feld) (schaltung.plaetze || []).forEach(function (p) {
      var m = R.mitte(p), hoch = R.senkrecht(p);
      if (!schaltung.aufPlatz(p)) flaechen.push(kasten(m[0], m[1], hoch ? 1.1 : 1.4, hoch ? 1.4 : 1.1));
    });
    return flaechen;
  }

  /* Alle gezeichneten Linien. bein: Zuleitung eines Messgeräts zum Kanal */
  function strecken(schaltung) {
    var liste = [];
    schaltung.elemente.forEach(function (el) {
      if (SIM.bauteile[el.typ].tastkopf) return;
      var w = weg(el);
      for (var k = 1; k < w.length; k++) {
        if (R.gleich(w[k - 1], w[k])) continue;
        liste.push({ p: w[k - 1], q: w[k], bein: w.length === 4 && k !== 2, messleitung: !!el.kanal });
      }
      if (el.c) liste.push({ p: el.c, q: R.mitte(el), bein: false, messleitung: false });
    });
    return liste;
  }

  /* Wie gut liegt ein Messgerät mit seinen Messleitungen? Zur Länge kommen Zuschläge, wo es Schaltzeichen,
     Beschriftungen oder Leitungen trifft. Infinity, wenn für das Schaltzeichen kein Platz ist.
     wechsel: Bei Wechselspannung ist die Beschriftung länger. */
  function kostenVon(el, flaechen, linien, wechsel) {
    var w = weg(el), s = stelle(el);
    if (R.abstand(w[1], w[2]) < 2 || (R.abstand(w[0], w[1]) < 2 && R.abstand(w[2], w[3]) < 2)) return Infinity;

    function strecke(p, q, bein) {
      if (R.gleich(p, q)) return 0;
      var summe = R.abstand(p, q) * 0.5, waagrecht = p[1] === q[1];
      flaechen.forEach(function (f) { if (schneidet(f, p, q)) summe += 40; });
      linien.forEach(function (t) {
        var tWaagrecht = t.p[1] === t.q[1], achse = waagrecht ? 0 : 1, quer = 1 - achse;
        if (!tWaagrecht && t.p[0] !== t.q[0]) { if (kreuzen(p, q, t.p, t.q)) summe += 4; return; }
        if (tWaagrecht === waagrecht) {
          if (t.p[quer] !== p[quer]) return;
          var ueberdeckt = Math.min(Math.max(p[achse], q[achse]), Math.max(t.p[achse], t.q[achse])) -
            Math.max(Math.min(p[achse], q[achse]), Math.min(t.p[achse], t.q[achse]));
          if (ueberdeckt > 0) summe += t.messleitung && t.bein && bein ? 5 : 40;
        } else {
          var kreuzt = t.p[achse] > Math.min(p[achse], q[achse]) && t.p[achse] < Math.max(p[achse], q[achse]) &&
            p[quer] > Math.min(t.p[quer], t.q[quer]) && p[quer] < Math.max(t.p[quer], t.q[quer]);
          if (kreuzt) summe += 4;
        }
      });
      return summe;
    }
    var k = strecke(w[0], w[1], true) + strecke(w[1], w[2], false) + strecke(w[2], w[3], true);
    [[kasten(s.x, s.y, 1, 1), 60], [schildflaeche(el, s, el.kanal.art === 'h', wechsel), 25]].forEach(function (neu) {
      flaechen.forEach(function (f) { if (ueberlappt(f, neu[0])) k += neu[1]; });
      linien.forEach(function (t) { if (schneidet(neu[0], t.p, t.q)) k += neu[1]; });
    });
    return k;
  }

  /* Freien Kanal für ein Messgerät zwischen zwei Punkten suchen: möglichst kurz, nicht über Bauteile, nicht auf
     vorhandenen Leitungen. nahe: Dorthin zieht der Finger das Schaltzeichen, Hindernissen weicht es trotzdem aus. */
  function sucheKanal(schaltung, a, b, nahe) {
    var flaechen = belegteFlaechen(schaltung), linien = strecken(schaltung), bester = null, wechsel = mitWechselspannung(schaltung);
    function versuche(art, wo) {
      var el = { a: a, b: b, kanal: { art: art, wo: wo } }, k = kostenVon(el, flaechen, linien, wechsel);
      if (k === Infinity) return;
      if (nahe) { var s = stelle(el); k += 25 * Math.hypot(s.x - nahe[0], s.y - nahe[1]); }
      if (!bester || k < bester.k - 1e-9) bester = { k: k, kanal: el.kanal };
    }
    /* Schaltzeichen und Beschriftung sollen ganz im Plan liegen */
    var c, rechts = schaltung.breite - (wechsel ? 5.5 : 4.5);
    for (c = 2.5; c <= schaltung.hoehe - 1.5; c += 0.5) versuche('h', c);
    for (c = 1; c <= rechts; c += 0.5) versuche('v', c);
    return bester ? bester.kanal : null;
  }

  /* Schaltung ohne ein Bauteil, zum Probieren. Beim Strommesser ist seine Leitung wieder ganz. */
  function ohne(schaltung, id) { var s = new SIM.Schaltung(schaltung); s.entferne(id); return s; }

  /* Bauteil el wurde eingesetzt oder verschoben. Messgeräte, deren Messspitzen mitgewandert sind oder deren
     Messleitung jetzt über el liefe, bekommen einen neuen Weg. Ergebnis: Kennzeichen der Geräte, für die es
     keinen gibt. Sie werden entfernt. */
  function fuehreMessleitungen(schaltung, el, gewandert) {
    var flaechen = belegteFlaechen({ elemente: [el] }), linien = strecken({ elemente: [el] }), wechsel = mitWechselspannung(schaltung);
    return schaltung.elemente.filter(function (m) {
      if (!m.kanal || m === el) return false;
      var mit = gewandert.indexOf(m) >= 0;
      if (!mit && !(kostenVon(m, flaechen, linien, wechsel) - kostenVon(m, [], []) > 30)) return false;
      var kanal = sucheKanal(ohne(schaltung, m.id), m.a, m.b);
      if (kanal) m.kanal = kanal;
      return !kanal && mit;
    }).map(function (m) { schaltung.entferne(m.id); return m.id; });
  }

  /* Freie Stelle für ein Schild (halbe Breite b, halbe Höhe h) neben dem Punkt p. vergeben: schon belegte Kästen */
  function freieStelle(schaltung, p, b, h, vergeben) {
    var flaechen = belegteFlaechen(schaltung).concat(vergeben), linien = strecken(schaltung), beste = null;
    [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].forEach(function (r, nr) {
      var x = p[0] + r[0] * (b + 0.45), y = p[1] + r[1] * (h + 0.45), k = kasten(x, y, b, h), kosten = nr * 0.1;
      flaechen.forEach(function (f) { if (ueberlappt(f, k)) kosten += 10; });
      linien.forEach(function (s) { if (schneidet(k, s.p, s.q)) kosten += 6; });
      if (k.x1 < -0.9 || k.y1 < 0.1 || k.x2 > schaltung.breite - 0.1 || k.y2 > schaltung.hoehe - 0.1) kosten += 30;
      if (!beste || kosten < beste.kosten) beste = { kosten: kosten, kasten: k, x: x, y: y };
    });
    return beste;
  }

  /* ---------- Schaltplan aus einer Netzliste ohne Lage ----------
     Jeder Knoten wird eine waagrechte Leitung (hohes Potenzial oben, Masse unten), jedes Bauteil steht senkrecht
     dazwischen in einer eigenen Spalte. Alles liegt auf dem Raster, die Schaltung lässt sich also weiterbauen.
     Transistoren stehen nebeneinander in drei eigenen Zeilen (ab Zeile band) über der untersten Leitung. */
  function zeichneNetz(elemente) {
    var knoten = [], zeilen = 0, spalten = 0, zeile = [], linien = {}, teile = [], namen = {}, band = 0;
    var transistoren = elemente.filter(function (e) { return e.knoten.length > 2; }), zweipole = elemente.filter(function (e) { return e.knoten.length === 2; });
    elemente.forEach(function (e) { e.knoten.forEach(function (k) { if (knoten.indexOf(k) < 0) knoten.push(k); }); });
    var l = SIM.kern[elemente.some(function (e) { return SIM.kern.frequenz(e) > 0; }) ? 'zeitverlauf' : 'arbeitspunkt']({ elemente: elemente });
    function rang(k) { return k === '0' ? -Infinity : !l.ok ? 0 : l.T ? l.u[k][l.n / 4] : l.u[k]; }
    knoten.sort(function (p, q) { return rang(q) - rang(p) || 0; });
    function nummern(e) { return e.knoten.map(function (k) { return knoten.indexOf(k); }); }
    function ort(spalte, z) { return [4 + 6 * spalte, 4 + 6 * z]; }
    function leitung(p, q) { if (!R.gleich(p, q)) teile.push({ typ: 'leitung', a: p, b: q, eigen: true }); }
    function anLinie(z, spalte) { (linien[z] = linien[z] || []).push(spalte); }
    /* Geht ein Bauteil nicht genau zum nächsten Knoten, braucht es eine Zwischenzeile. Dort endet es, ohne einen fremden Knoten zu berühren. */
    knoten.forEach(function (_, nr) {
      if (transistoren.length && nr === knoten.length - 1) { band = zeilen; zeilen += 3; }
      zeile.push(zeilen);
      zeilen += zweipole.some(function (e) { var n = nummern(e); return Math.min(n[0], n[1]) === nr && Math.abs(n[0] - n[1]) !== 1; }) ? 2 : 1;
    });

    function bauteil(e) {
      var id = e.name, el = { eigen: true };
      if (e.art === 'V') {
        id = /^VG/i.test(id) ? id.slice(1) : 'G' + id.slice(1);
        if (id === 'G') id = 'G1';
        el.typ = e.sinus ? 'wechselquelle' : e.puls ? 'pwm' : 'quelle';
      } else if (e.modell) {
        el.typ = SIM.bibliothek.artVon(e.modell);
        if (/^(D[RE]|MQ)\d+$/i.test(id)) id = id.slice(1);
      } else el.typ = e.art === 'C' ? 'kondensator' : 'widerstand';
      while (namen[id]) id += 'a';
      namen[id] = true;
      el.id = id;
      return uebernimm(el, e);
    }
    zweipole.filter(function (e) { return e.art === 'V'; }).concat(zweipole.filter(function (e) { return e.art !== 'V'; })).forEach(function (e) {
      var el = bauteil(e), n = nummern(e), oben = zeile[Math.min(n[0], n[1])], unten = zeile[Math.max(n[0], n[1])], s = spalten++;
      if (oben === unten) { /* beide Anschlüsse am selben Knoten: liegt in der Zwischenzeile */
        s = spalten++;
        el.a = ort(s - 1, oben + 1); el.b = ort(s, oben + 1);
        leitung(ort(s - 1, oben), el.a); leitung(ort(s, oben), el.b);
        anLinie(oben, s - 1);
      } else {
        el.a = ort(s, oben); el.b = ort(s, oben + 1);
        leitung(el.b, ort(s, unten));
        if (n[0] > n[1]) { var t = el.a; el.a = el.b; el.b = t; }
        anLinie(unten, s);
      }
      anLinie(oben, s);
      teile.push(el);
    });
    /* Oben am Transistor liegt der Anschluss mit dem höheren Potenzial. Er geht gerade nach oben, der andere gerade zur
       untersten Leitung. Wo das nicht passt, macht die Leitung einen Umweg über eine eigene Spalte. */
    transistoren.forEach(function (e) {
      var el = bauteil(e), z = nummern(e).map(function (nr) { return zeile[nr]; }), letzte = zeile[zeile.length - 1], basis = spalten++, s = spalten++, umgekehrt = z[2] < z[0];
      el.a = ort(s, umgekehrt ? band + 2 : band); el.b = ort(s, umgekehrt ? band : band + 2); el.c = ort(basis, band + 1);
      leitung(el.c, ort(basis, z[1]));
      anLinie(z[1], basis);
      [[band, Math.min(z[0], z[2])], [band + 2, Math.max(z[0], z[2])]].forEach(function (x, nr) {
        var spalte = (nr ? x[1] === letzte : x[1] < band) ? s : spalten++;
        leitung(ort(s, x[0]), ort(spalte, x[0]));
        leitung(ort(spalte, x[0]), ort(spalte, x[1]));
        anLinie(x[1], spalte);
      });
      teile.push(el);
    });
    Object.keys(linien).forEach(function (z) { leitung(ort(Math.min.apply(null, linien[z]), z), ort(Math.max.apply(null, linien[z]), z)); });
    return Object.assign(SIM.steckfeld(Math.max(5, spalten), Math.max(3, zeilen)), { elemente: teile });
  }

  /* Werte aus der Netzliste in das Bauteil übernehmen */
  function uebernimm(el, e) {
    if (el.typ === 'quelle' || el.typ === 'widerstand' || el.typ === 'kondensator') el.wert = e.wert;
    if (el.typ === 'wechselquelle' && e.sinus) {
      el.wert = Number((e.sinus.amplitude / Math.SQRT2).toPrecision(6)); el.f = e.sinus.f;
      if (e.sinus.phase) el.phase = e.sinus.phase; else delete el.phase;
      if (e.wert) el.gleich = e.wert; else delete el.gleich;
    }
    if (el.typ === 'pwm') { /* dauernd ein- oder ausgeschaltet steht sie als Gleichspannung in der Netzliste */
      el.wert = e.puls ? e.puls.tast : e.wert > 0 ? 1 : 0;
      if (e.puls) { el.u = e.puls.hoch; el.f = e.puls.f; } else if (e.wert > 0) el.u = e.wert;
    }
    if (SIM.istDiode(el) && e.modell) el.modell = e.modell.name;
    if (SIM.istTransistor(el) && e.modell) { el.modell = e.modell.name; el.typ = e.modell.art; }
    if (el.typ === 'schalter') el.zu = e.wert < 1;
    if (el.typ === 'lampe' && !el.raus) {
      if (e.wert > 1e8) el.raus = true;
      else el.p = Number((el.u * el.u / e.wert).toPrecision(6));
    }
    return el;
  }

  /* ---------- Lage schreiben und lesen ---------- */
  var ZAHLEN = ['wert', 'u', 'p', 'imax', 'f', 'phase', 'gleich'], WOERTER = ['groesse', 'uname', 'inLeitung', 'modell', 'messart'];
  var FELDER = ZAHLEN.concat(WOERTER, ['zu', 'raus', 'eigen', 'knapp']);

  function lageSchreiben(schaltung) {
    var zeilen = [schaltung.feld ? 'raster ' + schaltung.feld.join(' ') : 'flaeche ' + schaltung.breite + ' ' + schaltung.hoehe];
    if (!schaltung.feld) schaltung.plaetze.forEach(function (p) { zeilen.push('platz ' + p.a.join(',') + ' ' + p.b.join(',')); });
    schaltung.elemente.forEach(function (el) {
      var z = [el.typ, el.id, el.a.join(','), el.b.join(',')];
      if (el.c) z.push('c=' + el.c.join(','));
      FELDER.forEach(function (f) {
        if (el[f] === undefined || el[f] === false) return;
        z.push(f + '=' + (el[f] === true ? 'ja' : el[f]));
      });
      if (el.kanal) z.push('kanal=' + el.kanal.art + el.kanal.wo);
      zeilen.push(z.join(' '));
    });
    return zeilen;
  }

  function lageLesen(zeilen) {
    var plan = { elemente: [], plaetze: [] };
    function p(t) { var z = String(t).split(',').map(Number); return z.length === 2 && isFinite(z[0]) && isFinite(z[1]) ? z : null; }
    function raster(spalten, zeilen, mitSchraegen) {
      if (!(spalten % 1 === 0 && zeilen % 1 === 0 && spalten >= 2 && zeilen >= 2 && spalten <= 60 && zeilen <= 60)) return false;
      var feld = SIM.steckfeld(spalten, zeilen, mitSchraegen);
      ['breite', 'hoehe', 'feld', 'plaetze'].forEach(function (x) { plan[x] = feld[x]; });
      return true;
    }
    var gueltig = zeilen.every(function (z) {
      var t = z.split(/\s+/);
      if (t[0] === 'raster') return raster(Number(t[1]), Number(t[2]), t[3] === 'schraeg');
      if (t[0] === 'flaeche') {
        if (t[3] === 'feld') return raster(5, 3); /* Dateien aus Version 2, dort gab es nur diese Größe */
        plan.breite = Number(t[1]); plan.hoehe = Number(t[2]);
        return plan.breite > 0 && plan.hoehe > 0;
      }
      if (t[0] === 'platz') {
        if (!p(t[1]) || !p(t[2])) return false;
        if (!plan.feld) plan.plaetze.push({ a: p(t[1]), b: p(t[2]) });
        return true;
      }
      if (!SIM.bauteile.hasOwnProperty(t[0]) || !SIM.netzliste.NAME.test(t[1]) || !p(t[2]) || !p(t[3])) return false;
      var el = { typ: t[0], id: t[1], a: p(t[2]), b: p(t[3]) };
      plan.elemente.push(el);
      if (SIM.istTransistor(el) && !/ c=/.test(z)) return false;
      return t.slice(4).every(function (angabe) {
        var teil = angabe.split('='), feld = teil[0], w = teil[1] || '';
        if (feld === 'c') { el.c = p(w); return !!el.c && SIM.istTransistor(el); }
        if (feld === 'kanal') { el.kanal = { art: w[0] === 'v' ? 'v' : 'h', wo: Number(w.slice(1)) }; return isFinite(el.kanal.wo); }
        if (FELDER.indexOf(feld) < 0) return true;
        if (ZAHLEN.indexOf(feld) >= 0) { el[feld] = Number(w); return w !== '' && isFinite(el[feld]); }
        if (WOERTER.indexOf(feld) >= 0) { el[feld] = w; return feld === 'modell' ? SIM.netzliste.NAME.test(w) : /^[A-Za-z]+(_[A-Za-z0-9]+)?$/.test(w); }
        el[feld] = w === 'ja';
        return true;
      });
    });
    return gueltig && plan.elemente.length && plan.breite ? plan : null;
  }

  /* Sind zwei Netzlisten gleich verschaltet, auch wenn die Knoten anders heißen? */
  function gleichVerschaltet(e1, e2) {
    if (e1.length !== e2.length) return false;
    var hin = {}, her = {}, nachName = {};
    e2.forEach(function (e) { nachName[e.name.toUpperCase()] = e; });
    return e1.every(function (e) {
      var g = nachName[e.name.toUpperCase()];
      return !!g && e.knoten.every(function (k, nr) {
        var m = g.knoten[nr];
        if (hin[k] === undefined && her[m] === undefined) { hin[k] = m; her[m] = k; }
        return hin[k] === m && her[m] === k;
      });
    });
  }

  /* Modelle aus einer Datei in die Bibliothek aufnehmen. Weicht eines vom vorhandenen mit gleichem
     Namen ab, bekommt es einen eigenen Namen. Ergebnis: Name in der Datei -> Modell */
  function nimmModelle(modelle) {
    var nach = {}, N = SIM.netzliste;
    modelle.forEach(function (m) {
      var alt = SIM.bibliothek.finde(m.name), gleich = alt && alt.art === m.art && N.PARAMETER[N.buchstabe(m)].every(function (p) {
        return m[p] === undefined || Math.abs((alt[p] || 0) - m[p]) <= 1e-6 * Math.abs(m[p]);
      });
      if (!gleich) SIM.bibliothek.nimm(Object.assign({}, m, { name: alt && !alt.fremd ? m.name + '_Datei' : m.name }));
      nach[m.name.toUpperCase()] = gleich ? alt : SIM.bibliothek.finde(m.name + '_Datei') || SIM.bibliothek.finde(m.name);
    });
    return nach;
  }

  /* Damit wird gerechnet, wenn eine Datei ein Modell nennt, das es nicht gibt */
  var ERSATZ = { D: '1N4007', Q: 'BD139', M: 'IRLZ44N' };

  /* Datei öffnen. Ergebnis: { schaltung, hinweise, fehler, modelle } */
  function ausNetzliste(text) {
    var nurModelle = SIM.netzliste.liesModelle(text), n = SIM.netzliste.lies(text);
    if (!n.elemente.length && nurModelle.modelle.length) { /* Bibliothek (.lib) */
      nimmModelle(nurModelle.modelle);
      return { schaltung: null, modelle: nurModelle.modelle, hinweise: [], fehler: nurModelle.fehler };
    }
    if (n.fehler.length) return { schaltung: null, hinweise: n.hinweise, fehler: n.fehler };

    var ausDatei = {}, modelle = nimmModelle(n.modelle), unbekannt = {};
    n.elemente.forEach(function (e) {
      ausDatei[e.name.toUpperCase()] = e;
      if (!e.modellname) return;
      e.modell = modelle[e.modellname.toUpperCase()] || SIM.bibliothek.finde(e.modellname);
      if (e.modell && SIM.netzliste.buchstabe(e.modell) === e.art) return;
      unbekannt[e.modellname] = ERSATZ[e.art];
      e.modell = SIM.bibliothek.finde(ERSATZ[e.art]);
    });
    Object.keys(unbekannt).forEach(function (name) { n.hinweise.push('Für ' + name + ' gibt es kein passendes Modell. Gerechnet wird mit ' + unbekannt[name] + '.'); });

    var plan = n.lage.length && n.elemente.length <= 200 ? lageLesen(n.lage) : null, schaltung;
    if (plan) {
      plan.elemente.forEach(function (el) {
        var e = el.typ === 'leitung' ? null : ausDatei[SIM.bauteile[el.typ].ersatz(el).name.toUpperCase()];
        if (e) uebernimm(el, e);
      });
      schaltung = new SIM.Schaltung(plan);
      if (gleichVerschaltet(schaltung.analysiere().netz.elemente, n.elemente)) return { schaltung: schaltung, hinweise: n.hinweise, fehler: [] };
    }
    if (n.elemente.length > 40) return { schaltung: null, hinweise: n.hinweise, fehler: ['Die Netzliste hat mehr als 40 Bauteile. Für so große Schaltungen kann der Simulator keinen Schaltplan zeichnen.'] };
    if (n.lage.length) n.hinweise.push('Die Netzliste passt nicht mehr zur gespeicherten Lage. Der Schaltplan wurde neu gezeichnet.');
    schaltung = new SIM.Schaltung(zeichneNetz(n.elemente));
    schaltung.titel = n.titel;
    return { schaltung: schaltung, hinweise: n.hinweise, fehler: [] };
  }

  SIM.anordnung = {
    setzeSchrift: setzeSchrift, weg: weg, stelle: stelle, sucheKanal: sucheKanal, ohne: ohne, fuehreMessleitungen: fuehreMessleitungen,
    freieStelle: freieStelle, mitSpannungspfeil: mitSpannungspfeil, engLinks: engLinks, zeichneNetz: zeichneNetz,
    schildrichtung: schildrichtung, schraegerWert: schraegerWert, schildversatz: schildversatz, transistorlage: transistorlage,
    lageSchreiben: lageSchreiben, lageLesen: lageLesen, ausNetzliste: ausNetzliste, gleichVerschaltet: gleichVerschaltet
  };
})();
