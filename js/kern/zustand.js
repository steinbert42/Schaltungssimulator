/* Fragen an die Schaltung, mit denen die Aufträge prüfen, was aufgebaut und eingestellt ist:
   Was liegt in Reihe, was parallel, was wird gemessen, wie groß sind Strom und Spannung? */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};

  function Zustand(schaltung, erg) {
    this.schaltung = schaltung;
    this.erg = erg;
    this.ok = erg.status === 'ok';
    this.status = erg.status;
    this.reihen = null;
  }

  Zustand.prototype.el = function (id) { return this.schaltung.finde(id); };
  Zustand.prototype.alle = function (typ) { return this.schaltung.vomTyp(typ); };
  Zustand.prototype.zahl = function (typ) { return this.alle(typ).length; };
  Zustand.prototype.zu = function (id) { var s = this.el(id); return !!(s && s.zu); };
  Zustand.prototype.wert = function (id) { var e = this.el(id); return e ? e.wert : NaN; };
  /* Betrag bei Gleichstrom, Effektivwert bei Wechselstrom */
  Zustand.prototype.I = function (id) { return this.erg.kennwert('i', id, 'eff'); };
  Zustand.prototype.U = function (id) { return this.erg.kennwert('u', id, 'eff'); };
  Zustand.prototype.P = function (id) { return Math.abs(this.erg.leistung(id)); };
  /* art: mittel, eff, max, min, scheitel, amplitude. Beim Transistor steht Q1 für Kollektor – Emitter (Drain – Source),
     Q1.B für Basis – Emitter (Q1.G für Gate – Source) */
  Zustand.prototype.kennwert = function (groesse, id, art) { return this.erg.knoten[id] ? this.erg.kennwert(groesse, id, art) : NaN; };
  /* Abstand zwischen höchstem und tiefstem Wert der Spannung (Welligkeit) */
  Zustand.prototype.welligkeit = function (id) { return this.kennwert('u', id, 'max') - this.kennwert('u', id, 'min'); };
  Zustand.prototype.nahe = function (x, soll, toleranz) {
    return Math.abs(x - soll) <= Math.abs(soll) * (toleranz === undefined ? 0.01 : toleranz) + 1e-12;
  };

  /* Knotenpaar, Strommesser und geschlossene Schalter zählen als Leitung */
  Zustand.prototype.paar = function (id) {
    var k = this.erg.ideal(id);
    return k && k[0] !== k[1] ? k.slice().sort().join('|') : null;
  };
  Zustand.prototype.parallel = function (ids) {
    var self = this, erstes = this.paar(ids[0]);
    return !!erstes && ids.every(function (id) { return self.paar(id) === erstes; });
  };

  /* Reihen: Bauteile, die ohne Abzweig hintereinander liegen. Spannungsmesser und Oszilloskop zählen
     nicht mit, Bauteile mit offenem Ende gehören zu keiner Reihe. Ein Bipolartransistor ist ein Stern aus drei Zweigen:
     Q1 am Kollektor, Q1.B an der Basis, Q1.E am Emitter. In das Gate eines MOSFET fließt kein Strom, er zählt nur mit
     Drain – Source. */
  Zustand.prototype.bildeReihen = function () {
    var k = Object.assign({}, this.erg.knoten), rest = [], self = this, steuer = this.erg.steuer;
    this.schaltung.elemente.forEach(function (el) {
      if (el.typ === 'leitung' || el.typ === 'spannungsmesser' || el.typ === 'oszi') return;
      if (steuer[el.id] && /\.B$/.test(steuer[el.id])) {
        var kollektor = k[el.id][0], emitter = k[el.id][1], basis = k[steuer[el.id]][0], innen = el.id + ' innen';
        k[el.id] = [kollektor, innen]; k[steuer[el.id]] = [basis, innen]; k[el.id + '.E'] = [innen, emitter];
        rest.push(el.id, steuer[el.id], el.id + '.E');
      } else if (k[el.id][0] !== k[el.id][1]) rest.push(el.id);
    });
    function anKnoten(liste) {
      var an = {};
      liste.forEach(function (id) { k[id].forEach(function (n) { (an[n] = an[n] || []).push(id); }); });
      return an;
    }
    var an, vorher;
    do {
      vorher = rest.length;
      an = anKnoten(rest);
      rest = rest.filter(function (id) { return k[id].every(function (n) { return an[n].length > 1; }); });
    } while (rest.length !== vorher);
    an = anKnoten(rest);
    var gruppen = new SIM.raster.Gruppen();
    rest.forEach(function (id) { gruppen.neu(id); });
    Object.keys(an).forEach(function (n) { if (an[n].length === 2) gruppen.vereine(an[n][0], an[n][1]); });
    self.reihen = {};
    rest.forEach(function (id) { self.reihen[id] = gruppen.finde(id); });
  };
  Zustand.prototype.reihe = function (ids) {
    if (!this.reihen) this.bildeReihen();
    var r = this.reihen, erste = r[ids[0]];
    return erste !== undefined && ids.every(function (id) { return r[id] === erste; });
  };

  function kennungen(z, typen) {
    var ids = [];
    typen.forEach(function (t) { z.alle(t).forEach(function (el) { ids.push(el.id); }); });
    return ids;
  }
  Zustand.prototype.alleInReihe = function (typen) { var ids = kennungen(this, typen); return ids.length > 0 && this.reihe(ids); };
  Zustand.prototype.alleParallel = function (typen) { var ids = kennungen(this, typen); return ids.length > 0 && this.parallel(ids); };

  /* Wird die Spannung an diesem Bauteil bzw. der Strom durch dieses Bauteil gemessen?
     messart: 'rms', 'peak', 'ac' oder 'av', wenn auch die Einstellung im Messfenster stimmen muss */
  Zustand.prototype.misstSpannung = function (id, messart) {
    var self = this, p = this.paar(id);
    return !!p && this.alle('spannungsmesser').some(function (m) { return self.paar(m.id) === p && (!messart || SIM.messart(m) === messart); });
  };
  /* Kanal des Oszilloskops an diesem Bauteil, null wenn keiner angeschlossen ist */
  Zustand.prototype.osziAn = function (id) {
    var self = this, p = this.paar(id);
    return p ? this.alle('oszi').filter(function (m) { return self.paar(m.id) === p; })[0] || null : null;
  };
  Zustand.prototype.misstStrom = function (id) {
    var self = this;
    return this.alle('strommesser').some(function (m) { return self.reihe([m.id, id]); });
  };
  /* Liegt ein Strommesser parallel zu einem Bauteil oder zur Quelle? */
  Zustand.prototype.strommesserParallel = function () {
    var self = this, k = this.erg.knoten;
    return this.alle('strommesser').some(function (m) {
      return self.schaltung.elemente.some(function (el) {
        return (['widerstand', 'lampe', 'quelle', 'wechselquelle', 'pwm', 'kondensator'].indexOf(el.typ) >= 0 || SIM.istDiode(el) || SIM.istTransistor(el)) &&
          k[el.id].slice().sort().join('|') === k[m.id].slice().sort().join('|');
      });
    });
  };

  SIM.Zustand = Zustand;
})();
