/* Programm: baut die Seite eines Moduls auf, fragt das Niveau ab, verbindet Schaltplan, Bildfenster,
   Wertefeld, Messfenster und Auftragsfenster und führt die Werkzeuge aus.
   Mit frei: true im Modul entsteht der freie Simulator: kein Niveau, keine Aufträge und keine Erklärungen. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};
  var R = SIM.raster, A = SIM.anordnung;

  var NIVEAUS = {
    einsteiger: { name: 'Einsteiger', text: 'Die Schaltung ist fertig, die Messgeräte sind angeschlossen. Du beobachtest und änderst Werte.' },
    fortgeschritten: { name: 'Fortgeschritten', text: 'Du schließt die Messgeräte selbst an, ergänzt Bauteile und suchst Fehler.' },
    profi: { name: 'Profi', text: 'Du baust die Schaltung selbst auf, von der Spannungsquelle bis zum Messgerät.' }
  };
  var MESSER = ['strommesser', 'spannungsmesser', 'oszi'];
  var START = '<svg viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="M2 1 L11 6 L2 11 Z"/></svg> Zeitlupe';
  var HALT = '<svg viewBox="0 0 12 12" aria-hidden="true"><path fill="currentColor" d="M2 1 h3 v10 h-3 Z M7 1 h3 v10 h-3 Z"/></svg> Zeitlupe';

  function Programm(modul) {
    this.modul = modul;
    this.niveau = null; this.schritte = []; this.stand = []; this.plaene = {}; this.nr = 0; this.merk = {};
    this.anzeige = { strom: false, ladungen: false, spannung: false, werte: false };
    this.auswahl = null; this.hervor = []; this.werkzeug = null; this.eigene = false; this.kurzmeldung = '';
    this.geste = 0;          /* laufende Nummer des Handgriffs, für „Rückgängig“ */
    this.gesichert = null;   /* zuletzt gespeicherter oder geöffneter Stand */
    this.einstellungen = {};
    this.baue();
  }

  /* ---------- Seite ---------- */
  function haken(art, text) { return '<label><input type="checkbox" data-anzeige="' + art + '"> ' + text + '</label>'; }
  function verlaufsknopf(art, name, tasten, spiegel) {
    return '<button type="button" class="verlauf" data-verlauf="' + art + '" title="' + name + ' (' + tasten + ')" aria-label="' + name + '"><svg viewBox="0 0 20 20" aria-hidden="true">' +
      '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M7.5 3.5 L3.5 7.5 L7.5 11.5 M3.5 7.5 H12 a4.5 4.5 0 0 1 0 9 H8"' + (spiegel ? ' transform="translate(20 0) scale(-1 1)"' : '') + '/></svg></button>';
  }

  var LEISTE = '<div class="leiste">' + haken('strom', 'Strompfeile') + haken('ladungen', 'Ladungen') + haken('spannung', 'Spannungspfeile') + haken('werte', 'Messwerte') +
    '<span class="luft"></span>' + verlaufsknopf('rueckgaengig', 'Rückgängig', 'Strg+Z') + verlaufsknopf('wiederhole', 'Wiederholen', 'Strg+Y', true) +
    '<button type="button" class="zeitlupe" hidden title="' + SIM.Zeitlupe.FAKTOR + '-mal langsamer als in Wirklichkeit"></button></div>';
  var PLAN = '<div class="planfeld"><svg class="plan" role="group" aria-label="Schaltplan"></svg><div class="meldungen" role="status"></div></div>';
  var BILD = '<section class="fenster bild" aria-label="Bildfenster" hidden><div class="leiste"><h2></h2><span class="luft"></span>' +
    '<button type="button" class="vergroessern">Groß</button><button type="button" class="abdocken">Eigenes Fenster</button></div><div class="inhalt"></div></section>';
  var MESSUNG = '<section class="fenster messung" aria-label="Messfenster"><div class="seite"><h2>Messfenster</h2><button type="button" class="abdocken">Eigenes Fenster</button></div><div class="inhalt"></div></section>';

  var ARBEIT = '<main class="arbeit" hidden><section class="fenster schaltung" aria-label="Schaltung">' + LEISTE +
    '<div class="bauteilleiste" role="toolbar" aria-label="Bauteile"></div>' + PLAN + '<div class="werte"></div></section>' +
    BILD + '<section class="fenster auftrag" aria-label="Aufträge"></section>' + MESSUNG + '</main>';
  var ARBEIT_FREI = '<main class="arbeit frei" hidden><div class="fenster bauteilleiste" role="toolbar" aria-label="Bauteile"></div>' +
    '<section class="fenster schaltung" aria-label="Schaltung">' + LEISTE + PLAN + '</section>' +
    '<div class="seitenleiste"><section class="fenster werte" aria-label="Gewähltes Bauteil"></section>' + MESSUNG + BILD + '</div></main>';

  /* Der freie Simulator hat kein Auftragsfenster */
  var OHNE_AUFTRAEGE = { zeichne: function () {}, pruefeZustand: function () {} };

  /* Am oberen Rand nach unten gewischt, lädt ein Tablet die Seite neu. Schaltung und Antworten wären weg.
     Auf Android verhindert das overscroll-behavior im Stylesheet, Safari auf dem iPad braucht es hier. Rollen geht
     weiter wie gewohnt, denn gesperrt ist nur die Richtung, in der es nichts mehr zu rollen gibt. */
  function ohneNeuladen() {
    var x = 0, y = 0;
    function istOben(el) {
      for (; el; el = el.parentNode) if (el.scrollTop > 0) return false;
      return !(window.visualViewport && window.visualViewport.pageTop >= 1); /* vergrößert und verschoben */
    }
    document.addEventListener('touchstart', function (e) { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      var finger = e.touches[0], tief = finger.clientY - y;
      /* Bis 8 Pixel ist es vielleicht nur ein Antippen, und danach soll noch ein Klick kommen */
      if (e.touches.length === 1 && e.cancelable && tief > 8 && tief > Math.abs(finger.clientX - x) && istOben(e.target)) e.preventDefault();
    }, { passive: false });
  }

  Programm.prototype.baue = function () {
    var self = this, frei = this.modul.frei;
    document.title = this.modul.titel + ' – Schaltungssimulator';
    document.body.innerHTML =
      '<header class="kopf"><a class="zurueck" href="../index.html" data-intern>Themen</a><h1></h1>' +
      '<button type="button" class="niveauknopf" title="Niveau wechseln"></button>' +
      '<button type="button" class="neu">' + (frei ? 'Neu' : 'Schaltung zurücksetzen') + '</button>' +
      (frei ? '<button type="button" class="datei-oeffnen">Öffnen</button><button type="button" class="datei-speichern">Speichern</button>' : '') +
      '<span class="luft"></span><button type="button" class="profiknopf">Profi-Ansicht</button></header>' +
      '<main class="start"><h2>Auf welchem Niveau möchtest du starten?</h2><div class="karten"></div></main>' +
      (frei ? ARBEIT_FREI : ARBEIT) + '<footer></footer>';

    function $(w) { return document.querySelector(w); }
    this.dom = {
      titel: $('.kopf h1'), niveau: $('.niveauknopf'), neu: $('.neu'), profi: $('.profiknopf'), start: $('.start'), arbeit: $('.arbeit'),
      leiste: $('.bauteilleiste'), meldungen: $('.meldungen'), zeitlupe: $('.zeitlupe'),
      rueckgaengig: $('[data-verlauf=rueckgaengig]'), wiederhole: $('[data-verlauf=wiederhole]'), speichern: $('.datei-speichern')
    };
    this.dom.titel.textContent = this.modul.titel;
    SIM.setzeLogo($('.kopf'));
    SIM.fusszeile($('footer'), 'Schaltungssimulator: ' + this.modul.titel);

    $('.karten').innerHTML = Object.keys(NIVEAUS).filter(function (n) { return self.modul.niveaus[n]; }).map(function (n) {
      return '<button type="button" class="karte" data-niveau="' + n + '"><b>' + NIVEAUS[n].name + '</b><span>' + NIVEAUS[n].text + '</span></button>';
    }).join('');
    $('.karten').addEventListener('click', function (e) {
      var k = e.target.closest('[data-niveau]');
      if (k) self.starte(k.dataset.niveau);
    });

    this.zeitlupe = new SIM.Zeitlupe(this);
    this.ladungen = new SIM.Ladungen(this);
    this.plan = new SIM.Schaltplan($('svg.plan'), this);
    this.ziehen = new SIM.Ziehen(this, this.dom.leiste);
    this.messfenster = new SIM.Messfenster($('.messung'), this);
    this.bildfenster = new SIM.Bildfenster($('.bild'), this);
    this.wertefeld = new SIM.Werte($('.werte'), this);
    this.auftraege = frei ? OHNE_AUFTRAEGE : new SIM.Auftraege($('.auftrag'), this);

    this.dom.niveau.addEventListener('click', function () { self.zeigeStart(); });
    this.dom.profi.addEventListener('click', function () { SIM.profi.zeige(self); });
    this.dom.zeitlupe.addEventListener('click', function () { self.zeitlupe.laeuft ? self.zeitlupe.halte() : self.zeitlupe.starte(); });
    this.dom.neu.addEventListener('click', function () { self.setzeZurueck(); });
    document.querySelectorAll('[data-anzeige]').forEach(function (k) {
      k.addEventListener('change', function () {
        self.anzeige[k.dataset.anzeige] = k.checked;
        if (k.dataset.anzeige === 'ladungen') {
          self.kurzmeldung = k.checked && !self.ladungenErklaert ? 'Die Punkte zeigen wandernde Ladungen in technischer Stromrichtung. Je schneller sie laufen, desto größer ist der Strom. Elektronen wandern in die Gegenrichtung.' : '';
          self.ladungenErklaert = true;
        }
        self.zeichne();
      });
    });
    document.querySelectorAll('[data-verlauf]').forEach(function (k) { k.addEventListener('click', function () { self.blaettere(k.dataset.verlauf); }); });
    this.dom.leiste.addEventListener('click', function (e) {
      var k = e.target.closest('[data-werkzeug]');
      if (k) self.nimmWerkzeug(k.dataset.werkzeug);
    });

    /* Was zwischen zwei Handgriffen passiert, ist für „Rückgängig“ ein Schritt: ein Zug am Regler oder eine
       Leitung über mehrere Plätze */
    ['pointerdown', 'keydown', 'click'].forEach(function (art) { window.addEventListener(art, function (e) { if (!e.repeat) self.geste++; }, true); });
    document.addEventListener('keydown', function (e) { self.taste(e); });
    ohneNeuladen();

    if (frei) {
      $('.datei-oeffnen').addEventListener('click', function () { SIM.profi.waehleDatei(self); });
      this.dom.speichern.addEventListener('click', function () { SIM.profi.speichere(self); });
      /* Nachfragen, bevor eine nicht gespeicherte Schaltung verloren geht: auf dem Weg zu den Themen mit einem
         eigenen Fenster, beim Schließen und Neuladen fragt der Browser. Safari auf dem iPad tut das nicht. */
      $('.zurueck').addEventListener('click', function (e) { self.verlasse(e); });
      window.addEventListener('beforeunload', function (e) { if (self.ungesichert()) { e.preventDefault(); e.returnValue = ''; } });
      this.starte('profi', 0);
      return;
    }
    window.addEventListener('hashchange', function () { self.folgeAdresse(); });
    this.zeigeStart(true);
    this.folgeAdresse();
  };

  Programm.prototype.taste = function (e) {
    if (this.dom.arbeit.hidden || SIM.dialog.istOffen()) return;
    var ort = e.target, taste = String(e.key).toLowerCase();
    var schreibt = /^(TEXTAREA|SELECT)$/.test(ort.tagName) || (ort.tagName === 'INPUT' && !/^(range|checkbox)$/.test(ort.type));
    if (e.key === 'Escape') {
      if (this.ziehen.brichAb()) return;
      this.werkzeug = null; this.auswahl = null; this.kurzmeldung = '';
      this.zeichne();
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && this.auswahl && !schreibt) {
      var el = this.schaltung.finde(this.auswahl);
      if (el && el.eigen) { e.preventDefault(); this.entferne(el.id); }
    } else if ((e.ctrlKey || e.metaKey) && !schreibt && (taste === 'z' || taste === 'y') && this.werkzeuge().length) {
      e.preventDefault();
      this.blaettere(taste === 'y' || e.shiftKey ? 'wiederhole' : 'rueckgaengig');
    }
  };

  /* Direkter Einstieg über die Adresse, z. B. reihenschaltung.html#einsteiger-3 für Auftrag 3 */
  Programm.prototype.folgeAdresse = function () {
    var m = /^#([a-z]+)(?:-(\d+))?$/.exec(location.hash);
    if (!m || !this.modul.niveaus[m[1]]) {
      if (!this.dom.arbeit.hidden) this.zeigeStart(true);
      return;
    }
    var nr = Math.max(0, Math.min(this.modul.niveaus[m[1]].schritte.length - 1, Number(m[2] || 1) - 1));
    if (this.niveau !== m[1] || this.dom.arbeit.hidden) this.starte(m[1], nr);
    else if (this.nr !== nr) this.geheZu(nr);
  };
  Programm.prototype.merkeAdresse = function () {
    var ziel = '#' + this.niveau + '-' + (this.nr + 1);
    if (location.hash !== ziel) location.hash = ziel;
  };

  Programm.prototype.zeigeStart = function (still) {
    this.dom.start.hidden = false;
    this.dom.arbeit.hidden = this.dom.niveau.hidden = this.dom.neu.hidden = this.dom.profi.hidden = true;
    this.werkzeug = null;
    if (!still && location.hash) location.hash = '';
  };

  /* Jedes Niveau merkt sich Antworten, Schaltungen und den letzten Auftrag, bis die Seite geschlossen wird */
  Programm.prototype.starte = function (niveau, nr) {
    var m = this.merk[niveau] = this.merk[niveau] || { stand: [], plaene: {}, nr: 0 };
    this.niveau = niveau; this.stand = m.stand; this.plaene = m.plaene;
    if (nr === undefined) nr = m.nr;
    this.schritte = this.modul.niveaus[niveau].schritte;
    this.schaltung = null;
    this.dom.start.hidden = true;
    this.dom.arbeit.hidden = this.dom.neu.hidden = false;
    this.dom.niveau.hidden = !!this.modul.frei;
    this.dom.profi.hidden = niveau !== 'profi';
    this.dom.niveau.textContent = NIVEAUS[niveau].name;
    this.geheZu(nr);
  };

  /* ---------- Aufträge und Schaltungen ---------- */
  Programm.prototype.schritt = function () { return this.schritte[this.nr]; };

  /* Diese Schaltung liegt jetzt auf dem Tisch. nach: vorherige Schaltung, die mit „Rückgängig“ erreichbar bleibt */
  Programm.prototype.nimm = function (schaltung, nach) {
    if (!schaltung.verlauf) {
      schaltung.verlauf = new SIM.Verlauf(schaltung);
      if (nach && !nach.feld === !schaltung.feld) schaltung.verlauf.folgtAuf(nach.verlauf);
    }
    this.schaltung = schaltung;
    this.werkzeug = null; this.auswahl = null; this.hervor = []; this.kurzmeldung = '';
    this.zeitlupe.aus();
    this.bildfenster.richteEin();
  };

  Programm.prototype.geheZu = function (nr, nach) {
    if (nr < 0 || nr >= this.schritte.length) return;
    var vorher = this.nr;
    try { this.oeffneAuftrag(nr, nach); }
    catch (f) { /* Tippfehler in der Datei des Themas, z. B. ein Bauteil, das es nicht gibt */
      delete this.plaene[nr];
      this.nr = this.merk[this.niveau].nr = vorher;
      this.zeigeStart(true);
      SIM.dialog.zeige('<h2>Auftrag ' + (nr + 1) + ' lässt sich nicht öffnen</h2><p>In der Datei des Themas steckt ein Fehler: ' + SIM.sicher(f.message) + '</p>');
      setTimeout(function () { throw f; }); /* damit die Stelle in der Konsole steht */
    }
  };

  Programm.prototype.oeffneAuftrag = function (nr, nach) {
    var frei = !!this.modul.frei;
    this.eigene = frei;
    this.nr = this.merk[this.niveau].nr = nr;
    if (!this.plaene[nr]) this.plaene[nr] = new SIM.Schaltung(this.schritt().schaltung());
    this.nimm(this.plaene[nr], nach);
    var a = this.schritt().anzeige || {};
    this.anzeige.strom = !!a.strom;
    this.anzeige.spannung = !!a.spannung;
    this.ergebnis = this.schaltung.analysiere(this.einstellungen);
    this.auftraege.zeichne();
    this.aktualisiere();
    if (frei) return;
    document.querySelector('.auftrag').scrollTop = 0;
    window.scrollTo(0, 0);
    this.merkeAdresse();
  };

  /* Schaltung des Auftrags neu holen, im freien Simulator eine leere Fläche */
  Programm.prototype.setzeZurueck = function () {
    if (this.eigene && !this.modul.frei) { this.geheZu(this.nr); return; }
    var anzeige = Object.assign({}, this.anzeige), nach = this.schaltung;
    delete this.plaene[this.nr];
    this.geheZu(this.nr, nach);
    Object.assign(this.anzeige, anzeige);
    if (this.modul.frei && nach.elemente.length && this.schaltung.verlauf.zurueck.length) this.kurzmeldung = 'Leere Fläche. Mit „Rückgängig“ kommt deine Schaltung wieder.';
    this.zeichne();
  };

  Programm.prototype.ladeEigene = function (schaltung, hinweise) {
    var frei = this.modul.frei, klein = frei && this.schritte[0].schaltung().feld;
    this.eigene = true;
    /* Ohne freie Steckplätze lassen sich nur Messgeräte entfernen, sonst blieben Lücken zurück */
    schaltung.elemente.forEach(function (el) { el.eigen = schaltung.plaetze.length > 0 || MESSER.indexOf(el.typ) >= 0; });
    if (klein && schaltung.feld) schaltung.setzeFeld(Math.max(klein[0], schaltung.feld[0]), Math.max(klein[1], schaltung.feld[1]), klein[2] || schaltung.feld[2]);
    this.nimm(schaltung, frei ? this.schaltung : null);
    this.aktualisiere();
    this.auftraege.zeichne();
    this.gesichert = schaltung.verlauf.jetzt.kurz;
    this.melde(hinweise.length ? SIM.sicher(hinweise.join(' ')) : 'Die Schaltung ist geöffnet.');
  };

  Programm.prototype.merkeGesichert = function () { this.gesichert = this.schaltung.verlauf.jetzt.kurz; };
  Programm.prototype.ungesichert = function () { return this.ergebnis.netz.elemente.length > 0 && this.schaltung.verlauf.jetzt.kurz !== this.gesichert; };

  /* Freier Simulator: Der Weg zurück zu den Themen, e gehört zum Klick auf den Link */
  Programm.prototype.verlasse = function (e) {
    var self = this, link = e.currentTarget, knoepfe;
    if (!this.ungesichert() || e.ctrlKey || e.metaKey) return; /* mit Strg entsteht ein neuer Tab, hier geht nichts verloren */
    e.preventDefault();
    knoepfe = SIM.dialog.zeige('<h2>Schaltung nicht gespeichert</h2><p>Wenn du jetzt zu den Themen gehst, ist deine Schaltung weg.</p>' +
      '<div class="knopfzeile"><button type="button" class="haupt">Speichern</button><button type="button">Ohne Speichern verlassen</button></div>').querySelectorAll('button');
    knoepfe[0].addEventListener('click', function () {
      SIM.dialog.schliesse();
      SIM.profi.speichere(self);
      self.melde('Die Schaltung ist gespeichert.');
    });
    knoepfe[1].addEventListener('click', function () {
      SIM.dialog.schliesse();
      self.merkeGesichert(); /* sonst fragt der Browser gleich noch einmal */
      link.click();
    });
  };

  /* Rückgängig oder Wiederholen */
  Programm.prototype.blaettere = function (richtung) {
    if (!this.schaltung.verlauf[richtung]()) return;
    if (this.werkzeug && this.werkzeug.messen) this.werkzeug = null; /* den ersten Messpunkt gibt es vielleicht nicht mehr */
    if (this.auswahl && !this.schaltung.finde(this.auswahl)) this.auswahl = null;
    this.kurzmeldung = '';
    this.aktualisiere();
  };

  /* Für die Prüfungen der Aufträge: Schaltung und Ergebnis, dazu Oszilloskop, Messkurve und Zeitlupe */
  Programm.prototype.zustand = function () {
    var z = new SIM.Zustand(this.schaltung, this.ergebnis);
    z.oszi = this.bildfenster.oszi; z.kurve = this.bildfenster.kennlinie; z.zeitlupe = this.zeitlupe;
    return z;
  };

  /* ---------- Was ist im aktuellen Auftrag erlaubt? ---------- */
  Programm.prototype.werkzeuge = function () {
    if (this.eigene) return this.schaltung.plaetze.length ? this.modul.niveaus.profi.werkzeuge : MESSER;
    return this.schritt().werkzeuge || this.modul.niveaus[this.niveau].werkzeuge || [];
  };
  /* Knöpfe der Messgeräte bei Wechselspannung, siehe SIM.messarten. Einsteiger sehen nur Effektivwert und Scheitelwert. */
  Programm.prototype.messarten = function () {
    return (!this.eigene && this.schritt().messarten) || (this.niveau === 'einsteiger' ? ['rms', 'peak'] : ['rms', 'peak', 'ac']);
  };
  Programm.prototype.dauerRegler = function () { return this.eigene ? [] : (this.schritt().regler || []); };
  Programm.prototype.lampenFest = function () { return !this.eigene && !!this.schritt().lampenFest; };
  Programm.prototype.darfAendern = function (el) {
    if (this.eigene || el.eigen) return true;
    if (this.dauerRegler().indexOf(el.id) >= 0) return true;
    if (this.niveau === 'einsteiger') return false;
    var fest = this.schritt().fest;
    return !(fest === true || (fest && fest.indexOf(el.id) >= 0));
  };
  Programm.prototype.darfDrehen = function (el) {
    return !!SIM.bauteile[el.typ].drehbar && (el.eigen || this.eigene || (this.schritt().drehbar || []).indexOf(el.id) >= 0);
  };
  /* Eigene Bauteile lassen sich verschieben, wenn es mehr als eine Stelle für sie gibt */
  Programm.prototype.darfVerschieben = function (el) {
    return !!el.eigen && (SIM.anMessleitung(el) || el.typ === 'strommesser' || this.schaltung.plaetze.length > 1);
  };

  /* ---------- Werkzeuge ---------- */
  Programm.prototype.nimmWerkzeug = function (typ) {
    this.kurzmeldung = ''; this.auswahl = null;
    if (this.werkzeug && this.werkzeug.typ === typ) this.werkzeug = null;
    else if (typ === 'oszi' && this.schaltung.vomTyp('oszi').length > 1) {
      this.werkzeug = null;
      this.kurzmeldung = 'Das Oszilloskop hat nur zwei Kanäle. Entferne zuerst CH1 oder CH2.';
    } else this.werkzeug = { typ: typ, messen: MESSER.indexOf(typ) >= 0, malen: typ === 'leitung' || typ === 'entfernen', p1: null };
    this.zeichne();
  };

  Programm.prototype.ansage = function () {
    var w = this.werkzeug, s = this.schaltung, plaetze = s.plaetze.length > 0;
    if (!w) return '';
    if (w.typ === 'oszi') return 'Oszilloskop ' + s.neueKennung('oszi') + ': Tippe auf den Punkt für die ' + (w.p1 ? 'Masseklemme.' : 'Messspitze.');
    if (w.typ === 'spannungsmesser') return w.p1 ? 'Spannungsmesser: Tippe auf den zweiten Messpunkt.' : 'Spannungsmesser: Tippe auf den ersten Messpunkt' + (plaetze ? ' oder auf einen freien Platz.' : '.');
    if (w.typ === 'strommesser') return w.p1 ? 'Strommesser: Tippe auf den zweiten Messpunkt.' : 'Strommesser: Tippe auf eine Leitung' + (plaetze ? ', einen freien Platz' : ', sie wird dort aufgetrennt,') + ' oder auf zwei Messpunkte.';
    if (w.typ === 'leitung') {
      return this.plan.kreuzungen.length ? 'Leitung: Tippe auf eine Kreuzung, um dort die Verbindung zu trennen oder wiederherzustellen.'
        : 'Leitung: Tippe auf freie Plätze oder fahre mit dem Finger oder gedrückter Maustaste darüber.';
    }
    if (w.typ === 'entfernen') return 'Entfernen: Tippe auf das Bauteil oder die Leitung.';
    if (SIM.istTransistor(w)) return SIM.bauteile[w.typ].name + ': Tippe auf einen der markierten Punkte.';
    return SIM.bauteile[w.typ].name + ': Tippe auf einen freien Platz' + (s.feld ? ' oder auf eine Leitung.' : '.');
  };

  /* Startwerte eines neuen Bauteils, wenn der Auftrag welche vorgibt */
  Programm.prototype.vorgabeFuer = function (typ) {
    var s = this.schritt();
    if (this.eigene) return null;
    if (typ === 'widerstand' && s.neueWerte) return { werte: s.neueWerte, wert: s.neuerWert || s.neueWerte[0] };
    return (s.neu && s.neu[typ]) || null;
  };

  /* Neues Bauteil auf einen Platz oder in ein Stück Leitung setzen */
  Programm.prototype.setzeNeu = function (typ, stueck) {
    var s = this.schaltung, el = s.setzeAuf(stueck, typ, this.vorgabeFuer(typ));
    if (el.umgekehrt) { delete el.umgekehrt; s.umpolen(el.id); } /* gehört zum Auftrag: Die richtige Richtung finden die Schüler selbst */
    this.richteStrommesser(el);
    A.fuehreMessleitungen(s, el, []);
    this.kurzmeldung = '';
    if (typ === 'leitung') this.auswahl = null;
    else { this.werkzeug = null; this.auswahl = el.id; }
    this.aktualisiere();
  };

  /* In eine Leitung gesetzt, zeigt ein Strommesser zuerst einen positiven Wert */
  Programm.prototype.richteStrommesser = function (el) {
    if (el.typ === 'strommesser' && el.inLeitung && this.schaltung.analysiere(this.einstellungen).kennwert('i', el.id, 'mittel') < 0) this.schaltung.umpolen(el.id);
  };

  Programm.prototype.klickBauteil = function (id, p) {
    var el = this.schaltung.finde(id), w = this.werkzeug;
    if (!el) return;
    this.kurzmeldung = '';
    if (w && w.typ === 'entfernen') {
      if (!el.eigen) { this.melde((el.typ === 'leitung' ? 'Diese Leitung' : el.id) + ' gehört zum Auftrag und bleibt in der Schaltung.'); return; }
      /* Nach einem Bauteil ist Schluss. Sonst löscht der nächste Druck auf den Schalter den Schalter. */
      if (el.typ !== 'leitung') this.werkzeug = null;
      this.entferne(id);
      return;
    }
    if (w && w.messen && el.typ !== 'leitung') {
      var nah = p ? this.plan.messpunktBei(p, 1) : null;
      if (nah) { this.klickPunkt(nah); return; }
      if (el.typ !== 'schalter') { this.melde('Setze das Messgerät an den markierten Punkten an, nicht auf dem Bauteil.'); return; }
    } else if (w && w.messen) {
      if (w.typ === 'strommesser' && !w.p1) {
        var stueck = this.schaltung.stueckBei(el, p || R.mitte(el));
        if (stueck) this.setzeNeu('strommesser', stueck);
        else this.melde('Hier ist zu wenig Platz. Wähle eine andere Stelle der Leitung.');
        return;
      }
      var naechster = this.naechsterMesspunkt(el, p);
      if (naechster) this.klickPunkt(naechster);
      return;
    }
    if (w && w.typ === 'leitung' && el.typ === 'leitung') return;
    /* Bauteile lassen sich immer bedienen, auch wenn noch ein Werkzeug aktiv ist */
    if (el.typ === 'schalter') el.zu = !el.zu;
    else if (w && w.typ !== 'leitung') this.kurzmeldung = 'Dieser Platz ist schon belegt. Wähle einen freien Platz.';
    if (el.typ !== 'leitung' || !w) this.auswahl = id;
    this.aktualisiere();
  };

  /* Klick auf eine Leitung: Messpunkt auf demselben Knoten, der am nächsten liegt */
  Programm.prototype.naechsterMesspunkt = function (leitung, p) {
    var erg = this.ergebnis, knoten = erg.knotenVon(leitung.a), ort = p || leitung.a;
    return this.plan.messpunkte().filter(function (q) { return erg.knotenVon(q) === knoten; })
      .sort(function (q, r) { return Math.hypot(q[0] - ort[0], q[1] - ort[1]) - Math.hypot(r[0] - ort[0], r[1] - ort[1]); })[0] || null;
  };

  Programm.prototype.klickPunkt = function (p) {
    var w = this.werkzeug, angaben = {};
    if (!w || !w.messen) return;
    this.kurzmeldung = '';
    if (!w.p1) { w.p1 = p; this.zeichne(); return; }
    if (R.gleich(w.p1, p)) return;
    if (w.typ !== 'oszi') {
      angaben.kanal = A.sucheKanal(this.schaltung, w.p1, p);
      if (!angaben.kanal) { this.melde('Diese beiden Punkte liegen zu nah beieinander.'); w.p1 = null; this.zeichne(); return; }
    }
    var el = this.schaltung.fuegeEin(w.typ, w.p1, p, angaben);
    this.werkzeug = null; this.auswahl = el.id;
    this.aktualisiere();
    /* Unterschied zur Messung im Labor: nur einmal beim Anschließen, danach soll er den Plan nicht verdecken */
    var labor = this.ergebnis.meldungen.filter(function (m) { return m.labor; })[0];
    if (w.typ === 'oszi' && labor) this.melde(labor.text);
  };

  Programm.prototype.klickPlatz = function (nr) {
    var w = this.werkzeug, s = this.schaltung, platz = s.plaetze[nr], dort = platz ? s.aufPlatz(platz) : null, typ;
    if (!platz) return;
    if (w && w.typ === 'entfernen') {
      if (!dort) return;
      if (dort.typ !== 'leitung' || !dort.eigen) { this.klickBauteil(dort.id, null); return; }
      s.nimmLeitung(dort, platz); /* von einer langen Leitung nur dieses Stück */
      this.auswahl = null; this.kurzmeldung = '';
      this.aktualisiere();
      return;
    }
    if (w) typ = w.typ;
    else {
      var moeglich = this.werkzeuge().filter(function (t) { return t !== 'entfernen' && MESSER.indexOf(t) < 0; });
      if (moeglich.length !== 1) { this.melde('Wähle zuerst oben ein Bauteil aus.'); return; }
      typ = moeglich[0];
    }
    if (typ === 'oszi') { this.melde('Setze das Oszilloskop an zwei Messpunkten an.'); return; }
    if (w && w.p1) { this.melde('Wähle den zweiten Messpunkt.'); return; }
    if (dort && typ === 'leitung') return;
    if (!s.passtAuf(typ, platz)) {
      this.melde(!dort ? 'Dieses Bauteil passt nur waagrecht oder senkrecht.' : dort.typ === 'leitung' ? 'Diese Leitung gehört zum Auftrag und bleibt in der Schaltung.' : 'Dieser Platz ist schon belegt. Wähle einen freien Platz.');
      return;
    }
    this.setzeNeu(typ, platz);
  };

  /* Transistor: Seine Mitte kommt an den nächsten Rasterpunkt, an dem er Platz hat */
  Programm.prototype.klickStelle = function (p) {
    var typ = this.werkzeug.typ, lage = this.schaltung.stelleBei(p, 4.3, SIM.grundlage(typ));
    if (lage) this.setzeNeu(typ, lage);
    else this.melde('Hier ist zu wenig Platz. Ein Transistor braucht einen freien Punkt, von dem seine drei Anschlüsse ausgehen.');
  };

  /* Transistor drehen oder spiegeln (Basis auf die andere Seite) */
  Programm.prototype.wende = function (el, spiegeln) {
    var lage = this.schaltung.gewendet(el, spiegeln);
    if (lage) this.setzeAb(el, { stueck: lage });
    else this.melde('Zum ' + (spiegeln ? 'Spiegeln' : 'Drehen') + ' ist hier zu wenig Platz. Neben dem Transistor liegt schon etwas anderes.');
  };

  /* Kreuzung zweier Leitungen: mit oder ohne Verbindung */
  Programm.prototype.klickKreuzung = function (p) {
    var art = this.schaltung.schalteKreuzung(p);
    if (!art) return;
    this.auswahl = null;
    this.kurzmeldung = art === 'verbunden' ? 'Die beiden Leitungen sind hier verbunden.' : 'Die beiden Leitungen kreuzen sich hier ohne Verbindung.';
    this.aktualisiere();
  };

  Programm.prototype.klickLeer = function () {
    if (this.werkzeug) return;
    this.auswahl = null; this.kurzmeldung = '';
    this.zeichne();
  };

  Programm.prototype.entferne = function (id) {
    this.schaltung.entferne(id);
    this.auswahl = null;
    this.aktualisiere();
  };

  /* ---------- Verschieben, siehe ziehen.js ---------- */
  /* Neues Bauteil, solange es noch am Finger hängt. null: Dieses Werkzeug wird nur ausgewählt. */
  Programm.prototype.neuesBauteil = function (typ) {
    if (['leitung', 'entfernen', 'spannungsmesser', 'oszi'].indexOf(typ) >= 0) return null;
    var el = Object.assign({ typ: typ, id: this.schaltung.neueKennung(typ), eigen: true, a: [0, 0], b: [6, 0] }, SIM.bauteile[typ].vorgabe, this.vorgabeFuer(typ));
    if (SIM.istTransistor(el)) Object.assign(el, SIM.grundlage(typ));
    if (el.umgekehrt) { el.a = [6, 0]; el.b = [0, 0]; }
    return el;
  };

  /* Wo landet ein Bauteil, dessen Schaltzeichen bei p losgelassen wird? Ergebnis: null oder
     { stueck: Platz, Leitungsstück oder Lage eines Transistors }, { kanal } für die Messleitungen, { punkt } für einen
     Anschluss (ende) des Oszilloskops */
  Programm.prototype.zielFuer = function (el, p, ende) {
    var s = this.schaltung, ohne, stueck;
    if (ende) {
      var punkt = this.plan.messpunktBei(p, 2.5);
      return punkt && !R.gleich(punkt, el[ende === 'a' ? 'b' : 'a']) ? { punkt: punkt } : null;
    }
    if (el.kanal) {
      var kanal = A.sucheKanal(A.ohne(s, el.id), el.a, el.b, p);
      return kanal ? { kanal: kanal } : null;
    }
    if (el.c) stueck = s.stelleBei(p, 4.3, el);
    else if (s.feld || el.typ !== 'strommesser') stueck = s.platzBei(p, 3.6, function (x) { return s.aufPlatz(x) === el || s.passtAuf(el.typ, x); });
    else { /* Strommesser in einer fertigen Zeichnung: freier Platz oder eine Leitung */
      ohne = A.ohne(s, el.id);
      stueck = ohne.platzBei(p, 2.5, function (x) { return !ohne.aufPlatz(x); });
      if (!stueck) { var l = ohne.leitungBei(p, 2.5); stueck = l && ohne.stueckBei(l, p); }
    }
    return stueck ? { stueck: stueck } : null;
  };

  /* Losgelassen: Das Bauteil kommt an sein Ziel. Ergebnis: Hat sich etwas geändert? */
  Programm.prototype.setzeAb = function (el, ziel, ende) {
    var s = this.schaltung, gewandert = [], ohnePlatz;
    if (s.finde(el.id) !== el) { this.setzeNeu(el.typ, ziel.stueck); return true; }
    if (ende) {
      if (R.gleich(el[ende], ziel.punkt)) return false;
      el[ende] = ziel.punkt.slice();
    } else if (ziel.kanal) {
      if (el.kanal.art === ziel.kanal.art && el.kanal.wo === ziel.kanal.wo) return false;
      el.kanal = ziel.kanal;
    } else {
      var z = ziel.stueck, da = R.gleich(el.a, z.a) && R.gleich(el.b, z.b);
      if (z.c ? da && R.gleich(el.c, z.c) : da || (R.gleich(el.a, z.b) && R.gleich(el.b, z.a))) return false;
      if (s.feld || el.typ !== 'strommesser') gewandert = s.verschiebe(el.id, z) || [];
      else el = s.versetze(el.id, z);
      this.richteStrommesser(el);
    }
    ohnePlatz = A.fuehreMessleitungen(s, el, gewandert);
    this.kurzmeldung = ohnePlatz.length ? 'Für ' + ohnePlatz.join(' und ') + ' war an der neuen Stelle kein Platz, schließe das Messgerät neu an.' : '';
    this.auswahl = el.id;
    this.aktualisiere();
    return true;
  };

  Programm.prototype.waehleAus = function (id) {
    this.auswahl = this.auswahl === id ? null : id;
    this.zeichne();
  };

  Programm.prototype.hebeHervor = function (ids) {
    if (!this.schaltung || ids.join() === this.hervor.join()) return;
    this.hervor = ids;
    this.plan.zeichne();
    this.messfenster.zeichne();
  };

  Programm.prototype.melde = function (text) { this.kurzmeldung = text; this.zeichneMeldungen(); };

  /* ---------- Rechnen und Zeichnen ---------- */
  /* Nach jeder Änderung der Schaltung */
  Programm.prototype.aktualisiere = function () {
    this.schaltung.verlauf.merke(this.geste);
    this.ergebnis = this.schaltung.analysiere(this.einstellungen);
    if (this.zeitlupe.an && this.ergebnis.zeit) this.ergebnis.setzeZeit(this.zeitlupe.k);
    this.bildfenster.kennlinie.merke();
    this.zeichne();
    this.auftraege.pruefeZustand();
  };

  Programm.prototype.zeichne = function () {
    this.plan.zeichne();
    this.wertefeld.zeichne();
    this.messfenster.zeichne();
    this.bildfenster.zeichne();
    this.zeichneLeiste();
    this.zeichneMeldungen();
    var a = this.anzeige, gesperrt = this.fehlerVersteckt(), z = this.zeitlupe;
    document.querySelectorAll('[data-anzeige]').forEach(function (k) {
      k.disabled = gesperrt && k.dataset.anzeige !== 'werte';
      k.checked = a[k.dataset.anzeige] && !k.disabled;
      k.parentNode.title = k.disabled ? 'Bei der Fehlersuche misst du selbst.' : '';
    });
    /* Pfeile und Ladungen gelten bei Wechselspannung nur für einen Augenblick, deshalb gehört die Zeitlupe dazu */
    if (z.moeglich() && !z.an && (a.strom || a.spannung || a.ladungen)) z.starte();
    else if (z.laeuft) z.takt();
    this.zeichneZeitlupe();
  };

  /* Oszilloskop oder Messkurve wurden bedient */
  Programm.prototype.bildGeaendert = function () {
    this.bildfenster.zeichne();
    this.auftraege.pruefeZustand();
  };

  /* Augenblick der Zeitlupe übernehmen und zeigen */
  Programm.prototype.zeigeZeit = function () {
    if (!this.ergebnis.zeit || !this.zeitlupe.an) return;
    this.ergebnis.setzeZeit(this.zeitlupe.k);
    this.plan.zeichneAugenblick();
    this.bildfenster.zeichneAugenblick();
    this.zeichneZeitlupe();
  };
  Programm.prototype.periodeVorbei = function () {
    this.bildfenster.oszi.periodeVorbei();
    this.auftraege.pruefeZustand();
  };

  Programm.prototype.zeichneZeitlupe = function () {
    var k = this.dom.zeitlupe, z = this.zeitlupe, bild = z.laeuft ? HALT : START;
    k.hidden = !z.moeglich();
    if (k.dataset.stand === String(z.laeuft)) return;
    k.dataset.stand = z.laeuft;
    k.innerHTML = bild;
    k.setAttribute('aria-pressed', z.laeuft);
  };

  /* Bei der Fehlersuche würden Pfeile und Netzliste den Fehler verraten */
  Programm.prototype.fehlerVersteckt = function () { return this.schaltung.elemente.some(function (el) { return !!el.defekt; }); };

  Programm.prototype.zeichneLeiste = function () {
    var w = this.werkzeug, liste = this.werkzeuge(), verlauf = this.schaltung.verlauf, html = liste.map(function (t) {
      var name = t === 'entfernen' ? 'Entfernen' : (SIM.bauteile[t].kurz || SIM.bauteile[t].name).replace(/(?=messer$|quelle$|skop$|stand$|sator$)/, '&shy;'); /* hier darf getrennt werden */
      var bild = t === 'entfernen' ? '<svg class="mini" viewBox="-30 -20 60 40" aria-hidden="true"><path class="zeichen linie" d="M-10 -10 L10 10 M-10 10 L10 -10"/></svg>' : SIM.schaltzeichenKlein(t);
      return '<button type="button" data-werkzeug="' + t + '" aria-pressed="' + !!(w && w.typ === t) + '">' + bild + '<span>' + name + '</span></button>';
    }).join('');
    this.dom.leiste.hidden = !liste.length;
    this.dom.leiste.classList.toggle('eng', liste.length > 6);
    if (this.dom.leiste.dataset.stand !== html) { this.dom.leiste.innerHTML = html; this.dom.leiste.dataset.stand = html; }
    /* Rückgängig gibt es überall dort, wo man etwas einbauen kann */
    this.dom.rueckgaengig.hidden = this.dom.wiederhole.hidden = !liste.length;
    this.dom.rueckgaengig.disabled = !verlauf.zurueck.length;
    this.dom.wiederhole.disabled = !verlauf.vor.length;
    if (this.dom.speichern) this.dom.speichern.disabled = !this.ergebnis.netz.elemente.length;
  };

  Programm.prototype.zeichneMeldungen = function () {
    var teile = [], ansage = this.ansage(), still = !this.eigene && this.schritt().hinweise === false;
    this.ergebnis.meldungen.forEach(function (m) {
      if (!m.labor && (m.art === 'fehler' || !still)) teile.push('<p class="' + m.art + '">' + SIM.zahlen.zusammen(m.text) + '</p>');
    });
    if (this.kurzmeldung) teile.push('<p class="hinweis">' + this.kurzmeldung + '</p>');
    if (ansage) teile.push('<p class="ansage">' + ansage + ' <button type="button" class="abbrechen">Abbrechen</button></p>');
    this.dom.meldungen.innerHTML = teile.join('');
    var ab = this.dom.meldungen.querySelector('.abbrechen'), self = this;
    if (ab) ab.addEventListener('click', function () { self.werkzeug = null; self.zeichne(); });
  };

  /* Start eines Moduls, aufgerufen in module/<thema>.html */
  SIM.starteModul = function (modul) { window.simulator = new Programm(modul); };
  SIM.NIVEAUS = NIVEAUS;
})();
