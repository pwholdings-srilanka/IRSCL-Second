(() => {
  'use strict';

  // ---------- UTF-8 Safe Base64 Decoder ----------
  function decodeBase64Utf8(input) {
    let b64 = String(input || '').trim();
    // Convert URL-safe Base64 and restore spaces turned into '+'
    b64 = b64.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
    const pad = b64.length % 4;
    if (pad === 2) b64 += '==';
    else if (pad === 3) b64 += '=';

    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  }

  // ---------- Number to Words (Matches Official Receipt Style) ----------
  // Example: 373.20 -> "THREE HUNDRED SEVENTY-THREE AND 20 / 100"
  const ONES = [
    '', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE',
    'TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN',
    'SEVENTEEN', 'EIGHTEEN', 'NINETEEN'
  ];
  const TENS = [
    '', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY'
  ];
  const SCALES = ['', 'THOUSAND', 'MILLION', 'BILLION', 'TRILLION'];

  function chunkToWords(num) {
    const parts = [];
    const hundreds = Math.floor(num / 100);
    const rem = num % 100;

    if (hundreds > 0) {
      parts.push(ONES[hundreds] + ' HUNDRED');
    }
    if (rem > 0) {
      if (rem < 20) {
        parts.push(ONES[rem]);
      } else {
        const t = Math.floor(rem / 10);
        const o = rem % 10;
        parts.push(o > 0 ? TENS[t] + '-' + ONES[o] : TENS[t]);
      }
    }
    return parts.join(' ');
  }

  function amountToReceiptWords(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) return '';

    const fixed = Math.round(num * 100);
    let whole = Math.floor(fixed / 100);
    const cents = fixed % 100;

    let wholeWords = '';
    if (whole === 0) {
      wholeWords = 'ZERO';
    } else {
      const groups = [];
      let scaleIdx = 0;
      while (whole > 0) {
        const chunk = whole % 1000;
        if (chunk > 0) {
          const chunkStr = chunkToWords(chunk);
          groups.unshift(SCALES[scaleIdx] ? chunkStr + ' ' + SCALES[scaleIdx] : chunkStr);
        }
        whole = Math.floor(whole / 1000);
        scaleIdx++;
      }
      wholeWords = groups.join(' ');
    }

    const centsStr = String(cents).padStart(2, '0');
    return `${wholeWords} AND ${centsStr} / 100`;
  }

  // ---------- Formatters ----------
  function formatDateDDMMYYYY(raw) {
    const str = String(raw || '').trim();
    if (!str) return '';
    // Convert YYYY-MM-DD -> DD/MM/YYYY
    const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
    if (iso) {
      return `${iso[3]}/${iso[2]}/${iso[1]}`;
    }
    return str;
  }

  function formatAmount(raw) {
    if (raw === '' || raw === null || raw === undefined) return '';
    const num = Number(raw);
    if (!Number.isFinite(num)) return String(raw);
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(num);
  }

  // ---------- Normalization ----------
  // Supports compact keys from Deluge:
  // { r, d, q, bk, br, rf, a, w, s, c }
  // as well as full readable keys.
  function normalizePayload(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const amountRaw = src.a ?? src.amount ?? '';
    const amountNum = amountRaw === '' ? '' : Number(amountRaw);
    const computedWords =
      src.w || src.amountWords || (amountRaw !== '' && Number.isFinite(amountNum)
        ? amountToReceiptWords(amountNum)
        : '');

    return {
      receiptNo: String(src.r ?? src.receiptNo ?? '').trim(),
      date: formatDateDDMMYYYY(src.d ?? src.date ?? ''),
      chequeNo: String(src.q ?? src.chequeNo ?? '').trim(),
      bank: String(src.bk ?? src.bank ?? '').trim(),
      branch: String(src.br ?? src.branch ?? '').trim(),
      receivedFrom: String(src.rf ?? src.receivedFrom ?? '').trim(),
      amount: amountRaw === '' ? '' : (Number.isFinite(amountNum) ? amountNum : String(amountRaw)),
      amountWords: String(computedWords).trim(),
      settlement: String(src.s ?? src.settlement ?? '').trim(),
      company: String(src.c ?? src.company ?? '').trim()
    };
  }

  // ---------- DOM References ----------
  const el = {
    modeBadge: document.getElementById('modeBadge'),
    toggleEditBtn: document.getElementById('toggleEditBtn'),
    loadSampleBtn: document.getElementById('loadSampleBtn'),
    printBtn: document.getElementById('printBtn'),
    editPanel: document.getElementById('editPanel'),

    // Display fields
    valReceiptNo: document.getElementById('valReceiptNo'),
    valDate: document.getElementById('valDate'),
    valChequeNo: document.getElementById('valChequeNo'),
    valBank: document.getElementById('valBank'),
    valBranch: document.getElementById('valBranch'),
    valReceivedFrom: document.getElementById('valReceivedFrom'),
    valAmount: document.getElementById('valAmount'),
    valAmountWords: document.getElementById('valAmountWords'),
    valSettlement: document.getElementById('valSettlement'),
    valCompany: document.getElementById('valCompany'),

    // Edit inputs
    inputReceiptNo: document.getElementById('inputReceiptNo'),
    inputDate: document.getElementById('inputDate'),
    inputChequeNo: document.getElementById('inputChequeNo'),
    inputBank: document.getElementById('inputBank'),
    inputBranch: document.getElementById('inputBranch'),
    inputReceivedFrom: document.getElementById('inputReceivedFrom'),
    inputAmount: document.getElementById('inputAmount'),
    inputAmountWords: document.getElementById('inputAmountWords'),
    inputSettlement: document.getElementById('inputSettlement'),
    inputCompany: document.getElementById('inputCompany')
  };

  function setTextSafe(node, value) {
    const text = String(value ?? '').trim();
    node.textContent = text ? text : '\u00A0';
  }

  let currentData = normalizePayload({});

  function renderReceipt(data) {
    currentData = data;
    setTextSafe(el.valReceiptNo, data.receiptNo);
    setTextSafe(el.valDate, data.date);
    setTextSafe(el.valChequeNo, data.chequeNo);
    setTextSafe(el.valBank, data.bank);
    setTextSafe(el.valBranch, data.branch);
    setTextSafe(el.valReceivedFrom, data.receivedFrom);
    setTextSafe(el.valAmount, formatAmount(data.amount));
    setTextSafe(el.valAmountWords, data.amountWords);
    setTextSafe(el.valSettlement, data.settlement);
    setTextSafe(el.valCompany, data.company);

    if (data.receiptNo) {
      document.title = `Official Receipt - ${data.receiptNo}`;
    } else {
      document.title = 'Official Receipt';
    }
  }

  function populateInputs(data) {
    el.inputReceiptNo.value = data.receiptNo;
    el.inputDate.value = data.date;
    el.inputChequeNo.value = data.chequeNo;
    el.inputBank.value = data.bank;
    el.inputBranch.value = data.branch;
    el.inputReceivedFrom.value = data.receivedFrom;
    el.inputAmount.value = data.amount === '' ? '' : String(data.amount);
    el.inputAmountWords.value = data.amountWords;
    el.inputSettlement.value = data.settlement;
    el.inputCompany.value = data.company;
  }

  function syncFromInputs(recalcWords) {
    const amountRaw = el.inputAmount.value.trim();
    let words = el.inputAmountWords.value;
    if (recalcWords) {
      words = amountRaw !== '' ? amountToReceiptWords(Number(amountRaw)) : '';
      el.inputAmountWords.value = words;
    }

    renderReceipt({
      receiptNo: el.inputReceiptNo.value.trim(),
      date: el.inputDate.value.trim(),
      chequeNo: el.inputChequeNo.value.trim(),
      bank: el.inputBank.value.trim(),
      branch: el.inputBranch.value.trim(),
      receivedFrom: el.inputReceivedFrom.value.trim(),
      amount: amountRaw === '' ? '' : Number(amountRaw),
      amountWords: words.trim(),
      settlement: el.inputSettlement.value.trim(),
      company: el.inputCompany.value.trim()
    });
  }

  // ---------- Event Bindings ----------
  el.toggleEditBtn.addEventListener('click', () => {
    const isHidden = el.editPanel.classList.toggle('hidden');
    el.toggleEditBtn.textContent = isHidden ? 'Edit Fields' : 'Hide Editor';
  });

  el.printBtn.addEventListener('click', () => {
    window.print();
  });

  el.loadSampleBtn.addEventListener('click', () => {
    const sample = normalizePayload({
      r: '186',
      d: '2012-11-08',
      q: 'CASH',
      bk: '',
      br: '',
      rf: 'MR D.S.K. SENADEERA',
      a: 373.20,
      s: 'SETTLEMENT OF ADVANCE PV 671 - FUEL FOR VEHICLE NO NA 3436 - TRAVELLING ALLOWANCE FOR PARTICIPATE IN AMPARA AWARENESS PROGRAMME',
      c: 'INSURANCE BOARD OF SRI LANKA'
    });
    renderReceipt(sample);
    populateInputs(sample);
    el.modeBadge.textContent = 'Sample Loaded';
  });

  const textInputs = [
    el.inputReceiptNo,
    el.inputDate,
    el.inputChequeNo,
    el.inputBank,
    el.inputBranch,
    el.inputReceivedFrom,
    el.inputAmountWords,
    el.inputSettlement,
    el.inputCompany
  ];
  textInputs.forEach((input) => {
    input.addEventListener('input', () => syncFromInputs(false));
  });

  el.inputAmount.addEventListener('input', () => syncFromInputs(true));

  // ---------- Load From URL Hash (#data=...) ----------
  function initFromHash() {
    const hashRaw = location.hash.startsWith('#') ? location.hash.slice(1) : location.hash;
    const params = new URLSearchParams(hashRaw);
    const encoded = params.get('data');
    const autoprint = params.get('autoprint') === '1';

    if (!encoded) {
      renderReceipt(normalizePayload({}));
      populateInputs(currentData);
      el.modeBadge.textContent = 'Manual / Preview Mode';
      el.editPanel.classList.remove('hidden');
      el.toggleEditBtn.textContent = 'Hide Editor';
      return;
    }

    try {
      const jsonStr = decodeBase64Utf8(encoded);
      const parsed = JSON.parse(jsonStr);
      const normalized = normalizePayload(parsed);
      renderReceipt(normalized);
      populateInputs(normalized);
      el.modeBadge.textContent = 'Loaded from Zoho Books';

      if (autoprint) {
        window.setTimeout(() => window.print(), 250);
      }
    } catch (err) {
      console.error('Failed to decode receipt payload:', err);
      el.modeBadge.textContent = 'Decode Error';
      el.editPanel.classList.remove('hidden');
      el.toggleEditBtn.textContent = 'Hide Editor';
    }
  }

  window.addEventListener('hashchange', initFromHash);
  initFromHash();
})();
