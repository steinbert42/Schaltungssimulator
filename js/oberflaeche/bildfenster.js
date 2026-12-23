/* Bildfenster über den Aufträgen: Oszilloskop oder Messkurve.
   „Groß“ legt das Bild über den Schaltplan, „Eigenes Fenster“ holt es auf einen zweiten Bildschirm. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};

  function Bildfenster(wurzel, app) {
    var self = this;
    this.wurzel = wurzel; this.app = app; this.fenster = null; this.gross = false;
    this.oszi = new SIM.Oszilloskop(app);
    this.kennlinie = new SIM.Kennlinie(app);
    this.titel = wurzel.querySelector('h2');
    this.inhalt = wurzel.querySelector('.inhalt');
    this.knopfGross = wurzel.querySelector('.vergroessern');
    this.knopfFenster = wurzel.querySelector('.abdocken');
    if (!document.getElementById('bildfenster-aussehen')) {
      var stil = document.createElement('style');
      stil.id = 'bildfenster-aussehen';
      stil.textContent = SIM.Oszilloskop.AUSSEHEN + SIM.Kennlinie.AUSSEHEN;
      document.head.appendChild(stil);
    }
    this.knopfGross.addEventListener('click', function () { self.gross = !self.gross; self.zeichne(); });
    this.knopfFenster.addEventListener('click', function () { self.fenster ? self.andocken() : self.abdocken(); });
    this.lausche(this.inhalt);
  }

  Bildfenster.prototype.lausche = function (ort) {
    var self = this, zieht = false;
    function schirm(e) { return e.target.closest ? e.target.closest('.schirm') : null; }
    ort.addEventListener('click', function (e) { var b = self.aktuell(); if (b) b.klick(e); });
    ort.addEventListener('pointerdown', function (e) {
      var s = schirm(e);
      if (!s) return;
      zieht = true;
      try { s.setPointerCapture(e.pointerId); } catch (x) { /* nachgebildetes Ereignis im Test */ }
      self.oszi.ziehe(e, s);
    });
    ort.addEventListener('pointermove', function (e) { var s = zieht && schirm(e); if (s) self.oszi.ziehe(e, s); });
    ['pointerup', 'pointercancel'].forEach(function (art) {
      ort.addEventListener(art, function () {
        if (zieht) self.app.auftraege.pruefeZustand();
        zieht = false;
      });
    });
  };

  /* Was gehört in diesem Auftrag ins Bildfenster? */
  Bildfenster.prototype.aktuell = function () {
    var app = this.app, s = app.eigene ? {} : app.schritt();
    if (s.oszi || app.schaltung.vomTyp('oszi').length) return this.oszi;
    return s.kennlinie ? this.kennlinie : null;
  };

  /* Neuer Auftrag */
  Bildfenster.prototype.richteEin = function () {
    this.gross = false;
    this.oszi.richteEin(this.app.eigene ? null : this.app.schritt().oszi);
  };

  Bildfenster.prototype.abdocken = function () {
    var self = this;
    this.fenster = SIM.oeffneFenster(this.app, 'bildfenster', 'Oszilloskop', 'width=900,height=680',
      SIM.Oszilloskop.AUSSEHEN + SIM.Kennlinie.AUSSEHEN + 'body{padding:14px}.schirm,.messkurve{max-height:calc(100vh - 110px)}.einstellung,.zeigerwerte,.unterbild{font-size:20px}', function (f) {
        if (self.fenster === f) { self.fenster = null; self.zeichne(); }
      });
    if (!this.fenster) return;
    this.gross = false;
    this.lausche(this.fenster.document.body);
    this.zeichne();
  };
  Bildfenster.prototype.andocken = function () {
    var f = this.fenster;
    this.fenster = null;
    if (f) f.close();
    this.zeichne();
  };

  Bildfenster.prototype.ort = function () { return this.fenster ? this.fenster.document.body : this.inhalt; };

  Bildfenster.prototype.zeichne = function () {
    var bild = this.aktuell(), arbeit = this.app.dom.arbeit;
    if (this.fenster && this.fenster.closed) this.fenster = null;
    if (!bild) this.gross = false;
    this.wurzel.hidden = !bild;
    arbeit.classList.toggle('mit-bild', !!bild);
    arbeit.classList.toggle('bild-gross', this.gross);
    if (!bild) { if (this.fenster) this.andocken(); return; }
    this.titel.textContent = bild.titel;
    this.knopfGross.hidden = !!this.fenster;
    this.knopfGross.textContent = this.gross ? 'Klein' : 'Groß';
    this.knopfFenster.textContent = this.fenster ? 'Zurückholen' : 'Eigenes Fenster';
    if (this.fenster) this.inhalt.innerHTML = '<p class="leer">Das Bild steht im eigenen Fenster.</p>';
    this.ort().innerHTML = bild.html();
    this.zeichneAugenblick();
  };

  Bildfenster.prototype.zeichneAugenblick = function () {
    var bild = this.aktuell();
    if (bild) bild.augenblick(this.ort());
  };

  SIM.Bildfenster = Bildfenster;
})();
