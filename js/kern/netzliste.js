/* Spice-Netzliste (.cir) schreiben und lesen, dazu Modelle für Dioden und Transistoren (.model, auch aus .lib-Dateien).
   Geschrieben werden Standardzeilen, die LTspice und ngspice verstehen.
   Die Lage im Schaltplan steht in Kommentarzeilen, die mit *@ beginnen. */
(function () {
  'use strict';
  var SIM = window.SIM = window.SIM || {};
  var Z = SIM.zahlen;

  /* Netzlisten nur in ASCII, damit ältere Spice-Programme keine Probleme machen */
  function ascii(t) {
    var ersatz = { 'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'Ä': 'Ae', 'Ö': 'Oe', 'Ü': 'Ue', 'ß': 'ss', 'Ω': 'Ohm', 'µ': 'u', '–': '-', '−': '-', '„': '"', '“': '"' };
    return String(t).replace(/[^\x20-\x7e]/g, function (c) { return ersatz[c] || '?'; });
  }

  /* ---------- Modelle ---------- */
  /* Parameter, die der Rechenkern kennt: Diode, Bipolartransistor und MOSFET */
  var PARAMETER = {
    D: ['IS', 'N', 'RS', 'BV', 'IBV', 'NBV'],
    Q: ['IS', 'BF', 'NF', 'VAF', 'IKF', 'ISE', 'NE', 'BR', 'NR', 'VAR', 'IKR', 'ISC', 'NC', 'RB', 'RC', 'RE'],
    M: ['VTO', 'KP', 'LAMBDA', 'RD', 'RG', 'RS', 'IS']
  };
  var GROESSER_NULL = { D: ['IS'], Q: ['IS', 'BF', 'BR'], M: ['KP'] };
  var KANAL = { npn: 'Q', pnp: 'Q', nmos: 'M', pmos: 'M' };

  /* Anfangsbuchstabe, den ein Bauteil mit diesem Modell in der Netzliste hat */
  function buchstabe(m) { return KANAL[m.art] || 'D'; }
  /* Zeichen, die Spice in Modellnamen versteht */
  function modellname(name) { return ascii(name).replace(/[^\w.+-]/g, '_'); }
  /* D(IS=… N=…) bzw. NPN(…) oder NMOS(…) */
  function modelltext(m) {
    return (KANAL[m.art] ? m.art.toUpperCase() : 'D') + '(' + PARAMETER[buchstabe(m)].filter(function (p) { return m[p]; }).map(function (p) { return p + '=' + Z.spice(m[p]); }).join(' ') + ')';
  }

  /* ---------- Schreiben ---------- */
  /* Rechteck mit Flanken von 1 µs. Dauernd ein- oder ausgeschaltet ist es eine Gleichspannung. */
  function rechteck(el) {
    var p = el.puls, T = 1 / p.f;
    if (p.tast <= 0 || p.tast >= 1) return 'DC ' + Z.spice(p.tast > 0 ? p.hoch : el.wert);
    return 'PULSE(' + [el.wert, p.hoch, 0, 1e-6, 1e-6, p.tast * T - 1e-6, T].map(Z.spice).join(' ') + ')';
  }

  function angabe(el) {
    if (el.modell) return modellname(el.modell.name);
    if (el.art !== 'V') return Z.spice(el.wert);
    if (el.puls) return rechteck(el);
    var s = el.sinus;
    if (!s) return 'DC ' + Z.spice(el.wert);
    return 'SIN(' + [el.wert, s.amplitude, s.f].map(Z.spice).join(' ') + (s.phase ? ' 0 0 ' + s.phase : '') + ')';
  }

  function schreibe(netz, titel, lage) {
    var zeilen = ['* ' + ascii(titel)], modelle = {}, f = [];
    netz.elemente.forEach(function (el) {
      var knoten = el.art === 'M' ? el.knoten.concat(el.knoten[2]) : el.knoten; /* vierter Anschluss (Bulk), mit Source verbunden */
      zeilen.push(el.name + ' ' + knoten.join(' ') + ' ' + angabe(el) + (el.hinweis ? ' ; ' + ascii(el.hinweis) : ''));
      if (el.modell) modelle[modellname(el.modell.name)] = el.modell;
      if (SIM.kern.frequenz(el)) f.push(SIM.kern.frequenz(el));
    });
    Object.keys(modelle).forEach(function (name) { zeilen.push('.model ' + name + ' ' + modelltext(modelle[name])); });
    if (f.length) {
      var T = 1 / Math.min.apply(null, f);
      zeilen.push('.tran ' + Z.spice(Number((T / SIM.kern.STANDARD.schritte).toPrecision(4))) + ' ' + Z.spice(5 * T));
    } else zeilen.push('.op');
    if (lage && lage.length) {
      zeilen.push('* Lage im Schaltplan (nur fuer den Schaltungssimulator):');
      lage.forEach(function (z) { zeilen.push('*@ ' + ascii(z)); });
    }
    zeilen.push('.end');
    return zeilen.join('\n') + '\n';
  }

  /* ---------- Lesen ---------- */
  var SPAETER = {
    L: 'Spule', J: 'Sperrschicht-FET', I: 'Stromquelle',
    S: 'gesteuerter Schalter', X: 'Teilschaltung', B: 'gesteuerte Quelle', E: 'gesteuerte Quelle',
    F: 'gesteuerte Quelle', G: 'gesteuerte Quelle', H: 'gesteuerte Quelle', K: 'gekoppelte Spulen', T: 'Leitung'
  };

  /* Namen erscheinen im Schaltplan, deshalb nur Buchstaben, Ziffern und die in LTspice üblichen Zeichen */
  var NAME = /^[\wÀ-ÿ.:$§#+-]+$/;

  /* Fortsetzungszeilen (+) anhängen, Kommentare weglassen */
  function logischeZeilen(text, merkeLage) {
    var liste = [];
    String(text).replace(/^\uFEFF/, '').replace(/\r/g, '').split('\n').forEach(function (z, k) {
      if (merkeLage && k === 0) { liste.titel = z; return; }
      if (merkeLage && /^\s*\*@/.test(z)) { merkeLage(z.replace(/^\s*\*@\s*/, '').trim()); return; }
      if (/^\s*(\*|$)/.test(z)) return;
      if (/^\s*\+/.test(z) && liste.length) { liste[liste.length - 1].text += ' ' + z.replace(/^\s*\+/, ''); return; }
      liste.push({ nr: k + 1, text: z });
    });
    liste.forEach(function (z) { z.text = z.text.split(';')[0].replace(/\s\$.*$/, '').replace(/\s*=\s*/g, '=').trim(); });
    return liste;
  }

  /* .model NAME D(IS=… N=…). Ergebnis: Modell, null (andere Bauteilart) oder ein Fehlertext */
  function liesModell(text) {
    var m = /^\.model\s+(\S+)\s+\(?\s*([a-z]+)\b\s*\(?([^)]*)\)?/i.exec(text);
    if (!m) return 'Die Modellzeile ist nicht lesbar.';
    var art = m[2].toLowerCase(), modell = { name: m[1] }, falsch = '';
    if (art === 'vdmos') art = /\bpchan\b/i.test(m[3]) ? 'pmos' : 'nmos'; /* so heißen Leistungs-MOSFETs in LTspice */
    if (KANAL[art]) modell.art = art;
    else if (art !== 'd') return null;
    if (!NAME.test(m[1])) return 'Der Modellname enthält unzulässige Zeichen.';
    var b = buchstabe(modell);
    m[3].trim().split(/[\s,]+/).forEach(function (teil) {
      var paar = teil.split('='), p = paar[0].toUpperCase();
      if (p === 'LEVEL' && b === 'M' && Number(paar[1]) !== 1) falsch = 'Das Modell ' + m[1] + ' gehört zu Level ' + paar[1] + '. Der Simulator rechnet nur mit Level 1 und mit VDMOS.';
      if (PARAMETER[b].indexOf(p) < 0 || paar.length < 2) return;
      modell[p] = Z.liesSpice(paar[1]);
      if (!(p === 'VTO' ? isFinite(modell[p]) : modell[p] >= 0)) falsch = 'Beim Modell ' + m[1] + ' ist der Wert von ' + p + ' nicht lesbar.';
      else if (modell[p] === 0 && GROESSER_NULL[b].indexOf(p) >= 0) falsch = 'Beim Modell ' + m[1] + ' muss ' + p + ' größer als null sein.';
    });
    return falsch || modell;
  }

  /* Nur die Modelle einer Datei, z. B. einer .lib. Ergebnis: { modelle, fehler, andere } */
  function liesModelle(text) {
    var erg = { modelle: [], fehler: [], andere: 0 };
    logischeZeilen(text).forEach(function (z) {
      if (!/^\.model\s/i.test(z.text)) return;
      var m = liesModell(z.text);
      if (m === null) erg.andere++;
      else if (typeof m === 'string') erg.fehler.push('Zeile ' + z.nr + ': ' + m);
      else erg.modelle.push(m);
    });
    return erg;
  }

  function lies(text) {
    var ergebnis = { titel: '', elemente: [], modelle: [], lage: [], hinweise: [], fehler: [] };
    var namen = {}, bekannt = {}, logisch = logischeZeilen(text, function (z) { ergebnis.lage.push(z); });
    ergebnis.titel = String(logisch.titel || '').replace(/^\s*\*\s*/, '').trim();
    if (/^\s*[rvcd]\w*\s+\S+\s+\S+\s+\S+/i.test(logisch.titel || '')) {
      ergebnis.hinweise.push('Zeile 1 ist in Spice immer der Titel. Das Bauteil in dieser Zeile wurde deshalb übergangen.');
    }
    logisch.forEach(function (z) { var m = /^\.model\s+(\S+)/i.exec(z.text); if (m) bekannt[m[1].toUpperCase()] = true; });

    function knoten(k) { k = k.toLowerCase(); return k === 'gnd' ? '0' : k; }
    function istModell(name) { return !!bekannt[name.toUpperCase()] || !!SIM.bibliothek.finde(name); }

    logisch.some(function (zeile) {
      var t = zeile.text, wo = 'Zeile ' + zeile.nr + ': ';
      function fehler(f) { ergebnis.fehler.push(wo + f); return false; }
      if (!t) return false;

      if (t[0] === '.') {
        var befehl = t.slice(1).split(/\s+/)[0].toLowerCase();
        if (befehl === 'end') return true;
        if (befehl === 'model') {
          var m = liesModell(t);
          if (typeof m === 'string') return fehler(m);
          if (m) ergebnis.modelle.push(m);
        } else if (befehl === 'lib' || befehl === 'inc' || befehl === 'include') {
          ergebnis.hinweise.push(wo + 'Die Bibliothek wird nicht mitgeladen. Öffne sie vorher selbst über „Datei öffnen“.');
        } else if (befehl === 'ac' || befehl === 'dc') {
          ergebnis.hinweise.push(wo + '.' + befehl + ' wird noch nicht gerechnet.');
        } else if (['op', 'tran', 'title', 'backanno', 'options', 'option', 'temp'].indexOf(befehl) < 0) {
          ergebnis.hinweise.push(wo + '.' + befehl + ' wird in dieser Ausbaustufe übergangen.');
        }
        return false;
      }

      var teile = t.split(/\s+/), name = teile[0], art = name[0].toUpperCase(), transistor = art === 'Q' || art === 'M', el;
      if ('RVCDQM'.indexOf(art) < 0) return fehler(SPAETER[art] ? SPAETER[art] + ' ' + name + ' gibt es im Simulator noch nicht.' : 'Die Zeile ist nicht lesbar.');
      if (!NAME.test(name)) return fehler('Der Name ' + name + ' enthält unzulässige Zeichen.');
      if (transistor) {
        if (/\s[wl]=/i.test(t)) ergebnis.hinweise.push(wo + 'Länge und Breite des Kanals (L, W) von ' + name + ' werden nicht berücksichtigt.');
        teile = teile.filter(function (x) { return x.indexOf('=') < 0; });
      }
      if (teile.length < (transistor ? 5 : art === 'V' ? 3 : 4)) {
        return fehler('Bei ' + name + ' fehlen Angaben (' + (transistor ? 'drei' : 'zwei') + ' Knoten und ' + (transistor || art === 'D' ? 'ein Modell' : 'ein Wert') + ').');
      }
      if (namen[name.toUpperCase()]) return fehler('Der Name ' + name + ' kommt doppelt vor.');

      el = { name: name, art: art, knoten: teile.slice(1, transistor ? 4 : 3).map(knoten) };
      if (transistor) {
        /* Dazwischen kann noch ein vierter Knoten stehen, das Substrat (Bulk) */
        var vier = teile.length > 5 && !istModell(teile[4]);
        el.modellname = teile[vier ? 5 : 4];
        if (vier && art === 'M' && knoten(teile[4]) !== el.knoten[2]) ergebnis.hinweise.push(wo + 'Der Anschluss Bulk von ' + name + ' ist im Simulator immer mit Source verbunden.');
      } else if (art === 'D') el.modellname = teile[3];
      else if (art !== 'V') {
        el.wert = Z.liesSpice(teile[3].replace(/^[rc]=/i, ''));
        if (!(el.wert >= 0)) return fehler('Der Wert von ' + name + ' ist nicht lesbar.');
        if (el.wert === 0) { if (art === 'C') return fehler('Der Kondensator ' + name + ' hat den Wert null.'); el.wert = 1e-3; }
      } else {
        var rest = teile.slice(3).join(' '), sinus = /\bsine?\s*\(?([^)]*)\)?/i.exec(rest), puls = /\bpulse\s*\(?([^)]*)\)?/i.exec(rest), w;
        if (sinus) {
          w = sinus[1].trim().split(/[\s,]+/).map(Z.liesSpice);
          if (w.length < 3 || w.some(isNaN) || !(w[2] > 0)) return fehler('Die Angaben zur Sinusquelle ' + name + ' sind nicht lesbar (Gleichanteil, Scheitelwert, Frequenz).');
          el.wert = w[0]; el.sinus = { amplitude: w[1], f: w[2], phase: w[5] || 0 };
          if (w[3] || w[4]) ergebnis.hinweise.push(wo + 'Verzögerung und Dämpfung von ' + name + ' werden nicht berücksichtigt.');
        } else if (puls) {
          w = puls[1].trim().split(/[\s,]+/).map(Z.liesSpice);
          if (w.length < 7 || w.some(isNaN) || !(w[6] > 0)) return fehler('Die Angaben zur Rechteckquelle ' + name + ' sind nicht lesbar (zwei Spannungen, Verzögerung, zwei Flanken, Einschaltzeit, Periodendauer).');
          if (w[0] !== 0 || !(w[1] > 0)) return fehler('Die Rechteckquelle ' + name + ' muss zwischen 0 V und einer positiven Spannung wechseln.');
          el.wert = 0;
          el.puls = { hoch: w[1], f: Number((1 / w[6]).toPrecision(10)), tast: Number(Math.max(0, Math.min(1, (w[5] + (w[3] + w[4]) / 2) / w[6])).toPrecision(6)) };
          if (w[2]) ergebnis.hinweise.push(wo + 'Die Verzögerung von ' + name + ' wird nicht berücksichtigt.');
          if (w[3] + w[4] > 0.02 * w[6]) ergebnis.hinweise.push(wo + 'Die Flanken von ' + name + ' sind im Simulator senkrecht.');
        } else if (/\b(exp|pwl|sffm)\b/i.test(rest)) {
          return fehler('Die Quelle ' + name + ' hat eine Kurvenform, die es im Simulator noch nicht gibt.');
        } else {
          var gleich = /^(?:dc\s*=?\s*)?(\S+)/i.exec(rest);
          el.wert = !rest || /^ac\b/i.test(rest) ? 0 : Z.liesSpice(gleich[1]);
          if (!isFinite(el.wert)) return fehler('Der Wert von ' + name + ' ist nicht lesbar.');
        }
      }
      namen[name.toUpperCase()] = true;
      ergebnis.elemente.push(el);
      return false;
    });

    if (!ergebnis.elemente.length && !ergebnis.fehler.length) {
      ergebnis.fehler.push('In der Datei stehen keine Bauteile, die der Simulator kennt.');
    }
    return ergebnis;
  }

  SIM.netzliste = { schreibe: schreibe, lies: lies, liesModelle: liesModelle, modelltext: modelltext, buchstabe: buchstabe, NAME: NAME, PARAMETER: PARAMETER };
})();
