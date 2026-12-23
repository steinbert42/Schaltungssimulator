/* Modul Dioden: Diode, LED und Z-Diode an Gleichspannung, Aufträge für die drei Niveaustufen.
   Aufbau eines Schritts: siehe js/oberflaeche/auftraege.js */
(function () {
  'use strict';
  var SIM = window.SIM, stufen = SIM.werte.schritte, B = SIM.bausteine;
  var lampe = B.lampe, ohm = B.ohm, plan = B.plan, strang = B.strang, steckfeld = B.steckfeld, werteSind = B.werteSind;

  function led(id, modell, typen) { return { typ: 'led', id: id, modell: modell || 'LED_ROT', typen: typen }; }

  /* Rahmen: Quelle links, oben Schalter, Strommesser und zwei Bauteile.
     o.g: Angaben zur Quelle, o.s: Schalter zu (true), offen (false) oder keiner, o.a: Strommesser,
     o.v1, o.v2: Bauteil oder 'platz', o.u1, o.u2: Spannungsmesser daran, je [Kennzeichen, Formelzeichen] */
  function kreis(o) {
    var p = plan(34, 20), oben = [];
    if (o.s !== undefined) oben.push([5, 9, { typ: 'schalter', id: 'S1', zu: o.s }]);
    if (o.a) oben.push([10, 14, { typ: 'strommesser', id: o.a, groesse: 'I' }]);
    oben.push([16, 20, o.v1], [24, 28, o.v2]);
    strang(p, [3, 5], [3, 17], [[9, 13, Object.assign({ typ: 'quelle', id: 'G1' }, o.g)]]);
    strang(p, [3, 5], [31, 5], oben);
    strang(p, [31, 5], [31, 17]);
    strang(p, [31, 17], [3, 17]);
    [[o.u1, 16, o.v1], [o.u2, 24, o.v2]].forEach(function (u) {
      if (!u[0]) return;
      p.elemente.push({ typ: 'spannungsmesser', id: u[0][0], a: [u[1], 5], b: [u[1] + 4, 5], kanal: { art: 'h', wo: 10 }, groesse: u[0][1] });
      if (u[0][1]) p.elemente.forEach(function (el) { if (el.id === u[2].id) el.uname = u[0][1]; }); /* Spannungspfeil heißt wie am Messgerät */
    });
    return p;
  }

  /* Zwei Zweige mit je einer Diode und einer Lampe, die Dioden sind entgegengesetzt eingebaut */
  function drehrichtungsanzeige() {
    var p = plan(37, 21);
    strang(p, [3, 4], [3, 18], [[9, 13, { typ: 'quelle', id: 'G1', wert: 12 }]]);
    strang(p, [3, 4], [20, 4], [[6, 10, { typ: 'schalter', id: 'S1', zu: false }]]);
    strang(p, [20, 4], [31, 4]);
    strang(p, [20, 4], [20, 18], [[6, 10, { typ: 'diode', id: 'R1' }], [12, 16, lampe('E1', 12, 6)]]);
    strang(p, [31, 4], [31, 18], [[6, 10, { typ: 'diode', id: 'R2', um: true }], [12, 16, lampe('E2', 12, 6)]]);
    strang(p, [3, 18], [20, 18]);
    strang(p, [20, 18], [31, 18]);
    return p;
  }

  /* Z-Diode R2 mit Vorwiderstand R1, auf Wunsch dahinter die Last R3 mit dem Schalter S1 */
  function stabilisierung(o) {
    var p = plan(o.last ? 40 : 34, 20);
    strang(p, [3, 4], [3, 17], [[8, 12, Object.assign({ typ: 'quelle', id: 'G1' }, o.g)]]);
    strang(p, [3, 4], [20, 4], [[9, 13, Object.assign({ uname: 'U_R1' }, o.r1)]]);
    strang(p, [20, 4], [20, 17], [[8, 12, { typ: 'zdiode', id: 'R2', modell: 'BZX55C12', um: true, uname: 'U_Z' }]]);
    strang(p, [3, 17], [20, 17]);
    if (o.u) p.elemente.push({ typ: 'spannungsmesser', id: o.u, a: [20, 8], b: [20, 12], kanal: { art: 'v', wo: 27 }, groesse: 'U_Z' });
    if (o.last) {
      strang(p, [20, 4], [32, 4]);
      strang(p, [32, 4], [32, 17], [[5, 9, { typ: 'schalter', id: 'S1', zu: false, um: true }], [11, 15, o.last]]);
      strang(p, [20, 17], [32, 17]);
    }
    return p;
  }

  /* Bilder für die Auswahl: Strom über der Spannung */
  function bild(f) { return SIM.kurvenbild([{ f: f }], { x: 'U', y: 'I', unten: true }); }

  /* -------------------------------------------------------------- Einsteiger */
  var einsteiger = [
    {
      titel: 'Die Diode im Stromkreis',
      schaltung: function () { return kreis({ g: { wert: 12 }, s: false, v1: { typ: 'diode', id: 'R1', um: true, typen: ['1N4007'] }, v2: lampe('E1', 12, 6) }); },
      regler: ['R1'], drehbar: ['R1'], anzeige: { strom: true },
      text: '<p>Zwischen dem Schalter [[S1]] und der Lampe [[E1]] sitzt ein neues Bauteil: die Diode [[R1]]. Unter dem Schaltplan kannst du sie umdrehen.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Schließe [[S1]] und bring die Lampe zum Leuchten.', test: function (z) { return z.I('E1') > 0.1; } },
        {
          art: 'wahl', text: 'Vergleiche das Schaltzeichen der Diode mit der Richtung des Stroms. Wann leuchtet die Lampe?',
          optionen: [
            { text: 'wenn das Dreieck in die Richtung des Stroms zeigt', ok: true, antwort: 'Richtig. Die Diode leitet, das heißt Durchlassrichtung.' },
            { text: 'wenn das Dreieck zum Pluspol der Quelle zeigt', antwort: 'Drehe die Diode noch einmal um und achte auf die Strompfeile.' },
            { text: 'in beiden Richtungen', antwort: 'Drehe die Diode um und beobachte die Lampe.' }
          ]
        },
        {
          art: 'wahl', text: 'In einer Wasserleitung gibt es ein Bauteil, das so wirkt wie die Diode. Welches ist es?',
          optionen: [
            { text: 'ein Absperrhahn', antwort: 'Den Absperrhahn drehst du von Hand auf und zu. Die Diode arbeitet von selbst.' },
            { text: 'ein enges Rohrstück', antwort: 'Ein enges Rohrstück bremst das Wasser in beiden Richtungen. So wirkt ein Widerstand.' },
            { text: 'ein Rückschlagventil', ok: true, antwort: 'Richtig. In einer Richtung öffnet es, in der anderen schließt es.' }
          ]
        }
      ],
      info: [{ titel: 'Anode und Kathode', text: 'Das Dreieck im Schaltzeichen ist die Anode, der Strich ist die Kathode. Auf dem Gehäuse markiert ein Ring die Seite der Kathode.' }],
      merke: 'Eine Diode lässt den Strom nur in einer Richtung durch, so wie ein Rückschlagventil. In Durchlassrichtung leitet sie, in Sperrrichtung sperrt sie.'
    },
    {
      titel: 'Zwei Wege für den Strom',
      schaltung: drehrichtungsanzeige,
      drehbar: ['G1', 'R1', 'R2'],
      text: '<p>Ein Gleichstrommotor dreht sich rechts- oder linksherum, je nachdem, wie die Quelle [[G1]] gepolt ist. Die Lampen [[E1]] und [[E2]] sollen die Drehrichtung anzeigen. Der Motor ist hier nicht gezeichnet.</p>' +
        '<p>So polst du die Quelle um: Tippe auf [[G1]] und dann unter dem Schaltplan auf „Umpolen“.</p>',
      pruefungen: [
        {
          name: 'beide', art: 'zustand', text: 'Schließe [[S1]]. Pole dann die Quelle um und beobachte beide Lampen.',
          test: function (z, st) { if (z.I('E1') > 0.1) st.eins = true; if (z.I('E2') > 0.1) st.zwei = true; return st.eins && st.zwei; }
        },
        {
          art: 'text', text: 'Erkläre, warum immer nur eine der beiden Lampen leuchtet.',
          beispiel: 'Die beiden Dioden sind entgegengesetzt eingebaut. Bei jeder Polung liegt eine Diode in Durchlassrichtung und die andere in Sperrrichtung. Strom fließt nur durch den Zweig mit der leitenden Diode.'
        },
        {
          art: 'zustand', nach: 'beide', text: 'Ändere die Schaltung so, dass bei einer Polung beide Lampen leuchten und bei der anderen Polung keine.',
          test: function (z) { return z.I('E1') > 0.1 && z.I('E2') > 0.1; }
        }
      ],
      tipps: ['Verfolge den Strom vom Pluspol aus. Schalte dafür die Strompfeile ein.', 'Auch die Dioden kannst du antippen und umdrehen.'],
      merke: 'Die Einbaurichtung der Dioden legt fest, welchen Weg der Strom bei jeder Polung nehmen kann.'
    },
    {
      titel: 'Die Kennlinie der Diode',
      schaltung: function () {
        return kreis({ g: { wert: 0, werte: stufen(0, 3, 0.1) }, a: 'P1', v1: { typ: 'diode', id: 'R1' }, u1: ['P2', 'U_F'], v2: ohm('R2', 22) });
      },
      regler: ['G1'],
      kennlinie: { x: { id: 'P2', groesse: 'u', name: 'U_F', einheit: 'V', max: 1, teil: 0.2 }, y: { id: 'P1', groesse: 'i', name: 'I', einheit: 'mA', max: 120, teil: 20 } },
      text: '<p>So wird eine Diode durchgemessen: [[P1]] zeigt den Strom, [[P2]] die Spannung an der Diode [[R1]]. Der Widerstand [[R2]] begrenzt den Strom. Jede Einstellung der Quelle ergibt einen Punkt in der Messkurve.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Erhöhe die Spannung der Quelle [[G1]] in kleinen Schritten bis auf 3 V. Beobachte, wie die Messkurve wächst.',
          test: function (z) { return z.wert('G1') > 2.95 && z.kurve.zahlPunkte() >= 8 && z.kurve.zahlPunkte(0, 0.55) >= 3; }
        },
        {
          art: 'wahl', text: 'Die Quelle wird von 2 V auf 3 V gestellt. Was geschieht an der Diode?',
          optionen: [
            { text: 'Ihre Spannung steigt auch um 1 V.', antwort: 'Stelle beide Werte ein und lies jedes Mal [[P2]] ab.' },
            { text: 'Ihre Spannung bleibt fast gleich, der Strom steigt stark.', ok: true, antwort: 'Richtig. Die zusätzliche Spannung liegt am Widerstand [[R2]].' },
            { text: 'Ihre Spannung und ihr Strom ändern sich fast nicht.', antwort: 'Stelle beide Werte ein und lies jedes Mal [[P1]] ab.' }
          ]
        },
        {
          art: 'wahl', text: 'Statt der Diode wird ein gewöhnlicher Widerstand durchgemessen. Welche Messkurve entsteht?',
          optionen: [
            { bild: bild(function (x) { return Math.min(1.05, 0.5 * Math.exp((x - 0.7) * 15)); }), antwort: 'So sieht die Kurve der Diode aus.' },
            { bild: bild(function () { return 0.55; }), antwort: 'Dann wäre der Strom immer gleich groß, sogar bei 0 V.' },
            { bild: bild(function (x) { return 0.95 * x; }), ok: true, antwort: 'Richtig. Beim Widerstand wächst der Strom gleichmäßig mit der Spannung.' },
            { bild: bild(function (x) { return 0.95 - 0.8 * x; }), antwort: 'Mehr Spannung und trotzdem weniger Strom? Das passt nicht zu einem Widerstand.' }
          ]
        }
      ],
      tipps: ['Mit den Knöpfen + und − neben dem Regler stellst du die Quelle in kleinen Schritten ein.'],
      merke: 'Unterhalb der Schwellenspannung fließt fast kein Strom. Bei Dioden aus Silizium liegt sie bei etwa 0,7 V. Darüber steigt der Strom sehr steil an, und die Spannung an der Diode bleibt fast gleich.'
    },
    {
      titel: 'Eine LED an 12 V',
      schaltung: function () {
        return kreis({ g: { wert: 12 }, s: true, a: 'P1', v1: ohm('R1', 2000, [200, 300, 400, 500, 600, 800, 1000, 1500, 2000]), u1: ['P2', 'U_R'], v2: led('E1'), u2: ['P3', 'U_F'] });
      },
      regler: ['R1'],
      text: '<p>Die rote LED [[E1]] verträgt auf Dauer 20 mA. Der Widerstand [[R1]] vor ihr heißt Vorwiderstand.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Stelle [[R1]] so ein, dass 20 mA fließen. Beobachte dabei die LED.', test: function (z) { return z.nahe(z.I('E1'), 0.02, 0.03); } },
        {
          art: 'zahl', text: 'Dieselbe LED soll an einer Quelle mit 24 V leuchten, wieder mit 20 mA. Berechne die Spannung, die dort am Vorwiderstand liegen muss.', groesse: '{U_R}', einheit: 'V', soll: 22, toleranz: 0.012,
          fehler: [{ wert: 24, text: 'Einen Teil der Spannung braucht die LED. Lies [[P3]] ab.' }, { wert: 10, text: 'Das ist der Wert für die Quelle mit 12 V.' }, { wert: 20, text: 'Die LED braucht auch an 24 V nur ihre Spannung. Lies [[P3]] ab.' }]
        },
        {
          art: 'zahl', text: 'Berechne den Vorwiderstand für 24 V.', groesse: '{R_V}', einheit: 'Ω', soll: 1100, toleranz: 0.012,
          fehler: [{ wert: 1200, text: 'Am Vorwiderstand liegen nicht die ganzen 24 V.' }, { wert: 1000, text: 'Doppelte Spannung der Quelle heißt hier nicht doppelter Widerstand. Rechne mit der Spannung am Vorwiderstand.' }, { wert: 500, text: 'Das ist der Wert für die Quelle mit 12 V.' }],
          falsch: 'Das passt nicht. Teile die Spannung am Vorwiderstand durch den Strom in Ampere.'
        }
      ],
      tipps: ['Es ist eine Reihenschaltung: Die Spannung der Quelle teilt sich auf den Vorwiderstand und die LED auf.', '20 mA sind 0,02 A.'],
      info: [{ titel: 'Was passiert ohne Vorwiderstand?', text: 'Oberhalb der Schwellenspannung steigt der Strom in der LED sehr steil an. Schon wenige Zehntel Volt zu viel reichen aus, dann brennt sie durch. Der Vorwiderstand begrenzt den Strom.' }],
      merke: 'Der Vorwiderstand übernimmt die Spannung, die die LED nicht braucht: {R_V} = ({U_ges} − {U_F}) : {I}'
    },
    {
      titel: 'LEDs in verschiedenen Farben',
      schaltung: function () {
        return kreis({ g: { wert: 0, werte: stufen(0, 12, 0.5) }, a: 'P1', v1: ohm('R1', 500), v2: led('E1', 'LED_ROT', ['LED_ROT', 'LED_GRUEN', 'LED_BLAU', 'LED_WEISS']), u2: ['P2', 'U_F'] });
      },
      regler: ['G1', 'E1'],
      kennlinie: { x: { id: 'P2', groesse: 'u', name: 'U_F', einheit: 'V', max: 4, teil: 1 }, y: { id: 'P1', groesse: 'i', name: 'I', einheit: 'mA', max: 25, teil: 5 }, reihe: 'E1' },
      text: '<p>Unter dem Schaltplan kannst du die Farbe der LED [[E1]] wechseln. Für jede Farbe entsteht eine eigene Messkurve.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Nimm die Messkurven von drei Farben auf, auch die von Blau. Ändere bei jeder Farbe die Spannung der Quelle [[G1]] von 0 V bis 12 V.',
          test: function (z) {
            var gut = z.kurve.reihen().filter(function (r) { return r.punkte.length >= 4 && r.punkte.some(function (p) { return p[1] > 10; }); });
            return gut.length >= 3 && gut.some(function (r) { return r.name === 'blau'; });
          }
        },
        {
          art: 'wahl', text: 'Fünf LEDs derselben Farbe liegen mit einem Vorwiderstand in Reihe an 12 V. Bei welcher Farbe bleiben sie dunkel?',
          optionen: [
            { text: 'Rot', antwort: 'Lies aus der Messkurve ab, welche Spannung eine rote LED braucht. Wie viel brauchen fünf zusammen?' },
            { text: 'Grün', antwort: 'Fünf grüne LEDs brauchen zusammen etwa 11 V. Das reicht gerade noch.' },
            { text: 'Blau', ok: true, antwort: 'Richtig. Fünf blaue LEDs brauchen zusammen mehr als 12 V.' }
          ]
        },
        {
          art: 'zahl', text: 'Eine blaue LED mit 3,1 V soll an 12 V mit 20 mA leuchten. Berechne den Vorwiderstand.', groesse: '{R_V}', einheit: 'Ω', soll: 445, toleranz: 0.015,
          fehler: [{ wert: 500, text: 'Das ist der Wert für eine rote LED.' }, { wert: 600, text: 'Am Vorwiderstand liegen nicht die ganzen 12 V.' }, { wert: 155, text: 'Du hast mit der Spannung an der LED gerechnet. Du brauchst die Spannung am Vorwiderstand.' }]
        }
      ],
      tipps: ['Schau, wo die Messkurven steil nach oben gehen.'],
      merke: 'Die Farbe bestimmt, wie viel Spannung eine LED braucht: von etwa 2 V bei Rot bis etwa 3 V bei Blau und Weiß. Deshalb braucht jede Farbe einen anderen Vorwiderstand.'
    },
    {
      titel: 'Die Z-Diode',
      schaltung: function () { return stabilisierung({ g: { wert: 0, werte: stufen(0, 30, 1) }, r1: ohm('R1', 680), u: 'P1' }); },
      regler: ['G1'], drehbar: ['R2'],
      kennlinie: {
        x: { id: 'G1', groesse: 'u', name: 'U_ges', einheit: 'V', max: 30, teil: 5 }, y: { id: 'P1', groesse: 'u', name: 'U_Z', einheit: 'V', max: 16, teil: 4 },
        nur: function (z) { return z.kennwert('u', 'R2', 'mittel') < 0.1; } /* umgedreht keine Messpunkte */
      },
      text: '<p>Die Batterie eines Staplers liefert je nach Ladung zwischen 20 V und 28 V. Die Spannung für einen Sensor wird an der Z-Diode [[R2]] abgenommen, dort misst [[P1]]. Die Z-Diode ist mit Absicht in Sperrrichtung eingebaut.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Erhöhe die Spannung der Quelle [[G1]] von 0 V bis 30 V und beobachte, wie die Messkurve wächst.',
          test: function (z) { return z.wert('G1') === 30 && z.kurve.zahlPunkte(0, 12) >= 3 && z.kurve.zahlPunkte(13, 30) >= 4; }
        },
        {
          art: 'wahl', text: 'Die Batterie schwankt zwischen 20 V und 28 V. Was kommt beim Sensor an?',
          optionen: [
            { text: 'Schwankungen, die genauso groß sind wie an der Batterie', antwort: 'Stelle 20 V und 28 V ein und lies jedes Mal [[P1]] ab.' },
            { text: 'immer etwa 12 V', ok: true, antwort: 'Richtig. Die Z-Diode hält die Spannung fest.' },
            { text: 'immer 8 V weniger als an der Batterie', antwort: 'Stelle 20 V und 28 V ein und lies jedes Mal [[P1]] ab.' }
          ]
        },
        {
          art: 'zahl', text: 'Die Batterie liefert 28 V. Berechne die Spannung, die dann am Widerstand [[R1]] liegt.', groesse: '{U_R1}', einheit: 'V', soll: 16, toleranz: 0.02,
          fehler: [{ wert: 12, text: 'Das ist die Spannung an der Z-Diode.' }, { wert: 28, text: 'Einen Teil der Spannung hat die Z-Diode.' }]
        },
        {
          art: 'wahl', text: 'Tippe auf die Z-Diode, drehe sie um und lies [[P1]] ab. Wie verhält sie sich jetzt?',
          optionen: [
            { text: 'wie ein offener Schalter', antwort: 'Dann läge an ihr die ganze Spannung der Quelle.' },
            { text: 'genauso wie vorher', antwort: 'Vergleiche die Anzeige von [[P1]] in beiden Richtungen.' },
            { text: 'wie eine gewöhnliche Diode, die leitet', ok: true, antwort: 'Richtig. An ihr liegt dann weniger als 1 V.' }
          ]
        }
      ],
      merke: 'In Sperrrichtung leitet die Z-Diode, sobald ihre Z-Spannung erreicht ist. Dann hält sie die Spannung fast fest. Den Rest übernimmt der Vorwiderstand.'
    },
    {
      titel: 'Stimmt das?',
      schaltung: function () {
        return kreis({ g: { wert: 12, werte: stufen(0, 24, 1) }, a: 'P1', v1: { typ: 'diode', id: 'R1' }, u1: ['P2'], v2: ohm('R2', 500, [200, 500, 1000, 2000]), u2: ['P3'] });
      },
      regler: ['G1', 'R2'], drehbar: ['R1'], anzeige: { strom: true },
      text: '<p>Entscheide bei jeder Aussage. Die Schaltung hilft dir beim Prüfen. Die Diode [[R1]] kannst du antippen und umdrehen.</p>',
      pruefungen: [
        {
          art: 'stimmt', text: 'Aussagen zu Dioden',
          aussagen: [
            { text: 'Eine gesperrte Diode wirkt fast wie ein offener Schalter.', soll: true, antwort: 'Es fließt fast kein Strom, und an der Diode liegt die ganze Spannung.' },
            { text: 'Fließt durch die leitende Diode doppelt so viel Strom, liegt auch doppelt so viel Spannung an ihr.', soll: false, antwort: 'Das gilt für Widerstände. An der leitenden Diode bleibt die Spannung fast gleich.' },
            { text: 'Eine LED leuchtet auch, wenn sie verkehrt herum eingebaut ist.', soll: false, antwort: 'Dann sperrt sie. Außerdem verträgt sie in Sperrrichtung nur etwa 5 V.' },
            { text: 'Ein größerer Vorwiderstand macht eine LED heller.', soll: false, antwort: 'Er lässt weniger Strom durch, die LED wird dunkler.' },
            { text: 'Eine Z-Diode wird in Sperrrichtung eingebaut, wenn sie eine Spannung festhalten soll.', soll: true, antwort: 'In Durchlassrichtung verhält sie sich wie eine gewöhnliche Diode.' }
          ]
        }
      ]
    }
  ];

  /* --------------------------------------------------------- Fortgeschritten */
  var FAELLE = [['R1', 'offen'], ['E1', 'offen'], ['E1', 'schluss']];

  function richtigGepolt(z) { return z.el('G1').a[1] < z.el('G1').b[1]; }

  var fortgeschritten = [
    {
      titel: 'Die Lampe bleibt dunkel',
      schaltung: function () { return kreis({ g: { wert: 24 }, s: true, v1: { typ: 'diode', id: 'R1', um: true }, v2: lampe('E1', 24, 12) }); },
      fest: true, werkzeuge: ['spannungsmesser', 'strommesser'],
      text: '<p>[[S1]] ist geschlossen, trotzdem bleibt die Lampe [[E1]] dunkel. Kein Bauteil ist defekt.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Miss die Spannung an der Diode [[R1]] und die Spannung an der Lampe [[E1]].', test: function (z) { return z.misstSpannung('R1') && z.misstSpannung('E1'); } },
        {
          art: 'text', text: 'Erkläre die beiden Messwerte.',
          beispiel: 'Die Diode ist in Sperrrichtung eingebaut, deshalb fließt kein Strom. Ohne Strom fällt an der Lampe keine Spannung ab. Die ganzen 24 V liegen an der Diode.'
        },
        {
          art: 'wahl', text: 'Die Schaltung wird jetzt an 60 V angeschlossen. Welche Diode darf eingebaut sein?',
          optionen: [
            { text: 'die 1N4001, sie verträgt in Sperrrichtung 50 V', antwort: 'Überlege mit deiner Messung, welche Spannung bei 60 V an der gesperrten Diode liegt.' },
            { text: 'die 1N4002, sie verträgt in Sperrrichtung 100 V', ok: true, antwort: 'Richtig. An der gesperrten Diode liegen die ganzen 60 V.' },
            { text: 'jede, denn es fließt ja kein Strom', antwort: 'Auch ohne Strom liegt Spannung an der Diode. Vergleiche mit deiner Messung.' }
          ]
        }
      ],
      merke: 'An einer gesperrten Diode liegt die gesamte Spannung, so wie an einem offenen Schalter. Diese Sperrspannung muss sie aushalten.'
    },
    {
      titel: 'Meldeleuchte an einer SPS',
      schaltung: function () { return kreis({ g: { wert: 24 }, s: false, v1: 'platz', v2: led('E1', 'LED_GRUEN') }); },
      fest: true, werkzeuge: ['widerstand', 'strommesser', 'spannungsmesser'], neueWerte: SIM.werte.e12(100, 10000), neuerWert: 10000,
      text: '<p>Der Ausgang einer SPS schaltet 24 V, hier übernimmt das der Schalter [[S1]]. Die grüne LED [[E1]] soll den Zustand anzeigen. Sie braucht 2,2 V und soll mit höchstens 15 mA betrieben werden. Für den Vorwiderstand ist ein Platz frei.</p>',
      pruefungen: [
        {
          name: 'rechnung', art: 'zahl', text: 'Berechne den Vorwiderstand für 15 mA.', groesse: '{R_V}', einheit: 'Ω', soll: 1453, toleranz: 0.012,
          fehler: [{ wert: 1600, text: 'Am Vorwiderstand liegen nicht die ganzen 24 V.' }, { wert: 146.7, text: 'Du hast mit der Spannung an der LED gerechnet. Welche Spannung liegt am Vorwiderstand?' }]
        },
        {
          art: 'zustand', nach: 'rechnung', text: 'Es gibt nur Widerstände der Reihe E12. Baue einen passenden ein, schließe [[S1]] und miss den Strom.',
          test: function (z) { return werteSind(z, 'widerstand', [1500]) && z.misstStrom('E1') && z.I('E1') > 0.01; }
        },
        {
          art: 'zahl', text: 'Berechne die Leistung, die der Vorwiderstand in Wärme umsetzt.', groesse: '{P}', einheit: 'W', soll: 0.317, toleranz: 0.05,
          fehler: [{ wert: 0.36, text: 'Am Vorwiderstand liegen nicht die ganzen 24 V.' }, { wert: 0.032, text: 'Das ist die Leistung der LED.' }]
        },
        {
          art: 'wahl', text: 'Im Lager liegen Widerstände für 0,25 W und für 0,5 W. Welcher darf eingebaut werden?',
          optionen: [
            { text: 'der für 0,25 W', antwort: 'Er würde zu heiß. Vergleiche mit deiner Rechnung.' },
            { text: 'der für 0,5 W', ok: true },
            { text: 'beide, entscheidend ist nur der Wert in Ohm', antwort: 'Zu viel Leistung zerstört einen Widerstand, auch wenn der Wert in Ohm stimmt.' }
          ]
        }
      ],
      tipps: ['Rechne zuerst die Spannung am Vorwiderstand aus.', 'Die Rechnung ergibt keinen Wert der Reihe E12. Mit welchem Nachbarn bleibt der Strom unter 15 mA?'],
      merke: 'Den Vorwiderstand berechnen, den nächstgrößeren Normwert nehmen und prüfen, ob er die Leistung {P} = {U_R} · {I} verträgt.'
    },
    {
      titel: 'Schutz vor falscher Polung',
      schaltung: function () { return kreis({ g: { wert: 12 }, v1: 'platz', v2: ohm('R1', 12) }); },
      fest: true, drehbar: ['G1'], werkzeuge: ['diode', 'strommesser', 'spannungsmesser'], neu: { diode: { umgekehrt: true } },
      text: '<p>Ein Steuergerät wird an eine Batterie angeschlossen. Im Schaltplan steht dafür der Widerstand [[R1]]. Werden Plus und Minus vertauscht, geht ein echtes Steuergerät kaputt. In der Zuleitung ist ein Platz für eine Diode frei.</p>',
      pruefungen: [
        { name: 'eingebaut', art: 'zustand', text: 'Baue eine Diode so ein, dass das Gerät bei richtiger Polung Strom bekommt.', test: function (z) { return z.zahl('diode') === 1 && richtigGepolt(z) && z.I('R1') > 0.5; } },
        {
          art: 'zustand', nach: 'eingebaut', text: 'Pole die Batterie [[G1]] um. Weise mit einer Messung nach, dass das Gerät jetzt geschützt ist.',
          test: function (z) { return !richtigGepolt(z) && z.misstSpannung('R1') && z.U('R1') < 0.01; }
        },
        {
          art: 'zahl', text: 'Pole die Batterie wieder richtig. Miss Strom und Spannung an der Diode und berechne die Leistung, die sie ständig in Wärme umsetzt.', groesse: '{P}', einheit: 'W', soll: 0.845, toleranz: 0.05,
          fehler: [{ wert: 0.653, text: 'Die 0,7 V sind nur ein Richtwert. Miss die Spannung an der Diode.' }, { wert: 10.2, text: 'Das ist die Leistung des Geräts.' }, { wert: 11.1, text: 'Das ist die Leistung der Batterie.' }]
        },
        {
          art: 'text', text: 'Bei einem Gerät für 5 V stört die Diode mehr als bei einem Gerät für 24 V. Erkläre, warum.',
          beispiel: 'An der Diode gehen immer etwa 0,7 V bis 0,9 V verloren. Bei 24 V ist das nur ein kleiner Teil. Bei 5 V fehlt dem Gerät fast ein Fünftel seiner Spannung, das kann zu wenig sein.'
        }
      ],
      tipps: ['Bleibt das Gerät ohne Strom, sitzt die Diode falsch herum.', 'Tippe auf [[G1]] und dann unter dem Schaltplan auf „Umpolen“.'],
      merke: 'Eine Diode in der Zuleitung schützt vor falscher Polung. Dafür geht an ihr ständig etwas Spannung verloren, und es entsteht Wärme.'
    },
    {
      titel: 'Fehlersuche an der Meldeleuchte',
      schaltung: function () { return B.versteckeFehler(kreis({ g: { wert: 24 }, s: true, v1: ohm('R1', 1200), v2: led('E1') }), FAELLE); },
      fest: true, hinweise: false, werkzeuge: ['spannungsmesser', 'strommesser'],
      text: '<p>Die rote LED [[E1]] bleibt dunkel, obwohl [[S1]] geschlossen ist. Die Schaltung ist richtig aufgebaut, aber ein Bauteil ist defekt.</p>',
      pruefungen: [
        {
          art: 'wahl', text: 'Miss und entscheide: Welcher Fehler liegt vor?', nachFehler: B.versetze(FAELLE),
          richtig: 'Richtig. Das passt zu den Messwerten.', falsch: 'Das passt nicht zu den Messwerten. In der Schaltung steckt jetzt ein anderer Fehler, miss noch einmal.',
          optionen: [
            { text: 'Der Widerstand [[R1]] ist unterbrochen.', ok: B.istDefekt('R1', 'offen') },
            { text: 'Die LED [[E1]] ist unterbrochen.', ok: B.istDefekt('E1', 'offen') },
            { text: 'Die LED [[E1]] hat einen Kurzschluss.', ok: B.istDefekt('E1', 'schluss') }
          ]
        },
        {
          art: 'text', text: 'An einer dunklen LED werden fast 0 V gemessen. Erkläre, warum diese Messung allein nicht reicht, um den Fehler zu finden.',
          beispiel: 'Dazu passen zwei Fehler. Ist der Widerstand unterbrochen, kommt an der LED keine Spannung an. Hat die LED einen Kurzschluss, liegt an ihr ebenfalls keine Spannung. Erst der Strom zeigt den Unterschied: 0 mA bei der Unterbrechung, etwa 20 mA beim Kurzschluss.'
        }
      ],
      tipps: ['Berechne zuerst, welche Werte in der heilen Schaltung zu erwarten sind.', 'Miss die Spannung an der LED und danach den Strom.'],
      merke: 'Unterbrechung: Es fließt kein Strom, am defekten Bauteil liegt die ganze Spannung. Kurzschluss: Es fließt Strom, am defekten Bauteil liegt keine Spannung.'
    },
    {
      titel: 'Feste Spannung für einen Sensor',
      schaltung: function () { return stabilisierung({ g: { wert: 24 }, r1: ohm('R1', 330), last: ohm('R3', 680, [220, 270, 330, 390, 470, 680, 1000, 2200]) }); },
      fest: ['G1', 'R1', 'R2'], regler: ['R3'], werkzeuge: ['spannungsmesser', 'strommesser'],
      text: '<p>Ein Sensor [[R3]] braucht 12 V, vorhanden sind aber 24 V. [[R1]] und die Z-Diode [[R2]] machen daraus 12 V. Der Schalter [[S1]] schaltet den Sensor ein.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Miss die Spannung an der Z-Diode, einmal ohne und einmal mit eingeschaltetem Sensor.',
          test: function (z, st) { if (z.misstSpannung('R2')) st[z.zu('S1') ? 'mit' : 'ohne'] = true; return st.mit && st.ohne; }
        },
        {
          art: 'zahl', text: 'Berechne den Strom durch den Widerstand [[R1]].', groesse: '{I_R1}', einheit: 'mA', soll: 36.4, toleranz: 0.025,
          fehler: [{ wert: 72.7, text: 'An [[R1]] liegen nicht die ganzen 24 V.' }]
        },
        {
          art: 'zahl', text: 'Der Sensor mit 680 Ω ist eingeschaltet. Berechne den Strom, der dann noch durch die Z-Diode fließt.', groesse: '{I_Z}', einheit: 'mA', soll: 18.7, toleranz: 0.045,
          fehler: [{ wert: 17.65, text: 'Das ist der Strom durch den Sensor. Wie viel bleibt für die Z-Diode übrig?' }, { wert: 36.4, text: 'Ein Teil dieses Stroms fließt jetzt durch den Sensor.' }]
        },
        {
          art: 'text', text: 'Verkleinere [[R3]] Schritt für Schritt, bis die Spannung deutlich unter 12 V sinkt. Erkläre, warum die Z-Diode sie nicht mehr halten kann.',
          beispiel: 'Durch R1 fließen höchstens etwa 36 mA, solange an der Z-Diode 12 V liegen. Braucht der Sensor genauso viel oder mehr, bleibt für die Z-Diode kein Strom übrig. Sie sperrt dann, und die Spannung sinkt.'
        }
      ],
      tipps: ['Der Strom durch [[R1]] teilt sich auf zwei Zweige auf.'],
      merke: 'Der Strom durch den Vorwiderstand teilt sich auf die Z-Diode und die Last auf. Solange durch die Z-Diode noch Strom fließt, hält sie die Spannung fest.'
    }
  ];

  /* ------------------------------------------------------------------- Profi */
  function versorgung(z, u) {
    var d = z.alle('zdiode')[0], r = z.alle('widerstand'), last = r.filter(function (el) { return el.wert === 270; })[0];
    return !!d && !!last && z.zahl('zdiode') === 1 && r.length === 2 && werteSind(z, 'quelle', [u]) && d.modell === 'BZX55C5V1' && z.parallel([d.id, last.id]) &&
      z.kennwert('i', d.id, 'mittel') < -0.0045 && z.P(d.id) <= 0.5 && z.nahe(z.U(last.id), 5.1, 0.05) && z.misstSpannung(last.id);
  }
  function vorwiderstand(z) { return z.alle('widerstand').filter(function (el) { return el.wert !== 270; })[0]; }

  function unbekannteZDiode() {
    var p = steckfeld(), modell = B.zufall(['BZX55C3V9', 'BZX55C4V7', 'BZX55C6V2', 'BZX55C7V5', 'BZX55C9V1', 'BZX55C12', 'BZX55C15']);
    p.elemente.push({ typ: 'zdiode', id: 'R1', a: [16, 4], b: [16, 10], modell: modell, unbekannt: true });
    return p;
  }

  var profi = [
    {
      titel: 'Weiße LED an 24 V',
      schaltung: steckfeld,
      text: '<p>In einem Schaltschrank soll eine weiße LED an 24 V leuchten. Der Strom soll zwischen 15 mA und 20 mA liegen. Vorhanden sind Widerstände der Reihe E12. Die Farbe der LED wählst du unter dem Schaltplan.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Baue die Schaltung mit einem Schalter auf. Miss gleichzeitig den Strom und die Spannung an der LED.',
          test: function (z) {
            var e = z.alle('led')[0];
            return z.zahl('led') === 1 && e.modell === 'LED_WEISS' && z.zahl('widerstand') === 1 && z.zahl('schalter') === 1 && werteSind(z, 'quelle', [24]) &&
              z.alleInReihe(['led', 'widerstand', 'quelle', 'schalter']) && z.I(e.id) >= 0.015 && z.I(e.id) <= 0.0201 && z.misstStrom(e.id) && z.misstSpannung(e.id);
          }
        },
        {
          art: 'zahl', text: 'Berechne mit deinen Messwerten die Leistung, die der Vorwiderstand in Wärme umsetzt.', groesse: '{P}', einheit: 'W', toleranz: 0.05,
          soll: function (z) { var r = z.alle('widerstand')[0]; return r && z.P(r.id) > 0.01 ? z.P(r.id) : 0.36; }
        },
        {
          art: 'zahl', text: 'Gib an, wie viel Prozent der Leistung aus der Quelle in der LED ankommen.', einheit: '%', soll: 13.2, toleranz: 0.06,
          fehler: [{ wert: 86.8, text: 'So viel wird im Vorwiderstand zu Wärme.' }, { wert: 15.2, text: 'Vergleiche mit der Leistung der Quelle, nicht mit der des Vorwiderstands.' }]
        },
        {
          art: 'text', text: 'Drei weiße LEDs in Reihe mit einem kleineren Vorwiderstand entnehmen der Quelle nicht mehr Leistung als eine einzelne. Erkläre, warum.',
          beispiel: 'In der Reihenschaltung fließt derselbe Strom durch alle LEDs. Die Quelle liefert weiterhin 24 V und denselben Strom, also dieselbe Leistung. Davon wird nur weniger im Vorwiderstand zu Wärme.'
        }
      ],
      tipps: ['Eine weiße LED braucht etwa 3,2 V.']
    },
    {
      titel: 'Drei LEDs, zwei Schaltungen',
      schaltung: steckfeld,
      text: '<p>Drei rote LEDs sollen an 12 V leuchten. Durch jede sollen 15 mA bis 20 mA fließen.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Schalte alle drei LEDs in Reihe. Verwende dafür nur einen Vorwiderstand.',
          test: function (z) {
            var e = z.alle('led');
            return e.length === 3 && z.zahl('widerstand') === 1 && werteSind(z, 'quelle', [12]) && z.alleInReihe(['led', 'widerstand', 'quelle']) &&
              e.every(function (el) { return el.modell === 'LED_ROT' && z.I(el.id) >= 0.015 && z.I(el.id) <= 0.0201; });
          }
        },
        {
          art: 'zustand', text: 'Baue die Schaltung um: Jede LED bekommt einen eigenen Strompfad mit eigenem Vorwiderstand.',
          test: function (z) {
            var e = z.alle('led'), r = z.alle('widerstand');
            return e.length === 3 && r.length === 3 && werteSind(z, 'quelle', [12]) && e.every(function (el) {
              return el.modell === 'LED_ROT' && z.I(el.id) >= 0.015 && z.I(el.id) <= 0.0201 && r.filter(function (x) { return z.reihe([el.id, x.id]); }).length === 1;
            });
          }
        },
        {
          art: 'zahl', text: 'Vergleiche die Leistung, die die Quelle in beiden Schaltungen liefert. Gib an, wievielmal so groß sie in der zweiten Schaltung ist.', einheit: 'mal so groß', soll: 3, toleranz: 0.18,
          fehler: [{ wert: 1, text: 'Vergleiche die Ströme, die die Quelle liefert.' }]
        },
        {
          art: 'text', text: 'In jeder der beiden Schaltungen fällt eine LED aus, sie ist dann unterbrochen. Beschreibe die Folgen. Entscheide, welche Schaltung du für die Beleuchtung einer Maschine nimmst.',
          beispiel: 'In der Reihenschaltung ist der einzige Weg unterbrochen, alle drei LEDs gehen aus. Mit eigenen Strompfaden leuchten die beiden anderen weiter. Für die Beleuchtung einer Maschine ist das sicherer. Dafür liefert die Quelle dreimal so viel Leistung, das meiste davon wird zu Wärme.'
        }
      ],
      tipps: ['Eine rote LED braucht etwa 2 V.', 'Für eigene Strompfade: oben der Vorwiderstand, darunter die LED, und das dreimal nebeneinander.']
    },
    {
      titel: 'Eine Versorgung auslegen',
      schaltung: steckfeld,
      text: '<p>Ein Sensor braucht 5,1 V und verhält sich wie ein Widerstand mit 270 Ω. Die Versorgung schwankt zwischen 10 V und 15 V. Eine Z-Diode für 5,1 V soll die Spannung festhalten. Durch sie sollen immer mindestens 5 mA fließen. Sie verträgt 0,5 W.</p>',
      pruefungen: [
        {
          name: 'rechnung', art: 'zahl', text: 'Berechne, wie groß der Vorwiderstand höchstens sein darf.', groesse: '{R_V}', einheit: 'Ω', soll: 205, toleranz: 0.025,
          fehler: [{ wert: 259, text: 'Durch den Vorwiderstand fließt auch der Strom der Z-Diode.' }, { wert: 414, text: 'Am knappsten ist der Strom bei der kleinsten Spannung der Versorgung.' }, { wert: 980, text: 'Durch den Vorwiderstand fließt auch der Strom des Sensors.' }]
        },
        { name: 'aufbau', nach: 'rechnung', art: 'zustand', text: 'Baue die Schaltung mit einem Wert der Reihe E12 auf. Stelle die Quelle auf 10 V und miss die Spannung am Sensor.', test: function (z) { return versorgung(z, 10); } },
        { nach: 'aufbau', art: 'zustand', text: 'Stelle die Quelle auf 15 V und prüfe die Spannung am Sensor noch einmal.', test: function (z) { return versorgung(z, 15); } },
        {
          art: 'zahl', text: 'Bei 15 V wird der Sensor abgeklemmt. Berechne die Leistung, die dann in der Z-Diode entsteht.', groesse: '{P_Z}', einheit: 'W', toleranz: 0.06,
          soll: function (z) { var r = vorwiderstand(z); return 9.9 / (r ? r.wert : 180) * 5.1; },
          fehler: [{ wert: function (z) { var r = vorwiderstand(z); return (9.9 / (r ? r.wert : 180) - 5.1 / 270) * 5.1; }, text: 'Ohne Sensor fließt der ganze Strom durch die Z-Diode.' }]
        }
      ],
      tipps: ['Der Strom durch den Vorwiderstand ist die Summe aus dem Strom des Sensors und dem Strom der Z-Diode.', 'Die Z-Diode liegt parallel zum Sensor und in Sperrrichtung.']
    },
    {
      titel: 'Eine Z-Diode ohne Aufschrift',
      schaltung: unbekannteZDiode,
      drehbar: ['R1'],
      text: '<p>Die Aufschrift der Z-Diode [[R1]] ist nicht mehr lesbar. Auf dem Steckfeld ist sie schon eingebaut. Sie verträgt höchstens 0,5 W.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Baue eine Messschaltung mit einem Vorwiderstand auf, in der die Z-Diode in Sperrrichtung leitet.',
          test: function (z) { return z.ok && z.kennwert('i', 'R1', 'mittel') < -1e-3 && z.P('R1') <= 0.5 && z.alle('widerstand').some(function (r) { return z.reihe([r.id, 'R1']); }); }
        },
        {
          art: 'zahl', text: 'Bestimme die Z-Spannung.', groesse: '{U_Z}', einheit: 'V', toleranz: 0.035, soll: function (z) { return SIM.modellVon(z.el('R1')).uz; },
          falsch: 'Das passt nicht. Liegt die Z-Diode in Sperrrichtung? Fließen einige Milliampere?'
        },
        {
          art: 'text', text: 'Beschreibe, wie du den Vorwiderstand gewählt hast, obwohl du die Z-Spannung noch nicht kanntest.',
          beispiel: 'Ich habe mit dem ungünstigsten Fall gerechnet: Ist die Z-Spannung klein, liegt fast die ganze Spannung der Quelle am Vorwiderstand. Bei 24 V und 1 kΩ fließen dann höchstens 24 mA. Damit bleibt die Z-Diode unter 0,5 W.'
        }
      ],
      tipps: ['Die Spannung der Quelle muss größer sein als die Z-Spannung.', 'Leitet die Z-Diode schon bei weniger als 1 V, liegt sie in Durchlassrichtung.']
    }
  ];

  SIM.starteModul({
    titel: 'Dioden',
    niveaus: {
      einsteiger: { werkzeuge: [], schritte: einsteiger },
      fortgeschritten: { werkzeuge: ['strommesser', 'spannungsmesser'], schritte: fortgeschritten },
      profi: { werkzeuge: ['leitung', 'widerstand', 'diode', 'led', 'zdiode', 'schalter', 'quelle', 'strommesser', 'spannungsmesser', 'entfernen'], schritte: profi }
    }
  });
})();
