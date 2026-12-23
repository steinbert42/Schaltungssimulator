/* Fußzeile mit Impressum und Datenschutzerklärung, für alle Seiten des Simulators gleich.
   Texte wie in den HTML-Tools, Abschnitt 2 und 3 an den Simulator angepasst. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};

  var MAIL = '<a href="mailto:ebert@steinbeisschule.de">ebert@steinbeisschule.de</a>';

  var IMPRESSUM = '<h2>Impressum</h2>' +
    '<p><strong>Angaben gemäß § 5 TMG</strong></p>' +
    '<p><strong>Schulträger:</strong><br>Landkreis Tuttlingen<br>Bahnhofstraße 100<br>78532 Tuttlingen</p>' +
    '<p><strong>Schule:</strong><br>Ferdinand-von-Steinbeis-Schule<br>Gewerbliche Schulen Tuttlingen<br>Mühlenweg 21<br>78532 Tuttlingen</p>' +
    '<p><strong>Verantwortlich für den Inhalt nach § 55 Abs. 2 RStV:</strong><br>Maximilian Ebert<br>Ferdinand-von-Steinbeis-Schule<br>Mühlenweg 21, 78532 Tuttlingen<br>E-Mail: ' + MAIL + '</p>' +
    '<p><strong>Aufsichtsbehörde:</strong><br>Regierungspräsidium Freiburg<br>Bissierstraße 7, 79114 Freiburg im Breisgau</p>' +
    '<p><strong>Haftungshinweis:</strong><br>Diese Seite dient ausschließlich Bildungszwecken. Trotz sorgfältiger inhaltlicher Kontrolle übernehmen wir keine Haftung für die Inhalte externer Links. Für den Inhalt der verlinkten Seiten sind ausschließlich deren Betreiber verantwortlich.</p>';

  var DATENSCHUTZ = '<h2>Datenschutzerklärung</h2>' +
    '<p><strong>1. Verantwortliche Stelle</strong><br>Maximilian Ebert, Ferdinand-von-Steinbeis-Schule, Mühlenweg 21, 78532 Tuttlingen<br>E-Mail: ' + MAIL + '</p>' +
    '<p><strong>2. Erhebung und Verarbeitung personenbezogener Daten</strong><br>Diese Webanwendung erhebt, speichert und verarbeitet <strong>keinerlei personenbezogene Daten</strong>. Es werden keine Cookies gesetzt, kein Tracking durchgeführt und keine Nutzungsdaten an Dritte übermittelt. Es werden auch keine Daten im Browser gespeichert: Antworten und Schaltungen gehen beim Schließen der Seite verloren. Nur wenn Sie eine Schaltung selbst als Datei speichern oder öffnen, wird diese Datei auf Ihrem Gerät abgelegt bzw. gelesen. Sie wird nicht übertragen.</p>' +
    '<p><strong>3. Externe Ressourcen</strong><br>Diese Seite lädt keine Inhalte von externen Servern. Alle Funktionen sind vollständig in den mitgelieferten Dateien enthalten. Es findet keine Kommunikation mit Drittservern statt.</p>' +
    '<p><strong>4. Serverlogs beim Abruf über ein Netzwerk</strong><br>Wird diese Seite über einen lokalen Webserver bereitgestellt, können technisch bedingt Zugriffsprotokolle (IP-Adresse, Zeitstempel, aufgerufene Datei) im Arbeitsspeicher des Servers entstehen. Diese Daten werden nicht dauerhaft gespeichert und nicht an Dritte weitergegeben. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse am sicheren Betrieb).</p>' +
    '<p><strong>5. Rechte der betroffenen Personen</strong><br>Gemäß DSGVO haben Sie das Recht auf Auskunft, Berichtigung, Löschung und Einschränkung der Verarbeitung Ihrer Daten sowie das Recht auf Datenübertragbarkeit. Da keine personenbezogenen Daten verarbeitet werden, erübrigt sich die praktische Ausübung dieser Rechte. Bei Fragen wenden Sie sich an die oben genannte verantwortliche Stelle.</p>' +
    '<p><strong>6. Beschwerderecht</strong><br>Sie haben das Recht, sich bei der zuständigen Aufsichtsbehörde zu beschweren:<br>Landesbeauftragter für den Datenschutz und die Informationsfreiheit Baden-Württemberg<br>Postfach 10 29 32, 70025 Stuttgart<br><a href="https://www.baden-wuerttemberg.datenschutz.de">www.baden-wuerttemberg.datenschutz.de</a></p>';

  var offen = null, zuvor = null;

  /* Fenster über der Seite, auch von der Profi-Ansicht genutzt */
  function zeigeDialog(html, klasse) {
    schliesseDialog();
    zuvor = document.activeElement;
    offen = document.createElement('div');
    offen.className = 'dialog-hinten';
    offen.innerHTML = '<div class="dialog ' + (klasse || '') + '" role="dialog" aria-modal="true" tabindex="-1">' +
      '<button type="button" class="schliessen" aria-label="Schließen">✕</button><div class="dialog-inhalt">' + html + '</div></div>';
    offen.addEventListener('click', function (e) {
      if (e.target === offen || e.target.closest('.schliessen')) schliesseDialog();
    });
    document.body.appendChild(offen);
    offen.firstChild.focus();
    return offen.querySelector('.dialog-inhalt');
  }

  function schliesseDialog() {
    if (!offen) return;
    offen.remove();
    offen = null;
    if (zuvor && zuvor.focus) zuvor.focus();
  }

  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && offen) { e.stopImmediatePropagation(); schliesseDialog(); } }, true);

  function baue(ziel, titel) {
    ziel.className = 'fuss';
    ziel.innerHTML = titel + ' &nbsp;|&nbsp; Ferdinand-von-Steinbeis-Schule Tuttlingen &nbsp;|&nbsp; ' +
      '<button type="button" data-dialog="impressum">Impressum</button> &nbsp;|&nbsp; ' +
      '<button type="button" data-dialog="datenschutz">Datenschutzerklärung</button> &nbsp;|&nbsp; Erstellt mit Unterstützung von Claude (Anthropic). &nbsp;|&nbsp; ' +
      '<button type="button" class="designknopf">Design wechseln</button>';
    ziel.addEventListener('click', function (e) {
      var k = e.target.closest('[data-dialog]');
      if (k) zeigeDialog(k.dataset.dialog === 'impressum' ? IMPRESSUM : DATENSCHUTZ, 'text');
      if (e.target.closest('.designknopf')) SIM.setzeDesign(SIM.design === 'schule' ? 'dunkel' : 'schule');
    });
  }

  /* Schullogo rechts im Kopf, zu sehen nur im Design „schule“ (css/schule.css). Gesucht wird es im Ordner
     bilder/ des Simulators, dann eine Ebene höher. Fehlt es an beiden Stellen, bleibt der Platz leer. */
  function setzeLogo(kopf) {
    var orte = ['bilder/Schullogo_Elektrotechnik.jpg', '../Schullogo_Elektrotechnik.jpg'];
    var platz = document.createElement('span'), bild = document.createElement('img');
    function naechster() {
      if (orte.length) bild.src = SIM.ORDNER + orte.shift();
      else platz.remove();
    }
    platz.className = 'logoplatz';
    bild.className = 'logo';
    bild.alt = 'Ferdinand von Steinbeis, Gewerbliche Schulen Tuttlingen, Abteilung Elektrotechnik';
    bild.addEventListener('error', naechster);
    naechster();
    platz.appendChild(bild);
    kopf.appendChild(platz);
  }

  SIM.setzeLogo = setzeLogo;
  SIM.fusszeile = baue;
  SIM.dialog = { zeige: zeigeDialog, schliesse: schliesseDialog, istOffen: function () { return !!offen; } };
})();
