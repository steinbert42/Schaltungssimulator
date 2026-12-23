/* Modul Reihenschaltung: Schaltungen, Erklärungen und Aufträge für die drei Niveaustufen.
   Aufbau eines Schritts: siehe js/oberflaeche/auftraege.js */
(function () {
  'use strict';
  var SIM = window.SIM, stufen = SIM.werte.schritte, B = SIM.bausteine;
  var L = B.L, lampe = B.lampe, ohm = B.ohm, steckfeld = B.steckfeld, istDefekt = B.istDefekt, werteSind = B.werteSind;

  /* Rahmen: Quelle links, S1 und zwei Verbraucher oben, rechts und unten Leitung.
     o.v1, o.v2: Verbraucher, o.rechts: drittes Bauteil rechts oder 'platz',
     o.a1, o.a2: Strommesser oben und unten, o.u1, o.u2, o.uges: Spannungsmesser */
  function reihe(o) {
    var e = [
      { typ: 'quelle', id: 'G1', a: [3, 9], b: [3, 13], wert: o.u, werte: o.uWerte },
      L(3, 9, 3, 5), L(3, 13, 3, 17), L(3, 5, 5, 5),
      { typ: 'schalter', id: 'S1', a: [5, 5], b: [9, 5], zu: !!o.zu },
      Object.assign({ a: [16, 5], b: [20, 5] }, o.v1),
      Object.assign({ a: [24, 5], b: [28, 5] }, o.v2),
      L(20, 5, 24, 5), L(28, 5, 31, 5)
    ], plaetze = [];
    if (o.a1) e.push(L(9, 5, 10, 5), { typ: 'strommesser', id: o.a1, a: [10, 5], b: [14, 5], groesse: o.a2 ? 'I_1' : 'I' }, L(14, 5, 16, 5));
    else e.push(L(9, 5, 16, 5));
    if (o.a2) e.push(L(31, 17, 20, 17), { typ: 'strommesser', id: o.a2, a: [20, 17], b: [16, 17], groesse: 'I_2' }, L(16, 17, 3, 17));
    else e.push(L(31, 17, 3, 17));
    if (o.rechts) {
      e.push(L(31, 5, 31, 9), L(31, 13, 31, 17));
      if (o.rechts === 'platz') plaetze.push({ a: [31, 9], b: [31, 13] });
      else e.push(Object.assign({ a: [31, 9], b: [31, 13] }, o.rechts));
    } else e.push(L(31, 5, 31, 17));
    if (o.u1) e.push({ typ: 'spannungsmesser', id: o.u1, a: [16, 5], b: [20, 5], kanal: { art: 'h', wo: 10 }, groesse: 'U_1' });
    if (o.u2) e.push({ typ: 'spannungsmesser', id: o.u2, a: [24, 5], b: [28, 5], kanal: { art: 'h', wo: 10 }, groesse: 'U_2' });
    if (o.uges) e.push({ typ: 'spannungsmesser', id: o.uges, a: [3, 9], b: [3, 13], kanal: { art: 'v', wo: 8 }, groesse: 'U_ges' });
    return { breite: o.rechts ? 37 : 34, hoehe: 20, elemente: e.concat(o.dazu || []), plaetze: plaetze };
  }

  /* Fehlersuche: Bauteile oben nebeneinander, eines davon hat den versteckten Fehler (offen oder schluss).
     Unter jedem Bauteil ist Platz für einen Spannungsmesser. */
  function mitFehler(u, teile, fehler) {
    var x = 34 - 7 * teile.length;
    var e = [
      { typ: 'quelle', id: 'G1', a: [3, 9], b: [3, 13], wert: u }, L(3, 9, 3, 5), L(3, 13, 3, 17), L(3, 5, x, 5),
      L(34, 5, 34, 17), L(34, 17, 20, 17), { typ: 'schalter', id: 'S1', a: [16, 17], b: [20, 17], zu: true }, L(16, 17, 3, 17)
    ];
    teile.forEach(function (t) {
      e.push(Object.assign({ a: [x, 5], b: [x + 4, 5] }, t), L(x + 4, 5, x + 7, 5));
      x += 7;
    });
    return B.versteckeFehler({ breite: 37, hoehe: 20, elemente: e }, teile.map(function (t) { return [t.id, fehler]; }));
  }
  var KETTE = ['E1', 'E2', 'E3', 'E4'];
  function lichterkette() { return mitFehler(24, KETTE.map(function (id) { return lampe(id, 6, 3); }), 'offen'); }
  /* Der versteckte Fehler wandert zu einem anderen Bauteil */
  function versetze(ids, fehler) { return B.versetze(ids.map(function (id) { return [id, fehler]; })); }

  /* -------------------------------------------------------------- Einsteiger */
  var einsteiger = [
    {
      titel: 'Die Schaltung kennenlernen',
      schaltung: function () { return reihe({ u: 12, v1: lampe('E1', 12, 6), v2: lampe('E2', 12, 6) }); },
      text: '<p>Zwei Lampen [[E1]] und [[E2]] sind mit der Spannungsquelle [[G1]] verbunden. Mit dem Schalter [[S1]] schaltest du sie ein.</p>' +
        '<p>Tippe auf die gepunkteten Wörter, dann leuchtet das Bauteil im Schaltplan auf.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Schließe den Schalter: Tippe dazu im Schaltplan auf [[S1]].', test: function (z) { return z.zu('S1'); } },
        {
          art: 'wahl', text: 'Verfolge den Strom vom Pluspol der Quelle bis zum Minuspol. Wie viele verschiedene Wege kann er nehmen?',
          optionen: [
            { text: 'nur einen Weg', ok: true, antwort: 'Richtig. Er muss durch jedes Bauteil hindurch.' },
            { text: 'zwei Wege, durch jede Lampe einen', antwort: 'Folge der Leitung hinter [[E1]]. Wohin führt sie?' },
            { text: 'drei Wege', antwort: 'Fahre die Leitung mit dem Finger ab. Gibt es irgendwo einen Abzweig?' }
          ]
        }
      ],
      merke: 'In der Reihenschaltung liegen alle Bauteile hintereinander. Es gibt nur einen Weg für den Strom.'
    },
    {
      titel: 'Strom vor und hinter den Lampen',
      schaltung: function () { return reihe({ u: 12, uWerte: stufen(0, 24, 1), zu: true, a1: 'P1', a2: 'P2', v1: lampe('E1', 12, 6), v2: lampe('E2', 12, 6) }); },
      regler: ['G1'],
      text: '<p>Der Strommesser [[P1]] misst den Strom vor den Lampen, [[P2]] misst ihn hinter den Lampen. Die Anzeigen stehen im Messfenster.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Verändere die Spannung der Quelle [[G1]] und beobachte beide Strommesser.',
          test: function (z, st) { st.spannungen = st.spannungen || {}; st.spannungen[z.wert('G1')] = true; return Object.keys(st.spannungen).length >= 4; }
        },
        {
          art: 'wahl', text: 'Vergleiche die beiden Anzeigen. Der Strom hinter den Lampen ist …',
          optionen: [
            { text: 'kleiner als davor', antwort: 'Lies [[P1]] und [[P2]] noch einmal bei derselben Spannung ab.' },
            { text: 'genauso groß wie davor', ok: true, antwort: 'Richtig. Das gilt bei jeder Spannung.' },
            { text: 'größer als davor', antwort: 'Lies [[P1]] und [[P2]] noch einmal bei derselben Spannung ab.' }
          ]
        },
        {
          art: 'text', text: 'Erkläre dein Ergebnis: Was geschieht mit dem Strom in den Lampen?',
          beispiel: 'Es gibt nur einen Weg ohne Abzweig. Was vorne in die Lampen hineinfließt, muss hinten wieder herausfließen. Der Strom kann unterwegs nicht verschwinden.'
        }
      ],
      tipps: ['Denk an einen Wasserschlauch ohne Loch: Wie viel Wasser kommt hinten heraus?'],
      info: [{ titel: 'A oder mA?', text: 'Kleine Ströme zeigt der Strommesser in Milliampere an. Er schaltet von selbst um. 1000 mA sind 1 A.' }],
      merke: 'In der Reihenschaltung ist der Strom an jeder Stelle gleich groß.'
    },
    {
      titel: 'Eine Lampe fällt aus',
      schaltung: function () { return reihe({ u: 24, zu: true, a1: 'P1', a2: 'P2', v1: lampe('E1', 12, 6), v2: lampe('E2', 12, 6) }); },
      text: '<p>In einer alten Lichterkette sind alle Lampen in Reihe geschaltet. Eine Lampe sitzt nicht mehr richtig in der Fassung.</p>' +
        '<p>So drehst du eine Lampe heraus: Tippe auf die Lampe und dann unter dem Schaltplan auf „Lampe herausdrehen“.</p>',
      pruefungen: [
        { name: 'zuerst', art: 'zustand', text: 'Drehe die Lampe [[E2]] heraus. Beobachte [[E1]] und die beiden Strommesser.', test: function (z) { return !!z.el('E2').raus && !z.el('E1').raus; } },
        {
          art: 'wahl', text: 'Welche Erklärung passt zu deiner Beobachtung?',
          optionen: [
            { text: 'Der Strom fließt noch bis zur Lücke und bleibt dort stehen.', antwort: 'Dann müsste [[P1]] vor der Lücke noch einen Strom anzeigen.' },
            { text: 'Der einzige Weg ist unterbrochen. Deshalb fließt nirgends mehr Strom.', ok: true, antwort: 'Richtig. Auch vor der Lücke fließt kein Strom.' },
            { text: 'Die Quelle liefert keine Spannung mehr.', antwort: 'An der Quelle hat sich nichts geändert. Schau, was mit dem Weg des Stroms passiert ist.' }
          ]
        },
        { nach: 'zuerst', art: 'zustand', text: 'Prüfe, ob die Reihenfolge eine Rolle spielt: Drehe [[E2]] wieder ein und dafür [[E1]] heraus.', test: function (z) { return !!z.el('E1').raus && !z.el('E2').raus; } }
      ],
      merke: 'Eine einzige Unterbrechung schaltet die ganze Reihenschaltung ab. An welcher Stelle sie sitzt, spielt keine Rolle.'
    },
    {
      titel: 'Spannung an den Lampen',
      schaltung: function () { return reihe({ u: 6, uWerte: stufen(0, 20, 1), zu: true, u1: 'P1', u2: 'P2', uges: 'P3', v1: lampe('E1', 12, 6), v2: lampe('E2', 12, 6) }); },
      regler: ['G1'],
      text: '<p>Drei Spannungsmesser sind angeschlossen: [[P1]] an der ersten Lampe, [[P2]] an der zweiten und [[P3]] an der Quelle. Die beiden Lampen sind gleich.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Stelle [[G1]] zuerst auf 10 V und dann auf 20 V. Beobachte alle drei Anzeigen.',
          test: function (z, st) { if (z.wert('G1') === 10) st.bei10 = true; if (z.wert('G1') === 20) st.bei20 = true; return st.bei10 && st.bei20; }
        },
        {
          art: 'zahl', text: 'Die Quelle geht hier nur bis 20 V. Berechne, was [[P1]] bei 28 V anzeigen würde.', groesse: '{U_1}', einheit: 'V', soll: 14, toleranz: 0.005,
          fehler: [{ wert: 28, text: 'Das ist die Spannung der Quelle. Wie teilt sie sich auf die beiden Lampen auf?' }, { wert: 56, text: 'So viel Spannung liefert die Quelle nicht.' }]
        },
        {
          art: 'zahl', text: 'Auf jeder Lampe steht 12 V. Gib an, welche Spannung die Quelle haben muss, damit beide so hell leuchten, wie sie sollen.', groesse: '{U_ges}', einheit: 'V', soll: 24, toleranz: 0.005,
          fehler: [{ wert: 12, text: 'Dann bekommt jede Lampe nur 6 V.' }]
        }
      ],
      merke: 'Die Spannung der Quelle teilt sich auf. Alle Teilspannungen zusammen ergeben die Gesamtspannung: {U_ges} = {U_1} + {U_2}'
    },
    {
      titel: 'Zwei verschiedene Widerstände',
      schaltung: function () { return reihe({ u: 12, zu: true, a1: 'P1', u1: 'P2', u2: 'P3', v1: ohm('R1', 100), v2: ohm('R2', 100, [20, 50, 100, 150, 200, 300, 400, 500]) }); },
      regler: ['R2'],
      text: '<p>Statt der Lampen sind jetzt zwei Widerstände eingebaut. [[R1]] bleibt bei 100 Ω, [[R2]] kannst du verändern. Die Quelle bleibt bei 12 V.</p>',
      pruefungen: [
        {
          art: 'pfeile', text: 'Vergrößere [[R2]]. Gib an, wie sich die Größen ändern.',
          zeilen: [
            { text: 'Strom {I}', soll: 'ab' }, { text: 'Spannung {U_2} an [[R2]]', soll: 'auf' },
            { text: 'Spannung {U_1} an [[R1]]', soll: 'ab' }, { text: 'beide Spannungen zusammen', soll: 'gleich' }
          ]
        },
        {
          art: 'wahl', text: 'An welchem Widerstand liegt die größere Spannung?',
          optionen: [
            { text: 'an dem, der zuerst kommt', antwort: 'Stelle [[R2]] einmal größer und einmal kleiner als [[R1]] ein.' },
            { text: 'am größeren Widerstand', ok: true },
            { text: 'am kleineren Widerstand', antwort: 'Stelle [[R2]] auf 500 Ω und vergleiche [[P2]] mit [[P3]].' }
          ]
        },
        {
          art: 'text', text: 'Erkläre dein Ergebnis für die Spannung an [[R1]]. Beginne mit dem Strom.',
          beispiel: 'Mit dem größeren Widerstand R2 wird der Strom in der ganzen Reihe kleiner. Durch R1 fließt also auch weniger Strom. Deshalb liegt an R1 weniger Spannung.'
        }
      ],
      tipps: ['Schau zuerst auf den Strom. Durch welche Bauteile fließt er?', 'Am selben Widerstand gilt: weniger Strom, weniger Spannung.'],
      merke: 'Durch beide Widerstände fließt derselbe Strom. Am größeren Widerstand liegt die größere Spannung.'
    },
    {
      titel: 'Ein Widerstand für alle',
      schaltung: function () { return reihe({ u: 12, zu: true, a1: 'P1', uges: 'P2', v1: ohm('R1', 100), v2: ohm('R2', 200, [100, 200, 300, 400, 500]) }); },
      regler: ['R2'],
      text: '<p>Die Quelle merkt nicht, dass zwei Widerstände eingebaut sind. Für sie wirkt die Reihe wie ein einziger Widerstand: der Gesamtwiderstand {R_ges}.</p>',
      pruefungen: [
        {
          art: 'zahl', text: '[[R1]] hat 100 Ω, [[R2]] hat 200 Ω. Berechne {R_ges} aus den Messwerten von [[P2]] und [[P1]].', groesse: '{R_ges}', einheit: 'Ω', soll: 300,
          falsch: 'Das passt nicht. Teile die Gesamtspannung durch den Strom.'
        },
        {
          art: 'zahl', text: 'Stelle [[R2]] auf 500 Ω. Lies neu ab und berechne {R_ges} noch einmal.', groesse: '{R_ges}', einheit: 'Ω', soll: 600,
          fehler: [{ wert: 300, text: 'Das war der Wert mit 200 Ω. Hast du [[R2]] schon verstellt?' }], falsch: 'Das passt nicht. Teile die Gesamtspannung durch den Strom.'
        },
        {
          art: 'zahl', text: 'In einem Gerät liegen 220 Ω, 330 Ω und 450 Ω in Reihe. Gib den Gesamtwiderstand an.', groesse: '{R_ges}', einheit: 'Ω', soll: 1000, toleranz: 0.001,
          falsch: 'Vergleiche deine beiden Ergebnisse von oben mit den Werten der einzelnen Widerstände.'
        }
      ],
      tipps: ['1000 mA sind 1 A. Rechne den Strom zuerst in Ampere um.'],
      merke: 'In der Reihenschaltung addieren sich die Widerstände: {R_ges} = {R_1} + {R_2}'
    },
    {
      titel: 'Stimmt das?',
      schaltung: function () { return reihe({ u: 12, zu: true, a1: 'P1', u1: 'P2', u2: 'P3', uges: 'P4', v1: ohm('R1', 100, [50, 100, 200, 300, 400, 500]), v2: ohm('R2', 200, [50, 100, 200, 300, 400, 500]) }); },
      regler: ['G1', 'R1', 'R2'],
      anzeige: { strom: true },
      text: '<p>Entscheide bei jeder Aussage. Die Schaltung hilft dir beim Prüfen.</p>',
      pruefungen: [
        {
          art: 'stimmt', text: 'Aussagen zur Reihenschaltung',
          aussagen: [
            { text: 'Verdoppelst du die Spannung der Quelle, verdoppelt sich auch der Strom.', soll: true, antwort: 'Der Gesamtwiderstand bleibt gleich. Deshalb wächst der Strom mit der Spannung.' },
            { text: 'Vertauschst du [[R1]] und [[R2]], ändert sich der Strom.', soll: false, antwort: 'Der Gesamtwiderstand bleibt gleich, egal in welcher Reihenfolge die Widerstände liegen.' },
            { text: 'Ein dritter Widerstand in der Reihe macht den Strom größer.', soll: false, antwort: 'Der Gesamtwiderstand wird größer, der Strom wird kleiner.' },
            { text: 'Ist [[R2]] viel größer als [[R1]], liegt fast die ganze Spannung an [[R2]].', soll: true, antwort: 'Am größeren Widerstand liegt die größere Spannung.' }
          ]
        }
      ]
    }
  ];

  /* --------------------------------------------------------- Fortgeschritten */
  var fortgeschritten = [
    {
      titel: 'Den Strom messen',
      schaltung: function () { return reihe({ u: 12, v1: ohm('R1', 100), v2: ohm('R2', 200) }); },
      fest: true, werkzeuge: ['strommesser'],
      text: '<p>In der Schaltung fehlen die Messgeräte. Den Strommesser findest du über dem Schaltplan.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Schließe [[S1]] und miss den Strom, den die Quelle [[G1]] liefert.', test: function (z) { return z.misstStrom('G1') && z.I('G1') > 1e-3; } },
        {
          art: 'zustand', text: 'Miss den Strom gleichzeitig vor und hinter den beiden Widerständen.',
          test: function (z) {
            if (!(z.I('G1') > 1e-3)) return false;
            var g = z.erg.ideal('G1'), m = z.alle('strommesser').filter(function (el) { return z.reihe([el.id, 'G1']); });
            return [0, 1].every(function (seite) { return m.some(function (el) { return z.erg.ideal(el.id)[0] === g[seite]; }); });
          }
        },
        { art: 'zahl', text: 'Berechne aus Spannung und Strom den Gesamtwiderstand der Schaltung.', groesse: '{R_ges}', einheit: 'Ω', soll: 300, falsch: 'Teile die Spannung der Quelle durch den Strom in Ampere.' }
      ],
      tipps: ['Der Strommesser zeigt nur, was durch ihn hindurchfließt. Er muss also in die Leitung.', 'Ein zweiter Strommesser gehört in die untere Leitung.'],
      info: [{
        titel: 'Den Strom mit einem echten Multimeter messen',
        text: 'Schalte zuerst die Spannung ab und trenne die Leitung auf. Die schwarze Messleitung kommt in die Buchse COM, die rote in die Buchse mA oder 10 A. Stelle den Drehschalter auf Gleichstrom und baue das Multimeter in die Leitung ein. Erst dann schaltest du wieder ein.'
      }],
      merke: 'Der Strommesser liegt in Reihe. Der Strom ist überall in der Reihenschaltung gleich groß.'
    },
    {
      titel: 'Spannungen messen',
      schaltung: function () { return reihe({ u: 12, zu: true, v1: ohm('R1', 100), v2: ohm('R2', 200) }); },
      fest: true, werkzeuge: ['spannungsmesser'],
      text: '<p>Ein Spannungsmesser hat zwei Messspitzen. Du setzt sie an den beiden Punkten an, zwischen denen du messen willst.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Miss die Spannung an [[R1]] und die Spannung an [[R2]].', test: function (z) { return z.misstSpannung('R1') && z.misstSpannung('R2'); } },
        { art: 'zustand', text: 'Miss mit einem weiteren Spannungsmesser die Spannung an beiden Widerständen zusammen.', test: function (z) { return z.misstSpannung('G1'); } },
        {
          art: 'zahl', text: 'Eine andere Reihenschaltung hat 100 Ω und 300 Ω und liegt an 24 V. Berechne die Spannung am größeren Widerstand.', groesse: '{U_2}', einheit: 'V', soll: 18,
          fehler: [{ wert: 6, text: 'Das ist die Spannung am kleineren Widerstand.' }, { wert: 16, text: 'Hier ist das Verhältnis 1 zu 3, nicht 1 zu 2.' }, { wert: 12, text: 'Die Spannung teilt sich nur bei gleichen Widerständen in zwei Hälften.' }]
        }
      ],
      tipps: ['Vergleiche im Schaltplan: Wie oft passt [[R1]] in [[R2]]? Wie oft passt die eine Spannung in die andere?', 'Von 400 Ω gehören 300 Ω zum größeren Widerstand. Welcher Teil von 24 V ist das?'],
      info: [{
        titel: 'Die Spannung mit einem echten Multimeter messen',
        text: 'Die schwarze Messleitung kommt in die Buchse COM, die rote in die Buchse V. Stelle den Drehschalter auf Gleichspannung. Setze die Messspitzen an zwei Punkten an. Die Schaltung bleibt dabei, wie sie ist.'
      }],
      merke: 'Die Spannungen verhalten sich wie die Widerstände: Am dreifachen Widerstand liegt die dreifache Spannung.'
    },
    {
      titel: 'Fehler im Messaufbau',
      schaltung: function () {
        return reihe({
          u: 12, zu: true, v1: ohm('R1', 100), v2: ohm('R2', 200),
          dazu: [{ typ: 'strommesser', id: 'P1', a: [24, 5], b: [28, 5], kanal: { art: 'h', wo: 10 }, eigen: true }]
        });
      },
      fest: true, hinweise: false,
      text: '<p>Nach der Rechnung müssen in dieser Schaltung 40 mA fließen. Der Strommesser [[P1]] zeigt dreimal so viel an. Alle Bauteile sind in Ordnung, beim Messen ist ein Fehler passiert.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Finde den Fehler und miss den Strom richtig.', test: function (z) { return !z.strommesserParallel() && z.misstStrom('R1') && z.nahe(z.I('R1'), 0.04, 0.01) && z.nahe(z.I('R2'), 0.04, 0.01); } },
        {
          art: 'text', text: 'Erkläre, warum mit dem falsch angeschlossenen Strommesser zu viel Strom geflossen ist.',
          beispiel: 'Der Strommesser lag parallel zu R2. Er hat fast keinen Widerstand, deshalb floss der Strom an R2 vorbei. Übrig blieb nur R1 mit 100 Ω. Ein Drittel des Widerstands ergibt den dreifachen Strom.'
        }
      ],
      tipps: ['Miss die Spannung an [[R2]]. Was fällt dir auf?', 'Verfolge den Strom hinter [[R1]]. Welchen Weg nimmt er?'],
      merke: 'Ein Strommesser gehört in Reihe. Parallel geschaltet überbrückt er das Bauteil und verändert die ganze Schaltung.'
    },
    {
      titel: 'Die dunkle Lichterkette',
      schaltung: lichterkette,
      fest: true, lampenFest: true, werkzeuge: ['spannungsmesser'],
      text: '<p>Vier gleiche Lampen liegen in Reihe an 24 V. Der Schalter [[S1]] ist geschlossen, trotzdem bleibt alles dunkel. Eine Lampe ist durchgebrannt.</p>' +
        '<p>Finde sie mit dem Spannungsmesser, ohne eine Lampe herauszudrehen.</p>',
      pruefungen: [
        {
          art: 'wahl', text: 'Welche Lampe ist durchgebrannt?', nachFehler: versetze(KETTE, 'offen'),
          richtig: 'Richtig. Das hast du ohne Ausbauen gefunden.', falsch: 'Diese Lampe war in Ordnung. Der Fehler sitzt jetzt an einer anderen Stelle, miss noch einmal.',
          optionen: KETTE.map(function (id) { return { text: id, ok: istDefekt(id) }; })
        },
        {
          art: 'text', text: 'Beschreibe, wie sich die Messung an der durchgebrannten Lampe von den anderen unterscheidet. Erkläre, woran das liegt.',
          beispiel: 'An der durchgebrannten Lampe liegen 24 V, an den anderen 0 V. Es fließt kein Strom, deshalb fällt an den heilen Lampen keine Spannung ab. Die ganze Spannung liegt an der Stelle, an der der Stromkreis unterbrochen ist.'
        },
        {
          art: 'text', text: 'Eine Lichterkette mit 230 V ist eingesteckt, eine Lampe fehlt. Erkläre, warum du nicht in die leere Fassung fassen darfst.',
          beispiel: 'An der leeren Fassung liegt die volle Netzspannung von 230 V, auch wenn alle Lampen dunkel sind. Wer hineinfasst, schließt den Stromkreis mit dem eigenen Körper. Das ist lebensgefährlich.'
        }
      ],
      tipps: ['Miss die Spannung an jeder Lampe einzeln und vergleiche.'],
      merke: 'In der Reihenschaltung liegt an einer Unterbrechung die gesamte Spannung.'
    },
    {
      titel: 'Den Strom halbieren',
      schaltung: function () { return reihe({ u: 12, zu: true, a1: 'P1', v1: ohm('R1', 100), v2: ohm('R2', 200), rechts: 'platz' }); },
      fest: true, werkzeuge: ['widerstand'], neueWerte: [100, 150, 200, 250, 300, 350, 400, 500, 600],
      text: '<p>Mit [[R1]] und [[R2]] allein fließen 40 mA. Ein dritter Widerstand {R_3} soll den Strom auf die Hälfte senken. Für ihn ist rechts ein Platz frei.</p>',
      pruefungen: [
        {
          name: 'rechnung', art: 'zahl', text: 'Berechne zuerst den Wert von {R_3}.', groesse: '{R_3}', einheit: 'Ω', soll: 300,
          fehler: [{ wert: 600, text: 'Das ist der neue Gesamtwiderstand. [[R1]] und [[R2]] sind schon eingebaut.' }, { wert: 150, text: 'Für den halben Strom muss der Gesamtwiderstand größer werden. Um wie viel?' }],
          falsch: 'Überlege zuerst, wie groß der neue Gesamtwiderstand sein muss.'
        },
        { nach: 'rechnung', art: 'zustand', text: 'Tippe auf den freien Platz, stelle deinen Wert ein und prüfe den Strom.', test: function (z) { return z.zahl('widerstand') === 3 && z.nahe(z.I('G1'), 0.02, 0.01); } }
      ],
      tipps: ['Halber Strom bei gleicher Spannung: Wie muss sich der Gesamtwiderstand ändern?'],
      merke: 'Bei gleicher Spannung gilt: doppelter Gesamtwiderstand, halber Strom.'
    },
    {
      titel: 'Eine 6-V-Lampe an 24 V',
      schaltung: function () { return reihe({ u: 24, v1: ohm('R1', 100, stufen(10, 100, 2)), v2: lampe('E1', 6, 3) }); },
      fest: ['G1'], regler: ['R1'], werkzeuge: ['strommesser', 'spannungsmesser'],
      text: '<p>In einem Schaltschrank gibt es nur 24 V. Eine Lampe [[E1]] für 6 V und 3 W soll daran leuchten. Der Widerstand [[R1]] übernimmt den Rest der Spannung.</p>',
      pruefungen: [
        { art: 'zahl', text: 'Berechne den Strom, den die Lampe bei 6 V und 3 W braucht.', groesse: '{I}', einheit: 'A', soll: 0.5, fehler: [{ wert: 2, text: 'Prüfe, was durch was geteilt wird.' }, { wert: 18, text: 'Leistung ist Spannung mal Strom.' }] },
        { art: 'zahl', text: 'Berechne die Spannung, die an [[R1]] liegen muss.', groesse: '{U_R1}', einheit: 'V', soll: 18, fehler: [{ wert: 24, text: 'Einen Teil der 24 V braucht die Lampe.' }] },
        { name: 'rechnung', art: 'zahl', text: 'Berechne den Wert von [[R1]].', groesse: '{R_1}', einheit: 'Ω', soll: 36, fehler: [{ wert: 48, text: 'An [[R1]] liegen nicht die ganzen 24 V.' }, { wert: 12, text: 'Das ist der Widerstand der Lampe.' }] },
        { nach: 'rechnung', art: 'zustand', text: 'Stelle [[R1]] ein, schließe [[S1]] und prüfe mit einem Spannungsmesser, ob die Lampe 6 V bekommt.', test: function (z) { return z.misstSpannung('E1') && z.nahe(z.U('E1'), 6, 0.02); } },
        {
          art: 'text', text: 'Vergleiche die Leistung in [[R1]] mit der Leistung der Lampe. Beurteile, ob diese Lösung sinnvoll ist.',
          beispiel: 'In R1 werden 18 V · 0,5 A = 9 W umgesetzt, in der Lampe nur 3 W. Drei Viertel der Leistung heizen nur den Schaltschrank. Besser ist eine Lampe für 24 V.'
        }
      ],
      merke: 'Ein Vorwiderstand übernimmt die Spannung, die das Bauteil nicht verträgt. Dabei entsteht Wärme.'
    }
  ];

  /* ------------------------------------------------------------------- Profi */
  var profi = [
    {
      titel: 'Eine Reihenschaltung aufbauen',
      schaltung: steckfeld,
      text: '<p>Wähle ein Bauteil aus der Leiste und tippe auf einen freien Platz. Leitungen kannst du auch mit dem Finger oder mit gedrückter Maustaste ziehen. Den Wert stellst du unter dem Schaltplan ein.</p>',
      pruefungen: [
        {
          name: 'aufbau', art: 'zustand', text: 'Baue eine Reihenschaltung aus einer Spannungsquelle mit 12 V, einem Schalter und zwei Widerständen mit 100 Ω und 220 Ω auf.',
          test: function (z) { return werteSind(z, 'quelle', [12]) && werteSind(z, 'widerstand', [100, 220]) && z.zahl('schalter') === 1 && z.zahl('lampe') === 0 && z.alleInReihe(['quelle', 'widerstand', 'schalter']); }
        },
        {
          nach: 'aufbau', art: 'zustand', text: 'Schließe den Schalter. Miss gleichzeitig den Strom und die Spannung an beiden Widerständen.',
          test: function (z) { var r = z.alle('widerstand'); return r.length === 2 && z.misstStrom(r[0].id) && z.I(r[0].id) > 1e-3 && r.every(function (el) { return z.misstSpannung(el.id); }); }
        },
        {
          art: 'zahl', text: 'Die Quelle wird auf 30 V gestellt. Berechne die Spannung am Widerstand mit 220 Ω, bevor du es ausprobierst.', groesse: '{U_2}', einheit: 'V', soll: 20.625, toleranz: 0.015,
          fehler: [{ wert: 9.375, text: 'Das ist die Spannung am kleineren Widerstand.' }, { wert: 8.25, text: 'Das ist die Spannung bei 12 V.' }]
        }
      ],
      tipps: ['Bilde einen Ring und lass eine Stelle als Leitung frei. Dort setzt du später den Strommesser ein.', 'Orange Kreise zeigen Enden, an denen noch nichts angeschlossen ist.']
    },
    {
      titel: 'Ein Strom nach Maß',
      schaltung: steckfeld,
      text: '<p>An einer Quelle mit 24 V sollen 50 mA fließen. Die Abweichung darf höchstens 5 % betragen. Du hast nur Widerstände der Reihe E12 ab 100 Ω.</p>',
      pruefungen: [
        { art: 'zahl', text: 'Berechne den nötigen Gesamtwiderstand.', groesse: '{R_ges}', einheit: 'Ω', soll: 480 },
        {
          art: 'zustand', text: 'Baue die Schaltung mit genau drei Widerständen in Reihe auf und miss den Strom.',
          test: function (z) {
            var r = z.alle('widerstand');
            return werteSind(z, 'quelle', [24]) && r.length === 3 && z.zahl('lampe') === 0 && z.alleInReihe(['quelle', 'widerstand']) &&
              r.every(function (el) { return el.wert >= 100; }) && z.misstStrom(r[0].id) && z.nahe(z.I(r[0].id), 0.05, 0.05);
          }
        },
        {
          art: 'text', text: 'Die Widerstände vertragen jeweils 0,25 W. Prüfe durch eine Rechnung, ob du sie so einsetzen darfst.',
          beispiel: 'Zusammen setzen die Widerstände 24 V · 0,05 A = 1,2 W um. Drei Widerstände mit 0,25 W vertragen zusammen nur 0,75 W. Mindestens einer wird also überlastet, man braucht Widerstände mit größerer Belastbarkeit.'
        }
      ],
      tipps: ['Rechne zuerst die Leistung der ganzen Schaltung aus.']
    },
    {
      titel: 'Eine überraschende Messung',
      schaltung: steckfeld,
      text: '<p>Zwei Widerstände mit je 10 MΩ liegen in Reihe an 12 V.</p>',
      pruefungen: [
        { art: 'zahl', text: 'Berechne die Spannung an einem der beiden Widerstände.', groesse: '{U_1}', einheit: 'V', soll: 6 },
        {
          art: 'zustand', text: 'Baue die Schaltung auf und miss die Spannung an nur einem Widerstand.',
          test: function (z) {
            var r = z.alle('widerstand');
            return werteSind(z, 'quelle', [12]) && werteSind(z, 'widerstand', [1e7, 1e7]) && z.alleInReihe(['quelle', 'widerstand']) && z.zahl('spannungsmesser') === 1 && r.some(function (el) { return z.misstSpannung(el.id) && z.U(el.id) > 1; });
          }
        },
        {
          art: 'text', text: 'Rechnung und Messung passen nicht zusammen. Erkläre die Abweichung.',
          beispiel: 'Der Spannungsmesser hat selbst einen Widerstand von 10 MΩ und liegt parallel zum gemessenen Widerstand. Beide zusammen haben nur 5 MΩ. Von den 12 V fallen dort deshalb nur 4 V ab. Das Messgerät verändert die Schaltung.'
        },
        {
          art: 'wahl', text: 'Bei welchen Widerständen kannst du dem Messwert trotzdem trauen?',
          optionen: [
            { text: 'Sie sind viel größer als der Widerstand des Messgeräts.', antwort: 'Dann wird die Abweichung noch größer. Probiere es mit kleineren Werten.' },
            { text: 'Sie sind viel kleiner als der Widerstand des Messgeräts.', ok: true, antwort: 'Richtig. Dann fließt durch das Messgerät fast kein Strom.' },
            { text: 'Beide sind genau gleich groß.', antwort: 'Hier sind sie gleich groß, und trotzdem stimmt der Messwert nicht.' }
          ]
        }
      ],
      tipps: ['Auch der Spannungsmesser hat einen Widerstand. Sein Wert steht in der Profi-Ansicht.', 'Zeichne den Spannungsmesser als Widerstand in den Schaltplan ein.']
    },
    {
      titel: 'Fehlersuche mit wenigen Messungen',
      schaltung: function () { return mitFehler(12, [ohm('R1', 100), ohm('R2', 100), ohm('R3', 100)], 'schluss'); },
      fest: true, werkzeuge: ['strommesser', 'spannungsmesser'], hinweise: false,
      text: '<p>Drei Widerstände mit je 100 Ω liegen in Reihe an 12 V. Einer von ihnen ist defekt. Welcher Fehler vorliegt, ist nicht bekannt.</p>',
      pruefungen: [
        {
          art: 'wahl', text: 'Miss Strom und Spannungen. Welcher Fehler liegt vor?',
          optionen: [
            { text: 'Ein Widerstand ist unterbrochen.', antwort: 'Dann dürfte gar kein Strom fließen.' },
            { text: 'Ein Widerstand hat einen Kurzschluss.', ok: true, antwort: 'Richtig. Der Strom ist mit 60 mA größer als die erwarteten 40 mA.' },
            { text: 'Die Quelle liefert zu wenig Spannung.', antwort: 'Miss die Spannung an der Quelle.' }
          ]
        },
        {
          art: 'wahl', text: 'Welcher Widerstand ist defekt?', nachFehler: versetze(['R1', 'R2', 'R3'], 'schluss'), falsch: 'Dieser Widerstand war in Ordnung. Der Fehler sitzt jetzt an einer anderen Stelle, miss noch einmal.',
          optionen: ['R1', 'R2', 'R3'].map(function (id) { return { text: id, ok: istDefekt(id) }; })
        },
        {
          art: 'text', text: 'Beschreibe, wie sich in einer Reihenschaltung eine Unterbrechung und ein Kurzschluss im Bauteil bei der Messung unterscheiden.',
          beispiel: 'Unterbrechung: Es fließt kein Strom, am defekten Bauteil liegt die ganze Spannung. Kurzschluss im Bauteil: Es fließt zu viel Strom, am defekten Bauteil liegen 0 V.'
        }
      ],
      tipps: ['Berechne zuerst, welcher Strom fließen müsste.']
    }
  ];

  SIM.starteModul({
    titel: 'Reihenschaltung',
    niveaus: {
      einsteiger: { werkzeuge: [], schritte: einsteiger },
      fortgeschritten: { werkzeuge: ['strommesser', 'spannungsmesser'], schritte: fortgeschritten },
      profi: { werkzeuge: ['leitung', 'widerstand', 'lampe', 'schalter', 'quelle', 'strommesser', 'spannungsmesser', 'entfernen'], schritte: profi }
    }
  });
})();
