/* Rückgängig und Wiederholen. Der Verlauf gehört zu einer Schaltung, jeder Eintrag ist ein Abbild aller Bauteile.
   Was nur bedient wird (Schalter, herausgedrehte Lampe, Messbereich), ist kein eigener Schritt und bleibt beim
   Zurückgehen, wie es ist. Das gilt auch für versteckte Fehler. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};
  var BEDIENT = ['zu', 'raus', 'messart', 'defekt'], HOECHSTENS = 200;

  /* voll: alles zum Wiederherstellen, kurz: ohne die bedienten Größen, zum Vergleichen */
  function abbild(schaltung) {
    var stand = { feld: schaltung.feld, elemente: schaltung.elemente };
    return {
      voll: JSON.stringify(stand),
      kurz: JSON.stringify(stand, function (name, wert) { return BEDIENT.indexOf(name) >= 0 ? undefined : wert; })
    };
  }

  function Verlauf(schaltung) {
    this.schaltung = schaltung;
    this.zurueck = []; this.vor = [];
    this.geste = null; /* Handgriff, zu dem der letzte Eintrag gehört */
    this.jetzt = abbild(schaltung);
  }

  /* Nach jeder Änderung aufrufen. Änderungen mit derselben Geste sind ein Schritt, z. B. ein Zug am Regler
     oder eine Leitung, die in einem Zug über mehrere Plätze gezogen wurde. */
  Verlauf.prototype.merke = function (geste) {
    var neu = abbild(this.schaltung), letzter = this.zurueck[this.zurueck.length - 1];
    if (neu.kurz !== this.jetzt.kurz) {
      if (geste !== this.geste || !letzter) this.zurueck.push(this.jetzt);
      else if (letzter.kurz === neu.kurz) { this.zurueck.pop(); geste = null; } /* in einem Zug hin und wieder zurück */
      if (this.zurueck.length > HOECHSTENS) this.zurueck.shift();
      this.vor = [];
      this.geste = geste;
    }
    this.jetzt = neu;
  };

  /* Die Schaltung ersetzt eine andere, deren Zustand mit Rückgängig noch erreichbar bleiben soll.
     Beide liegen auf einem Steckfeld oder beide auf derselben fertigen Zeichnung. */
  Verlauf.prototype.folgtAuf = function (alt) {
    this.zurueck = alt.zurueck.concat(alt.jetzt.kurz === this.jetzt.kurz ? [] : [alt.jetzt]).slice(-HOECHSTENS);
  };

  function hole(verlauf, von, nach) {
    var ziel = von.pop(), s = verlauf.schaltung, da = {};
    if (!ziel) return false;
    nach.push(verlauf.jetzt);
    s.elemente.forEach(function (el) { da[el.id] = el; });
    var stand = JSON.parse(ziel.voll);
    if (stand.feld) s.setzeFeld.apply(s, stand.feld);
    s.elemente = stand.elemente.map(function (el) {
      var alt = da[el.id];
      if (alt && alt.typ === el.typ) BEDIENT.forEach(function (name) { if (alt[name] === undefined) delete el[name]; else el[name] = alt[name]; });
      return el;
    });
    verlauf.jetzt = abbild(s);
    verlauf.geste = null;
    return true;
  }
  Verlauf.prototype.rueckgaengig = function () { return hole(this, this.zurueck, this.vor); };
  Verlauf.prototype.wiederhole = function () { return hole(this, this.vor, this.zurueck); };

  SIM.Verlauf = Verlauf;
})();
