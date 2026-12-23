/* Modul Bipolartransistor: NPN und PNP als Schalter an Gleichspannung, Aufträge für die drei Niveaustufen.
   Aufbau eines Schritts: siehe js/oberflaeche/auftraege.js
   In den Prüfungen steht 'Q1' für Kollektor – Emitter (U_CE, I_C) und 'Q1.B' für Basis – Emitter (U_BE, I_B). */
(function () {
  'use strict';
  var SIM = window.SIM, stufen = SIM.werte.schritte, e12 = SIM.werte.e12, B = SIM.bausteine;
  var lampe = B.lampe, ohm = B.ohm, plan = B.plan, strang = B.strang, transistor = B.transistor, steckfeld = B.steckfeld, werteSind = B.werteSind;

  /* Grundschaltung: Die Lampe E1 und der Transistor Q1 liegen im Laststromkreis, der Widerstand R1 vor der Basis.
     o.g1: Spannung der Quelle, o.s: Schalter S1 vor R1 zu (true) oder offen (false), o.g2: statt S1 eine eigene Quelle für die Basis,
     o.r: Widerstand oder 'platz', o.last: Lampe, o.q: Angaben zum Transistor, o.a: Strommesser P1 (Basis) und P2 (Lampe),
     o.u: Spannungsmesser rechts, je [Kennzeichen, Formelzeichen, von y, bis y] */
  function grund(o) {
    var p = plan(39, 23), basis = [[13, 17, o.r]], x = o.g2 ? 9 : 11;
    strang(p, [3, 4], [3, 21], [[10, 14, { typ: 'quelle', id: 'G1', wert: o.g1 || 12 }]]);
    strang(p, [3, 4], [27, 4], o.a ? [[17, 21, { typ: 'strommesser', id: 'P2', groesse: 'I_C' }]] : []);
    strang(p, [3, 21], [27, 21]);
    if (o.g2) strang(p, [9, 15], [9, 21], [[16, 20, Object.assign({ typ: 'quelle', id: 'G2' }, o.g2)]]);
    else strang(p, [11, 4], [11, 15], [[6, 10, { typ: 'schalter', id: 'S1', zu: o.s, um: true }]]);
    if (o.a) basis.push([19, 23, { typ: 'strommesser', id: 'P1', groesse: 'I_B' }]);
    strang(p, [x, 15], [23, 15], basis);
    strang(p, [27, 4], [27, 12], [[5, 9, o.last || lampe('E1', 12, 3)]]);
    p.elemente.push(transistor('npn', 'Q1', 27, 15, o.q));
    strang(p, [27, 18], [27, 21]);
    (o.u || []).forEach(function (u) { p.elemente.push({ typ: 'spannungsmesser', id: u[0], a: [27, u[2]], b: [27, u[3]], kanal: { art: 'v', wo: 33 }, groesse: u[1] }); });
    return p;
  }

  /* Ausgänge zweier Näherungsschalter: links mit NPN-Transistor, rechts mit PNP-Transistor. Die Lampen stehen für die Last. */
  function endstufen() {
    var p = plan(42, 23);
    strang(p, [3, 4], [3, 21], [[10, 14, { typ: 'quelle', id: 'G1', wert: 24 }]]);
    strang(p, [3, 4], [31, 4]);
    strang(p, [3, 21], [31, 21]);
    strang(p, [8, 4], [8, 15], [[5, 9, { typ: 'schalter', id: 'S1', zu: false, um: true }], [10, 14, ohm('R1', 3300)]]);
    strang(p, [8, 15], [12, 15]);
    strang(p, [16, 4], [16, 12], [[5, 9, lampe('E1', 24, 5)]]);
    p.elemente.push(transistor('npn', 'Q1', 16, 15));
    strang(p, [16, 18], [16, 21]);
    strang(p, [31, 4], [31, 7]);
    p.elemente.push(transistor('pnp', 'Q2', 31, 10));
    strang(p, [31, 13], [31, 21], [[15, 19, lampe('E2', 24, 5)]]);
    strang(p, [23, 10], [27, 10]);
    strang(p, [23, 10], [23, 21], [[11, 15, ohm('R2', 3300)], [16, 20, { typ: 'schalter', id: 'S2', zu: false, um: true }]]);
    return p;
  }

  /* -------------------------------------------------------------- Einsteiger */
  var einsteiger = [
    {
      titel: 'Ein kleiner Strom schaltet einen großen',
      schaltung: function () { return grund({ s: false, r: ohm('R1', 1000), a: true }); },
      anzeige: { strom: true },
      text: '<p>Im Stromkreis der Lampe [[E1]] sitzt ein neues Bauteil: der Transistor [[Q1]]. Seine drei Anschlüsse heißen Kollektor (C), Basis (B) und Emitter (E). Der Schalter [[S1]] liegt nicht vor der Lampe, sondern vor der Basis.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Schließe [[S1]]. Vergleiche den Strom in die Basis ([[P1]]) mit dem Strom durch die Lampe ([[P2]]).', test: function (z) { return z.I('E1') > 0.1; } },
        {
          art: 'wahl', text: 'Im Schaltschrank gibt es ein Bauteil, das ähnlich arbeitet. Welches ist es?',
          optionen: [
            { text: 'die Sicherung', antwort: 'Eine Sicherung unterbricht den Strom, wenn er zu groß wird. Einschalten kann sie nicht.' },
            { text: 'das Schütz', ok: true, antwort: 'Richtig. Auch beim Schütz schaltet ein kleiner Strom in der Spule einen großen Strom über die Kontakte.' },
            { text: 'der Transformator', antwort: 'Ein Transformator ändert die Höhe einer Wechselspannung. Er schaltet nicht ein und aus.' }
          ]
        },
        {
          art: 'zahl', text: 'Beide Ströme fließen am Emitter gemeinsam wieder heraus. Berechne den Strom am Emitter.', groesse: '{I_E}', einheit: 'mA', soll: 258.4, toleranz: 0.008,
          fehler: [{ wert: 236, text: 'Am Emitter kommen beide Ströme zusammen.' }, { wert: 11.45, text: 'Die beiden Anzeigen haben verschiedene Einheiten: 0,1 A sind 100 mA.' }, { wert: 247, text: 'Der Strom aus der Basis kommt noch dazu.' }]
        }
      ],
      info: [{ titel: 'Der Pfeil im Schaltzeichen', text: 'Der Pfeil sitzt immer am Emitter und zeigt in die Richtung des Stroms. Zeigt er nach außen, ist es ein NPN-Transistor. Beim PNP-Transistor zeigt er nach innen.' }],
      merke: 'Ein kleiner Strom in die Basis steuert einen großen Strom vom Kollektor zum Emitter. Am Emitter fließen beide zusammen heraus: {I_E} = {I_C} + {I_B}'
    },
    {
      titel: 'Der Transistor als Schalter',
      schaltung: function () { return grund({ s: false, r: ohm('R1', 1000), u: [['P1', 'U_E1', 5, 9], ['P2', 'U_CE', 10, 18]] }); },
      text: '<p>[[P1]] misst die Spannung an der Lampe, [[P2]] die Spannung zwischen Kollektor und Emitter.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Schließe [[S1]] und öffne ihn wieder. Beobachte dabei beide Anzeigen.',
          test: function (z, st) { if (z.I('E1') > 0.1) st.an = true; return st.an && !z.zu('S1'); }
        },
        {
          art: 'wahl', text: 'Die Lampe ist dunkel, trotzdem zeigt [[P2]] 12 V. Wie verhält sich der Transistor jetzt?',
          optionen: [
            { text: 'wie ein geschlossener Schalter', antwort: 'An einem geschlossenen Schalter liegt fast keine Spannung.' },
            { text: 'wie ein offener Schalter', ok: true, antwort: 'Richtig. Er sperrt, und die ganze Spannung der Quelle liegt an ihm.' },
            { text: 'wie eine Spannungsquelle', antwort: 'Der Transistor erzeugt keine Spannung. Die 12 V kommen von [[G1]].' }
          ]
        },
        {
          art: 'wahl', text: 'Ein Frequenzumrichter schaltet seinen Motor mit Transistoren ab. Der Motor steht still. Darf jetzt jemand an den Motorklemmen arbeiten?',
          optionen: [
            { text: 'Ja, denn es fließt kein Strom mehr.', antwort: 'Auch in dieser Schaltung fließt kein Strom mehr. Lies noch einmal [[P2]] ab.' },
            { text: 'Nein, ein gesperrter Transistor trennt nicht sicher vom Netz.', ok: true, antwort: 'Richtig. An den Klemmen kann weiter gefährliche Spannung liegen. Vor der Arbeit muss die Anlage freigeschaltet werden.' }
          ]
        },
        {
          art: 'text', text: 'Vergleiche den Transistor mit einem Schütz. Nenne zwei Vorteile des Transistors.',
          beispiel: 'Der Transistor hat keine beweglichen Teile, also nutzen sich keine Kontakte ab. Er schaltet lautlos und viel schneller, mehrere tausend Mal in der Sekunde. Außerdem ist er kleiner und braucht weniger Strom zum Steuern.'
        }
      ],
      merke: 'Gesperrt wirkt der Transistor wie ein offener Schalter: An ihm liegt die ganze Spannung. Durchgeschaltet wirkt er wie ein geschlossener Schalter, an ihm bleiben nur wenige Zehntel Volt.'
    },
    {
      titel: 'Ab wann leitet der Transistor?',
      schaltung: function () { return grund({ g2: { wert: 0, werte: stufen(0, 5, 0.1) }, r: ohm('R1', 1000), a: true }); },
      regler: ['G2'],
      kennlinie: { x: { id: 'Q1.B', groesse: 'u', name: 'U_BE', einheit: 'V', max: 1, teil: 0.2 }, y: { id: 'Q1', groesse: 'i', name: 'I_C', einheit: 'mA', max: 300, teil: 50 } },
      text: '<p>Die Basis hat jetzt eine eigene Quelle [[G2]]. Die Messkurve zeigt den Strom durch die Lampe über der Spannung {U_BE} zwischen Basis und Emitter.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Erhöhe die Spannung der Quelle [[G2]] in kleinen Schritten von 0 V bis 3 V. Beobachte, wie die Messkurve wächst.',
          test: function (z) { return z.wert('G2') > 2.95 && z.kurve.zahlPunkte() >= 8 && z.kurve.zahlPunkte(0, 0.55) >= 3; }
        },
        {
          art: 'wahl', text: 'Von welchem Bauteil kennst du eine Messkurve mit dieser Form?',
          optionen: [
            { text: 'vom Widerstand', antwort: 'Beim Widerstand wächst der Strom gleichmäßig mit der Spannung.' },
            { text: 'vom Kondensator', antwort: 'An Gleichspannung fließt durch einen geladenen Kondensator kein Strom.' },
            { text: 'von der Diode', ok: true, antwort: 'Richtig. Zwischen Basis und Emitter steckt im Transistor eine Diode.' }
          ]
        },
        {
          art: 'zahl', text: 'Die Quelle [[G2]] wird auf 5 V gestellt. Berechne die Spannung, die dann am Widerstand [[R1]] liegt.', groesse: '{U_R1}', einheit: 'V', soll: 4.3, toleranz: 0.015,
          fehler: [{ wert: 5, text: 'Einen Teil der Spannung braucht die Strecke von der Basis zum Emitter.' }, { wert: 0.7, text: 'So viel liegt zwischen Basis und Emitter. Wo ist der Rest?' }]
        },
        {
          art: 'text', text: 'Erkläre, warum vor die Basis immer ein Widerstand gehört.',
          beispiel: 'Zwischen Basis und Emitter liegen höchstens etwa 0,7 V, wie bei einer leitenden Diode. Ohne Widerstand würde ein sehr großer Strom in die Basis fließen und den Transistor zerstören. Der Widerstand nimmt die übrige Spannung auf und begrenzt den Strom, so wie der Vorwiderstand einer LED.'
        }
      ],
      tipps: ['Mit den Knöpfen + und − neben dem Regler stellst du die Quelle in kleinen Schritten ein.', '[[G2]], [[R1]] und die Strecke von der Basis zum Emitter bilden eine Reihenschaltung.'],
      merke: 'Der Transistor leitet erst, wenn zwischen Basis und Emitter etwa 0,7 V liegen. Der Basiswiderstand begrenzt den Strom in die Basis.'
    },
    {
      titel: 'Die Stromverstärkung',
      schaltung: function () { return grund({ g2: { wert: 0, werte: stufen(0, 6, 0.1) }, r: ohm('R1', 1000), a: true }); },
      regler: ['G2'],
      kennlinie: { x: { id: 'Q1.B', groesse: 'i', name: 'I_B', einheit: 'mA', max: 5, teil: 1 }, y: { id: 'Q1', groesse: 'i', name: 'I_C', einheit: 'mA', max: 300, teil: 50 } },
      text: '<p>Dieselbe Schaltung, aber eine andere Messkurve: Sie zeigt den Strom durch die Lampe über dem Strom in die Basis.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Erhöhe die Spannung der Quelle [[G2]] von 0 V bis 5 V.',
          test: function (z) { return z.wert('G2') > 4.95 && z.kurve.zahlPunkte(0.2, 2.2) >= 3 && z.kurve.zahlPunkte(2.6, 5) >= 2; }
        },
        {
          art: 'zahl', text: 'Stelle [[G2]] so ein, dass etwa 1 mA in die Basis fließt. Berechne, wievielmal so groß der Strom durch die Lampe ist.', groesse: '{B}', einheit: '', soll: 100, toleranz: 0.06,
          fehler: [{ wert: 0.1, text: 'Rechne beide Ströme zuerst in dieselbe Einheit um. 0,1 A sind 100 mA.' }, { wert: 0.01, text: 'Teile den größeren Strom durch den kleineren.' }]
        },
        {
          art: 'wahl', text: 'Ab etwa 2,5 mA wird die Messkurve flach. Warum steigt der Strom durch die Lampe nicht weiter?',
          optionen: [
            { text: 'In die Basis fließt nicht mehr Strom.', antwort: 'Erhöhe [[G2]] weiter und lies [[P1]] ab.' },
            { text: 'Die Lampe bekommt schon die ganze Spannung. Mehr Strom nimmt sie nicht auf.', ok: true, antwort: 'Richtig. Der Transistor ist ganz durchgeschaltet.' },
            { text: 'Der Transistor ist überlastet und schaltet ab.', antwort: 'Dann würde die Lampe dunkel. Beobachte sie, während du [[G2]] erhöhst.' }
          ]
        },
        {
          art: 'zahl', text: 'Ein anderer Transistor hat die Stromverstärkung 250. Er soll 0,5 A schalten. Berechne, wie viel Strom dafür mindestens in die Basis fließen muss.', groesse: '{I_B}', einheit: 'mA', soll: 2, toleranz: 0.01,
          fehler: [{ wert: 125, text: 'Der Strom in die Basis ist viel kleiner als der geschaltete Strom.' }, { wert: 125000, text: 'Der Strom in die Basis ist viel kleiner als der geschaltete Strom.' }, { wert: 5, text: 'So groß wäre er bei der Stromverstärkung 100.' }]
        }
      ],
      merke: 'Die Stromverstärkung {B} sagt, wievielmal so groß der Kollektorstrom werden kann: {I_C} = {B} · {I_B}. Ist der Transistor ganz durchgeschaltet, bestimmt die Last den Strom.'
    },
    {
      titel: 'Wann wird der Transistor heiß?',
      schaltung: function () { return grund({ s: true, r: ohm('R1', 1000, [1000, 2200, 4700, 6800, 10000, 15000, 22000, 47000]), a: true, u: [['P3', 'U_CE', 10, 18]] }); },
      regler: ['R1'],
      text: '<p>Mit dem Basiswiderstand [[R1]] lässt sich die Lampe auch dimmen. Im Transistor entsteht dabei Wärme. Wie viel, hängt von seiner Spannung und seinem Strom ab.</p>',
      pruefungen: [
        {
          art: 'pfeile', text: 'Stelle [[R1]] von 1 kΩ auf 10 kΩ. Gib an, was sich ändert.',
          zeilen: [{ text: 'Strom in die Basis ([[P1]])', soll: 'ab' }, { text: 'Helligkeit der Lampe', soll: 'ab' }, { text: 'Spannung am Transistor ([[P3]])', soll: 'auf' }]
        },
        {
          art: 'zahl', text: '[[R1]] hat 10 kΩ. Berechne aus den Messwerten, wie viel Leistung im Transistor zu Wärme wird.', groesse: '{P_V}', einheit: 'W', soll: 0.74, toleranz: 0.03,
          fehler: [{ wert: 1.36, text: 'Rechne mit der Spannung am Transistor, nicht mit der Spannung der Quelle.' }, { wert: 0.615, text: 'Das ist die Leistung der Lampe.' }]
        },
        {
          art: 'wahl', text: 'Stelle [[R1]] auf 1 kΩ, die Lampe leuchtet jetzt voll. Wie viel Wärme entsteht nun im Transistor?',
          optionen: [
            { text: 'mehr als vorher, denn es fließt mehr Strom', antwort: 'Der Strom ist nur die halbe Rechnung. Lies auch die Spannung [[P3]] ab.' },
            { text: 'genauso viel wie vorher', antwort: 'Berechne die Leistung mit den neuen Messwerten.' },
            { text: 'viel weniger als vorher, denn am Transistor liegt fast keine Spannung mehr', ok: true, antwort: 'Richtig. Es ist nicht einmal ein Zehntel.' }
          ]
        },
        {
          art: 'text', text: 'Erkläre, warum ein Transistor als Schalter entweder ganz sperren oder ganz durchschalten soll.',
          beispiel: 'Ganz gesperrt fließt kein Strom, ganz durchgeschaltet liegt fast keine Spannung am Transistor. In beiden Fällen ist das Produkt aus Spannung und Strom klein, er bleibt kühl. Dazwischen hat er Spannung und Strom gleichzeitig und wird heiß.'
        }
      ],
      tipps: ['Leistung ist Spannung mal Strom.'],
      merke: 'Im Transistor entsteht die Verlustleistung {P_V} = {U_CE} · {I_C}. Sie ist klein, wenn er ganz sperrt oder ganz durchschaltet.'
    },
    {
      titel: 'Stimmt das?',
      schaltung: function () { return grund({ s: true, r: ohm('R1', 2200, [470, 1000, 2200, 4700, 10000, 22000]), a: true, u: [['P3', 'U_CE', 10, 18]] }); },
      regler: ['R1'],
      text: '<p>Entscheide bei jeder Aussage. Die Schaltung hilft dir beim Prüfen.</p>',
      pruefungen: [
        {
          art: 'stimmt', text: 'Aussagen zum Transistor',
          aussagen: [
            { text: 'Fließt kein Strom in die Basis, bleibt die Lampe dunkel.', soll: true, antwort: 'Ohne Basisstrom sperrt der Transistor.' },
            { text: 'Mit doppelt so viel Basisstrom leuchtet die Lampe immer heller.', soll: false, antwort: 'Ist der Transistor schon ganz durchgeschaltet, ändert sich nichts mehr.' },
            { text: 'Der Strom für die Lampe fließt durch den Widerstand [[R1]].', soll: false, antwort: 'Durch [[R1]] fließt nur der kleine Strom in die Basis.' },
            { text: 'Ein durchgeschalteter Transistor wird weniger warm als ein halb geöffneter.', soll: true, antwort: 'Durchgeschaltet liegt an ihm fast keine Spannung.' },
            { text: 'Ist die Lampe dunkel, liegt am Transistor keine Spannung.', soll: false, antwort: 'Am gesperrten Transistor liegt die ganze Spannung der Quelle, wie an einem offenen Schalter.' }
          ]
        }
      ]
    }
  ];

  /* --------------------------------------------------------- Fortgeschritten */
  var FAELLE = [['R1', 'offen'], ['Q1', 'offen'], ['Q1', 'schluss'], ['E1', 'offen']];

  var fortgeschritten = [
    {
      titel: 'Den Basiswiderstand berechnen',
      schaltung: function () { return grund({ g2: { wert: 5 }, r: 'platz' }); },
      fest: true, werkzeuge: ['widerstand', 'strommesser', 'spannungsmesser'], neueWerte: e12(100, 10000), neuerWert: 10000,
      text: '<p>Der Ausgang eines Mikrocontrollers liefert 5 V, im Schaltplan ist das die Quelle [[G2]]. Er soll über den Transistor BD139 die Lampe [[E1]] einschalten. Sie braucht 250 mA. Für den Basiswiderstand ist ein Platz frei.</p>',
      pruefungen: [
        {
          art: 'zahl', text: 'Im Datenblatt steht: Die Stromverstärkung liegt je nach Exemplar zwischen 40 und 250. Berechne den Basisstrom, mit dem auch das schwächste Exemplar 250 mA schaltet.', groesse: '{I_B}', einheit: 'mA', soll: 6.25, toleranz: 0.01,
          fehler: [{ wert: 1, text: 'So rechnest du mit dem besten Exemplar. Mit einem schwächeren würde die Lampe nur glimmen.' }, { wert: 10000, text: 'Der Basisstrom ist viel kleiner als der Strom durch die Lampe.' }]
        },
        {
          name: 'rechnung', art: 'zahl', text: 'Damit der Transistor sicher ganz durchschaltet, soll der doppelte Basisstrom fließen. Berechne den Basiswiderstand.', groesse: '{R_B}', einheit: 'Ω', soll: 344, toleranz: 0.012,
          fehler: [{ wert: 400, text: 'Zwischen Basis und Emitter bleiben 0,7 V.' }, { wert: 688, text: 'Das ist der Wert für den einfachen Basisstrom.' }, { wert: 904, text: 'Der Basisstrom kommt aus [[G2]], nicht aus [[G1]].' }, { wert: 56, text: 'So viel liegt zwischen Basis und Emitter. Du brauchst die Spannung am Widerstand.' }]
        },
        {
          art: 'zustand', nach: 'rechnung', text: 'Baue den nächstkleineren Wert der Reihe E12 ein und miss den Strom in die Basis.',
          test: function (z) { return werteSind(z, 'widerstand', [330]) && z.misstStrom('Q1.B') && z.I('E1') > 0.2; }
        },
        {
          art: 'text', text: 'Erkläre, warum man nicht den nächstgrößeren Normwert nimmt.',
          beispiel: 'Mit einem größeren Widerstand fließt weniger Strom in die Basis als berechnet. Mit einem schwachen Exemplar schaltet der Transistor dann vielleicht nicht mehr ganz durch. Die Lampe leuchtet schwächer, und der Transistor wird heiß.'
        }
      ],
      tipps: ['Teile den Strom durch die Lampe durch die kleinste Stromverstärkung.', 'Es ist eine Reihenschaltung: Die 5 V teilen sich auf den Widerstand und die Strecke von der Basis zum Emitter auf. Dort bleiben 0,7 V.'],
      merke: 'Den Basisstrom mit der kleinsten Stromverstärkung berechnen und verdoppeln: {I_B} = 2 · {I_C} : {B_min}. Damit ist {R_B} = ({U_St} − 0,7 V) : {I_B}, dabei ist {U_St} die Steuerspannung.'
    },
    {
      titel: 'Fehlersuche am Transistor',
      schaltung: function () { return B.versteckeFehler(grund({ s: true, r: ohm('R1', 1000) }), FAELLE); },
      fest: true, hinweise: false,
      text: '<p>Die Lampe [[E1]] lässt sich nicht mehr mit [[S1]] ein- und ausschalten. Die Schaltung ist richtig aufgebaut, aber ein Bauteil ist defekt.</p>',
      pruefungen: [
        {
          art: 'wahl', text: 'Miss und entscheide: Welcher Fehler liegt vor?', nachFehler: B.versetze(FAELLE),
          richtig: 'Richtig. Das passt zu den Messwerten.', falsch: 'Das passt nicht zu den Messwerten. In der Schaltung steckt jetzt ein anderer Fehler, miss noch einmal.',
          optionen: [
            { text: 'Der Widerstand [[R1]] ist unterbrochen.', ok: B.istDefekt('R1', 'offen') },
            { text: 'Der Transistor [[Q1]] ist unterbrochen.', ok: B.istDefekt('Q1', 'offen') },
            { text: 'Der Transistor [[Q1]] hat einen Kurzschluss zwischen Kollektor und Emitter.', ok: B.istDefekt('Q1', 'schluss') },
            { text: 'Die Lampe [[E1]] ist durchgebrannt.', ok: B.istDefekt('E1', 'offen') }
          ]
        },
        {
          art: 'text', text: 'Zwischen Basis und Emitter werden 12 V gemessen. Erkläre, warum der Transistor dann defekt sein muss.',
          beispiel: 'Zwischen Basis und Emitter steckt eine Diode. Sobald Strom in die Basis fließt, liegen dort nur etwa 0,7 V, der Rest liegt am Widerstand R1. Stehen dort 12 V, fließt kein Basisstrom. Die Strecke von der Basis zum Emitter ist also unterbrochen.'
        }
      ],
      tipps: ['Öffne und schließe zuerst [[S1]]. Bleibt die Lampe immer dunkel oder leuchtet sie immer?', 'Miss bei geschlossenem Schalter die Spannung zwischen Basis und Emitter, dann die zwischen Kollektor und Emitter.', 'Im heilen Transistor liegen beim Einschalten etwa 0,7 V zwischen Basis und Emitter.'],
      merke: 'Zuerst die Basis messen: Etwa 0,7 V bedeuten, dass die Ansteuerung in Ordnung ist. 0 V: An der Basis kommt nichts an. Viel mehr als 0,7 V: Der Transistor ist unterbrochen.'
    },
    {
      titel: 'Welcher Transistor passt?',
      schaltung: function () {
        return grund({ g1: 24, g2: { wert: 5 }, r: ohm('R1', 10000, e12(100, 10000)), last: lampe('E1', 24, 10), q: { modell: '2N3055', typen: ['BC547B', 'BC337-25', '2N3055'] } });
      },
      fest: true, regler: ['Q1', 'R1'],
      text: '<p>Eine Lampe mit 24 V und 10 W wird von einer Steuerung geschaltet. Der Ausgang [[G2]] liefert 5 V und höchstens 15 mA. Im Lager liegen drei Transistoren:</p>' +
        '<table class="daten"><thead><tr><th>Typ</th><th>größter Strom</th><th>Stromverstärkung</th></tr></thead><tbody><tr><td>BC547B</td><td>0,1 A</td><td>200 bis 450</td></tr><tr><td>BC337-25</td><td>0,8 A</td><td>160 bis 400</td></tr><tr><td>2N3055</td><td>15 A</td><td>20 bis 70</td></tr></tbody></table>',
      pruefungen: [
        {
          art: 'zahl', text: 'Berechne den Strom, den die Lampe braucht.', groesse: '{I_C}', einheit: 'A', soll: 0.4167, toleranz: 0.012,
          fehler: [{ wert: 2.4, text: 'Der Strom ist die Leistung geteilt durch die Spannung.' }, { wert: 2, text: 'Die Lampe liegt an 24 V, nicht an 5 V.' }]
        },
        {
          art: 'wahl', text: 'Welcher Transistor ist geeignet?',
          optionen: [
            { text: 'BC547B', antwort: 'Vergleiche den Strom der Lampe mit dem größten Strom, den er verträgt.' },
            { text: 'BC337-25', ok: true, antwort: 'Richtig. Er verträgt den Strom und kommt auch im ungünstigsten Fall mit weniger als 3 mA an der Basis aus.' },
            { text: '2N3055', antwort: 'Den Strom verträgt er. Berechne aber den Basisstrom mit der kleinsten Stromverstärkung. Schafft das der Ausgang?' }
          ]
        },
        {
          art: 'zustand', text: 'Stelle unter dem Schaltplan diesen Typ ein. Wähle [[R1]] so, dass er sicher durchschaltet und der Ausgang höchstens 15 mA liefert. Prüfe das mit einer Messung.',
          test: function (z) { return z.el('Q1').modell === 'BC337-25' && z.I('Q1.B') >= 0.0052 && z.I('Q1.B') <= 0.015 && z.misstStrom('Q1.B'); }
        },
        {
          art: 'zahl', text: 'Berechne aus Messwerten, wie viel Leistung jetzt im Transistor zu Wärme wird.', groesse: '{P_V}', einheit: 'W', toleranz: 0.08,
          soll: function (z) { return z.U('Q1') * z.I('Q1') > 0.01 ? z.U('Q1') * z.I('Q1') : 0.08; },
          fehler: [{ wert: 9.9, text: 'Das ist die Leistung der Lampe. Miss die Spannung zwischen Kollektor und Emitter.' }]
        }
      ],
      tipps: ['Rechne mit der kleinsten Stromverstärkung und nimm dann den doppelten Basisstrom.', 'An [[R1]] liegen die 5 V des Ausgangs ohne die 0,7 V zwischen Basis und Emitter.'],
      merke: 'Einen Transistor wählt man nach dem größten Strom, der größten Spannung und der Stromverstärkung aus. Mit der kleinsten Stromverstärkung muss der Ausgang der Steuerung noch genug Basisstrom liefern.'
    },
    {
      titel: 'Sensoren mit NPN und PNP',
      schaltung: endstufen, fest: true,
      text: '<p>Näherungsschalter gibt es mit NPN-Ausgang ([[Q1]]) und mit PNP-Ausgang ([[Q2]]). [[S1]] und [[S2]] stehen für die Elektronik im Sensor, die Lampen für das angeschlossene Gerät. Der Signalausgang ist jeweils der Kollektor.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Schalte beide Sensoren ein. Miss bei beiden die Spannung zwischen dem Signalausgang und dem Minuspol.',
          test: function (z) { return z.I('E1') > 0.1 && z.I('E2') > 0.1 && z.misstSpannung('Q1') && z.misstSpannung('E2'); }
        },
        {
          art: 'wahl', text: 'Der Eingang einer SPS erkennt ein 1-Signal, wenn zwischen ihm und dem Minuspol etwa 24 V liegen. Welcher Sensor passt?',
          optionen: [
            { text: 'der mit dem NPN-Transistor', antwort: 'Wie viel Volt liegen am Signalausgang von [[Q1]], wenn der Sensor eingeschaltet ist?' },
            { text: 'der mit dem PNP-Transistor', ok: true, antwort: 'Richtig. Er schaltet den Pluspol auf den Signalausgang durch, man nennt das plusschaltend.' },
            { text: 'beide', antwort: 'Vergleiche deine beiden Messwerte.' }
          ]
        },
        {
          art: 'wahl', text: 'Beide Sensoren sind ausgeschaltet. Das Kabel am Signalausgang des NPN-Sensors ist durchgescheuert und berührt das Gehäuse, das mit dem Minuspol verbunden ist. Was geschieht?',
          optionen: [
            { text: 'Nichts, der Transistor sperrt ja.', antwort: 'Verfolge den Weg vom Pluspol durch [[E1]] bis zu der Stelle, die das Gehäuse berührt.' },
            { text: 'Die Sicherung löst aus.', antwort: 'Dafür müsste der Pluspol direkt mit dem Minuspol verbunden sein. Dazwischen liegt noch [[E1]].' },
            { text: 'Das angeschlossene Gerät schaltet sich ein.', ok: true, antwort: 'Richtig. Eine Maschine könnte so von selbst anlaufen.' }
          ]
        },
        {
          art: 'text', text: 'Beschreibe, was bei demselben Kabelschaden am PNP-Sensor geschieht. Erkläre damit, warum in Europa meistens PNP-Sensoren eingebaut werden.',
          beispiel: 'Beim PNP-Sensor liegt das Gerät schon mit einem Anschluss am Minuspol. Berührt das Kabel das Gehäuse, liegen beide Anschlüsse am Minuspol und das Gerät bleibt aus. Schaltet der Sensor ein, entsteht ein Kurzschluss und die Sicherung löst aus. Der Fehler fällt auf, und die Maschine läuft nicht von selbst an.'
        }
      ],
      tipps: ['Der Minuspol ist die untere Leitung. Bei [[Q1]] misst du also zwischen Kollektor und Emitter, bei [[Q2]] an der Lampe [[E2]].'],
      merke: 'Ein NPN-Transistor schaltet die Last an den Minuspol (minusschaltend), ein PNP-Transistor an den Pluspol (plusschaltend). Der PNP-Transistor leitet, wenn seine Basis etwa 0,7 V unter dem Emitter liegt.'
    }
  ];

  /* ------------------------------------------------------------------- Profi */
  function einziges(z, typ) { var l = z.alle(typ); return l.length === 1 ? l[0] : null; }
  function quelleMit(z, u) { return z.alle('quelle').filter(function (g) { return z.nahe(g.wert, u, 0.001); })[0] || null; }
  function leuchtet(z, e) { return z.ok && z.U(e.id) > 0.95 * e.u; }
  /* Dieselbe Schaltung mit geschlossenem oder offenem Schalter */
  function schalterAuf(z, s, zu) { var o = {}; o[s.id] = { zu: zu }; return B.mitWert(z, o); }
  /* Verträgt der Transistor den Strom, und reicht der Basisstrom auch für das schwächste Exemplar? */
  function sicher(z, q) { var m = SIM.modellVon(q); return z.I(q.id) <= (m.imax || Infinity) && z.I(q.id + '.B') >= z.I(q.id) / (m.streu ? m.streu[0] : m.BF); }

  var profi = [
    {
      titel: 'Ein Taster schaltet eine Lampe',
      schaltung: steckfeld,
      text: '<p>Der Kontakt an einem Bedienpult verträgt nur 50 mA. Er soll trotzdem eine Lampe mit 12 V und 3 W schalten. Zur Verfügung stehen eine Quelle für 12 V, Widerstände und ein Transistor BD139.</p>',
      pruefungen: [
        {
          name: 'aufbau', art: 'zustand', text: 'Baue die Schaltung mit einem Schalter auf. Die Lampe soll auch mit dem schwächsten Exemplar des Transistors voll leuchten, durch den Schalter sollen höchstens 20 mA fließen.',
          test: function (z) {
            var e = einziges(z, 'lampe'), s = einziges(z, 'schalter'), q = einziges(z, 'npn');
            return !!e && !!s && !!q && werteSind(z, 'quelle', [12]) && e.u === 12 && e.p === 3 && leuchtet(z, e) && z.I(s.id) > 5e-4 && z.I(s.id) <= 0.0201 && sicher(z, q);
          }
        },
        {
          art: 'zustand', nach: 'aufbau', text: 'Miss gleichzeitig den Strom in die Basis und den Strom durch die Lampe.',
          test: function (z) { var e = einziges(z, 'lampe'), q = einziges(z, 'npn'); return !!e && !!q && leuchtet(z, e) && z.misstStrom(q.id + '.B') && z.misstStrom(e.id); }
        },
        {
          art: 'zahl', text: 'Berechne, wie viel Prozent der Leistung aus der Quelle nicht in der Lampe ankommen.', einheit: '%', toleranz: 0.2,
          soll: function (z) { var e = einziges(z, 'lampe'), g = quelleMit(z, 12); return e && g && z.P(g.id) > 1 ? 100 * (1 - z.P(e.id) / z.P(g.id)) : 5.3; },
          falsch: 'Das passt nicht. Berechne zuerst die Leistung der Quelle mit dem gesamten Strom, dann die Leistung der Lampe mit der Spannung, die wirklich an ihr liegt.'
        },
        {
          art: 'text', text: 'Der Transistor soll statt der Lampe einen kleinen Motor schalten. Nenne die Angaben, die du dafür aus dem Datenblatt des Motors und aus dem des Transistors brauchst.',
          beispiel: 'Vom Motor brauche ich die Spannung und den größten Strom, das ist der Anlaufstrom. Der Transistor muss diesen Strom und die Spannung aushalten. Außerdem brauche ich seine kleinste Stromverstärkung, damit ich den Basiswiderstand berechnen kann. Ein Motor hat eine Spule, deshalb gehört noch eine Freilaufdiode dazu.'
        }
      ],
      tipps: ['Tippe zuerst auf den Transistor in der Leiste und dann auf einen der markierten Punkte. Setze ihn in die Mitte, dann ist auf allen Seiten Platz.', 'Der Schalter liegt zwischen dem Pluspol und dem Basiswiderstand.', 'Tippe den Transistor im Schaltplan an: Darunter steht, zwischen welchen Werten seine Stromverstärkung liegt. Rechne mit dem kleinsten.']
    },
    {
      titel: 'Alarm bei Drahtbruch',
      schaltung: steckfeld,
      text: '<p>Eine Glastür wird mit einem dünnen Draht überwacht. Reißt er, soll eine Lampe mit 12 V und 3 W leuchten. Im Schaltplan steht für den Draht ein Schalter: Geschlossen ist der Draht heil, offen ist er gerissen.</p>',
      pruefungen: [
        {
          name: 'aufbau', art: 'zustand', text: 'Baue die Schaltung mit einem NPN-Transistor auf. Die Lampe ist dunkel, solange der Schalter geschlossen ist, und leuchtet voll, sobald er öffnet.',
          test: function (z) {
            var e = einziges(z, 'lampe'), s = einziges(z, 'schalter'), auf, zu;
            if (!e || !s || !einziges(z, 'npn') || !werteSind(z, 'quelle', [12]) || e.u !== 12 || !z.ok) return false;
            auf = schalterAuf(z, s, false); zu = schalterAuf(z, s, true);
            return leuchtet(auf, e) && zu.ok && zu.I(e.id) < 1e-3;
          }
        },
        {
          art: 'zahl', text: 'Die Schaltung läuft Tag und Nacht. Bestimme den Strom, den sie bei heilem Draht ständig braucht.', groesse: '{I}', einheit: 'mA', toleranz: 0.03,
          soll: function (z) { var s = einziges(z, 'schalter'), g = quelleMit(z, 12), zu = s && g ? schalterAuf(z, s, true) : null; return zu && zu.ok && zu.I(g.id) > 1e-5 ? zu.I(g.id) * 1000 : 12; }
        },
        {
          art: 'zustand', nach: 'aufbau', text: 'Verringere diesen Strom auf höchstens 5 mA. Wähle dazu einen anderen Transistor, damit die Lampe bei gerissenem Draht auch mit dem schwächsten Exemplar noch voll leuchtet.',
          test: function (z) {
            var e = einziges(z, 'lampe'), s = einziges(z, 'schalter'), q = einziges(z, 'npn'), g = quelleMit(z, 12), auf, zu;
            if (!e || !s || !q || !g || !z.ok) return false;
            auf = schalterAuf(z, s, false); zu = schalterAuf(z, s, true);
            return leuchtet(auf, e) && sicher(auf, q) && zu.ok && zu.I(e.id) < 1e-3 && zu.I(g.id) <= 0.00501;
          }
        },
        {
          art: 'text', text: 'Auch der Not-Halt einer Maschine arbeitet mit einem Kontakt, der im Betrieb geschlossen ist. Erkläre den Vorteil.',
          beispiel: 'Bei Gefahr öffnet der Kontakt und unterbricht den Stromkreis. Reißt die Leitung oder löst sich eine Klemme, geschieht dasselbe: Die Maschine bleibt stehen, und der Fehler fällt sofort auf. Mit einem Kontakt, der bei Gefahr erst schließen muss, würde niemand einen Drahtbruch bemerken. Man nennt das Ruhestromprinzip.'
        }
      ],
      tipps: ['Ein Widerstand vom Pluspol zur Basis schaltet den Transistor ein.', 'Solange der Draht heil ist, soll der Strom an der Basis vorbei zum Minuspol fließen.', 'Tippe den Transistor im Schaltplan an und vergleiche die Typen: Welcher verträgt 250 mA und hat eine große Stromverstärkung?']
    },
    {
      titel: '5 V schalten 24 V an Plus',
      schaltung: steckfeld,
      text: '<p>Eine Lampe mit 24 V und 12 W ist fest mit dem Minuspol verbunden. Ein PNP-Transistor BD140 soll sie an den Pluspol schalten. Gesteuert wird er vom Ausgang eines Mikrocontrollers, der 5 V und höchstens 20 mA liefert. Dafür braucht es einen zweiten Transistor: Ein NPN-Transistor zieht den Basisstrom des PNP-Transistors zum Minuspol.</p>',
      pruefungen: [
        {
          name: 'aufbau', art: 'zustand', text: 'Baue die Schaltung mit einer Quelle für 24 V und einer für 5 V auf. Die Lampe soll voll leuchten. Rechne bei beiden Transistoren mit der kleinsten Stromverstärkung, das ist beim BD139 und beim BD140 der Wert 40.',
          test: function (z) {
            var e = einziges(z, 'lampe'), n = einziges(z, 'npn'), p = einziges(z, 'pnp'), g = quelleMit(z, 24), st = quelleMit(z, 5);
            return !!e && !!g && !!st && z.zahl('quelle') === 2 && !!n && !!p && e.u === 24 && e.p === 12 && B.anMinus(z, e.id, g.id) && leuchtet(z, e) && sicher(z, n) && sicher(z, p) && z.I(st.id) <= 0.0201;
          }
        },
        {
          art: 'zustand', nach: 'aufbau', text: 'Stelle die Quelle für 5 V auf 0 V. Prüfe, ob die Lampe ausgeht.',
          test: function (z) { var e = einziges(z, 'lampe'); return !!e && z.ok && z.zahl('quelle') === 2 && z.alle('quelle').some(function (g) { return g.wert === 0; }) && !!quelleMit(z, 24) && z.I(e.id) < 1e-3; }
        },
        {
          art: 'text', text: 'Erkläre, warum der PNP-Transistor nicht direkt am Mikrocontroller hängen darf.',
          beispiel: 'Der Emitter des PNP-Transistors liegt an 24 V. Er sperrt nur, wenn auch seine Basis fast auf 24 V liegt. Der Mikrocontroller kommt höchstens auf 5 V. Der PNP-Transistor würde also immer leiten. Außerdem lägen über die Basis fast 24 V am Ausgang, das hält ein Mikrocontroller nicht aus.'
        }
      ],
      tipps: [
        'Der Emitter des PNP-Transistors kommt oben an den Pluspol, sein Kollektor an die Lampe.',
        'Der Kollektor des NPN-Transistors kommt über einen Widerstand an die Basis des PNP-Transistors, sein Emitter an den Minuspol.',
        'Beginne bei der Lampe: Sie braucht 0,5 A. Daraus folgt der Basisstrom des BD140, und der fließt durch den Kollektor des NPN-Transistors.',
        'Die Minuspole beider Quellen müssen verbunden sein.'
      ]
    },
    {
      titel: 'Eine feste Spannung für mehr Strom',
      schaltung: steckfeld, werkzeuge: ['leitung', 'widerstand', 'npn', 'zdiode', 'quelle', 'strommesser', 'spannungsmesser', 'entfernen'],
      text: '<p>Eine Z-Diode hält eine Spannung fest, liefert aber nur wenig Strom. Ein NPN-Transistor hilft: Sein Kollektor liegt am Pluspol, die Z-Diode an seiner Basis und das Gerät an seinem Emitter. Das Gerät verhält sich wie ein Widerstand mit 47 Ω.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Baue die Schaltung mit einer Quelle für 12 V, einer Z-Diode für 5,6 V und einem Vorwiderstand auf. Miss die Spannung am Gerät.',
          test: function (z) {
            var d = einziges(z, 'zdiode'), q = einziges(z, 'npn'), r = z.alle('widerstand').filter(function (el) { return el.wert === 47; })[0], g = quelleMit(z, 12);
            return !!d && !!q && !!r && !!g && d.modell === 'BZX55C5V6' && z.kennwert('i', d.id, 'mittel') < -0.001 && B.anMinus(z, r.id, g.id) && z.U(r.id) > 4.6 && z.U(r.id) < 5.2 && z.nahe(z.I(q.id) + z.I(q.id + '.B'), z.I(r.id), 0.02) && z.misstSpannung(r.id);
          }
        },
        {
          art: 'text', text: 'Am Gerät liegen etwa 0,7 V weniger als an der Z-Diode. Erkläre, wo sie geblieben sind.',
          beispiel: 'Die Spannung an der Z-Diode teilt sich auf die Strecke von der Basis zum Emitter und auf das Gerät auf. Zwischen Basis und Emitter liegen etwa 0,7 V, für das Gerät bleiben 4,9 V.'
        },
        {
          art: 'zahl', text: 'Berechne die Leistung, die im Transistor zu Wärme wird.', groesse: '{P_V}', einheit: 'W', soll: 0.74, toleranz: 0.05,
          fehler: [{ wert: 0.51, text: 'Das ist die Leistung des Geräts.' }, { wert: 1.25, text: 'Rechne mit der Spannung zwischen Kollektor und Emitter.' }]
        },
        {
          art: 'text', text: 'Vergleiche diese Schaltung mit einem Schaltnetzteil. Erkläre, warum darin der Transistor viel weniger warm wird.',
          beispiel: 'Hier ist der Transistor ständig halb geöffnet: Es liegt Spannung an ihm, und gleichzeitig fließt Strom. Mehr als die Hälfte der Energie wird zu Wärme. Im Schaltnetzteil wechselt er sehr schnell zwischen ganz gesperrt und ganz durchgeschaltet, dabei ist die Verlustleistung klein.'
        }
      ],
      tipps: ['Der Vorwiderstand liegt zwischen dem Kollektor und der Basis. Durch ihn fließen der Strom der Z-Diode und der kleine Basisstrom.', 'Die Z-Diode liegt in Sperrrichtung: Die Kathode zeigt zur Basis.']
    }
  ];

  SIM.starteModul({
    titel: 'Bipolartransistor',
    niveaus: {
      einsteiger: { werkzeuge: [], schritte: einsteiger },
      fortgeschritten: { werkzeuge: ['strommesser', 'spannungsmesser'], schritte: fortgeschritten },
      profi: { werkzeuge: ['leitung', 'widerstand', 'lampe', 'npn', 'pnp', 'schalter', 'quelle', 'strommesser', 'spannungsmesser', 'entfernen'], schritte: profi }
    }
  });
})();
