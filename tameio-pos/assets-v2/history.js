(() => {
  'use strict';

  const PAGE_SIZE = 50;
  // The Apps Script keeps an owner session for 600 seconds from authentication.
  const OWNER_LIFETIME_MS = 600000;
  const DAY = 86400000;
  const zone = 'Europe/Athens';
  const dateParts = new Intl.DateTimeFormat('en-GB', {
    timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit'
  });
  const timestamp = new Intl.DateTimeFormat('el-GR', {
    timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit',
    hourCycle:'h23'
  });
  const number = new Intl.NumberFormat('el-GR');
  const currency = new Intl.NumberFormat('el-GR', {style:'currency', currency:'EUR'});
  const euros = cents => currency.format(cents / 100);
  const names = {cash:'Μετρητά', card:'Κάρτα', phone:'Τηλεφωνική'};
  const root = document.getElementById('history-screen');
  const el = id => document.getElementById(id);
  let context = null, adminToken = '', sequence = 0, range = null, pageStart = 0;
  let expiresAt = 0, expiryTimer;
  const expiryMessage = 'Η πρόσβαση διαχειριστή έληξε. Συμπλήρωσε ξανά τον κωδικό.';

  function node(tag, value, className) {
    const item = document.createElement(tag);
    if (value !== undefined) item.textContent = value;
    if (className) item.className = className;
    return item;
  }

  function today() {
    const parts = Object.fromEntries(dateParts.formatToParts(new Date()).map(part => [part.type,part.value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
  }

  function presetRange(preset) {
    const day = today();
    if (preset === 'month') return {from:day.slice(0,8) + '01',to:day};
    if (preset === 'yesterday') {
      const previous = new Date(Date.parse(day + 'T00:00:00Z') - DAY).toISOString().slice(0,10);
      return {from:previous,to:previous};
    }
    return {from:day,to:day};
  }

  function rangeError(from, to) {
    if (![from,to].every(value => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value + 'T00:00:00Z')))) {
      return 'Επίλεξε έγκυρη αρχική και τελική ημερομηνία.';
    }
    if (from > to) return 'Η λήξη πρέπει να είναι ίδια ή μεταγενέστερη της έναρξης.';
    if (Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z') >= 366 * DAY) {
      return 'Επίλεξε διάστημα έως 366 ημέρες.';
    }
    return '';
  }

  function clearOwner() {
    clearTimeout(expiryTimer);
    expiresAt = 0;
    adminToken = '';
  }

  function expireOwner() {
    if (context && adminToken) showGate(expiryMessage);
  }

  function close() {
    sequence++;
    clearOwner();
    context = null;
    range = null;
    pageStart = 0;
    root.replaceChildren();
    root.hidden = true;
    delete root.dataset.view;
  }

  function leave(reason) {
    const callback = context?.[reason];
    close();
    if (callback) callback();
  }

  function status(message) {
    el('history-message').textContent = message;
  }

  function showGate(message='') {
    sequence++;
    clearOwner();
    range = null;
    pageStart = 0;
    root.dataset.view = 'pin';
    root.innerHTML = `
      <div class="history-gate">
        <form id="history-auth" class="lock-box" autocomplete="off">
          <h1>Ιστορικό πωλήσεων</h1>
          <label for="history-pin">Κωδικός διαχειριστή</label>
          <input id="history-pin" name="pin" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="go" required>
          <button type="submit" class="history-primary" id="history-unlock">Ξεκλείδωμα</button>
          <button type="button" class="history-return" id="history-back">← Επιστροφή στο ταμείο</button>
          <p id="history-message" role="status" aria-live="polite"></p>
        </form>
      </div>`;
    el('history-back').addEventListener('click',() => leave('onBack'));
    el('history-auth').addEventListener('submit',async event => {
      event.preventDefault();
      const session = context?.getToken();
      if (!session) {leave('onSessionExpired');return;}
      const field = el('history-pin'), unlock = el('history-unlock');
      if (!field.value || unlock.disabled) return;
      const pin = field.value;
      field.value = '';
      field.disabled = true;
      unlock.disabled = true;
      status('Έλεγχος κωδικού…');
      const serial = ++sequence;
      const requestedAt = Date.now();
      try {
        const result = await window.POSAPI.adminLogin(session,pin);
        if (!context || serial !== sequence) return;
        if (context.getToken() !== session) {leave('onSessionExpired');return;}
        if (typeof result?.token !== 'string' || !result.token) throw Error('Το ξεκλείδωμα δεν επιβεβαιώθηκε.');
        expiresAt = requestedAt + OWNER_LIFETIME_MS;
        const remaining = expiresAt - Date.now();
        if (remaining <= 0) {showGate(expiryMessage);return;}
        adminToken = result.token;
        expiryTimer = setTimeout(expireOwner,remaining);
        showReports();
      } catch (error) {
        if (!context || serial !== sequence) return;
        if (error.code === 'AUTH') {leave('onSessionExpired');return;}
        field.disabled = false;
        unlock.disabled = false;
        status(error.message || 'Το ξεκλείδωμα απέτυχε. Δοκίμασε ξανά.');
        field.focus();
      }
    });
    status(message);
    if (!document.hidden) el('history-pin').focus();
  }

  function showReports() {
    root.dataset.view = 'reports';
    root.innerHTML = `
      <div class="history-content">
        <header class="history-head">
          <h1 id="history-title" tabindex="-1">Ιστορικό πωλήσεων</h1>
          <button type="button" class="btn-change-type" id="history-back">← Επιστροφή στο ταμείο</button>
        </header>
        <section class="history-panel" aria-label="Διάστημα ημερομηνιών">
          <div class="history-presets" aria-label="Γρήγορη επιλογή διαστήματος">
            <button type="button" data-history-preset="today">Σήμερα</button>
            <button type="button" data-history-preset="yesterday">Χθες</button>
            <button type="button" data-history-preset="month">Αυτόν τον μήνα</button>
          </div>
          <form id="history-filters" class="history-range" novalidate>
            <label>Από<input required type="date" id="history-from"></label>
            <label>Έως<input required type="date" id="history-to"></label>
            <button class="history-primary" type="submit" id="history-apply">Εμφάνιση</button>
          </form>
        </section>
        <p id="history-message" role="status" aria-live="polite"></p>
        <div id="history-results" hidden>
          <section class="history-totals" aria-label="Σύνολα περιόδου">
            <div class="history-stat"><span>Πωλήσεις</span><strong id="history-total-count"></strong></div>
            <div class="history-stat"><span>Συνολική αξία</span><strong id="history-total-amount"></strong></div>
          </section>
          <div class="history-breakdown">
            <section class="history-panel"><h2>Ανά τρόπο πληρωμής</h2><div id="history-methods"></div></section>
            <section class="history-panel"><h2>Ανά πωλητή</h2><div id="history-sellers"></div></section>
          </div>
          <section class="history-panel">
            <h2>Καταχωρήσεις</h2>
            <div id="history-sales"></div>
            <nav class="history-pages" aria-label="Σελίδες καταχωρήσεων">
              <button type="button" id="history-prev">← Προηγούμενη</button>
              <span id="history-page"></span>
              <button type="button" id="history-next">Επόμενη →</button>
            </nav>
          </section>
        </div>
      </div>`;
    el('history-back').addEventListener('click',() => leave('onBack'));
    el('history-prev').addEventListener('click',() => load(range,Math.max(0,pageStart-PAGE_SIZE)));
    el('history-next').addEventListener('click',() => load(range,pageStart+PAGE_SIZE));
    root.querySelector('.history-presets').addEventListener('click',event => {
      const button = event.target.closest('[data-history-preset]');
      if (button) applyPreset(button.dataset.historyPreset);
    });
    el('history-filters').addEventListener('submit',event => {
      event.preventDefault();
      const from = el('history-from').value, to = el('history-to').value;
      const problem = rangeError(from,to);
      if (problem) {status(problem);return;}
      load({from,to},0);
    });
    el('history-filters').addEventListener('input',() => {
      sequence++;
      markPreset(null);
      el('history-results').hidden = true;
      status('Πάτησε «Εμφάνιση» για το επιλεγμένο διάστημα.');
    });
    el('history-title').focus();
    applyPreset('today');
  }

  function markPreset(selected) {
    for (const button of root.querySelectorAll('[data-history-preset]')) {
      button.setAttribute('aria-pressed',String(button.dataset.historyPreset === selected));
    }
  }

  function applyPreset(preset) {
    const dates = presetRange(preset);
    el('history-from').value = dates.from;
    el('history-to').value = dates.to;
    markPreset(preset);
    load(dates,0);
  }

  function table(labels, rows, saleTable=false) {
    const grid = node('table',undefined,saleTable ? 'history-table history-sale-table' : 'history-table');
    const header = grid.createTHead().insertRow();
    labels.forEach(label => {
      const cell = node('th',label);
      cell.scope = 'col';
      header.appendChild(cell);
    });
    const body = grid.createTBody();
    for (const values of rows) {
      const row = body.insertRow();
      values.forEach((value,i) => {
        const cell = row.insertCell();
        cell.dataset.label = labels[i];
        if (value instanceof Node) cell.appendChild(value);
        else cell.textContent = value;
      });
    }
    return grid;
  }

  function breakdown(id, heading, entries, key) {
    const container = el(id);
    if (!entries.length) {container.replaceChildren(node('p','Καμία πώληση.','history-empty'));return;}
    container.replaceChildren(table([heading,'Πλήθος','Αξία'],entries.map(row => [
      key === 'method' ? names[row.method] || 'Άλλος τρόπος' : row.seller,
      number.format(row.count),euros(row.totalCents)
    ])));
  }

  function saleRow(sale) {
    const method = node('div',names[sale.method] || 'Άλλος τρόπος');
    if (sale.method === 'phone' && sale.orderNumber) {
      method.appendChild(node('small','Παραγγελία #' + sale.orderNumber,'history-detail'));
    } else if (sale.method === 'cash' && Number.isSafeInteger(sale.tenderedCents)) {
      method.appendChild(node('small','Έδωσε ' + euros(sale.tenderedCents) + ' · Ρέστα ' +
        euros(sale.tenderedCents-sale.amountCents),'history-detail'));
    }
    const instant = new Date(sale.createdAt);
    return [Number.isNaN(instant.valueOf()) ? '—' : timestamp.format(instant),sale.seller,method,euros(sale.amountCents)];
  }

  function render(report) {
    el('history-total-count').textContent = number.format(report.totalCount);
    el('history-total-amount').textContent = euros(report.totalCents);
    breakdown('history-methods','Τρόπος',report.byMethod,'method');
    breakdown('history-sellers','Πωλητής',report.bySeller,'seller');
    el('history-sales').replaceChildren(report.sales.length
      ? table(['Ημερομηνία και ώρα','Πωλητής','Πληρωμή','Ποσό'],report.sales.map(saleRow),true)
      : node('p','Καμία καταχώρηση για αυτό το διάστημα.','history-empty'));
    const pages = Math.ceil(report.totalCount / PAGE_SIZE);
    el('history-page').textContent = pages ? 'Σελίδα ' + (pageStart/PAGE_SIZE+1) + ' από ' + pages : '';
    root.querySelector('.history-pages').hidden = pages <= 1;
    el('history-prev').disabled = pageStart === 0;
    el('history-next').disabled = pageStart+PAGE_SIZE >= report.totalCount;
    el('history-results').hidden = false;
    status('');
  }

  async function load(dates,offset) {
    const session = context?.getToken();
    if (!session) {leave('onSessionExpired');return;}
    if (!adminToken) {showGate();return;}
    range = dates;
    const serial = ++sequence;
    const secret = adminToken;
    el('history-results').hidden = true;
    status('Φόρτωση πωλήσεων…');
    try {
      const report = await window.POSAPI.history(session,secret,{from:dates.from,to:dates.to,offset});
      if (!context || serial !== sequence) return;
      if (context.getToken() !== session) {leave('onSessionExpired');return;}
      if (!Array.isArray(report?.sales) || !Array.isArray(report.bySeller) || !Array.isArray(report.byMethod) ||
          !Number.isSafeInteger(report.totalCount) || !Number.isSafeInteger(report.totalCents) || report.totalCount < 0) {
        throw Error('Το ιστορικό δεν επιβεβαιώθηκε. Πάτησε «Εμφάνιση» για επανάληψη.');
      }
      if (offset > 0 && offset >= report.totalCount) {
        const lastOffset = Math.max(0,Math.floor((report.totalCount-1)/PAGE_SIZE)*PAGE_SIZE);
        load(dates,lastOffset);
        return;
      }
      pageStart = offset;
      render(report);
    } catch (error) {
      if (!context || serial !== sequence) return;
      if (error.code === 'AUTH') {leave('onSessionExpired');return;}
      if (error.code === 'ADMIN_AUTH') {showGate(expiryMessage);return;}
      status(error.message || 'Το ιστορικό δεν φορτώθηκε. Πάτησε «Εμφάνιση» για επανάληψη.');
    }
  }

  function open(options) {
    close();
    context = options;
    if (!context.getToken()) {leave('onSessionExpired');return;}
    root.hidden = false;
    showGate();
  }

  function checkVisibility() {
    if (!document.hidden && expiresAt && Date.now() >= expiresAt) expireOwner();
  }

  document.addEventListener('visibilitychange',checkVisibility);
  window.addEventListener('focus',checkVisibility);
  window.addEventListener('pagehide',() => {
    if (context) showGate();
  });
  window.CashierHistory = Object.freeze({open,close});
})();
