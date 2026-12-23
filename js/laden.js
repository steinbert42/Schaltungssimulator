/* Lädt alle Teile des Simulators der Reihe nach, zuletzt das Modul.
   VERSION nach jeder Änderung erhöhen. Dann holen die Tablets die neuen Dateien vom Webserver
   und nehmen nicht die alten aus ihrem Zwischenspeicher. Diese Datei selbst fordern die Seiten
   jedes Mal neu an, dafür steht dort die Uhrzeit hinter dem Dateinamen. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};
  SIM.VERSION = '3.4';

  var TEILE = [
    'js/kern/zahlen', 'js/kern/spice', 'modelle/dioden', 'modelle/transistoren', 'js/kern/netzliste',
    'js/bauteile/bauteile', 'js/bauteile/schaltzeichen',
    'js/kern/schaltung', 'js/kern/verlauf', 'js/kern/zustand',
    'js/oberflaeche/anordnung', 'js/oberflaeche/zeitlupe', 'js/oberflaeche/ladungen', 'js/oberflaeche/schaltplan', 'js/oberflaeche/ziehen',
    'js/oberflaeche/messfenster', 'js/oberflaeche/oszilloskop', 'js/oberflaeche/kennlinie', 'js/oberflaeche/bildfenster', 'js/oberflaeche/werte',
    'js/oberflaeche/fusszeile', 'js/oberflaeche/profi', 'js/oberflaeche/auftraege', 'js/oberflaeche/programm', 'module/bausteine'
  ];
  var ORDNER = SIM.ORDNER = document.currentScript.src.replace(/js\/laden\.js.*$/, '');

  /* document.write hält die Reihenfolge ein und funktioniert auch, wenn die Seite als Datei geöffnet wird */
  function schreibe(pfad) { document.write('<script src="' + ORDNER + pfad + '?v=' + SIM.VERSION + '"><\/script>'); }

  /* ---------- Design ----------
     Zwei Farbgestaltungen: schule (nach der Schul-Homepage) und dunkel. Welche zuerst erscheint, steht in
     STANDARD. Mit ?design=dunkel in der Adresse oder über die Fußzeile lässt sich umschalten. */
  var STANDARD = 'schule', DESIGNS = ['schule', 'dunkel'];

  SIM.setzeDesign = function (name) {
    SIM.design = DESIGNS.indexOf(name) >= 0 ? name : STANDARD;
    document.documentElement.setAttribute('data-design', SIM.design);
    /* Links zwischen den Seiten nehmen das Design mit, denn im Browser wird nichts gespeichert */
    document.querySelectorAll('a[data-intern]').forEach(function (a) { a.search = SIM.design === STANDARD ? '' : '?design=' + SIM.design; });
  };
  SIM.setzeDesign((/[?&]design=(\w+)/.exec(location.search) || [])[1]);
  document.addEventListener('DOMContentLoaded', function () { SIM.setzeDesign(SIM.design); });

  ['css/simulator.css', 'css/schule.css'].forEach(function (datei) {
    document.write('<link rel="stylesheet" href="' + ORDNER + datei + '?v=' + SIM.VERSION + '">');
  });

  /* Startseite: nur die Fußzeile */
  SIM.ladeFusszeile = function () { schreibe('js/oberflaeche/fusszeile.js'); };
  /* Modulseite: module/<name>.js */
  SIM.lade = function (modul) {
    TEILE.forEach(function (t) { schreibe(t + '.js'); });
    if (modul) { schreibe('module/' + modul + '.js'); pruefeStart(modul); }
  };

  /* Startet das Thema nicht, steckt meist ein Tippfehler in seiner Datei. Dann steht hier, wo, statt dass die Seite
     leer bleibt. Ohne Webserver geöffnet, verrät der Browser die Zeile nur in seiner Konsole. */
  function pruefeStart(modul) {
    var erster = null;
    window.addEventListener('error', function (e) { erster = erster || e; });
    window.addEventListener('load', function () {
      if (window.simulator) return;
      var main = document.createElement('main'), stelle = document.createElement('p'), zeile = erster && erster.lineno;
      var datei = zeile && erster.filename.indexOf(ORDNER) === 0 ? erster.filename.slice(ORDNER.length).split('?')[0] : 'module/' + modul + '.js';
      main.className = 'start';
      main.innerHTML = '<h2>Dieses Thema lässt sich nicht starten</h2><p>In der Datei <b>' + datei + '</b> steckt ein Fehler. Meist fehlt ein Komma, eine Klammer oder ein Anführungszeichen.</p>';
      stelle.textContent = zeile ? 'Zeile ' + zeile + ': ' + erster.message : 'Die Zeile steht in der Konsole des Browsers (Taste F12).';
      main.appendChild(stelle);
      document.body.appendChild(main);
    });
  }
})();
