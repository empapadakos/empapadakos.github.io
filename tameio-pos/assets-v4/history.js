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
  const names = {cash:'Μετρητά', card:'Κάρτα', phone:'Τηλεφωνική',mixed:'Μικτή',store:'Κατάστημα',other:'Άλλος τρόπος'};
  const root = document.getElementById('history-screen');
  const el = id => document.getElementById(id);
  let context = null, adminToken = '', sequence = 0, range = null, pageStart = 0;
  const states = {all:'Όλες', active:'Ενεργή', pending:'Αίτημα ακύρωσης', deleted:'Ακυρωμένη', other:'Άλλη κατάσταση'};
  let expiresAt = 0, expiryTimer, viewEpoch = 0, queueSerial = 0, calendarMonth = '';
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
    const utc = new Date(day + 'T00:00:00Z');
    const shift = (date, days) => new Date(date.getTime()+days*DAY).toISOString().slice(0,10);
    if (preset === 'month') return {from:day.slice(0,8) + '01',to:day};
    if (preset === 'yesterday') {const prev=shift(utc,-1);return {from:prev,to:prev};}
    if (preset === 'last7') return {from:shift(utc,-6),to:day};
    if (preset === 'last30') return {from:shift(utc,-29),to:day};
    if (preset === 'previousMonth') {
      const end=shift(new Date(day.slice(0,8)+'01T00:00:00Z'),-1);
      return {from:end.slice(0,8)+'01',to:end};
    }
    const weekday=(utc.getUTCDay()+6)%7;
    if (preset === 'week') return {from:shift(utc,-weekday),to:day};
    if (preset === 'previousWeek') return {from:shift(utc,-weekday-7),to:shift(utc,-weekday-1)};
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
    viewEpoch++;
    queueSerial++;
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
            <button type="button" data-history-preset="week">Αυτή την εβδομάδα</button>
            <button type="button" data-history-preset="previousWeek">Προηγούμενη εβδομάδα</button>
            <button type="button" data-history-preset="last7">Τελευταίες 7 ημέρες</button>
            <button type="button" data-history-preset="last30">Τελευταίες 30 ημέρες</button>
            <button type="button" data-history-preset="previousMonth">Προηγούμενος μήνας</button>
            <button type="button" data-history-preset="month">Αυτόν τον μήνα</button>
          </div>
          <form id="history-filters" class="history-range" novalidate>
            <label>Από<input required type="date" id="history-from"></label>
            <label>Έως<input required type="date" id="history-to"></label>
            <label>Κατάσταση<select id="history-status-filter">
              <option value="all">Όλες</option><option value="active">Ενεργές</option><option value="pending">Εκκρεμεί ακύρωση</option><option value="deleted">Ακυρωμένες</option><option value="other">Άλλη κατάσταση</option>
            </select></label>
            <button class="history-primary" type="submit" id="history-apply">Εμφάνιση</button>
          </form>
        </section>
        <details id="void-queue" class="history-panel"><summary>Αιτήματα ακύρωσης</summary><div id="void-requests"></div></details>
        <p id="history-message" role="status" aria-live="polite"></p>
        <div id="history-results" hidden>
          <section class="history-totals" aria-label="Σύνολα περιόδου">
            <div class="history-stat"><span>Πωλήσεις στον τζίρο</span><strong id="history-total-count"></strong></div>
            <div class="history-stat"><span>Συνολική αξία</span><strong id="history-total-amount"></strong></div>
            <div class="history-stat"><span>Μέση αξία πώλησης</span><strong id="history-average"></strong></div>
          </section>
          <details class="history-panel" id="history-calendar"><summary>Ημερολόγιο πωλήσεων</summary><div id="calendar-body"></div></details>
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
    el('void-queue').addEventListener('toggle',() => {
      if (el('void-queue')?.open) loadRequests();
    });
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

  function describe(sale) {
    const parts=[sale.seller,euros(sale.amountCents)];
    if (sale.createdAt) parts.push(timestamp.format(new Date(sale.createdAt)));
    if (sale.method) parts.push(names[sale.method] || sale.methodRaw || 'Άλλος τρόπος');
    if (sale.id) parts.push('#'+String(sale.id).slice(-8));
    return parts.join(' · ');
  }

  function authorizeAction(options, perform) {
    const epoch=viewEpoch, session=context?.getToken(), secret=adminToken;
    if (!session || !secret || Date.now() >= expiresAt) {expireOwner();return;}
    window.CashierDecision.open(root,{...options,run:async reason => {
      if (epoch !== viewEpoch || !context || context.getToken() !== session || Date.now() >= expiresAt) {
        expireOwner();throw Error('Χρειάζεται νέο ξεκλείδωμα.');
      }
      try {
        await perform(session,secret,reason);
        if (epoch === viewEpoch && context) {
          load(range,pageStart);
          if (el('void-queue')?.open) loadRequests();
        }
      } catch (error) {
        if (context && epoch === viewEpoch && error.code === 'ADMIN_AUTH') showGate(expiryMessage);
        if (context && epoch === viewEpoch && error.code === 'AUTH') leave('onSessionExpired');
        throw error;
      }
    }});
  }

  function directVoid(sale) {
    authorizeAction({title:'Ακύρωση πώλησης',caption:describe(sale),reason:true,double:true,submit:'Οριστική ακύρωση'},
      async (session,secret,reason) => {
        const result=await window.POSAPI.voidSale(session,secret,sale.id,reason);
        if (result?.id !== sale.id || result.status !== 'deleted') throw Error('Η ακύρωση δεν επιβεβαιώθηκε.');
      });
  }

  async function loadRequests() {
    const session=context?.getToken(), secret=adminToken, serial=++queueSerial;
    const container=el('void-requests');
    if (!container || !session || !secret) return;
    container.textContent='Φόρτωση αιτημάτων…';
    try {
      const response=await window.POSAPI.voidRequests(session,secret);
      if (serial !== queueSerial || !context) return;
      if (!Array.isArray(response?.requests)) throw Error('Τα αιτήματα δεν επιβεβαιώθηκαν.');
      container.replaceChildren();
      if (!response.requests.length) {container.textContent='Κανένα εκκρεμές αίτημα.';return;}
      for (const item of response.requests) {
        const row=node('div',undefined,'void-request');
        row.append(node('b',describe(item)),node('span',item.reason));
        if (item.at) row.append(node('small','Αίτημα '+timestamp.format(new Date(item.at))));
        for (const [action,title] of [['approve','Έγκριση'],['deny','Απόρριψη']]) {
          const btn=node('button',title);btn.type='button';
          btn.addEventListener('click',() => authorizeAction({
            title:title+' αιτήματος',caption:describe(item)+' · '+item.reason, submit:title
          },async (pos,owner) => {
            const result=await window.POSAPI.resolveVoid(pos,owner,item.requestId,action);
            if (result?.requestId !== item.requestId || result.status !== (action === 'approve' ? 'deleted':'denied')) {
              throw Error('Η απόφαση δεν επιβεβαιώθηκε.');
            }
          }));
          row.appendChild(btn);
        }
        container.appendChild(row);
      }
    } catch (error) {
      if (!context || serial !== queueSerial) return;
      if (error.code === 'AUTH') {leave('onSessionExpired');return;}
      if (error.code === 'ADMIN_AUTH') {showGate(expiryMessage);return;}
      const retry=node('button','Επανάληψη');retry.type='button';retry.onclick=loadRequests;
      container.replaceChildren(node('span',error.message || 'Τα αιτήματα δεν φορτώθηκαν.'),retry);
    }
  }

  function saleRow(sale) {
    const method=node('div',names[sale.method] || sale.methodRaw || 'Άλλος τρόπος');
    if (sale.orderNumber) method.appendChild(node('small','Παραγγελία #'+sale.orderNumber,'history-detail'));
    if (sale.method === 'cash' && sale.tenderedCents > 0) {
      const change = Number.isSafeInteger(sale.changeCents) ? sale.changeCents :
        sale.source !== 'sheets' && sale.tenderedCents >= sale.amountCents ? sale.tenderedCents-sale.amountCents : null;
      method.appendChild(node('small','Έδωσε '+euros(sale.tenderedCents)+(change === null ? '' : ' · Ρέστα '+euros(change)),'history-detail'));
    }
    if (sale.method === 'mixed' && Number.isSafeInteger(sale.cashCents) && Number.isSafeInteger(sale.cardCents)) {
      method.appendChild(node('small','Μετρητά '+euros(sale.cashCents)+' · Κάρτα '+euros(sale.cardCents),'history-detail'));
    }
    const state=node('div',states[sale.status] || sale.statusRaw || 'Ενεργή');
    const source=sale.source === 'sheets' ? 'Google Sheets' : 'Ταμείο Pages';
    state.appendChild(node('small',source,'history-detail'));
    const details=node('details'), summary=node('summary','Στοιχεία');details.appendChild(summary);
    const fields=[
      ['Αναγνωριστικό',sale.id],['Πελάτης',sale.customerId],['Γραμμή φύλλου',sale.sourceRow],
      ['Ημερομηνία φύλλου',sale.originalDate],['Ώρα φύλλου',sale.originalTime],
      ['Τρόπος στο φύλλο',sale.methodRaw],['Κατάσταση στο φύλλο',sale.statusRaw],
      ['Παραγγελία φύλλου',sale.originalOrder],['Ρέστα φύλλου',sale.originalChange],['Έδωσε (φύλλο)',sale.originalTender],
      ['Καλάθι',sale.cartId],['Σήμανση Pages',sale.pagesMarker],
      ['Αρχικό ποσό',Number.isSafeInteger(sale.originalCents) ? euros(sale.originalCents) : null],
      ['Μετρητά',Number.isSafeInteger(sale.cashCents) ? euros(sale.cashCents) : null],
      ['Κάρτα',Number.isSafeInteger(sale.cardCents) ? euros(sale.cardCents) : null],
      ['Ακυρώθηκε',sale.voidedAt ? timestamp.format(new Date(sale.voidedAt)) : null]
    ];
    for (const [label,value] of fields) if (value !== '' && value != null) {
      details.appendChild(node('small',label+' · '+String(value),'history-detail'));
    }
    state.appendChild(details);
    if (sale.source === 'pages' && ['active','pending'].includes(sale.status)) {
      const button=node('button','Ακύρωση πώλησης','history-void');
      button.type='button';button.onclick=() => directVoid(sale);state.appendChild(button);
    }
    const instant = new Date(sale.createdAt);
    return [Number.isNaN(instant.valueOf()) ? '—' : timestamp.format(instant),sale.seller,method,euros(sale.amountCents),state];
  }

  function calendar(days) {
    const box=el('calendar-body');
    if (!range) return;
    const first=range.from.slice(0,7), last=range.to.slice(0,7);
    if (!calendarMonth || calendarMonth < first || calendarMonth > last) calendarMonth=first;
    const monthStart=new Date(calendarMonth+'-01T12:00:00Z');
    const year=monthStart.getUTCFullYear(), month=monthStart.getUTCMonth();
    const controls=node('div',undefined,'calendar-controls');
    const prev=node('button','←'),next=node('button','→');
    prev.type=next.type='button'; prev.disabled=calendarMonth===first;next.disabled=calendarMonth===last;
    prev.setAttribute('aria-label','Προηγούμενος μήνας');next.setAttribute('aria-label','Επόμενος μήνας');
    function move(step){calendarMonth=new Date(Date.UTC(year,month+step,1)).toISOString().slice(0,7);calendar(days);}
    prev.onclick=() => move(-1);next.onclick=() => move(1);
    controls.append(prev,node('strong',new Intl.DateTimeFormat('el-GR',{timeZone:'UTC',month:'long',year:'numeric'}).format(monthStart)),next);
    const grid=node('div',undefined,'calendar-grid');
    ['Δε','Τρ','Τε','Πε','Πα','Σα','Κυ'].forEach(day => grid.appendChild(node('b',day)));
    const lead=(monthStart.getUTCDay()+6)%7;
    for (let i=0;i<lead;i++) grid.appendChild(node('span',''));
    const amounts=new Map(days.map(d => [d.date,d]));
    const count=new Date(Date.UTC(year,month+1,0)).getUTCDate();
    for(let i=1;i<=count;i++) {
      const date=calendarMonth+'-'+String(i).padStart(2,'0'), day=amounts.get(date),button=node('button',String(i));
      button.type='button';button.disabled=date<range.from || date>range.to;
      if(day) button.appendChild(node('small',euros(day.totalCents)));
      button.setAttribute('aria-label',date+(day?' · '+day.count+' πωλήσεις · '+euros(day.totalCents):''));
      button.onclick=() => {el('history-from').value=el('history-to').value=date;markPreset(null);load({from:date,to:date},0);};
      grid.appendChild(button);
    }
    box.replaceChildren(controls,grid);
  }

  function render(report) {
    const active = report.activeCount ?? report.totalCount;
    el('history-total-count').textContent = number.format(active);
    el('history-total-amount').textContent = euros(report.totalCents);
    el('history-average').textContent = euros(report.averageCents ?? (active ? Math.round(report.totalCents/active) : 0));
    calendar(report.days || []);
    breakdown('history-methods','Τρόπος',report.byMethod,'method');
    breakdown('history-sellers','Πωλητής',report.bySeller,'seller');
    el('history-sales').replaceChildren(report.sales.length
      ? table(['Ημερομηνία και ώρα','Πωλητής','Πληρωμή','Ποσό','Κατάσταση / στοιχεία'],report.sales.map(saleRow),true)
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
      const filter = {from:dates.from,to:dates.to,offset};
      const state=el('history-status-filter').value;
      if (state !== 'all') filter.status=state;
      const report = await window.POSAPI.history(session,secret,filter);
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
