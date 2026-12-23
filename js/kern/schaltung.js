/* Modell der Schaltung: Bauteile auf einem Raster, Knoten finden, Netzliste bilden,
   rechnen lassen und das Ergebnis auf Bauteile und Leitungsstücke übertragen.

   Regeln für Verbindungen (wie in LTspice):
   - Anschlüsse am selben Rasterpunkt sind verbunden.
   - Ein Anschluss auf einer Leitung ist mit ihr verbunden.
   - Leitungen, die sich nur kreuzen, sind nicht verbunden.

   Jedes Bauteil hat die Anschlüsse a und b, Transistoren dazu c (Basis bzw. Gate). Ihre Mitte liegt zwischen a und b. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};

  function schluessel(p) { return p[0] + ',' + p[1]; }
  function punkt(k) { return k.split(',').map(Number); }
  function gleich(p, q) { return p[0] === q[0] && p[1] === q[1]; }
  function abstand(p, q) { return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); }
  function laenge(p, q) { return Math.hypot(p[0] - q[0], p[1] - q[1]); }

  /* Auf welcher Seite der Geraden von a nach b liegt p? 0: genau darauf */
  function seite(p, a, b) { return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); }

  /* Liegt p auf der Strecke von a nach b? */
  function aufStrecke(p, a, b) {
    return p[0] >= Math.min(a[0], b[0]) && p[0] <= Math.max(a[0], b[0]) && p[1] >= Math.min(a[1], b[1]) && p[1] <= Math.max(a[1], b[1]) &&
      Math.abs(seite(p, a, b)) < 1e-9;
  }

  /* Mengen verbundener Punkte (Union-Find) */
  function Gruppen() { this.eltern = {}; }
  Gruppen.prototype.neu = function (k) { if (!(k in this.eltern)) this.eltern[k] = k; };
  Gruppen.prototype.finde = function (k) {
    if (!(k in this.eltern)) return k;
    while (this.eltern[k] !== k) { this.eltern[k] = this.eltern[this.eltern[k]]; k = this.eltern[k]; }
    return k;
  };
  Gruppen.prototype.vereine = function (a, b) { this.eltern[this.finde(a)] = this.finde(b); };

  /* ---------- Strecken: Leitungen, Bauteile und Plätze haben die Enden a und b ---------- */
  function mitte(s) { return [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2]; }
  function senkrecht(s) { return s.a[0] === s.b[0]; }
  function schraeg(s) { return s.a[0] !== s.b[0] && s.a[1] !== s.b[1]; }
  function parallel(s, t) { return (s.b[0] - s.a[0]) * (t.b[1] - t.a[1]) === (s.b[1] - s.a[1]) * (t.b[0] - t.a[0]); }
  /* Enden der Reihe nach: links vor rechts, in derselben Spalte oben vor unten */
  function geordnet(s) { return s.a[0] < s.b[0] || (s.a[0] === s.b[0] && s.a[1] <= s.b[1]) ? [s.a, s.b] : [s.b, s.a]; }

  function anschluesse(el) { return el.c ? [el.a, el.b, el.c] : [el.a, el.b]; }
  function endetBei(el, p) { return anschluesse(el).some(function (q) { return gleich(q, p); }); }
  /* Zu welchem Anschluss gehört eine Messspitze bei p, die auf einem Anschlussdraht des Bauteils sitzt? Ergebnis: 'a',
     'b', 'c' oder null. Ganz am Ende des Drahts gehört sie zum Rasterpunkt und nicht zu diesem Bauteil. */
  function drahtBei(el, p) {
    if (endetBei(el, p)) return null;
    if (aufStrecke(p, el.a, el.b)) return abstand(p, el.a) <= abstand(p, el.b) ? 'a' : 'b';
    return el.c && aufStrecke(p, el.c, mitte(el)) ? 'c' : null;
  }

  /* Leeres Steckfeld: Rasterpunkte im Abstand von sechs Einheiten, dazwischen die Plätze für Bauteile und Leitungen.
     mitSchraegen: Dazu bekommt jedes Kästchen einen schrägen Platz. Zusammen bilden sie Rauten für Brückenschaltungen,
     zum Beispiel um den Rasterpunkt in Spalte 2, Zeile 1 (gezählt ab 0). */
  var TEILUNG = 6, RAND = 4;
  function steckfeld(spalten, zeilen, mitSchraegen) {
    var plaetze = [];
    function ort(s, z) { return [RAND + TEILUNG * s, RAND + TEILUNG * z]; }
    for (var z = 0; z < zeilen; z++) {
      for (var s = 0; s < spalten; s++) {
        if (s) plaetze.push({ a: ort(s - 1, z), b: ort(s, z) });
        if (z) plaetze.push({ a: ort(s, z - 1), b: ort(s, z) });
        if (s && z && mitSchraegen) plaetze.push((s + z) % 2 ? { a: ort(s - 1, z), b: ort(s, z - 1) } : { a: ort(s - 1, z - 1), b: ort(s, z) });
      }
    }
    return {
      breite: 2 * RAND + TEILUNG * (spalten - 1) + 2, hoehe: 2 * RAND + TEILUNG * (zeilen - 1),
      feld: mitSchraegen ? [spalten, zeilen, 'schraeg'] : [spalten, zeilen], plaetze: plaetze, elemente: []
    };
  }

  /* feld: Zahl der Rasterpunkte [Spalten, Zeilen] des Steckfelds, dahinter 'schraeg', wenn es schräge Plätze gibt.
     null bei fertig gezeichneten Schaltungen */
  function Schaltung(plan) {
    this.titel = plan.titel || '';
    this.breite = plan.breite || 34;
    this.hoehe = plan.hoehe || 20;
    this.feld = plan.feld || null;
    this.plaetze = (plan.plaetze || []).map(function (p) { return { a: p.a.slice(), b: p.b.slice() }; });
    this.elemente = [];
    this.gates = {}; /* letzte Spannung am Gate jedes MOSFET, siehe freieGates() */
    (plan.elemente || []).forEach(function (vorlage) {
      if (!SIM.bauteile.hasOwnProperty(vorlage.typ)) throw new Error('Das Bauteil „' + vorlage.typ + '“ gibt es nicht.');
      var el = Object.assign({}, vorlage, { a: vorlage.a.slice(), b: vorlage.b.slice() });
      if (el.c) el.c = el.c.slice();
      else if (SIM.istTransistor(el)) throw new Error('Beim Transistor ' + el.id + ' fehlt der dritte Anschluss c.');
      if (!el.id) el.id = this.neueKennung(el.typ);
      this.elemente.push(el);
    }, this);
  }

  Schaltung.prototype.finde = function (id) {
    return this.elemente.filter(function (el) { return el.id === id; })[0] || null;
  };

  Schaltung.prototype.vomTyp = function (typ) {
    return this.elemente.filter(function (el) { return el.typ === typ; });
  };
  Schaltung.prototype.quellen = function () { return this.vomTyp('quelle').concat(this.vomTyp('wechselquelle'), this.vomTyp('pwm')); };

  Schaltung.prototype.neueKennung = function (typ) {
    var kenn = SIM.bauteile[typ].kenn, nr = 1;
    while (this.finde(kenn + nr)) nr++;
    return kenn + nr;
  };

  /* Neues Bauteil. Quellen zeigen mit Plus nach oben bzw. links, Schalter senkrecht wie in der Norm.
     Messgeräte an Messleitungen behalten die Reihenfolge, in der die Messspitzen gesetzt wurden, Transistoren (mit c) ihre Lage. */
  Schaltung.prototype.fuegeEin = function (typ, a, b, eigenschaften) {
    var vorn = a, hinten = b, g = geordnet({ a: a, b: b });
    if (!(eigenschaften && (eigenschaften.kanal || eigenschaften.c)) && !SIM.bauteile[typ].tastkopf) {
      var andersherum = typ === 'schalter' && a[0] === b[0];
      vorn = g[andersherum ? 1 : 0]; hinten = g[andersherum ? 0 : 1];
    }
    var el = Object.assign({ typ: typ, id: this.neueKennung(typ), a: vorn.slice(), b: hinten.slice(), eigen: true },
      SIM.bauteile[typ].vorgabe, eigenschaften || {});
    this.elemente.push(el);
    return el;
  };

  Schaltung.prototype.legeLeitung = function (a, b, eigen) {
    this.elemente.push({ typ: 'leitung', id: this.neueKennung('leitung'), a: a.slice(), b: b.slice(), eigen: eigen });
  };

  Schaltung.prototype.entferne = function (id) {
    var el = this.finde(id);
    if (!el) return;
    this.elemente.splice(this.elemente.indexOf(el), 1);
    if (el.inLeitung) {
      this.legeLeitung(el.a, el.b, el.inLeitung === 'eigen');
      this.verschmelzeLeitungen();
    }
  };

  /* ---------- Plätze ---------- */
  /* Steckfeld auf diese Zahl von Rasterpunkten bringen, die Bauteile bleiben, wo sie sind */
  Schaltung.prototype.setzeFeld = function (spalten, zeilen, mitSchraegen) {
    var neu = steckfeld(spalten, zeilen, mitSchraegen);
    this.breite = neu.breite; this.hoehe = neu.hoehe; this.feld = neu.feld; this.plaetze = neu.plaetze;
  };

  /* Bauteil oder Leitung auf einem Platz oder Leitungsstück, null wenn dort nichts liegt. Was quer darüber geht, zählt nicht.
     Ein Transistor belegt alle Plätze, die an seiner Mitte enden, auch den ohne Anschlussdraht. */
  Schaltung.prototype.aufPlatz = function (platz) {
    var m = mitte(platz);
    return this.elemente.filter(function (el) {
      if (el.c) { var k = mitte(el); return gleich(platz.a, k) || gleich(platz.b, k); }
      return !SIM.anMessleitung(el) && parallel(el, platz) && aufStrecke(m, el.a, el.b);
    })[0] || null;
  };

  /* Platz, dessen Mitte dem Punkt p am nächsten liegt, höchstens "weit" Einheiten entfernt. Schräge Plätze muss man
     genauer treffen, denn meistens ist ein gerader gemeint. */
  Schaltung.prototype.platzBei = function (p, weit, passt) {
    var bester = null, kleinster = weit;
    this.plaetze.forEach(function (platz) {
      var d = laenge(mitte(platz), p) * (schraeg(platz) ? 1.5 : 1);
      if (d < kleinster && (!passt || passt(platz))) { kleinster = d; bester = platz; }
    });
    return bester;
  };

  /* Die Leitung auf diesem Platz wegnehmen. Geht sie über mehrere Plätze, bleibt der Rest liegen. */
  Schaltung.prototype.nimmLeitung = function (leitung, platz) {
    var l = geordnet(leitung), p = geordnet(platz);
    this.elemente.splice(this.elemente.indexOf(leitung), 1);
    if (!gleich(l[0], p[0])) this.legeLeitung(l[0], p[0], leitung.eigen);
    if (!gleich(p[1], l[1])) this.legeLeitung(p[1], l[1], leitung.eigen);
  };

  /* Neues Bauteil auf einen Platz oder ein Leitungsstück setzen. Liegt dort eine Leitung, wird sie aufgetrennt.
     Beim Strommesser kommt sie wieder, sobald er entfernt wird. Bei Transistoren ist platz die Lage { a, b, c } aus stelleBei(). */
  Schaltung.prototype.setzeAuf = function (platz, typ, eigenschaften) {
    var mehr = Object.assign({}, eigenschaften), dort;
    if (platz.c) {
      this.raeumeDraehte(platz, null);
      mehr.c = platz.c.slice();
      return this.fuegeEin(typ, platz.a, platz.b, mehr);
    }
    dort = this.aufPlatz(platz);
    if (dort) {
      this.nimmLeitung(dort, platz);
      if (typ === 'strommesser') mehr.inLeitung = dort.eigen ? 'eigen' : 'fest';
    }
    return this.fuegeEin(typ, platz.a, platz.b, mehr);
  };

  /* Stelle für eine Messspitze am Anschluss 'a', 'b' oder 'c' eines Bauteils. Auf dem Steckfeld liegt sie dicht am
     Schaltzeichen, sonst verliefen die Messleitungen auf den Leitungen. Neben einem Transistor steht seine
     Beschriftung, dort rückt sie an den Rand. */
  Schaltung.prototype.messpunkt = function (el, ende) {
    var von = el[ende], nach = el.c ? mitte(el) : el[ende === 'a' ? 'b' : 'a'], ein = !this.feld ? 0 : el.c ? 1.25 : schraeg(el) ? 1 : Math.max(0, abstand(von, nach) / 2 - 1.75);
    return [von[0] + Math.sign(nach[0] - von[0]) * ein, von[1] + Math.sign(nach[1] - von[1]) * ein];
  };

  /* ---------- Transistoren auf dem Steckfeld ----------
     Die Mitte liegt auf einem Rasterpunkt, die drei Anschlussdrähte reichen bis zu den Nachbarpunkten. */
  Schaltung.prototype.rasterpunkte = function () {
    var punkte = [], f = this.feld || [0, 0];
    for (var z = 0; z < f[1]; z++) for (var s = 0; s < f[0]; s++) punkte.push([RAND + TEILUNG * s, RAND + TEILUNG * z]);
    return punkte;
  };

  /* Passt ein Transistor so auf das Steckfeld? Seine Drähte dürfen eigene Leitungen ersetzen, sonst muss an seiner Mitte
     alles frei sein. el: Dieses Bauteil zählt dabei nicht mit, es zieht gerade um. */
  Schaltung.prototype.passtTransistor = function (lage, el) {
    var m = mitte(lage), self = this, draehte = 0;
    return this.plaetze.every(function (p) {
      var ende = gleich(p.a, m) ? p.b : gleich(p.b, m) ? p.a : null, dort = ende && self.aufPlatz(p), draht = !!ende && endetBei(lage, ende);
      if (draht) draehte++;
      return !dort || dort === el || (draht && dort.typ === 'leitung' && !!dort.eigen);
    }) && draehte === 3;
  };

  /* Lage des Transistors el, wenn seine Mitte am Rasterpunkt m liegt: so wie jetzt, sonst mit der Basis auf der anderen
     Seite, sonst null */
  Schaltung.prototype.lageUm = function (el, m) {
    var v = mitte(el), self = this;
    function ort(p, sinn) { return [m[0] + sinn * (p[0] - v[0]), m[1] + sinn * (p[1] - v[1])]; }
    return [1, -1].map(function (sinn) { return { a: ort(el.a, 1), b: ort(el.b, 1), c: ort(el.c, sinn) }; })
      .filter(function (lage) { return self.passtTransistor(lage, el); })[0] || null;
  };

  /* Lage am nächsten Rasterpunkt bei p, an dem der Transistor Platz hat, höchstens "weit" Einheiten entfernt, sonst null */
  Schaltung.prototype.stelleBei = function (p, weit, el) {
    var beste = null, kleinster = weit, self = this;
    this.rasterpunkte().forEach(function (m) {
      var d = laenge(m, p), lage = d < kleinster ? self.lageUm(el, m) : null;
      if (lage) { kleinster = d; beste = lage; }
    });
    return beste;
  };

  /* Lage nach dem Drehen um 90° (geht das nicht, um 180° oder 270°) oder nach dem Spiegeln, dabei wechselt die Basis die
     Seite. null, wenn dafür kein Platz ist */
  Schaltung.prototype.gewendet = function (el, spiegeln) {
    var m = mitte(el), self = this;
    function um(p, viertel) {
      var x = p[0] - m[0], y = p[1] - m[1], t;
      for (; viertel > 0; viertel--) { t = x; x = -y; y = t; }
      return [m[0] + x, m[1] + y];
    }
    var lagen = spiegeln ? [{ a: el.a, b: el.b, c: um(el.c, 2) }] : [1, 2, 3].map(function (n) { return { a: um(el.a, n), b: um(el.b, n), c: um(el.c, n) }; });
    return lagen.filter(function (lage) { return self.passtTransistor(lage, el); })[0] || null;
  };

  /* Leitungen wegnehmen, auf denen die Drähte eines Transistors liegen werden */
  Schaltung.prototype.raeumeDraehte = function (lage, el) {
    var m = mitte(lage), self = this;
    anschluesse(lage).forEach(function (p) {
      var platz = { a: m, b: p }, dort = self.aufPlatz(platz);
      if (dort && dort !== el) self.nimmLeitung(dort, platz);
    });
  };

  /* Anschlüsse eines Bauteils, wenn es auf diesem Platz liegt. Die Richtung bleibt: Was links war, kommt beim
     Drehen nach oben. Senkrechte Schalter stehen andersherum, wie in der Norm. */
  Schaltung.prototype.lageAuf = function (el, platz) {
    if (platz.c) return { a: platz.a.slice(), b: platz.b.slice(), c: platz.c.slice() };
    var g = geordnet(platz), vorn = geordnet(el)[0] === el.a;
    if (el.typ === 'schalter' && senkrecht(el) !== senkrecht(platz)) vorn = !vorn;
    return { a: g[vorn ? 0 : 1].slice(), b: g[vorn ? 1 : 0].slice() };
  };

  /* Darf ein Bauteil dieses Typs auf den Platz? Eigene Leitungen machen Platz, ein Strommesser passt in jede Leitung.
     Schräg liegen nur Bauteile, die man in einer Brückenschaltung braucht. */
  Schaltung.prototype.passtAuf = function (typ, platz) {
    var dort = this.aufPlatz(platz);
    if (schraeg(platz) && !SIM.bauteile[typ].schraeg && !(dort && typ === 'strommesser')) return false;
    return !dort || (dort.typ === 'leitung' && (dort.eigen || typ === 'strommesser'));
  };

  /* Bauteil auf einen anderen Platz setzen. Messleitungen an seinen Anschlüssen wandern mit.
     Ergebnis: diese Messgeräte oder null, wenn der Platz belegt ist */
  Schaltung.prototype.verschiebe = function (id, platz) {
    var el = this.finde(id), dort = platz.c ? null : this.aufPlatz(platz);
    if (!el || !(platz.c ? this.passtTransistor(platz, el) : this.passtAuf(el.typ, platz))) return null;
    var alt = { a: el.a, b: el.b, c: el.c }, neu = this.lageAuf(el, platz);
    if (platz.c) this.raeumeDraehte(platz, el);
    if (dort) this.nimmLeitung(dort, platz);
    Object.assign(el, neu);
    if (el.inLeitung) {
      this.legeLeitung(alt.a, alt.b, el.inLeitung === 'eigen');
      delete el.inLeitung;
      this.verschmelzeLeitungen();
    }
    if (dort && el.typ === 'strommesser') el.inLeitung = dort.eigen ? 'eigen' : 'fest';
    var self = this;
    return this.elemente.filter(function (m) {
      if (!SIM.anMessleitung(m)) return false;
      return ['a', 'b'].filter(function (ende) {
        var draht = drahtBei(alt, m[ende]);
        if (draht) m[ende] = self.messpunkt(el, draht);
        return draht;
      }).length > 0;
    });
  };

  /* ---------- Kreuzungen auf dem Steckfeld ----------
     Leitungen, die am Rasterpunkt enden, sind verbunden. Eine Leitung über mehrere Plätze ist an den
     Rasterpunkten dazwischen nicht angeschlossen, so kreuzen sich zwei Leitungen ohne Verbindung. */
  /* Treffen sich am Punkt p genau vier gerade Leitungsstücke? Ergebnis: null, 'verbunden' oder 'getrennt' */
  Schaltung.prototype.kreuzung = function (p) {
    var arme = [0, 0], enden = 0, nurLeitungen = true;
    this.elemente.forEach(function (el) {
      var ende = endetBei(el, p);
      if (SIM.anMessleitung(el) || (!ende && !aufStrecke(p, el.a, el.b))) return;
      if (el.typ !== 'leitung' || !el.eigen || schraeg(el)) { nurLeitungen = false; return; }
      arme[senkrecht(el) ? 1 : 0] += ende ? 1 : 2;
      if (ende) enden++;
    });
    return nurLeitungen && arme[0] === 2 && arme[1] === 2 ? (enden ? 'verbunden' : 'getrennt') : null;
  };

  /* Zwischen verbunden und getrennt umschalten. Ergebnis: der neue Zustand oder null */
  Schaltung.prototype.schalteKreuzung = function (p) {
    var art = this.kreuzung(p), self = this;
    if (!art) return null;
    [0, 1].forEach(function (achse) {
      var ls = self.vomTyp('leitung').filter(function (l) { return (senkrecht(l) ? 1 : 0) === achse && aufStrecke(p, l.a, l.b); });
      if (art === 'getrennt') {
        var g = geordnet(ls[0]);
        self.legeLeitung(p, g[1], true);
        ls[0].a = g[0]; ls[0].b = p.slice();
      } else if (ls.length === 2) {
        var enden = [ls[0].a, ls[0].b, ls[1].a, ls[1].b].sort(function (q, r) { return q[achse] - r[achse]; });
        ls[0].a = enden[0]; ls[0].b = enden[3];
        self.elemente.splice(self.elemente.indexOf(ls[1]), 1);
      }
    });
    return art === 'getrennt' ? 'verbunden' : 'getrennt';
  };

  /* Zwei Leitungen in gleicher Richtung, zwischen denen nichts angeschlossen ist, werden wieder eine */
  Schaltung.prototype.verschmelzeLeitungen = function () {
    if (this.feld) return;
    var self = this, weiter = true;
    function verbinde(l1, l2) {
      var ends = [[l1.a, l1.b, l2.a, l2.b], [l1.a, l1.b, l2.b, l2.a], [l1.b, l1.a, l2.a, l2.b], [l1.b, l1.a, l2.b, l2.a]];
      return ends.some(function (e) {
        var mitte = e[0], aussen1 = e[1], aussen2 = e[3];
        if (!gleich(mitte, e[2]) || !aufStrecke(mitte, aussen1, aussen2)) return false;
        var belegt = self.elemente.some(function (el) {
          if (el === l1 || el === l2) return false;
          return endetBei(el, mitte) || (el.typ === 'leitung' && aufStrecke(mitte, el.a, el.b));
        });
        if (belegt) return false;
        l1.a = aussen1.slice(); l1.b = aussen2.slice();
        self.elemente.splice(self.elemente.indexOf(l2), 1);
        return true;
      });
    }
    while (weiter) {
      weiter = false;
      var ls = this.vomTyp('leitung');
      for (var i = 0; i < ls.length && !weiter; i++) {
        for (var k = i + 1; k < ls.length && !weiter; k++) weiter = verbinde(ls[i], ls[k]);
      }
    }
  };

  /* Punkte einer Leitung, an denen etwas angeschlossen ist, der Reihe nach */
  Schaltung.prototype.punkteAuf = function (leitung) {
    var gefunden = {};
    this.elemente.forEach(function (el) {
      anschluesse(el).forEach(function (p) { if (aufStrecke(p, leitung.a, leitung.b)) gefunden[schluessel(p)] = p; });
    });
    return Object.keys(gefunden).map(function (k) { return gefunden[k]; })
      .sort(function (p, q) { return abstand(p, leitung.a) - abstand(q, leitung.a); });
  };

  /* Leitung, die am Punkt p vorbeigeht, höchstens "weit" Einheiten entfernt */
  Schaltung.prototype.leitungBei = function (p, weit) {
    var beste = null, kleinster = weit;
    this.vomTyp('leitung').forEach(function (l) {
      var achse = senkrecht(l) ? 1 : 0, g = geordnet(l), d = Math.abs(p[1 - achse] - l.a[1 - achse]);
      if (d < kleinster && p[achse] >= g[0][achse] && p[achse] <= g[1][achse]) { kleinster = d; beste = l; }
    });
    return beste;
  };

  /* Stück der Leitung l, das ein Strommesser bei p braucht: ein Platz des Steckfelds, sonst vier Einheiten zwischen
     zwei Anschlüssen. Ergebnis: { a, b } oder null, wenn es zu eng ist */
  Schaltung.prototype.stueckBei = function (l, p) {
    if (this.feld) return this.platzBei(p, 8, function (x) { return aufStrecke(mitte(x), l.a, l.b); });
    var waagrecht = !senkrecht(l), achse = waagrecht ? 0 : 1;
    var punkte = this.punkteAuf(l), von = null, bis = null;
    for (var k = 1; k < punkte.length; k++) {
      var x1 = punkte[k - 1][achse], x2 = punkte[k][achse];
      if (p[achse] >= Math.min(x1, x2) && p[achse] <= Math.max(x1, x2)) {
        von = Math.min(x1, x2); bis = Math.max(x1, x2); break;
      }
    }
    if (von === null || bis - von < 2) return null;
    var lang = Math.min(4, bis - von), start = Math.max(von, Math.min(bis - lang, Math.round(p[achse] - lang / 2)));
    function stelle(w) { return waagrecht ? [w, l.a[1]] : [l.a[0], w]; }
    return { a: stelle(start), b: stelle(start + lang) };
  };

  /* Strommesser in einer fertig gezeichneten Schaltung an ein anderes Leitungsstück setzen. Ergebnis: das neue Bauteil */
  Schaltung.prototype.versetze = function (id, stueck) {
    var alt = this.finde(id);
    this.entferne(id);
    return this.setzeAuf(stueck, alt.typ, { id: id, messart: alt.messart });
  };

  Schaltung.prototype.umpolen = function (id) {
    var el = this.finde(id);
    if (el) { var a = el.a; el.a = el.b; el.b = a; }
  };

  /* Eine Messspitze auf dem Anschlussdraht eines Bauteils gehört zu dessen näherem Anschluss */
  Schaltung.prototype.anschluss = function (p) {
    var ziel = p;
    this.elemente.forEach(function (el) {
      var draht = el.typ === 'leitung' || SIM.anMessleitung(el) ? null : drahtBei(el, p);
      if (draht) ziel = el[draht];
    });
    return ziel;
  };
  Schaltung.prototype.enden = function (el) { return SIM.anMessleitung(el) ? [this.anschluss(el.a), this.anschluss(el.b)] : anschluesse(el); };

  /* ---------- Rechnen ---------- */
  /* Ein Gate, zu dem keine leitende Verbindung führt, behält seine Ladung und damit seine Spannung. Der MOSFET bleibt
     also, wie er war, auch wenn die Leitung zum Gate unterbrochen wird. Ein offener Schalter zählt nicht als
     Verbindung, ein Spannungsmesser schon, denn über ihn entlädt sich ein echtes Gate in kurzer Zeit.
     Ergebnis: Kennzeichen dieser MOSFETs */
  Schaltung.prototype.freieGates = function (netz) {
    var leitend = new Gruppen(), gates = this.gates;
    netz.elemente.forEach(function (e) {
      e.knoten.forEach(leitend.neu, leitend);
      if (e.art === 'C' || (e.art === 'R' && e.wert > 1e8)) return;
      leitend.vereine(e.knoten[0], e.knoten[e.knoten.length - 1]);
      if (e.art === 'Q') leitend.vereine(e.knoten[0], e.knoten[1]);
    });
    return netz.elemente.filter(function (e) {
      if (e.art !== 'M' || leitend.finde(e.knoten[1]) === leitend.finde(e.knoten[2])) return false;
      e.halt = gates[e.id] || 0;
      return true;
    }).map(function (e) { return e.id; });
  };

  /* Ergebnis: status, meldungen, u und i je Bauteil, stuecke (Leitungsstücke mit Strom).
     Mit Wechselspannung gelten u und i für den Augenblick zeit.k, verlauf enthält die ganze Periode.
     Mittelwert, Effektivwert usw. liefert in beiden Fällen kennwert().
     Ein Transistor hat zwei Einträge: Q1 für Kollektor – Emitter, Q1.B für Basis – Emitter, siehe SIM.steuerzweig(). */
  Schaltung.prototype.analysiere = function (einstellungen) {
    var self = this, B = SIM.bauteile;
    var leitungen = this.vomTyp('leitung');
    var teile = this.elemente.filter(function (el) { return el.typ !== 'leitung'; });
    var quellen = this.quellen();

    /* 1. Knoten: alles, was über Leitungen verbunden ist */
    var gruppen = new Gruppen(), enden = {};
    this.elemente.forEach(function (el) {
      self.enden(el).forEach(function (p) { gruppen.neu(schluessel(p)); enden[schluessel(p)] = p; });
    });
    var punkte = Object.keys(enden);
    leitungen.forEach(function (l) {
      punkte.forEach(function (k) { if (aufStrecke(enden[k], l.a, l.b)) gruppen.vereine(k, schluessel(l.a)); });
    });

    var namen = {}, nr = 0;
    function wurzel(p) { return gruppen.finde(schluessel(p)); }
    function knoten(p) { var w = wurzel(p); return namen[w] || (namen[w] = String(nr++)); }

    /* Jede für sich stehende Schaltung hat ihre eigene Masse, den zweiten Anschluss ihrer ersten Quelle */
    var reihe = quellen.concat(teile.filter(function (el) { return quellen.indexOf(el) < 0; })), inseln = new Gruppen(), fertig = {}, masse = {};
    reihe.forEach(function (el) {
      var w = self.enden(el).map(wurzel);
      w.forEach(function (x) { inseln.neu(x); inseln.vereine(w[0], x); });
    });
    reihe.forEach(function (el) {
      var p = self.enden(el)[1], insel = inseln.finde(wurzel(p));
      if (!fertig[insel]) { fertig[insel] = true; masse[knoten(p)] = true; }
    });

    /* 2. Netzliste, die Quellen zuerst. Darin heißt jede Masse 0. Das ändert nichts, denn eine einzige Verbindung
          zwischen zwei Schaltungen führt keinen Strom. In erg.knoten bleiben die Schaltungen getrennt. */
    var netz = { elemente: [] }, zweige = [];
    reihe.forEach(function (el) {
      var e = B[el.typ].ersatz(el), k = self.enden(el).map(function (p) { var name = knoten(p); return masse[name] ? '0' : name; });
      /* Reihenfolge in Spice: Kollektor, Basis, Emitter bzw. Drain, Gate, Source. Ein defekter Transistor ist nur noch ein Widerstand. */
      netz.elemente.push(Object.assign(e, { knoten: el.c && e.art !== 'R' ? [k[0], k[2], k[1]] : [k[0], k[1]], id: el.id }));
      zweige.push({ id: el.id, name: e.name, strom: 'i', von: k[0], nach: k[1] });
      if (el.c) zweige.push({ id: SIM.steuerzweig(el), name: e.name, strom: 'i2', von: k[2], nach: k[1] });
    });

    var erg = {
      netz: netz, loesung: null, status: 'ok', meldungen: [], u: {}, i: {}, knoten: {}, steuer: {}, stuecke: [],
      verbindungen: [], offen: [], zeit: null, verlauf: null, groesster: 0, modell: SIM.modell, freieGates: this.freieGates(netz)
    };
    reihe.forEach(function (el) {
      var k = self.enden(el).map(knoten);
      erg.knoten[el.id] = [k[0], k[1]];
      if (el.c) { erg.steuer[el.id] = SIM.steuerzweig(el); erg.knoten[erg.steuer[el.id]] = [k[2], k[1]]; }
    });
    erg.knotenVon = function (p) { return knoten(self.anschluss(p)); };

    /* 3. Rechnen und Fehlerfälle erkennen */
    this.pruefeUndRechne(erg, quellen, einstellungen);
    var l = erg.status === 'ok' ? erg.loesung : null, leer = l && l.T ? new Float64Array(l.n) : 0;
    if (l && l.T) { erg.zeit = { T: l.T, f: 1 / l.T, n: l.n, k: 0 }; erg.verlauf = { u: {}, i: {} }; }
    zweige.forEach(function (z) {
      /* An einer Basis, an der sonst nichts hängt, steht bei einem defekten Transistor kein Knoten in der Netzliste */
      var i = l && l[z.strom][z.name] || leer, p = l && l.u[z.von] || leer, q = l && l.u[z.nach] || leer;
      if (!erg.zeit) { erg.i[z.id] = i; erg.u[z.id] = p - q; return; }
      erg.verlauf.i[z.id] = i;
      erg.verlauf.u[z.id] = p.map(function (w, k) { return w - q[k]; });
      erg.groesster = i.reduce(function (m, w) { return Math.max(m, Math.abs(w)); }, erg.groesster);
    });
    if (l) netz.elemente.forEach(function (e) {
      if (e.art === 'M' && e.halt === undefined) self.gates[e.id] = erg.zeit ? erg.verlauf.u[erg.steuer[e.id]][0] : erg.u[erg.steuer[e.id]];
    });
    ergaenzeKennwerte(erg);
    if (erg.status === 'ok') this.sammleHinweise(erg);

    /* 4. Leitungsstücke, nach zusammenhängenden Leitungsnetzen geordnet */
    var netze = {};
    leitungen.forEach(function (lt) {
      var p = self.punkteAuf(lt), g = gruppen.finde(schluessel(lt.a));
      for (var k = 1; k < p.length; k++) {
        var s = { id: lt.id, von: p[k - 1], nach: p[k], i: 0 };
        erg.stuecke.push(s);
        (netze[g] = netze[g] || []).push(s);
      }
    });
    /* Wo welcher Strom in ein Bauteil hinein- und wo er herausfließt. Beim Transistor fließen beide am Emitter heraus. */
    var wege = [];
    teile.forEach(function (el) {
      var p = self.enden(el).map(schluessel);
      wege.push({ id: el.id, p: [p[0], p[1]] });
      if (el.c) wege.push({ id: erg.steuer[el.id], p: [p[2], p[1]] });
    });

    /* Augenblick einstellen (nur bei Wechselspannung) und die Ströme der Leitungsstücke neu verteilen */
    erg.setzeZeit = function (k) {
      if (erg.zeit) {
        erg.zeit.k = ((Math.round(k) % erg.zeit.n) + erg.zeit.n) % erg.zeit.n;
        wege.forEach(function (a) { erg.i[a.id] = erg.verlauf.i[a.id][erg.zeit.k]; erg.u[a.id] = erg.verlauf.u[a.id][erg.zeit.k]; });
      }
      verteileStroeme(erg, netze, wege);
    };
    erg.setzeZeit(erg.zeit ? erg.zeit.n / 4 : 0);
    if (!erg.zeit) erg.groesster = erg.stuecke.reduce(function (m, s) { return Math.max(m, Math.abs(s.i)); }, 0);

    /* 5. Verbindungspunkte und offene Enden */
    punkte.forEach(function (k) {
      var p = enden[k], zahl = 0, nurMesser = true;
      self.elemente.forEach(function (el) {
        if (endetBei(el, p)) { if (!SIM.anMessleitung(el)) { zahl++; nurMesser = false; } }
        else if (el.typ === 'leitung' && aufStrecke(p, el.a, el.b)) { zahl += 2; nurMesser = false; }
      });
      if (zahl >= 3) erg.verbindungen.push(p);
      if (zahl === 1 && !nurMesser) erg.offen.push(p);
    });

    /* 6. Knoten, bei denen Strommesser und geschlossene Schalter als Verbindung gelten.
          Die Aufträge prüfen damit, was in Reihe oder parallel liegt. */
    var ideal = new Gruppen();
    Object.keys(erg.knoten).forEach(function (id) { erg.knoten[id].forEach(ideal.neu, ideal); });
    teile.forEach(function (el) {
      if (el.typ === 'strommesser' || (el.typ === 'schalter' && el.zu)) ideal.vereine(erg.knoten[el.id][0], erg.knoten[el.id][1]);
    });
    erg.ideal = function (id) {
      var k = erg.knoten[id];
      return k ? [ideal.finde(k[0]), ideal.finde(k[1])] : null;
    };
    return erg;
  };

  /* Ströme in den Leitungsstücken: Kirchhoff in jedem Leitungsnetz, gleicher Leitungsquerschnitt */
  function verteileStroeme(erg, netze, wege) {
    var zufluss = {};
    wege.forEach(function (a) {
      var i = erg.i[a.id] || 0;
      zufluss[a.p[0]] = (zufluss[a.p[0]] || 0) - i;
      zufluss[a.p[1]] = (zufluss[a.p[1]] || 0) + i;
    });
    Object.keys(netze).forEach(function (g) {
      var stuecke = netze[g], nummer = {}, liste = [];
      stuecke.forEach(function (s) {
        [s.von, s.nach].forEach(function (p) {
          var k = schluessel(p);
          if (!(k in nummer)) { nummer[k] = liste.length; liste.push(k); }
        });
      });
      var n = liste.length - 1, A = [], b = [];
      for (var z = 0; z < n; z++) { A.push(new Array(n).fill(0)); b.push(zufluss[liste[z]] || 0); }
      stuecke.forEach(function (s) {
        var i = nummer[schluessel(s.von)], j = nummer[schluessel(s.nach)], g1 = 1 / laenge(s.von, s.nach);
        if (i < n) A[i][i] += g1;
        if (j < n) A[j][j] += g1;
        if (i < n && j < n) { A[i][j] -= g1; A[j][i] -= g1; }
      });
      var v = n > 0 ? SIM.kern.loeseGleichungen(A, b) : [];
      if (!v) return;
      v.push(0);
      stuecke.forEach(function (s) {
        s.i = (v[nummer[schluessel(s.von)]] - v[nummer[schluessel(s.nach)]]) / laenge(s.von, s.nach);
      });
    });
  }

  /* kennwert('u' oder 'i', Bauteil, art) mit art = mittel, eff (Effektivwert), max, min, scheitel (größter Betrag, mit
     seinem Vorzeichen), amplitude (des Wechselanteils, halber Abstand von max und min).
     leistung(Bauteil): mittlere Leistung, beim Transistor zusammen mit der Leistung, die in die Basis geht */
  function ergaenzeKennwerte(erg) {
    var speicher = {};
    erg.kennwert = function (groesse, id, art) {
      if (!erg.zeit) {
        var x = erg[groesse][id] || 0;
        return art === 'eff' ? Math.abs(x) : art === 'amplitude' ? 0 : x;
      }
      var k = groesse + ' ' + id, w = speicher[k], reihe = erg.verlauf[groesse][id];
      if (!reihe) return 0;
      if (!w) {
        var summe = 0, quadrat = 0, max = -Infinity, min = Infinity;
        reihe.forEach(function (y) { summe += y; quadrat += y * y; max = Math.max(max, y); min = Math.min(min, y); });
        w = speicher[k] = {
          mittel: summe / reihe.length, eff: Math.sqrt(quadrat / reihe.length), max: max, min: min,
          scheitel: max >= -0.999 * min ? max : min, amplitude: (max - min) / 2
        };
      }
      return w[art];
    };
    function mittlere(id) {
      if (!erg.zeit) return (erg.u[id] || 0) * (erg.i[id] || 0);
      var u = erg.verlauf.u[id], i = erg.verlauf.i[id];
      return u ? u.reduce(function (s, w, k) { return s + w * i[k]; }, 0) / u.length : 0;
    }
    erg.leistung = function (id) { return mittlere(id) + (erg.steuer[id] ? mittlere(erg.steuer[id]) : 0); };
  }

  Schaltung.prototype.pruefeUndRechne = function (erg, quellen, einstellungen) {
    var self = this, Z = SIM.zahlen;
    function aus(status, text, ids) {
      erg.status = status;
      erg.meldungen.push({ art: 'fehler', text: text, ids: ids });
    }
    if (!erg.netz.elemente.length) return;

    var kurz = quellen.filter(function (q) { return erg.knoten[q.id][0] === erg.knoten[q.id][1]; })[0];
    if (kurz) {
      aus('kurzschluss', 'Kurzschluss: ' + (kurz.typ === 'wechselquelle' ? 'Die beiden Anschlüsse' : 'Plus und Minus') + ' von ' + kurz.id + ' sind direkt mit einer Leitung verbunden. Die Quelle hat abgeschaltet.', [kurz.id]);
      return;
    }

    var wechsel = quellen.some(function (q) { return (q.typ === 'wechselquelle' && q.wert > 0) || q.typ === 'pwm'; });
    var l = wechsel ? SIM.kern.zeitverlauf(erg.netz, einstellungen) : SIM.kern.arbeitspunkt(erg.netz, einstellungen);
    erg.loesung = l;
    if (!l.ok) {
      if (l.grund === 'singulaer') {
        aus('fehler', 'Mehrere Spannungsquellen sind direkt miteinander verbunden. Das ist nicht zulässig.', quellen.map(function (q) { return q.id; }));
      } else if (l.grund === 'frequenz') {
        aus('fehler', 'Die Quellen haben Frequenzen, die nicht zusammenpassen.', []);
      } else {
        aus('fehler', 'Für diese Schaltung findet die Rechnung kein Ergebnis.', []);
      }
      return;
    }

    /* Effektivwert bzw. Scheitelwert, bei Gleichstrom ist beides derselbe Betrag */
    function eff(name, basis) { var i = l[basis ? 'i2' : 'i'][name]; return wechsel ? Math.sqrt(i.reduce(function (s, w) { return s + w * w; }, 0) / i.length) : Math.abs(i); }
    function spitze(name) { var i = l.i[name]; return wechsel ? i.reduce(function (m, w) { return Math.max(m, Math.abs(w)); }, 0) : Math.abs(i); }

    var ueber = quellen.filter(function (q) { return eff('V' + q.id) > (q.imax || SIM.modell.quelleMax) * 1.0005; })[0];
    if (!ueber) return;

    var grenze = ueber.imax || SIM.modell.quelleMax;
    var stark = erg.netz.elemente.filter(function (e) { return spitze(e.name) > (wechsel ? 40 : 100); }).map(function (e) { return self.finde(e.id); });
    function starke(pruefe) { return stark.filter(pruefe); }
    var last = starke(function (el) { return el.typ === 'widerstand' || el.typ === 'lampe'; }).length > 0;
    var messer = starke(function (el) { return el.typ === 'strommesser'; })[0];
    var schalter = starke(function (el) { return el.typ === 'schalter'; })[0];
    var dioden = starke(SIM.istDiode).map(function (el) { return el.id; }), transistoren = starke(SIM.istTransistor).map(function (el) { return el.id; });
    var elko = erg.netz.elemente.filter(function (e) { return e.art === 'C' && eff(e.name) > grenze * 0.7; })[0];
    var basis = erg.netz.elemente.filter(function (e) { return e.art === 'Q' && eff(e.name, true) > grenze * 0.7; })[0];
    var gepolt = quellen.every(function (q) { return q.typ !== 'wechselquelle'; });
    if (!last && transistoren.length) {
      aus('kurzschluss', 'Kurzschluss über ' + (transistoren.length > 1 ? 'die Transistoren ' : 'den Transistor ') + aufzaehlung(transistoren) + '. Nichts begrenzt den Strom, die Quelle hat abgeschaltet.', transistoren);
    } else if (!last && dioden.length) {
      aus('kurzschluss', 'Kurzschluss über ' + (dioden.length > 1 ? 'die Dioden ' : 'die Diode ') + aufzaehlung(dioden) + '. Nichts begrenzt den Strom, die Quelle hat abgeschaltet.', dioden);
    } else if (!last && messer) {
      aus('kurzschluss', 'Kurzschluss über den Strommesser ' + messer.id + '. Die Quelle hat abgeschaltet. Im echten Messgerät löst die Sicherung aus.', [messer.id]);
    } else if (!last && schalter) {
      aus('kurzschluss', 'Kurzschluss: Der geschlossene Schalter ' + schalter.id + ' verbindet ' + (gepolt ? 'Plus und Minus' : 'die beiden Anschlüsse der Quelle') + ' direkt. Die Quelle hat abgeschaltet.', [schalter.id]);
    } else if (basis) {
      aus('ueberlast', 'Überlast: Der Strom in die Basis von ' + basis.id + ' ist viel zu groß. Der Widerstand davor fehlt oder ist zu klein. Die Quelle hat abgeschaltet.', [basis.id]);
    } else if (elko) {
      aus('ueberlast', 'Überlast: Der Kondensator ' + elko.id + ' liegt an Wechselspannung und nimmt mehr als ' + Z.wert(grenze, 'A') + ' auf. Die Quelle hat abgeschaltet.', [elko.id]);
    } else {
      aus('ueberlast', 'Überlast: Die Schaltung braucht mehr als die ' + Z.wert(grenze, 'A') + ', die ' + ueber.id + ' liefern kann. Die Quelle hat abgeschaltet.', [ueber.id]);
    }
  };

  function aufzaehlung(ids) { return ids.length < 2 ? ids.join('') : ids.slice(0, -1).join(', ') + ' und ' + ids[ids.length - 1]; }

  Schaltung.prototype.sammleHinweise = function (erg) {
    var self = this, k = erg.knoten, Z = SIM.zahlen, wert = erg.kennwert;
    function hinweis(text, ids, labor) { erg.meldungen.push({ art: 'hinweis', text: text, ids: ids, labor: !!labor }); }
    function parallelZu(messer) {
      return self.elemente.filter(function (el) {
        if (['widerstand', 'lampe', 'schalter', 'kondensator'].indexOf(el.typ) < 0 && !SIM.istDiode(el) && !SIM.istTransistor(el)) return false;
        var m = k[messer.id], e = k[el.id];
        return (m[0] === e[0] && m[1] === e[1]) || (m[0] === e[1] && m[1] === e[0]);
      })[0];
    }

    this.vomTyp('strommesser').forEach(function (m) {
      if (k[m.id][0] === k[m.id][1]) {
        hinweis('Der Strommesser ' + m.id + ' ist mit einer Leitung überbrückt. Er zeigt deshalb nichts an.', [m.id]);
        return;
      }
      var el = parallelZu(m);
      if (el && el.typ !== 'schalter') hinweis('Der Strommesser ' + m.id + ' liegt parallel zu ' + el.id + '. Der Strom fließt an ' + el.id + ' vorbei.', [m.id, el.id]);
    });

    /* In Reihe liegt ein Spannungsmesser, wenn an einem seiner Knoten nur noch ein anderes
       Bauteil hängt und dieses Bauteil nicht parallel zu ihm liegt. */
    function alleKnoten(id) { return erg.steuer[id] ? k[id].concat(k[erg.steuer[id]]) : k[id]; }
    this.vomTyp('spannungsmesser').forEach(function (m) {
      if (wert('i', m.id, 'eff') < 1e-9) return;
      var inReihe = k[m.id].some(function (knoten, seite) {
        var andere = erg.netz.elemente.filter(function (e) {
          var typ = self.finde(e.id).typ;
          return alleKnoten(e.id).indexOf(knoten) >= 0 && typ !== 'spannungsmesser' && typ !== 'oszi';
        });
        return andere.length === 1 && alleKnoten(andere[0].id).indexOf(k[m.id][1 - seite]) < 0;
      });
      if (inReihe) hinweis('Der Spannungsmesser ' + m.id + ' liegt in Reihe. Er lässt fast keinen Strom durch.', [m.id]);
    });

    /* Grenzwerte. Ohne Stromfluss geht eine Lampe nicht kaputt, der Hinweis würde sonst auch eine
       versteckte Unterbrechung verraten. */
    this.elemente.forEach(function (el) {
      if (el.raus || el.defekt) return;
      if (el.typ === 'lampe' && wert('u', el.id, 'eff') > el.u * 1.15) hinweis('An der Lampe ' + el.id + ' liegt mehr als ihre Nennspannung. Eine echte Lampe geht dabei kaputt.', [el.id]);
      if (el.typ === 'kondensator' && wert('u', el.id, 'min') < -0.7) hinweis('Der Elko ' + el.id + ' ist falsch gepolt. Ein echter Elko kann dabei platzen.', [el.id]);
      if (SIM.istTransistor(el)) pruefeTransistor(el);
      if (!SIM.istDiode(el)) return;
      var m = SIM.modellVon(el), name = SIM.bauteile[el.typ].name + ' ' + el.id, sperr = -wert('u', el.id, 'min');
      if (m.pmax && erg.leistung(el.id) > m.pmax * 1.01) hinweis('In der ' + name + ' entsteht mehr Wärme, als sie verträgt (höchstens ' + Z.wert(m.pmax, 'W') + '). Eine echte Z-Diode geht dabei kaputt.', [el.id]);
      if (m.imax && wert('i', el.id, 'mittel') > m.imax * 1.01) hinweis('Durch die ' + name + ' fließt zu viel Strom. Eine echte ' + SIM.bauteile[el.typ].name + ' geht dabei kaputt.', [el.id]);
      if (m.usperr && sperr > m.usperr * 1.01) hinweis('An der ' + name + ' liegen mehr als ' + Z.wert(m.usperr, 'V') + ' in Sperrrichtung. Dafür ist sie nicht gebaut.', [el.id]);
    });

    /* Der wichtigste Hinweis genügt, meistens folgen die anderen daraus */
    function pruefeTransistor(el) {
      var m = SIM.modellVon(el), mos = m.VTO !== undefined, steuer = erg.steuer[el.id], sinn = m.art === 'pnp' || m.art === 'pmos' ? -1 : 1;
      var richtig = sinn * wert('u', steuer, sinn > 0 ? 'max' : 'min'), falsch = -sinn * wert('u', steuer, sinn > 0 ? 'min' : 'max'); /* größte Steuerspannung in beiden Richtungen */
      var strom = wert('i', el.id, 'eff'), sperr = Math.max(wert('u', el.id, 'max'), -wert('u', el.id, 'min'));
      function sagen(text) { hinweis(text + ' Ein echter ' + (mos ? 'MOSFET' : 'Transistor') + ' geht dabei kaputt.', [el.id]); }
      /* Die Basis verträgt je nach Typ etwa ein Drittel des größten Kollektorstroms */
      if (!mos && Math.abs(wert('i', steuer, 'scheitel')) > (m.imax || 1) / 3) sagen('Der Strom in die Basis von ' + el.id + ' ist viel zu groß. Der Widerstand davor fehlt oder ist zu klein.');
      else if (!mos && falsch > 5.5) sagen('Zwischen Basis und Emitter von ' + el.id + ' liegen mehr als 5 V in Sperrrichtung.');
      else if (m.ugmax && Math.max(richtig, falsch) > m.ugmax * 1.01) sagen('Zwischen Gate und Source von ' + el.id + ' liegen mehr als ' + Z.wert(m.ugmax, 'V') + '.');
      else if (m.imax && strom > m.imax * 1.01) sagen('Durch ' + el.id + ' fließt zu viel Strom, erlaubt sind höchstens ' + Z.wert(m.imax, 'A') + '.');
      else if (m.umax && sperr > m.umax * 1.01) sagen('An ' + el.id + ' liegen mehr als ' + Z.wert(m.umax, 'V') + '.');
      else if (m.pmax && Math.abs(erg.leistung(el.id)) > m.pmax * 1.01) hinweis(el.id + ' wird zu heiß: Ohne Kühlkörper verträgt er höchstens ' + Z.wert(m.pmax, 'W') + '.', [el.id]);
      /* Sonst wäre nicht zu verstehen, warum er leitet oder sperrt */
      if (erg.freieGates.indexOf(el.id) >= 0 && (sperr > 0.5 || strom > 1e-3)) hinweis('Das Gate von ' + el.id + ' ist nirgends angeschlossen. Es behält seine Ladung, deshalb bleibt der MOSFET im letzten Zustand.', [el.id]);
    }

    if (erg.loesung && erg.loesung.abweichung > 0.05 && !erg.loesung.eingeschwungen) hinweis('Diese Schaltung braucht sehr lange, bis sie eingeschwungen ist. Die angezeigten Werte sind nur ungefähr richtig.', []);

    var kanaele = this.vomTyp('oszi');
    if (kanaele.length === 2 && k[kanaele[0].id][1] !== k[kanaele[1].id][1]) {
      hinweis('Im Labor brauchst du für diese Messung einen Differenztastkopf. Die Masseklemmen beider Kanäle sind verbunden und würden hier einen Kurzschluss machen.', ['CH1', 'CH2'], true);
    }
  };

  SIM.Schaltung = Schaltung;
  SIM.steckfeld = steckfeld;
  SIM.raster = {
    schluessel: schluessel, punkt: punkt, gleich: gleich, abstand: abstand, laenge: laenge, seite: seite, aufStrecke: aufStrecke,
    mitte: mitte, senkrecht: senkrecht, schraeg: schraeg, anschluesse: anschluesse, Gruppen: Gruppen
  };
  /* Lage eines neuen Transistors um den Punkt [0, 0]: Basis links, der Anschluss an Plus oben */
  SIM.grundlage = function (typ) {
    var oben = SIM.bauteile[typ].emitterOben ? TEILUNG : -TEILUNG;
    return { a: [0, oben], b: [0, -oben], c: [-TEILUNG, 0] };
  };
})();
