/* Verschieben mit dem Finger oder der Maus: Bauteile im Schaltplan, neue Bauteile aus der Leiste, Messgeräte samt
   Messleitungen und die Anschlüsse des Oszilloskops. Hier geht es nur um die Bewegung. Wohin etwas darf, sagt
   Programm.zielFuer(), und Programm.setzeAb() ändert die Schaltung. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};

  function Ziehen(app, leiste) {
    var self = this, svg = app.plan.svg;
    this.app = app; this.svg = svg;
    /* Was gerade gehalten wird: el (Bauteil) und ende (nur beim Tastkopf) oder typ und knopf (aus der Leiste),
       x, y: Ort beim Ansetzen, zieht: weit genug bewegt, ziel, p: gewünschte Mitte, bild: Vorschau */
    this.griff = null;

    svg.addEventListener('pointerdown', function (e) {
      var w = app.werkzeug, g = e.target.closest ? e.target.closest('.beweglich') : null;
      if (!g || (w && (w.malen || w.messen))) return;
      var fahne = e.target.closest('[data-ende]');
      self.greife(e, { el: app.schaltung.finde(g.dataset.id), ende: fahne ? fahne.dataset.ende : null });
    });
    leiste.addEventListener('pointerdown', function (e) {
      var k = e.target.closest('[data-werkzeug]');
      if (k) self.greife(e, { typ: k.dataset.werkzeug, knopf: k });
    });
    /* Der Klick, der auf einen Zug mit der Maus noch folgt, zählt nicht. Mit dem nächsten Ansetzen ist die Sperre vorbei. */
    window.addEventListener('pointerdown', function () { app.plan.sperre = false; }, true);
    window.addEventListener('pointermove', function (e) { self.bewege(e); });
    window.addEventListener('pointerup', function (e) { self.lasseLos(e); });
    window.addEventListener('pointercancel', function (e) { if (self.griff && self.griff.zeiger === e.pointerId) self.brichAb(); });
    /* Sonst würde ein Tablet die Seite rollen, statt das Bauteil zu verschieben. Safari schickt danach aber keinen
       Klick mehr, auch wenn der Finger beim Antippen nur gezittert hat. Das holt lasseLos() nach. */
    svg.addEventListener('touchmove', function (e) {
      if (!self.griff) return;
      self.griff.ohneKlick = true;
      e.preventDefault();
    }, { passive: false });
  }

  Ziehen.prototype.greife = function (e, griff) {
    if (e.isPrimary === false || e.button > 0) return;
    this.griff = Object.assign(griff, { zeiger: e.pointerId, x: e.clientX, y: e.clientY, weit: e.pointerType === 'mouse' ? 5 : 10, zieht: false });
  };

  /* Weit genug bewegt: Aus dem Antippen wird ein Zug */
  Ziehen.prototype.beginne = function () {
    var g = this.griff, app = this.app;
    g.zieht = true;
    g.dx = g.dy = 0;
    if (g.typ) g.el = app.neuesBauteil(g.typ);
    if (!g.el) return; /* Leitung, Entfernen, Geräte mit zwei Messspitzen: Beim Loslassen wird nur das Werkzeug gewählt */
    /* Der Plan bekommt ab jetzt alle Meldungen dieses Fingers. Das muss vor dem ersten Neuzeichnen geschehen,
       denn danach gibt es das berührte Element nicht mehr. */
    try { this.svg.setPointerCapture(g.zeiger); } catch (x) { /* nachgebildetes Ereignis im Test */ }
    if (g.typ) {
      if (app.werkzeug) { app.werkzeug = null; app.zeichne(); }
    } else {
      /* Das Schaltzeichen bleibt so unter dem Finger, wie es angefasst wurde */
      var s = SIM.anordnung.stelle(g.el), mitte = g.ende ? g.el[g.ende] : [s.x, s.y], p = app.plan.stelleVon({ clientX: g.x, clientY: g.y });
      if (p) { g.dx = p[0] - mitte[0]; g.dy = p[1] - mitte[1]; }
    }
    g.bild = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.bild.setAttribute('class', 'zug');
    this.erneuere();
  };

  Ziehen.prototype.bewege = function (e) {
    var g = this.griff, app = this.app;
    if (!g || e.pointerId !== g.zeiger) return;
    if (!e.buttons) { this.brichAb(); return; } /* außerhalb des Fensters losgelassen */
    if (!g.zieht) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < g.weit) return;
      this.beginne();
    }
    var p = g.el ? app.plan.stelleVon(e) : null;
    if (!p) return;
    g.p = [p[0] - g.dx, p[1] - g.dy];
    g.ziel = app.zielFuer(g.el, g.p, g.ende);
    var stand = g.ziel ? JSON.stringify(g.ziel) : '';
    if (stand && stand === g.stand) return; /* rastet noch an derselben Stelle ein */
    g.stand = stand;
    g.bild.innerHTML = app.plan.vorschau(g.el, g.ziel, g.p, g.ende);
  };

  Ziehen.prototype.lasseLos = function (e) {
    var g = this.griff, app = this.app;
    if (!g || e.pointerId !== g.zeiger) return;
    this.raeumeAuf();
    if (!g.zieht) { /* nur angetippt, darum kümmert sich der Klick */
      if (g.ohneKlick) { app.plan.sperre = true; app.klickBauteil(g.el.id, null); } /* kommt doch noch einer, zählt er nicht */
      return;
    }
    if (!g.el) {
      var r = g.knopf.getBoundingClientRect(), drin = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!drin && !(app.werkzeug && app.werkzeug.typ === g.typ)) app.nimmWerkzeug(g.typ);
      return;
    }
    /* Mit zittrigem Finger angetippt: Das Bauteil liegt noch am alten Platz, gemeint war ein Klick */
    var geaendert = g.ziel && app.setzeAb(g.el, g.ziel, g.ende);
    if (!geaendert && !g.typ && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 16) app.klickBauteil(g.el.id, null);
  };

  Ziehen.prototype.raeumeAuf = function () {
    var g = this.griff, alt = this.svg.querySelector('.blass');
    if (g.zieht) this.app.plan.sperre = true;
    if (g.bild) { g.bild.remove(); this.app.plan.zeigeSchraege(this.app.werkzeug && this.app.werkzeug.typ); }
    if (alt) alt.classList.remove('blass');
    this.svg.classList.remove('zieht');
    this.griff = null;
  };

  /* Zug beenden, alles bleibt, wie es war. Ergebnis: War einer im Gang? */
  Ziehen.prototype.brichAb = function () {
    var g = this.griff;
    if (g) this.raeumeAuf();
    return !!g && g.zieht;
  };

  /* Der Schaltplan wurde neu gezeichnet: Vorschau wieder anhängen, das Bauteil am alten Platz bleibt blass */
  Ziehen.prototype.erneuere = function () {
    var g = this.griff;
    if (!g || !g.bild) return;
    var alt = g.typ ? null : this.svg.querySelector('.bauteil[data-id="' + g.el.id + '"]');
    if (alt) alt.classList.add('blass');
    this.app.plan.zeigeSchraege(g.el.typ);
    this.svg.classList.add('zieht');
    this.svg.appendChild(g.bild);
  };

  SIM.Ziehen = Ziehen;
})();
