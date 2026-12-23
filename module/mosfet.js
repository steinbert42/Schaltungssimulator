/* Modul MOSFET als Leistungsschalter: Schalten mit Gleichspannung, Verluste, Pulsweitenmodulation (PWM),
   Aufträge für die drei Niveaustufen. Aufbau eines Schritts: siehe js/oberflaeche/auftraege.js
   In den Prüfungen steht 'Q1' für Drain – Source (U_DS, I_D) und 'Q1.G' für Gate – Source (U_GS). */
(function () {
  'use strict';
  var SIM = window.SIM, stufen = SIM.werte.schritte, B = SIM.bausteine;
  var lampe = B.lampe, ohm = B.ohm, plan = B.plan, strang = B.strang, transistor = B.transistor, steckfeld = B.steckfeld;

  function schalter(id, zu) { return { typ: 'schalter', id: id, zu: zu, um: true }; }
  function kanal(id, a, b, name) { return { typ: 'oszi', id: id, a: a, b: b, groesse: name }; }

  /* Grundschaltung: Die Lampe E1 und der MOSFET Q1 liegen im Laststromkreis, das Gate hängt über den Schalter S1 am Pluspol.
     o.g1: Spannung der Quelle, o.s: S1 zu (true) oder offen (false), o.g2: statt S1 eine eigene Quelle für das Gate,
     o.vor: Widerstand vor dem Gate, o.quer: Widerstand oder Schalter zwischen Gate und Source, o.last: Lampe,
     o.q: Angaben zum MOSFET, o.a: Strommesser P1 (Gate) und P2 (Lampe), o.id: nur der Strommesser für die Lampe mit diesem
     Kennzeichen, o.uds: Kennzeichen des Spannungsmessers zwischen Drain und Source */
  function grund(o) {
    var p = plan(39, 23), gate = [];
    strang(p, [3, 4], [3, 21], [[10, 14, { typ: 'quelle', id: 'G1', wert: o.g1 || 12 }]]);
    strang(p, [3, 4], [27, 4], o.a || o.id ? [[17, 21, { typ: 'strommesser', id: o.id || 'P2', groesse: 'I_D' }]] : []);
    strang(p, [3, 21], [27, 21]);
    if (o.g2) strang(p, [9, 15], [9, 21], [[16, 20, Object.assign({ typ: 'quelle', id: 'G2' }, o.g2)]]);
    else strang(p, [11, 4], [11, 15], [[6, 10, schalter('S1', o.s)]]);
    if (o.vor) gate.push([12, 16, o.vor]);
    if (o.a) gate.push([19, 23, { typ: 'strommesser', id: 'P1', groesse: 'I_G' }]);
    strang(p, [o.g2 ? 9 : 11, 15], [23, 15], gate);
    if (o.quer) strang(p, [18, 15], [18, 21], [[16, 20, o.quer]]);
    strang(p, [27, 4], [27, 12], [[5, 9, o.last || lampe('E1', 12, 3)]]);
    p.elemente.push(transistor('nmos', 'Q1', 27, 15, o.q));
    strang(p, [27, 18], [27, 21]);
    if (o.uds) p.elemente.push({ typ: 'spannungsmesser', id: o.uds, a: [27, 10], b: [27, 18], kanal: { art: 'v', wo: 33 }, groesse: 'U_DS' });
    return p;
  }

  /* Die PWM-Quelle G2 steuert das Gate, das Oszilloskop zeigt die Spannung am Gate und an der Lampe */
  function dimmer(tastgrad) {
    var p = grund({ g2: { typ: 'pwm', wert: tastgrad, u: 5, f: 100 } });
    p.elemente.push(kanal('CH1', [14, 15], [14, 21], 'u_GS'), kanal('CH2', [27, 5], [27, 9], 'u_E1'));
    return p;
  }

  /* Links ein Bipolartransistor, rechts ein MOSFET, beide sind eingeschaltet */
  function vergleich() {
    var p = plan(41, 23);
    strang(p, [3, 4], [3, 21], [[10, 14, { typ: 'quelle', id: 'G1', wert: 12 }]]);
    strang(p, [3, 4], [30, 4]);
    strang(p, [3, 21], [30, 21]);
    strang(p, [8, 4], [8, 15], [[6, 10, ohm('R1', 47)]]);
    strang(p, [8, 15], [12, 15]);
    strang(p, [16, 4], [16, 12], [[5, 9, lampe('E1', 12, 36)]]);
    p.elemente.push(transistor('npn', 'Q1', 16, 15, { modell: '2N3055' }));
    strang(p, [16, 18], [16, 21]);
    strang(p, [22, 4], [22, 15]);
    strang(p, [22, 15], [26, 15]);
    strang(p, [30, 4], [30, 12], [[5, 9, lampe('E2', 12, 36)]]);
    p.elemente.push(transistor('nmos', 'Q2', 30, 15));
    strang(p, [30, 18], [30, 21]);
    return p;
  }

  /* -------------------------------------------------------------- Einsteiger */
  var einsteiger = [
    {
      titel: 'Schalten ohne Steuerstrom',
      schaltung: function () { return grund({ s: false, quer: ohm('R1', 10000), a: true }); },
      anzeige: { strom: true },
      text: '<p>[[Q1]] ist ein MOSFET, eine andere Art von Transistor. Seine Anschlüsse heißen Drain (D), Gate (G) und Source (S). Der Schalter [[S1]] legt das Gate an den Pluspol.</p>',
      pruefungen: [
        { art: 'zustand', text: 'Schließe [[S1]]. Vergleiche den Strom in das Gate ([[P1]]) mit dem Strom durch die Lampe ([[P2]]).', test: function (z) { return z.I('E1') > 0.1; } },
        {
          art: 'wahl', text: 'Was braucht der MOSFET, um eingeschaltet zu bleiben?',
          optionen: [
            { text: 'einen kleinen Strom in das Gate', antwort: 'Lies [[P1]] ab, während die Lampe leuchtet. Der Strom aus [[S1]] fließt durch [[R1]].' },
            { text: 'eine Spannung zwischen Gate und Source, aber keinen Strom', ok: true },
            { text: 'weder Strom noch Spannung', antwort: 'Öffne [[S1]] und beobachte die Lampe.' }
          ]
        },
        {
          art: 'zahl', text: 'Eine Last braucht 5 A. Geschaltet wird sie mit einem Bipolartransistor, der die Stromverstärkung 50 hat. Berechne den Strom, der dauernd in seine Basis fließen muss.', groesse: '{I_B}', einheit: 'mA', soll: 100, toleranz: 0.01,
          antwort: 'Richtig. So viel Strom liefern die meisten Steuerungen nicht. Ein MOSFET kommt ohne dauernden Steuerstrom aus.',
          fehler: [{ wert: 0.1, text: 'Die Ziffern stimmen. 0,1 A sind 100 mA.' }, { wert: 250000, text: 'Der Strom in die Basis ist kleiner als der geschaltete Strom.' }, { wert: 250, text: 'Der Strom in die Basis ist kleiner als der geschaltete Strom.' }]
        }
      ],
      info: [{ titel: 'Das Schaltzeichen', text: 'Der Strich am Gate berührt die drei kurzen Striche nicht. Das zeigt: Das Gate ist vom übrigen Transistor isoliert, deshalb fließt dort kein Strom. Der Pfeil unterscheidet N-Kanal und P-Kanal. Zeigt er nach innen, ist es ein N-Kanal-MOSFET.' }],
      merke: 'Einen MOSFET steuert die Spannung zwischen Gate und Source. Solange er eingeschaltet ist, fließt kein Strom in das Gate.'
    },
    {
      titel: 'Die Lampe geht nicht aus',
      schaltung: function () { return grund({ s: false, vor: ohm('R1', 1000), quer: schalter('S2', false) }); },
      hinweise: false,
      text: '<p>In dieser Schaltung gibt es zwei Schalter. [[S1]] verbindet das Gate mit dem Pluspol, [[S2]] verbindet es mit Source.</p>',
      pruefungen: [
        {
          name: 'beobachtung', art: 'zustand', text: 'Schließe [[S1]] und öffne ihn wieder. Beobachte die Lampe.',
          test: function (z, st) { if (z.zu('S1') && z.I('E1') > 0.1) st.an = true; return st.an && !z.zu('S1') && !z.zu('S2'); }
        },
        {
          art: 'wahl', text: 'Warum leuchtet die Lampe weiter?',
          optionen: [
            { text: 'Der Glühfaden ist noch heiß.', antwort: 'Dann würde sie langsam dunkler. Warte einen Moment.' },
            { text: 'Über den offenen Schalter fließt noch ein kleiner Strom.', antwort: 'Ein offener Schalter unterbricht den Stromkreis.' },
            { text: 'Das Gate ist noch geladen.', ok: true, antwort: 'Richtig. Das Gate ist isoliert. Seine Ladung kann nirgends abfließen, wie bei einem geladenen Kondensator.' }
          ]
        },
        { art: 'zustand', nach: 'beobachtung', text: 'Schalte die Lampe aus.', test: function (z) { return z.I('E1') < 1e-3; } },
        {
          art: 'text', text: 'Ein MOSFET schaltet einen Lüfter. Im Betrieb bricht das Kabel zum Gate ab. Beschreibe, was geschehen kann, und schlage eine Abhilfe vor.',
          beispiel: 'Das Gate behält seine Ladung, der Lüfter läuft einfach weiter und lässt sich nicht mehr abschalten. Abhilfe: Ein Widerstand zwischen Gate und Source. Über ihn fließt die Ladung ab, und der MOSFET sperrt von selbst.'
        }
      ],
      merke: 'Das Gate speichert Ladung wie ein kleiner Kondensator. Ein Widerstand zwischen Gate und Source (zum Beispiel 10 kΩ) entlädt es, damit der MOSFET sicher sperrt.'
    },
    {
      titel: 'Die Schwellenspannung',
      schaltung: function () { return grund({ g2: { wert: 0, werte: stufen(0, 5, 0.25) }, a: true, uds: 'P3', q: { modell: 'BS170' } }); },
      regler: ['G2'],
      kennlinie: { x: { id: 'Q1.G', groesse: 'u', name: 'U_GS', einheit: 'V', max: 5, teil: 1 }, y: { id: 'Q1', groesse: 'i', name: 'I_D', einheit: 'mA', max: 300, teil: 50 } },
      text: '<p>Die Quelle [[G2]] liefert eine einstellbare Spannung an das Gate. Im Datenblatt dieses MOSFET steht eine Schwellenspannung von etwa 2 V.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Erhöhe die Spannung am Gate von 0 V bis 5 V und beobachte, wie die Messkurve wächst.',
          test: function (z) { return z.wert('G2') === 5 && z.kurve.zahlPunkte(0, 1.9) >= 3 && z.kurve.zahlPunkte(2.1, 5) >= 6; }
        },
        {
          art: 'wahl', text: 'Eine Steuerung liefert 2,5 V. Lässt sich die Lampe damit einschalten?',
          optionen: [
            { text: 'Ja, denn 2,5 V liegen über der Schwellenspannung.', antwort: 'Stelle [[G2]] auf 2,5 V und beobachte die Lampe.' },
            { text: 'Nein, der MOSFET sperrt dann noch vollständig.', antwort: 'Stelle [[G2]] auf 2,5 V und lies [[P2]] ab.' },
            { text: 'Nein, der MOSFET leitet dann erst ein wenig.', ok: true, antwort: 'Richtig. An der Schwellenspannung fängt er gerade erst an zu leiten.' }
          ]
        },
        {
          art: 'pfeile', text: 'Erhöhe die Spannung am Gate von 2,5 V auf 4 V. Gib an, was sich ändert.',
          zeilen: [{ text: 'Strom durch die Lampe ([[P2]])', soll: 'auf' }, { text: 'Spannung am MOSFET ([[P3]])', soll: 'ab' }, { text: 'Strom in das Gate ([[P1]])', soll: 'gleich' }]
        },
        {
          art: 'text', text: 'Bei 3 V am Gate wird der MOSFET wärmer als bei 5 V, obwohl die Lampe schwächer leuchtet. Erkläre das mit den Messwerten.',
          beispiel: 'Bei 3 V ist der MOSFET nur ein Stück weit geöffnet. An ihm liegen etwa 9,5 V, und es fließen 51 mA, das sind rund 0,5 W. Bei 5 V fließt zwar viermal so viel Strom, aber an ihm liegen nur noch etwa 1,5 V. Spannung mal Strom ergibt dann rund 0,3 W.'
        }
      ],
      merke: 'Ein MOSFET fängt erst an zu leiten, wenn {U_GS} über der Schwellenspannung liegt. Ganz eingeschaltet ist er bei einer deutlich größeren Spannung.'
    },
    {
      titel: 'Fast wie eine Leitung',
      schaltung: function () { return grund({ s: true, quer: ohm('R1', 10000), id: 'P1', uds: 'P2', last: lampe('E1', 12, 60) }); },
      text: '<p>Jetzt schaltet der MOSFET einen Scheinwerfer mit 60 W. Eingeschaltet verhält sich die Strecke zwischen Drain und Source wie ein sehr kleiner Widerstand.</p>',
      pruefungen: [
        {
          art: 'zahl', text: 'Berechne diesen Widerstand aus den Messwerten.', groesse: '{R_DS}', einheit: 'mΩ', soll: 22, toleranz: 0.07,
          fehler: [{ wert: 0.022, text: 'Die Ziffern stimmen. 0,001 Ω sind 1 mΩ.' }, { wert: 2400, text: 'Das ist der Widerstand der Lampe.' }],
          falsch: 'Das passt nicht. Teile die Spannung zwischen Drain und Source durch den Strom.'
        },
        {
          art: 'zahl', text: 'Berechne die Leistung, die im MOSFET zu Wärme wird.', groesse: '{P_V}', einheit: 'W', soll: 0.54, toleranz: 0.07,
          fehler: [{ wert: 60, text: 'Das ist die Leistung der Lampe.' }]
        },
        {
          art: 'wahl', text: 'Ein Kupferkabel mit 1,5 mm² hat je Meter etwa 12 mΩ. Welches Kabel hat ungefähr denselben Widerstand wie der eingeschaltete MOSFET?',
          optionen: [
            { text: 'ein Kabel von 2 cm', antwort: 'So ein kurzes Stück hat nur etwa 0,2 mΩ.' },
            { text: 'ein Kabel von 2 m', ok: true, antwort: 'Richtig. Der MOSFET stört im Stromkreis nicht mehr als eine kurze Leitung.' },
            { text: 'ein Kabel von 200 m', antwort: 'Das wären 2,4 Ω, so viel wie die Lampe selbst.' }
          ]
        },
        {
          art: 'wahl', text: 'Ein Bipolartransistor hätte bei 5 A zwischen Kollektor und Emitter etwa 1 V. Welche Folge hätte das?',
          optionen: [
            { text: 'Er würde etwa zehnmal so viel Wärme abgeben.', ok: true, antwort: 'Richtig. 1 V · 5 A sind 5 W, er bräuchte einen Kühlkörper.' },
            { text: 'Die Lampe würde heller leuchten.', antwort: 'Die Spannung am Transistor fehlt der Lampe.' },
            { text: 'Keine, 1 V ist wenig.', antwort: 'Berechne die Leistung im Transistor und vergleiche.' }
          ]
        }
      ],
      merke: 'Ein eingeschalteter MOSFET hat nur einen kleinen Widerstand {R_DSon}. Die Verlustleistung ist {P_V} = {I_D}² · {R_DSon}.'
    },
    {
      titel: 'Dimmen durch schnelles Schalten',
      schaltung: function () { return dimmer(0.5); },
      regler: ['G2'], oszi: { zeit: 2e-3, v1: 5 },
      text: '<p>Die Quelle [[G2]] schaltet den MOSFET in jeder Sekunde 100-mal ein und aus. Der Tastgrad gibt an, wie viel Prozent der Zeit er eingeschaltet ist. CH1 zeigt die Spannung am Gate, CH2 die Spannung an der Lampe.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Verändere den Tastgrad zwischen 10 % und 90 %. Beobachte die Lampe und das Oszilloskop.',
          test: function (z, st) { if (z.wert('G2') <= 0.101) st.klein = true; if (z.wert('G2') >= 0.899) st.gross = true; return st.klein && st.gross; }
        },
        {
          art: 'zahl', text: 'Stelle 40 % ein. Bestimme am Oszilloskop, wie lange die Lampe in jeder Periode eingeschaltet ist.', groesse: '{t_i}', einheit: 'ms', soll: 4, toleranz: 0.04,
          fehler: [{ wert: 6, text: 'So lange ist sie ausgeschaltet.' }, { wert: 2, text: 'Das ist die Zahl der Teilungen. Wie viele Millisekunden hat eine Teilung?' }, { wert: 10, text: 'So lange dauert die ganze Periode.' }]
        },
        {
          art: 'pfeile', text: 'Erhöhe den Tastgrad. Gib an, was sich ändert.',
          zeilen: [{ text: 'Einschaltzeit {t_i}', soll: 'auf' }, { text: 'Dauer einer Periode {T}', soll: 'gleich' }, { text: 'Helligkeit der Lampe', soll: 'auf' }]
        },
        {
          art: 'wahl', text: 'Warum bleibt der MOSFET beim Dimmen kühl?',
          optionen: [
            { text: 'Er ist entweder ganz eingeschaltet oder ganz ausgeschaltet.', ok: true, antwort: 'Richtig. Spannung und Strom sind nie gleichzeitig groß.' },
            { text: 'Er ist nur halb geöffnet und lässt weniger Strom durch.', antwort: 'Schau auf CH2. Gibt es dort Werte zwischen 0 V und 12 V?' },
            { text: 'Er kühlt in den Pausen wieder ab.', antwort: 'Auch in der Einschaltzeit entsteht kaum Wärme. Denk an seinen kleinen Widerstand.' }
          ]
        }
      ],
      info: [{ titel: 'Warum flackert die Lampe nicht?', text: 'Der Glühfaden kühlt in den kurzen Pausen kaum ab. Eine LED geht wirklich jedes Mal aus, aber das Auge ist dafür zu langsam. Die Helligkeit im Schaltplan gilt für den Mittelwert der Leistung.' }],
      merke: 'Bei der Pulsweitenmodulation (PWM) wird die Last sehr schnell ein- und ausgeschaltet. Der Tastgrad ist die Einschaltzeit geteilt durch die Periodendauer: {g} = {t_i} : {T}'
    },
    {
      titel: 'Stimmt das?',
      schaltung: function () { return dimmer(0.5); },
      regler: ['G2'], oszi: { zeit: 2e-3, v1: 5 },
      text: '<p>Entscheide bei jeder Aussage. Die Schaltung hilft dir beim Prüfen.</p>',
      pruefungen: [
        {
          art: 'stimmt', text: 'Aussagen zum MOSFET',
          aussagen: [
            { text: 'Bei einem Tastgrad von 50 % liegen an der Lampe ständig 6 V.', soll: false, antwort: 'An der Lampe wechseln sich 12 V und 0 V ab. Nur der Mittelwert beträgt 6 V.' },
            { text: 'Ein Widerstand zwischen Gate und Source hilft, den MOSFET sicher auszuschalten.', soll: true, antwort: 'Über ihn fließt die Ladung des Gates ab.' },
            { text: 'Solange der MOSFET eingeschaltet ist, fließt Strom in das Gate.', soll: false, antwort: 'Das Gate ist isoliert. Strom fließt dort nur ganz kurz beim Umschalten, wenn es geladen oder entladen wird.' },
            { text: 'Knapp über der Schwellenspannung ist der MOSFET schon ganz eingeschaltet.', soll: false, antwort: 'Dort fängt er erst an zu leiten.' },
            { text: 'Von zwei MOSFETs wird bei gleichem Strom der mit dem kleineren {R_DSon} weniger warm.', soll: true, antwort: 'Die Verlustleistung ist {I_D}² · {R_DSon}.' }
          ]
        }
      ]
    }
  ];

  /* --------------------------------------------------------- Fortgeschritten */
  var FAELLE = [['R1', 'offen'], ['R2', 'offen'], ['Q1', 'offen'], ['Q1', 'schluss']];

  var fortgeschritten = [
    {
      titel: 'Genügen 3,3 V am Gate?',
      schaltung: function () { return grund({ g2: { wert: 3.3 }, last: lampe('E1', 12, 12), q: { modell: 'IRF540N', typen: ['IRF540N', 'IRLZ44N'] } }); },
      fest: true, regler: ['Q1'],
      text: '<p>Ein Mikrocontroller liefert 3,3 V an das Gate, im Schaltplan ist das die Quelle [[G2]]. Er soll eine Lampe mit 12 W schalten. Zur Auswahl stehen zwei MOSFETs:</p>' +
        '<table class="daten"><thead><tr><th>Typ</th><th>Schwellenspannung</th><th>{R_DSon}</th></tr></thead><tbody><tr><td>IRF540N</td><td>2 V bis 4 V</td><td>44 mΩ bei 10 V am Gate</td></tr><tr><td>IRLZ44N</td><td>1 V bis 2 V</td><td>25 mΩ bei 5 V am Gate</td></tr></tbody></table>',
      pruefungen: [
        {
          art: 'zustand', text: 'Miss die Spannung zwischen Drain und Source mit beiden Typen. Den Typ stellst du unter dem Schaltplan ein.',
          test: function (z, st) { if (z.misstSpannung('Q1')) st[z.el('Q1').modell] = true; return st.IRF540N && st.IRLZ44N; }
        },
        {
          art: 'zahl', text: 'Miss auch den Strom und berechne die Leistung, die im IRF540N zu Wärme wird.', groesse: '{P_V}', einheit: 'W', soll: 1.07, toleranz: 0.05,
          fehler: [{ wert: 0.044, text: 'Die 44 mΩ gelten nur bei 10 V am Gate. Rechne mit deinen Messwerten.' }]
        },
        {
          art: 'zahl', text: 'Ohne Kühlkörper wird ein MOSFET in diesem Gehäuse je Watt um 62 °C wärmer als die Umgebung. Berechne, wie heiß der IRF540N bei einer Umgebung von 25 °C wird.', groesse: '{ϑ}', einheit: '°C', soll: 91, toleranz: 0.04,
          fehler: [{ wert: 66, text: 'So viel wärmer wird er. Die Temperatur der Umgebung kommt noch dazu.' }, { wert: 87, text: 'Er setzt mehr als 1 W um.' }]
        },
        {
          art: 'wahl', text: 'Welche Angabe im Datenblatt zeigt, ob ein MOSFET für 3,3 V geeignet ist?',
          optionen: [
            { text: 'die Schwellenspannung', antwort: 'An der Schwellenspannung fängt er erst an zu leiten. Auch beim IRF540N kann sie unter 3,3 V liegen.' },
            { text: 'der größte erlaubte Drainstrom', antwort: 'Der gilt nur, wenn der MOSFET ganz eingeschaltet ist.' },
            { text: 'die Gatespannung, bei der {R_DSon} angegeben ist', ok: true, antwort: 'Richtig. Steht dort nur ein Wert für 10 V, ist der MOSFET für 3,3 V nicht geeignet. Beim IRLZ44N reichen 3,3 V für diese Lampe, für große Ströme sind 5 V nötig.' }
          ]
        }
      ],
      tipps: ['Leistung ist Spannung mal Strom, beide Werte gehören zum MOSFET.'],
      merke: 'Für die Ausgänge von Steuerungen gibt es Logic-Level-MOSFETs. Sie sind schon mit 5 V am Gate ganz eingeschaltet, manche Typen auch mit 3,3 V.'
    },
    {
      titel: 'Bipolartransistor oder MOSFET?',
      schaltung: vergleich, fest: true,
      text: '<p>Beide Transistoren sind eingeschaltet und versorgen gleiche Lampen mit 36 W. Links arbeitet der Bipolartransistor [[Q1]], rechts der MOSFET [[Q2]].</p>',
      pruefungen: [
        { art: 'zustand', text: 'Miss bei beiden die Spannung, die am Transistor verloren geht.', test: function (z) { return z.misstSpannung('Q1') && z.misstSpannung('Q2'); } },
        {
          art: 'zahl', text: 'Auch die Ansteuerung braucht Leistung. Berechne, wie viel die Quelle dauernd für die Basis von [[Q1]] liefern muss.', groesse: '{P_St}', einheit: 'W', soll: 2.86, toleranz: 0.04,
          fehler: [{ wert: 0.24, text: 'Das ist der Strom in die Basis. Die Leistung ist Spannung mal Strom.' }, { wert: 0.2, text: 'Der Strom kommt aus der Quelle mit 12 V. Auch im Widerstand [[R1]] entsteht Wärme.' }, { wert: 0.17, text: 'Der Strom kommt aus der Quelle mit 12 V. Auch im Widerstand [[R1]] entsteht Wärme.' }, { wert: 36, text: 'Das ist die Leistung der Lampe.' }]
        },
        {
          art: 'text', text: 'Ein Gerät mit Akku soll so lange wie möglich laufen. Begründe, welchen der beiden Transistoren du einbaust.',
          beispiel: 'Ich nehme den MOSFET. Er braucht keinen dauernden Steuerstrom, beim Bipolartransistor gehen allein dafür fast 3 W verloren. Außerdem liegt am eingeschalteten MOSFET weniger Spannung, es entsteht weniger Wärme. Der Akku hält länger.'
        }
      ],
      tipps: ['Miss den Strom in die Basis von [[Q1]] oder berechne ihn aus [[R1]].'],
      info: [{ titel: 'IGBT: für hohe Spannungen', text: 'Im Frequenzumrichter für 400 V sitzen meistens IGBTs. Ein IGBT wird wie ein MOSFET mit einer Spannung am Gate gesteuert. Eingeschaltet verhält er sich wie ein Bipolartransistor, an ihm bleiben 1 V bis 2 V. Bei hohen Spannungen hat er weniger Verluste als ein MOSFET, dafür schaltet er langsamer.' }],
      merke: 'Der Bipolartransistor braucht dauernd Strom in die Basis, der MOSFET nur eine Spannung am Gate. Bei kleinen Spannungen hat der MOSFET auch im Laststromkreis weniger Verluste.'
    },
    {
      titel: 'Fehlersuche am MOSFET',
      schaltung: function () { return B.versteckeFehler(grund({ s: true, vor: ohm('R1', 100), quer: ohm('R2', 10000) }), FAELLE); },
      fest: true, hinweise: false,
      text: '<p>Die Lampe [[E1]] lässt sich nicht mehr mit [[S1]] ein- und ausschalten. Die Schaltung ist richtig aufgebaut, aber ein Bauteil ist defekt.</p>',
      pruefungen: [
        {
          art: 'wahl', text: 'Miss und entscheide: Welcher Fehler liegt vor?', nachFehler: B.versetze(FAELLE),
          richtig: 'Richtig. Das passt zu den Messwerten.', falsch: 'Das passt nicht zu den Messwerten. In der Schaltung steckt jetzt ein anderer Fehler, miss noch einmal.',
          optionen: [
            { text: 'Der Widerstand [[R1]] ist unterbrochen.', ok: B.istDefekt('R1', 'offen') },
            { text: 'Der Widerstand [[R2]] ist unterbrochen.', ok: B.istDefekt('R2', 'offen') },
            { text: 'Der MOSFET [[Q1]] ist unterbrochen.', ok: B.istDefekt('Q1', 'offen') },
            { text: 'Der MOSFET [[Q1]] hat einen Kurzschluss zwischen Drain und Source.', ok: B.istDefekt('Q1', 'schluss') }
          ]
        },
        {
          art: 'text', text: 'Jemand öffnet [[S1]], und die Lampe leuchtet weiter. Als der Spannungsmesser zwischen Gate und Source angeschlossen wird, geht sie plötzlich aus. Erkläre, was geschehen ist.',
          beispiel: 'Der Widerstand R2 ist unterbrochen, das Gate konnte seine Ladung nicht abgeben. Auch ein Spannungsmesser hat einen Widerstand, hier 10 MΩ. Über ihn fließt die Ladung ab, und der MOSFET sperrt. Bei einem Kurzschluss im MOSFET würde die Lampe weiter leuchten.'
        }
      ],
      tipps: ['Öffne und schließe zuerst [[S1]]. Bleibt die Lampe immer dunkel oder leuchtet sie immer?', 'Bleibt sie dunkel, miss bei geschlossenem Schalter die Spannung zwischen Gate und Source.', 'Leuchtet sie immer, öffne den Schalter und miss die Spannung zwischen Gate und Source.'],
      merke: 'Zuerst die Spannung zwischen Gate und Source messen. Stimmt sie und der MOSFET leitet trotzdem nicht, ist er unterbrochen. Leitet er bei 0 V, hat er einen Kurzschluss.'
    },
    {
      titel: 'Ein PWM-Signal ausmessen',
      schaltung: function () { return grund({ g1: 24, g2: { typ: 'pwm', wert: 0.3, u: 5, f: 250, unbekannt: true }, last: lampe('E1', 24, 12) }); },
      fest: true, werkzeuge: ['oszi', 'spannungsmesser'], messarten: ['rms', 'peak', 'ac', 'av'], oszi: { zeit: 1e-2, v1: 50, v2: 50 },
      text: '<p>Eine Steuerung [[G2]] dimmt die Lampe [[E1]] mit PWM. Der Tastgrad ist nicht bekannt. Im Messfenster zeigt AV den Mittelwert einer Spannung, RMS den Effektivwert.</p>',
      pruefungen: [
        {
          art: 'zustand', text: 'Zeige auf CH1 die Spannung an der Lampe. Auf dem Schirm sollen zwei bis drei Perioden stehen, die Kurve soll mindestens zwei Teilungen hoch sein.',
          test: function (z) { return z.oszi.gutAblesbar(z.osziAn('E1'), [1.9, 3.1], 2); }
        },
        {
          art: 'zahl', text: 'Bestimme die Einschaltzeit und die Periodendauer. Berechne daraus den Tastgrad.', groesse: '{g}', einheit: '%', soll: 30, toleranz: 0.05,
          fehler: [{ wert: 70, text: 'So viel Prozent der Zeit ist die Lampe ausgeschaltet.' }, { wert: 0.3, text: 'Die Ziffern stimmen. Gib den Tastgrad in Prozent an.' }, { wert: 42.9, text: 'Teile durch die ganze Periodendauer, nicht nur durch die Pause.' }]
        },
        {
          name: 'mittelwert', art: 'zahl', text: 'Berechne den Mittelwert der Spannung an der Lampe.', groesse: '{U_AV}', einheit: 'V', soll: 7.2, toleranz: 0.03,
          fehler: [{ wert: 16.8, text: 'Rechne mit der Einschaltzeit, nicht mit der Pause.' }, { wert: 1.5, text: 'Die Lampe liegt an 24 V, nicht an der Spannung des Gates.' }, { wert: 13.1, text: 'Das ist der Effektivwert.' }]
        },
        { art: 'zustand', nach: 'mittelwert', text: 'Prüfe dein Ergebnis mit dem Spannungsmesser.', test: function (z) { return z.misstSpannung('E1', 'av'); } },
        {
          art: 'wahl', text: 'Schalte das Messgerät auf RMS um. Welcher Wert entscheidet, wie hell die Lampe leuchtet?',
          optionen: [
            { text: 'der Mittelwert (AV)', antwort: 'Der Mittelwert bestimmt zum Beispiel, wie schnell sich ein Gleichstrommotor dreht. Welcher Wert gehört zur Leistung in einem Widerstand?' },
            { text: 'der Effektivwert (RMS)', ok: true, antwort: 'Richtig. Mit einer Gleichspannung in dieser Höhe würde die Lampe genauso hell leuchten.' },
            { text: 'der Scheitelwert (peak)', antwort: 'Der Scheitelwert beträgt bei jedem Tastgrad 24 V. Die Helligkeit ändert sich aber.' }
          ]
        }
      ],
      tipps: ['Die Periodendauer liest du am besten von einer steigenden Flanke zur nächsten ab.', 'Der Mittelwert ist der Tastgrad mal 24 V.'],
      merke: 'Der Tastgrad bestimmt die mittlere Spannung an der Last: {U_AV} = {g} · {U}. So stellt ein MOSFET die Drehzahl eines Motors oder die Helligkeit einer Lampe ein.'
    }
  ];

  /* ------------------------------------------------------------------- Profi */
  function einziges(z, typ) { var l = z.alle(typ); return l.length === 1 ? l[0] : null; }
  function quelleMit(z, u) { return z.alle('quelle').filter(function (g) { return z.nahe(g.wert, u, 0.001); })[0] || null; }
  function leuchtet(z, e) { return z.ok && z.U(e.id) > 0.95 * e.u; }
  function istLampe(e, u, p) { return !!e && e.u === u && e.p === p; }
  /* Transistor, der den P-Kanal-MOSFET ansteuert */
  function treiber(z) { var t = z.alle('nmos').concat(z.alle('npn')); return t.length === 1 ? t[0] : null; }

  var profi = [
    {
      titel: 'Ein MOSFET als Schalter',
      schaltung: steckfeld,
      text: '<p>Ein Taster soll über einen MOSFET vom Typ IRLZ44N eine Lampe mit 12 V und 12 W schalten. Zur Verfügung steht eine Quelle für 12 V.</p>',
      pruefungen: [
        {
          name: 'aufbau', art: 'zustand', text: 'Baue die Schaltung auf. Die Lampe soll voll leuchten, wenn der Schalter geschlossen ist, und sicher ausgehen, wenn er öffnet. Durch den Schalter sollen höchstens 20 mA fließen.',
          test: function (z) {
            var e = einziges(z, 'lampe'), s = einziges(z, 'schalter'), q = einziges(z, 'nmos'), zu = {}, auf = {};
            if (!istLampe(e, 12, 12) || !s || !q || !z.ok || !B.werteSind(z, 'quelle', [12])) return false;
            zu[s.id] = { zu: true }; auf[s.id] = { zu: false };
            zu = B.mitWert(z, zu); auf = B.mitWert(z, auf);
            return leuchtet(zu, e) && zu.I(s.id) <= 0.0201 && auf.ok && auf.I(e.id) < 1e-3 && !auf.erg.freieGates.length;
          }
        },
        {
          art: 'zahl', text: 'Derselbe MOSFET soll später eine Heizung mit 15 A schalten. Im Datenblatt steht {R_DSon} = 25 mΩ. Berechne die Leistung, die dann in ihm zu Wärme wird.', groesse: '{P_V}', einheit: 'W', soll: 5.625, toleranz: 0.02,
          antwort: 'Richtig. Ohne Kühlkörper verträgt er nur etwa 2 W, für die Heizung braucht er also einen.',
          fehler: [{ wert: 0.375, text: 'So viel Volt liegen zwischen Drain und Source. Die Leistung ist Spannung mal Strom.' }, { wert: 180, text: 'Das ist die Leistung der Heizung.' }]
        },
        {
          art: 'text', text: 'Entferne den Widerstand zwischen Gate und Source. Schließe und öffne den Schalter. Beschreibe und erkläre, was du beobachtest.',
          beispiel: 'Die Lampe leuchtet weiter, obwohl der Schalter offen ist. Das Gate ist isoliert und bleibt geladen, der MOSFET bleibt deshalb eingeschaltet. Erst ein Widerstand zwischen Gate und Source lässt die Ladung abfließen.'
        }
      ],
      tipps: ['Tippe zuerst auf den N-Kanal-MOSFET in der Leiste und dann auf einen der markierten Punkte. Setze ihn in die Mitte, dann ist auf allen Seiten Platz.', 'Der Schalter liegt zwischen dem Pluspol und dem Gate.', 'Bleibt die Lampe nach dem Öffnen an, ist das Gate noch geladen. Es braucht einen Weg zu Source, zum Beispiel über 10 kΩ.']
    },
    {
      titel: 'Einen Dimmer aufbauen',
      schaltung: steckfeld, oszi: { zeit: 2e-3, v1: 5 }, werkzeuge: ['leitung', 'widerstand', 'lampe', 'nmos', 'quelle', 'pwm', 'strommesser', 'spannungsmesser', 'oszi', 'entfernen'],
      text: '<p>Eine Lampe mit 12 V und 12 W soll mit PWM gedimmt werden. Die PWM-Quelle liefert 5 V mit 100 Hz, ihren Tastgrad stellst du unter dem Schaltplan ein.</p>',
      pruefungen: [
        {
          name: 'aufbau', art: 'zustand', text: 'Baue den Dimmer mit einem N-Kanal-MOSFET auf. Zeige auf dem Oszilloskop gleichzeitig die Spannung zwischen Gate und Source und die Spannung zwischen Drain und Source.',
          test: function (z) {
            var e = einziges(z, 'lampe'), q = einziges(z, 'nmos'), g = einziges(z, 'pwm');
            return istLampe(e, 12, 12) && !!q && !!g && B.werteSind(z, 'quelle', [12]) && z.ok && z.P(e.id) > 0.3 && z.nahe(z.kennwert('u', e.id, 'max'), 12, 0.03) && !!z.osziAn(q.id + '.G') && !!z.osziAn(q.id);
          }
        },
        {
          art: 'text', text: 'Die beiden Kurven verlaufen entgegengesetzt. Erkläre, warum.',
          beispiel: 'Liegt am Gate Spannung, leitet der MOSFET. Dann liegt fast die ganze Spannung an der Lampe und fast keine zwischen Drain und Source. Ist die Spannung am Gate null, sperrt er, und die vollen 12 V liegen zwischen Drain und Source.'
        },
        {
          name: 'viertel', nach: 'aufbau', art: 'zustand', text: 'Stelle den Tastgrad so ein, dass die Lampe ein Viertel ihrer Nennleistung aufnimmt. Miss dabei den Effektivwert der Spannung an der Lampe.',
          test: function (z) { var e = einziges(z, 'lampe'); return istLampe(e, 12, 12) && z.nahe(z.P(e.id), 3, 0.05) && z.misstSpannung(e.id, 'rms'); }
        },
        {
          art: 'text', text: 'Das Messgerät zeigt etwa 6 V, das ist die Hälfte von 12 V. Erkläre, warum die Lampe trotzdem nur ein Viertel ihrer Nennleistung aufnimmt.',
          beispiel: 'An 6 V fließt auch nur der halbe Strom. Die Hälfte der Spannung mal die Hälfte des Stroms ergibt ein Viertel der Leistung. Das passt zum Tastgrad: Die Lampe ist nur 25 % der Zeit eingeschaltet, dann aber mit voller Leistung.'
        },
        {
          art: 'text', text: 'Früher hat man Lampen mit einem Vorwiderstand gedimmt. Nenne den Vorteil der PWM.',
          beispiel: 'Im Vorwiderstand wird dauernd ein großer Teil der Energie zu Wärme. Bei der PWM ist der MOSFET entweder ganz ein- oder ganz ausgeschaltet, es geht fast nichts verloren.'
        }
      ],
      tipps: ['Der Pluspol der PWM-Quelle kommt an das Gate, der Minuspol an Source.', 'Beide Masseklemmen des Oszilloskops kommen an Source.']
    },
    {
      titel: 'Eine Last an Plus schalten',
      schaltung: steckfeld, werkzeuge: ['leitung', 'widerstand', 'lampe', 'nmos', 'pmos', 'npn', 'quelle', 'strommesser', 'spannungsmesser', 'entfernen'],
      text: '<p>Eine Lampe mit 24 V und 12 W ist fest mit dem Minuspol verbunden. Ein P-Kanal-MOSFET IRF9540N soll sie an den Pluspol schalten. Zwischen seinem Gate und Source sind höchstens 20 V erlaubt. Gesteuert wird er mit 5 V, dafür braucht es einen zweiten Transistor.</p>',
      pruefungen: [
        {
          name: 'aufbau', art: 'zustand', text: 'Baue die Schaltung mit einer Quelle für 24 V und einer für 5 V auf. Die Lampe soll voll leuchten, und zwischen Source und Gate sollen 8 V bis 16 V liegen.',
          test: function (z) {
            var e = einziges(z, 'lampe'), p = einziges(z, 'pmos'), g = quelleMit(z, 24), st = quelleMit(z, 5);
            return istLampe(e, 24, 12) && !!p && !!treiber(z) && !!g && !!st && z.zahl('quelle') === 2 && B.anMinus(z, e.id, g.id) && leuchtet(z, e) && z.U(p.id + '.G') >= 8 && z.U(p.id + '.G') <= 16 && z.I(st.id) <= 0.0201;
          }
        },
        {
          art: 'zustand', nach: 'aufbau', text: 'Stelle die Quelle für 5 V auf 0 V. Prüfe, ob die Lampe ausgeht.',
          test: function (z) { var e = einziges(z, 'lampe'); return !!e && z.ok && z.zahl('quelle') === 2 && z.alle('quelle').some(function (g) { return g.wert === 0; }) && !!quelleMit(z, 24) && !!treiber(z) && z.I(e.id) < 1e-3 && !z.erg.freieGates.length; }
        },
        {
          art: 'text', text: 'Erkläre, warum für diese Schaltung zwei Widerstände nötig sind.',
          beispiel: 'Der Widerstand zwischen Source und Gate sorgt dafür, dass der MOSFET sperrt, wenn der zweite Transistor nicht leitet. Der andere liegt zwischen dem Gate und dem zweiten Transistor. Zusammen bilden sie einen Spannungsteiler. Ohne den zweiten Widerstand lägen beim Einschalten die vollen 24 V zwischen Source und Gate, erlaubt sind höchstens 20 V.'
        }
      ],
      tipps: [
        'Source des P-Kanal-MOSFET kommt oben an den Pluspol, Drain an die Lampe.',
        'Der zweite Transistor zieht das Gate über einen Widerstand zum Minuspol.',
        'Zwei gleiche Widerstände teilen 24 V in zweimal 12 V.',
        'Die Minuspole beider Quellen müssen verbunden sein.'
      ]
    }
  ];

  SIM.starteModul({
    titel: 'MOSFET als Leistungsschalter',
    niveaus: {
      einsteiger: { werkzeuge: [], schritte: einsteiger },
      fortgeschritten: { werkzeuge: ['strommesser', 'spannungsmesser'], schritte: fortgeschritten },
      profi: { werkzeuge: ['leitung', 'widerstand', 'lampe', 'nmos', 'schalter', 'quelle', 'strommesser', 'spannungsmesser', 'entfernen'], schritte: profi }
    }
  });
})();
