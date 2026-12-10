const CATALOG_ENDPOINT = "https://dwzbpfjvgphhtnweugfg.supabase.co/functions/v1/flavor-catalog";
const MAX_ACTIVE_QUOTES = 4;
const CATALOG_BUDGET_MS = 75000;
const QUOTE_BUDGET_MS = 12000;

function retryDelay(response) {
  if (response.status !== 503) return null;
  const header = response.headers.get("Retry-After")?.trim();
  if (!header) return null;
  const delay = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now();
  return Number.isFinite(delay) ? Math.max(250, delay) : null;
}

function waitToRetry(delay, signal) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    function abort() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, delay);
    signal.addEventListener("abort", abort, { once: true });
  });
}

async function getCatalogJSON(url, budgetMs, snapshotSignal) {
  const deadline = performance.now() + budgetMs;
  const timeout = AbortSignal.timeout(budgetMs);
  const budgetSignal = snapshotSignal ? AbortSignal.any([snapshotSignal, timeout]) : timeout;
  while (true) {
    budgetSignal.throwIfAborted();
    const response = await fetch(url, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      signal: AbortSignal.any([budgetSignal, AbortSignal.timeout(15000)]),
    });
    if (response.ok) return response.json();
    const delay = retryDelay(response);
    if (delay === null || performance.now() + delay >= deadline) {
      throw new Error(`Catalog returned ${response.status}`);
    }
    await waitToRetry(delay, budgetSignal);
  }
}

export function fetchCatalog() {
  return getCatalogJSON(CATALOG_ENDPOINT, CATALOG_BUDGET_MS);
}

async function fetchQuote(id, signal) {
  const url = new URL(CATALOG_ENDPOINT);
  url.searchParams.set("product_id", id);
  const quote = await getCatalogJSON(url, QUOTE_BUDGET_MS, signal);
  if (quote?.productId !== id || (quote.price !== null && !(Number.isFinite(quote.price) && quote.price > 0))) {
    throw new TypeError("Invalid product quote");
  }
  return quote.price;
}

export function createQuoteQueue(onUpdate) {
  const queued = new Map();
  let snapshot = new AbortController();
  let activeCount = 0;

  async function load(product, signal) {
    product.quoteState = "loading";
    activeCount += 1;
    try {
      const price = await fetchQuote(product.id, signal);
      if (signal.aborted) return;
      product.price = price;
      product.quoteState = price === null ? "unavailable" : "available";
    } catch {
      if (signal.aborted) return;
      product.quoteState = "error";
    } finally {
      activeCount -= 1;
      pump();
      if (!signal.aborted) onUpdate(product);
    }
  }

  function pump() {
    while (activeCount < MAX_ACTIVE_QUOTES && queued.size) {
      let product = queued.keys().next().value;
      for (const [candidate, priority] of queued) {
        if (!priority) continue;
        product = candidate;
        break;
      }
      queued.delete(product);
      void load(product, snapshot.signal);
    }
  }

  function enqueue(product, { priority = false, retry = false } = {}) {
    if (product.quoteState === "queued") {
      if (priority) queued.set(product, true);
      return;
    }
    const retrying = retry && product.quoteState === "error";
    if (product.quoteState !== "idle" && !retrying) return;
    product.quoteState = "queued";
    queued.set(product, priority);
    if (retrying) onUpdate(product);
    pump();
  }

  function unqueue(product) {
    if (queued.get(product) !== false) return;
    queued.delete(product);
    product.quoteState = "idle";
  }

  function clearVisible() {
    for (const product of queued.keys()) unqueue(product);
  }

  function reset() {
    snapshot.abort();
    snapshot = new AbortController();
    queued.clear();
  }

  return { enqueue, unqueue, clearVisible, reset };
}
