/* Schaltzeichen nach DIN EN 60617 als SVG.
   Lokale Koordinaten in Pixel: Mitte (0,0), Anschluss a links, Anschluss b rechts.
   "halb" ist der Abstand von der Mitte bis zur Anschlusslinie,
   "schildweg" rückt die Beschriftung weiter weg. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};

  /* Text, der trotz gedrehtem Schaltzeichen aufrecht steht. gespiegelt: Das Zeichen ist zusätzlich an seiner Längsachse gespiegelt */
  function aufrecht(x, y, text, klasse, winkel, gespiegelt) {
    return '<text class="' + klasse + '" transform="translate(' + x + ' ' + y + ')' + (gespiegelt ? ' scale(1 -1)' : '') + ' rotate(' + (-winkel) + ')" text-anchor="middle" dominant-baseline="central">' + text + '</text>';
  }

  /* +1: Die Beschriftung (oben bzw. rechts) liegt in lokalen Koordinaten bei negativem y, sonst -1 */
  function seite(winkel) { return winkel > 90 || winkel < -45 ? -1 : 1; }

  /* Plus am Anschluss a, Minus am Anschluss b, gegenüber der Beschriftung */
  function pole(winkel) {
    var y = 14 * seite(winkel);
    return aufrecht(-21, y, '+', 'pol', winkel) + aufrecht(21, y, '−', 'pol', winkel);
  }

  var DREIECK = '<path class="zeichen dreieck" d="M-11 -10 V10 L11 0 Z"/>';

  /* ---------- Transistoren ----------
     Anschluss a (Kollektor bzw. Drain) liegt links, b (Emitter bzw. Source) rechts. Die Basis bzw. das Gate kommt von
     der Seite mit positivem y, sonst wird das Zeichen gespiegelt, siehe transistor() in schaltplan.js.
       von, bis    Hier enden die Anschlussdrähte von a und b.
       rand        Bis hierher reicht der Draht von c.
       buchstaben  Lage der Buchstaben an a, b und c
       wege        Linien im Zeichen von den Drähten bis zur Mitte, auf ihnen wandern die Ladungen */
  function bipolar(pfeil) {
    return {
      von: -20, bis: 20, rand: 18, buchstaben: [[-30, 10], [30, 10], [-10, 32]],
      wege: { a: [[-20, 0], [-7, 18], [0, 18]], b: [[0, 18], [7, 18], [20, 0]], c: [[0, 18]] },
      svg: function () { return '<path class="zeichen linie" d="M-20 0 L-7 18 M7 18 L20 0"/><path class="zeichen linie dick" d="M-17 18 H17"/><path class="zeichen voll" d="' + pfeil + '"/>'; }
    };
  }
  /* Anreicherungstyp, das Substrat ist mit Source verbunden */
  function mosfet(pfeil) {
    return {
      von: -27, bis: 0, rand: 22.5, buchstaben: [[-38, 10], [14, 10], [-10, 35]],
      wege: { a: [[-27, 0], [-27, 15.5], [-13.5, 15.5]], b: [[-13.5, 15.5], [0, 15.5], [0, 0]], c: [[0, 22.5]] },
      svg: function () { return '<path class="zeichen linie" d="M-27 0 V15.5 M0 15.5 V0 H-13.5 V15.5 M-31 15.5 H-23 M-17.5 15.5 H-9.5 M-4 15.5 H4 M-31 22.5 H0"/><path class="zeichen voll" d="' + pfeil + '"/>'; }
    };
  }

  SIM.schaltzeichen = {
    npn: bipolar('M18 2.8 L15.6 13.2 L8.8 8.3 Z'),
    pnp: bipolar('M8.3 16.2 L17.5 10.6 L10.7 5.7 Z'),
    nmos: mosfet('M-13.5 14 L-17.4 5.5 H-9.6 Z'),
    pmos: mosfet('M-13.5 1.5 L-17.4 10 H-9.6 Z'),

    widerstand: {
      halb: 22,
      svg: function () { return '<rect class="zeichen" x="-22" y="-8" width="44" height="16"/>'; }
    },

    lampe: {
      halb: 15,
      /* Farbe nach dem Anteil an der Nennleistung, Größe des Lichtscheins nach der Leistung in Watt */
      svg: function (el, w) {
        var hell = w.helligkeit || 0, s = '';
        if (el.raus) {
          return '<circle class="zeichen fehlt" r="15"/>';
        }
        if (hell > 0.004) {
          s += '<circle class="schein" r="' + (16 + 26 * Math.sqrt(Math.min(4, w.leistung / 6))).toFixed(1) + '" fill="url(#lampenschein)" opacity="' + Math.min(1, 0.25 + 0.75 * hell).toFixed(3) + '"/>';
        }
        s += '<circle class="zeichen" r="15"/>';
        if (hell > 0.004) s += '<circle class="licht" r="14" opacity="' + Math.min(1, 0.12 + 0.88 * hell).toFixed(3) + '"/>';
        return s + '<path class="zeichen linie' + (hell > 0.45 ? ' aufhell' : '') + '" d="M-10.6 -10.6 L10.6 10.6 M-10.6 10.6 L10.6 -10.6"/>';
      }
    },

    quelle: {
      halb: 15,
      svg: function (el, w) { return '<circle class="zeichen" r="15"/><path class="zeichen linie" d="M-15 0 H15"/>' + pole(w.winkel); }
    },

    wechselquelle: {
      halb: 15,
      svg: function (el, w) { return '<circle class="zeichen" r="15"/><path class="zeichen linie" transform="rotate(' + (-w.winkel) + ')" d="M-8.5 0 C-6 -9 -2.5 -9 0 0 S6 9 8.5 0"/>'; }
    },

    pwm: {
      halb: 15,
      svg: function (el, w) { return '<circle class="zeichen" r="15"/><path class="zeichen linie duenn" transform="rotate(' + (-w.winkel) + ')" d="M-9 5 H-6 V-5 H-1 V5 H4 V-5 H9"/>' + pole(w.winkel); }
    },

    /* Schließer, von Hand betätigt */
    schalter: {
      halb: 16, schildweg: 4,
      svg: function (el) {
        return '<path class="zeichen linie" d="' + (el.zu ? 'M-16 0 L17 -1.5' : 'M-16 0 L13 -16') + '"/>' +
          '<path class="zeichen linie strich" d="' + (el.zu ? 'M0 -2 V-24' : 'M0 -10 V-24') + '"/>' +
          '<path class="zeichen linie" d="M-6 -24 H6"/>';
      }
    },

    /* Die Leitung geht nach DIN EN 60617 durch das Dreieck hindurch */
    diode: {
      halb: 11,
      svg: function () { return DREIECK + '<path class="zeichen linie" d="M-11 0 H11 M11 -11 V11"/>'; }
    },

    zdiode: {
      halb: 11,
      svg: function () { return DREIECK + '<path class="zeichen linie" d="M-11 0 H11 M4 -11 H11 V11"/>'; }
    },

    /* Der Lichtschein bekommt seine Deckkraft erst beim Zeichnen des Stroms */
    led: {
      halb: 11, schildweg: 11,
      svg: function (el, w) {
        var farbe = w.farbe || '#ff4d4d', y = -seite(w.winkel);
        function pfeil(x) {
          return '<path class="zeichen linie duenn" d="M' + x + ' ' + 14 * y + ' l7 ' + 9 * y + ' m-5.2 ' + -1.6 * y + ' l5.2 ' + 1.6 * y + ' l-0.6 ' + -5.4 * y + '"/>';
        }
        return '<g class="ledlicht" opacity="0"><circle r="34" fill="' + farbe + '" opacity="0.16"/><circle r="22" fill="' + farbe + '" opacity="0.3"/></g>' +
          DREIECK + '<path class="ledlicht" opacity="0" fill="' + farbe + '" d="M-11 -10 V10 L11 0 Z"/><path class="zeichen linie" d="M-11 0 H11 M11 -11 V11"/>' + pfeil(-3) + pfeil(6);
      }
    },

    kondensator: {
      halb: 4,
      svg: function (el, w) { return '<path class="zeichen linie" d="M-4 -14 V14 M4 -14 V14"/>' + aufrecht(-13, -9 * seite(w.winkel), '+', 'pol klein', w.winkel); }
    },

    strommesser: {
      halb: 15,
      svg: function (el, w) { return '<circle class="zeichen" r="15"/>' + aufrecht(0, 0.5, 'A', 'buchstabe', w.winkel) + pole(w.winkel); }
    },

    spannungsmesser: {
      halb: 15,
      svg: function (el, w) { return '<circle class="zeichen" r="15"/>' + aufrecht(0, 0.5, 'V', 'buchstabe', w.winkel) + pole(w.winkel); }
    }
  };

  /* Buchstaben an den drei Anschlüssen eines Transistors, z. B. C, E und B */
  SIM.anschlussbuchstaben = function (el, winkel, gespiegelt) {
    return SIM.bauteile[el.typ].anschluesse.map(function (b, nr) {
      var ort = SIM.schaltzeichen[el.typ].buchstaben[nr];
      return aufrecht(ort[0], ort[1], b, 'pol klein', winkel, gespiegelt);
    }).join('');
  };

  /* Kleines Bild für die Bauteilleiste */
  SIM.schaltzeichenKlein = function (typ) {
    if (typ === 'leitung') return '<svg class="mini" viewBox="-30 -20 60 40" aria-hidden="true"><path class="zeichen linie" d="M-26 0 H26"/></svg>';
    if (typ === 'oszi') return '<svg class="mini" viewBox="-30 -20 60 40" aria-hidden="true"><rect class="zeichen" x="-24" y="-16" width="48" height="32" rx="4"/><path class="zeichen linie kanal1" d="M-18 0 C-14 -14 -10 -14 -6 0 S2 14 6 0 S14 -14 18 0"/></svg>';
    var z = SIM.schaltzeichen[typ];
    /* Transistoren stehen aufrecht mit der Basis links, so wie sie auch im Schaltplan erscheinen */
    if (SIM.istTransistor({ typ: typ })) return '<svg class="mini" viewBox="-58 -31 92 62" aria-hidden="true"><g transform="' + (SIM.bauteile[typ].emitterOben ? 'rotate(-90) scale(1 -1)' : 'rotate(90)') + '">' +
      '<path class="zeichen linie" d="M-30 0 H' + z.von + ' M' + z.bis + ' 0 H30 M0 ' + z.rand + ' V42"/>' + z.svg() + '</g></svg>';
    return '<svg class="mini" viewBox="-30 ' + (typ === 'schalter' || typ === 'led' ? '-28' : '-20') + ' 60 40" aria-hidden="true">' +
      '<path class="zeichen linie" d="M-30 0 H' + (-z.halb) + ' M' + z.halb + ' 0 H30"/>' +
      z.svg({}, { winkel: 0 }).replace(/<text class="pol"[^]*?<\/text>/g, '') + '</svg>';
  };
})();
