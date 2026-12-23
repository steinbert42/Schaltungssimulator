/* Uhr für alles, was sich bewegt: wandernde Ladungen und die Zeitlupe bei Wechselspannung.
   Es gibt nur einen Takt für die ganze Seite. Er läuft nur, solange sich etwas bewegt. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};
  var FAKTOR = 300; /* so viel langsamer als in Wirklichkeit: 20 ms dauern 6 s */

  function Zeitlupe(app) {
    this.app = app;
    this.an = false;      /* Zeitpunkt wird im Oszilloskop und im Schaltplan gezeigt */
    this.laeuft = false;
    this.k = null;        /* Zeitpunkt in der Periode, 0 bis n */
    this.perioden = 0;    /* so viele ganze Perioden sind in diesem Auftrag schon gelaufen */
    this.bild = 0; this.zuletzt = 0;
  }

  Zeitlupe.prototype.moeglich = function () { return !!(this.app.ergebnis && this.app.ergebnis.zeit) && !this.app.fehlerVersteckt(); };

  /* Neuer Auftrag: alles auf Anfang */
  Zeitlupe.prototype.aus = function () { this.an = this.laeuft = false; this.k = null; this.perioden = 0; };

  Zeitlupe.prototype.starte = function () {
    if (!this.moeglich()) return;
    if (this.k === null) this.k = 0;
    this.an = this.laeuft = true;
    this.app.zeigeZeit();
    this.takt();
  };
  Zeitlupe.prototype.halte = function () { this.laeuft = false; this.app.zeigeZeit(); this.app.auftraege.pruefeZustand(); };

  /* Zeitpunkt von Hand einstellen (Sekunden) */
  Zeitlupe.prototype.stelle = function (t) {
    var z = this.app.ergebnis.zeit;
    if (!z || !this.moeglich()) return;
    this.an = true; this.laeuft = false;
    this.k = (t / z.T - Math.floor(t / z.T)) * z.n;
    this.app.zeigeZeit();
  };

  /* Zeit seit Beginn der Periode in Sekunden */
  Zeitlupe.prototype.zeit = function () { var z = this.app.ergebnis.zeit; return z && this.k !== null ? this.k / z.n * z.T : 0; };

  Zeitlupe.prototype.takt = function () {
    var self = this, gezeigt = 0;
    if (this.bild) return;
    this.zuletzt = 0;
    function bild(jetzt) {
      var app = self.app, dt = self.zuletzt ? Math.min(0.1, (jetzt - self.zuletzt) / 1000) : 0, z = app.ergebnis && app.ergebnis.zeit, bewegt = false;
      self.zuletzt = jetzt;
      self.bild = 0;
      if (app.dom.arbeit.hidden) return;
      if (self.laeuft && z) {
        self.k += dt / FAKTOR / z.T * z.n;
        if (self.k >= z.n) { self.k %= z.n; self.perioden++; app.periodeVorbei(); }
        /* Pfeile und Zeiger 30-mal je Sekunde neu zeichnen reicht und schont den Akku */
        if (jetzt - gezeigt > 30) { gezeigt = jetzt; app.zeigeZeit(); }
        bewegt = self.laeuft;
      }
      if (app.ladungen.sichtbar()) {
        /* angehaltene Zeitlupe: Die Ladungen stehen auch still */
        app.ladungen.schritt(z && !self.laeuft ? 0 : dt);
        bewegt = bewegt || !z || self.laeuft;
      }
      if (bewegt && !self.bild) self.bild = window.requestAnimationFrame(bild);
    }
    this.bild = window.requestAnimationFrame(bild);
  };

  SIM.Zeitlupe = Zeitlupe;
  SIM.Zeitlupe.FAKTOR = FAKTOR;
})();
