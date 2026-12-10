(() => {
  'use strict';
  const panel = document.getElementById('nea-queue-panel');
  const list = document.createElement('div'), status = document.createElement('p');
  list.id = 'nea-queue';
  status.id = 'nea-state';
  status.setAttribute('role','status');
  panel.append(list,status);

  const dialog = document.createElement('dialog');
  dialog.id = 'nea-remove-dialog';
  dialog.setAttribute('aria-labelledby','nea-remove-title');
  dialog.setAttribute('aria-describedby','nea-remove-copy');
  dialog.innerHTML = `<h2 id="nea-remove-title"></h2><p id="nea-remove-copy"></p>
    <p id="nea-remove-error" role="alert"></p>
    <div class="nea-remove-actions"><button type="button" id="nea-remove-cancel" autofocus>Άκυρο</button>
    <button type="button" id="nea-remove-confirm">Συνέχεια</button></div>`;
  document.body.append(dialog);
  const title = dialog.querySelector('h2'), copy = dialog.querySelector('#nea-remove-copy');
  const errorText = dialog.querySelector('#nea-remove-error');
  const cancel = dialog.querySelector('#nea-remove-cancel'), confirm = dialog.querySelector('#nea-remove-confirm');
  const currency = new Intl.NumberFormat('el-GR',{style:'currency',currency:'EUR'});
  const euros = cents => currency.format(cents/100);
  const label = cart => 'Καλάθι ' + cart.number;
  const isAmount = cents => Number.isSafeInteger(cents) && cents >= 0;
  let dispatcher = false, token = null, onExpired, carts = [], selected = null, removing = null;
  let timer, revision = 0, polling = false, submitting = false, stale = false, selectionLost = false;

  function price(cart, method) {
    let cashCents = 0, cardCents = 0;
    const mixed = cart.lines.some(line => line.cashQty > 0) &&
      cart.lines.some(line => Number.isInteger(line.cashQty) && line.cashQty < line.quantity);
    for (const line of cart.lines) {
      if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 ||
          (line.cashQty != null && (!Number.isInteger(line.cashQty) || line.cashQty < 0 || line.cashQty > line.quantity))) return null;
      const cashUnits = mixed && line.cashQty != null ? line.cashQty : method === 'cash' ? line.quantity : 0;
      const cardUnits = line.quantity - cashUnits;
      // The native POS accepts a single listed unit price for either tender.
      const cashUnitPrice = line.cashCents ?? line.cardCents;
      const cardUnitPrice = line.cardCents ?? line.cashCents;
      if ((cashUnits && !isAmount(cashUnitPrice)) || (cardUnits && !isAmount(cardUnitPrice))) return null;
      cashCents += cashUnits * (cashUnitPrice ?? 0);
      cardCents += cardUnits * (cardUnitPrice ?? 0);
    }
    const amountCents = cashCents + cardCents;
    return isAmount(amountCents) && amountCents <= 5_000_000_000_000 ? {cashCents,cardCents,amountCents} : null;
  }

  function reference(cart) {
    if (cart.claimedPayment) return cart.claimedPayment.cashCents + cart.claimedPayment.cardCents;
    return cart.originalTotals?.totalCents ?? price(cart,'cash')?.amountCents;
  }

  function forMethod(method) {
    if (selectionLost) {
      selectionLost = false;
      throw Error('Το καλάθι άλλαξε. Επίλεξέ το ξανά από τη λίστα.');
    }
    if (!selected) return null;
    if (stale) throw Error('Περίμενε να ανανεωθούν τα εκκρεμή καλάθια.');
    const cart = carts.find(row => row.id === selected.id && row.version === selected.version);
    if (!cart || cart.claimedPayment) throw Error('Το καλάθι έχει αλλάξει. Έλεγξε τη λίστα.');
    if (method !== 'cash' && method !== 'card') throw Error('Για το ' + label(cart) + ' επίλεξε Μετρητά ή Κάρτα.');
    const quote = price(cart,method);
    if (!quote || quote.amountCents < 1) throw Error('Το καλάθι χρειάζεται έλεγχο της τιμής.');
    if (method === 'card' && quote.cashCents > 0) throw Error('Για το ' + label(cart) + ' επίλεξε Μετρητά για την είσπραξη του ποσού σε μετρητά.');
    if (method === 'cash' && !quote.cashCents && quote.cardCents) throw Error('Το ποσό αυτού του καλαθιού πληρώνεται με κάρτα. Επίλεξε Κάρτα.');
    return {id:cart.id,version:cart.version,number:cart.number,seller:cart.seller,...quote};
  }

  function mark() {
    for (const button of list.querySelectorAll('.nea-card-select')) {
      const active = selected?.id === button.dataset.cartId;
      button.setAttribute('aria-pressed',String(active));
      button.parentElement.dataset.selected = String(active);
    }
  }

  function clearSelection() {
    selected = null;
    selectionLost = false;
    status.textContent = '';
    mark();
  }

  function span(cls,text) {
    const node = document.createElement('span');
    node.className = cls;
    node.textContent = text;
    return node;
  }

  function render(rows) {
    const focused = document.activeElement;
    const focusId = focused?.dataset.cartId, focusRemove = focused?.classList.contains('nea-card-remove');
    const fragment = document.createDocumentFragment();
    let nextFocus;
    for (const cart of rows) {
      const card = document.createElement('div');
      card.className = 'nea-card';
      card.dataset.tone = cart.number % 2 === 0 ? 'violet' : 'blue';
      const choose = document.createElement('button');
      choose.type = 'button';
      choose.className = 'nea-card-select';
      choose.dataset.cartId = cart.id;
      const heading = span('nea-card-heading','');
      const indicator = span('nea-card-indicator','✓ Επιλεγμένο');
      indicator.setAttribute('aria-hidden','true');
      heading.append(span('nea-card-basket',label(cart)),indicator);
      const total = reference(cart);
      choose.append(heading,span('nea-card-seller',cart.seller),
        span('nea-card-price',isAmount(total) ? euros(total) : 'Εκκρεμεί τιμή'));
      card.append(choose);
      if (cart.claimedPayment) {
        choose.disabled = true;
        choose.append(span('nea-card-state',cart.customerReview ? 'Χρειάζεται έλεγχος στο προηγούμενο ταμείο' :
          'Σε καταχώρηση στο προηγούμενο ταμείο'));
      } else {
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'nea-card-remove';
        remove.dataset.cartId = cart.id;
        remove.setAttribute('aria-label','Διαγραφή καλαθιού ' + cart.number);
        remove.title = remove.getAttribute('aria-label');
        const icon = span('nea-trash-icon','');
        icon.setAttribute('aria-hidden','true');
        remove.append(icon);
        card.append(remove);
        if (cart.id === focusId && focusRemove) nextFocus = remove;
      }
      if (cart.id === focusId && !nextFocus && !choose.disabled) nextFocus = choose;
      fragment.append(card);
    }
    carts = rows;
    list.replaceChildren(fragment);
    mark();
    nextFocus?.focus({preventScroll:true});
  }

  function resetPoll() {
    revision++;
    clearTimeout(timer);
    polling = false;
  }

  async function refresh() {
    if (!dispatcher || !token || document.hidden || polling || dialog.open || submitting) return;
    clearTimeout(timer);
    polling = true;
    const requested = revision;
    try {
      const {carts:result} = await window.POSAPI.cartList(token);
      if (requested !== revision) return;
      if (!Array.isArray(result)) throw Error('Δεν επιβεβαιώθηκε η λίστα με τα εκκρεμή καλάθια.');
      const rows = result.filter(row => row?.status == null || row.status === 'pending');
      if (rows.some(row => !row || !Array.isArray(row.lines) || !row.lines.length ||
          typeof row.id !== 'string' || typeof row.seller !== 'string' || !row.seller ||
          !Number.isSafeInteger(row.number) || !Number.isSafeInteger(row.version))) {
        throw Error('Δεν επιβεβαιώθηκε η λίστα με τα εκκρεμή καλάθια.');
      }
      if (stale) status.textContent = '';
      stale = false;
      if (selected && !rows.some(row => row.id === selected.id && row.version === selected.version && !row.claimedPayment)) {
        selected = null;
        selectionLost = true;
        status.textContent = 'Το καλάθι άλλαξε. Επίλεξέ το ξανά από τη λίστα.';
      }
      if (JSON.stringify(rows) !== JSON.stringify(carts)) render(rows);
    } catch (error) {
      if (requested !== revision) return;
      if (error.code === 'AUTH') { onExpired?.(); return; }
      stale = true;
      status.textContent = error.message || 'Δεν φορτώθηκαν τα εκκρεμή καλάθια.';
    } finally {
      if (requested === revision) {
        polling = false;
        timer = setTimeout(refresh,6000);
      }
    }
  }

  function setScreen(screen,session,expire) {
    const active = screen === 'dispatcher-screen' && !!session;
    onExpired = expire;
    if (dispatcher === active && token === session) return;
    resetPoll();
    if (dialog.open) dialog.close();
    dispatcher = active;
    token = session;
    removing = null;
    submitting = false;
    stale = false;
    clearSelection();
    render([]);
    if (active) refresh();
  }

  list.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled || !dispatcher || submitting) return;
    const cart = carts.find(row => row.id === button.dataset.cartId);
    if (!cart || cart.claimedPayment) return;
    if (button.classList.contains('nea-card-select')) {
      selected = selected?.id === cart.id ? null : {id:cart.id,version:cart.version};
      selectionLost = false;
      if (!stale) status.textContent = '';
      mark();
    } else {
      resetPoll();
      removing = cart;
      dialog.dataset.step = '1';
      title.textContent = 'Διαγραφή καλαθιού';
      const total = reference(cart);
      copy.textContent = 'Να αφαιρεθεί από τις εκκρεμείς πωλήσεις; ' +
        [label(cart),cart.seller,isAmount(total) ? euros(total) : ''].filter(Boolean).join(' · ');
      errorText.textContent = '';
      confirm.textContent = 'Συνέχεια';
      cancel.disabled = confirm.disabled = false;
      dialog.showModal();
      cancel.focus();
    }
  });

  async function removeConfirmed() {
    if (!removing || submitting || !dispatcher || !token) return;
    if (dialog.dataset.step === '1') {
      dialog.dataset.step = '2';
      title.textContent = 'Οριστική επιβεβαίωση';
      copy.textContent = 'Το ' + label(removing) + ' θα διαγραφεί από τις εκκρεμείς πωλήσεις.';
      confirm.textContent = 'Διαγραφή καλαθιού';
      cancel.focus();
      return;
    }
    const cart = removing, requested = revision;
    submitting = true;
    cancel.disabled = confirm.disabled = true;
    errorText.textContent = '';
    try {
      const reply = await window.POSAPI.cartRemove(token,cart.id,cart.version);
      if (revision !== requested) return;
      if (reply?.id !== cart.id || reply.status !== 'removed') throw Error('Η διαγραφή δεν επιβεβαιώθηκε.');
      if (selected?.id === cart.id) clearSelection();
      render(carts.filter(row => row.id !== cart.id));
      status.textContent = 'Το ' + label(cart) + ' διαγράφηκε.';
      dialog.close();
      (list.querySelector('.nea-card-select:not(:disabled)') || panel).focus({preventScroll:true});
    } catch (error) {
      if (revision !== requested) return;
      if (error.code === 'AUTH') { onExpired?.(); return; }
      if (error.code === 'CONFLICT') {
        dialog.close();
        status.textContent = error.message || 'Το καλάθι άλλαξε. Έλεγξε τη λίστα.';
      } else errorText.textContent = error.message || 'Η διαγραφή δεν επιβεβαιώθηκε. Δοκίμασε ξανά.';
    } finally {
      if (requested === revision) {
        submitting = false;
        cancel.disabled = confirm.disabled = false;
      }
    }
  }

  confirm.addEventListener('click',removeConfirmed);
  cancel.addEventListener('click',() => dialog.close());
  dialog.addEventListener('cancel',event => { if (submitting) event.preventDefault(); });
  dialog.addEventListener('close',() => { removing = null; refresh(); });
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) clearTimeout(timer); else refresh();
  });
  window.CashierCarts = Object.freeze({setScreen,forMethod,clearSelection});
})();
