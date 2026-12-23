/* Bauteilbibliothek: Bipolartransistoren und MOSFETs.
   Große Buchstaben sind Spice-Parameter, gewählt für typische Exemplare. Kleine Buchstaben sind Angaben aus dem Datenblatt:
     imax   größter Dauerstrom in Kollektor bzw. Drain in A
     umax   höchste Spannung zwischen Kollektor und Emitter bzw. zwischen Drain und Source in V
     ugmax  höchste Spannung zwischen Gate und Source in V
     pmax   größte Verlustleistung ohne Kühlkörper in W. Steht sie nicht im Datenblatt, ist sie aus dem Wärmewiderstand zur
            Umgebung gerechnet: IRLZ44N, IRF540N und IRF9540N (175 °C − 25 °C) : 62 K/W, 2N3055 (200 °C − 25 °C) : 29 K/W
     streu  kleinster und größter Wert der Stromverstärkung bzw. der Schwellenspannung
     ron    größter Widerstand im eingeschalteten Zustand in Ω bei der Gatespannung uron
   Die Stromverstärkung hängt hier nicht vom Strom ab, damit sich I_C = B · I_B nachrechnen lässt. RB begrenzt
   den Strom, wenn die Basis ohne Vorwiderstand an einer Quelle liegt.
   Eigene Modelle (.model bzw. .lib) kommen über die Profi-Ansicht dazu. */
(function () {
  'use strict';
  var SIM = window.SIM, LISTE = { npn: [], pnp: [], nmos: [], pmos: [] };

  /* NPN und PNP sind je ein Paar mit denselben Daten */
  function paar(npn, pnp, daten) {
    LISTE.npn.push(Object.assign({ name: npn, art: 'npn' }, daten));
    LISTE.pnp.push(Object.assign({ name: pnp, art: 'pnp' }, daten));
  }
  paar('BC547B', 'BC557B', { IS: 1.6e-14, BF: 290, BR: 6, RB: 50, RC: 1, imax: 0.1, umax: 45, pmax: 0.5, streu: [200, 450] });
  paar('BC337-25', 'BC327-25', { IS: 1.7e-13, BF: 250, BR: 10, RB: 6, RC: 0.3, imax: 0.8, umax: 45, pmax: 0.625, streu: [160, 400] });
  paar('BD139', 'BD140', { IS: 2.6e-13, BF: 100, BR: 5, RB: 4, RC: 0.3, imax: 1.5, umax: 80, pmax: 1.25, streu: [40, 250] });
  paar('2N3055', 'MJ2955', { IS: 1e-12, BF: 50, BR: 3, RB: 0.45, RC: 0.05, imax: 15, umax: 60, pmax: 6, streu: [20, 70] });

  function kanal(art, name, daten) { LISTE[art].push(Object.assign({ name: name, art: art }, daten)); }
  kanal('nmos', 'IRLZ44N', { VTO: 1.6, KP: 58, RD: 0.02, IS: 1e-12, imax: 47, umax: 55, ugmax: 16, pmax: 2, streu: [1, 2], ron: 0.025, uron: 5 });
  kanal('nmos', 'IRF540N', { VTO: 3, KP: 20, RD: 0.035, IS: 1e-12, imax: 33, umax: 100, ugmax: 20, pmax: 2, streu: [2, 4], ron: 0.044, uron: 10 });
  kanal('nmos', 'BS170', { VTO: 2, KP: 0.12, RD: 1.5, RS: 1.5, IS: 1e-14, imax: 0.5, umax: 60, ugmax: 20, pmax: 0.83, streu: [0.8, 3], ron: 5, uron: 10 });
  kanal('pmos', 'IRF9540N', { VTO: -3, KP: 8, RD: 0.095, IS: 1e-12, imax: 23, umax: 100, ugmax: 20, pmax: 2, streu: [2, 4], ron: 0.117, uron: 10 });
  kanal('pmos', 'BS250', { VTO: -2.2, KP: 0.05, RD: 4, RS: 4, IS: 1e-14, imax: 0.23, umax: 45, ugmax: 20, pmax: 0.7, streu: [1, 3.5], ron: 14, uron: 10 });

  SIM.bibliothek.dazu(LISTE);
})();
