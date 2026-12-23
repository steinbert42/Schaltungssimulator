/* Wertefeld unter dem Schaltplan: Regler für die Werte, Auswahl des Typs, Infotext und Knöpfe zum gewählten Bauteil.
   Im freien Simulator steht es rechts neben dem Plan und kommt ohne Infotext aus. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};
  var PHASEN = [0, -120, 120]; /* Grad, für Drehstrom aus drei Quellen */

  function Werte(wurzel, app) {
    var self = this;
    this.wurzel = wurzel; this.app = app; this.aufbau = '';

    wurzel.addEventListener('input', function (e) {
      if (e.target.type !== 'range') return;
      var el = self.elementZu(e.target);
      if (el) { el.wert = self.liste(el)[Number(e.target.value)]; app.aktualisiere(); }
    });
    wurzel.addEventListener('change', function (e) {
      var el = e.target.tagName === 'SELECT' ? self.elementZu(e.target) : null, w = Number(e.target.value), t;
      if (!el) return;
      if (e.target.dataset.wahl === 'phase') { if (w) el.phase = w; else delete el.phase; }
      else {
        t = self.typen(el)[w];
        if (!t) return;
        if (SIM.bauteile[el.typ].typen) Object.assign(el, t); else el.modell = t.name;
      }
      app.aktualisiere();
    });
    wurzel.addEventListener('click', function (e) {
      var k = e.target.closest('button');
      if (!k) return;
      var el = self.elementZu(k);
      if (!el) return;
      if (k.dataset.stufe) {
        var l = self.liste(el), nr = l.indexOf(el.wert) + Number(k.dataset.stufe);
        if (nr >= 0 && nr < l.length) { el.wert = l[nr]; app.aktualisiere(); }
      } else if (k.dataset.tat === 'schalten') { el.zu = !el.zu; app.aktualisiere(); }
      else if (k.dataset.tat === 'drehen') { el.raus = !el.raus; app.aktualisiere(); }
      else if (k.dataset.tat === 'umpolen') { app.schaltung.umpolen(el.id); app.aktualisiere(); }
      else if (k.dataset.tat === 'wenden' || k.dataset.tat === 'spiegeln') app.wende(el, k.dataset.tat === 'spiegeln');
      else if (k.dataset.tat === 'entfernen') app.entferne(el.id);
      else if (k.dataset.tat === 'zeigen') app.waehleAus(el.id);
    });
  }

  Werte.prototype.elementZu = function (knoten) {
    var z = knoten.closest('[data-id]');
    return z ? this.app.schaltung.finde(z.dataset.id) : null;
  };

  /* Einstellbare Werte. Ein abweichender Wert (z. B. aus einer Datei) wird einsortiert. */
  Werte.prototype.liste = function (el) {
    var l = (el.werte || SIM.bauteile[el.typ].werte).slice();
    if (l.indexOf(el.wert) < 0) { l.push(el.wert); l.sort(function (p, q) { return p - q; }); }
    return l;
  };

  /* Auswählbare Typen: Nennwerte aus dem Katalog (Lampe, PWM-Quelle), sonst Modelle aus der Bibliothek (Dioden,
     Transistoren). el.typen schränkt die Auswahl der Modelle ein. */
  Werte.prototype.typen = function (el) {
    if (SIM.bauteile[el.typ].typen) return SIM.bauteile[el.typ].typen;
    if (!SIM.istDiode(el) && !SIM.istTransistor(el)) return [];
    return SIM.bibliothek.liste(el.typ).filter(function (m) { return !el.typen || el.typen.indexOf(m.name) >= 0; });
  };
  Werte.prototype.auswahl = function (el) {
    var k = SIM.bauteile[el.typ];
    return '<select aria-label="Typ von ' + el.id + '">' + this.typen(el).map(function (t, nr) {
      var jetzt = k.typen ? Object.keys(t).every(function (w) { return t[w] === el[w]; }) : t === SIM.modellVon(el);
      return '<option value="' + nr + '"' + (jetzt ? ' selected' : '') + '>' + SIM.sicher(k.typname(t)) + '</option>';
    }).join('') + '</select>';
  };
  Werte.prototype.phasenwahl = function (el) {
    var jetzt = el.phase || 0;
    return '<label class="phase">Phase <select data-wahl="phase">' + (PHASEN.indexOf(jetzt) < 0 ? PHASEN.concat(jetzt) : PHASEN).map(function (w) {
      return '<option value="' + w + '"' + (w === jetzt ? ' selected' : '') + '>' + SIM.zahlen.grad(w) + '</option>';
    }).join('') + '</select></label>';
  };

  Werte.prototype.zeile = function (el, regelbar) {
    var k = SIM.bauteile[el.typ], html = '<div class="wertzeile" data-id="' + el.id + '"><button type="button" class="name" data-tat="zeigen">' + el.id + '</button>';
    if (!k.werte) return html + (regelbar && this.typen(el).length > 1 ? this.auswahl(el) : '<span class="fest">' + SIM.sicher(k.name) + '</span>') + (this.app.darfDrehen(el) ? '<button type="button" data-tat="umpolen">' + k.drehbar + '</button>' : '') + '</div>';
    if (!regelbar) return html + '<span class="fest">' + k.name + ', fest eingestellt</span><output></output></div>';
    return html + '<button type="button" class="stufe" data-stufe="-1" aria-label="' + el.id + ' kleiner">−</button>' +
      '<input type="range" min="0" max="' + (this.liste(el).length - 1) + '" step="1" aria-label="' + k.name + ' ' + el.id + '">' +
      '<button type="button" class="stufe" data-stufe="1" aria-label="' + el.id + ' größer">+</button><output></output></div>';
  };

  /* Auswahl des Typs und Knöpfe zum gewählten Bauteil. schon: Es hat bereits eine eigene Reglerzeile. */
  Werte.prototype.knoepfe = function (el, darf, schon) {
    var app = this.app, k = SIM.bauteile[el.typ], html = '';
    function knopf(tat, text) { html += '<button type="button" data-tat="' + tat + '">' + text + '</button>'; }
    if (!schon && darf && el.eigen && !el.unbekannt && this.typen(el).length) html += this.auswahl(el);
    if (app.modul.frei && el.typ === 'wechselquelle') html += this.phasenwahl(el);
    if (el.typ === 'lampe' && !app.lampenFest()) knopf('drehen', el.raus ? 'Lampe eindrehen' : 'Lampe herausdrehen');
    if (el.typ === 'schalter') knopf('schalten', el.zu ? 'Öffnen' : 'Schließen');
    if (app.darfDrehen(el) && (!schon || k.werte)) knopf('umpolen', k.drehbar);
    if (el.c && el.eigen && app.schaltung.feld) { knopf('wenden', 'Drehen'); knopf('spiegeln', 'Spiegeln'); }
    if (el.typ === 'oszi' && el.eigen) knopf('umpolen', 'Anschlüsse tauschen');
    else if (el.eigen && SIM.istMessgeraet(el)) knopf('umpolen', 'Umpolen');
    if (el.eigen) knopf('entfernen', 'Entfernen');
    return html;
  };

  Werte.prototype.zeichne = function () {
    var self = this, app = this.app, s = app.schaltung, B = SIM.bauteile, html = '';
    var dauerhaft = app.dauerRegler().map(function (id) { return s.finde(id); }).filter(Boolean);
    var gewaehlt = app.auswahl ? s.finde(app.auswahl) : null;

    dauerhaft.forEach(function (el) { html += self.zeile(el, true); });
    if (gewaehlt) {
      var k = B[gewaehlt.typ], darf = app.darfAendern(gewaehlt), schon = dauerhaft.indexOf(gewaehlt) >= 0, knoepfe = this.knoepfe(gewaehlt, darf, schon);
      var regler = !schon && k.werte ? this.zeile(gewaehlt, darf) : '';
      if (knoepfe) knoepfe = '<div class="knopfzeile">' + knoepfe + '</div>';
      if (app.modul.frei) {
        html += '<h2>' + k.name + (gewaehlt.typ === 'leitung' ? '' : ' ' + gewaehlt.id) + '</h2>' + regler + '<div class="auswahl" data-id="' + gewaehlt.id + '">' + knoepfe + '</div>';
      } else {
        html += regler + '<div class="auswahl" data-id="' + gewaehlt.id + '"><p><b>' + k.name + ' ' + gewaehlt.id + '.</b> ' + SIM.zahlen.zusammen(SIM.sicher(k.info[app.niveau](gewaehlt, app.ergebnis))) + '</p>' + knoepfe + '</div>';
      }
    } else if (app.modul.frei) {
      html = '<p class="leer">' + (s.elemente.length ? 'Tippe auf ein Bauteil, um es einzustellen. Mit dem Finger oder der Maus kannst du es verschieben.'
        : 'Zieh ein Bauteil von oben in den Plan. Oder tippe zuerst auf das Bauteil und dann auf einen Platz.') + '</p>';
    } else if (!html && !app.werkzeug) {
      html = '<p class="leer">Tippe auf ein Bauteil, um mehr darüber zu erfahren.</p>';
    }

    /* Nur bei geändertem Aufbau neu schreiben, sonst verliert der Regler beim Ziehen den Finger */
    if (html !== this.aufbau) { this.wurzel.innerHTML = html; this.aufbau = html; }
    this.wurzel.querySelectorAll('.wertzeile').forEach(function (z) {
      var el = s.finde(z.dataset.id), regler = z.querySelector('input'), l;
      if (!el || !B[el.typ].werte) return;
      l = self.liste(el);
      if (regler) { regler.max = l.length - 1; regler.value = l.indexOf(el.wert); regler.setAttribute('aria-valuetext', B[el.typ].beschriftung(el)); }
      z.querySelector('output').textContent = B[el.typ].beschriftung(el);
    });
  };

  SIM.Werte = Werte;
})();
