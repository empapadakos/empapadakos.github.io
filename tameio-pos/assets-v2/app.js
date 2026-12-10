(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const screens = ['lock-screen', 'dispatcher-screen', 'input-overlay', 'workspace', 'receipt', 'recovery', 'history-screen'];
  const methods = {cash:'Μετρητά', card:'Κάρτα', phone:'Τηλεφωνική'};
  const prefix = 'tameio-pages.v1.';
  const pendingPrefix = prefix + 'pending.';
  const money = new Intl.NumberFormat('el-GR',{style:'currency',currency:'EUR'});
  const euros = cents => money.format(cents / 100);
  const readSession = key => { try {return JSON.parse(sessionStorage.getItem(prefix + key));} catch {return null;} };
  const writeSession = (key, value) => {
    try {
      if (value === null) sessionStorage.removeItem(prefix + key);
      else sessionStorage.setItem(prefix + key, JSON.stringify(value));
    } catch { /* An active tab can still use its in-memory session. */ }
  };
  const formatTyped = value => value.replace('.', ',');
  let token = readSession('token');
  let draft = readSession('draft'), pending = null, receipt = readSession('receipt');
  let screen = '', roster = [], rosterState = 'loading', statsRequest = null;
  let busy = false, changeTender = false, entry = '', messageTimer, statsSequence = 0;

  function cents(input) {
    if (!/^\d{1,9}(?:\.\d{0,2})?$/.test(input)) return null;
    const [whole, fraction=''] = input.split('.');
    return Number(whole)*100 + Number(fraction.padEnd(2,'0'));
  }

  function show(next) {
    if (screen === 'history-screen' && next !== screen) window.CashierHistory.close();
    screen = next;
    for (const id of screens) byId(id).hidden = id !== next;
    notify('');
    if (next === 'lock-screen') byId('pos-pin-input').focus();
  }

  function notify(message) {
    clearTimeout(messageTimer);
    const el = byId('status');
    el.textContent = message;
    el.hidden = !message;
    if (message) messageTimer = setTimeout(() => {el.hidden = true;}, 8500);
  }

  function saveDraft() {
    writeSession('draft', draft);
  }

  function forgetSession() {
    token = null;
    writeSession('token', null);
    roster = [];
    rosterState = 'loading';
    byId('pos-pin-input').value = '';
    show('lock-screen');
    notify('Η συνεδρία έληξε. Ξεκλείδωσε το ταμείο για να συνεχίσεις.');
  }

  function draftFor(method) {
    return {method, seller:'', amount:'', tender:'', orderNumber:'', unknown:false, stage: method === 'card' ? 'sale' : 'entry'};
  }

  function renderKeys(id, keys, className) {
    const target = byId(id);
    for (const key of keys) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = className;
      button.dataset.key = key;
      button.textContent = key === '.' ? ',' : key;
      if (key === '⌫') button.setAttribute('aria-label','Διαγραφή ψηφίου');
      if (key === 'C') button.setAttribute('aria-label','Καθαρισμός');
      if (key === 'OK') button.id = 'input-ok';
      target.appendChild(button);
    }
  }

  function appendKey(value, key, digitsOnly=false) {
    if (key === 'C') return '';
    if (key === '⌫') return value.slice(0,-1);
    if (!/^[\d.]$/.test(key) || (digitsOnly && key === '.')) return value;
    if (digitsOnly) return value.length < 24 ? value + key : value;
    const next = (value || (key === '.' ? '0' : '')) + key;
    return /^\d{1,9}(?:\.\d{0,2})?$/.test(next) ? next : value;
  }

  function openEntry(editing=false) {
    changeTender = editing;
    entry = draft.method === 'cash' ? draft.tender : draft.orderNumber;
    byId('input-label').textContent = draft.method === 'cash' ? 'ΠΟΣΟ ΑΠΟ ΠΕΛΑΤΗ (€)' : 'ΑΡΙΘΜΟΣ ΠΑΡΑΓΓΕΛΙΑΣ';
    const decimalKey = byId('entry-pad').querySelector('[data-key="."]');
    decimalKey.disabled = draft.method === 'phone';
    show('input-overlay');
    updateEntry();
  }

  function updateEntry() {
    byId('input-val').textContent = formatTyped(entry);
    byId('input-ok').disabled = draft.method === 'phone' ? !entry : !(cents(entry) > 0);
  }

  function setEntry(key) {
    if (key === 'OK') {
      if (!byId('input-ok').disabled) {
        draft.stage = 'sale';
        if (draft.method === 'cash') draft.tender = entry;
        else draft.orderNumber = entry;
        changeTender = false;
        saveDraft();
        openSale();
      }
      return;
    }
    entry = appendKey(entry, key, draft.method === 'phone');
    if (!changeTender) {
      if (draft.method === 'cash') draft.tender = entry;
      else draft.orderNumber = entry;
      saveDraft();
    }
    updateEntry();
  }

  function hasSale() {
    const total = cents(draft.amount);
    return draft.unknown === true && total > 0 && roster.some(person => person.name === draft.seller) &&
      (draft.method !== 'cash' || cents(draft.tender) >= total) &&
      (draft.method !== 'phone' || /^\d{1,24}$/.test(draft.orderNumber));
  }

  function renderSale() {
    byId('type-label').textContent = 'ΤΥΠΟΣ: ' + methods[draft.method].toUpperCase();
    const total = cents(draft.amount) || 0;
    byId('display').textContent = draft.amount ? '€ ' + formatTyped(draft.amount) : '€ 0,00';
    byId('change-due').hidden = draft.method !== 'cash';
    if (draft.method === 'cash') {
      const tendered = cents(draft.tender) || 0;
      byId('edit-tender').textContent = 'Έδωσε ' + euros(tendered) + ' · Διόρθωση';
      byId('change-caption').textContent = tendered < total ? 'Υπόλοιπο' : 'Ρέστα';
      byId('change-value').textContent = total ? euros(Math.abs(tendered - total)) : '—';
      byId('change-due').classList.toggle('short', tendered < total);
    }
    byId('order-summary').hidden = draft.method !== 'phone';
    byId('order-summary').textContent = '📞 Παραγγελία #' + draft.orderNumber;
    byId('btn-unk').setAttribute('aria-pressed',String(draft.unknown === true));
    byId('reg-btn').disabled = busy || !hasSale();
  }

  function element(tag, text, cls) {
    const node = document.createElement(tag);
    if (text !== '') node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }

  function renderRoster() {
    const sellers = byId('employee-list'), ranking = byId('leaderboard');
    sellers.replaceChildren();
    ranking.replaceChildren();
    for (const person of roster) {
      const button = element('button', person.name, 'btn-emp');
      button.type = 'button';
      button.dataset.seller = person.name;
      button.setAttribute('aria-pressed',String(draft.seller === person.name));
      if (/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(person.color || '')) button.style.backgroundColor = person.color;
      sellers.appendChild(button);
    }
    const selected = roster.find(person => person.name === draft.seller);
    byId('today-title').hidden = !selected;
    byId('seller-today').textContent = selected ? selected.count + ' πωλήσεις · ' + euros(selected.totalCents) : '';
    const rosterStatus = byId('roster-status');
    rosterStatus.hidden = rosterState === 'ready' && roster.length > 0;
    rosterStatus.querySelector('span').textContent = rosterState === 'loading' ? 'Φόρτωση πωλητών…' :
      rosterState === 'error' ? 'Η κατάταξη χρειάζεται ανανέωση.' : 'Δεν βρέθηκαν ενεργοί πωλητές.';
    byId('reload-stats').hidden = rosterState === 'loading';

    const sorted = [...roster].sort((a,b) => b.totalCents - a.totalCents);
    sorted.forEach((person, i) => ranking.appendChild(rankCard(person, i+1)));
  }

  function rankCard(person, place, previousTotal) {
    const card = element('div','','rank-card'), row = element('div','','rank-row');
    const name = element('span', place + '. ' + person.name,'rank-name');
    if (/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(person.color || '')) {
      const dot = element('span','','rank-dot');
      dot.style.backgroundColor = person.color;
      name.prepend(dot);
    }
    name.appendChild(element('small',' (' + person.count + ')' + (person.fire ? ' 🔥' : '')));
    row.append(name, element('strong',euros(person.totalCents),'rank-total'));
    card.appendChild(row);
    if (Number.isFinite(person.targetCents) && person.targetCents > 0) {
      const percent = person.totalCents / person.targetCents * 100;
      const level = percent >= 100 ? 'fire' : percent >= (person.tGreen ?? 75) ? 'green' :
        percent >= (person.tOrange ?? 50) ? 'orange' : percent >= (person.tYellow ?? 25) ? 'yellow' : 'red';
      const bar = element('div','','progress-bar'), fill = element('div','','progress-fill bg-' + level);
      const width = Math.min(100, Math.max(0, percent)) + '%';
      fill.style.width = Number.isFinite(previousTotal) ? Math.min(100, Math.max(0, previousTotal / person.targetCents * 100)) + '%' : width;
      if (Number.isFinite(previousTotal)) requestAnimationFrame(() => requestAnimationFrame(() => {fill.style.width = width;}));
      bar.appendChild(fill);
      card.appendChild(bar);
    }
    return card;
  }

  function openSale() {
    show('workspace');
    renderRoster();
    renderSale();
    refreshStats();
  }

  async function refreshStats(force=false) {
    if (!token || (statsRequest && !force) || document.hidden) return;
    const serial = ++statsSequence;
    const requestedToken = token;
    statsRequest = requestedToken;
    try {
      const reply = await window.POSAPI.stats(requestedToken);
      if (token !== requestedToken || statsSequence !== serial) return;
      if (!Array.isArray(reply?.sellers) || reply.sellers.some(row => typeof row.name !== 'string' ||
          !Number.isSafeInteger(row.totalCents) || !Number.isSafeInteger(row.count))) throw Error('Μη έγκυρη κατάταξη.');
      roster = reply.sellers;
      rosterState = 'ready';
    } catch (error) {
      if (token !== requestedToken || statsSequence !== serial) return;
      rosterState = 'error';
      if (error.code === 'AUTH' && !busy) forgetSession();
    } finally {
      if (statsSequence === serial) {
        statsRequest = null;
        if (screen === 'workspace') {renderRoster(); renderSale();}
        if (screen === 'receipt') renderReceiptRanking();
      }
    }
  }

  function home() {
    draft = null;
    saveDraft();
    changeTender = false;
    show('dispatcher-screen');
  }

  function openHistory() {
    if (!token || !['workspace','dispatcher-screen'].includes(screen)) return;
    if (!window.CashierHistory) {
      notify('Δεν φορτώθηκε το ιστορικό. Ανανέωσε τη σελίδα.');
      return;
    }
    const fromSale = screen === 'workspace';
    show('history-screen');
    window.CashierHistory.open({
      getToken: () => token,
      onSessionExpired: forgetSession,
      onBack: () => {
        if (fromSale && draft) openSale(); else home();
        byId(fromSale ? 'sale-history' : 'open-history').focus();
      }
    });
  }

  function nextPending() {
    for (let i=0; i<localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(pendingPrefix)) {
        const payload = JSON.parse(localStorage.getItem(key));
        if (!payload || payload.id !== key.slice(pendingPrefix.length) || !Object.hasOwn(methods,payload.method)) {
          throw Error('Απαιτείται έλεγχος της προηγούμενης συναλλαγής σε αυτό το tablet.');
        }
        return payload;
      }
    }
    return null;
  }

  function recover(message) {
    show('recovery');
    const chosen = pending;
    byId('recovery-summary').textContent = chosen ? chosen.seller + ' · ' + methods[chosen.method] + ' · ' + euros(chosen.amountCents) : '';
    byId('recovery-change').hidden = chosen?.method !== 'cash';
    byId('recovery-change-value').textContent = chosen?.method === 'cash' ? euros(chosen.tenderedCents-chosen.amountCents) : '';
    byId('recovery-explanation').textContent = message || 'Η αποστολή διακόπηκε. Έλεγξε αν το ταμείο έχει ήδη καταχωρήσει την πώληση.';
    byId('retry-sale').disabled = !chosen || busy;
  }

  function renderReceiptRanking() {
    const output = byId('receipt-ranking');
    if (rosterState !== 'ready') {
      output.textContent = rosterState === 'error' ? 'Η κατάταξη χρειάζεται ανανέωση.' : 'Ανανέωση κατάταξης…';
      return;
    }
    const sorted = [...roster].sort((a,b) => b.totalCents - a.totalCents);
    const place = sorted.findIndex(row => row.name === receipt.seller);
    if (place < 0) {output.replaceChildren();return;}
    output.replaceChildren(element('div','Σήμερα','title'),rankCard(sorted[place], place+1, receipt.previousTotal));
  }

  function showReceipt() {
    show('receipt');
    byId('receipt-ranking').textContent = 'Ανανέωση κατάταξης…';
    byId('receipt-summary').textContent = receipt.seller + ' · ' + methods[receipt.method] + ' · ' + euros(receipt.amountCents);
    byId('receipt-change').hidden = receipt.method !== 'cash';
    byId('receipt-change-value').textContent = euros(receipt.changeCents);
    byId('receipt-order').hidden = receipt.method !== 'phone';
    byId('receipt-order').textContent = '📞 Παραγγελία #' + receipt.orderNumber;
  }

  function resume() {
    try {pending = nextPending();} catch (error) {recover(error.message);return;}
    if (pending) {recover();return;}
    if (receipt) {showReceipt();refreshStats(true);return;}
    if (draft && Object.hasOwn(methods, draft.method)) {
      if (draft.stage === 'sale') openSale();
      else openEntry();
    } else home();
    refreshStats();
  }

  function currentPayload() {
    return {
      id:crypto.randomUUID(), seller:draft.seller, method:draft.method,
      amountCents:cents(draft.amount), tenderedCents:draft.method === 'cash' ? cents(draft.tender) : 0,
      orderNumber:draft.method === 'phone' ? draft.orderNumber : ''
    };
  }

  function formFrom(payload) {
    draft = draftFor(payload.method);
    draft.seller = payload.seller;
    draft.unknown = true;
    draft.amount = (payload.amountCents / 100).toFixed(2);
    draft.tender = payload.method === 'cash' ? (payload.tenderedCents / 100).toFixed(2) : '';
    draft.orderNumber = payload.orderNumber;
    draft.stage = 'sale';
    saveDraft();
  }

  async function sendSale() {
    if (busy || !token) return;
    if (!pending) {
      if (!draft || !hasSale()) return;
      try {
        const prior = nextPending();
        if (prior) {pending = prior;recover();return;}
        const payload = currentPayload();
        localStorage.setItem(pendingPrefix + payload.id,JSON.stringify(payload));
        pending = payload;
      } catch {
        notify('Ενεργοποίησε την τοπική αποθήκευση του browser για να προστατεύεται η καταχώρηση.');
        return;
      }
    }
    const sale = pending;
    busy = true;
    if (screen === 'workspace') {
      byId('reg-btn').disabled = true;
      byId('reg-btn').textContent = 'Καταχωρείται…';
      byId('workspace').inert = true;
    } else recover('Αποστέλλεται η πώληση…');
    try {
      const reply = await window.POSAPI.sale(token,sale);
      const change = sale.method === 'cash' ? sale.tenderedCents - sale.amountCents : 0;
      if (reply?.id !== sale.id || reply.amountCents !== sale.amountCents ||
          reply.changeCents !== change || reply.tenderedCents !== sale.tenderedCents) throw Error('Δεν επιβεβαιώθηκαν τα ποσά της πώλησης.');
      receipt = {...sale, changeCents:change, previousTotal:roster.find(person => person.name === sale.seller)?.totalCents};
      writeSession('receipt',receipt);
      draft = null;
      saveDraft();
      localStorage.removeItem(pendingPrefix + sale.id);
      pending = null;
      showReceipt();
      refreshStats(true);
    } catch (error) {
      if (error.code === 'AUTH') {forgetSession();return;}
      if (['INVALID','LIMIT'].includes(error.code)) {
        localStorage.removeItem(pendingPrefix + sale.id);
        pending = null;
        formFrom(sale);
        openSale();
        notify(error.message);
      } else {
        recover((error.message ? error.message + ' ' : '') + 'Η επανάληψη χρησιμοποιεί τον ίδιο αριθμό συναλλαγής.');
      }
    } finally {
      busy = false;
      byId('workspace').inert = false;
      byId('reg-btn').textContent = 'ΚΑΤΑΧΩΡΗΣΗ';
      if (screen === 'recovery') byId('retry-sale').disabled = !pending;
      if (screen === 'workspace') renderSale();
    }
  }

  function keyPressed(key) {
    if (busy) return;
    if (screen === 'lock-screen') {
      const pin = byId('pos-pin-input');
      pin.value = appendKey(pin.value,key,true);
    } else if (screen === 'input-overlay') setEntry(key);
    else if (screen === 'workspace') {
      draft.amount = appendKey(draft.amount,key);
      saveDraft();
      renderSale();
    }
  }

  const digits = ['1','2','3','4','5','6','7','8','9'];
  renderKeys('pin-pad',[...digits,'C','0','⌫'],'lock-btn');
  renderKeys('entry-pad',[...digits,'0','.','C','OK'],'input-btn');
  renderKeys('sale-pad',[...digits,'.','0','C'],'btn-num');

  byId('login-form').addEventListener('submit',async event => {
    event.preventDefault();
    if (busy) return;
    const input = byId('pos-pin-input');
    const pin = input.value;
    if (!pin) return;
    busy = true;
    byId('unlock-btn').disabled = true;
    try {
      const response = await window.POSAPI.login(pin);
      if (typeof response?.token !== 'string' || !response.token) throw Error('Δεν επιβεβαιώθηκε το ξεκλείδωμα.');
      token = response.token;
      writeSession('token',token);
      input.value = '';
      resume();
    } catch (error) {
      if (error.code === 'PIN') input.value = '';
      notify(error.message || 'Το ξεκλείδωμα απέτυχε. Δοκίμασε ξανά.');
    } finally {
      busy = false;
      byId('unlock-btn').disabled = false;
      if (screen === 'workspace') renderSale();
      if (screen === 'recovery') byId('retry-sale').disabled = !pending;
    }
  });

  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled || busy) return;
    if (button.dataset.key) {keyPressed(button.dataset.key);return;}
    if (screen === 'dispatcher-screen' && Object.hasOwn(methods, button.dataset.method)) {
      draft = draftFor(button.dataset.method);
      saveDraft();
      if (draft.stage === 'entry') openEntry(); else openSale();
    } else if (button.id === 'input-back') {
      if (changeTender) openSale(); else home();
    } else if (button.dataset.seller && screen === 'workspace') {
      draft.seller = button.dataset.seller;
      saveDraft();
      renderRoster();
      renderSale();
    } else if (button.id === 'btn-unk' && screen === 'workspace') {
      draft.unknown = true;
      saveDraft();
      renderSale();
    } else if (button.id === 'open-history' || button.id === 'sale-history') openHistory();
    else if (button.id === 'edit-tender') openEntry(true);
    else if (button.id === 'reload-stats') refreshStats();
    else if (button.id === 'back-home') home();
    else if (button.id === 'reg-btn' || button.id === 'retry-sale') sendSale();
    else if (button.id === 'receipt-next') {
      receipt = null;
      writeSession('receipt',null);
      resume();
    }
  });

  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || busy || screen === 'lock-screen') return;
    if (screen !== 'workspace' && screen !== 'input-overlay') return;
    if (screen === 'input-overlay' && event.key === 'Enter' && !event.target.matches('button')) {
      event.preventDefault();
      setEntry('OK');
      return;
    }
    const key = event.key === ',' ? '.' : event.key === 'Backspace' ? '⌫' : event.key;
    if (!/^[\d.⌫]$/.test(key)) return;
    event.preventDefault();
    keyPressed(key);
  });

  window.addEventListener('pagehide',() => {
    if (screen === 'history-screen') {
      if (draft) {show('workspace'); renderRoster(); renderSale();} else home();
    }
  });
  document.addEventListener('visibilitychange',() => {
    if (!document.hidden && token) refreshStats();
  });
  setInterval(() => {if (token && screen === 'workspace') refreshStats();},20000);
  async function start() {
    show('lock-screen');
    if (typeof token !== 'string' || !token) return;
    busy = true;
    byId('unlock-btn').disabled = true;
    await refreshStats();
    busy = false;
    byId('unlock-btn').disabled = false;
    if (rosterState === 'ready') resume();
    else if (token) {
      token = null;
      writeSession('token',null);
      notify('Δεν επιβεβαιώθηκε η συνεδρία. Ξεκλείδωσε ξανά το ταμείο.');
    }
  }
  start();
})();
