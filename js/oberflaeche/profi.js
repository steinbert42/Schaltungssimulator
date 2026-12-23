/* Profi-Ansicht: Einstellungen und Ergebnis der Simulation, Netzliste und Modelle speichern und öffnen.
   Die Einstellungen werden vorerst nur angezeigt. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};

  var sicher = SIM.sicher;

  var BEDEUTUNG = [
    ['reltol', '', 'zulässige relative Änderung zwischen zwei Iterationen'],
    ['vntol', 'V', 'zulässige Änderung einer Knotenspannung'],
    ['abstol', 'A', 'zulässige Änderung eines Zweigstroms'],
    ['gmin', 'S', 'Leitwert parallel zu jedem PN-Übergang'],
    ['gshunt', 'S', 'Leitwert von jedem Knoten nach Masse, hält offene Knoten fest'],
    ['itl1', '', 'höchste Zahl an Iterationen für den Arbeitspunkt'],
    ['itl4', '', 'höchste Zahl an Iterationen je Zeitpunkt'],
    ['schritte', '', 'Zeitpunkte je Periode'],
    ['perioden', '', 'höchste Zahl an Perioden zum Einschwingen'],
    ['einschwing', 'V', 'eingeschwungen, wenn sich die Kondensatorspannungen je Periode um weniger ändern'],
    ['iabbruch', 'A', 'Kurzschluss: Das Einschwingen endet, wenn eine Quelle drei Perioden lang mehr liefert'],
    ['aufwand', '', 'höchster Rechenaufwand beim Einschwingen, Iterationen mal (Gleichungen + 10)²']
  ];

  function zahl(x) {
    if (x >= 1 && x < 1e6) return String(x);
    var t = x.toExponential().split('e');
    return t[0].replace('.', ',') + ' · 10<sup>' + t[1].replace('-', '−').replace('+', '') + '</sup>';
  }

  function netzlistentext(app) {
    return SIM.netzliste.schreibe(app.ergebnis.netz, 'Schaltungssimulator: ' + app.modul.titel, SIM.anordnung.lageSchreiben(app.schaltung));
  }

  function tabelle(kopf, zeilen) {
    return '<table>' + (kopf ? '<thead><tr>' + kopf.map(function (k) { return '<th>' + k + '</th>'; }).join('') + '</tr></thead>' : '') + '<tbody>' +
      zeilen.map(function (z) { return '<tr>' + z.map(function (w, nr) { return '<td' + (nr === 1 ? ' class="wert"' : '') + '>' + w + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }

  function knotentabelle(erg) {
    var l = erg.loesung, Z = SIM.zahlen;
    if (!l || !l.ok) return '<p>Kein Ergebnis.</p>';
    function spannung(u) {
      if (!l.T) return Z.dezimal(u, 3) + ' V';
      var summe = u.reduce(function (s, w) { return s + w; }, 0);
      return Z.dezimal(summe / u.length, 2) + ' V (' + Z.dezimal(Math.min.apply(null, u), 1) + ' bis ' + Z.dezimal(Math.max.apply(null, u), 1) + ')';
    }
    return tabelle(['Knoten', l.T ? 'Mittelwert (Bereich)' : 'Spannung', 'angeschlossen'], ['0'].concat(l.knoten).map(function (k) {
      var teile = erg.netz.elemente.filter(function (e) { return e.knoten.indexOf(k) >= 0; }).map(function (e) { return e.id; });
      return [sicher(k) + (k === '0' ? ' (Masse)' : ''), spannung(l.u[k]), sicher(teile.join(', '))];
    })) + (erg.status !== 'ok' ? '<p>Rechenergebnis vor dem Abschalten der Quelle.</p>' : '');
  }

  /* Modelle der Dioden und Transistoren in der Schaltung mit ihren Spice-Parametern */
  function modelltabelle(erg) {
    var modelle = {};
    erg.netz.elemente.forEach(function (e) { if (e.modell) modelle[e.modell.name] = e.modell; });
    return Object.keys(modelle).map(function (name) { return '<p class="klein"><b>' + sicher(name) + '</b> ' + SIM.netzliste.modelltext(modelle[name]) + '</p>'; }).join('');
  }

  function zeige(app) {
    var erg = app.ergebnis, l = erg.loesung, E = Object.assign({}, SIM.kern.STANDARD, app.einstellungen), M = SIM.modell, Z = SIM.zahlen;
    /* Bei der Fehlersuche und bei unbekannten Bauteilen würde die Netzliste die Lösung verraten */
    var gesperrt = app.fehlerVersteckt() || app.schaltung.elemente.some(function (el) { return !!el.unbekannt; }), zeit = l && l.ok && l.T, verfahren;

    verfahren = zeit ? 'Zeitverlauf (<code>.tran</code>) über eine Periode im eingeschwungenen Zustand, Integration nach Gear 2. Ordnung.' : 'Arbeitspunkt (<code>.op</code>) mit dem Knotenpotenzialverfahren wie in Spice.';
    if (l && !gesperrt) {
      verfahren += ' Gleichungen: ' + l.groesse + ', Iterationen: ' + l.iterationen + '.';
      if (zeit) verfahren += ' Zeitschritt: ' + Z.wert(Number((l.T / l.n).toPrecision(3)), 's') + ', gerechnete Perioden: ' + (l.perioden + 1) + '.' + (l.eingeschwungen ? '' : ' Der Zustand ist noch nicht ganz eingeschwungen.');
    }

    var inhalt = SIM.dialog.zeige(
      '<h2>Profi-Ansicht: Simulation</h2>' +
      '<div class="profi-spalten"><section><h3>Rechenverfahren</h3><p>' + verfahren + '</p>' +
      tabelle(['Einstellung', 'Wert', 'Bedeutung'], BEDEUTUNG.map(function (b) { return ['<code>' + b[0] + '</code>', zahl(E[b[0]]) + ' ' + b[1], b[2]]; })) +
      '<p class="klein">Die Einstellungen werden im Moment nur angezeigt.</p>' +
      '<h3>Modelle</h3>' + tabelle(null, [
        ['Strommesser', Z.wert(M.strommesser, 'Ω')], ['Spannungsmesser', Z.wert(M.spannungsmesser, 'Ω')], ['Oszilloskop mit Tastkopf', Z.wert(M.oszi, 'Ω')],
        ['Schalter geschlossen / offen', Z.wert(M.kontaktZu, 'Ω') + ' / ' + Z.wert(M.kontaktAuf, 'Ω')], ['Lampe', 'fester Widerstand'], ['Quellen', 'ohne Innenwiderstand']
      ]) + (gesperrt ? '' : modelltabelle(erg)) + '</section>' +
      '<section><h3>Knotenspannungen</h3>' + (gesperrt ? '<p>In diesem Auftrag sollst du etwas durch Messen herausfinden. Netzliste und Knotenspannungen würden es verraten und sind deshalb ausgeblendet.</p>' : knotentabelle(erg)) +
      '<h3>Netzliste</h3>' + (gesperrt ? '' : '<textarea readonly rows="12" spellcheck="false" aria-label="Netzliste">' + sicher(netzlistentext(app)) + '</textarea>') +
      '<div class="knopfzeile">' + (gesperrt ? '' : '<button type="button" class="speichern">Als Datei speichern</button>') + '<button type="button" class="oeffnen">Datei öffnen</button></div>' +
      '<p class="klein">Format: Spice-Netzliste (<code>.cir</code>), lesbar mit LTspice und ngspice. Modelle für Dioden und Transistoren lassen sich auch aus einer Bibliothek (<code>.lib</code>) laden.</p><div class="ladefehler" role="alert"></div></section></div>', 'breit');

    inhalt.querySelector('.oeffnen').addEventListener('click', function () { waehleDatei(app, inhalt.querySelector('.ladefehler')); });
    var speichern = inhalt.querySelector('.speichern');
    if (speichern) speichern.addEventListener('click', function () { speichere(app); });
  }

  /* ---------- Dateien ---------- */
  function speichere(app) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([netzlistentext(app)], { type: 'text/plain' }));
    a.download = 'schaltung.cir';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    app.merkeGesichert();
  }

  /* Datei auswählen und öffnen. ausgabe: Hier steht, was nicht geklappt hat, sonst kommt dafür ein eigenes Fenster */
  var wahl = null;
  function waehleDatei(app, ausgabe) {
    if (wahl) wahl.remove();
    wahl = document.createElement('input');
    wahl.type = 'file'; wahl.hidden = true;
    /* Nur am PC einschränken: Tablets kennen die Endung .cir nicht und könnten die Dateien ausgrauen */
    if (window.matchMedia('(pointer: fine)').matches) wahl.accept = '.cir,.net,.sp,.txt,.lib,.mod';
    wahl.addEventListener('change', function () {
      if (!wahl.files.length) return;
      var leser = new FileReader();
      leser.onload = function () { oeffne(app, String(leser.result), ausgabe); };
      leser.readAsText(wahl.files[0]);
    });
    document.body.appendChild(wahl);
    wahl.click();
  }

  function oeffne(app, text, ausgabe) {
    var r = SIM.anordnung.ausNetzliste(text);
    if (r.modelle) { /* Bibliothek: nur Modelle, die Schaltung bleibt */
      SIM.dialog.schliesse();
      app.aktualisiere();
      app.melde('Geladen: ' + r.modelle.map(function (m) { return sicher(m.name); }).slice(0, 8).join(', ') + (r.modelle.length > 8 ? ' und weitere' : '') + '. Die Modelle stehen jetzt bei den passenden Bauteilen zur Auswahl.' + (r.fehler.length ? ' ' + sicher(r.fehler.join(' ')) : ''));
      return;
    }
    if (!r.schaltung) {
      if (!ausgabe) ausgabe = SIM.dialog.zeige('<h2>Datei öffnen</h2><div class="ladefehler"></div>').querySelector('.ladefehler');
      ausgabe.innerHTML = '<p><strong>Die Datei wurde nicht geöffnet.</strong></p><ul>' + r.fehler.concat(r.hinweise).map(function (z) { return '<li>' + sicher(z) + '</li>'; }).join('') + '</ul>';
      return;
    }
    SIM.dialog.schliesse();
    app.ladeEigene(r.schaltung, r.hinweise);
  }

  SIM.profi = { zeige: zeige, speichere: speichere, waehleDatei: waehleDatei, oeffne: oeffne, netzlistentext: netzlistentext };
})();
