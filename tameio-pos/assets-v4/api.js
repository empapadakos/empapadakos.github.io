(() => {
  'use strict';
  const endpoint = 'https://script.google.com/macros/s/AKfycbzE7mJ-sQZbBMyxDn1D8iWHeJkVvBszQT6NJHAW9nRlF6yyuAfveC-iASctbuqSNnbmEg/exec';
  const app = 'tameio-pages-v1';

  function failure(code, message) {
    return Object.assign(new Error(message), { code });
  }

  async function send(action, fields, accepted) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 125000);
    const unavailable = action === 'sale'
      ? 'Η καταχώρηση δεν επιβεβαιώθηκε. Δοκίμασε ξανά με την ίδια πώληση.'
      : 'Δεν επιβεβαιώθηκε η σύνδεση με το ταμείο. Δοκίμασε ξανά.';
    try {
      const response = await fetch(endpoint, {
        method: 'POST', mode: 'cors', credentials: 'omit', redirect: 'follow',
        referrerPolicy: 'no-referrer', cache: 'no-store', signal: controller.signal,
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ app, action, ...fields })
      });
      const reply = await response.json();
      if (reply?.ok === false && typeof reply.code === 'string' && typeof reply.message === 'string') {
        throw failure(reply.code, reply.message);
      }
      if (!response.ok || reply?.ok !== true || !accepted(reply.data)) throw failure('NETWORK', unavailable);
      return reply.data;
    } catch (error) {
      if (error instanceof Error && typeof error.code === 'string') throw error;
      throw failure('NETWORK', unavailable);
    } finally {
      clearTimeout(timeout);
    }
  }

  window.POSAPI = Object.freeze({
    health: () => send('health', {}, data => data?.service === app && data?.ready === true),
    login: pin => send('login', { pin }, data => typeof data?.token === 'string' && data.token.length > 0),
    stats: token => send('stats', { token }, data => Array.isArray(data?.sellers)),
    adminLogin: (token, pin) => send('adminLogin', { token, pin }, data => typeof data?.token === 'string' && data.token.length > 0),
    history: (token, adminToken, filter) => send('history', { token, adminToken, filter }, data =>
      Number.isSafeInteger(data?.totalCount) && data.totalCount >= 0 &&
      Number.isSafeInteger(data?.totalCents) && data.totalCents >= 0 &&
      Array.isArray(data.sales) && Array.isArray(data.byMethod) && Array.isArray(data.bySeller)),
    sellerRecent: (token, seller) => send('sellerRecent', { token, seller }, data => Array.isArray(data?.sales)),
    requestVoid: (token, id, seller, reason, requestId) =>
      send('requestVoid', { token, id, seller, reason, requestId }, data => !!data && typeof data === 'object'),
    voidRequests: (token, adminToken) => send('voidRequests', { token, adminToken }, data => Array.isArray(data?.requests)),
    resolveVoid: (token, adminToken, requestId, decision) =>
      send('resolveVoid', { token, adminToken, requestId, decision }, data => !!data && typeof data === 'object'),
    voidSale: (token, adminToken, id, reason) =>
      send('voidSale', { token, adminToken, id, reason }, data => !!data && typeof data === 'object'),
    cartList: token => send('cartList', { token }, data => Array.isArray(data?.carts)),
    cartRemove: (token, id, version) =>
      send('cartRemove', { token, id, version }, data => !!data && typeof data === 'object'),
    cartCheckout: (token, id, version, payment) =>
      send('cartCheckout', { token, id, version, payment }, data => !!data && typeof data === 'object'),
    sale: (token, sale) => send('sale', { token, sale }, data =>
      data?.id === sale.id && data.amountCents === sale.amountCents &&
      data.tenderedCents === sale.tenderedCents &&
      data.changeCents === (sale.method === 'cash' ? sale.tenderedCents - sale.amountCents : 0))
  });
})();
