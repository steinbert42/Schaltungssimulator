/* Freier Simulator: alle Bauteile, 9 × 5 Rasterpunkte mit schrägen Plätzen, keine Aufträge und keine Erklärungen.
   Ein neues Bauteil erscheint hier, sobald es in der Liste steht. */
(function () {
  'use strict';
  var SIM = window.SIM;

  SIM.starteModul({
    titel: 'Freier Simulator',
    frei: true,
    niveaus: {
      profi: {
        werkzeuge: ['leitung', 'quelle', 'wechselquelle', 'pwm', 'schalter', 'widerstand', 'lampe', 'kondensator', 'diode', 'led', 'zdiode', 'npn', 'pnp', 'nmos', 'pmos',
          'strommesser', 'spannungsmesser', 'oszi', 'entfernen'],
        schritte: [{ titel: 'Freier Simulator', schaltung: function () { return SIM.steckfeld(9, 5, true); } }]
      }
    }
  });
})();
