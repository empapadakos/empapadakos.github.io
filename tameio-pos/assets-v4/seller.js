(() => {
  'use strict';
  const recent = document.getElementById('seller-recent');
  const time = new Intl.DateTimeFormat('el-GR',{timeZone:'Europe/Athens',hour:'2-digit',minute:'2-digit'});
  const money = new Intl.NumberFormat('el-GR',{style:'currency',currency:'EUR'});
  const payment = {cash:'Μετρητά',card:'Κάρτα',mixed:'Μικτή',phone:'Τηλεφωνική',store:'Κατάστημα'};
  const statuses = {active:'Ενεργή',pending:'Αίτημα ακύρωσης',deleted:'Ακυρωμένη',other:'Άλλη κατάσταση'};
  let token = '', seller = '', generation = 0, loaded = 0, loading = false;
  function text(tag,value) {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
  }

  // Removal dialogs are children of the authenticated surface. Changing seller,
  // leaving the screen or losing owner access also removes its dialog.
  function decision(parent, options) {
    parent.querySelector('dialog.sale-decision')?.remove();
    const dialog = document.createElement('dialog');
    dialog.className = 'sale-decision';
    const heading = text('h3',options.title);
    const description = text('p',options.caption);
    const form = document.createElement('form');
    const label = text('label','Αιτιολογία');
    const reason = document.createElement('textarea');
    reason.rows = 2;
    reason.maxLength = 300;
    reason.value = options.initialReason || '';
    reason.readOnly = !!options.resumeReason;
    reason.required = !!options.reason;
    label.appendChild(reason);
    if (!options.reason) label.hidden = true;
    const suggestions=document.createElement('div');
    suggestions.className='reason-choices';
    suggestions.hidden=!options.reason;
    for (const value of ['Λάθος ποσό','Λάθος πωλητής']) {
      const shortcut=text('button',value);
      shortcut.type='button';
      shortcut.onclick=() => {if (!reason.readOnly) {reason.value=value;reason.focus();}};
      suggestions.append(shortcut);
    }
    const message = text('p','');
    message.setAttribute('role','status');
    const cancel = text('button','Επιστροφή');
    cancel.type = 'button';
    const submit = text('button',options.double ? 'Συνέχεια' : options.submit);
    submit.type = 'submit';
    const actions = document.createElement('div');
    actions.className = 'decision-actions';
    actions.append(cancel,submit);
    form.append(label,suggestions,message,actions);
    dialog.append(heading,description,form);
    parent.append(dialog);
    let ready = !options.double;
    let sending = false;
    cancel.addEventListener('click',() => dialog.close());
    dialog.addEventListener('cancel',e => { if (sending) e.preventDefault(); });
    dialog.addEventListener('close',() => dialog.remove(),{once:true});
    form.addEventListener('submit',async e => {
      e.preventDefault();
      if (sending || !dialog.isConnected) return;
      const value = reason.value.trim();
      if (options.reason && !value) {message.textContent = 'Συμπλήρωσε την αιτιολογία.';reason.focus();return;}
      if (!ready) {
        ready = true;
        reason.readOnly = true;
        submit.textContent = options.submit;
        message.textContent = 'Επιβεβαίωσε την ακύρωση της συγκεκριμένης πώλησης.';
        return;
      }
      sending = true;
      reason.readOnly = true;
      submit.disabled = true;
      cancel.disabled = true;
      message.textContent = 'Σε εξέλιξη…';
      try {
        await options.run(value);
        if (dialog.isConnected) dialog.close();
      } catch (error) {
        if (dialog.isConnected) {
          message.textContent = error.message || 'Η ενέργεια δεν επιβεβαιώθηκε.';
          cancel.disabled = false;
          submit.disabled = false;
          reason.readOnly = options.double || error.code !== 'INVALID';
        }
      } finally {sending=false;}
    });
    dialog.showModal();
    if (options.reason) reason.focus(); else cancel.focus();
  }
  window.CashierDecision = Object.freeze({open:decision});

  function close() {
    generation++;
    recent.hidden = true;
    recent.replaceChildren();
    token = '';seller = '';loaded = 0;loading = false;
  }

  function saleText(sale) {
    const stamp = new Date(sale.createdAt);
    return (Number.isNaN(stamp.valueOf()) ? '' : time.format(stamp) + ' · ') +
      (payment[sale.method] || 'Άλλος τρόπος') + ' · ' + money.format(sale.amountCents/100);
  }

  function request(sale, expire) {
    const key = 'tameio-pages.v1.voidRequest.' + sale.id;
    let saved = null;
    try {saved = JSON.parse(sessionStorage.getItem(key));} catch {}
    const originalToken = token, originalSeller = seller;
    decision(recent,{
      title:'Αίτημα ακύρωσης',caption:originalSeller + ' · ' + saleText(sale) + ' · #' + sale.id.slice(-8),reason:true,
      submit:'Αποστολή αιτήματος',initialReason:saved?.reason,resumeReason:!!saved,
      run:async reason => {
        if (originalToken !== token || originalSeller !== seller) throw Error('Η επιλογή πωλητή άλλαξε.');
        if (!saved || saved.reason !== reason) saved = {id:crypto.randomUUID(),reason};
        sessionStorage.setItem(key,JSON.stringify(saved));
        try {
          const result = await window.POSAPI.requestVoid(token,sale.id,seller,reason,saved.id);
          if (result?.id !== sale.id || result.requestId !== saved.id) throw Error('Δεν επιβεβαιώθηκε το αίτημα.');
          sessionStorage.removeItem(key);
          if (originalToken === token && originalSeller === seller) {
            loaded = 0;
            setTimeout(() => {if (originalToken === token && originalSeller === seller) open(token,seller,expire);},0);
          }
        } catch (error) {
          if (error.code === 'INVALID') {
            sessionStorage.removeItem(key);
            saved=null;
          }
          if (error.code === 'AUTH' && originalToken === token) expire();
          throw error;
        }
      }
    });
  }

  async function open(session,name,expire) {
    if (!session || !name || typeof window.POSAPI.sellerRecent !== 'function') {if (seller) close();return;}
    if (session !== token || name !== seller) {
      close();token=session;seller=name;
      recent.hidden=false;
      recent.textContent='Φόρτωση πωλήσεων…';
    }
    if (loading || recent.querySelector('dialog[open]') || Date.now()-loaded < 10000) return;
    const epoch = generation;
    loading = true;
    try {
      const result = await window.POSAPI.sellerRecent(token,seller);
      if (epoch !== generation) return;
      if (!Array.isArray(result?.sales)) throw Error('Δεν επιβεβαιώθηκε η λίστα.');
      const list = document.createDocumentFragment();
      for (const sale of result.sales.slice(0,10)) {
        const row = text('div','');
        row.className='seller-recent-row';
        row.append(text('span',saleText(sale)));
        if (sale.status && sale.status !== 'active') row.append(text('small',statuses[sale.status] || sale.status));
        if (sale.source === 'pages' && sale.status === 'active') {
          const button = text('button','Αίτημα ακύρωσης');
          button.type='button';
          button.addEventListener('click',() => request(sale,expire));
          row.append(button);
        }
        list.append(row);
      }
      if (!result.sales.length) list.append(text('small','Καμία σημερινή καταχώρηση.'));
      if (!recent.querySelector('dialog[open]')) recent.replaceChildren(list);
      loaded=Date.now();
    } catch (error) {
      if (epoch !== generation) return;
      if (error.code === 'AUTH') {expire();return;}
      const retry=text('button','Ανανέωση πωλήσεων');
      retry.type='button';
      retry.addEventListener('click',() => {loaded=0;open(session,name,expire);});
      recent.replaceChildren(text('small',error.message || 'Δεν φορτώθηκαν οι πωλήσεις.'),retry);
    } finally {if (epoch === generation) loading=false;}
  }
  window.SellerRecent = Object.freeze({open,close});
})();
