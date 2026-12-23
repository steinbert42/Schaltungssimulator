/* Messfenster: digitale Anzeigen aller Messgeräte. Lässt sich als eigenes Browserfenster abdocken.
   Bei Gleichspannung zeigt ein Messgerät einfach den Wert. Bei Wechselspannung wählt man, was es anzeigt
   (RMS, peak, AC, AV), siehe SIM.messarten in js/bauteile/bauteile.js. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};

  /* Das Aussehen steht hier und nicht in der CSS-Datei, damit das abgedockte Fenster
     auch ohne Webserver genauso aussieht. */
  var AUSSEHEN =
    '.anzeigen{display:flex;flex-wrap:wrap;gap:8px}' +
    '.anzeige{flex:0 1 auto;display:flex;align-items:stretch;background:var(--plan);border:1px solid var(--rand);border-radius:var(--ecke);overflow:hidden;font-family:var(--schrift);color:var(--text);font-size:14px}' +
    '.anzeige button{font:inherit;color:inherit;background:none;border:0;border-radius:0;cursor:pointer}' +
    '.anzeige .geraet{min-width:148px;display:flex;flex:1;justify-content:space-between;align-items:baseline;gap:10px;padding:7px 12px}' +
    '.anzeige.hervor{border-color:var(--akzent);box-shadow:0 0 0 1px var(--akzent)}' +
    '.anzeige .art{display:none}' +
    '.anzeige .zahl{font-variant-numeric:tabular-nums;font-size:24px;font-weight:600;line-height:1.3;white-space:nowrap}' +
    '.anzeige .zahl small{font-size:16px;font-weight:400}' +
    '.anzeige.strom .zahl{color:var(--rot)}.anzeige.spannung .zahl{color:var(--blau)}' +
    /* Knöpfe rechts neben der Anzeige: zwei übereinander, ab drei in zwei Spalten */
    '.anzeige .bereich{display:grid;border-left:1px solid var(--rand)}.anzeige .bereich.breit{grid-template-columns:1fr 1fr}' +
    '.anzeige .bereich button{min-width:46px;padding:0 7px;color:var(--leise);font-weight:600;line-height:1.2}' +
    '.anzeige .bereich button[aria-pressed=true]{background:var(--akzent-zart);color:var(--akzent-schrift)}' +
    '.anzeige.umschaltbar .geraet{flex-wrap:wrap;gap:0 10px}.anzeige .bedeutung{flex:1 0 100%;text-align:right;font-size:13px;line-height:1.3;color:var(--leise)}' +
    '.anzeige i{font-style:italic;font-weight:400}.anzeige sub{font-weight:400;line-height:0}.leer{color:var(--leise);font-size:14px;line-height:1.5;margin:0}';

  /* Großes eigenes Fenster, z. B. für einen zweiten Bildschirm oder den Beamer */
  var AUSSEHEN_FENSTER = 'body{padding:18px;min-height:100vh;box-sizing:border-box}' +
    '.anzeigen{gap:16px}.anzeige{flex:1 1 240px;font-size:20px}.anzeige .geraet{flex-wrap:wrap;gap:0 20px;padding:14px 20px;text-align:left}' +
    '.anzeige .art{display:block;flex:1 0 100%;color:var(--leise)}.anzeige .zahl{flex:1 0 100%;font-size:clamp(40px,11vw,96px)}.anzeige .zahl small{font-size:.5em}.anzeige .bereich button{min-width:64px}' +
    '.anzeige .bedeutung{text-align:left;font-size:20px}';

  /* Abgedockte Fenster haben keine CSS-Datei, sie bekommen die Farben des eingestellten Designs mit */
  var FARBNAMEN = ['bg', 'flaeche2', 'rand', 'text', 'leise', 'akzent', 'akzent-schrift', 'akzent-zart', 'rot', 'blau', 'plan', 'kanal1', 'kanal2',
    'led-rot', 'led-gelb', 'led-gruen', 'led-blau', 'led-weiss', 'ecke', 'schrift'];
  function farben() {
    var stil = getComputedStyle(document.documentElement);
    return ':root{' + FARBNAMEN.map(function (n) { return '--' + n + ':' + stil.getPropertyValue('--' + n); }).join(';') + '}body{margin:0;background:var(--bg)}';
  }

  function formel(name) {
    var t = String(name).split('_');
    return '<i>' + t[0] + '</i>' + (t[1] ? '<sub>' + t[1] + '</sub>' : '');
  }

  /* Was ein Messgerät gerade anzeigt */
  SIM.anzeigewert = function (erg, el) {
    return erg.kennwert(SIM.bauteile[el.typ].einheit === 'A' ? 'i' : 'u', el.id, erg.zeit ? SIM.messarten[SIM.messart(el)].wert : 'mittel');
  };

  /* Eigenes Browserfenster öffnen. Ergebnis: das Fenster oder null, wenn der Browser es blockiert */
  SIM.oeffneFenster = function (app, name, titel, masse, aussehen, geschlossen) {
    var f = window.open('', name, masse);
    if (!f) {
      app.melde('Der Browser hat das Fenster blockiert. Bitte Pop-ups für diese Seite erlauben.');
      return null;
    }
    f.document.open();
    f.document.write('<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>' + titel + '</title><style>' + farben() + aussehen + '</style></head><body></body></html>');
    f.document.close();
    f.focus();
    /* Wird das Fenster von Hand geschlossen, kommt der Inhalt zurück */
    var takt = setInterval(function () {
      if (!f.closed) return;
      clearInterval(takt);
      geschlossen(f);
    }, 400);
    window.addEventListener('pagehide', function () { if (!f.closed) f.close(); });
    return f;
  };

  function Messfenster(wurzel, app) {
    var self = this;
    this.app = app; this.wurzel = wurzel; this.fenster = null;
    if (!document.getElementById('messfenster-aussehen')) {
      var stil = document.createElement('style');
      stil.id = 'messfenster-aussehen';
      stil.textContent = AUSSEHEN;
      document.head.appendChild(stil);
    }
    this.inhalt = wurzel.querySelector('.inhalt');
    this.knopf = wurzel.querySelector('.abdocken');
    this.knopf.addEventListener('click', function () { self.fenster ? self.andocken() : self.abdocken(); });
    this.inhalt.addEventListener('click', function (e) { self.klick(e); });
  }

  Messfenster.prototype.klick = function (e) {
    var karte = e.target.closest('[data-id]'), bereich = e.target.closest('[data-messart]'), app = this.app;
    var el = karte ? app.schaltung.finde(karte.dataset.id) : null;
    if (!el) return;
    if (bereich) { el.messart = bereich.dataset.messart; app.aktualisiere(); }
    else app.waehleAus(el.id);
  };

  Messfenster.prototype.abdocken = function () {
    var self = this;
    this.fenster = SIM.oeffneFenster(this.app, 'messfenster', 'Messfenster', 'width=560,height=420', AUSSEHEN + AUSSEHEN_FENSTER, function (f) {
      if (self.fenster === f) { self.fenster = null; self.zeichne(); }
    });
    if (!this.fenster) return;
    this.fenster.document.body.addEventListener('click', function (e) { self.klick(e); });
    this.zeichne();
  };

  Messfenster.prototype.andocken = function () {
    var f = this.fenster;
    this.fenster = null;
    if (f) f.close();
    this.zeichne();
  };

  Messfenster.prototype.geraete = function () { return this.app.schaltung.elemente.filter(function (el) { return !!SIM.bauteile[el.typ].buchstabe; }); };

  Messfenster.prototype.html = function () {
    var app = this.app, erg = app.ergebnis, geraete = this.geraete(), M = SIM.messarten;
    geraete.sort(function (p, q) { return p.id.localeCompare(q.id, 'de', { numeric: true }); });
    if (!geraete.length) return '<p class="leer">In der Schaltung ist noch kein Multimeter.</p>';
    return '<div class="anzeigen">' + geraete.map(function (el) {
      var k = SIM.bauteile[el.typ], m = SIM.zahlen.messwert(SIM.anzeigewert(erg, el), k.einheit), art = SIM.messart(el), arten = app.messarten();
      var hell = app.hervor.indexOf(el.id) >= 0 || app.auswahl === el.id;
      if (arten.indexOf(art) < 0) arten = arten.concat(art); /* aus einer geöffneten Datei */
      return '<div class="anzeige ' + (k.einheit === 'A' ? 'strom' : 'spannung') + (erg.zeit ? ' umschaltbar' : '') + (hell ? ' hervor' : '') + '" data-id="' + el.id + '">' +
        '<button type="button" class="geraet" title="' + k.name + ' ' + el.id + '"><b>' + el.id + (el.groesse ? ' ' + formel(el.groesse) : '') + '</b><span class="art">' + k.name + '</span>' +
        '<span class="zahl">' + m.zahl + ' <small>' + m.einheit + '</small></span>' + (erg.zeit ? '<span class="bedeutung">' + M[art].name + '</span>' : '') + '</button>' +
        (erg.zeit ? '<span class="bereich' + (arten.length > 2 ? ' breit' : '') + '">' + arten.map(function (a) {
          return '<button type="button" data-messart="' + a + '" aria-pressed="' + (art === a) + '" title="' + M[a].name + '">' + M[a].knopf + '</button>';
        }).join('') + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  };

  Messfenster.prototype.zeichne = function () {
    if (this.fenster && this.fenster.closed) this.fenster = null;
    this.wurzel.hidden = !this.fenster && !this.geraete().length; /* ohne Multimeter bekommt der Schaltplan den Platz */
    if (this.fenster) {
      this.fenster.document.body.innerHTML = this.html();
      this.inhalt.innerHTML = '<p class="leer">Die Anzeigen stehen im eigenen Fenster.</p>';
    } else {
      this.inhalt.innerHTML = this.html();
    }
    this.knopf.textContent = this.fenster ? 'Zurückholen' : 'Eigenes Fenster';
  };

  SIM.Messfenster = Messfenster;
})();
