/* Erklär- und Auftragsfenster.
   Ein Schritt hat: titel, text, pruefungen, tipps, merke, info (siehe module/*.js).
   Mit messarten: ['rms', 'peak', 'ac', 'av'] bekommt das Messfenster in diesem Schritt andere Knöpfe als sonst,
   die Namen stehen in js/bauteile/bauteile.js. An einem Bauteil der Schaltung schränkt typen: ['BC547B', 'BD139'] die
   Auswahl der Modelle ein, unbekannt: true versteckt seine Werte.
   Arten von Prüfungen:
     zustand  test(z, st) prüft Schaltung und Messgeräte (z: siehe js/kern/zustand.js)
     zahl     soll, toleranz, fehler: typische falsche Werte mit Hinweis
     wahl     eine Antwort aus optionen, mit bild: Kurvenbilder statt Text
     auswahl  mehrere Bauteile aus ids, soll: die richtigen
     pfeile, stimmt, text

   Reihenfolge: Mit nach: 'rechnung' zählt ein Punkt der Art zustand erst, wenn der Punkt mit name: 'rechnung'
   erledigt ist. Punkte lassen sich deshalb frei einfügen, löschen und umstellen. Gibt es den Namen nicht mehr,
   zählt der Punkt sofort.

   Schreibweise in den Texten:
   [[R1]] oder [[E1,E2|die Lampen]]  zeigt die Bauteile im Schaltplan
   {U_ges}                           Formelzeichen mit Index
   <table class="daten">             Tabelle, z. B. mit Angaben aus dem Datenblatt */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};

  function setze(t) {
    return SIM.zahlen.zusammen(t)
      .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, function (_, ids, text) {
        return '<button type="button" class="zeige" data-zeige="' + ids + '">' + (text || ids) + '</button>';
      })
      .replace(/\{([A-Za-zûîΑ-ωϑ]+)(?:_([A-Za-z0-9]+))?\}/g, function (_, z, index) {
        return '<span class="fz"><i>' + z + '</i>' + (index ? '<sub>' + index + '</sub>' : '') + '</span>';
      });
  }

  function Auftraege(wurzel, app) {
    var self = this;
    this.wurzel = wurzel; this.app = app;
    wurzel.addEventListener('click', function (e) { self.klick(e); });
    wurzel.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); self.pruefeZahl(Number(e.target.closest('[data-pruefung]').dataset.pruefung)); }
    });
    wurzel.addEventListener('input', function (e) {
      var p = e.target.closest('[data-pruefung]');
      if (!p) return;
      self.stand().eingabe[p.dataset.pruefung] = e.target.value;
      var knopf = p.querySelector('.vergleichen');
      if (knopf) knopf.disabled = e.target.value.trim().length < 15;
    });
    /* Bauteil im Schaltplan zeigen, solange man auf dem Wort steht */
    function zeige(e) {
      var z = e.target.closest ? e.target.closest('.zeige') : null;
      app.hebeHervor(z ? z.dataset.zeige.split(',') : self.angekreuzt());
    }
    wurzel.addEventListener('mouseover', zeige);
    wurzel.addEventListener('focusin', zeige);
    wurzel.addEventListener('mouseleave', function () { app.hebeHervor(self.angekreuzt()); });
  }

  Auftraege.prototype.schritt = function () { return this.app.schritte[this.app.nr]; };
  Auftraege.prototype.stand = function (nr) {
    var app = this.app, n = nr === undefined ? app.nr : nr;
    if (!app.stand[n]) app.stand[n] = { fertig: {}, eingabe: {}, meldung: {}, tipps: 0 };
    return app.stand[n];
  };
  Auftraege.prototype.istFertig = function (nr) {
    var st = this.app.stand[nr], p = this.app.schritte[nr].pruefungen || [];
    if (!st) return false;
    return p.length ? p.every(function (_, k) { return st.fertig[k]; }) : !!st.gesehen;
  };

  function gewaehlte(p, eingabe) { return p.ids.filter(function (id) { return (eingabe || {})[id]; }); }
  /* Bauteile, die in einer noch offenen Auswahl angetippt sind. Sie bleiben im Schaltplan markiert. */
  Auftraege.prototype.angekreuzt = function () {
    var st = this.stand(), ids = [];
    if (this.app.eigene) return ids;
    (this.schritt().pruefungen || []).forEach(function (p, k) { if (p.art === 'auswahl' && !st.fertig[k]) ids = ids.concat(gewaehlte(p, st.eingabe[k])); });
    return ids;
  };

  /* Merkt sich das Feld mit dem Tastaturfokus. Die zurückgegebene Funktion stellt ihn nach dem Neuzeichnen wieder her. */
  function merkeFokus(wurzel) {
    var f = document.activeElement, block = f && wurzel.contains(f) ? f.closest('[data-pruefung]') : null;
    if (!block) return function () {};
    var wahl = ['button', 'input', 'textarea'].map(function (t) { return '[data-pruefung="' + block.dataset.pruefung + '"] ' + t; }).join(',');
    var nr = Array.prototype.indexOf.call(wurzel.querySelectorAll(wahl), f);
    return function () {
      var neu = wurzel.querySelectorAll(wahl)[nr];
      if (neu && !neu.disabled) neu.focus({ preventScroll: true });
    };
  }

  /* Neues im Auftragsfenster ins Bild rollen: die Rückmeldung oder, wenn der Auftrag gerade
     fertig geworden ist, den Merksatz mit dem Knopf „Weiter“ */
  Auftraege.prototype.zeigeNeues = function (wahl, warFertig) {
    var w = this.wurzel, ziel;
    if (!warFertig && this.istFertig(this.app.nr)) wahl = '.unten';
    ziel = wahl ? w.querySelector(wahl) : null;
    if (!ziel) return;
    var fenster = w.getBoundingClientRect(), stelle = ziel.getBoundingClientRect();
    if (stelle.bottom > fenster.bottom - 12) w.scrollTop += stelle.bottom - fenster.bottom + 12;
    else if (stelle.top < fenster.top) w.scrollTop -= fenster.top - stelle.top + 12;
  };

  /* ---------- Zeichnen ---------- */
  Auftraege.prototype.zeichne = function () {
    var self = this, app = this.app, s = this.schritt(), st = this.stand(), html = '', fokus = merkeFokus(this.wurzel);
    st.gesehen = true;

    html += '<nav class="schritte" aria-label="Aufträge">' + app.schritte.map(function (x, k) {
      return '<button type="button" data-schritt="' + k + '" class="' + (k === app.nr ? 'jetzt' : '') + (self.istFertig(k) ? ' fertig' : '') + '" title="' + x.titel + '"' + (k === app.nr ? ' aria-current="step"' : '') + '>' + (k + 1) + '</button>';
    }).join('') + '</nav>';

    if (app.eigene) {
      this.wurzel.innerHTML = html + '<h2>Geöffnete Schaltung</h2><p>Du arbeitest mit einer Schaltung aus einer Datei. Werte ändern und Messgeräte anschließen geht wie gewohnt.</p>' +
        '<div class="knopfzeile"><button type="button" class="haupt" data-schritt="' + app.nr + '">Zurück zum Auftrag ' + (app.nr + 1) + '</button></div>';
      return;
    }

    html += '<h2>' + (app.nr + 1) + '. ' + s.titel + '</h2><div class="erklaerung">' + setze(s.text || '') + '</div>';
    (s.pruefungen || []).forEach(function (p, k) { html += self.pruefungHtml(p, k, st); });

    if (s.tipps && s.tipps.length) {
      html += '<div class="tipps">';
      for (var t = 0; t < st.tipps; t++) html += '<p><b>Tipp ' + (t + 1) + ':</b> ' + setze(s.tipps[t]) + '</p>';
      if (st.tipps < s.tipps.length) html += '<button type="button" class="tipp">' + (st.tipps ? 'Noch ein Tipp' : 'Tipp anzeigen') + '</button>';
      html += '</div>';
    }
    if (s.info) {
      s.info.forEach(function (i) { html += '<details class="info"><summary>' + i.titel + '</summary><div>' + setze(i.text) + '</div></details>'; });
    }

    var fertig = this.istFertig(app.nr), letzter = app.nr === app.schritte.length - 1;
    if (s.merke) html += '<div class="merke"' + (fertig ? '' : ' hidden') + '><b>Merke:</b> ' + setze(s.merke) + '</div>';
    if (letzter) html += '<div class="abschluss"' + (fertig ? '' : ' hidden') + '>Das war der letzte Auftrag. Wechsle oben das Niveau oder wähle ein anderes Thema.</div>';
    html += '<div class="knopfzeile unten">' +
      (app.nr > 0 ? '<button type="button" data-schritt="' + (app.nr - 1) + '">Zurück</button>' : '<span></span>') +
      (letzter ? '' : '<button type="button" class="weiter' + (fertig ? ' haupt' : '') + '" data-schritt="' + (app.nr + 1) + '">Weiter</button>') + '</div>';
    this.wurzel.innerHTML = html;
    fokus();
  };

  var PRUEFEN = '<button type="button" class="pruefen">Prüfen</button>';

  Auftraege.prototype.pruefungHtml = function (p, k, st) {
    var fertig = !!st.fertig[k], buchstabe = String.fromCharCode(97 + k), m = st.meldung[k], aus = fertig ? ' disabled' : '';
    var kopf = '<div class="frage">' + setze(p.text) + '</div>', inhalt = '';

    if (p.art === 'zahl') {
      inhalt = '<div class="eingabe">' + (p.groesse ? '<label for="ein' + k + '">' + setze(p.groesse) + ' = </label>' : '') +
        '<input id="ein' + k + '" type="text" inputmode="decimal" autocomplete="off" size="7" value="' + String(st.eingabe[k] || '').replace(/"/g, '&quot;') + '"' + (fertig ? ' readonly' : '') + ' aria-label="Zahlenwert">' + (p.einheit ? ' <span>' + p.einheit + '</span>' : '') +
        (fertig ? '' : ' ' + PRUEFEN) + '</div>';
    } else if (p.art === 'wahl') {
      inhalt = '<div class="wahl' + (p.optionen[0].bild ? ' bilder' : '') + '">' + p.optionen.map(function (o, nr) {
        var gewaehlt = st.eingabe[k] === nr;
        return '<button type="button" data-option="' + nr + '" class="' + (gewaehlt ? (fertig ? 'richtig' : 'falsch') : '') + '"' + aus + '>' + (o.bild || '') + (o.text ? '<span>' + setze(o.text) + '</span>' : '') + '</button>';
      }).join('') + '</div>';
    } else if (p.art === 'auswahl') {
      inhalt = '<div class="mehrfach">' + p.ids.map(function (id) {
        return '<button type="button" data-bauteil="' + id + '" aria-pressed="' + !!(st.eingabe[k] || {})[id] + '"' + aus + '>' + id + '</button>';
      }).join('') + '</div>' + (fertig ? '' : PRUEFEN);
    } else if (p.art === 'pfeile') {
      inhalt = '<table class="pfeile"><tbody>' + p.zeilen.map(function (z, nr) {
        var w = (st.eingabe[k] || {})[nr], geprueft = (st.geprueft || {})[k];
        return '<tr class="' + (geprueft && w ? (w === z.soll ? 'richtig' : 'falsch') : '') + '"><td>' + setze(z.text) + '</td><td>' + [['auf', '↑', 'wird größer'], ['gleich', '=', 'bleibt gleich'], ['ab', '↓', 'wird kleiner']].map(function (o) {
          return '<button type="button" data-zeile="' + nr + '" data-wert="' + o[0] + '" title="' + o[2] + '" aria-label="' + o[2] + '" aria-pressed="' + (w === o[0]) + '"' + aus + '>' + o[1] + '</button>';
        }).join('') + '</td></tr>';
      }).join('') + '</tbody></table>' + (fertig ? '' : PRUEFEN);
    } else if (p.art === 'stimmt') {
      inhalt = '<div class="aussagen">' + p.aussagen.map(function (a, nr) {
        var w = (st.eingabe[k] || {})[nr];
        return '<div class="aussage' + (fertig ? ' richtig' : '') + '"><p>' + setze(a.text) + '</p><div>' +
          [[true, 'stimmt'], [false, 'stimmt nicht']].map(function (o) {
            return '<button type="button" data-zeile="' + nr + '" data-wert="' + o[0] + '" aria-pressed="' + (w === o[0]) + '"' + aus + '>' + o[1] + '</button>';
          }).join('') + '</div>' + (fertig ? '<p class="rueck">' + setze(a.antwort) + '</p>' : '') + '</div>';
      }).join('') + '</div>' + (fertig ? '' : PRUEFEN);
    } else if (p.art === 'text') {
      var t = String(st.eingabe[k] || '');
      inhalt = '<textarea rows="3" aria-label="Antwort">' + t.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</textarea>' +
        (fertig ? '<div class="beispiel"><b>Beispielantwort:</b> ' + setze(p.beispiel) + '</div>'
          : '<button type="button" class="vergleichen"' + (t.trim().length < 15 ? ' disabled' : '') + '>Mit der Beispielantwort vergleichen</button>');
    }
    return '<div class="pruefung art-' + p.art + (fertig ? ' fertig' : '') + '" data-pruefung="' + k + '"><span class="marke" aria-hidden="true">' + (fertig ? '✓' : buchstabe) + '</span><div class="koerper">' +
      kopf + inhalt + '<div class="rueckmeldung ' + (m ? m.art : '') + '" role="status">' + (m ? setze(m.text) : '') + '</div></div></div>';
  };

  /* ---------- Bedienen ---------- */
  Auftraege.prototype.klick = function (e) {
    var z = e.target.closest('button'), app = this.app, st = this.stand(), self = this;
    if (!z) return;
    if (z.dataset.schritt !== undefined) { app.geheZu(Number(z.dataset.schritt)); return; }
    if (z.classList.contains('zeige')) { app.hebeHervor(z.dataset.zeige.split(',')); return; }
    if (z.classList.contains('tipp')) { st.tipps++; this.zeichne(); return; }

    var block = z.closest('[data-pruefung]');
    if (!block) return;
    var k = Number(block.dataset.pruefung), p = this.schritt().pruefungen[k];
    if (p.art === 'zahl') this.pruefeZahl(k);
    else if (p.art === 'wahl') {
      var o = p.optionen[Number(z.dataset.option)];
      var ok = typeof o.ok === 'function' ? o.ok(app.zustand()) : !!o.ok;
      st.eingabe[k] = Number(z.dataset.option);
      this.melde(k, ok, o.antwort || (ok ? p.richtig || 'Richtig.' : p.falsch || 'Das passt noch nicht.'));
      /* Bei der Fehlersuche wandert der Fehler nach einer falschen Antwort weiter, Raten hilft also nicht */
      if (!ok && p.nachFehler) { p.nachFehler(app.schaltung); app.aktualisiere(); }
    } else if (p.art === 'auswahl') {
      if (z.dataset.bauteil) {
        st.eingabe[k] = Object.assign({}, st.eingabe[k]);
        st.eingabe[k][z.dataset.bauteil] = !st.eingabe[k][z.dataset.bauteil];
        delete st.meldung[k];
        this.zeichne();
      } else {
        var wahl = gewaehlte(p, st.eingabe[k]), stimmt = wahl.length === p.soll.length && p.soll.every(function (id) { return wahl.indexOf(id) >= 0; });
        if (!wahl.length) { this.melde(k, false, 'Tippe zuerst auf die passenden Bauteile.'); return; }
        this.melde(k, stimmt, stimmt ? p.antwort || 'Richtig.' : p.falsch || 'Das passt noch nicht.');
      }
      app.hebeHervor(this.angekreuzt());
    } else if (p.art === 'pfeile') {
      if (z.dataset.zeile !== undefined) {
        st.eingabe[k] = Object.assign({}, st.eingabe[k]);
        st.eingabe[k][z.dataset.zeile] = z.dataset.wert;
        if (st.geprueft) st.geprueft[k] = false;
        delete st.meldung[k];
        this.zeichne();
      } else {
        var werte = st.eingabe[k] || {};
        if (p.zeilen.some(function (_, nr) { return !werte[nr]; })) { this.melde(k, false, 'Wähle in jeder Zeile einen Pfeil.'); return; }
        st.geprueft = st.geprueft || {};
        st.geprueft[k] = true;
        var gut = p.zeilen.filter(function (x, nr) { return werte[nr] === x.soll; }).length;
        this.melde(k, gut === p.zeilen.length, gut === p.zeilen.length ? (p.antwort || 'Richtig.') : gut + ' von ' + p.zeilen.length + ' Zeilen sind richtig. Ändere den Wert in der Schaltung und beobachte die Anzeigen.');
      }
    } else if (p.art === 'stimmt') {
      /* Verraten wird nur, wie viele Antworten richtig sind. Durchklicken hilft so nicht weiter. */
      if (z.dataset.zeile !== undefined) {
        st.eingabe[k] = Object.assign({}, st.eingabe[k]);
        st.eingabe[k][z.dataset.zeile] = z.dataset.wert === 'true';
        delete st.meldung[k];
        this.zeichne();
      } else {
        var antworten = st.eingabe[k] || {}, anzahl = p.aussagen.length;
        if (p.aussagen.some(function (_, nr) { return antworten[nr] === undefined; })) { this.melde(k, false, 'Entscheide zuerst bei jeder Aussage.'); return; }
        var stimmen = p.aussagen.filter(function (a, nr) { return antworten[nr] === a.soll; }).length;
        this.melde(k, stimmen === anzahl, stimmen === anzahl ? 'Alles richtig.' : stimmen + ' von ' + anzahl + ' Antworten sind richtig. Geh die Aussagen mit der Schaltung noch einmal durch.');
      }
    } else if (p.art === 'text' && z.classList.contains('vergleichen')) {
      var warFertig = self.istFertig(app.nr);
      st.fertig[k] = true;
      self.zeichne();
      self.zeigeNeues('[data-pruefung="' + k + '"] .beispiel', warFertig);
    }
  };

  Auftraege.prototype.pruefeZahl = function (k) {
    var p = this.schritt().pruefungen[k], st = this.stand();
    if (st.fertig[k]) return;
    /* 1.100 kann 1,1 oder elfhundert heißen, beides wird geprüft */
    var x = [SIM.zahlen.liesEingabe(st.eingabe[k] || '', p.einheit), SIM.zahlen.mitTausenderpunkt(st.eingabe[k] || '')].filter(function (w) { return !isNaN(w); });
    if (!x.length) { this.melde(k, false, 'Gib eine Zahl ein, ohne Rechnung und ohne andere Einheit.'); return; }
    var zustand = this.app.zustand();
    var soll = typeof p.soll === 'function' ? p.soll(zustand) : p.soll, tol = p.toleranz === undefined ? 0.02 : p.toleranz;
    function trifft(w, t) { return x.some(function (y) { return Math.abs(y - w) <= Math.abs(w) * t + 1e-9; }); }
    if (trifft(soll, tol)) { this.melde(k, true, p.antwort || 'Richtig.'); return; }
    var treffer = (p.fehler || []).filter(function (f) { return trifft(typeof f.wert === 'function' ? f.wert(zustand) : f.wert, 0.02); })[0];
    var text = treffer ? treffer.text
      : (trifft(soll * 1000, 0.02) || trifft(soll / 1000, 0.02)) ? 'Die Ziffern stimmen. Achte auf die Einheit, zum Beispiel mA und A.'
        : (p.falsch || 'Das passt noch nicht. Prüfe deine Rechnung.');
    this.melde(k, false, text);
  };

  Auftraege.prototype.melde = function (k, gut, text) {
    var st = this.stand(), warFertig = this.istFertig(this.app.nr);
    st.meldung[k] = { art: gut ? 'gut' : 'nicht', text: text };
    if (gut) st.fertig[k] = true;
    this.zeichne();
    this.zeigeNeues('[data-pruefung="' + k + '"] .rueckmeldung', warFertig);
    /* Falsche Zahl markieren, dann lässt sie sich gleich überschreiben */
    var feld = this.wurzel.querySelector('[data-pruefung="' + k + '"] input:not([readonly])');
    if (feld) feld.select();
  };

  /* Nach jeder Änderung der Schaltung: Welche Aufbau-Aufträge sind jetzt erfüllt? */
  Auftraege.prototype.pruefeZustand = function () {
    var app = this.app, st = this.stand(), neu = false, warFertig = this.istFertig(app.nr), liste = this.schritt().pruefungen || [];
    if (app.eigene) return;
    var z = app.zustand();
    function istDran(p) { return !p.nach || liste.every(function (q, k) { return q.name !== p.nach || st.fertig[k]; }); }
    liste.forEach(function (p, k) {
      if (p.art !== 'zustand' || st.fertig[k] || !istDran(p)) return;
      try { if (p.test(z, st)) { st.fertig[k] = true; neu = true; } }
      catch (f) { /* Fehler in der Datei des Themas, z. B. ein Kennzeichen, das es in der Schaltung nicht gibt */
        if (st.meldung[k]) return;
        st.meldung[k] = { art: 'nicht', text: 'Dieser Punkt lässt sich nicht prüfen: ' + SIM.sicher(f.message) };
        neu = true;
        setTimeout(function () { throw f; }); /* damit die Stelle in der Konsole steht */
      }
    });
    if (neu) { this.zeichne(); this.zeigeNeues(null, warFertig); }
  };

  SIM.Auftraege = Auftraege;
  SIM.setzeText = setze;
})();
