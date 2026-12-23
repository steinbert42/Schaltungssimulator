/* Modul Parallelschaltung: Schaltungen, Erklärungen und Aufträge für die drei Niveaustufen.
   Aufbau eines Schritts: siehe js/oberflaeche/auftraege.js */
(function () {
  'use strict';
  var SIM = window.SIM, stufen = SIM.werte.schritte, B = SIM.bausteine;
  var L = B.L, lampe = B.lampe, ohm = B.ohm, steckfeld = B.steckfeld, werteSind = B.werteSind;

  /* Quelle links, S1 oben, dahinter die Zweige nebeneinander.
     o.zweige: Liste { teil, a (Strommesser), s (Schalter), platz, u (Spannungsmesser), index }
     o.ages: Strommesser für den Gesamtstrom, o.uges: Spannungsmesser an der Quelle */
  function parallel(o) {
    var x0 = 20, breit = o.abstand || 11, n = o.zweige.length, xs = o.zweige.map(function (_, k) { return x0 + k * breit; });
    var e = [
      { typ: 'quelle', id: 'G1', a: [3, 9], b: [3, 13], wert: o.u, werte: o.uWerte, imax: o.imax },
      L(3, 9, 3, 4), L(3, 13, 3, 18), L(3, 4, 5, 4),
      { typ: 'schalter', id: 'S1', a: [5, 4], b: [9, 4], zu: !!o.zu }
    ], plaetze = [];
    if (o.ages) e.push(L(9, 4, 10, 4), { typ: 'strommesser', id: o.ages, a: [10, 4], b: [14, 4], groesse: 'I_ges' }, L(14, 4, x0, 4));
    else e.push(L(9, 4, x0, 4));
    e.push(L(3, 18, x0, 18));
    for (var k = 1; k < n; k++) e.push(L(xs[k - 1], 4, xs[k], 4), L(xs[k - 1], 18, xs[k], 18));
    o.zweige.forEach(function (z, nr) {
      var x = xs[nr], i = z.index || nr + 1;
      if (z.a) e.push(L(x, 4, x, 5), { typ: 'strommesser', id: z.a, a: [x, 5], b: [x, 9], groesse: 'I_' + i }, L(x, 9, x, 11));
      else if (z.s) e.push(L(x, 4, x, 5), { typ: 'schalter', id: z.s, a: [x, 9], b: [x, 5], zu: false }, L(x, 9, x, 11));
      else e.push(L(x, 4, x, 11));
      if (z.platz) plaetze.push({ a: [x, 11], b: [x, 15] });
      else e.push(Object.assign({ a: [x, 11], b: [x, 15] }, z.teil));
      e.push(L(x, 15, x, 18));
      if (z.u) e.push({ typ: 'spannungsmesser', id: z.u, a: [x, 11], b: [x, 15], kanal: { art: 'v', wo: nr === n - 1 && n > 1 ? x + 7 : x - 7 }, groesse: 'U_' + i });
    });
    if (o.uges) e.push({ typ: 'spannungsmesser', id: o.uges, a: [3, 9], b: [3, 13], kanal: { art: 'v', wo: 8 }, groesse: 'U_ges' });
    var rechtsMesser = o.zweige[n - 1].u ? 5 : 0;
    return { breite: xs[n - 1] + 6 + rechtsMesser, hoehe: 21, elemente: e, plaetze: plaetze };
  }

  /* Links R3 allein, rechts R1 und R2 parallel, beides an derselben Quelle */
  function ersatzwiderstand() {
    return {
      breite: 37, hoehe: 21,
      elemente: [
        { typ: 'quelle', id: 'G1', a: [3, 9], b: [3, 13], wert: 12 }, L(3, 9, 3, 4), L(3, 13, 3, 18), L(3, 4, 11, 4),
        L(11, 4, 11, 5), { typ: 'strommesser', id: 'P1', a: [11, 5], b: [11, 9] }, L(11, 9, 11, 11),
        Object.assign({ a: [11, 11], b: [11, 15] }, ohm('R3', 300, stufen(20, 300, 10))), L(11, 15, 11, 18),
        L(11, 4, 15, 4), { typ: 'strommesser', id: 'P2', a: [15, 4], b: [19, 4] }, L(19, 4, 22, 4),
        L(22, 4, 22, 11), Object.assign({ a: [22, 11], b: [22, 15] }, ohm('R1', 120)), L(22, 15, 22, 18),
        L(22, 4, 31, 4), L(31, 4, 31, 11), Object.assign({ a: [31, 11], b: [31, 15] }, ohm('R2', 240)), L(31, 15, 31, 18),
        L(3, 18, 11, 18), L(11, 18, 22, 18), L(22, 18, 31, 18)
      ]
    };
  }

  /* -------------------------------------------------------------- Einsteiger */
  var einsteiger = [
    {
      titel: 'Die Schaltung kennenlernen',
      schaltung: function () { return parallel({ u: 12, zweige: [{ teil: lampe('E1', 12, 6) }, { teil: lampe('E2', 12, 6) }] }); },
      text: '<p>Zwei Lampen [[E1]] und [[E2]] sind mit der Spannungsquelle [[G1]] verbunden. Mit dem Schalter [[S1]] schaltest du sie ein.</p>' +
        '<p>Tippe auf die gepunkteten Wörter, dann leuchtet das Bauteil im Schaltplan auf.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Schließe den Schalter: Tippe dazu im Schaltplan auf [[S1]].', test: function (z) { return z.zu('S1'); } },
        {
          art: 'wahl', text: 'Verfolge den Strom vom Pluspol der Quelle bis zum Minuspol. Wie viele verschiedene Wege kann er nehmen?',
          optionen: [
            { text: 'nur einen Weg', antwort: 'Oben hinter [[S1]] kommt ein Abzweig. Wohin führen die Leitungen dort?' },
            { text: 'zwei Wege, durch jede Lampe einen', ok: true, antwort: 'Richtig. Jede Lampe hat ihren eigenen Weg.' },
            { text: 'vier Wege', antwort: 'Fahre die Leitungen mit dem Finger ab. Durch welche Bauteile kommst du dabei?' }
          ]
        }
      ],
      merke: 'In der Parallelschaltung hat jedes Bauteil seinen eigenen Weg vom Pluspol zum Minuspol.'
    },
    {
      titel: 'Eine Lampe fällt aus',
      schaltung: function () { return parallel({ u: 12, zu: true, zweige: [{ teil: lampe('E1', 12, 6) }, { teil: lampe('E2', 12, 6) }] }); },
      text: '<p>In einer Wohnung sind die Lampen parallel angeschlossen. In der Küche geht eine Lampe kaputt.</p>' +
        '<p>So drehst du eine Lampe heraus: Tippe auf die Lampe und dann unter dem Schaltplan auf „Lampe herausdrehen“.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Drehe die Lampe [[E2]] heraus und beobachte [[E1]].', test: function (z) { return !!z.el('E2').raus && !z.el('E1').raus && z.I('E1') > 0.01; } },
        {
          art: 'wahl', text: 'Vergleiche [[E1]] vorher und nachher.',
          optionen: [
            { text: 'E1 leuchtet heller, weil sie jetzt den ganzen Strom bekommt.', antwort: 'Drehe [[E2]] mehrmals ein und heraus und achte nur auf [[E1]].' },
            { text: 'E1 leuchtet genauso hell wie vorher.', ok: true, antwort: 'Richtig. Der Weg durch E1 hat sich nicht verändert.' },
            { text: 'E1 leuchtet nicht mehr.', antwort: 'Ist der Schalter [[S1]] noch geschlossen?' }
          ]
        },
        {
          art: 'text', text: 'Erkläre, warum Steckdosen in einer Wohnung parallel geschaltet sind und nicht in Reihe.',
          beispiel: 'So bekommt jedes Gerät die volle Spannung und lässt sich einzeln ein- und ausschalten. In Reihe würde kein Gerät mehr laufen, sobald eines ausgeschaltet ist.'
        }
      ],
      tipps: ['Was würde in einer Reihenschaltung passieren, wenn du ein Gerät ausschaltest?'],
      merke: 'Fällt in der Parallelschaltung ein Bauteil aus, arbeiten die anderen unverändert weiter.'
    },
    {
      titel: 'Spannung an den Lampen',
      schaltung: function () { return parallel({ u: 6, uWerte: stufen(0, 12, 1), zu: true, uges: 'P1', zweige: [{ teil: lampe('E1', 12, 6), u: 'P2' }, { teil: lampe('E2', 12, 3), u: 'P3' }] }); },
      regler: ['G1'],
      text: '<p>Drei Spannungsmesser sind angeschlossen: [[P1]] an der Quelle, [[P2]] an der Lampe [[E1]] und [[P3]] an der Lampe [[E2]]. Die beiden Lampen sind verschieden.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Verändere die Spannung der Quelle [[G1]] und beobachte die drei Anzeigen.',
          test: function (z, st) { st.spannungen = st.spannungen || {}; st.spannungen[z.wert('G1')] = true; return Object.keys(st.spannungen).length >= 4; }
        },
        {
          art: 'wahl', text: 'Welcher Satz passt zu den drei Anzeigen?',
          optionen: [
            { text: 'Die Spannung der Quelle teilt sich auf die Lampen auf.', antwort: 'So ist es in der Reihenschaltung. Lies hier noch einmal alle drei Werte ab.' },
            { text: 'An jeder Lampe liegt dieselbe Spannung wie an der Quelle.', ok: true },
            { text: 'Die größere Lampe bekommt mehr Spannung.', antwort: 'Vergleiche [[P2]] und [[P3]] bei derselben Einstellung.' }
          ]
        },
        {
          art: 'text', text: 'Erkläre mit dem Schaltplan, warum das so sein muss.',
          beispiel: 'Der obere Anschluss jeder Lampe ist nur über Leitungen mit dem Pluspol verbunden, der untere nur über Leitungen mit dem Minuspol. Deshalb liegt an jeder Lampe die volle Spannung der Quelle.'
        }
      ],
      tipps: ['Verfolge die Leitung vom oberen Anschluss einer Lampe zurück. Wo kommst du an?'],
      merke: 'In der Parallelschaltung liegt an jedem Bauteil dieselbe Spannung: {U_ges} = {U_1} = {U_2}'
    },
    {
      titel: 'Strom vor und hinter dem Abzweig',
      schaltung: function () { return parallel({ u: 12, zu: true, ages: 'P1', zweige: [{ teil: lampe('E1', 12, 6), a: 'P2' }, { teil: lampe('E2', 12, 3), a: 'P3' }] }); },
      text: '<p>Der Strommesser [[P1]] misst den Strom, den die Quelle liefert. [[P2]] und [[P3]] messen die Ströme durch die beiden Lampen.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Drehe erst die eine Lampe heraus und wieder ein, dann die andere. Beobachte dabei [[P1]].',
          test: function (z, st) { var a = !!z.el('E1').raus, b = !!z.el('E2').raus; if (a && !b) st.eine = true; if (b && !a) st.andere = true; return st.eine && st.andere; }
        },
        {
          art: 'zahl', text: 'Beide Lampen leuchten. Nun kommt eine dritte Lampe parallel dazu, die 0,4 A braucht. Berechne, was [[P1]] dann anzeigt.', groesse: '{I_ges}', einheit: 'A', soll: 1.15,
          fehler: [{ wert: 0.75, text: 'Das ist der Strom der beiden ersten Lampen. Die dritte kommt noch dazu.' }, { wert: 0.4, text: 'Das ist nur der Strom der dritten Lampe.' }]
        }
      ],
      tipps: ['Vergleiche die drei Anzeigen, wenn beide Lampen eingedreht sind.', 'Blende die Strompfeile ein. Je dicker der Pfeil, desto größer der Strom.'],
      info: [{ titel: 'A oder mA?', text: 'Kleine Ströme zeigt der Strommesser in Milliampere an. Er schaltet von selbst um. 1000 mA sind 1 A.' }],
      merke: 'Am Abzweig teilt sich der Strom auf. Alle Zweigströme zusammen ergeben den Gesamtstrom: {I_ges} = {I_1} + {I_2}'
    },
    {
      titel: 'Zwei verschiedene Widerstände',
      schaltung: function () { return parallel({ u: 12, zu: true, ages: 'P1', zweige: [{ teil: ohm('R1', 100), a: 'P2' }, { teil: ohm('R2', 100, [50, 100, 150, 200, 300, 400, 500]), a: 'P3' }] }); },
      regler: ['R2'],
      text: '<p>Statt der Lampen sind jetzt zwei Widerstände eingebaut. [[R1]] bleibt bei 100 Ω, [[R2]] kannst du verändern. Die Quelle bleibt bei 12 V.</p>',
      pruefungen: [
        {
          art: 'pfeile', text: 'Vergrößere [[R2]]. Gib an, wie sich die Ströme ändern.',
          zeilen: [
            { text: 'Strom {I_2} durch [[R2]]', soll: 'ab' }, { text: 'Strom {I_1} durch [[R1]]', soll: 'gleich' },
            { text: 'Gesamtstrom {I_ges}', soll: 'ab' }
          ]
        },
        {
          art: 'text', text: 'Erkläre dein Ergebnis für den Strom durch [[R1]].',
          beispiel: 'An R1 liegt immer die volle Spannung der Quelle, und sein Widerstand bleibt gleich. Deshalb bleibt auch der Strom gleich. Was im anderen Zweig passiert, spielt keine Rolle.'
        },
        {
          art: 'wahl', text: 'Durch welchen Widerstand fließt der größere Strom?',
          optionen: [
            { text: 'durch den, der näher an der Quelle liegt', antwort: 'Stelle [[R2]] einmal größer und einmal kleiner als [[R1]] ein.' },
            { text: 'durch den größeren', antwort: 'Stelle [[R2]] auf 500 Ω und vergleiche [[P2]] mit [[P3]].' },
            { text: 'durch den kleineren', ok: true }
          ]
        }
      ],
      merke: 'An beiden Widerständen liegt dieselbe Spannung. Durch den kleineren Widerstand fließt der größere Strom.'
    },
    {
      titel: 'Noch ein Widerstand dazu',
      schaltung: function () { return parallel({ u: 12, zu: true, ages: 'P1', zweige: [{ teil: ohm('R1', 100) }, { teil: ohm('R2', 100), s: 'S2' }] }); },
      text: '<p>Am Anfang ist nur [[R1]] mit der Quelle verbunden. Mit dem Schalter [[S2]] kommt [[R2]] parallel dazu. Beide Widerstände haben 100 Ω, die Quelle liefert 12 V.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Schalte [[S2]] mehrmals ein und aus und beobachte den Gesamtstrom.', test: function (z, st) { if (z.zu('S2')) st.war = true; else if (st.war) st.wieder = true; return st.wieder; } },
        {
          art: 'zahl', text: 'Schließe [[S2]]. Berechne den Gesamtwiderstand aus der Spannung und dem Gesamtstrom.', groesse: '{R_ges}', einheit: 'Ω', soll: 50,
          fehler: [{ wert: 200, text: 'Das wäre der Wert in Reihe. Rechne hier mit den Messwerten.' }, { wert: 100, text: 'Das ist der Wert mit nur einem Widerstand. Ist [[S2]] geschlossen?' }], falsch: 'Teile die Spannung durch den Gesamtstrom in Ampere.'
        },
        {
          art: 'text', text: 'Vergleiche den Gesamtwiderstand mit den beiden einzelnen Widerständen. Erkläre, wie das sein kann.',
          beispiel: 'Der Gesamtwiderstand ist mit 50 Ω kleiner als jeder einzelne. Der zweite Widerstand öffnet einen zusätzlichen Weg. Bei gleicher Spannung fließt insgesamt mehr Strom. Für die Quelle wirkt die Schaltung deshalb wie ein kleinerer Widerstand.'
        }
      ],
      tipps: ['Stell dir einen Supermarkt vor, in dem eine zweite Kasse öffnet.'],
      merke: 'Der Gesamtwiderstand einer Parallelschaltung ist kleiner als der kleinste einzelne Widerstand.'
    },
    {
      titel: 'Stimmt das?',
      schaltung: function () { return parallel({ u: 12, zu: true, ages: 'P1', zweige: [{ teil: ohm('R1', 100, [50, 100, 200, 300, 400, 500]), a: 'P2' }, { teil: ohm('R2', 200, [50, 100, 200, 300, 400, 500]), a: 'P3' }] }); },
      regler: ['G1', 'R1', 'R2'],
      anzeige: { strom: true },
      text: '<p>Entscheide bei jeder Aussage. Die Schaltung hilft dir beim Prüfen.</p>',
      pruefungen: [
        {
          art: 'stimmt', text: 'Aussagen zur Parallelschaltung',
          aussagen: [
            { text: 'Der Gesamtstrom ist so groß wie der größte Zweigstrom.', soll: false, antwort: 'Die Zweigströme addieren sich. Der Gesamtstrom ist größer als jeder einzelne.' },
            { text: 'Verdoppelst du die Spannung der Quelle, verdoppeln sich alle Ströme.', soll: true, antwort: 'An jedem Widerstand liegt dann die doppelte Spannung.' },
            { text: 'Zwei Widerstände mit je 200 Ω parallel ergeben zusammen 400 Ω.', soll: false, antwort: 'Zusammen sind es 100 Ω. 400 Ω ergeben sie in Reihe.' },
            { text: 'Mit jedem weiteren Widerstand, der parallel dazukommt, muss die Quelle mehr Strom liefern.', soll: true, antwort: 'Jeder neue Zweig nimmt zusätzlichen Strom auf.' }
          ]
        }
      ]
    }
  ];

  /* --------------------------------------------------------- Fortgeschritten */
  var fortgeschritten = [
    {
      titel: 'Ströme messen',
      schaltung: function () { return parallel({ u: 12, zu: true, zweige: [{ teil: ohm('R1', 100) }, { teil: ohm('R2', 200) }] }); },
      fest: true, werkzeuge: ['strommesser'],
      text: '<p>In der Schaltung fehlen die Messgeräte. Der Strommesser wird an der Stelle eingebaut, an der du den Strom wissen willst.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Miss den Strom durch [[R1]] und den Strom durch [[R2]].', test: function (z) { return !z.strommesserParallel() && z.misstStrom('R1') && z.misstStrom('R2') && z.I('G1') > 1e-3; } },
        { art: 'zustand', text: 'Miss zusätzlich den Gesamtstrom.', test: function (z) { return !z.strommesserParallel() && z.misstStrom('G1') && z.misstStrom('R1') && z.misstStrom('R2') && z.I('G1') > 1e-3; } },
        {
          art: 'zahl', text: 'Ein dritter Widerstand mit 400 Ω soll parallel dazukommen. Berechne den Strom durch diesen Widerstand.', groesse: '{I_3}', einheit: 'mA', soll: 30,
          fehler: [{ wert: 210, text: 'Das ist der neue Gesamtstrom. Gesucht ist nur der Strom im dritten Zweig.' }]
        }
      ],
      tipps: ['Hinter dem Abzweig fließt nur noch der Strom eines Zweigs. Vor dem Abzweig fließt der gesamte Strom.'],
      merke: 'Vor dem Abzweig misst du den Gesamtstrom, dahinter den Strom eines Zweigs.'
    },
    {
      titel: 'Was du in echt nie machen darfst',
      schaltung: function () { return parallel({ u: 12, zu: true, zweige: [{ teil: ohm('R1', 100) }, { teil: ohm('R2', 200) }] }); },
      fest: true, werkzeuge: ['strommesser', 'spannungsmesser'],
      text: '<p>Hier darfst du einen Fehler machen, der im Labor gefährlich ist: Du schließt den Strommesser so an, wie man einen Spannungsmesser anschließt.</p>',
      pruefungen: [
        { name: 'kurzschluss', art: 'zustand', text: 'Schließe einen Strommesser an die beiden Enden von [[R1]] an und lies die Meldung unter dem Schaltplan.', test: function (z) { return z.status === 'kurzschluss' && z.strommesserParallel(); } },
        {
          art: 'text', text: 'Erkläre, warum dabei so viel Strom fließt.',
          beispiel: 'Ein Strommesser hat fast keinen Widerstand, damit er den Strom nicht verändert. Parallel zu R1 verbindet er Plus und Minus der Quelle fast direkt. Der Strom wird nicht mehr begrenzt.'
        },
        { nach: 'kurzschluss', art: 'zustand', text: 'Entferne den Strommesser und miss die Spannung an [[R1]] richtig.', test: function (z) { return z.ok && z.zahl('strommesser') === 0 && z.misstSpannung('R1'); } },
        {
          art: 'text', text: 'Ein Spannungsmesser liegt genauso parallel, ohne dass etwas passiert. Schließe daraus auf seinen Widerstand.',
          beispiel: 'Durch den Spannungsmesser fließt fast kein Strom. Sein Widerstand muss also sehr groß sein. Bei Digitalmultimetern sind es meist 10 MΩ.'
        }
      ],
      merke: 'Strommesser: sehr kleiner Widerstand, immer in Reihe. Spannungsmesser: sehr großer Widerstand, immer parallel.'
    },
    {
      titel: 'Ein Netzteil auslasten',
      schaltung: function () { return parallel({ u: 24, zu: true, imax: 2, ages: 'P1', abstand: 9, zweige: [{ teil: ohm('R1', 48) }, { teil: ohm('R2', 24) }, { platz: true }] }); },
      fest: true, werkzeuge: ['widerstand'], neueWerte: [12, 24, 36, 48, 60, 72, 96, 120], neuerWert: 120,
      text: '<p>Das Netzteil [[G1]] in einem Schaltschrank liefert 24 V und höchstens 2 A. Zwei Heizwiderstände sind schon angeschlossen: [[R1]] mit 48 Ω und [[R2]] mit 24 Ω. Ein dritter soll dazukommen.</p>',
      pruefungen: [
        { art: 'zahl', text: 'Berechne, wie viel Strom für den dritten Widerstand übrig bleibt.', groesse: '{I_3}', einheit: 'A', soll: 0.5, fehler: [{ wert: 1.5, text: 'So viel Strom brauchen [[R1]] und [[R2]] schon.' }, { wert: 2, text: 'Einen Teil davon brauchen [[R1]] und [[R2]].' }] },
        { name: 'rechnung', art: 'zahl', text: 'Berechne den kleinsten Widerstand, der noch erlaubt ist.', groesse: '{R_3}', einheit: 'Ω', soll: 48, fehler: [{ wert: 12, text: 'Das passt zum Höchststrom von 2 A. Übrig ist aber nur ein Teil davon.' }] },
        { nach: 'rechnung', art: 'zustand', text: 'Setze ihn in den freien Platz ein und prüfe mit [[P1]], ob das Netzteil voll ausgelastet ist.', test: function (z) { return z.ok && z.zahl('widerstand') === 3 && z.nahe(z.I('G1'), 2, 0.005); } },
        {
          art: 'text', text: 'Stelle den dritten Widerstand noch eine Stufe kleiner und beobachte. Erkläre, warum ein kleinerer Widerstand das Netzteil stärker belastet.',
          beispiel: 'An jedem Widerstand liegen 24 V. Je kleiner der Widerstand, desto größer ist sein Strom. Dieser Strom kommt zu den anderen Zweigströmen dazu. Zusammen sind es mehr als 2 A, das Netzteil schaltet ab.'
        }
      ],
      merke: 'Der Gesamtstrom aller parallelen Verbraucher darf nicht größer sein als der Höchststrom der Quelle.'
    },
    {
      titel: 'Einer statt zwei',
      schaltung: ersatzwiderstand,
      fest: ['G1', 'R1', 'R2'], regler: ['R3'], werkzeuge: [],
      text: '<p>[[P2]] misst den Strom durch [[R1]] und [[R2]] zusammen. [[P1]] misst den Strom durch [[R3]] allein. Der Widerstand [[R3]] soll genauso viel Strom aufnehmen wie die beiden anderen zusammen.</p>',
      pruefungen: [
        {
          name: 'rechnung', art: 'zahl', text: 'Berechne zuerst den Wert für [[R3]]. [[R1]] hat 120 Ω, [[R2]] hat 240 Ω.', groesse: '{R_3}', einheit: 'Ω', soll: 80,
          fehler: [{ wert: 360, text: 'Das wäre der Wert in Reihe.' }, { wert: 180, text: 'Das ist der Mittelwert. Der Ersatzwiderstand muss kleiner sein als der kleinste Widerstand.' }]
        },
        { nach: 'rechnung', art: 'zustand', text: 'Stelle [[R3]] ein und vergleiche die beiden Strommesser.', test: function (z) { return z.nahe(z.I('P1'), z.I('P2'), 0.005); } },
        { art: 'zahl', text: 'Drei Widerstände mit je 300 Ω liegen parallel. Gib den Ersatzwiderstand an.', groesse: '{R_ges}', einheit: 'Ω', soll: 100, fehler: [{ wert: 900, text: 'Das wäre der Wert in Reihe.' }] }
      ],
      tipps: ['Berechne den Strom durch [[R1]] und den Strom durch [[R2]]. Welcher Widerstand nimmt an 12 V beides zusammen auf?', 'Die Formel für den Ersatzwiderstand steht im Tabellenbuch.'],
      merke: 'Der Ersatzwiderstand nimmt bei gleicher Spannung genauso viel Strom auf wie alle Widerstände zusammen.'
    },
    {
      titel: 'Eine Lampe bleibt dunkel',
      schaltung: function () {
        return B.versteckeFehler(parallel({ u: 12, zu: true, abstand: 9, zweige: [{ teil: lampe('E1', 12, 6) }, { teil: lampe('E2', 12, 6) }, { teil: lampe('E3', 12, 6) }] }),
          [['E1', 'offen'], ['E2', 'offen'], ['E3', 'offen']]);
      },
      fest: true, lampenFest: true, werkzeuge: ['spannungsmesser', 'strommesser'],
      text: '<p>Drei gleiche Lampen liegen parallel an 12 V. Eine bleibt dunkel.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Miss die Spannung an der dunklen Lampe.', test: function (z) { return z.alle('lampe').some(function (el) { return el.defekt && z.misstSpannung(el.id); }); } },
        {
          art: 'wahl', text: 'Was folgt aus dieser Messung?',
          optionen: [
            { text: 'Bei der Lampe kommt keine Spannung an.', antwort: 'Lies den Spannungsmesser noch einmal ab.' },
            { text: 'Die Leitung bis zur Lampe ist in Ordnung, der Fehler sitzt in der Lampe.', ok: true },
            { text: 'Die Lampe hat einen Kurzschluss.', antwort: 'Dann hätte die Quelle abgeschaltet, und alle Lampen wären dunkel.' }
          ]
        },
        {
          art: 'text', text: 'In einer Reihenschaltung findest du eine durchgebrannte Lampe, indem du nur Spannungen vergleichst. Erkläre, warum das hier nicht geht.',
          beispiel: 'In der Parallelschaltung liegt an jeder Lampe die volle Spannung, egal ob sie heil ist. In der Reihenschaltung liegt die volle Spannung nur an der Unterbrechung. Hier muss man den Strom im Zweig messen oder die Lampe prüfen.'
        }
      ],
      merke: 'Spannung allein sagt nicht, ob ein Verbraucher in Ordnung ist. Erst der Strom zeigt, ob er arbeitet.'
    }
  ];

  /* ------------------------------------------------------------------- Profi */
  var profi = [
    {
      titel: 'Eine Parallelschaltung aufbauen',
      schaltung: steckfeld,
      text: '<p>Wähle ein Bauteil aus der Leiste und tippe auf einen freien Platz. Leitungen kannst du auch mit dem Finger oder mit gedrückter Maustaste ziehen. Den Wert stellst du unter dem Schaltplan ein.</p>',
      pruefungen: [
        {
          name: 'aufbau', art: 'zustand', text: 'Baue eine Parallelschaltung aus zwei Widerständen mit 100 Ω und 220 Ω an 12 V auf. Ein Schalter soll beide gemeinsam schalten.',
          test: function (z) { return werteSind(z, 'quelle', [12]) && werteSind(z, 'widerstand', [100, 220]) && z.zahl('schalter') === 1 && z.zahl('lampe') === 0 && z.alleParallel(['widerstand']) && z.alleInReihe(['quelle', 'schalter']); }
        },
        {
          nach: 'aufbau', art: 'zustand', text: 'Miss gleichzeitig den Gesamtstrom und die beiden Zweigströme.',
          test: function (z) { var r = z.alle('widerstand'), g = z.alle('quelle')[0]; return !!g && !z.strommesserParallel() && z.misstStrom(g.id) && z.I(g.id) > 1e-3 && r.length === 2 && r.every(function (el) { return z.misstStrom(el.id); }); }
        },
        { art: 'zahl', text: 'Berechne aus deinen Messwerten den Gesamtwiderstand.', groesse: '{R_ges}', einheit: 'Ω', soll: 68.75, toleranz: 0.02, fehler: [{ wert: 320, text: 'Das wäre der Wert in Reihe.' }] }
      ],
      tipps: ['Lass in jedem Zweig einen Platz als Leitung frei. Dort setzt du später den Strommesser ein.', 'Orange Kreise zeigen Enden, an denen noch nichts angeschlossen ist.']
    },
    {
      titel: 'Ein Widerstand nach Maß',
      schaltung: steckfeld,
      text: '<p>Du brauchst einen Widerstand von 60 Ω. Die Abweichung darf höchstens 5 % betragen. In der Kiste liegen nur Widerstände der Reihe E12 ab 100 Ω.</p>',
      pruefungen: [
        { art: 'zahl', text: 'Berechne den Gesamtstrom, den du bei 12 V messen musst.', groesse: '{I_ges}', einheit: 'mA', soll: 200 },
        {
          art: 'zustand', text: 'Schalte genau drei Widerstände parallel an 12 V und miss den Gesamtstrom.',
          test: function (z) {
            var g = z.alle('quelle')[0], r = z.alle('widerstand');
            return werteSind(z, 'quelle', [12]) && r.length === 3 && z.zahl('lampe') === 0 && z.alleParallel(['quelle', 'widerstand']) && r.every(function (el) { return el.wert >= 100; }) && z.misstStrom(g.id) && z.nahe(12 / z.I(g.id), 60, 0.05);
          }
        },
        {
          art: 'text', text: 'Erkläre, wie die Schaltung reagiert, wenn einer der drei Widerstände durchbrennt.',
          beispiel: 'Der Strom in diesem Zweig fällt weg, die anderen beiden bleiben gleich. Der Gesamtstrom wird kleiner, der Gesamtwiderstand größer als 60 Ω.'
        }
      ]
    },
    {
      titel: 'Reihe und parallel gemischt',
      schaltung: steckfeld,
      text: '<p>{R_1} liegt in Reihe zu einer Parallelschaltung aus {R_2} und {R_3}. Die Quelle liefert 12 V.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Baue die Schaltung so auf, dass an {R_1} die Hälfte der Spannung liegt (Abweichung höchstens 3 %). Alle drei Widerstände müssen verschieden sein. Prüfe mit einem Spannungsmesser.',
          test: function (z) {
            var r = z.alle('widerstand'), g = z.alle('quelle')[0];
            if (!werteSind(z, 'quelle', [12]) || r.length !== 3 || z.zahl('lampe') || r[0].wert === r[1].wert || r[0].wert === r[2].wert || r[1].wert === r[2].wert) return false;
            return [[0, 1, 2], [1, 0, 2], [2, 0, 1]].some(function (p) {
              var allein = r[p[0]].id;
              return z.reihe([allein, g.id]) && z.parallel([r[p[1]].id, r[p[2]].id]) && z.misstSpannung(allein) && z.nahe(z.U(allein), 6, 0.03);
            });
          }
        },
        {
          art: 'text', text: 'Beschreibe, wie sich die Spannung an {R_1} ändert, wenn du {R_3} entfernst. Begründe deine Antwort.',
          beispiel: 'Ohne R3 wird der Widerstand der Parallelgruppe größer, und der Strom sinkt. Durch R1 fließt weniger Strom, deshalb liegt an R1 weniger als die Hälfte der Spannung.'
        }
      ],
      tipps: ['Welchen Wert muss die Parallelgruppe im Vergleich zu {R_1} haben?']
    },
    {
      titel: 'Warum das Licht kurz dunkler wird',
      schaltung: steckfeld,
      text: '<p>Läuft in der Werkstatt eine große Maschine an, wird das Licht oft kurz dunkler. Das kannst du nachbauen: Ein Widerstand mit 2,2 Ω steht für die lange Zuleitung, eine Lampe mit 12 V und 6 W für das Licht und ein Widerstand mit 10 Ω für die Maschine.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Baue die Schaltung mit einer Quelle von 12 V auf. Die Maschine liegt parallel zur Lampe und hat einen eigenen Schalter.',
          test: function (z) {
            var l = z.alle('lampe'), g = z.alle('quelle')[0], r = z.alle('widerstand'), s = z.alle('schalter');
            if (!werteSind(z, 'quelle', [12]) || !werteSind(z, 'widerstand', [2.2, 10]) || l.length !== 1 || l[0].u !== 12 || l[0].p !== 6) return false;
            var leitung = r.filter(function (el) { return el.wert < 5; })[0], maschine = r.filter(function (el) { return el.wert > 5; })[0];
            return z.reihe([leitung.id, g.id]) && s.some(function (el) { return z.reihe([el.id, maschine.id]) && !z.reihe([el.id, g.id]) && z.zu(el.id); }) && z.parallel([maschine.id, l[0].id]) && z.I(g.id) > 0.1;
          }
        },
        {
          art: 'text', text: 'Schalte die Maschine ein und aus und beobachte die Lampe. Erkläre die Änderung mit Strom und Spannung.',
          beispiel: 'Mit der Maschine fließt mehr Strom durch die Zuleitung. An ihrem Widerstand fällt mehr Spannung ab. Für Lampe und Maschine bleibt weniger Spannung übrig, die Lampe wird dunkler.'
        },
        {
          art: 'text', text: 'Schlage zwei Maßnahmen vor, damit das Licht nicht mehr dunkler wird.',
          beispiel: 'Eine Zuleitung mit größerem Querschnitt verlegen, dann ist ihr Widerstand kleiner. Oder das Licht über eine eigene Leitung versorgen.'
        }
      ],
      tipps: ['Der Auftrag gilt als erfüllt, sobald der Schalter der Maschine geschlossen ist.', 'Miss den Strom in der Zuleitung und die Spannung an der Lampe, einmal mit und einmal ohne Maschine.']
    }
  ];

  SIM.starteModul({
    titel: 'Parallelschaltung',
    niveaus: {
      einsteiger: { werkzeuge: [], schritte: einsteiger },
      fortgeschritten: { werkzeuge: ['strommesser', 'spannungsmesser'], schritte: fortgeschritten },
      profi: { werkzeuge: ['leitung', 'widerstand', 'lampe', 'schalter', 'quelle', 'strommesser', 'spannungsmesser', 'entfernen'], schritte: profi }
    }
  });
})();
