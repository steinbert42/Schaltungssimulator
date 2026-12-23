/* Bauteilkatalog: Name, Kennbuchstabe (DIN EN 81346-2), Wertebereich, Ersatz in der
   Spice-Netzliste und kurzer Infotext je Niveaustufe (el: das Bauteil, erg: Ergebnis der Rechnung). */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};
  var Z = SIM.zahlen;

  /* Innere Werte der Modelle, sie stehen auch in der Profi-Ansicht */
  var MODELL = {
    kontaktZu: 1e-3,        /* geschlossener Schalter in Ohm */
    kontaktAuf: 1e11,       /* offener Schalter, herausgedrehte Lampe, Unterbrechung in Ohm. Mit 1 GΩ zeigt ein Messgerät an der offenen Basis schon 0,1 V. */
    strommesser: 1e-3,      /* Innenwiderstand in Ohm */
    spannungsmesser: 1e7,   /* Innenwiderstand in Ohm, wie bei üblichen Digitalmultimetern */
    oszi: 1e7,              /* Eingang eines Oszilloskops mit Tastkopf 10:1 in Ohm */
    quelleMax: 10           /* größter Strom einer Spannungsquelle in A */
  };

  function schritte(von, bis, schritt) {
    var liste = [];
    for (var w = von; w <= bis + schritt / 1000; w += schritt) liste.push(Number(w.toFixed(6)));
    return liste;
  }

  /* Normreihe E12 */
  function e12(von, bis) {
    var stufen = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82], liste = [];
    for (var d = -1; d <= 6; d++) {
      for (var k = 0; k < stufen.length; k++) {
        var w = Number((stufen[k] * Math.pow(10, d)).toPrecision(2));
        if (w >= von * 0.999 && w <= bis * 1.001) liste.push(w);
      }
    }
    return liste;
  }
  function mikro(liste) { return liste.map(function (w) { return Number((w * 1e-6).toPrecision(6)); }); }

  /* Versteckte Fehler für Aufträge zur Fehlersuche */
  function mitFehler(el, ohm) {
    if (el.defekt === 'offen') return MODELL.kontaktAuf;
    if (el.defekt === 'schluss') return MODELL.kontaktZu;
    return ohm;
  }

  /* Dioden aller Art. Ein versteckter Fehler macht daraus einen offenen oder kurzgeschlossenen Zweig. */
  function diodenersatz(el) {
    if (el.defekt === 'offen' || el.defekt === 'schluss') return { name: 'R' + el.id, art: 'R', wert: mitFehler(el), hinweis: 'defekt' };
    return { name: (/^D/i.test(el.id) ? '' : 'D') + el.id, art: 'D', modell: modellVon(el) };
  }
  function modellVon(el) { return SIM.bibliothek.finde(el.modell) || SIM.bibliothek.finde(SIM.bauteile[el.typ].vorgabe.modell); }

  function prozent(x) { return String(Number((x * 100).toFixed(1))).replace('.', ',') + ' %'; }

  /* Transistoren haben drei Anschlüsse: a ist Kollektor oder Drain, b ist Emitter oder Source, c ist Basis oder Gate.
     anschluesse: ihre Buchstaben in dieser Reihenfolge. Ein versteckter Fehler betrifft die Strecke zwischen a und b,
     die Basis ist dann unterbrochen. */
  function transistor(kanal, name, kurz, modell, anschluesse) {
    var art = anschluesse[2] === 'G' ? 'M' : 'Q';
    return {
      name: name, kurz: kurz, kenn: 'Q', einheit: '', vorgabe: { modell: modell }, anschluesse: anschluesse,
      typname: function (m) { return m.name; },
      ersatz: function (el) {
        if (el.defekt === 'offen' || el.defekt === 'schluss') return { name: 'R' + el.id, art: 'R', wert: mitFehler(el), hinweis: 'defekt' };
        return { name: (el.id[0].toUpperCase() === art ? '' : art) + el.id, art: art, modell: modellVon(el) };
      },
      beschriftung: function (el) { return modellVon(el).name; },
      info: {
        einsteiger: function () {
          return art === 'M' ? 'Ein MOSFET hat drei Anschlüsse: Drain (D), Gate (G) und Source (S).'
            : 'Ein Transistor hat drei Anschlüsse: Kollektor (C), Basis (B) und Emitter (E). Der Pfeil im Schaltzeichen sitzt am Emitter.';
        },
        fortgeschritten: function (el) { return transistordaten(modellVon(el), kanal); },
        profi: function (el) { return transistordaten(modellVon(el), kanal) + ' Die Modellwerte stehen in der Profi-Ansicht.'; }
      }
    };
  }
  /* Angaben aus dem Datenblatt. Modelle aus Dateien haben keine. */
  function transistordaten(m, kanal) {
    var v = m.art === 'pmos' ? -1 : 1, t = m.name + ' (' + kanal + ')';
    if (m.imax) t += ': höchstens ' + Z.wert(m.imax, 'A') + ' und ' + Z.wert(m.umax, 'V') + ', ohne Kühlkörper höchstens ' + Z.wert(m.pmax, 'W');
    if (m.VTO === undefined) return t + '. Die Stromverstärkung ' + (m.streu ? 'liegt je nach Exemplar zwischen ' + m.streu[0] + ' und ' + m.streu[1] : 'ist ' + m.BF) + '.';
    t += '. Die Schwellenspannung ' + (m.streu ? 'liegt zwischen ' + Z.wert(v * m.streu[0], 'V') + ' und ' + Z.wert(v * m.streu[1], 'V') : 'ist ' + Z.wert(m.VTO, 'V')) + '.';
    return m.ron ? t + ' Bei ' + Z.wert(v * m.uron, 'V') + ' am Gate hat er eingeschaltet höchstens ' + Z.wert(m.ron, 'Ω') + '. Das Gate verträgt höchstens ' + Z.wert(m.ugmax, 'V') + '.' : t;
  }

  SIM.modell = MODELL;
  SIM.modellVon = modellVon;
  SIM.werte = { schritte: schritte, e12: e12, mikro: mikro };

  SIM.bauteile = {
    quelle: {
      name: 'Spannungsquelle', kenn: 'G', einheit: 'V', vorgabe: { wert: 12 }, werte: schritte(0, 30, 1), drehbar: 'Umpolen',
      ersatz: function (el) { return { name: 'V' + el.id, art: 'V', wert: el.wert }; },
      beschriftung: function (el) { return Z.wert(el.wert, 'V'); },
      info: {
        einsteiger: function () { return 'Die Spannungsquelle treibt den Strom an. Plus und Minus sind ihre beiden Pole.'; },
        fortgeschritten: function (el) { return 'Die Spannungsquelle hält ihre Spannung fest. Sie liefert höchstens ' + Z.wert(el.imax || MODELL.quelleMax, 'A') + '.'; },
        profi: function (el) { return 'Gleichspannungsquelle ohne Innenwiderstand (Spice: V). Über ' + Z.wert(el.imax || MODELL.quelleMax, 'A') + ' schaltet sie ab.'; }
      }
    },

    /* wert ist der Effektivwert */
    wechselquelle: {
      name: 'Wechselspannungsquelle', kurz: 'Wechselquelle', kenn: 'G', einheit: 'V', vorgabe: { wert: 12, f: 50 }, werte: [3, 6, 9, 12, 15, 18, 24],
      ersatz: function (el) {
        /* gleich: Gleichanteil, kommt nur in geöffneten Dateien vor */
        return { name: 'V' + el.id, art: 'V', wert: el.gleich || 0, sinus: { amplitude: el.wert * Math.SQRT2, f: el.f || 50, phase: el.phase || 0 }, hinweis: Z.wert(el.wert, 'V') + ' effektiv' };
      },
      beschriftung: function (el) { return el.unbekannt ? '~' : '~ ' + Z.wert(el.wert, 'V') + (el.gleich ? ' + ' + Z.wert(el.gleich, 'V') : ''); },
      zusatz: function (el) { return el.phase && !el.unbekannt ? Z.grad(el.phase) : ''; }, /* steht neben dem Kennzeichen */
      info: {
        einsteiger: function () { return 'Die Quelle liefert Wechselspannung. Plus und Minus wechseln ständig.'; },
        fortgeschritten: function (el) {
          if (el.unbekannt) return 'Quelle für Wechselspannung. Wert und Frequenz sind nicht bekannt.';
          return (el.wert > 100 ? 'Ein Außenleiter des Stromnetzes: ' : 'Sekundärseite eines Transformators: ') + Z.wert(el.wert, 'V') + ' (Effektivwert), ' + Z.wert(el.f || 50, 'Hz') + '. Sie liefert höchstens ' + Z.wert(el.imax || MODELL.quelleMax, 'A') + '.';
        },
        profi: function (el) { return 'Sinusquelle ohne Innenwiderstand (Spice: SIN), ' + Z.wert(el.wert, 'V') + ' effektiv, ' + Z.wert(el.f || 50, 'Hz') + '. Ein echter Transformator hat einen Innenwiderstand, seine Spannung sinkt bei Belastung.'; }
      }
    },

    /* Rechteckspannung zwischen 0 V und u mit der Frequenz f. wert ist der Tastgrad: Anteil der Zeit, in der u anliegt. */
    pwm: {
      name: 'PWM-Quelle', kenn: 'G', einheit: '', vorgabe: { wert: 0.5, u: 5, f: 100 }, werte: schritte(0, 1, 0.05), drehbar: 'Umpolen',
      typen: [{ u: 3.3 }, { u: 5 }, { u: 10 }, { u: 12 }, { u: 24 }],
      typname: function (t) { return Z.wert(t.u, 'V'); },
      ersatz: function (el) { return { name: 'V' + el.id, art: 'V', wert: 0, puls: { hoch: el.u, f: el.f || 100, tast: el.wert }, hinweis: 'Tastgrad ' + prozent(el.wert) }; },
      beschriftung: function (el) { return el.unbekannt ? 'PWM' : Z.wert(el.u, 'V') + ' / ' + prozent(el.wert); },
      info: {
        einsteiger: function () { return 'Diese Quelle schaltet ihre Spannung in schneller Folge ein und aus. Der Tastgrad gibt an, wie viel Prozent der Zeit sie eingeschaltet ist.'; },
        fortgeschritten: function (el) { return el.unbekannt ? 'PWM-Quelle. Tastgrad und Frequenz sind nicht bekannt.' : 'Rechteckspannung zwischen 0 V und ' + Z.wert(el.u, 'V') + ' mit ' + Z.wert(el.f || 100, 'Hz') + ', zum Beispiel vom Ausgang einer Steuerung. Der Tastgrad ist die Einschaltzeit geteilt durch die Periodendauer.'; },
        profi: function (el) { return 'Rechteckspannung zwischen 0 V und ' + Z.wert(el.u, 'V') + ' mit ' + Z.wert(el.f || 100, 'Hz') + ' (Spice: PULSE), ohne Innenwiderstand. Einstellen lässt sich der Tastgrad.'; }
      }
    },

    /* schraeg: darf auf die schrägen Plätze des Steckfelds */
    widerstand: {
      name: 'Widerstand', kenn: 'R', einheit: 'Ω', vorgabe: { wert: 100 }, werte: e12(1, 1e7), schraeg: true,
      ersatz: function (el) { return { name: /^R/i.test(el.id) ? el.id : 'R' + el.id, art: 'R', wert: mitFehler(el, el.wert) }; },
      beschriftung: function (el) { return Z.wert(el.wert, 'Ω'); },
      info: {
        einsteiger: function () { return 'Ein Widerstand hemmt den Strom: Je mehr Ohm, desto stärker.'; },
        fortgeschritten: function () { return 'Ein Widerstand behält seinen Wert, egal wie groß die Spannung ist.'; },
        profi: function () { return 'Ohmscher Widerstand (Spice: R), Werte aus der Reihe E12.'; }
      }
    },

    lampe: {
      name: 'Lampe', kenn: 'E', einheit: '', vorgabe: { u: 12, p: 6 },
      typen: [{ u: 6, p: 3 }, { u: 12, p: 3 }, { u: 12, p: 6 }, { u: 12, p: 12 }, { u: 24, p: 12 }],
      typname: function (t) { return Z.wert(t.u, 'V') + ' / ' + Z.wert(t.p, 'W'); },
      ersatz: function (el) {
        return {
          name: 'R' + el.id, art: 'R', wert: el.raus ? MODELL.kontaktAuf : mitFehler(el, el.u * el.u / el.p),
          hinweis: 'Lampe ' + Z.wert(el.u, 'V') + ' / ' + Z.wert(el.p, 'W') + (el.raus ? ', herausgedreht' : '')
        };
      },
      beschriftung: function (el) { return Z.wert(el.u, 'V') + ' / ' + Z.wert(el.p, 'W'); },
      info: {
        einsteiger: function (el) { return 'Die Lampe wandelt elektrische Energie in Licht und Wärme um. Bei ' + Z.wert(el.u, 'V') + ' leuchtet sie so hell, wie sie soll.'; },
        fortgeschritten: function (el) { return 'Nennwerte: ' + Z.wert(el.u, 'V') + ' und ' + Z.wert(el.p, 'W') + '. Annahme im Modell: Der Widerstand der Lampe ändert sich nicht.'; },
        profi: function () { return 'Im Modell ein fester Widerstand (Spice: R). Bei einer echten Glühlampe steigt er mit der Temperatur.'; }
      }
    },

    schalter: {
      name: 'Schalter', kenn: 'S', einheit: '', vorgabe: { zu: false },
      ersatz: function (el) {
        return { name: 'R' + el.id, art: 'R', wert: el.zu ? MODELL.kontaktZu : MODELL.kontaktAuf, hinweis: 'Schalter ' + (el.zu ? 'geschlossen' : 'offen') };
      },
      beschriftung: function () { return ''; },
      info: {
        einsteiger: function () { return 'Tippe auf den Schalter, um ihn zu schließen oder zu öffnen.'; },
        fortgeschritten: function () { return 'Tippe auf den Schalter, um ihn zu schließen oder zu öffnen.'; },
        profi: function () { return 'Geschlossen ' + Z.wert(MODELL.kontaktZu, 'Ω') + ', offen ' + Z.wert(MODELL.kontaktAuf, 'Ω') + ' (Spice: R).'; }
      }
    },

    /* Anschluss a ist die Anode */
    diode: {
      name: 'Diode', kenn: 'R', einheit: '', vorgabe: { modell: '1N4007' }, drehbar: 'Umdrehen', schraeg: true,
      typname: function (m) { return m.name; },
      ersatz: diodenersatz,
      beschriftung: function (el) { return modellVon(el).name; },
      info: {
        einsteiger: function () { return 'Eine Diode ist ein Halbleiter mit zwei Anschlüssen: Anode (Dreieck) und Kathode (Strich). Am Bauteil zeigt ein Ring die Kathode.'; },
        fortgeschritten: function (el) { return grenzen(el); },
        profi: function (el) { return grenzen(el) + ' Die Modellwerte stehen in der Profi-Ansicht.'; }
      }
    },

    led: {
      name: 'LED', kenn: 'E', einheit: '', vorgabe: { modell: 'LED_ROT' }, drehbar: 'Umdrehen', schraeg: true,
      typname: function (m) { return 'LED ' + m.farbe; },
      ersatz: diodenersatz,
      beschriftung: function (el) { return modellVon(el).farbe; },
      info: {
        einsteiger: function () { return 'Eine LED ist eine Diode, die leuchtet. Das längere Bein ist die Anode.'; },
        fortgeschritten: function () { return 'Leuchtdiode für höchstens 20 mA. In Sperrrichtung verträgt sie nur 5 V.'; },
        profi: function () { return 'Leuchtdiode für höchstens 20 mA (Spice: D). In Sperrrichtung verträgt sie nur 5 V.'; }
      }
    },

    zdiode: {
      name: 'Z-Diode', kenn: 'R', einheit: '', vorgabe: { modell: 'BZX55C5V6' }, drehbar: 'Umdrehen', schraeg: true,
      typname: function (m) { return Z.wert(m.uz, 'V'); },
      ersatz: diodenersatz,
      beschriftung: function (el) { return el.unbekannt ? '?' : Z.wert(modellVon(el).uz, 'V'); },
      info: {
        einsteiger: function () { return 'Die Z-Diode ist eine besondere Diode. Am Bauteil zeigt ein Ring die Kathode.'; },
        fortgeschritten: function (el) { return el.unbekannt ? 'Z-Diode ohne lesbare Aufschrift, höchstens 0,5 W.' : 'Z-Diode ' + modellVon(el).name + ', verträgt höchstens ' + Z.wert(modellVon(el).pmax || 0.5, 'W') + '.'; },
        profi: function (el) { return el.unbekannt ? 'Z-Diode ohne lesbare Aufschrift, höchstens 0,5 W.' : 'Z-Diode ' + modellVon(el).name + ' (Spice: D mit BV), verträgt höchstens ' + Z.wert(modellVon(el).pmax || 0.5, 'W') + '.'; }
      }
    },

    /* emitterOben: Emitter bzw. Source liegt an Plus, ein neues Bauteil steht deshalb andersherum im Plan */
    npn: transistor('NPN', 'NPN-Transistor', 'NPN', 'BD139', ['C', 'E', 'B']),
    pnp: Object.assign(transistor('PNP', 'PNP-Transistor', 'PNP', 'BD140', ['C', 'E', 'B']), { emitterOben: true }),
    nmos: transistor('N-Kanal', 'N-Kanal-MOSFET', 'N-MOSFET', 'IRLZ44N', ['D', 'S', 'G']),
    pmos: Object.assign(transistor('P-Kanal', 'P-Kanal-MOSFET', 'P-MOSFET', 'IRF9540N', ['D', 'S', 'G']), { emitterOben: true }),

    /* Elko, Anschluss a ist der Pluspol */
    kondensator: {
      name: 'Kondensator', kenn: 'C', einheit: 'F', vorgabe: { wert: 1e-3 }, werte: mikro([10, 22, 47, 100, 220, 470, 1000, 2200, 4700, 10000]), drehbar: 'Umdrehen', ladungen: 'bis zu den Platten',
      ersatz: function (el) { return { name: /^C/i.test(el.id) ? el.id : 'C' + el.id, art: 'C', wert: el.wert }; },
      beschriftung: function (el) { return Z.wert(el.wert, 'F'); },
      info: {
        einsteiger: function () { return 'Ein Kondensator speichert elektrische Ladung und gibt sie wieder ab.'; },
        fortgeschritten: function () { return 'Elektrolytkondensator (Elko). Er ist gepolt: Der Anschluss mit + muss an Plus.'; },
        profi: function () { return 'Elektrolytkondensator ohne Verlustwiderstand (Spice: C). Bei echten Elkos darf die Kapazität um 20 % abweichen.'; }
      }
    },

    strommesser: {
      name: 'Strommesser', kenn: 'P', einheit: 'A', buchstabe: 'A', vorgabe: {}, messgeraet: true,
      ersatz: function (el) { return { name: 'R' + el.id, art: 'R', wert: MODELL.strommesser, hinweis: 'Strommesser' }; },
      beschriftung: function () { return ''; },
      info: {
        einsteiger: function (el, erg) { return 'Der Strommesser zeigt, wie viel Strom an dieser Stelle fließt.' + messarten(erg); },
        fortgeschritten: function (el, erg) { return 'Der Strommesser misst nur den Strom, der durch ihn hindurchfließt.' + (messarten(erg, true) || ' Fließt er bei + hinein, ist die Anzeige positiv.'); },
        profi: function (el, erg) { return 'Auch ein Strommesser hat einen Innenwiderstand, hier ' + Z.wert(MODELL.strommesser, 'Ω') + '.' + (messarten(erg, true) || ' Fließt der Strom bei + hinein, ist die Anzeige positiv.'); }
      }
    },

    spannungsmesser: {
      name: 'Spannungsmesser', kenn: 'P', einheit: 'V', buchstabe: 'V', vorgabe: {}, messgeraet: true, ladungen: false,
      ersatz: function (el) { return { name: 'R' + el.id, art: 'R', wert: MODELL.spannungsmesser, hinweis: 'Spannungsmesser' }; },
      beschriftung: function () { return ''; },
      info: {
        einsteiger: function (el, erg) { return 'Der Spannungsmesser zeigt die Spannung zwischen seinen beiden Anschlüssen.' + messarten(erg); },
        fortgeschritten: function (el, erg) { return 'Der Spannungsmesser zeigt die Spannung zwischen seinen beiden Anschlüssen.' + (messarten(erg, true) || ' Liegt + am höheren Potenzial, ist die Anzeige positiv.'); },
        profi: function (el, erg) { return 'Auch ein Spannungsmesser ist ein Bauteil im Stromkreis.' + (messarten(erg, true) || ' Liegt + am höheren Potenzial, ist die Anzeige positiv.'); }
      }
    },

    /* Ein Kanal des Oszilloskops: a ist die Messspitze, b die Masseklemme */
    oszi: {
      name: 'Oszilloskop', kenn: 'CH', einheit: '', vorgabe: {}, messgeraet: true, tastkopf: true, ladungen: false,
      ersatz: function (el) { return { name: 'R' + el.id, art: 'R', wert: MODELL.oszi, hinweis: 'Oszilloskop' }; },
      beschriftung: function () { return ''; },
      info: {
        einsteiger: function (el) { return 'Kanal ' + el.id.slice(2) + ' zeigt die Spannung zwischen der Messspitze (ausgefüllter Punkt) und der Masseklemme (Ring).'; },
        fortgeschritten: function () { return 'Die Messspitze ist der ausgefüllte Punkt, die Masseklemme der Ring.'; },
        profi: function () { return 'Messspitze: ausgefüllter Punkt, Masseklemme: Ring. Innenwiderstand mit Tastkopf ' + Z.wert(MODELL.oszi, 'Ω') + '.'; }
      }
    },

    leitung: {
      name: 'Leitung', kenn: 'W', einheit: '', vorgabe: {}, schraeg: true, ladungen: false, /* Leitungsstücke kommen aus dem Ergebnis */
      beschriftung: function () { return ''; },
      info: {
        einsteiger: function () { return 'Die Leitung verbindet die Bauteile.'; },
        fortgeschritten: function () { return 'Die Leitung verbindet die Bauteile. Ihr Widerstand ist im Modell null.'; },
        profi: function () { return 'Verbindung ohne Widerstand. Alle Punkte einer Leitung bilden einen Knoten.'; }
      }
    }
  };

  /* Was ein Messgerät bei Wechselspannung anzeigen kann, einzustellen im Messfenster. Bei Gleichspannung gibt es
     nichts zu wählen. knopf: Aufschrift, wert: siehe kennwert() in js/kern/schaltung.js.
     Welche Knöpfe es gibt, steht in messarten() (js/oberflaeche/programm.js). */
  SIM.messarten = {
    rms: { knopf: 'RMS', name: 'Effektivwert', wert: 'eff' },
    peak: { knopf: 'peak', name: 'Scheitelwert', wert: 'scheitel' },
    ac: { knopf: 'AC', name: 'Amplitude des Wechselanteils', wert: 'amplitude' },
    av: { knopf: 'AV', name: 'Mittelwert', wert: 'mittel' }
  };
  SIM.messart = function (el) { return SIM.messarten.hasOwnProperty(el.messart) ? el.messart : 'rms'; };

  /* Satz für den Infotext, nur bei Wechselspannung. erg: Ergebnis der Rechnung */
  function messarten(erg, mitAC) {
    return erg && erg.zeit ? ' Im Messfenster stellst du ein, was er anzeigt: RMS ist der Effektivwert, peak der Scheitelwert.' + (mitAC ? ' AC zeigt, wie weit der Wechselanteil nach oben und unten schwankt.' : '') : '';
  }

  function grenzen(el) {
    var m = modellVon(el);
    return 'Diode ' + m.name + (m.imax ? ', Dauerstrom höchstens ' + Z.wert(m.imax, 'A') : '') + (m.usperr ? ', Sperrspannung höchstens ' + Z.wert(m.usperr, 'V') : '') + '.';
  }

  /* drehbar: Aufschrift des Knopfes zum Umdrehen. unbekannt: true an einem Bauteil versteckt seine Werte. */

  /* Dioden, LEDs und Z-Dioden */
  SIM.istDiode = function (el) { return el.typ === 'diode' || el.typ === 'led' || el.typ === 'zdiode'; };
  SIM.istTransistor = function (el) { var k = SIM.bauteile[el.typ]; return !!k && !!k.anschluesse; };
  /* Name, unter dem Spannung und Strom an der Basis bzw. am Gate im Ergebnis stehen, z. B. Q1.B.
     Unter Q1 stehen die Spannung zwischen Kollektor und Emitter und der Strom in den Kollektor. */
  SIM.steuerzweig = function (el) { return el.id + '.' + SIM.bauteile[el.typ].anschluesse[2]; };
  SIM.istMessgeraet = function (el) { return !!SIM.bauteile[el.typ].messgeraet; };
  /* Nur mit Messleitungen angeschlossen, sitzt also nicht selbst auf einem Platz */
  SIM.anMessleitung = function (el) { return !!el.kanal || !!SIM.bauteile[el.typ].tastkopf; };
})();
