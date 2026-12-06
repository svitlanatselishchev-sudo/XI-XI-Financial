/* 11:11 Strategy: payout gap checker (Dec 2026).
   Everything runs in the visitor's browser. Files are read with FileReader and never sent anywhere:
   this script makes no network requests. Amounts are handled in integer cents. */
(function (root) {
  'use strict';

  /* ---------- Engine (pure functions, also used by the tests) ---------- */

  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
  var MON_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // Matching rules. A deposit may land up to 3 days before (time zones) and 10 days after the payout date.
  var WIN_BEFORE = 3, WIN_AFTER = 10;
  // Near match: same direction, within $10 or 2% of the payout, whichever is larger.
  var NEAR_MIN = 1000, NEAR_PCT = 0.02;
  // Timing: payouts within the last 3 days of the bank file, deposits within the first 3 days of the payout file.
  var EDGE = 3;

  function splitRows(text, d) {
    var rows = [], row = [], f = '', q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else { q = false; } }
        else { f += c; }
      } else if (c === '"' && f.trim() === '') { q = true; f = ''; }
      else if (c === d) { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (c !== '\r') { f += c; }
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }

  function parseCSV(text) {
    text = String(text || '').replace(/^﻿/, '');
    var sample = text.split(/\r?\n/).slice(0, 30).join('\n');
    var best = ',', bestScore = -1;
    [',', ';', '\t', '|'].forEach(function (d) {
      var counts = splitRows(sample, d).map(function (r) { return r.length; }).filter(function (n) { return n > 1; });
      if (!counts.length) return;
      var freq = {}, mode = 0, top = 0;
      counts.forEach(function (n) { freq[n] = (freq[n] || 0) + 1; if (freq[n] > top || (freq[n] === top && n > mode)) { top = freq[n]; mode = n; } });
      var score = top * mode;
      if (score > bestScore) { bestScore = score; best = d; }
    });
    return splitRows(text, best).filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  }

  function norm(h) { return String(h || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }

  var HEADER_WORDS = ['date', 'amount', 'total', 'net', 'description', 'payout', 'deposit', 'credit', 'debit', 'status', 'fee', 'fees',
    'charges', 'gross', 'type', 'memo', 'transaction', 'settlement', 'arrival', 'currency', 'balance', 'refunds', 'details', 'id'];

  // Finds the header row (bank files often start with a few lines of account details).
  function toTable(text) {
    var rows = parseCSV(text);
    if (!rows.length) return { headers: [], rows: [] };
    var hi = 0, i, j;
    for (i = 0; i < Math.min(rows.length, 25); i++) {
      var hits = 0, numeric = 0;
      for (j = 0; j < rows[i].length; j++) {
        var n = norm(rows[i][j]);
        if (!n) continue;
        if (parseAmount(rows[i][j]) !== null && !/[a-z]/i.test(rows[i][j])) numeric++;
        if (HEADER_WORDS.some(function (w) { return (' ' + n + ' ').indexOf(' ' + w + ' ') > -1; })) hits++;
      }
      if (hits >= 2 && numeric === 0) { hi = i; break; }
    }
    var headers = rows[hi].map(function (h) { return String(h).trim(); });
    var body = rows.slice(hi + 1).filter(function (r) { return r.length >= 2; });
    return { headers: headers, rows: body };
  }

  // Returns integer cents, or null.
  function parseAmount(v) {
    if (v === null || v === undefined) return null;
    var s = String(v).trim();
    if (!s) return null;
    var neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1).trim(); }
    if (/\bDR$/i.test(s)) { neg = true; s = s.replace(/\s*DR$/i, ''); }
    s = s.replace(/\s*CR$/i, '');
    if (/-$/.test(s)) { neg = !neg; s = s.slice(0, -1); }
    s = s.replace(/[^\d.,\-]/g, '');
    if (s.charAt(0) === '-') { neg = !neg; s = s.slice(1); }
    if (s.indexOf('-') > -1) return null;
    if (!/\d/.test(s)) return null;
    var lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
    if (lc > -1 && ld > -1) {
      s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else if (lc > -1) {
      s = (/,\d{1,2}$/.test(s) && s.split(',').length === 2) ? s.replace(',', '.') : s.replace(/,/g, '');
    }
    if ((s.match(/\./g) || []).length > 1) return null;
    var n = parseFloat(s);
    if (!isFinite(n)) return null;
    var c = Math.round(n * 100);
    return neg ? -c : c;
  }

  function dayNum(y, m, d) {
    if (y < 100) y += 2000;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    var t = Date.UTC(y, m - 1, d), dt = new Date(t);
    if (dt.getUTCMonth() !== m - 1) return null;
    return Math.round(t / 86400000);
  }

  function monthOf(name) { name = String(name).toLowerCase(); return MONTHS[name.slice(0, 4)] || MONTHS[name.slice(0, 3)] || 0; }

  // order: 'mdy' (US default) or 'dmy' for slash/dash dates.
  function parseDate(v, order) {
    var s = String(v || '').trim(), m, a, b;
    if (!s) return null;
    if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) return dayNum(+m[1], +m[2], +m[3]);
    if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})\b/))) return dayNum(+m[3], +m[2], +m[1]);
    if ((m = s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})\b/))) {
      a = +m[1]; b = +m[2];
      if (order === 'dmy' || (a > 12 && b <= 12)) return dayNum(+m[3], b, a);
      return dayNum(+m[3], a, b);
    }
    if ((m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,})\.?[\s,-]+(\d{2,4})/)) && monthOf(m[2])) return dayNum(+m[3], monthOf(m[2]), +m[1]);
    if ((m = s.match(/^(?:[A-Za-z]+,?\s+)?([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/)) && monthOf(m[1])) return dayNum(+m[3], monthOf(m[1]), +m[2]);
    return null;
  }

  function dateOrder(values) {
    for (var i = 0; i < values.length; i++) {
      var m = String(values[i] || '').trim().match(/^(\d{1,2})[\/-](\d{1,2})[\/-]\d{2,4}/);
      if (m && +m[1] > 12 && +m[2] <= 12) return 'dmy';
    }
    return 'mdy';
  }

  function fmtDate(n) {
    if (n === null || n === undefined) return '';
    var d = new Date(n * 86400000);
    return MON_NAMES[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear();
  }
  function isoDate(n) { return new Date(n * 86400000).toISOString().slice(0, 10); }

  function fmtMoney(c, cur) {
    if (c === null || c === undefined) return '';
    var v = c / 100;
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur || 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
    } catch (e) {
      return (v < 0 ? '-' : '') + Math.abs(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' ' + (cur || '');
    }
  }

  var PAYOUT_FIELDS = {
    date: ['arrival date utc', 'arrival date', 'deposit date', 'transfer date', 'payout date', 'settlement date', 'date paid', 'paid date', 'date'],
    net: ['net total', 'net amount', 'deposit amount', 'payout amount', 'transfer amount', 'amount deposited', 'total amount', 'total', 'net', 'amount'],
    gross: ['gross sales', 'charges', 'gross', 'gross amount', 'total collected', 'sales'],
    refunds: ['refunds', 'refund', 'refund amount'],
    chargebacks: ['chargebacks', 'chargeback', 'disputes', 'dispute'],
    adjustments: ['adjustments', 'adjustment'],
    reserves: ['reserved funds', 'reserves', 'reserve', 'held funds'],
    fees: ['fees', 'fee', 'processing fees', 'total fees', 'fee amount'],
    status: ['payout status', 'transfer status', 'status'],
    currency: ['currency', 'currency code'],
    type: ['type', 'transaction type']
  };
  var BANK_FIELDS = {
    date: ['posted date', 'posting date', 'post date', 'transaction date', 'date', 'effective date'],
    desc: ['description', 'transaction description', 'original description', 'memo', 'details', 'narrative', 'payee', 'name'],
    amount: ['amount', 'transaction amount', 'amount usd'],
    credit: ['credit', 'credits', 'credit amount', 'deposits', 'deposit', 'money in'],
    debit: ['debit', 'debits', 'debit amount', 'withdrawals', 'withdrawal', 'money out']
  };

  function guessColumns(headers, spec, order) {
    var hs = headers.map(norm), used = {}, out = {};
    (order || Object.keys(spec)).forEach(function (field) {
      var pats = spec[field], idx = -1, i, k;
      for (k = 0; k < pats.length && idx < 0; k++) for (i = 0; i < hs.length; i++) if (!used[i] && hs[i] === pats[k]) { idx = i; break; }
      for (k = 0; k < pats.length && idx < 0; k++) for (i = 0; i < hs.length; i++) if (!used[i] && (' ' + hs[i] + ' ').indexOf(' ' + pats[k] + ' ') > -1) { idx = i; break; }
      out[field] = idx;
      if (idx > -1) used[idx] = true;
    });
    return out;
  }
  function guessPayoutColumns(headers) {
    return guessColumns(headers, PAYOUT_FIELDS, ['date', 'net', 'gross', 'refunds', 'chargebacks', 'adjustments', 'reserves', 'fees', 'status', 'currency', 'type']);
  }
  function guessBankColumns(headers) {
    var g = guessColumns(headers, BANK_FIELDS, ['date', 'amount', 'credit', 'debit', 'desc']);
    if (g.amount > -1) { g.credit = -1; g.debit = -1; }
    return g;
  }

  function detectPlatform(headers) {
    var h = headers.map(norm), has = function (x) { return h.indexOf(x) > -1; };
    if (has('reserved funds') || (has('charges') && has('retried amount'))) return 'shopify';
    if (has('arrival date') || has('arrival date utc')) return 'stripe';
    if (has('settlement id') || has('settlement start date')) return 'amazon';
    if (has('balance impact') || (has('gross') && has('fee') && has('net') && has('transaction id'))) return 'paypal';
    return null;
  }

  var KEYWORDS = { shopify: 'SHOPIFY', square: 'SQUARE', stripe: 'STRIPE', paypal: 'PAYPAL', amazon: 'AMAZON, AMZN', toast: 'TOAST', other: '' };

  function classifyStatus(s) {
    s = String(s || '').toLowerCase();
    if (/fail|cancel|revers|return|declin/.test(s)) return 'failed';
    if (/transit|pending|scheduled|in progress|processing|upcoming/.test(s)) return 'transit';
    return 'paid';
  }

  function cell(r, i) { return i > -1 ? r[i] : undefined; }

  function buildPayouts(table, map, filter) {
    var out = [], skipped = 0, order = dateOrder(table.rows.map(function (r) { return cell(r, map.date); }));
    table.rows.forEach(function (r, ri) {
      if (filter && filter.col > -1 && filter.text) {
        if (String(cell(r, filter.col) || '').toLowerCase().indexOf(filter.text.toLowerCase()) < 0) return;
      }
      var net = parseAmount(cell(r, map.net)), date = parseDate(cell(r, map.date), order);
      if (net === null || date === null) { skipped++; return; }
      var amt = function (k) { var v = map[k] > -1 ? parseAmount(r[map[k]]) : null; return v === null ? 0 : v; };
      out.push({
        line: ri + 1, date: date, net: net,
        gross: amt('gross'), refunds: amt('refunds'), chargebacks: amt('chargebacks'), adjustments: amt('adjustments'),
        reserves: amt('reserves'), fees: amt('fees'),
        status: String(cell(r, map.status) || '').trim(), kind: map.status > -1 ? classifyStatus(cell(r, map.status)) : 'paid',
        cur: String(cell(r, map.currency) || '').trim().toUpperCase()
      });
    });
    // Some exports (PayPal withdrawals) show money leaving the platform as negative. Flip so payouts read positive.
    var neg = out.filter(function (p) { return p.net < 0; }).length, pos = out.filter(function (p) { return p.net > 0; }).length;
    var flipped = neg > pos;
    if (flipped) out.forEach(function (p) { ['net', 'gross', 'refunds', 'chargebacks', 'adjustments', 'reserves', 'fees'].forEach(function (k) { p[k] = -p[k]; }); });
    return { items: out, skipped: skipped, flipped: flipped };
  }

  function buildBank(table, map) {
    var out = [], skipped = 0, order = dateOrder(table.rows.map(function (r) { return cell(r, map.date); }));
    table.rows.forEach(function (r, ri) {
      var date = parseDate(cell(r, map.date), order), amt = null;
      if (map.amount > -1) amt = parseAmount(r[map.amount]);
      else if (map.credit > -1 || map.debit > -1) {
        var cr = map.credit > -1 ? parseAmount(r[map.credit]) : null, dr = map.debit > -1 ? parseAmount(r[map.debit]) : null;
        if (cr !== null || dr !== null) amt = Math.abs(cr || 0) - Math.abs(dr || 0);
      }
      if (date === null || amt === null || amt === 0) { skipped++; return; }
      out.push({ line: ri + 1, date: date, amt: amt, desc: String(cell(r, map.desc) || '').trim() });
    });
    return { items: out, skipped: skipped };
  }

  function sum(arr, f) { return arr.reduce(function (s, x) { return s + f(x); }, 0); }

  function reconcile(payouts, bank, keywordText) {
    var kws = String(keywordText || '').split(/[,|]/).map(function (k) { return k.trim().toLowerCase(); }).filter(Boolean);
    bank.forEach(function (b) { b.kw = kws.length ? kws.some(function (k) { return b.desc.toLowerCase().indexOf(k) > -1; }) : false; b.used = false; });
    var kwFound = bank.some(function (b) { return b.kw; });
    var live = payouts.filter(function (p) { return p.kind !== 'failed'; });
    var expected = payouts.filter(function (p) { return p.kind === 'paid'; });
    payouts.forEach(function (p) { p.match = null; p.result = null; });

    var pDates = live.map(function (p) { return p.date; }), bDates = bank.map(function (b) { return b.date; });
    var pStart = pDates.length ? Math.min.apply(null, pDates) : 0, pEnd = pDates.length ? Math.max.apply(null, pDates) : 0;
    var bStart = bDates.length ? Math.min.apply(null, bDates) : 0, bEnd = bDates.length ? Math.max.apply(null, bDates) : 0;
    var pool = bank.filter(function (b) { return b.date >= pStart - WIN_BEFORE && b.date <= pEnd + WIN_AFTER; });
    var inWin = function (p, b) { return b.date >= p.date - WIN_BEFORE && b.date <= p.date + WIN_AFTER; };
    var platformLike = function (b) { return kwFound ? b.kw : b.amt > 0; };

    // Pass 1: exact amount, to the cent. Prefer deposits that name the platform, then the nearest date.
    var pairs = [];
    expected.forEach(function (p) {
      pool.forEach(function (b) {
        if (b.amt === p.net && inWin(p, b)) pairs.push({ p: p, b: b, s1: (kwFound && !b.kw) ? 1 : 0, s2: Math.abs(b.date - (p.date + 1)) });
      });
    });
    pairs.sort(function (x, y) { return x.s1 - y.s1 || x.s2 - y.s2 || x.p.date - y.p.date; });
    pairs.forEach(function (x) { if (!x.p.result && !x.b.used) { x.p.result = 'matched'; x.p.match = x.b; x.b.used = true; } });

    // Pass 2: near matches on platform deposits (bank fee, conversion, partial hold).
    var near = [];
    expected.forEach(function (p) {
      if (p.result) return;
      var tol = Math.max(NEAR_MIN, Math.round(Math.abs(p.net) * NEAR_PCT));
      pool.forEach(function (b) {
        if (b.used || !platformLike(b) || !inWin(p, b) || (b.amt > 0) !== (p.net > 0)) return;
        var d = Math.abs(b.amt - p.net);
        if (d > 0 && d <= tol) near.push({ p: p, b: b, d: d, s2: Math.abs(b.date - (p.date + 1)) });
      });
    });
    near.sort(function (x, y) { return x.d - y.d || x.s2 - y.s2; });
    near.forEach(function (x) { if (!x.p.result && !x.b.used) { x.p.result = 'near'; x.p.match = x.b; x.b.used = true; } });

    // Remaining payouts: timing at the edges of the bank file, otherwise not found.
    expected.forEach(function (p) {
      if (p.result) return;
      if (p.date > bEnd - EDGE || p.date + WIN_AFTER < bStart) p.result = 'timing';
      else p.result = 'missing';
    });
    payouts.forEach(function (p) { if (p.kind === 'transit') p.result = 'transit'; if (p.kind === 'failed') p.result = 'failed'; });

    // Remaining platform deposits.
    var extra = [], early = [], other = [];
    pool.forEach(function (b) {
      if (b.used || !platformLike(b)) return;
      if (!kwFound) { b.result = 'other'; other.push(b); }
      else if (b.date < pStart + EDGE) { b.result = 'early'; early.push(b); }
      else if (b.date > pEnd + 1) { b.result = 'late'; early.push(b); }
      else { b.result = 'extra'; extra.push(b); }
    });

    var by = function (r) { return payouts.filter(function (p) { return p.result === r; }); };
    var matched = by('matched'), nearP = by('near'), missing = by('missing'), timing = by('timing'), transit = by('transit'), failed = by('failed');
    var diffTotal = sum(nearP, function (p) { return Math.abs(p.net - p.match.amt); });
    var curs = {};
    live.forEach(function (p) { if (p.cur) curs[p.cur] = 1; });

    // Gross-to-net bridge from the payout report itself.
    var br = { gross: 0, refunds: 0, chargebacks: 0, adjustments: 0, reserves: 0, fees: 0, other: 0, net: 0 };
    live.forEach(function (p) {
      var g = Math.abs(p.gross), rf = -Math.abs(p.refunds), cb = -Math.abs(p.chargebacks), fe = -Math.abs(p.fees), ad = p.adjustments;
      var base = g + rf + cb + fe + ad;
      // Reserves: keep the sign that ties the row out (exports differ on whether a hold is shown as + or -).
      var rs = Math.abs(p.net - (base + p.reserves)) <= Math.abs(p.net - (base - p.reserves)) ? p.reserves : -p.reserves;
      br.gross += g; br.refunds += rf; br.chargebacks += cb; br.fees += fe; br.adjustments += ad; br.reserves += rs;
      br.other += p.net - (base + rs); br.net += p.net;
    });

    var unexplainedDeposits = kwFound ? sum(extra, function (b) { return b.amt; }) : 0;
    return {
      kwFound: kwFound, keywords: kws,
      expectedCount: expected.length, expectedTotal: sum(expected, function (p) { return p.net; }),
      matched: matched, matchedTotal: sum(matched, function (p) { return p.net; }),
      near: nearP, diffTotal: diffTotal,
      missing: missing, missingTotal: sum(missing, function (p) { return p.net; }),
      timing: timing, timingTotal: sum(timing, function (p) { return p.net; }),
      transit: transit, transitTotal: sum(transit, function (p) { return p.net; }),
      failed: failed, failedTotal: sum(failed, function (p) { return p.net; }),
      extra: extra, extraTotal: sum(extra, function (b) { return b.amt; }),
      early: early, earlyTotal: sum(early, function (b) { return b.amt; }),
      other: other, otherTotal: sum(other, function (b) { return b.amt; }),
      gap: Math.abs(sum(missing, function (p) { return p.net; })) + diffTotal + Math.abs(unexplainedDeposits),
      gapCount: missing.length + nearP.length + (kwFound ? extra.length : 0),
      bridge: br, currencies: Object.keys(curs),
      pStart: pStart, pEnd: pEnd,
      eStart: expected.length ? Math.min.apply(null, expected.map(function (p) { return p.date; })) : pStart,
      eEnd: expected.length ? Math.max.apply(null, expected.map(function (p) { return p.date; })) : pEnd, bStart: bStart, bEnd: bEnd,
      outside: bank.length - pool.length
    };
  }

  var Engine = {
    parseCSV: parseCSV, toTable: toTable, parseAmount: parseAmount, parseDate: parseDate, dateOrder: dateOrder,
    guessPayoutColumns: guessPayoutColumns, guessBankColumns: guessBankColumns, detectPlatform: detectPlatform,
    buildPayouts: buildPayouts, buildBank: buildBank, reconcile: reconcile, fmtMoney: fmtMoney, fmtDate: fmtDate, isoDate: isoDate,
    KEYWORDS: KEYWORDS
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  root.GapCheckEngine = Engine;

  /* ---------- Sample files (fictional business) ---------- */

  var SAMPLE_PAYOUTS = [
    'Payout Date,Status,Charges,Refunds,Adjustments,Reserved Funds,Fees,Total,Currency',
    '2026-11-02,paid,1874.00,0.00,0.00,0.00,-63.35,1810.65,USD',
    '2026-11-05,paid,2412.50,-64.00,0.00,0.00,-78.96,2269.54,USD',
    '2026-11-07,paid,1398.25,0.00,0.00,0.00,-49.55,1348.70,USD',
    '2026-11-10,paid,3120.00,-129.00,0.00,-400.00,-99.48,2491.52,USD',
    '2026-11-12,paid,1765.40,0.00,0.00,0.00,-60.20,1705.20,USD',
    '2026-11-14,paid,1956.00,-48.50,0.00,0.00,-65.72,1841.78,USD',
    '2026-11-17,paid,2288.75,0.00,-101.00,0.00,-75.37,2112.38,USD',
    '2026-11-19,paid,1532.10,0.00,0.00,0.00,-53.43,1478.67,USD',
    '2026-11-21,paid,2470.00,-89.00,0.00,0.00,-80.63,2300.37,USD',
    '2026-11-24,paid,2896.30,0.00,0.00,150.00,-92.99,2953.31,USD',
    '2026-11-29,paid,3405.80,-212.00,0.00,0.00,-107.77,3086.03,USD',
    '2026-11-30,in_transit,1188.60,0.00,0.00,0.00,-43.47,1145.13,USD'
  ].join('\n');

  var SAMPLE_BANK = [
    'Juniper & Ash Home Goods (fictional) - Business Checking - Statement export',
    'Account ending 0000,,',
    '',
    'Date,Description,Amount',
    '11/02/2026,ACH DEBIT RENT PAYMENT,-2200.00',
    '11/03/2026,SHOPIFY PAYMENTS TRANSFER,612.55',
    '11/04/2026,SHOPIFY PAYMENTS TRANSFER,1810.65',
    '11/05/2026,CARD PURCHASE PACKAGING SUPPLY,-212.18',
    '11/06/2026,SHOPIFY PAYMENTS TRANSFER,2269.54',
    '11/09/2026,SHOPIFY PAYMENTS TRANSFER,1348.70',
    '11/09/2026,MOBILE CHECK DEPOSIT,450.00',
    '11/12/2026,SHOPIFY PAYMENTS TRANSFER,2491.52',
    '11/13/2026,SHOPIFY PAYMENTS TRANSFER,1705.20',
    '11/16/2026,ACH DEBIT INVENTORY SUPPLIER,-3400.00',
    '11/18/2026,SHOPIFY PAYMENTS TRANSFER,2112.38',
    '11/20/2026,SHOPIFY PAYMENTS TRANSFER,1478.67',
    '11/23/2026,SHOPIFY PAYMENTS TRANSFER,2291.37',
    '11/24/2026,USPS POSTAGE,-86.40',
    '11/25/2026,SHOPIFY PAYMENTS TRANSFER,2953.31',
    '11/27/2026,SHOPIFY PAYMENTS TRANSFER,118.40',
    '11/30/2026,INTEREST PAYMENT,2.14'
  ].join('\n');

  Engine.SAMPLE_PAYOUTS = SAMPLE_PAYOUTS;
  Engine.SAMPLE_BANK = SAMPLE_BANK;

  /* ---------- Page wiring ---------- */

  if (typeof document === 'undefined') return;

  var CAL = 'https://cal.com/xixistrategy?utm_source=xixistrategy.com&utm_medium=website&utm_campaign=payout-gap-checker';
  var state = { payout: null, bank: null, platform: null, result: null };

  function $(s, r) { return (r || document).querySelector(s); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function count(name) { try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: name, title: name, event: true }); } catch (e) { /* counting is optional */ } }

  var PAYOUT_LABELS = [['date', 'Payout or arrival date', true], ['net', 'Net payout amount', true], ['gross', 'Gross sales'], ['refunds', 'Refunds'],
    ['chargebacks', 'Chargebacks or disputes'], ['adjustments', 'Adjustments'], ['reserves', 'Reserves held or released'], ['fees', 'Fees'],
    ['status', 'Status'], ['currency', 'Currency']];
  var BANK_LABELS = [['date', 'Date', true], ['desc', 'Description', true], ['amount', 'Amount (one column)'], ['credit', 'Or: credits / deposits'], ['debit', 'Or: debits / withdrawals']];

  function setStatus(msg, isError) { var s = $('#g-status'); s.textContent = msg || ''; s.classList.toggle('is-error', !!isError); }

  function selectFor(headers, value, id) {
    var s = el('select'); s.id = id;
    s.appendChild(new Option('Not in this file', '-1'));
    headers.forEach(function (h, i) { s.appendChild(new Option(h || ('Column ' + (i + 1)), String(i))); });
    s.value = String(value);
    return s;
  }

  function renderMap(kind) {
    var f = state[kind], box = $('#g-map-' + kind), grid = $('.g-map-grid', box);
    grid.innerHTML = '';
    (kind === 'payout' ? PAYOUT_LABELS : BANK_LABELS).forEach(function (row) {
      var lab = el('label', 'g-field');
      lab.appendChild(el('span', '', esc(row[1]) + (row[2] ? ' <span class="g-req">(needed)</span>' : '')));
      var s = selectFor(f.table.headers, f.map[row[0]], 'g-' + kind + '-' + row[0]);
      s.addEventListener('change', function () { f.map[row[0]] = +s.value; describe(kind); updateReady(); });
      lab.appendChild(s); grid.appendChild(lab);
    });
    if (kind === 'payout') {
      var lab2 = el('label', 'g-field'); lab2.appendChild(el('span', '', 'Only use rows where this column…'));
      var fs = selectFor(f.table.headers, f.filter.col, 'g-filter-col');
      fs.addEventListener('change', function () { f.filter.col = +fs.value; describe(kind); updateReady(); });
      lab2.appendChild(fs); grid.appendChild(lab2);
      var lab3 = el('label', 'g-field'); lab3.appendChild(el('span', '', '…contains this text'));
      var ft = el('input'); ft.type = 'text'; ft.id = 'g-filter-text'; ft.value = f.filter.text; ft.placeholder = 'For example: withdrawal';
      ft.addEventListener('input', function () { f.filter.text = ft.value; describe(kind); });
      lab3.appendChild(ft); grid.appendChild(lab3);
    }
    box.hidden = false;
  }

  function describe(kind) {
    var f = state[kind], meta = $('#g-meta-' + kind), built, n, dates;
    if (kind === 'payout') { built = buildPayouts(f.table, f.map, f.filter); n = built.items.length; }
    else { built = buildBank(f.table, f.map); n = built.items.length; }
    dates = built.items.map(function (x) { return x.date; });
    var range = dates.length ? ' · ' + fmtDate(Math.min.apply(null, dates)) + ' to ' + fmtDate(Math.max.apply(null, dates)) : '';
    meta.textContent = n + (kind === 'payout' ? (n === 1 ? ' payout' : ' payouts') : (n === 1 ? ' bank line' : ' bank lines')) + ' read' + range + '.';
    f.count = n;
  }

  function choosePlatform(p, fromFile) {
    state.platform = p;
    var r = document.querySelector('input[name="g-platform"][value="' + p + '"]');
    if (r) r.checked = true;
    var kw = $('#g-keyword');
    if (kw && (!kw.dataset.touched || fromFile)) kw.value = KEYWORDS[p] || '';
    if (state.payout) {
      var f = state.payout;
      if (p === 'paypal' && f.map.type > -1 && !f.filter.text) { f.filter.col = f.map.type; f.filter.text = 'withdraw'; renderMap('payout'); describe('payout'); }
    }
  }

  function loadText(kind, text, name) {
    var table = toTable(text);
    var drop = $('#g-drop-' + kind);
    if (!table.headers.length || !table.rows.length) {
      drop.classList.add('is-error'); drop.classList.remove('is-loaded');
      setStatus('I could not read rows from ' + name + '. Please export it as a CSV file.', true);
      return;
    }
    var f = { name: name, table: table };
    if (kind === 'payout') {
      f.map = guessPayoutColumns(table.headers);
      f.filter = { col: -1, text: '' };
      state.payout = f;
      var plat = detectPlatform(table.headers);
      renderMap('payout');
      if (plat) choosePlatform(plat, true);
      else if (state.platform === 'paypal') choosePlatform('paypal', false);
    } else {
      f.map = guessBankColumns(table.headers);
      state.bank = f;
      renderMap('bank');
    }
    drop.classList.remove('is-error'); drop.classList.add('is-loaded');
    $('b', drop).textContent = name;
    $('small', drop).textContent = 'Loaded. Choose another file to replace it.';
    describe(kind);
    setStatus('');
    updateReady();
  }

  function readFile(kind, file) {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) { setStatus('That file is over 25 MB. Please export a shorter date range.', true); return; }
    var r = new FileReader();
    r.onload = function () { loadText(kind, r.result, file.name); };
    r.onerror = function () { setStatus('Your browser could not read ' + file.name + '.', true); };
    r.readAsText(file);
  }

  function updateReady() {
    var p = state.payout, b = state.bank, ok = false, why = '';
    if (!p || !b) why = '';
    else if (p.map.date < 0 || p.map.net < 0) why = 'Tell me which payout columns hold the date and the net amount.';
    else if (b.map.date < 0 || (b.map.amount < 0 && b.map.credit < 0 && b.map.debit < 0)) why = 'Tell me which bank columns hold the date and the amount.';
    else if (!p.count) why = 'No payout rows were read. Check the columns below the payout file.';
    else if (!b.count) why = 'No bank lines were read. Check the columns below the bank file.';
    else ok = true;
    $('#g-run').disabled = !ok;
    if (why) setStatus(why, true); else if (ok) setStatus('Ready. Both files stay on this device.');
  }

  function pill(kind) {
    return {
      missing: '<span class="g-pill g-pill--miss">Not in bank</span>', near: '<span class="g-pill g-pill--diff">Amount differs</span>',
      extra: '<span class="g-pill g-pill--extra">No payout found</span>', timing: '<span class="g-pill g-pill--time">Timing</span>',
      early: '<span class="g-pill g-pill--time">Timing</span>', late: '<span class="g-pill g-pill--time">Timing</span>',
      transit: '<span class="g-pill g-pill--time">In transit</span>', failed: '<span class="g-pill g-pill--time">Failed</span>',
      other: '<span class="g-pill g-pill--extra">Not checked</span>', matched: '<span class="g-pill g-pill--ok">Matched</span>'
    }[kind];
  }

  var GAP_KINDS = { missing: 1, near: 1, extra: 1 };
  function rowHTML(o, cur) {
    var diff = (o.payout !== null && o.bank !== null) ? o.bank - o.payout : (o.payout !== null ? -o.payout : o.bank);
    return '<li class="g-row"><span class="g-pill-cell">' + pill(o.kind) + '</span><span class="g-date">' + esc(fmtDate(o.date)) + '</span>' +
      '<span class="g-desc">' + esc(o.what) + (o.note ? '<small>' + esc(o.note) + '</small>' : '') + '</span>' +
      '<span class="g-num-cell"><span class="g-lbl">Payout report</span>' + (o.payout !== null ? esc(fmtMoney(o.payout, cur)) : '—') + '</span>' +
      '<span class="g-num-cell"><span class="g-lbl">Bank</span>' + (o.bank !== null ? esc(fmtMoney(o.bank, cur)) : '—') + '</span>' +
      '<span class="g-num-cell' + (diff < 0 && GAP_KINDS[o.kind] ? ' g-diff-neg' : '') + '"><span class="g-lbl">Difference</span>' + (o.kind === 'matched' ? esc(fmtMoney(0, cur)) : (GAP_KINDS[o.kind] ? esc(fmtMoney(diff, cur)) : '<span title="Not part of the gap">—</span>')) + '</span></li>';
  }

  function listHTML(items, cur) {
    if (!items.length) return '';
    return '<ul class="g-list"><li class="g-row g-row--head" aria-hidden="true"><span>Result</span><span>Date</span><span>What I found</span><span class="g-num-cell">Payout report</span><span class="g-num-cell">Bank</span><span class="g-num-cell">Difference</span></li>' +
      items.map(function (o) { return rowHTML(o, cur); }).join('') + '</ul>';
  }

  function exceptionRows(R) {
    var out = [];
    R.missing.forEach(function (p) { out.push({ kind: 'missing', date: p.date, what: 'Payout not found in this bank file', note: 'Line ' + p.line + ' of the payout report', payout: p.net, bank: null }); });
    R.near.forEach(function (p) { out.push({ kind: 'near', date: p.date, what: 'Likely this payout, but the amount differs', note: 'Bank ' + fmtDate(p.match.date) + ': ' + p.match.desc, payout: p.net, bank: p.match.amt }); });
    if (R.kwFound) R.extra.forEach(function (b) { out.push({ kind: 'extra', date: b.date, what: 'Bank deposit with no payout in the report', note: b.desc, payout: null, bank: b.amt }); });
    R.timing.forEach(function (p) { out.push({ kind: 'timing', date: p.date, what: 'Paid near the end of the bank file', note: 'Its deposit likely lands after ' + fmtDate(R.bEnd), payout: p.net, bank: null }); });
    R.early.forEach(function (b) { out.push({ kind: b.result, date: b.date, what: b.result === 'early' ? 'Deposit from a payout before the report starts' : 'Deposit from a payout after the report ends', note: b.desc, payout: null, bank: b.amt }); });
    R.transit.forEach(function (p) { out.push({ kind: 'transit', date: p.date, what: 'Still in transit per the report', note: 'Not expected in the bank yet', payout: p.net, bank: null }); });
    R.failed.forEach(function (p) { out.push({ kind: 'failed', date: p.date, what: 'Failed or canceled per the report', note: 'Not expected in the bank', payout: p.net, bank: null }); });
    out.sort(function (a, b) { return a.date - b.date; });
    return out;
  }

  function pct(part, whole) { return whole ? (Math.abs(part) / whole * 100).toFixed(1) + '%' : ''; }

  function render(R) {
    var cur = R.currencies.length === 1 ? R.currencies[0] : 'USD';
    var res = $('#g-results'), money = function (c) { return esc(fmtMoney(c, cur)); };
    var head;
    if (!R.gapCount && !R.timing.length) head = 'All ' + R.matched.length + ' payouts tie to your bank <em>to the cent</em>.';
    else if (!R.gapCount) head = R.matched.length + ' of ' + R.expectedCount + ' payouts tie to the cent. The rest is <em>timing</em>.';
    else head = R.matched.length + ' of ' + R.expectedCount + ' payouts tie to the cent. <em>' + money(R.gap) + '</em> doesn’t.';

    var html = '<p class="v-kicker">Your results</p><h2 class="g-headline" id="g-results-title" tabindex="-1">' + head + '</h2>';
    html += '<div class="g-tiles">' +
      '<div class="g-tile"><p>Payouts expected in the bank</p><strong>' + money(R.expectedTotal) + '</strong><p>' + R.expectedCount + ' payouts · ' + esc(fmtDate(R.eStart).replace(/, \d{4}$/, '')) + ' to ' + esc(fmtDate(R.eEnd).replace(/, \d{4}$/, '')) + '</p></div>' +
      '<div class="g-tile g-tile--ok"><p>Matched to the cent</p><strong>' + money(R.matchedTotal) + '</strong><p>' + R.matched.length + ' of ' + R.expectedCount + ' payouts</p></div>' +
      '<div class="g-tile g-tile--gap"><p>Gap to explain</p><strong>' + money(R.gap) + '</strong><p>' + R.gapCount + (R.gapCount === 1 ? ' item' : ' items') + '</p></div>' +
      '<div class="g-tile"><p>Timing at the edges</p><strong>' + money(Math.abs(R.timingTotal) + Math.abs(R.earlyTotal)) + '</strong><p>' + (R.timing.length + R.early.length) + ' items · usually clear the next month</p></div>' +
      '</div>';

    var ex = exceptionRows(R);
    html += '<div class="g-block"><h3>What doesn’t tie out</h3>';
    if (ex.length) html += '<p>Sorted by date. “Not in bank”, “Amount differs” and “No payout found” make up the gap. Timing and in-transit items usually clear the next month.</p>' + listHTML(ex, cur);
    else html += '<p>Nothing. Every payout in the report has a deposit for the same amount, and no platform deposit is left over.</p>';
    if (R.matched.length) {
      var m = R.matched.slice().sort(function (a, b) { return a.date - b.date; }).map(function (p) { return { kind: 'matched', date: p.date, what: 'Deposited ' + fmtDate(p.match.date), note: p.match.desc, payout: p.net, bank: p.match.amt }; });
      html += '<details class="g-more"><summary>Show the ' + R.matched.length + ' matched payouts</summary>' + listHTML(m, cur) + '</details>';
    }
    html += '</div>';

    var B = R.bridge;
    if (B.gross) {
      var line = function (label, v, cls) { return v ? '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label + '</td><td>' + money(v) + '</td><td>' + pct(v, B.gross) + '</td></tr>' : ''; };
      html += '<div class="g-block"><h3>From sales to your bank</h3><p>Per your payout report, including payouts still in transit. Each line below belongs on its own line in the books, not netted out of sales.</p>' +
        '<table class="g-bridge"><tbody>' + line('Gross sales', B.gross, 'g-first') + line('Refunds', B.refunds) + line('Chargebacks and disputes', B.chargebacks) +
        line('Adjustments', B.adjustments) + line(B.reserves < 0 ? 'Held in reserve' : 'Released from reserve', B.reserves) + line('Platform fees', B.fees) +
        line('Other items in the report', B.other) +
        '<tr class="g-total"><td>Net paid out</td><td>' + money(B.net) + '</td><td>' + pct(B.net, B.gross) + '</td></tr></tbody></table></div>';
    }

    var ins = [];
    if (B.gross) ins.push(['Revenue is the sale, not the deposit.', 'Sales in this report: ' + fmtMoney(B.gross, cur) + '. Paid out: ' + fmtMoney(B.net, cur) + '. If your books record deposits as sales, the ' + fmtMoney(B.gross - B.net, cur) + ' between them disappears. Under GAAP, a sale is generally recorded at its full amount, processing fees as an expense, and refunds as a reduction of sales.']);
    if (B.reserves < 0) ins.push(['Reserves are still your money.', fmtMoney(-B.reserves, cur) + ' is held by the platform, net of releases. Until it is paid out, it belongs on the balance sheet as an amount due from the platform, not as an expense.']);
    if (R.missing.length) ins.push(['A missing payout needs a trail.', fmtMoney(R.missingTotal, cur) + ' in payouts is not in this bank file. It may have gone to another account, failed and been retried, or been held back. A buyer’s accountant or your CPA will ask where it went.']);
    if (R.near.length) ins.push(['Small differences add up.', fmtMoney(R.diffTotal, cur) + ' in differences across ' + R.near.length + (R.near.length === 1 ? ' payout' : ' payouts') + '. Common causes: a bank fee, a currency conversion, or one payout split across two deposits.']);
    if (R.kwFound && R.extra.length) ins.push(['Not every platform deposit is a sale.', fmtMoney(R.extraTotal, cur) + ' reached the bank from the platform with no payout in this report. It could be a payout from another store or account, a released reserve, or a loan or advance. Each one is recorded differently.']);
    if (R.currencies.length > 1 || (R.currencies.length === 1 && R.currencies[0] !== 'USD')) ins.push(['Currency changes the math.', 'This report includes ' + R.currencies.join(', ') + '. Converted payouts rarely match a deposit to the cent, so they show up here as differences. Multi-currency payouts are my specialty.']);
    if (ins.length) html += '<div class="g-block"><h3>What this usually means</h3><div class="g-insights">' + ins.slice(0, 4).map(function (x) { return '<div class="g-insight"><h4>' + esc(x[0]) + '</h4><p>' + esc(x[1]) + '</p></div>'; }).join('') + '</div></div>';

    var notes = [];
    if (!R.kwFound) notes.push(R.keywords.length ? 'No bank line mentions “' + R.keywords.join('” or “') + '”, so I matched against every deposit and did not count leftover deposits in the gap.' : 'No bank keyword was set, so I matched against every deposit and did not count leftover deposits in the gap.');
    if (!R.kwFound && R.other.length) notes.push(R.other.length + ' other deposits in the same dates (' + fmtMoney(R.otherTotal, cur) + ') were not checked. Add the word your bank uses for this platform to check them.');
    if (R.outside) notes.push(R.outside + ' bank lines fall outside the payout dates and were not checked.');
    if (state.payout && state.payout.flipped) notes.push('Your payout report shows payouts as negative amounts, so I read them as money paid out to you.');

    html += '<div class="g-next"><div class="p-side"><h3>Want every gap explained?</h3><p>Book a 15-minute fit call and bring these results. I’ll tell you plainly whether a Payout Tie-Out fits, and what it would cover.</p>' +
      '<a class="v-btn v-btn--brass" href="' + CAL + '&utm_content=results" target="_blank" rel="noopener" data-goatcounter-click="book-call-gapcheck-results">Book a 15-minute fit call<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>' +
      '<div class="g-actions"><button type="button" class="g-linkbtn" id="g-download">Download these results (CSV)</button><button type="button" class="g-linkbtn" id="g-restart">Check other files</button></div></div>' +
      (notes.length ? '<p class="g-note">' + notes.map(esc).join(' ') + '</p>' : '') +
      '<p class="g-note">This is a quick check of two files, not a reconciliation, review or audit. It reads dates and amounts only and can’t see accounts it wasn’t given. Results stay in this tab until you close it.</p></div>';

    res.innerHTML = html;
    res.hidden = false;
    var empty = $('#g-results-empty'); if (empty) empty.hidden = true;
    $('#g-download').addEventListener('click', function () { download(R, cur); });
    $('#g-restart').addEventListener('click', function () { $('#check').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    var h = $('#g-results-title');
    res.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    setTimeout(function () { h.focus({ preventScroll: true }); }, 300);
  }

  function csvCell(v) { v = String(v === null || v === undefined ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }

  function download(R, cur) {
    var label = { missing: 'Not in bank', near: 'Amount differs', extra: 'No payout found', timing: 'Timing', early: 'Timing', late: 'Timing', transit: 'In transit', failed: 'Failed', matched: 'Matched' };
    var rows = exceptionRows(R);
    R.matched.forEach(function (p) { rows.push({ kind: 'matched', date: p.date, what: 'Deposited ' + fmtDate(p.match.date), note: p.match.desc, payout: p.net, bank: p.match.amt }); });
    var lines = [['Result', 'Date', 'What I found', 'Detail', 'Payout report', 'Bank', 'Difference'].join(',')];
    rows.forEach(function (o) {
      var diff = o.kind === 'matched' ? 0 : (o.payout !== null && o.bank !== null ? o.bank - o.payout : (o.payout !== null ? -o.payout : o.bank));
      lines.push([label[o.kind], isoDate(o.date), o.what, o.note, o.payout === null ? '' : (o.payout / 100).toFixed(2), o.bank === null ? '' : (o.bank / 100).toFixed(2), (diff / 100).toFixed(2)].map(csvCell).join(','));
    });
    lines.push('');
    lines.push(['Summary', '', 'Gap to explain', '', '', '', (R.gap / 100).toFixed(2)].map(csvCell).join(','));
    lines.push(['Summary', '', 'Matched to the cent', R.matched.length + ' of ' + R.expectedCount, '', '', (R.matchedTotal / 100).toFixed(2)].map(csvCell).join(','));
    lines.push(['Note', '', 'Quick check of two files by the 11:11 Strategy payout gap checker. Not a reconciliation, review or audit.', '', '', '', ''].map(csvCell).join(','));
    saveText('payout-gap-check-results.csv', lines.join('\r\n'));
    count('gapcheck-download');
  }

  function saveText(name, text) {
    var blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function run() {
    var p = state.payout, b = state.bank;
    if (!p || !b) return;
    var P = buildPayouts(p.table, p.map, p.filter), Bk = buildBank(b.table, b.map);
    p.flipped = P.flipped;
    if (!P.items.filter(function (x) { return x.kind === 'paid'; }).length) { setStatus('No paid payouts were found in the report. Check the status and filter columns.', true); return; }
    var R = reconcile(P.items, Bk.items, $('#g-keyword').value);
    state.result = R;
    render(R);
    count('gapcheck-run');
  }

  function init() {
    var root = $('#check');
    if (!root) return;
    ['payout', 'bank'].forEach(function (kind) {
      var drop = $('#g-drop-' + kind), input = $('input', drop);
      input.addEventListener('change', function () { readFile(kind, input.files[0]); input.value = ''; });
      ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-over'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove('is-over'); }); });
      drop.addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files[0]) readFile(kind, e.dataTransfer.files[0]); });
    });
    document.querySelectorAll('input[name="g-platform"]').forEach(function (r) {
      r.addEventListener('change', function () { if (r.checked) choosePlatform(r.value, false); });
    });
    $('#g-keyword').addEventListener('input', function () { this.dataset.touched = '1'; });
    $('#g-run').addEventListener('click', run);
    document.querySelectorAll('[data-sample]').forEach(function (btn) { btn.addEventListener('click', function () {
      $('#g-keyword').dataset.touched = '';
      loadText('payout', SAMPLE_PAYOUTS, 'sample-shopify-payouts-nov-2026.csv');
      loadText('bank', SAMPLE_BANK, 'sample-bank-checking-nov-2026.csv');
      count('gapcheck-sample');
      run();
    }); });
    $('#g-sample-dl').addEventListener('click', function () {
      saveText('sample-shopify-payouts-nov-2026.csv', SAMPLE_PAYOUTS);
      setTimeout(function () { saveText('sample-bank-checking-nov-2026.csv', SAMPLE_BANK); }, 400);
      count('gapcheck-sample-download');
    });
    choosePlatform('shopify', false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : this);
