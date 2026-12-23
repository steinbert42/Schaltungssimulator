/* Modul Gleichrichter: Oszilloskop, M1U, B2U, B6U und Glättung, Aufträge für die drei Niveaustufen.
   Aufbau eines Schritts: siehe js/oberflaeche/auftraege.js
   Formelzeichen: U_s Wechselspannung aus dem Transformator, U_d Gleichspannung an der Last */
(function () {
  'use strict';
  var SIM = window.SIM, mikro = SIM.werte.mikro, B = SIM.bausteine;
  var lampe = B.lampe, ohm = B.ohm, plan = B.plan, strang = B.strang, steckfeld = B.steckfeldSchraeg;

  function quelle(o) { return Object.assign({ typ: 'wechselquelle', id: 'G1', uname: 'U_s' }, o); }
  function diode(id, mehr) { return Object.assign({ typ: 'diode', id: id }, mehr); }
  function elko(o) { return Object.assign({ typ: 'kondensator', id: 'C1' }, o); }
  function last(id, wert, werte) { return Object.assign(ohm(id, wert, werte), { uname: 'U_d' }); }
  function kanal(id, a, b, name) { return { typ: 'oszi', id: id, a: a, b: b, groesse: name }; }
  function volt(id, a, b, wo) { return { typ: 'spannungsmesser', id: id, a: a, b: b, kanal: { art: 'v', wo: wo } }; }

  /* Eine Diode (M1U). o.g: Quelle, o.c: Elko oder 'platz', o.last: Last, o.ch: Kanäle an Quelle und Last */
  function m1u(o) {
    var p = plan(34, 19);
    strang(p, [3, 4], [3, 15], [[7, 11, quelle(o.g)]]);
    strang(p, [3, 4], [18, 4], [[8, 12, diode('R1', o.diode)]]);
    strang(p, [18, 4], [27, 4]);
    if (o.c) strang(p, [18, 4], [18, 15], [[8, 12, o.c]]);
    strang(p, [27, 4], [27, 15], [[8, 12, o.last]]);
    strang(p, [3, 15], [18, 15]);
    strang(p, [18, 15], [27, 15]);
    if (o.ch) p.elemente.push(kanal('CH1', [3, 7], [3, 11], 'u_s'), kanal('CH2', [27, 8], [27, 12], 'u_d'));
    return p;
  }

  /* Brücke (B2U) als Raute: links Minus, rechts Plus, oben und unten die Wechselspannung.
     o.g: Quelle, o.c: Elko oder 'platz', o.last: Last R5, o.quelle, o.ausgang: Kanäle des Oszilloskops,
     o.p1: Spannungsmesser an der Last, o.weit: nur der Platz dafür, o.links: Abstand der Brücke vom linken Rand */
  function b2u(o) {
    var x = o.links || 8, c = x + 13, r = x + 20, p = plan(x + (o.p1 || o.weit ? 31.5 : 26), 21);
    strang(p, [3, 5], [3, 15], [[8, 12, quelle(o.g)]]);
    strang(p, [3, 5], [x + 5, 5]);
    strang(p, [3, 15], [x + 5, 15]);
    p.elemente.push(
      diode('R1', { a: [x + 5, 5], b: [x + 10, 10] }), diode('R2', { a: [x + 5, 15], b: [x + 10, 10] }),
      diode('R3', { a: [x, 10], b: [x + 5, 5] }), diode('R4', { a: [x, 10], b: [x + 5, 15] })
    );
    strang(p, [x, 10], [x, 18]);
    if (o.c) {
      strang(p, [x + 10, 10], [c, 10]);
      strang(p, [c, 10], [r, 10]);
      strang(p, [c, 10], [c, 18], [[12, 16, o.c]]);
      strang(p, [x, 18], [c, 18]);
      strang(p, [c, 18], [r, 18]);
    } else {
      strang(p, [x + 10, 10], [r, 10]);
      strang(p, [x, 18], [r, 18]);
    }
    strang(p, [r, 10], [r, 18], [[12, 16, o.last]]);
    if (o.quelle) p.elemente.push(kanal(o.quelle, [3, 8], [3, 12], 'u_s'));
    if (o.ausgang) p.elemente.push(kanal(o.ausgang, [r, 12], [r, 16], 'u_d'));
    if (o.p1) p.elemente.push(volt('P1', [r, 12], [r, 16], r + 6));
    return p;
  }

  /* Brücke für Drehstrom (B6U), Dioden in der üblichen Reihenfolge nummeriert */
  function b6u() {
    var p = plan(39, 22);
    [[8, 0], [11, -120], [14, 120]].forEach(function (g, nr) {
      strang(p, [3, g[0]], [13 + 5 * nr, g[0]], [[5, 9, { typ: 'wechselquelle', id: 'G' + (nr + 1), wert: 230, phase: g[1], um: true, knapp: true }]]);
    });
    strang(p, [3, 8], [3, 14]);
    [[13, 'R1', 'R4'], [18, 'R3', 'R6'], [23, 'R5', 'R2']].forEach(function (z) {
      strang(p, [z[0], 19], [z[0], 3], [[19, 15, diode(z[2], { knapp: true })], [7, 3, diode(z[1], { knapp: true })]]);
    });
    strang(p, [13, 3], [29, 3]);
    strang(p, [13, 19], [29, 19]);
    strang(p, [29, 3], [29, 19], [[9, 13, last('R7', 470)]]);
    p.elemente.push(kanal('CH1', [29, 9], [29, 13], 'u_d'));
    return p;
  }

  /* Bilder für die Auswahl: zwei Perioden */
  function sinus(x) { return Math.sin(4 * Math.PI * x); }
  function bild(f) { return SIM.kurvenbild([{ f: f }], { x: 't', y: 'u' }); }

  /* -------------------------------------------------------------- Einsteiger */
  var einsteiger = [
    {
      titel: 'Wechselspannung auf dem Oszilloskop',
      schaltung: function () {
        var p = plan(34, 18);
        strang(p, [3, 4], [3, 15], [[7, 11, { typ: 'wechselquelle', id: 'G1', wert: 12 }]]);
        strang(p, [3, 4], [18, 4]);
        strang(p, [18, 4], [18, 15], [[7, 11, lampe('E1', 12, 6)]]);
        strang(p, [18, 15], [3, 15]);
        p.elemente.push(volt('P1', [18, 7], [18, 11], 26), kanal('CH1', [3, 7], [3, 11], 'u'));
        return p;
      },
      oszi: { zeit: 5e-3, v1: 5 },
      text: '<p>Die Quelle [[G1]] liefert Wechselspannung, wie ein Transformator. Das Oszilloskop zeigt, wie sich die Spannung mit der Zeit ändert. Ein Kästchen auf dem Schirm heißt Teilung, auf Englisch „Division“ oder kurz „Div“.</p>' +
        '<p>In der Zeitlupe läuft alles 300-mal langsamer. Den Zeiger auf dem Schirm kannst du auch von Hand verschieben.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Schalte die Strompfeile ein und beobachte in der Zeitlupe eine ganze Periode. Halte die Zeitlupe dann an, wenn fast kein Strom fließt.',
          test: function (z) { var t = z.zeitlupe; return t.an && !t.laeuft && Math.abs(z.erg.u.G1) < 0.25 * z.kennwert('u', 'G1', 'max'); }
        },
        {
          art: 'zahl', text: 'Bestimme am Oszilloskop, wie lange eine Periode dauert.', groesse: '{T}', einheit: 'ms', soll: 20, toleranz: 0.05,
          fehler: [{ wert: 10, text: 'Zu einer Periode gehören beide Halbwellen, die positive und die negative.' }, { wert: 4, text: 'Das ist die Zahl der Teilungen. Wie viele Millisekunden hat eine Teilung?' }, { wert: 50, text: 'So viel Zeit passt auf den ganzen Schirm.' }]
        },
        {
          art: 'zahl', text: 'Berechne, wie viele Perioden in einer Sekunde ablaufen.', groesse: '{f}', einheit: 'Hz', soll: 50, toleranz: 0.03,
          fehler: [{ wert: 0.05, text: 'Eine Sekunde hat 1000 ms.' }, { wert: 100, text: 'Das ist die Zahl der Halbwellen.' }, { wert: 20, text: 'So viele Millisekunden dauert eine Periode. Wie oft passt das in eine Sekunde?' }]
        },
        {
          art: 'wahl', text: 'Der höchste Punkt der Kurve heißt Scheitelwert. Er ist größer als die 12 V, die [[P1]] anzeigt. [[P1]] steht im Messfenster auf RMS und zeigt den Effektivwert. Was bedeutet das?',
          optionen: [
            { text: 'Mit einer Gleichspannung von 12 V würde die Lampe genauso hell leuchten.', ok: true },
            { text: 'Im Durchschnitt beträgt die Spannung 12 V.', antwort: 'Die positive und die negative Halbwelle heben sich auf. Der Durchschnitt ist 0 V.' },
            { text: 'Das Multimeter ist zu langsam, um den höchsten Punkt zu treffen.', antwort: 'Das Multimeter ist schnell genug. Tippe im Messfenster auf peak, dann zeigt es den Scheitelwert.' }
          ]
        }
      ],
      tipps: ['Zähle die Teilungen von einem Hochpunkt bis zum nächsten. Unter dem Schirm steht, wie viel Zeit eine Teilung bedeutet.'],
      merke: 'Eine Periode besteht aus einer positiven und einer negativen Halbwelle. Die Frequenz sagt, wie viele Perioden in eine Sekunde passen: {f} = 1 : {T}. Ein Multimeter zeigt bei Wechselspannung den Effektivwert (RMS).'
    },
    {
      titel: 'Eine Diode an Wechselspannung',
      schaltung: function () { return m1u({ g: { wert: 12 }, diode: { typen: ['1N4007'] }, last: last('R2', 100), ch: true }); },
      oszi: { zeit: 5e-3, v1: 5 }, regler: ['R1'], drehbar: ['R1'],
      text: '<p>Elektronische Geräte brauchen Gleichspannung, ein Transformator liefert aber Wechselspannung. Hier sitzt zwischen der Quelle [[G1]] und der Last [[R2]] eine einzelne Diode.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Schalte die Strompfeile ein und verfolge den Strom in der Zeitlupe mindestens eine Periode lang.', test: function (z) { return z.zeitlupe.perioden >= 1; } },
        {
          art: 'wahl', text: 'CH1 zeigt die Spannung der Quelle, CH2 die Spannung an der Last. Welches Bild zeigt die Spannung an der Diode [[R1]]?',
          optionen: [
            { bild: bild(function (x) { return sinus(x); }), antwort: 'Dann bliebe für die Last nie etwas übrig. Vergleiche mit CH2.' },
            { bild: bild(function (x) { return Math.max(0, sinus(x)); }), antwort: 'Das ist die Spannung an der Last.' },
            { bild: bild(function (x) { return Math.min(0.05, sinus(x)); }), ok: true, antwort: 'Richtig. Leitet die Diode, liegt fast keine Spannung an ihr. Sperrt sie, liegt die ganze Spannung an ihr.' },
            { bild: bild(function () { return 0.05; }), antwort: 'Das stimmt nur, solange die Diode leitet.' }
          ]
        },
        {
          art: 'wahl', text: 'Drehe die Diode um. Was ändert sich an der Last?',
          optionen: [
            { text: 'Es ändert sich nichts.', antwort: 'Vergleiche CH2 vor und nach dem Umdrehen.' },
            { text: 'Es kommen nur noch die negativen Halbwellen an.', ok: true, antwort: 'Richtig. An der Last sind Plus und Minus jetzt vertauscht.' },
            { text: 'Es kommt gar nichts mehr an.', antwort: 'Schau auf CH2, nachdem du die Diode umgedreht hast.' }
          ]
        },
        {
          art: 'text', text: 'Eine Lampe an diesem Gleichrichter leuchtet nur schwach und flackert. Erkläre, woran das liegt.',
          beispiel: 'Nur jede zweite Halbwelle kommt bei der Lampe an. Dazwischen bekommt sie keine Spannung und wird dunkler, deshalb flackert sie. Im Mittel bekommt sie viel weniger Leistung.'
        }
      ],
      tipps: ['Spannung der Quelle, Diode und Last gehören zu einer Reihenschaltung. Was CH2 nicht zeigt, muss an der Diode liegen.'],
      merke: 'Eine einzelne Diode lässt nur eine der beiden Halbwellen durch. An der Last liegt eine pulsierende Gleichspannung. Die Schaltung heißt M1U.'
    },
    {
      titel: 'Vier Dioden in einer Brücke',
      schaltung: function () { return b2u({ g: { wert: 12 }, last: last('R5', 100), quelle: 'CH1', ausgang: 'CH2' }); },
      oszi: { zeit: 5e-3, v1: 5 }, anzeige: { strom: true },
      text: '<p>Vier Dioden sind zu einer Brücke verschaltet. Links liegt die Wechselspannung der Quelle [[G1]] an, rechts die Last [[R5]]. Verfolge den Strom in der Zeitlupe.</p>',
      pruefungen: [
        {
          art: 'auswahl', text: 'Welche Dioden leiten in der positiven Halbwelle von CH1?', ids: ['R1', 'R2', 'R3', 'R4'], soll: ['R1', 'R4'],
          antwort: 'Richtig. Der Strom fließt durch [[R1]] zur Last und durch [[R4]] zurück.', falsch: 'Halte die Zeitlupe in der positiven Halbwelle an. Verfolge den Strom von der Quelle zur Last und wieder zurück.'
        },
        {
          art: 'auswahl', text: 'Welche Dioden leiten in der negativen Halbwelle?', ids: ['R1', 'R2', 'R3', 'R4'], soll: ['R2', 'R3'],
          antwort: 'Richtig. In der Last [[R5]] fließt der Strom trotzdem in dieselbe Richtung.', falsch: 'Halte die Zeitlupe in der negativen Halbwelle an und verfolge den Strom.'
        },
        {
          art: 'zahl', text: 'Berechne, wie viele Halbwellen in einer Sekunde an der Last ankommen.', einheit: 'Halbwellen', soll: 100, toleranz: 0.01,
          fehler: [{ wert: 50, text: 'So viele sind es mit einer einzelnen Diode. Vergleiche CH1 und CH2.' }]
        },
        {
          art: 'wahl', text: 'Der Scheitelwert von CH2 ist etwas kleiner als der von CH1. Woran liegt das?',
          optionen: [
            { text: 'Die Last verbraucht einen Teil der Spannung.', antwort: 'CH2 zeigt genau die Spannung an der Last. Was liegt noch auf dem Weg des Stroms?' },
            { text: 'Der Strom fließt immer durch zwei Dioden, jede braucht etwa 0,7 V.', ok: true },
            { text: 'Zwei Dioden sperren und verbrauchen dabei Spannung.', antwort: 'Durch sperrende Dioden fließt kein Strom. Welche Dioden liegen auf dem Weg des Stroms?' }
          ]
        }
      ],
      info: [{ titel: 'Diese Messung im Labor', text: 'An einem echten Oszilloskop sind die Masseklemmen beider Kanäle miteinander verbunden. So angeschlossen würden sie eine Diode der Brücke überbrücken. Im Labor misst man deshalb nacheinander oder nimmt einen Differenztastkopf.' }],
      merke: 'In jeder Halbwelle leiten zwei Dioden, die sich gegenüberliegen. Der Strom fließt in der Last immer in dieselbe Richtung. Die Schaltung heißt B2U.'
    },
    {
      titel: 'Ein Kondensator an der Brücke',
      schaltung: function () {
        return b2u({
          g: { wert: 12 }, c: elko({ wert: 1e-4, werte: mikro([47, 100, 220, 470, 1000, 2200, 4700]) }), last: last('R5', 100, [47, 100, 220, 470, 1000]),
          ausgang: 'CH1', p1: true
        });
      },
      oszi: { zeit: 5e-3, v1: 5 }, regler: ['C1', 'R5'],
      text: '<p>Parallel zur Last [[R5]] liegt jetzt der Kondensator [[C1]]. Der Abstand zwischen dem höchsten und dem tiefsten Wert der Spannung heißt Welligkeit.</p>',
      pruefungen: [
        {
          art: 'pfeile', text: 'Vergrößere die Kapazität von [[C1]]. Gib an, was sich ändert.',
          zeilen: [{ text: 'Welligkeit', soll: 'ab' }, { text: 'Effektivwert der Spannung ([[P1]])', soll: 'auf' }, { text: 'Zahl der Wellen auf dem Schirm', soll: 'gleich' }]
        },
        {
          art: 'pfeile', text: 'Das Gerät braucht mehr Strom, [[R5]] wird also kleiner. Gib an, was sich ändert.',
          zeilen: [{ text: 'Strom durch die Last', soll: 'auf' }, { text: 'Welligkeit', soll: 'auf' }, { text: 'Effektivwert der Spannung ([[P1]])', soll: 'ab' }]
        },
        {
          art: 'wahl', text: 'Woher bekommt die Last ihren Strom, wenn die Spannung der Quelle gerade klein ist?',
          optionen: [
            { text: 'aus den Dioden', antwort: 'Dioden speichern nichts. In dieser Zeit sperren sie.' },
            { text: 'direkt aus der Quelle', antwort: 'Schalte die Strompfeile ein. Fließt in dieser Zeit Strom durch die Dioden?' },
            { text: 'aus dem Kondensator', ok: true, antwort: 'Richtig. Er hat sich vorher aufgeladen.' }
          ]
        },
        {
          art: 'text', text: 'Bei manchen Geräten leuchtet die Kontrollleuchte noch kurz weiter, nachdem der Stecker gezogen ist. Erkläre, warum.',
          beispiel: 'Der Kondensator im Netzteil ist noch geladen und versorgt die Leuchte, bis er leer ist. Deshalb kann in einem Netzteil auch nach dem Ausschalten noch Spannung liegen.'
        }
      ],
      merke: 'Der Kondensator lädt sich auf, solange die Spannung hoch ist, und versorgt dazwischen die Last. Die Welligkeit ist klein, wenn die Kapazität groß und der Strom der Last klein ist.'
    },
    {
      titel: 'Mehr Volt als vorher',
      schaltung: function () { return b2u({ g: { wert: 18 }, c: elko({ wert: 2.2e-3 }), last: last('R5', 1000), quelle: 'CH1', ausgang: 'CH2', p1: true }); },
      oszi: { zeit: 5e-3, v1: 10 },
      text: '<p>Auf dem Transformator steht: 18 V Wechselspannung. [[P1]] misst die Gleichspannung an der Last [[R5]]. Hinter dem Gleichrichter sind es mehr Volt als davor.</p>',
      pruefungen: [
        {
          art: 'wahl', text: 'Woher kommt die höhere Spannung?',
          optionen: [
            { text: 'Der Kondensator erzeugt zusätzliche Spannung.', antwort: 'Ein Kondensator speichert nur, was er vorher bekommen hat.' },
            { text: 'Der Kondensator lädt sich fast auf den Scheitelwert auf. Die 18 V auf dem Transformator sind der Effektivwert.', ok: true },
            { text: 'Die Dioden verstärken die Spannung.', antwort: 'An jeder leitenden Diode geht sogar etwas Spannung verloren.' }
          ]
        },
        {
          art: 'zahl', text: 'Bestimme am Oszilloskop den Scheitelwert der Wechselspannung.', groesse: '{û}', einheit: 'V', soll: 25.5, toleranz: 0.05,
          fehler: [{ wert: 18, text: 'Das ist der Effektivwert. Zähle auf dem Schirm die Teilungen von der Mitte bis zum höchsten Punkt.' }, { wert: 51, text: 'Das ist der Abstand vom tiefsten bis zum höchsten Punkt. Der Scheitelwert zählt ab der Mitte.' }]
        },
        {
          art: 'zahl', text: 'Teile den Scheitelwert durch den Effektivwert. Dieses Verhältnis ist bei jeder sinusförmigen Spannung gleich.', groesse: '{k}', einheit: '', soll: 1.4142, toleranz: 0.045,
          fehler: [{ wert: 0.706, text: 'Teile den größeren Wert durch den kleineren.' }]
        },
        {
          art: 'zahl', text: 'Ein anderer Transformator liefert 24 V. Berechne, auf welche Spannung sich der Kondensator dort auflädt. Rechne mit 0,7 V für jede Diode.', groesse: '{U_d}', einheit: 'V', soll: 32.5, toleranz: 0.012,
          fehler: [
            { wert: 33.9, text: 'Auf dem Weg zum Kondensator liegen noch Dioden.' }, { wert: 33.2, text: 'In der Brücke fließt der Strom immer durch zwei Dioden.' },
            { wert: 22.6, text: 'Rechne zuerst den Scheitelwert aus.' }, { wert: 31.1, text: 'Es leiten nur zwei der vier Dioden.' }
          ]
        }
      ],
      tipps: ['Der Scheitelwert ist immer etwa 1,41-mal so groß wie der Effektivwert.'],
      merke: 'Der Scheitelwert einer sinusförmigen Spannung ist {û} = √2 · {U}, also etwa 1,41 · {U}. Hinter der Brücke lädt sich der Kondensator auf den Scheitelwert auf, abzüglich der Spannung an zwei Dioden.'
    },
    {
      titel: 'Stimmt das?',
      schaltung: function () {
        return b2u({
          g: { wert: 12 }, c: elko({ wert: 4.7e-4, werte: mikro([10, 47, 100, 220, 470, 1000, 2200, 4700]) }), last: last('R5', 100, [47, 100, 220, 470, 1000]),
          quelle: 'CH1', ausgang: 'CH2', p1: true
        });
      },
      oszi: { zeit: 5e-3, v1: 5 }, regler: ['C1', 'R5'],
      text: '<p>Entscheide bei jeder Aussage. Die Schaltung hilft dir beim Prüfen.</p>',
      pruefungen: [
        {
          art: 'stimmt', text: 'Aussagen zu Gleichrichtern',
          aussagen: [
            { text: 'Ist in der Brücke eine Diode unterbrochen, kommt an der Last gar nichts mehr an.', soll: false, antwort: 'Eine der beiden Halbwellen kommt noch durch, wie bei der Schaltung mit einer Diode.' },
            { text: 'Braucht die Last mehr Strom, wird die Welligkeit größer.', soll: true, antwort: 'Der Kondensator entlädt sich zwischen zwei Halbwellen stärker.' },
            { text: 'Mit einem großen Kondensator braucht man keine Dioden mehr.', soll: false, antwort: 'Ohne Dioden würde der Kondensator in jeder Halbwelle umgeladen. An der Last läge weiter Wechselspannung.' },
            { text: 'Bei einer ganz glatten Gleichspannung sind Effektivwert und Scheitelwert gleich groß.', soll: true, antwort: 'Eine glatte Spannung hat immer denselben Wert. Vergleiche RMS und peak bei [[P1]], einmal mit einem kleinen und einmal mit einem großen Kondensator.' },
            { text: 'Bei einem Elko ist es egal, wie herum er eingebaut ist.', soll: false, antwort: 'Ein Elko ist gepolt. Falsch herum kann er platzen.' }
          ]
        }
      ]
    }
  ];

  /* --------------------------------------------------------- Fortgeschritten */
  var OFFEN = ['R1', 'R2', 'R3', 'R4'].map(function (id) { return [id, 'offen']; });

  var fortgeschritten = [
    {
      titel: 'Eine unbekannte Wechselspannung',
      schaltung: function () {
        var p = plan(30, 18);
        strang(p, [6, 4], [6, 15], [[7, 11, { typ: 'wechselquelle', id: 'G1', wert: 10.6066, f: 125, unbekannt: true }]]);
        strang(p, [6, 4], [22, 4]);
        strang(p, [22, 4], [22, 15], [[7, 11, ohm('R1', 1000)]]);
        strang(p, [22, 15], [6, 15]);
        return p;
      },
      fest: true, werkzeuge: ['oszi'], oszi: { zeit: 2e-2, v1: 50, v2: 50 },
      text: '<p>Die Quelle [[G1]] liefert eine Wechselspannung. Ihr Wert und ihre Frequenz sind nicht bekannt. Das Oszilloskop findest du über dem Schaltplan.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Schließe den Kanal CH1 so an, dass er die Spannung der Quelle zeigt.', test: function (z) { return !!z.osziAn('G1'); } },
        {
          art: 'zustand', text: 'Stelle das Oszilloskop ein: Auf dem Schirm sollen zwei bis drei Perioden stehen, und die Kurve soll mindestens vier Teilungen hoch sein.',
          test: function (z) { return z.oszi.gutAblesbar(z.osziAn('G1'), [2, 3.2], 4); }
        },
        {
          art: 'zahl', text: 'Bestimme die Dauer einer Periode und berechne daraus die Frequenz.', groesse: '{f}', einheit: 'Hz', soll: 125, toleranz: 0.04,
          fehler: [{ wert: 8, text: 'Das ist die Dauer einer Periode in Millisekunden.' }, { wert: 0.125, text: 'Eine Sekunde hat 1000 ms.' }, { wert: 250, text: 'Zu einer Periode gehören zwei Halbwellen.' }, { wert: 50, text: 'Diese Spannung kommt nicht aus dem Stromnetz. Lies die Dauer einer Periode ab.' }]
        },
        {
          art: 'zahl', text: 'Bestimme den Scheitelwert und berechne daraus den Effektivwert.', groesse: '{U}', einheit: 'V', soll: 10.6, toleranz: 0.04,
          fehler: [{ wert: 15, text: 'Das ist der Scheitelwert.' }, { wert: 21.2, text: 'Der Effektivwert ist kleiner als der Scheitelwert.' }, { wert: 30, text: 'Das ist der Abstand vom tiefsten bis zum höchsten Punkt.' }]
        }
      ],
      tipps: ['Ein Kanal braucht zwei Anschlüsse: zuerst die Messspitze, dann die Masseklemme.', 'Die Dauer einer Periode ist die Zahl der Teilungen mal die Zeit je Teilung.', 'Der Scheitelwert ist √2-mal so groß wie der Effektivwert.'],
      info: [{ titel: 'Achtung bei der Masseklemme', text: 'Die Masseklemme eines echten Oszilloskops ist über den Schutzleiter mit der Erde verbunden. An einem Netz mit 230 V macht sie deshalb einen Kurzschluss. Hinter einem Transformator ist die Messung möglich.' }],
      merke: 'Mit dem Oszilloskop bestimmst du die Periodendauer und den Scheitelwert. Daraus folgen {f} = 1 : {T} und {U} = {û} : √2.'
    },
    {
      titel: 'Messwert und Tabellenbuch',
      schaltung: function () { return b2u({ g: { wert: 18 }, last: last('R5', 100), links: 13 }); },
      fest: true, werkzeuge: ['spannungsmesser', 'oszi'], messarten: ['rms', 'peak', 'ac', 'av'], oszi: { zeit: 5e-3, v1: 10 },
      text: '<p>Ein Transformator liefert 18 V an eine Brückenschaltung ohne Kondensator. Was ein Multimeter anzeigt, stellst du im Messfenster ein: RMS ist der Effektivwert, AV der Mittelwert.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Miss gleichzeitig den Effektivwert der Wechselspannung an der Quelle [[G1]] und den Mittelwert der Gleichspannung an der Last [[R5]].', test: function (z) { return z.misstSpannung('G1', 'rms') && z.misstSpannung('R5', 'av'); } },
        {
          art: 'zahl', text: 'Im Tabellenbuch steht für jede Gleichrichterschaltung, wie groß der Mittelwert der Gleichspannung im Verhältnis zur Wechselspannung ist. Berechne ihn für 18 V.', groesse: '{U_d}', einheit: 'V', soll: 16.2, toleranz: 0.012,
          fehler: [{ wert: 8.1, text: 'Das ist der Wert für die Schaltung mit einer Diode (M1U).' }, { wert: 25.5, text: 'Das ist der Scheitelwert.' }, { wert: 24.3, text: 'Das ist der Wert für die Drehstrombrücke (B6U).' }, { wert: 20, text: 'Du hast geteilt. Die Gleichspannung ist kleiner als der Effektivwert der Wechselspannung.' }]
        },
        {
          art: 'text', text: 'Dein Messwert ist kleiner als der berechnete Wert. Erkläre die Abweichung.',
          beispiel: 'Das Tabellenbuch rechnet mit Dioden ohne Spannungsverlust. In der Brücke fließt der Strom immer durch zwei Dioden. Dort bleiben zusammen etwa 1,5 V, die an der Last fehlen.'
        },
        {
          art: 'wahl', text: 'An der Last liegt Gleichspannung. Schalte das Messgerät dort trotzdem auf AC. Was sagt die Anzeige?',
          optionen: [
            { text: 'So groß ist der Effektivwert der Quelle.', antwort: 'Vergleiche mit der Anzeige an der Quelle.' },
            { text: 'So weit schwankt die Spannung an der Last nach oben und nach unten.', ok: true },
            { text: 'So groß ist der Scheitelwert an der Last.', antwort: 'Schalte auf peak um und vergleiche.' }
          ]
        }
      ],
      tipps: ['Suche im Tabellenbuch nach Gleichrichterschaltungen. Die Schaltung heißt B2U.'],
      merke: '{U_d} ist der Mittelwert der Gleichspannung. Ohne Kondensator gilt für B2U {U_d} = 0,9 · {U_s} und für M1U {U_d} = 0,45 · {U_s}. Die Dioden verringern diese Werte noch etwas.'
    },
    {
      titel: 'Ein Netzteil brummt',
      schaltung: function () { return B.versteckeFehler(b2u({ g: { wert: 12 }, last: last('R5', 100), links: 13 }), OFFEN); },
      fest: true, hinweise: false, werkzeuge: ['oszi', 'spannungsmesser'], oszi: { zeit: 5e-3, v1: 5 },
      text: '<p>In einer Brücke ist eine Diode unterbrochen. Finde sie mit dem Oszilloskop, ohne eine Diode auszulöten.</p>',
      pruefungen: [
        {
          art: 'wahl', text: 'Welche Diode ist unterbrochen?', nachFehler: B.versetze(OFFEN),
          richtig: 'Richtig. Das hast du ohne Ausbauen gefunden.', falsch: 'Diese Diode war in Ordnung. Jetzt ist eine andere unterbrochen, miss noch einmal.',
          optionen: OFFEN.map(function (f) { return { text: f[0], ok: B.istDefekt(f[0], 'offen') }; })
        },
        {
          art: 'text', text: 'Beschreibe, woran du die unterbrochene Diode auf dem Oszilloskop erkannt hast.',
          beispiel: 'An einer heilen Diode liegen in Durchlassrichtung höchstens etwa 0,7 V, denn dann leitet sie. An der unterbrochenen Diode steht auch in Durchlassrichtung die ganze Halbwelle, weil sie nicht mehr leiten kann.'
        },
        {
          art: 'zahl', text: 'Berechne mit dem Tabellenbuch, wie groß die Gleichspannung mit einer unterbrochenen Diode etwa noch ist. Die Quelle liefert 12 V.', groesse: '{U_d}', einheit: 'V', soll: 5.4, toleranz: 0.02,
          fehler: [{ wert: 10.8, text: 'Das ist der Wert für die heile Brücke.' }]
        }
      ],
      tipps: ['Miss zuerst an der Last. Welche Halbwelle fehlt?', 'In der fehlenden Halbwelle müssten zwei Dioden leiten. Miss die Spannung an beiden.', 'Mit nur noch einer Halbwelle arbeitet die Brücke wie die Schaltung M1U.'],
      merke: 'Fehlt an der Last jede zweite Halbwelle, ist ein Weg durch die Brücke unterbrochen. An der defekten Diode liegt auch in Durchlassrichtung Spannung.'
    },
    {
      titel: 'Den Kondensator berechnen',
      schaltung: function () { return b2u({ g: { wert: 18 }, c: 'platz', last: last('R5', 115), links: 13, weit: true }); },
      fest: true, werkzeuge: ['kondensator', 'oszi', 'spannungsmesser', 'strommesser'], neu: { kondensator: { wert: 1e-4, umgekehrt: true } }, oszi: { zeit: 5e-3, v1: 10 },
      text: '<p>Eine Steuerung [[R5]] braucht 0,2 A. Ihre Versorgungsspannung darf höchstens um 2 V schwanken. Für den Kondensator ist ein Platz frei.</p>',
      pruefungen: [
        {
          art: 'zahl', text: 'Alle 10 ms wird der Kondensator nachgeladen. Berechne die Ladung, die die Steuerung in dieser Zeit braucht.', groesse: '{Q}', einheit: 'mC', soll: 2, toleranz: 0.01,
          fehler: [{ wert: 20, text: 'Rechne die Zeit in Sekunden um: 10 ms sind 0,01 s.' }, { wert: 0.02, text: 'Ladung ist Strom mal Zeit.' }]
        },
        {
          name: 'kapazität', art: 'zahl', text: 'Der Kondensator gibt diese Ladung ab, dabei soll seine Spannung höchstens um 2 V sinken. Berechne die nötige Kapazität.', groesse: '{C}', einheit: 'µF', soll: 1000, toleranz: 0.01,
          fehler: [{ wert: 4000, text: 'Kapazität ist Ladung durch Spannung.' }, { wert: 1, text: 'Die Ziffern stimmen. Ein Millifarad sind 1000 µF.' }]
        },
        {
          art: 'zustand', nach: 'kapazität', text: 'Baue den Kondensator mit der richtigen Polung ein und prüfe die Schwankung mit dem Oszilloskop.',
          test: function (z) { return !!z.osziAn('R5') && z.zahl('kondensator') === 1 && z.kennwert('u', z.alle('kondensator')[0].id, 'min') > 0 && z.welligkeit('R5') <= 2 && z.alle('kondensator')[0].wert <= 2.21e-3; }
        },
        {
          art: 'text', text: 'Die Spannung schwankt sogar um weniger als 2 V. Erkläre, warum.',
          beispiel: 'Gerechnet wurde, als müsste der Kondensator die Steuerung ganze 10 ms allein versorgen. In Wirklichkeit steigt die nächste Halbwelle schon vorher über seine Spannung. Er wird also früher nachgeladen und gibt weniger Ladung ab.'
        }
      ],
      tipps: ['Ladung ist Strom mal Zeit.', 'Kapazität ist Ladung durch Spannung. 0,001 F sind 1000 µF.', 'Stelle am Oszilloskop AC und ein kleineres V/Div ein. Dann siehst du die Schwankung größer.'],
      merke: 'Je mehr Strom die Last braucht, desto größer muss der Kondensator sein: {C} = {I} · {t} : {ΔU}'
    },
    {
      titel: 'Welche Diode hält das aus?',
      schaltung: function () { return m1u({ g: { wert: 24 }, c: elko({ wert: 1e-3 }), last: last('R2', 1000) }); },
      fest: true, werkzeuge: ['oszi'], oszi: { zeit: 5e-3, v1: 5 },
      text: '<p>Ein kleines Netzteil hat nur eine Diode und einen Kondensator. Für die Diode [[R1]] wird ein Ersatzteil gesucht.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Miss mit dem Oszilloskop die Spannung an der Diode [[R1]]. Stelle das Bild so ein, dass die ganze Kurve zu sehen ist.',
          test: function (z) { return z.oszi.gutAblesbar(z.osziAn('R1'), [1, 5.1], 3); }
        },
        {
          art: 'zahl', text: 'Bestimme die größte Spannung, die in Sperrrichtung an der Diode liegt.', groesse: '{U_R}', einheit: 'V', soll: 67, toleranz: 0.06,
          fehler: [{ wert: 33.9, text: 'Das ist der Scheitelwert der Quelle. Lies die Spannung an der Diode ab.' }, { wert: 24, text: 'Das ist der Effektivwert der Quelle.' }]
        },
        {
          art: 'text', text: 'Erkläre, warum an der Diode fast der doppelte Scheitelwert der Quelle liegt.',
          beispiel: 'Der Kondensator hält die Kathode der Diode auf fast +34 V. In der negativen Halbwelle liegt die Anode auf −34 V. Zwischen den beiden Anschlüssen der Diode liegen dann zusammen fast 68 V.'
        },
        {
          art: 'wahl', text: 'Im Lager liegen vier Typen. Wähle die Diode mit der kleinsten Sperrspannung, die hier noch reicht.',
          optionen: [
            { text: '1N4001, Sperrspannung 50 V', antwort: 'Vergleiche mit deinem Messwert.' }, { text: '1N4002, Sperrspannung 100 V', ok: true },
            { text: '1N4004, Sperrspannung 400 V', antwort: 'Sie würde halten. Es reicht aber schon eine Diode mit weniger Sperrspannung.' }, { text: '1N4007, Sperrspannung 1000 V', antwort: 'Sie würde halten. Es reicht aber schon eine Diode mit weniger Sperrspannung.' }
          ]
        }
      ],
      tipps: ['Setze die Messspitze an die Anode und die Masseklemme an die Kathode. Dann zeigt die Kurve in Sperrrichtung nach unten.'],
      merke: 'Mit einer einzelnen Diode und Kondensator liegt in Sperrrichtung der doppelte Scheitelwert an der Diode. In der Brücke ist es nur der einfache.'
    },
    {
      titel: 'Drehstrom gleichrichten',
      schaltung: b6u,
      fest: true, werkzeuge: ['spannungsmesser'], oszi: { zeit: 2e-3, v1: 200 }, anzeige: { strom: true },
      text: '<p>Am Eingang eines Frequenzumrichters wird Drehstrom gleichgerichtet. [[G1]], [[G2]] und [[G3]] sind die drei Außenleiter eines Netzes mit 230/400 V. Die Last [[R7]] steht für den Motor.</p>',
      pruefungen: [
        {
          art: 'zahl', text: 'Verfolge den Strom in der Zeitlupe. Gib an, wie viele der sechs Dioden gleichzeitig leiten.', einheit: 'Dioden', soll: 2, toleranz: 0.001,
          falsch: 'Halte die Zeitlupe an und verfolge den Weg des Stroms von einer Quelle zur Last und wieder zurück.'
        },
        {
          art: 'zahl', text: 'Eine Periode des Netzes dauert 20 ms. Bestimme, wie viele Kuppen die Gleichspannung in dieser Zeit hat.', einheit: 'Kuppen', soll: 6, toleranz: 0.001,
          fehler: [{ wert: 3, text: 'Auf den Schirm passen 20 ms. Zähle über die ganze Breite.' }, { wert: 7, text: 'Zähle eine Kuppe, die am Rand abgeschnitten ist, nicht doppelt.' }]
        },
        { art: 'zustand', text: 'Miss die Gleichspannung an der Last.', test: function (z) { return z.misstSpannung('R7', 'rms'); } },
        {
          art: 'text', text: 'Auf jedem Frequenzumrichter steht, dass man nach dem Abschalten einige Minuten warten muss, bevor man ihn öffnet. Erkläre, warum.',
          beispiel: 'Hinter dem Gleichrichter sitzen im Zwischenkreis große Kondensatoren. Sie sind auf über 500 V geladen und bleiben es nach dem Abschalten noch eine Weile. Wer sie berührt, bekommt einen lebensgefährlichen Schlag. Vor der Arbeit muss man warten und die Spannungsfreiheit prüfen.'
        }
      ],
      merke: 'Die Drehstrombrücke B6U liefert auch ohne Kondensator eine fast glatte Gleichspannung. Am Netz mit 400 V sind es etwa 540 V, also {U_d} = 1,35 · 400 V.'
    }
  ];

  /* ------------------------------------------------------------------- Profi */
  function quelleHat(z, u) { var g = z.alle('wechselquelle'); return g.length === 1 && z.zahl('quelle') === 0 && z.nahe(g[0].wert, u, 0.001); }
  /* Vier Dioden, beide Halbwellen kommen an der Last an, immer mit derselben Richtung */
  function istBruecke(z, lastId) {
    var g = z.alle('wechselquelle')[0], d = z.alle('diode'), i = z.kennwert('i', lastId, 'mittel');
    return !!g && d.length === 4 && Math.abs(i) > 1e-4 && d.every(function (el) { return z.nahe(z.kennwert('i', el.id, 'mittel'), Math.abs(z.kennwert('i', d[0].id, 'mittel')), 0.05); }) &&
      z.kennwert('i', g.id, 'max') > 1e-3 && z.kennwert('i', g.id, 'min') < -1e-3;
  }
  function widerstand(z, wert) { return z.alle('widerstand').filter(function (el) { return z.nahe(el.wert, wert, 0.001); })[0] || null; }

  var profi = [
    {
      titel: 'Gleichrichter mit einer Diode',
      schaltung: steckfeld, oszi: { zeit: 5e-3, v1: 5 },
      text: '<p>Baue die Schaltung M1U auf: eine Quelle für 12 V Wechselspannung, eine Diode und eine Last mit 100 Ω.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Zeige auf dem Oszilloskop gleichzeitig die Spannung der Quelle und die Spannung an der Last.',
          test: function (z) {
            var r = widerstand(z, 100), g = z.alle('wechselquelle')[0];
            return !!r && quelleHat(z, 12) && z.zahl('diode') === 1 && z.zahl('widerstand') === 1 && z.alleInReihe(['wechselquelle', 'diode', 'widerstand']) && z.I(r.id) > 0.01 && !!z.osziAn(g.id) && !!z.osziAn(r.id);
          }
        },
        {
          art: 'zahl', text: 'Berechne den größten Strom, der in jeder Periode durch die Diode fließt.', groesse: '{î}', einheit: 'mA', soll: 162, toleranz: 0.03,
          fehler: [{ wert: 120, text: 'Der größte Strom fließt beim Scheitelwert der Spannung.' }, { wert: 169.7, text: 'An der Diode bleibt ein Teil der Spannung.' }]
        },
        {
          art: 'zustand', text: 'Miss an der Last mit dem Spannungsmesser den Effektivwert (RMS) und die Amplitude des Wechselanteils (AC).',
          test: function (z, st) {
            var r = widerstand(z, 100);
            if (r) ['rms', 'ac'].forEach(function (art) { if (z.misstSpannung(r.id, art)) st[art] = true; });
            return st.rms && st.ac;
          }
        },
        {
          art: 'text', text: 'Hinter dem Gleichrichter liegt Gleichspannung. Trotzdem zeigt das Multimeter bei AC einen großen Wert an. Erkläre, warum.',
          beispiel: 'Die Gleichspannung an der Last ist nicht glatt, sie pulsiert. Man kann sie sich aus einem Gleichanteil und einem Wechselanteil zusammengesetzt denken. AC lässt den Gleichanteil weg und zeigt nur, wie weit die Spannung nach oben und unten schwankt. Bei einer ganz glatten Gleichspannung wären das fast 0 V.'
        }
      ],
      tipps: ['Zwischen RMS und AC wechselst du im Messfenster.']
    },
    {
      titel: 'Eine Brücke aufbauen',
      schaltung: steckfeld, oszi: { zeit: 5e-3, v1: 10 },
      text: '<p>Ein Netzteil soll aus 18 V Wechselspannung eine Gleichspannung für eine Last mit 220 Ω machen.</p>',
      pruefungen: [
        {
          name: 'brücke', art: 'zustand', text: 'Baue die Brückenschaltung B2U mit der Last auf und zeige die Spannung an der Last auf dem Oszilloskop.',
          test: function (z) { var r = widerstand(z, 220); return !!r && quelleHat(z, 18) && istBruecke(z, r.id) && !!z.osziAn(r.id); }
        },
        {
          art: 'zustand', nach: 'brücke', text: 'Ergänze einen Elko, sodass die Spannung um höchstens 1 V schwankt.',
          test: function (z) {
            var r = widerstand(z, 220), c = z.alle('kondensator')[0];
            return !!r && !!c && z.zahl('kondensator') === 1 && z.parallel([c.id, r.id]) && z.welligkeit(r.id) <= 1 && z.kennwert('u', c.id, 'min') > 5;
          }
        },
        {
          art: 'zahl', text: 'Auf jedem Elko steht, welche Spannung er höchstens verträgt. Dieser Wert soll hier mindestens 1,5-mal so groß sein wie die größte Spannung am Elko. Berechne ihn.', groesse: '{U}', einheit: 'V', soll: 36.1, toleranz: 0.07,
          fehler: [{ wert: 27, text: 'Der Elko lädt sich auf den Scheitelwert auf, nicht auf den Effektivwert.' }]
        },
        {
          art: 'text', text: 'Vergleiche die Brücke mit der Schaltung M1U. Nenne zwei Vorteile der Brücke.',
          beispiel: 'Die Brücke nutzt beide Halbwellen, die Gleichspannung ist doppelt so groß. Der Kondensator wird doppelt so oft nachgeladen und kann bei gleicher Welligkeit kleiner sein. An jeder Diode liegt in Sperrrichtung nur der einfache Scheitelwert.'
        }
      ],
      tipps: [
        'Für die Raute gibt es schräge Plätze. Du siehst sie, sobald du die Diode ausgewählt hast.',
        'Zeigen alle vier Dioden nach rechts, ist die rechte Ecke Plus und die linke Ecke Minus. An die obere und die untere Ecke kommt die Wechselspannung.',
        'Müssen sich zwei Leitungen kreuzen, tippe auf den Kreuzungspunkt. Dann sind sie dort nicht mehr verbunden.',
        'Der Elko muss mit + an die Plusleitung. Du kannst ihn antippen und umdrehen.'
      ]
    },
    {
      titel: 'Netzteil mit fester Spannung',
      schaltung: steckfeld, oszi: { zeit: 5e-3, v1: 5 },
      text: '<p>Ein Messgerät mit 1 kΩ braucht 12 V Gleichspannung. Ein Transformator liefert 15 V Wechselspannung. Zur Verfügung stehen Dioden, Elkos, Widerstände und eine Z-Diode für 12 V mit 0,5 W.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Baue ein Netzteil auf, das am Messgerät 12 V liefert. Die Schwankung darf höchstens 0,2 V betragen. Miss die Spannung am Messgerät.',
          test: function (z) {
            var r = widerstand(z, 1000), d = z.alle('zdiode')[0];
            return !!r && !!d && quelleHat(z, 15) && z.zahl('zdiode') === 1 && z.zahl('kondensator') === 1 && istBruecke(z, r.id) && z.parallel([d.id, r.id]) && z.nahe(Math.abs(z.kennwert('u', r.id, 'mittel')), 12, 0.04) &&
              z.welligkeit(r.id) <= 0.2 && z.P(d.id) <= 0.5 && (z.misstSpannung(r.id) || !!z.osziAn(r.id));
          }
        },
        {
          art: 'text', text: 'Das Messgerät wird abgeklemmt. Beschreibe, was sich für die Z-Diode ändert.',
          beispiel: 'Der Strom des Messgeräts fließt jetzt zusätzlich durch die Z-Diode. Ohne Last wird sie am wärmsten. Ihre Leistung muss für diesen Fall reichen.'
        },
        {
          art: 'text', text: 'Für Geräte mit 24 V und 5 A nimmt man heute Schaltnetzteile. Erkläre, warum eine Z-Diode dafür nicht geeignet ist.',
          beispiel: 'Durch den Vorwiderstand müssten dauernd mehr als 5 A fließen, auch wenn das Gerät nichts braucht. Ohne Last müsste die Z-Diode 24 V · 5 A = 120 W in Wärme umsetzen. Ein Schaltnetzteil arbeitet mit viel weniger Verlust und ist kleiner.'
        }
      ],
      tipps: ['Baue zuerst die Brücke mit dem Elko auf und miss dort die Spannung.', 'Zwischen dem Elko und der Z-Diode sitzt der Vorwiderstand.', 'Durch den Vorwiderstand fließen der Strom des Messgeräts und mindestens 5 mA für die Z-Diode.']
    },
    {
      titel: 'Der Strom aus dem Transformator',
      schaltung: steckfeld, oszi: { zeit: 5e-3, v1: 1, v2: 10 },
      text: '<p>Ein Oszilloskop misst nur Spannungen. Den Strom macht man mit einem kleinen Messwiderstand sichtbar: An 1 Ω entsprechen 1 V genau 1 A.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Baue eine Brücke mit einem Elko von 1000 µF und einer Last von 100 Ω an 18 V auf. Zeige mit einem Messwiderstand von 1 Ω den Strom, den die Quelle liefert.',
          test: function (z) {
            var r = widerstand(z, 100), m = widerstand(z, 1), c = z.alle('kondensator')[0], g = z.alle('wechselquelle')[0];
            return !!r && !!m && !!c && quelleHat(z, 18) && z.nahe(c.wert, 1e-3, 0.001) && istBruecke(z, r.id) && z.parallel([c.id, r.id]) && z.reihe([m.id, g.id]) && !!z.osziAn(m.id) && z.kennwert('u', c.id, 'min') > 5;
          }
        },
        {
          art: 'zahl', text: 'Bestimme den größten Strom, den die Quelle liefert.', groesse: '{î}', einheit: 'A', toleranz: 0.08,
          soll: function (z) { var g = z.alle('wechselquelle')[0], i = g ? Math.max(z.kennwert('i', g.id, 'max'), -z.kennwert('i', g.id, 'min')) : 0; return i > 0.5 ? i : 1.6; }
        },
        {
          art: 'text', text: 'Durch die Last fließen im Mittel nur etwa 0,2 A. Erkläre, warum die Quelle trotzdem so viel Strom liefern muss.',
          beispiel: 'Die Dioden leiten nur kurz, wenn die Spannung der Quelle höher ist als die des Kondensators. In dieser kurzen Zeit muss die ganze Ladung nachgeliefert werden, die die Last in 10 ms braucht. Deshalb fließt der Strom in kurzen, hohen Spitzen.'
        },
        {
          art: 'wahl', text: 'Der Elko wird durch einen mit 100 µF ersetzt. Was ändert sich am Strom aus der Quelle?',
          optionen: [
            { text: 'Die Spitzen werden höher, weil ein kleiner Elko öfter nachgeladen werden muss.', antwort: 'Tausche den Elko und lies den Strom noch einmal ab.' },
            { text: 'Die Spitzen werden kleiner und dauern länger.', ok: true, antwort: 'Richtig. Die Spannung sinkt stärker, deshalb leiten die Dioden früher. Dafür ist die Welligkeit viel größer.' },
            { text: 'Nichts, denn die Last braucht im Mittel gleich viel Strom.', antwort: 'Tausche den Elko und lies den Strom noch einmal ab.' }
          ]
        }
      ],
      tipps: ['Der Messwiderstand liegt in Reihe mit der Quelle.', 'Lass links neben der Raute zwei Plätze frei, einen für die Quelle und einen für den Messwiderstand.', 'CH1 steht schon auf 1 V/Div. Setze ihn an den Messwiderstand.']
    }
  ];

  SIM.starteModul({
    titel: 'Gleichrichter',
    niveaus: {
      einsteiger: { werkzeuge: [], schritte: einsteiger },
      fortgeschritten: { werkzeuge: ['strommesser', 'spannungsmesser', 'oszi'], schritte: fortgeschritten },
      profi: { werkzeuge: ['leitung', 'widerstand', 'diode', 'zdiode', 'kondensator', 'wechselquelle', 'strommesser', 'spannungsmesser', 'oszi', 'entfernen'], schritte: profi }
    }
  });
})();
