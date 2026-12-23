/* Simulationskern nach dem Verfahren von Spice:
   Knotenpotenzialverfahren (MNA) mit Newton-Raphson-Iteration.

   arbeitspunkt()  Gleichstrom-Arbeitspunkt (.op), Kondensatoren sind dabei offen
   zeitverlauf()   eine Periode im eingeschwungenen Zustand (.tran), Integration nach Gear 2. Ordnung

   netz = { elemente: [ { name, art, knoten: [k1, k2], ... } ] }, Knoten '0' ist Masse
     R  wert                              V  wert (Gleichanteil), sinus: { amplitude, f, phase in Grad }
     C  wert                                 oder puls: { hoch, f, tast }, Rechteck zwischen wert und hoch, tast: Anteil mit hoch
     D  modell: { IS, N, RS, BV, IBV, NBV }, Knoten 1 ist die Anode
     Q  Bipolartransistor, Knoten: Kollektor, Basis, Emitter, modell: { art: 'npn' oder 'pnp', IS, BF, … }
     M  MOSFET, Knoten: Drain, Gate, Source, modell: { art: 'nmos' oder 'pmos', VTO, KP, … }
        halt: Spannung, die das Gate behält, wenn es nirgends angeschlossen ist
   Zählpfeil: Strom positiv vom ersten zum zweiten Knoten durch das Element, bei Transistoren in Kollektor bzw. Drain
   hinein. Den Strom in Basis bzw. Gate liefert i2. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};

  /* Einstellungen mit den Namen aus Spice */
  var STANDARD = {
    reltol: 1e-3,   /* zulässige relative Änderung zwischen zwei Iterationen */
    vntol: 1e-6,    /* zulässige Änderung einer Knotenspannung in V */
    abstol: 1e-9,   /* zulässige Änderung eines Zweigstroms in A */
    gshunt: 1e-12,  /* Leitwert von jedem Knoten nach Masse in S, fängt offene Knoten ab */
    gmin: 1e-11,    /* Leitwert parallel zu jedem PN-Übergang in S */
    itl1: 100,      /* höchste Zahl an Iterationen für den Arbeitspunkt */
    itl4: 60,       /* höchste Zahl an Iterationen je Zeitpunkt */
    schritte: 240,  /* Zeitpunkte je Periode */
    perioden: 80,   /* so viele Perioden werden zum Einschwingen höchstens gerechnet */
    einschwing: 2e-5, /* eingeschwungen, wenn sich die Kondensatorspannungen je Periode um weniger ändern, in V */
    /* Nicht aus Spice: damit unsinnige Schaltungen ein Tablet nicht sekundenlang beschäftigen */
    iabbruch: 50,   /* Fließt drei Perioden lang mehr aus einer Quelle (Effektivwert in A), ist es ein Kurzschluss */
    aufwand: 4e7    /* Obergrenze beim Einschwingen: Iterationen mal (Gleichungen + 10)² */
  };
  var UT = 0.0258649; /* Temperaturspannung bei 27 °C in V */

  /* Gauß-Verfahren mit Spaltenpivotsuche. Verändert A und b. Ergebnis null, wenn nicht lösbar. */
  function loeseGleichungen(A, b) {
    var n = b.length, s, z, k;
    for (s = 0; s < n; s++) {
      var p = s, groesster = Math.abs(A[s][s]);
      for (z = s + 1; z < n; z++) {
        if (Math.abs(A[z][s]) > groesster) { groesster = Math.abs(A[z][s]); p = z; }
      }
      if (!(groesster > 1e-14)) return null;
      if (p !== s) {
        var zeile = A[p]; A[p] = A[s]; A[s] = zeile;
        var rechts = b[p]; b[p] = b[s]; b[s] = rechts;
      }
      var oben = A[s];
      for (z = s + 1; z < n; z++) {
        var unten = A[z], f = unten[s] / oben[s];
        if (f === 0) continue;
        for (k = s; k < n; k++) unten[k] -= f * oben[k];
        b[z] -= f * b[s];
      }
    }
    var x = new Array(n);
    for (s = n - 1; s >= 0; s--) {
      var summe = b[s];
      for (k = s + 1; k < n; k++) summe -= A[s][k] * x[k];
      x[s] = summe / A[s][s];
    }
    return x;
  }

  /* Dasselbe mit m rechten Seiten: Zeilen [A | B] mit n + m Spalten. Danach steht das Ergebnis in den letzten m Spalten. */
  function loeseMehrere(A, n, m) {
    var breit = n + m, s, z, k;
    for (s = 0; s < n; s++) {
      var p = s;
      for (z = s + 1; z < n; z++) if (Math.abs(A[z][s]) > Math.abs(A[p][s])) p = z;
      if (!(Math.abs(A[p][s]) > 1e-14)) return false;
      var oben = A[p]; A[p] = A[s]; A[s] = oben;
      for (z = s + 1; z < n; z++) {
        var unten = A[z], f = unten[s] / oben[s];
        if (f !== 0) for (k = s; k < breit; k++) unten[k] -= f * oben[k];
      }
    }
    for (s = n - 1; s >= 0; s--) {
      for (k = n; k < breit; k++) {
        var summe = A[s][k];
        for (z = s + 1; z < n; z++) summe -= A[s][z] * A[z][k];
        A[s][k] = summe / A[s][s];
      }
    }
    return true;
  }

  function matrix(n, spalten) {
    var A = [];
    for (var z = 0; z < n; z++) A.push(new Float64Array(spalten || n));
    return A;
  }
  function groesster(liste) { return Math.max.apply(null, liste.map(Math.abs)); }
  function leitwert(A, i, j, g) {
    if (i >= 0) A[i][i] += g;
    if (j >= 0) A[j][j] += g;
    if (i >= 0 && j >= 0) { A[i][j] -= g; A[j][i] -= g; }
  }
  /* Spannung zwischen den Knoten i und j in der Lösung x, −1 ist Masse */
  function zwischen(x, i, j) { return (i < 0 ? 0 : x[i]) - (j < 0 ? 0 : x[j]); }

  /* ---------- Nichtlineare Bauteile ----------
     Jedes ersetzt seine Kennlinie an der letzten Stelle durch ihre Tangente, also durch Leitwerte und Stromquellen.
       stempel(A, b)  trägt die Tangente in die Gleichungen ein, ohne b nur die Leitwerte
       weiter(x)      geht zur neuen Lösung x. Ergebnis: Passt der Strom schon?
       anfang()       zurück zu 0 V */
  function passt(i1, i2, reltol) { return Math.abs(i1 - i2) <= reltol * Math.max(Math.abs(i1), Math.abs(i2)) + 1e-9; }

  /* Spannungsschritt an einem PN-Übergang begrenzen (in Spice: pnjlim), sonst läuft die e-Funktion davon */
  function begrenze(neu, alt, ut, kritisch) {
    if (neu <= kritisch || Math.abs(neu - alt) <= 2 * ut) return neu;
    if (alt <= 0) return ut * Math.log(neu / ut);
    var x = 1 + (neu - alt) / ut;
    return x > 0 ? alt + ut * Math.log(x) : kritisch;
  }

  /* ---------- Diode ---------- */
  function Diode(teil, opt) {
    var m = teil.el.modell;
    this.teil = teil; this.gmin = opt.gmin;
    this.IS = m.IS; this.RS = m.RS || 0; this.nUt = (m.N || 1) * UT;
    this.BV = m.BV || 0; this.IBV = m.IBV || 1e-3; this.nbUt = (m.NBV || 1) * UT;
    this.kritisch = this.nUt * Math.log(this.nUt / (Math.SQRT2 * this.IS));
    this.kritischZ = this.nbUt * Math.max(1, Math.log(this.nbUt / (Math.SQRT2 * this.IBV)));
    this.anfang();
  }
  Diode.prototype.anfang = function () { this.setze(0); };
  /* Kennlinie an der Sperrschicht bei der Spannung v, dazu die Ersatzquelle für den nächsten Newton-Schritt.
     Der Bahnwiderstand RS ist eingerechnet, die Diode braucht deshalb keinen inneren Knoten. */
  Diode.prototype.setze = function (v) {
    var e = Math.exp(Math.min(v / this.nUt, 300)), strom = this.IS * (e - 1) + this.gmin * v, gd = this.IS * e / this.nUt + this.gmin;
    if (this.BV) {
      var r = this.IBV * Math.exp(Math.min(-(v + this.BV) / this.nbUt, 300));
      strom -= r; gd += r / this.nbUt;
    }
    this.v = v; this.id = strom;
    this.g = gd / (1 + gd * this.RS);
    this.i0 = (strom - gd * v) / (1 + gd * this.RS);
  };
  Diode.prototype.stempel = function (A, b) {
    var i = this.teil.i, j = this.teil.j;
    leitwert(A, i, j, this.g);
    if (b && i >= 0) b[i] -= this.i0;
    if (b && j >= 0) b[j] += this.i0;
  };
  Diode.prototype.weiter = function (x, reltol) {
    var uD = zwischen(x, this.teil.i, this.teil.j), linear = this.g * uD + this.i0, v = uD - this.RS * linear, neu;
    this.strom = linear;
    if (this.BV && v < -this.BV) neu = -this.BV - begrenze(-(v + this.BV), -(this.v + this.BV), this.nbUt, this.kritischZ);
    else neu = begrenze(v, this.v, this.nUt, this.kritisch);
    this.setze(neu);
    return Math.abs(neu - v) < 1e-9 && passt(this.id, linear, reltol);
  };

  /* ---------- Transistoren ----------
     Anschlüsse: 1 Kollektor oder Drain, 2 Basis oder Gate, 3 Emitter oder Source. kennlinie(u1, u2) rechnet aus den
     Spannungen von 1 und 2 gegen 3 die Ströme i1 und i2, die dort hineinfließen, und die Steigungen g11 bis g22.
     Bei PNP und P-Kanal haben alle Spannungen und Ströme das andere Vorzeichen (sinn = −1).
     bahn: Bahnwiderstände der drei Anschlüsse. Sie sind wie bei der Diode eingerechnet, ohne innere Knoten. */
  function Transistor(teil, opt, standard, bahn) {
    this.m = Object.assign({}, standard, teil.el.modell);
    this.k = teil.k; this.gmin = opt.gmin; this.halt = teil.el.halt;
    this.sinn = this.m.art === 'pnp' || this.m.art === 'pmos' ? -1 : 1;
    var r = bahn.map(function (name) { return teil.el.modell[name] || 0; });
    this.r1 = r[0] + r[2]; this.r2 = r[1] + r[2]; this.r3 = r[2];
  }
  Transistor.prototype.anfang = function () { this.setze(0, 0); };
  Transistor.prototype.setze = function (u1, u2) {
    this.u1 = u1; this.u2 = u2;
    this.kennlinie(u1, u2);
    /* Tangente innen: i = g · u + q. Von außen gesehen fällt an den Bahnwiderständen zusätzlich r · i ab. */
    var g11 = this.g11, g12 = this.g12, g21 = this.g21, g22 = this.g22, r1 = this.r1, r2 = this.r2, r3 = this.r3;
    var q1 = this.i1 - g11 * u1 - g12 * u2, q2 = this.i2 - g21 * u1 - g22 * u2;
    var a = 1 + g11 * r1 + g12 * r3, b = g11 * r3 + g12 * r2, c = g21 * r1 + g22 * r3, d = 1 + g21 * r3 + g22 * r2, det = a * d - b * c;
    this.a11 = (d * g11 - b * g21) / det; this.a12 = (d * g12 - b * g22) / det; this.q1 = (d * q1 - b * q2) / det;
    this.a21 = (a * g21 - c * g11) / det; this.a22 = (a * g22 - c * g12) / det; this.q2 = (a * q2 - c * q1) / det;
  };
  Transistor.prototype.stempel = function (A, b) {
    var k = this.k, s = this.sinn;
    function zeile(n, g1, g2, q) {
      if (n < 0) return;
      if (k[0] >= 0) A[n][k[0]] += g1;
      if (k[1] >= 0) A[n][k[1]] += g2;
      if (k[2] >= 0) A[n][k[2]] -= g1 + g2;
      if (b) b[n] -= s * q;
    }
    zeile(k[0], this.a11, this.a12, this.q1);
    zeile(k[1], this.a21, this.a22, this.q2);
    zeile(k[2], -this.a11 - this.a21, -this.a12 - this.a22, -this.q1 - this.q2);
  };
  Transistor.prototype.weiter = function (x, reltol) {
    var s = this.sinn, k = this.k, aussen1 = s * zwischen(x, k[0], k[2]), aussen2 = s * zwischen(x, k[1], k[2]);
    var i1 = this.a11 * aussen1 + this.a12 * aussen2 + this.q1, i2 = this.a21 * aussen1 + this.a22 * aussen2 + this.q2;
    var u1 = aussen1 - this.r1 * i1 - this.r3 * i2, u2 = aussen2 - this.r3 * i1 - this.r2 * i2, v = this.bremse(u1, u2);
    this.strom = s * i1; this.strom2 = s * i2;
    this.setze(v[0], v[1]);
    return Math.abs(v[0] - u1) + Math.abs(v[1] - u2) < 1e-9 && passt(this.i1, i1, reltol) && passt(this.i2, i2, reltol);
  };

  /* Bipolartransistor nach Gummel und Poon, ohne gespeicherte Ladungen (Schaltzeiten) */
  function Bipolar(teil, opt) {
    Transistor.call(this, teil, opt, { IS: 1e-16, BF: 100, BR: 1, NF: 1, NR: 1, ISE: 0, NE: 1.5, ISC: 0, NC: 2 }, ['RC', 'RB', 'RE']);
    this.utF = this.m.NF * UT; this.utR = this.m.NR * UT;
    this.kritischF = this.utF * Math.log(this.utF / (Math.SQRT2 * this.m.IS));
    this.kritischR = this.utR * Math.log(this.utR / (Math.SQRT2 * this.m.IS));
    this.anfang();
  }
  Bipolar.prototype = Object.create(Transistor.prototype);
  function kehrwert(x) { return x ? 1 / x : 0; }
  Bipolar.prototype.kennlinie = function (uce, ube) {
    var m = this.m, ubc = ube - uce, eF = Math.exp(Math.min(ube / this.utF, 300)), eR = Math.exp(Math.min(ubc / this.utR, 300));
    var iF = m.IS * (eF - 1), gF = m.IS * eF / this.utF, iR = m.IS * (eR - 1), gR = m.IS * eR / this.utR;
    var eE = m.ISE && Math.exp(Math.min(ube / (m.NE * UT), 300)), eC = m.ISC && Math.exp(Math.min(ubc / (m.NC * UT), 300));
    /* Ströme über die beiden PN-Übergänge der Basis, gmin liegt parallel dazu */
    var iBE = iF / m.BF + m.ISE * (eE - 1) + this.gmin * ube, gBE = gF / m.BF + m.ISE * eE / (m.NE * UT) + this.gmin;
    var iBC = iR / m.BR + m.ISC * (eC - 1) + this.gmin * ubc, gBC = gR / m.BR + m.ISC * eC / (m.NC * UT) + this.gmin;
    /* Transportstrom vom Kollektor zum Emitter. qb: Basisladung, sie wächst mit dem Strom (IKF, IKR) und schrumpft mit der Spannung (VAF, VAR) */
    var af = kehrwert(m.VAF), ar = kehrwert(m.VAR), kf = kehrwert(m.IKF), kr = kehrwert(m.IKR);
    var q = 1 / Math.max(0.05, 1 - af * ubc - ar * ube), w = Math.sqrt(1 + 4 * Math.max(0, kf * iF + kr * iR)), qb = q * (1 + w) / 2;
    var iT = (iF - iR) / qb, dBE = (gF - iT * q * (qb * ar + kf * gF / w)) / qb, dBC = (-gR - iT * q * (qb * af + kr * gR / w)) / qb - gBC;
    this.i1 = iT - iBC; this.i2 = iBE + iBC;
    this.g11 = -dBC; this.g12 = dBE + dBC; this.g21 = -gBC; this.g22 = gBE + gBC;
  };
  Bipolar.prototype.bremse = function (uce, ube) {
    var be = begrenze(ube, this.u2, this.utF, this.kritischF), bc = begrenze(ube - uce, this.u2 - this.u1, this.utR, this.kritischR);
    return [be - bc, be];
  };

  /* MOSFET nach Shichman und Hodges (Level 1 in Spice) mit der Bodydiode zwischen Source und Drain, ohne Kapazitäten.
     Source und Bulk sind verbunden. Die Schwellenspannung vto zählt beim P-Kanal ebenfalls positiv. */
  function Mosfet(teil, opt) {
    Transistor.call(this, teil, opt, { VTO: 0, KP: 2e-5, LAMBDA: 0, IS: 1e-14 }, ['RD', 'RG', 'RS']);
    this.vto = this.sinn * this.m.VTO;
    this.kritisch = UT * Math.log(UT / (Math.SQRT2 * this.m.IS));
    this.anfang();
  }
  Mosfet.prototype = Object.create(Transistor.prototype);
  var HALT = 1e-6; /* So fest hält ein freies Gate seine Spannung, in S */
  Mosfet.prototype.kennlinie = function (u1, ugs) {
    /* Liegt Drain tiefer als Source, tauschen die beiden ihre Rolle */
    var m = this.m, um = u1 < 0, uds = Math.abs(u1), ueber = (um ? ugs - u1 : ugs) - this.vto, l = 1 + m.LAMBDA * uds, i = 0, gm = 0, gd = 0;
    if (ueber > 0 && uds >= ueber) {
      i = m.KP / 2 * ueber * ueber; gm = m.KP * ueber * l; gd = i * m.LAMBDA; i *= l;
    } else if (ueber > 0) {
      i = m.KP * uds * (ueber - uds / 2); gm = m.KP * uds * l; gd = m.KP * (ueber - uds) * l + i * m.LAMBDA; i *= l;
    }
    var e = Math.exp(Math.min(-u1 / UT, 300));
    this.i1 = (um ? -i : i) - m.IS * (e - 1) + this.gmin * u1;
    this.g11 = (um ? gm + gd : gd) + m.IS * e / UT + this.gmin; this.g12 = um ? -gm : gm;
    this.g21 = 0; this.g22 = this.halt === undefined ? 0 : HALT;
    this.i2 = this.g22 * (ugs - this.sinn * (this.halt || 0));
  };
  /* Schrittweite an Gate und Drain begrenzen (in Spice: fetlim und limvds) */
  Mosfet.prototype.bremse = function (uds, ugs) {
    var v = this.vto, alt = this.u2, d = this.u1, weit = 2 * Math.abs(alt - v) + 2;
    if (alt >= v + 3.5) ugs = ugs >= v + 3.5 ? Math.min(alt + weit, Math.max(alt - weit / 2 - 2, ugs)) : Math.max(ugs, v + 2);
    else if (alt >= v) ugs = Math.min(v + 4, Math.max(v - 0.5, ugs));
    else ugs = Math.min(v + 0.5, alt + weit / 2 + 2, Math.max(alt - weit, ugs));
    if (uds < 0) uds = -begrenze(-uds, -d, UT, this.kritisch);
    else if (d >= 3.5) uds = uds > d ? Math.min(uds, 3 * d + 2) : Math.max(uds, 2);
    else uds = Math.min(uds, 4);
    return [uds, ugs];
  };

  /* Bauteile mit gekrümmter Kennlinie */
  var KRUMM = { D: Diode, Q: Bipolar, M: Mosfet };

  /* ---------- Gleichungssystem ---------- */
  /* Quellen, Kondensatoren und sehr kleine Widerstände bekommen eine eigene Gleichung für ihren Strom. Als Leitwert
     wären sie so groß, dass ihr Rundungsfehler alles überdeckt, was daneben nur über Sperrströme verbunden ist. */
  function mitEigenemStrom(el) { return el.art === 'V' || el.art === 'C' || (el.art === 'R' && el.wert < 1); }
  /* Diese Gleichung: Spannung minus r mal Strom gleich rechte Seite */
  function zweiggleichung(A, t, r) {
    var zeile = A[t.z];
    zeile.fill(0);
    if (t.i >= 0) zeile[t.i] += 1;
    if (t.j >= 0) zeile[t.j] -= 1;
    zeile[t.z] -= r;
  }

  function System(netz, opt) {
    var self = this, nummer = Object.create(null), zweige = 0;
    nummer['0'] = -1;
    this.opt = opt; this.knoten = [];
    netz.elemente.forEach(function (el) {
      el.knoten.forEach(function (k) { if (!(k in nummer)) { nummer[k] = self.knoten.length; self.knoten.push(k); } });
    });
    this.n = this.knoten.length;
    this.teile = netz.elemente.map(function (el) {
      var k = el.knoten.map(function (name) { return nummer[name]; });
      return { el: el, k: k, i: k[0], j: k[1], z: mitEigenemStrom(el) ? self.n + zweige++ : -1 };
    });
    this.groesse = this.n + zweige;
    this.quellen = this.teile.filter(function (t) { return t.el.art === 'V'; });
    this.kondensatoren = this.teile.filter(function (t) { return t.el.art === 'C'; });
    this.krumme = this.teile.filter(function (t) { return t.el.art in KRUMM; }).map(function (t) { return t.krumm = new KRUMM[t.el.art](t, opt); });

    /* Alles, was sich während der Rechnung nicht ändert */
    this.fest = matrix(this.groesse);
    for (var k = 0; k < this.n; k++) this.fest[k][k] = opt.gshunt;
    this.teile.forEach(function (t) {
      if (t.z < 0) { if (t.el.art === 'R') leitwert(self.fest, t.i, t.j, 1 / t.el.wert); return; }
      if (t.i >= 0) self.fest[t.i][t.z] += 1;
      if (t.j >= 0) self.fest[t.j][t.z] -= 1;
      if (t.el.art === 'C') self.fest[t.z][t.z] = 1; /* Gleichstrom: Durch den Kondensator fließt nichts */
      else zweiggleichung(self.fest, t, t.el.art === 'R' ? t.el.wert : 0);
    });
    this.A = matrix(this.groesse); this.b = new Float64Array(this.groesse);
    this.x = new Float64Array(this.groesse);
    this.iterationen = 0;
  }

  System.prototype.spannung = function (x, t) { return zwischen(x, t.i, t.j); };

  function quellenwert(el, zeit) {
    var s = el.sinus, p = el.puls;
    if (zeit === null) return el.wert;
    /* Eine Periode beginnt mit dem hohen Teil. Der Zeitpunkt des Umschaltens gehört noch dazu, damit der Mittelwert genau stimmt. */
    if (p) { var t = zeit * p.f - 1e-6; return t - Math.floor(t) < p.tast ? p.hoch : el.wert; }
    return el.wert + (s ? s.amplitude * Math.sin(2 * Math.PI * s.f * zeit + (s.phase || 0) * Math.PI / 180) : 0);
  }

  /* Einen Zeitpunkt lösen. basis: feste Matrix (mit Kondensatoren), rechts: feste rechte Seite.
     Startwert ist die letzte Lösung this.x. Ergebnis: '' oder der Grund des Scheiterns. */
  System.prototype.newton = function (basis, rechts, grenze) {
    var g = this.groesse, opt = this.opt, zeilen = this.A, k, z, s;
    for (var lauf = 1; lauf <= grenze; lauf++) {
      this.iterationen++;
      for (z = 0; z < g; z++) { zeilen[z].set(basis[z]); this.b[z] = rechts[z]; }
      for (k = 0; k < this.krumme.length; k++) this.krumme[k].stempel(zeilen, this.b);
      var neu = loeseGleichungen(zeilen, this.b);
      if (!neu) return 'singulaer';
      var fertig = true;
      if (!this.krumme.length) { this.x = neu; return ''; } /* Sind alle Kennlinien gerade, ist schon die erste Lösung genau */
      for (s = 0; s < g; s++) {
        var tol = opt.reltol * Math.max(Math.abs(neu[s]), Math.abs(this.x[s])) + (s < this.n ? opt.vntol : opt.abstol);
        if (!(Math.abs(neu[s] - this.x[s]) <= tol)) fertig = false;
      }
      for (k = 0; k < this.krumme.length; k++) if (!this.krumme[k].weiter(neu, opt.reltol)) fertig = false;
      this.x = neu;
      if (fertig) return '';
    }
    return 'konvergenz';
  };

  /* Strom durch ein Element nach dem Lösen */
  System.prototype.strom = function (t) {
    return t.z >= 0 ? this.x[t.z] : t.krumm ? t.krumm.strom : this.spannung(this.x, t) / t.el.wert;
  };
  System.prototype.vonVorn = function () {
    this.x = new Float64Array(this.groesse);
    this.krumme.forEach(function (d) { d.anfang(); });
  };

  function einstellungenAus(einstellungen) { return Object.assign({}, STANDARD, einstellungen || {}); }
  function gescheitert(sys, grund) { return { ok: false, grund: grund, iterationen: sys.iterationen, knoten: sys.knoten, groesse: sys.groesse }; }

  /* ---------- Arbeitspunkt ---------- */
  function arbeitspunkt(netz, einstellungen) {
    var opt = einstellungenAus(einstellungen), sys = new System(netz, opt);
    function rechte(anteil) {
      var b = new Float64Array(sys.groesse);
      sys.quellen.forEach(function (t) { b[t.z] = quellenwert(t.el, null) * anteil; });
      return b;
    }
    var grund = sys.groesse ? sys.newton(sys.fest, rechte(1), opt.itl1) : '';
    if (grund === 'konvergenz') {
      /* Zweiter Versuch: Spannungen der Quellen langsam hochfahren */
      sys.vonVorn();
      for (var k = 1; k <= 25; k++) grund = sys.newton(sys.fest, rechte(k / 25), opt.itl1);
    }
    if (grund) return gescheitert(sys, grund);
    var u = { '0': 0 }, i = {}, i2 = {};
    sys.knoten.forEach(function (name, nr) { u[name] = sys.x[nr]; });
    sys.teile.forEach(function (t) { i[t.el.name] = sys.strom(t); if (t.k.length > 2) i2[t.el.name] = t.krumm.strom2; });
    return { ok: true, u: u, i: i, i2: i2, iterationen: sys.iterationen, knoten: sys.knoten, groesse: sys.groesse };
  }

  /* ---------- Zeitverlauf ---------- */
  /* Kondensator in einem Zeitschritt h: u = vorher + h / (a · C) · i mit a = 1 (Euler) oder a = 1,5 (Gear) */
  function vorher(v1, v2) { return v2 === null ? v1 : (2 * v1 - 0.5 * v2) / 1.5; }

  /* Eine Periode durchrechnen. vc: Spannungen der Kondensatoren bei t = 0.
     Ergebnis: Spannungen am Ende der Periode oder null. merke(k) wird nach jedem Zeitpunkt aufgerufen.
     this.quellstrom: größter Effektivwert unter den Strömen der Quellen in dieser Periode
     this.ableitung (nur mit mitAbleitung): Ableitung der Spannungen am Ende nach denen am Anfang, eine Zeile je Kondensator */
  System.prototype.periode = function (vc, T, merke, mitAbleitung) {
    var n = this.opt.schritte, h = T / n, v1 = vc.slice(), v2 = null, sys = this, kap = this.kondensatoren, quadrat = this.quellen.map(function () { return 0; });
    var a1 = mitAbleitung ? kap.map(function (t, z) { return kap.map(function (u, s) { return z === s ? 1 : 0; }); }) : null, a2 = null;
    if (!this.basen) {
      /* erster Schritt: Euler rückwärts, danach Gear 2. Ordnung */
      this.basen = [1, 1.5].map(function (a) {
        var A = sys.fest.map(function (z) { return z.slice(); });
        kap.forEach(function (t) { zweiggleichung(A, t, h / (a * t.el.wert)); });
        return A;
      });
    }
    for (var k = 1; k <= n; k++) {
      var b = new Float64Array(this.groesse), c, q;
      for (q = 0; q < this.quellen.length; q++) b[this.quellen[q].z] = quellenwert(this.quellen[q].el, k * h);
      for (c = 0; c < kap.length; c++) b[kap[c].z] = vorher(v1[c], v2 && v2[c]);
      var basis = this.basen[v2 ? 1 : 0], grund = this.newton(basis, b, this.opt.itl4);
      if (grund === 'konvergenz') { /* noch einmal von vorn, ohne die letzte Lösung */
        this.vonVorn();
        grund = this.newton(basis, b, 5 * this.opt.itl4);
      }
      if (grund) { this.grund = grund; return null; }
      var neu = kap.map(function (t) { return sys.spannung(sys.x, t); });
      for (q = 0; q < quadrat.length; q++) quadrat[q] += this.x[this.quellen[q].z] * this.x[this.quellen[q].z];
      if (a1) { var a0 = this.leiteAb(basis, a1, a2); a2 = a1; a1 = a0; }
      v2 = v1; v1 = neu;
      if (merke) merke(k);
    }
    this.quellstrom = Math.sqrt(Math.max.apply(null, quadrat) / n);
    this.ableitung = a1;
    return v1;
  };

  /* Ableitung für den gerade gelösten Zeitpunkt aus denen der beiden Zeitpunkte davor (a1, a2): dieselbe
     Matrix wie in newton(), rechts die Ableitung von vorher(). Ergebnis null, wenn nicht lösbar. */
  System.prototype.leiteAb = function (basis, a1, a2) {
    var g = this.groesse, kap = this.kondensatoren, m = kap.length, A = this.breit = this.breit || matrix(g, g + m), z, k;
    for (z = 0; z < g; z++) { A[z].fill(0); A[z].set(basis[z]); }
    this.krumme.forEach(function (d) { d.stempel(A); });
    kap.forEach(function (t, c) { for (k = 0; k < m; k++) A[t.z][g + k] = vorher(a1[c][k], a2 && a2[c][k]); });
    if (!loeseMehrere(A, g, m)) return null;
    return kap.map(function (t) {
      return kap.map(function (u, s) { return (t.i < 0 ? 0 : A[t.i][g + s]) - (t.j < 0 ? 0 : A[t.j][g + s]); });
    });
  };

  /* Eingeschwungener Zustand: Gesucht sind die Kondensatorspannungen, die nach einer Periode wieder
     dieselben sind. Nur Periode um Periode weiterzurechnen würde bei großen Kondensatoren tausende
     Perioden dauern. Deshalb sagt nach jeder Periode ein Newton-Schritt voraus, wo sie liegen.
     abweichung: geschätzter Abstand zum eingeschwungenen Zustand in V. Ergebnis null, wenn die Rechnung scheitert. */
  System.prototype.schwingeEin = function (T) {
    var opt = this.opt, x = this.kondensatoren.map(function () { return 0; }), letzte = null, kurz = 0, ruhig = 0, zurueck = 0;
    if (!x.length) return { start: x, perioden: 1, fertig: true, abweichung: 0 };
    /* Kein Sprung geht weiter, als alle Quellen zusammen liefern */
    var grenze = this.quellen.reduce(function (s, t) { return s + Math.abs(t.el.wert) + Math.abs(t.el.sinus ? t.el.sinus.amplitude : t.el.puls ? t.el.puls.hoch : 0); }, 0);
    for (var p = 1; p <= opt.perioden; p++) {
      var g = this.periode(x, T, null, true);
      if (!g) { /* noch einmal ohne den letzten Sprung */
        if (!letzte || zurueck === 3) return null;
        zurueck = 3; x = letzte.g;
        continue;
      }
      var r = g.map(function (w, c) { return w - x[c]; }), rest = groesster(r), d = this.sprung(r), weite = d ? groesster(d) : Infinity;
      /* Hängt ein Kondensator in der Luft, ist seine Spannung nicht bestimmt. Dann reicht es, wenn sich nichts mehr ändert. */
      ruhig = rest < opt.einschwing ? ruhig + 1 : 0;
      if (ruhig && (weite < 50 * opt.einschwing || ruhig > 3)) return { start: g, perioden: p, fertig: true, abweichung: weite };
      kurz = this.quellstrom > opt.iabbruch ? kurz + 1 : 0;
      if (kurz === 3 || this.iterationen * Math.pow(this.groesse + 10, 2) > opt.aufwand) return { start: g, perioden: p, fertig: false, abweichung: weite };
      if (letzte && rest > 2 * letzte.rest && zurueck < 3) { /* zu weit: kürzer springen, zuletzt gar nicht */
        zurueck++;
        x = zurueck < 3 ? letzte.x.map(function (w, c) { return w + (x[c] - w) / 4; }) : letzte.g;
        continue;
      }
      zurueck = 0;
      letzte = { x: x, g: g, rest: rest, weite: weite };
      x = d ? x.map(function (w, c) { return w + d[c] * Math.min(1, grenze / weite); }) : g;
    }
    return { start: letzte.g, perioden: opt.perioden, fertig: false, abweichung: letzte.weite };
  };

  /* Newton-Schritt für das Einschwingen. r: So viel haben sich die Spannungen in der letzten Periode geändert. */
  System.prototype.sprung = function (r) {
    var n = r.length, A = matrix(n, n + 1);
    if (!this.ableitung) return null;
    this.ableitung.forEach(function (zeile, z) {
      for (var s = 0; s < n; s++) A[z][s] = (z === s ? 1 + 1e-8 : 0) - zeile[s];
      A[z][n] = r[z];
    });
    return loeseMehrere(A, n, 1) ? A.map(function (zeile) { return zeile[n]; }) : null;
  };

  /* Frequenz einer Quelle, 0 bei Gleichspannung */
  function frequenz(el) { return (el.sinus || el.puls || { f: 0 }).f; }

  /* Ergebnis: { ok, T, n, u: { Knoten: Werte }, i: { Element: Werte }, i2 }, Wert Nummer k gehört zum Zeitpunkt k · T / n */
  function zeitverlauf(netz, einstellungen) {
    var opt = einstellungenAus(einstellungen), sys = new System(netz, opt), n = opt.schritte;
    var f = netz.elemente.map(frequenz).filter(function (w) { return w > 0; });
    var tiefste = Math.min.apply(null, f);
    if (!f.length || f.some(function (w) { return Math.abs(w / tiefste - Math.round(w / tiefste)) > 1e-6; })) return gescheitert(sys, 'frequenz');
    var T = 1 / tiefste, ein = sys.schwingeEin(T);
    if (!ein) return gescheitert(sys, sys.grund);

    var u = { '0': new Float64Array(n) }, i = {}, i2 = {};
    sys.knoten.forEach(function (name) { u[name] = new Float64Array(n); });
    sys.teile.forEach(function (t) { i[t.el.name] = new Float64Array(n); if (t.k.length > 2) i2[t.el.name] = new Float64Array(n); });
    var ende = sys.periode(ein.start, T, function (k) {
      sys.knoten.forEach(function (name, nr) { u[name][k % n] = sys.x[nr]; });
      sys.teile.forEach(function (t) { i[t.el.name][k % n] = sys.strom(t); if (t.k.length > 2) i2[t.el.name][k % n] = t.krumm.strom2; });
    });
    if (!ende) return gescheitert(sys, sys.grund);
    return {
      ok: true, T: T, n: n, u: u, i: i, i2: i2, perioden: ein.perioden, eingeschwungen: ein.fertig, abweichung: ein.abweichung,
      iterationen: sys.iterationen, knoten: sys.knoten, groesse: sys.groesse
    };
  }

  SIM.kern = { STANDARD: STANDARD, UT: UT, arbeitspunkt: arbeitspunkt, zeitverlauf: zeitverlauf, frequenz: frequenz, loeseGleichungen: loeseGleichungen };
})();
