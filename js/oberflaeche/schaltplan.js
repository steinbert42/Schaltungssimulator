/* Schaltungsfenster: zeichnet den Schaltplan als SVG und meldet Klicks an das Programm.
   zeichne()            alles neu, nach jeder Änderung der Schaltung
   zeichneAugenblick()  nur Pfeile, LED-Licht und leitende Dioden, in der Zeitlupe bei jedem Bild */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};
  var R = SIM.raster, A = SIM.anordnung;
  var RP = 20; /* Pixel je Rastereinheit */

  function linie(p, q, klasse, zusatz) {
    return '<line class="' + klasse + '" x1="' + p[0] * RP + '" y1="' + p[1] * RP + '" x2="' + q[0] * RP + '" y2="' + q[1] * RP + '"' + (zusatz || '') + '/>';
  }

  /* Trefferfläche, die vor den Enden aufhört (frei: Einheiten an jedem Ende). Sonst trifft man beim Ziehen über
     einen Kreuzungspunkt auch die Plätze, die dort abzweigen. */
  function kurz(p, q, klasse, frei) {
    var l = R.laenge(p, q), ex = (q[0] - p[0]) / l * frei, ey = (q[1] - p[1]) / l * frei;
    return linie([p[0] + ex, p[1] + ey], [q[0] - ex, q[1] - ey], klasse);
  }

  /* Wie gut passt die Richtung r (Einheitsvektor) zum Platz? 1: genau entlang, 0: quer dazu */
  function entlang(platz, r) {
    return Math.abs((platz.b[0] - platz.a[0]) * r[0] + (platz.b[1] - platz.a[1]) * r[1]) / R.laenge(platz.a, platz.b);
  }

  /* Pfeil mit schlanker Spitze (stealth) */
  function pfeil(x1, y1, x2, y2, klasse, breite) {
    var l = Math.hypot(x2 - x1, y2 - y1), ex = (x2 - x1) / l, ey = (y2 - y1) / l;
    var kopf = 8 + breite * 1.6, halb = 2.6 + breite * 1.1;
    function p(vor, seite) { return (x2 - ex * vor - ey * seite).toFixed(1) + ' ' + (y2 - ey * vor + ex * seite).toFixed(1); }
    return '<g class="' + klasse + '"><path class="schaft" stroke-width="' + breite.toFixed(2) + '" d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' L' + p(kopf * 0.7, 0) + '"/>' +
      '<path class="spitze" d="M' + p(0, 0) + ' L' + p(kopf, halb) + ' L' + p(kopf * 0.68, 0) + ' L' + p(kopf, -halb) + ' Z"/></g>';
  }

  /* U_1 wird zu kursivem U mit tiefgestellter 1 */
  function formelzeichen(name) {
    var t = String(name).split('_');
    return '<tspan class="formel">' + t[0] + '</tspan>' + (t[1] ? '<tspan class="index" dy="4">' + t[1] + '</tspan>' : '');
  }

  function Schaltplan(svg, app) {
    var self = this;
    this.svg = svg; this.app = app; this.dioden = []; this.kreuzungen = [];
    this.lupe = 1;         /* Vergrößerung der Beschriftung auf kleinen Schirmen */
    this.sperre = false;   /* Der Klick nach dem Verschieben eines Bauteils zählt nicht, siehe ziehen.js */
    svg.setAttribute('preserveAspectRatio', 'xMidYMin meet'); /* freier Platz unten, dort stehen die Meldungen */

    function ziel(e) { return e.target.closest ? e.target.closest('[data-id],[data-platz],[data-punkt],[data-kreuzung],[data-stelle]') : null; }

    /* Leitung ziehen und wegwischen: Zug mit dem Finger seit dem Aufsetzen */
    var zug = null; /* { x, y: letzter Ort, z: worauf der Finger angesetzt hat, fest: Bauteil oder Kreuzung, erledigt, seil } */

    /* In welche Richtung geht der Zug gerade? seil: Punkt, den der Finger im Abstand von 1,5 Einheiten hinter sich
       herzieht. Ergebnis: Einheitsvektor oder null */
    function richtung(p) {
      if (!p) return null;
      if (!zug.seil) { zug.seil = p; return null; }
      var dx = p[0] - zug.seil[0], dy = p[1] - zug.seil[1], l = Math.hypot(dx, dy);
      if (l < 1) return null;
      if (l > 1.5) zug.seil = [p[0] - dx / l * 1.5, p[1] - dy / l * 1.5];
      return [dx / l, dy / l];
    }

    svg.addEventListener('click', function (e) {
      var w = app.werkzeug, z = ziel(e);
      if (self.sperre) { self.sperre = false; return; }
      if (w && w.malen && e.detail !== 0) { /* das meiste ist schon beim Aufsetzen und Ziehen erledigt */
        if (!zug || zug.erledigt) return;
        z = zug.z;
      }
      self.waehle(z, self.stelleVon(e));
    });
    svg.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var z = ziel(e);
      if (z) { e.preventDefault(); self.waehle(z, null); }
    });
    svg.addEventListener('pointerdown', function (e) {
      zug = null;
      if (!app.werkzeug || !app.werkzeug.malen) return;
      var z = ziel(e), fest = !!z && (z.classList.contains('bauteil') || !!z.dataset.kreuzung);
      /* Der Plan bekommt alle weiteren Meldungen dieses Fingers, auch wenn er zwischendurch neu gezeichnet wird */
      try { svg.setPointerCapture(e.pointerId); } catch (x) { /* nachgebildetes Ereignis im Test */ }
      /* Auf einem Bauteil angesetzt: Getippt oder gezogen? Das zeigt sich erst beim Loslassen. */
      zug = { x: e.clientX, y: e.clientY, z: z, fest: fest, malt: true, erledigt: !fest && self.male(self.stelleVon(e), null), seil: self.stelleVon(e) };
    });
    /* Die Strecke seit der letzten Meldung wird in kleinen Schritten abgelaufen, damit bei schnellen
       Bewegungen kein Platz ausgelassen wird */
    svg.addEventListener('pointermove', function (e) {
      if (!zug || !zug.malt) return;
      if (!e.buttons) { zug.malt = false; return; }
      var x = zug.x, y = zug.y, weit = Math.hypot(e.clientX - x, e.clientY - y);
      if (!zug.erledigt && weit < 10) return;
      zug.erledigt = true;
      for (var k = 1, n = Math.max(1, Math.ceil(weit / 12)); k <= n; k++) {
        var p = self.stelleVon({ clientX: x + (e.clientX - x) * k / n, clientY: y + (e.clientY - y) * k / n }), r = richtung(p);
        if (r || !self.hatSchraege()) self.male(p, r);
      }
      zug.x = e.clientX; zug.y = e.clientY;
    });
    ['pointerup', 'pointercancel'].forEach(function (art) { window.addEventListener(art, function () { if (zug) zug.malt = false; }); });

    /* Andere Fenstergröße, Tablet gedreht oder ein Fenster daneben auf- oder zugeklappt: Die Größe der Beschriftung passt sich an */
    function neueGroesse() {
      var vorher = self.lupe;
      if (!app.schaltung || app.dom.arbeit.hidden) return;
      self.messeLupe();
      if (Math.abs(self.lupe - vorher) > 0.01) self.zeichne();
    }
    if (window.ResizeObserver) new ResizeObserver(neueGroesse).observe(svg);
    else window.addEventListener('resize', neueGroesse);
  }

  /* Bildschirmkoordinaten in Rastereinheiten */
  Schaltplan.prototype.stelleVon = function (e) {
    var m = this.svg.getScreenCTM();
    if (!m || !e.clientX) return null;
    var p = this.svg.createSVGPoint();
    p.x = e.clientX; p.y = e.clientY;
    p = p.matrixTransform(m.inverse());
    return [p.x / RP, p.y / RP];
  };

  Schaltplan.prototype.waehle = function (z, p) {
    var app = this.app, w = app.werkzeug, s = app.schaltung, bauteil = !!z && z.classList.contains('bauteil');
    if (z && z.dataset.kreuzung) { app.klickKreuzung(R.punkt(z.dataset.kreuzung)); return; }
    if (z && z.dataset.punkt) { app.klickPunkt(R.punkt(z.dataset.punkt)); return; }
    if (w && SIM.istTransistor(w) && !bauteil) { /* kommt an einen Rasterpunkt, nicht auf einen Platz */
      if (z && z.dataset.stelle) p = R.punkt(z.dataset.stelle);
      if (p) app.klickStelle(p);
      return;
    }
    if (p && w && w.messen && !z) {
      var nah = this.messpunktBei(p, 1.8); /* knapp daneben zählt auch */
      if (nah) app.klickPunkt(nah);
      return;
    }
    /* Beim Einbauen zählt der nächste Platz, auch wenn der Finger ihn nicht genau trifft, auf einer Leitung ihr
       Platz an dieser Stelle. Liegt ein Messgerät über einem freien Platz, weicht es aus. */
    var einbauen = !!w && !w.messen && w.typ !== 'entfernen', platz = null, l = z && z.classList.contains('leitung') ? s.finde(z.dataset.id) : null;
    if (p && w && !w.messen && (einbauen || s.feld)) {
      platz = l && s.feld ? s.stueckBei(l, p) : null;
      if (!platz || (einbauen && !s.passtAuf(w.typ, platz))) platz = s.platzBei(p, 3.2, function (x) { return !R.schraeg(x) || (einbauen ? SIM.bauteile[w.typ].schraeg : !!s.aufPlatz(x)); });
    }
    if (bauteil && !(einbauen && platz && !s.aufPlatz(platz) && SIM.anMessleitung(s.finde(z.dataset.id)))) { app.klickBauteil(z.dataset.id, p); return; }
    if (platz) { app.klickPlatz(s.plaetze.indexOf(platz)); return; }
    if (p && w && s.feld && !w.messen) return;
    if (!z) { app.klickLeer(); return; }
    if (z.dataset.platz) app.klickPlatz(Number(z.dataset.platz));
    else app.klickBauteil(z.dataset.id, p);
  };

  /* Gibt es auf dem Steckfeld schräge Plätze? */
  Schaltplan.prototype.hatSchraege = function () { var f = this.app.schaltung.feld; return !!f && !!f[2]; };

  /* Beim Ziehen zählt nur die Mitte eines Platzes. Sonst träfe man auf dem Weg über einen Rasterpunkt auch die
     Plätze, die dort abzweigen. Gibt es schräge Plätze, zählt auch die Richtung des Zugs, denn sie liegen dicht
     neben den geraden: Ein schräger Platz braucht einen schrägen Zug. Für einen geraden Platz muss ein Zug in
     anderer Richtung, zum Beispiel an einer abgerundeten Ecke, seine Mitte genauer treffen.
     Weggewischt wird aus jeder Richtung.
     richtung: Einheitsvektor, null beim Aufsetzen. Ergebnis: Lag hier ein Platz? */
  Schaltplan.prototype.male = function (p, richtung) {
    var s = this.app.schaltung, wischen = this.app.werkzeug.typ === 'entfernen';
    var platz = p && s.platzBei(p, 3.2, function (x) { return !R.schraeg(x) || (wischen ? !!s.aufPlatz(x) : !!richtung && entlang(x, richtung) > 0.85); });
    if (!platz) return false;
    var m = R.mitte(platz), l = R.laenge(platz.a, platz.b), ex = (platz.b[0] - platz.a[0]) / l, ey = (platz.b[1] - platz.a[1]) / l, dx = p[0] - m[0], dy = p[1] - m[1];
    var laengs = 0.21 * l, quer = R.schraeg(platz) ? 1.1 : 1.7; /* so weit neben der Mitte zählt es noch */
    if (this.hatSchraege() && richtung && !wischen && !R.schraeg(platz)) {
      var passt = entlang(platz, richtung) > 0.95;
      laengs = passt ? 1 : 0.6; quer = passt ? 1.4 : 0.9;
    }
    if (Math.abs(dx * ex + dy * ey) > laengs || Math.abs(dy * ex - dx * ey) > quer) return false;
    var dort = s.aufPlatz(platz);
    if (dort && dort.typ !== 'leitung') return false; /* Bauteile werden nur angetippt */
    if ((this.app.werkzeug.typ === 'leitung') === !dort) this.app.klickPlatz(s.plaetze.indexOf(platz));
    return true;
  };

  /* Punkte, an denen man eine Messspitze ansetzen kann: die Anschlüsse der Bauteile */
  Schaltplan.prototype.messpunkte = function () {
    var gefunden = {}, s = this.app.schaltung;
    s.elemente.forEach(function (el) {
      if (el.typ === 'leitung' || SIM.anMessleitung(el)) return;
      ['a', 'b', 'c'].forEach(function (ende) { if (el[ende]) { var p = s.messpunkt(el, ende); gefunden[R.schluessel(p)] = p; } });
    });
    return Object.keys(gefunden).map(function (k) { return gefunden[k]; });
  };
  /* Nächster Messpunkt, höchstens "weit" Rastereinheiten entfernt */
  Schaltplan.prototype.messpunktBei = function (p, weit) {
    var nah = this.messpunkte().map(function (q) { return { q: q, d: Math.hypot(q[0] - p[0], q[1] - p[1]) }; })
      .sort(function (a, b) { return a.d - b.d; })[0];
    return nah && nah.d < weit ? nah.q : null;
  };

  /* Auf kleinen Schirmen und bei großen Schaltplänen wächst die Beschriftung mit, damit sie lesbar bleibt.
     Mehr als ein Viertel geht nicht, sonst stoßen Beschriftungen benachbarter Bauteile aneinander.
     Fertig gezeichnete Schaltungen haben noch weniger Platz als das Steckfeld. */
  Schaltplan.prototype.messeLupe = function () {
    var s = this.app.schaltung, b = this.svg.clientWidth, h = this.svg.clientHeight;
    var massstab = b && h ? Math.min(b / ((s.breite + 1) * RP), h / (s.hoehe * RP)) : 1;
    this.lupe = Math.max(1, Math.min(s.feld ? 1.25 : 1.1, 0.88 / massstab));
    this.svg.style.setProperty('--lupe', this.lupe.toFixed(3));
    A.setzeSchrift(this.lupe); /* damit Messgeräte nicht auf einer Beschriftung landen */
  };

  /* Name der Spannung an einem Bauteil. Mit einem gemeinsamen Kennbuchstaben genügt die Nummer als Index. */
  function spannungsname(schaltung, el) {
    var quellen = schaltung.quellen(), buchstaben = {};
    if (el.uname) return el.uname;
    if (quellen.indexOf(el) >= 0) return quellen.length > 1 ? 'U_' + el.id : 'U_ges';
    schaltung.elemente.forEach(function (x) { if (A.mitSpannungspfeil(x) && quellen.indexOf(x) < 0) buchstaben[x.id[0]] = true; });
    return 'U_' + (Object.keys(buchstaben).length > 1 || !/^[RE]\d+$/.test(el.id) ? el.id : el.id.slice(1));
  }

  Schaltplan.prototype.zeichne = function () {
    var self = this, app = this.app, s = app.schaltung, erg = app.ergebnis, svg = this.svg;
    var w = app.werkzeug, messen = !!(w && w.messen), transistor = !!w && SIM.istTransistor(w), teile = [];
    var aktiv = document.activeElement, merker = null;
    if (aktiv && svg.contains(aktiv)) ['id', 'platz', 'kreuzung'].forEach(function (x) { if (aktiv.dataset[x]) merker = '[data-' + x + '="' + aktiv.dataset[x] + '"]'; });

    /* Links eine Rastereinheit Rand für die Beschriftung des Spannungspfeils an der Quelle */
    svg.setAttribute('viewBox', -RP + ' 0 ' + (s.breite + 1) * RP + ' ' + s.hoehe * RP);
    svg.setAttribute('class', 'plan' + (w ? ' werkzeug-aktiv' : '') + (w && w.malen ? ' malen' : ''));
    this.zeigeSchraege(w && w.typ);
    this.messeLupe();

    teile.push('<defs><radialGradient id="lampenschein"><stop offset="0" stop-color="#ffd24a" stop-opacity="0.9"/><stop offset="1" stop-color="#ffd24a" stop-opacity="0"/></radialGradient></defs>');

    /* Steckplätze */
    s.plaetze.forEach(function (p, nr) {
      if (s.aufPlatz(p)) return;
      var mx = (p.a[0] + p.b[0]) / 2 * RP, my = (p.a[1] + p.b[1]) / 2 * RP, waagrecht = p.a[1] === p.b[1], schraeg = R.schraeg(p);
      var offen = !!(w && !w.messen && w.typ !== 'entfernen' && !transistor);
      teile.push('<g class="platz' + (s.feld ? ' klein' : '') + (schraeg ? ' schraeg' : '') + (offen ? ' offen' : '') + '" data-platz="' + nr + '" tabindex="0" role="button" aria-label="Freier Steckplatz">' +
        linie(p.a, p.b, 'platzlinie') +
        (s.feld ? '' : '<rect class="platzfeld" x="' + (mx - (waagrecht ? 26 : 13)) + '" y="' + (my - (waagrecht ? 13 : 26)) + '" width="' + (waagrecht ? 52 : 26) + '" height="' + (waagrecht ? 26 : 52) + '" rx="4"/>') +
        '<path class="plus" d="M' + (mx - 5) + ' ' + my + ' h10 M' + mx + ' ' + (my - 5) + ' v10"/>' +
        kurz(p.a, p.b, 'treffer breit', schraeg ? R.laenge(p.a, p.b) / 2 - 1.3 : s.feld ? 1.2 : 0) + '</g>');
    });
    this.kreuzungen = [];
    if (s.feld) {
      var ecken = {};
      s.plaetze.forEach(function (p) { ecken[R.schluessel(p.a)] = p.a; ecken[R.schluessel(p.b)] = p.b; });
      s.elemente.forEach(function (el) { if (el.c) delete ecken[R.schluessel(R.mitte(el))]; }); /* mitten im Transistor sähe der Punkt wie ein Teil des Schaltzeichens aus */
      Object.keys(ecken).forEach(function (k) {
        teile.push('<circle class="rasterpunkt" cx="' + ecken[k][0] * RP + '" cy="' + ecken[k][1] * RP + '" r="2.5"/>');
        if (s.kreuzung(ecken[k])) self.kreuzungen.push(ecken[k]);
      });
    }

    /* Leitungen. Auf dem Steckfeld hat jeder Platz seine eigene Trefferfläche. */
    s.vomTyp('leitung').forEach(function (l) {
      var klickbar = messen || l.eigen, treffer = '';
      if (klickbar && s.feld && !messen) {
        s.plaetze.forEach(function (p) { if (R.aufStrecke(R.mitte(p), l.a, l.b)) treffer += kurz(p.a, p.b, 'treffer', 1.2); });
      } else if (klickbar) treffer = linie(l.a, l.b, 'treffer');
      teile.push('<g class="leitung' + self.markierung(l.id) + (klickbar ? ' klickbar' : '') + '"' + (klickbar ? ' data-id="' + l.id + '"' : '') + '>' +
        linie(l.a, l.b, 'untergrund') + linie(l.a, l.b, 'draht') + treffer + '</g>');
    });
    teile.push('<g class="ebene strom"></g>');

    /* Verbindungspunkte und offene Enden */
    erg.verbindungen.forEach(function (p) { teile.push('<circle class="knoten" cx="' + p[0] * RP + '" cy="' + p[1] * RP + '" r="4"/>'); });
    if (s.plaetze.length) {
      erg.offen.forEach(function (p) { teile.push('<circle class="offenes-ende" cx="' + p[0] * RP + '" cy="' + p[1] * RP + '" r="4.5"/>'); });
    }
    /* Kreuzungen lassen sich antippen: verbunden oder nicht */
    if (!w || w.typ === 'leitung') {
      this.kreuzungen.forEach(function (p) {
        teile.push('<circle class="kreuzung" data-kreuzung="' + R.schluessel(p) + '" cx="' + p[0] * RP + '" cy="' + p[1] * RP + '" r="17" tabindex="0" role="button" aria-label="Kreuzung, ' + (s.kreuzung(p) === 'getrennt' ? 'nicht ' : '') + 'verbunden"/>');
      });
    }

    /* Bauteile, zuletzt die Tastköpfe des Oszilloskops */
    var vergeben = [];
    s.elemente.forEach(function (el) { if (el.typ !== 'leitung' && el.typ !== 'oszi') teile.push(self.bauteil(el)); });
    teile.push('<g class="ebene spannung"></g>');
    s.vomTyp('oszi').forEach(function (el) { teile.push(self.tastkopf(el, vergeben)); });

    /* Rasterpunkte, an denen der gewählte Transistor Platz hat */
    if (transistor) {
      s.rasterpunkte().forEach(function (p) {
        if (!s.lageUm(SIM.grundlage(w.typ), p)) return;
        teile.push('<g class="stelle" data-stelle="' + R.schluessel(p) + '" tabindex="0" role="button" aria-label="Rasterpunkt für den Transistor">' +
          '<circle class="treffer-punkt" cx="' + p[0] * RP + '" cy="' + p[1] * RP + '" r="40"/><circle class="ring" cx="' + p[0] * RP + '" cy="' + p[1] * RP + '" r="9"/></g>');
      });
    }
    /* Messpunkte beim Anschließen eines Messgeräts */
    if (messen) {
      this.messpunkte().forEach(function (p) {
        var gesetzt = w.p1 && R.gleich(w.p1, p);
        teile.push('<g class="messpunkt' + (gesetzt ? ' gesetzt' : '') + '" data-punkt="' + R.schluessel(p) + '" tabindex="0" role="button" aria-label="Messpunkt">' +
          '<circle class="treffer-punkt" cx="' + p[0] * RP + '" cy="' + p[1] * RP + '" r="13"/><circle class="punkt" cx="' + p[0] * RP + '" cy="' + p[1] * RP + '" r="5.5"/></g>');
      });
    }

    var ladungen = app.ladungen.sichtbar();
    if (ladungen) teile.push(app.ladungen.svg());

    svg.innerHTML = teile.join('');
    this.dioden = s.elemente.filter(SIM.istDiode).map(function (el) {
      var g = svg.querySelector('.bauteil[data-id="' + el.id + '"]');
      return { el: el, g: g, licht: g.querySelectorAll('.ledlicht') };
    });
    this.zeichneAugenblick();
    if (ladungen) app.ladungen.verbinde(svg);
    if (merker) { var alt = svg.querySelector(merker); if (alt) alt.focus({ preventScroll: true }); }
    app.ziehen.erneuere();
  };

  /* Vorschau beim Verschieben: das Bauteil an seinem Ziel, ohne Ziel am Finger (p).
     ziel: siehe Programm.zielFuer(), ende: 'a' oder 'b', wenn nur ein Anschluss eines Tastkopfs bewegt wird */
  Schaltplan.prototype.vorschau = function (el, ziel, p, ende) {
    var neu = {}, s = this.app.schaltung;
    if (ende) {
      neu[ende] = ziel ? ziel.punkt : p;
      return this.messpunkte().map(function (q) { return '<circle class="zielpunkt" cx="' + q[0] * RP + '" cy="' + q[1] * RP + '" r="6"/>'; }).join('') +
        this.tastkopf(Object.assign({}, el, neu), []);
    }
    if (ziel && ziel.kanal) return this.bauteil(Object.assign({}, el, ziel));
    if (ziel) {
      neu = s.lageAuf(el, ziel.stueck);
      return linie(neu.a, neu.b, 'zielplatz') + (neu.c ? linie(neu.c, R.mitte(neu), 'zielplatz') : '') + this.bauteil(Object.assign({}, el, neu));
    }
    var m = R.mitte(el), dx = p[0] - m[0], dy = p[1] - m[1];
    ['a', 'b', 'c'].forEach(function (x) { if (el[x]) neu[x] = [el[x][0] + dx, el[x][1] + dy]; });
    return '<g class="ohne-ziel">' + this.bauteil(Object.assign({}, el, neu)) + '</g>';
  };

  /* Schräge Plätze erscheinen nur, wenn das gewählte oder gehaltene Bauteil dort liegen darf. Sonst wäre der Plan zu voll. */
  Schaltplan.prototype.zeigeSchraege = function (typ) {
    this.svg.classList.toggle('mit-schraegen', !!(typ && SIM.bauteile[typ] && SIM.bauteile[typ].schraeg));
  };

  /* ---------- Was sich in der Zeitlupe bewegt ---------- */
  Schaltplan.prototype.zeichneAugenblick = function () {
    var app = this.app, erg = app.ergebnis, svg = this.svg, zeitlupe = app.zeitlupe.an, zeigeStrom = app.anzeige.strom || app.ladungen.sichtbar();
    svg.querySelector('.ebene.strom').innerHTML = app.anzeige.strom ? this.strompfeile() : '';
    svg.querySelector('.ebene.spannung').innerHTML = app.anzeige.spannung ? this.spannungspfeile() : '';
    this.dioden.forEach(function (d) {
      /* Das Auge sieht bei 50 Hz nur den Mittelwert, die Zeitlupe zeigt das Flackern */
      var i = d.el.defekt ? 0 : zeitlupe ? erg.i[d.el.id] : erg.kennwert('i', d.el.id, 'mittel');
      var hell = i > 5e-5 ? Math.min(1, 0.1 + 0.9 * Math.sqrt(i / 0.02)) : 0;
      d.licht.forEach(function (l) { l.setAttribute('opacity', hell.toFixed(3)); });
      d.g.classList.toggle('leitet', zeigeStrom && d.el.typ !== 'led' && Math.abs(erg.i[d.el.id]) > Math.max(1e-6, 0.004 * erg.groesster));
    });
  };

  /* Ort des Strompfeils: Mitte des Leitungsstücks. Kreuzt dort eine andere Leitung, rückt er zur Seite. */
  function pfeilort(t, leitungen) {
    var achse = t.von[0] === t.nach[0] ? 1 : 0, quer = 1 - achse, mitte = (t.von[achse] + t.nach[achse]) / 2, platz = R.abstand(t.von, t.nach) / 2 - 1;
    if (t.von[quer] !== t.nach[quer]) return [mitte, (t.von[quer] + t.nach[quer]) / 2]; /* schräge Leitung */
    function zwischen(w, a, b) { return w > Math.min(a, b) && w < Math.max(a, b); }
    var kreuzungen = leitungen.filter(function (l) { return l.a[achse] === l.b[achse] && zwischen(l.a[achse], t.von[achse], t.nach[achse]) && zwischen(t.von[quer], l.a[quer], l.b[quer]); });
    var weg = [0, -1.5, 1.5, -2.5, 2.5].filter(function (d) {
      return Math.abs(d) <= platz && kreuzungen.every(function (l) { return Math.abs(l.a[achse] - mitte - d) > 1.1; });
    })[0] || 0;
    return achse ? [t.von[0], mitte + weg] : [mitte + weg, t.von[1]];
  }

  /* Strompfeile auf den Leitungen, Dicke nach Stromstärke */
  Schaltplan.prototype.strompfeile = function () {
    var erg = this.app.ergebnis, leitungen = this.app.schaltung.vomTyp('leitung'), teile = [];
    if (!(erg.groesster > 1e-7)) return '';
    function setze(mx, my, ex, ey, i) {
      var anteil = Math.abs(i) / erg.groesster, r = i > 0 ? 16 : -16;
      if (anteil >= 1e-3) teile.push(pfeil(mx - ex * r, my - ey * r, mx + ex * r, my + ey * r, 'strompfeil', 1.6 + 3 * Math.min(1, anteil)));
    }
    erg.stuecke.forEach(function (t) {
      var l = R.laenge(t.von, t.nach), ort = l < 2 ? null : pfeilort(t, leitungen);
      if (ort) setze(ort[0] * RP, ort[1] * RP, (t.nach[0] - t.von[0]) / l, (t.nach[1] - t.von[1]) / l, t.i);
    });
    /* Schräge Bauteile (Brücke) haben keine Leitungen neben sich, der Pfeil sitzt auf ihrem Anschlussdraht */
    this.app.schaltung.elemente.forEach(function (el) {
      var dx = el.b[0] - el.a[0], dy = el.b[1] - el.a[1], l = Math.hypot(dx, dy);
      if (el.c) { transistor(el); return; }
      if (el.typ === 'leitung' || SIM.anMessleitung(el) || !dx || !dy) return;
      setze((el.a[0] + 0.23 * dx) * RP, (el.a[1] + 0.23 * dy) * RP, dx / l, dy / l, erg.i[el.id] || 0);
    });
    /* Auf dem Steckfeld sind die Anschlussdrähte eines Transistors so lang wie ein Platz, dort sitzen die Pfeile auf ihnen */
    function transistor(el) {
      var m = R.mitte(el), haupt = erg.i[el.id] || 0, steuer = erg.i[SIM.steuerzweig(el)] || 0;
      [[el.a, haupt], [el.c, steuer], [el.b, -haupt - steuer]].forEach(function (d) {
        var l = R.laenge(d[0], m), ex = (m[0] - d[0][0]) / l, ey = (m[1] - d[0][1]) / l;
        if (l >= 5) setze((d[0][0] + 2.6 * ex) * RP, (d[0][1] + 2.6 * ey) * RP, ex, ey, d[1]);
      });
    }
    return teile.join('');
  };

  /* Spannungspfeile zeigen von Plus nach Minus, in der Zeitlupe für den Augenblick */
  Schaltplan.prototype.spannungspfeile = function () {
    var app = this.app, erg = app.ergebnis, teile = [], lupe = this.lupe;
    /* Ein stehender Transistor hat zwei Pfeile: U_CE auf der Seite gegenüber der Basis, U_BE zwischen Basis und Emitter.
       Der Name passt zur Richtung: Zeigt der Pfeil vom Emitter zum Kollektor wie bei PNP, heißt er U_EC. In der Zeitlupe
       kann sich die Richtung ändern, dort entscheidet der Typ. */
    function transistor(el, nummer) {
      var t = A.transistorlage(el), b = SIM.bauteile[el.typ].anschluesse, x = t.x * RP, y = t.y * RP;
      if (!t.steht) return;
      [[el.id, b[0], x - 30 * t.seite, y, 24, -t.seite], [SIM.steuerzweig(el), b[2], x + 30 * t.seite, y + 28 * t.emitter, 18, t.seite]].forEach(function (p) {
        var u = erg.u[p[0]] || 0, groesste = Math.max(erg.kennwert('u', p[0], 'max'), -erg.kennwert('u', p[0], 'min'));
        if (!(groesste > 1e-3)) return;
        var r = (u > 0 ? 1 : -1) * t.emitter * (erg.zeit ? p[4] / 3 + p[4] * 2 / 3 * Math.abs(u) / groesste : p[4]);
        var name = (erg.zeit ? SIM.bauteile[el.typ].emitterOben : u < 0) ? b[1] + p[1] : p[1] + b[1];
        teile.push((Math.abs(u) > 0.015 * groesste ? pfeil(p[2], p[3] - r, p[2], p[3] + r, 'spannungspfeil', 1.8) : '') +
          '<text class="schild spannung" x="' + (p[2] + 7 * p[5]) + '" y="' + (p[3] + 5) + '" text-anchor="' + (p[5] > 0 ? 'start' : 'end') + '">' + formelzeichen((erg.zeit ? 'u_' : 'U_') + name + nummer) + '</text>');
      });
    }
    var transistoren = app.schaltung.elemente.filter(SIM.istTransistor);
    transistoren.forEach(function (el) { transistor(el, transistoren.length > 1 ? el.id.replace(/\D/g, '') : ''); });
    app.schaltung.elemente.forEach(function (el) {
      var st = A.stelle(el), u = erg.u[el.id] || 0, groesste = Math.max(erg.kennwert('u', el.id, 'max'), -erg.kennwert('u', el.id, 'min'));
      if (!A.mitSpannungspfeil(el) || el.knapp || st.winkel % 90 || !(groesste > 1e-3)) return;
      var x = st.x * RP, y = st.y * RP, waagrecht = st.winkel % 180 === 0, name = spannungsname(app.schaltung, el);
      if (erg.zeit) name = name[0].toLowerCase() + name.slice(1);
      var dreh = (st.winkel === 0 || st.winkel === 90) ? 1 : -1, r = (u > 0 ? 1 : -1) * dreh * (erg.zeit ? 8 + 16 * Math.abs(u) / groesste : 24);
      var zeige = Math.abs(u) > 0.015 * groesste;
      if (waagrecht) {
        teile.push((zeige ? pfeil(x - r, y + 23, x + r, y + 23, 'spannungspfeil', 1.8) : '') + '<text class="schild spannung" x="' + x + '" y="' + (y + 27 + 14 * lupe).toFixed(1) + '" text-anchor="middle">' + formelzeichen(name) + '</text>');
      } else {
        /* eng: Lage des Namens über oder unter dem Pfeil, die Schrift steht auf der Grundlinie */
        var eng = A.engLinks(app.schaltung, st) * RP, links = x - (eng ? 24 : 28);
        teile.push((zeige ? pfeil(links, y - r, links, y + r, 'spannungspfeil', 1.8) : '') + '<text class="schild spannung" x="' + (eng ? links : x - 35) + '" y="' + (y + (eng < 0 ? eng + 7 : eng ? eng - 11 + 14 * lupe : 5)).toFixed(1) + '" text-anchor="' + (eng ? 'middle' : 'end') + '">' + formelzeichen(name) + '</text>');
      }
    });
    return teile.join('');
  };

  /* ---------- Bauteile ---------- */
  Schaltplan.prototype.markierung = function (id) {
    var app = this.app;
    return (app.auswahl === id ? ' gewaehlt' : '') + (app.hervor.indexOf(id) >= 0 ? ' hervor' : '');
  };

  Schaltplan.prototype.gruppe = function (el, klasse, inhalt) {
    var k = SIM.bauteile[el.typ], wert = k.beschriftung(el);
    return '<g class="bauteil typ-' + el.typ + klasse + (this.app.darfVerschieben(el) ? ' beweglich' : '') + this.markierung(el.id) + '" data-id="' + el.id + '" tabindex="0" role="button" aria-label="' +
      k.name + ' ' + el.id + (wert ? ', ' + wert : '') + (el.typ === 'schalter' ? (el.zu ? ', geschlossen' : ', offen') : '') + '">' + inhalt + '</g>';
  };

  /* Transistor: Die Drähte von a und b liegen auf einer Geraden, der von c kommt von der Seite. Kennzeichen und Typ
     stehen oben neben dem Draht, der Basis gegenüber. */
  Schaltplan.prototype.transistor = function (el) {
    var t = A.transistorlage(el), zeichen = SIM.schaltzeichen[el.typ], winkel = A.stelle(el).winkel, x = t.x * RP, y = t.y * RP, typ = SIM.bauteile[el.typ].beschriftung(el), schild;
    var halb = R.laenge(el.a, el.b) * RP / 2, links = zeichen.buchstaben[0][0] - 9, rechts = zeichen.buchstaben[1][0] + 9;
    if (t.steht) {
      var anker = '" text-anchor="' + (t.seite < 0 ? 'start' : 'end') + '">', sx = x - 10 * t.seite;
      schild = '<text class="schild" x="' + sx + '" y="' + (y - 32 - 17 * this.lupe).toFixed(1) + anker + '<tspan class="kennung">' + el.id + '</tspan></text><text class="schild" x="' + sx + '" y="' + (y - 32) + anker + '<tspan class="wert">' + typ + '</tspan></text>';
    } else schild = '<text class="schild" x="' + x + '" y="' + (t.seite > 0 ? y - 14 : (y + 14 + 12 * this.lupe).toFixed(1)) + '" text-anchor="middle"><tspan class="kennung">' + el.id + '</tspan><tspan class="wert" dx="6">' + typ + '</tspan></text>';
    return this.gruppe(el, '', '<g transform="translate(' + x + ' ' + y + ') rotate(' + winkel + ')' + (t.spiegeln ? ' scale(1 -1)' : '') + '">' +
      '<rect class="hof" x="' + links + '" y="-10" width="' + (rechts - links) + '" height="54" rx="8"/>' +
      '<path class="zeichen linie" d="M' + -halb + ' 0 H' + zeichen.von + ' M' + zeichen.bis + ' 0 H' + halb + ' M0 ' + zeichen.rand + ' V' + R.laenge(el.c, R.mitte(el)) * RP + '"/>' +
      zeichen.svg(el) + SIM.anschlussbuchstaben(el, winkel, t.spiegeln) +
      '<rect class="treffer-flaeche" x="' + (links - 2) + '" y="-20" width="' + (rechts - links + 4) + '" height="66"/></g>' + schild);
  };

  Schaltplan.prototype.bauteil = function (el) {
    if (el.c) return this.transistor(el);
    var app = this.app, erg = app.ergebnis, katalog = SIM.bauteile[el.typ], zeichen = SIM.schaltzeichen[el.typ];
    var st = A.stelle(el), x = st.x * RP, y = st.y * RP, waagrecht = st.winkel % 180 === 0, schraeg = st.winkel % 90 !== 0, teile = [];
    var lx = st.nach[0] - st.von[0], ly = st.nach[1] - st.von[1], l = Math.hypot(lx, ly), halb = l * RP / 2;
    var zusatz = { winkel: st.winkel };
    if (el.typ === 'lampe') {
      zusatz.leistung = Math.abs(erg.leistung(el.id)); /* der Glühfaden ist träge, bei Wechselspannung zählt der Mittelwert */
      zusatz.helligkeit = Math.min(1, zusatz.leistung / el.p);
    }
    if (el.typ === 'led') zusatz.farbe = SIM.modellVon(el).schein;

    /* Messleitungen */
    if (el.kanal) {
      var weg = A.weg(el);
      teile.push(linie(weg[0], weg[1], 'messleitung') + linie(weg[2], weg[3], 'messleitung') +
        '<circle class="messspitze" cx="' + el.a[0] * RP + '" cy="' + el.a[1] * RP + '" r="3.5"/>' +
        '<circle class="messspitze" cx="' + el.b[0] * RP + '" cy="' + el.b[1] * RP + '" r="3.5"/>');
    }
    var lk = el.kanal ? 'messleitung' : 'zeichen linie';
    teile.push('<g transform="translate(' + x + ' ' + y + ') rotate(' + st.winkel + ')">' +
      '<rect class="hof" x="' + (-zeichen.halb - 13) + '" y="-23" width="' + (2 * zeichen.halb + 26) + '" height="46" rx="8"/>' +
      '<path class="' + lk + '" d="M' + (-halb).toFixed(1) + ' 0 H' + (-zeichen.halb) + ' M' + zeichen.halb + ' 0 H' + halb.toFixed(1) + '"/>' +
      zeichen.svg(el, zusatz) +
      '<rect class="treffer-flaeche" x="' + (-Math.min(halb, 40)).toFixed(1) + '" y="-24" width="' + (2 * Math.min(halb, 40)).toFixed(1) + '" height="48"/></g>');

    /* Beschriftung: Kennzeichen und Wert */
    var wert = el.knapp ? '' : schraeg ? A.schraegerWert(app.schaltung, el) : katalog.beschriftung(el), messwert = '', weiter = zeichen.schildweg || 0;
    if (katalog.buchstabe && app.anzeige.werte) messwert = SIM.zahlen.messtext(SIM.anzeigewert(erg, el), katalog.einheit) + (erg.zeit ? '<tspan class="index" dy="4">' + SIM.messarten[SIM.messart(el)].knopf + '</tspan>' : '');
    var zweite = messwert ? '<tspan class="messzahl">' + messwert + '</tspan>' : (wert ? '<tspan class="wert">' + wert + '</tspan>' : '');
    var groesse = el.groesse ? '<tspan class="groesse-' + katalog.einheit + '" dx="4">' + formelzeichen(el.groesse) + '</tspan>' : '', phase = katalog.zusatz && !el.knapp ? katalog.zusatz(el) : '';
    var zeile = 18 * this.lupe, versatz = schraeg || el.kanal ? [0, 0] : A.schildversatz(app.schaltung, st), sx = x + versatz[0] * RP, sy = y + versatz[1] * RP;
    if (schraeg) {
      /* neben der Schräge, zwei Zeilen untereinander */
      var n = A.schildrichtung(app.schaltung, el), anker = (n[0] > 0 ? 'start' : 'end') + '"><tspan', tx = (x + n[0] * (22 + weiter)).toFixed(1), ty = y + n[1] * (22 + weiter) + (n[1] > 0 ? 10 : zweite ? -zeile : 0);
      teile.push('<text class="schild" x="' + tx + '" y="' + ty.toFixed(1) + '" text-anchor="' + anker + ' class="kennung">' + el.id + '</tspan></text>' +
        (zweite ? '<text class="schild" x="' + tx + '" y="' + (ty + zeile).toFixed(1) + '" text-anchor="' + anker + '>' + zweite + '</tspan></text>' : ''));
    } else if (waagrecht) {
      /* Die Phasenlage bekommt eine eigene Zeile, sonst reicht die Beschriftung bis zum nächsten Bauteil */
      teile.push('<text class="schild" x="' + sx + '" y="' + (y - 28 - weiter - (phase ? 17 * this.lupe : 0)).toFixed(1) + '" text-anchor="middle"><tspan class="kennung">' + el.id + '</tspan>' + groesse +
        (zweite ? '<tspan dx="' + (el.kanal ? 4 : 6) + '"' +(/_/.test(el.groesse || '') ? ' dy="-4"' : '') + '>' + zweite + '</tspan>' : '') + '</text>' +
        (phase ? '<text class="schild" x="' + sx + '" y="' + (y - 28 - weiter) + '" text-anchor="middle"><tspan class="wert">' + phase + '</tspan></text>' : ''));
    } else {
      teile.push('<text class="schild" x="' + (x + 28 + weiter) + '" y="' + (sy + (zweite ? -4 : 5)) + '"><tspan class="kennung">' + el.id + '</tspan>' + groesse + (phase ? '<tspan class="wert" dx="5">' + phase + '</tspan>' : '') + '</text>' +
        (zweite ? '<text class="schild" x="' + (x + 28 + weiter) + '" y="' + (sy - 4 + zeile).toFixed(1) + '">' + zweite + '</text>' : ''));
    }
    return this.gruppe(el, '', teile.join(''));
  };

  /* Ein Kanal des Oszilloskops: Messspitze als ausgefüllter Punkt mit Kanalname, Masseklemme als Ring mit Massezeichen */
  Schaltplan.prototype.tastkopf = function (el, vergeben) {
    var s = this.app.schaltung, teile = [], lupe = this.lupe;
    /* ende: Mit der Fahne lässt sich dieser Anschluss an einen anderen Messpunkt ziehen */
    function fahne(ende, breite, klasse, inhalt) {
      breite = Math.round(breite * lupe);
      var p = el[ende], f = A.freieStelle(s, p, breite / 2 / RP, 0.55, vergeben), x = f.x * RP, y = f.y * RP;
      vergeben.push(f.kasten);
      teile.push('<g class="' + klasse + '" data-ende="' + ende + '">' + linie(p, [f.x, f.y], 'tastleitung') + '<circle class="tastpunkt" cx="' + p[0] * RP + '" cy="' + p[1] * RP + '" r="5"/>' +
        '<rect class="fahne" x="' + (x - breite / 2).toFixed(1) + '" y="' + (y - 11).toFixed(1) + '" width="' + breite + '" height="22" rx="4"/>' + inhalt(x, y) +
        '<rect class="treffer-flaeche" x="' + (x - breite / 2 - 6).toFixed(1) + '" y="' + (y - 17).toFixed(1) + '" width="' + (breite + 12) + '" height="34"/></g>');
    }
    fahne('b', 26, 'masse', function (x, y) { return '<path class="massezeichen" d="M' + x + ' ' + (y - 7) + ' V' + (y - 1) + ' M' + (x - 8) + ' ' + (y - 1) + ' H' + (x + 8) + ' M' + (x - 5) + ' ' + (y + 3) + ' H' + (x + 5) + ' M' + (x - 2) + ' ' + (y + 7) + ' H' + (x + 2) + '"/>'; });
    fahne('a', 40, 'spitze', function (x, y) { return '<text class="kanalname" x="' + x + '" y="' + (y + 5) + '" text-anchor="middle">' + el.id + '</text>'; });
    return this.gruppe(el, ' ' + SIM.kanalklasse(el.id), teile.join(''));
  };

  SIM.kanalklasse = function (id) { return id === 'CH2' ? 'kanal2' : 'kanal1'; };
  SIM.Schaltplan = Schaltplan;
})();
