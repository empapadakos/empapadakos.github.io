if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    // Installation is optional. The online cashier still runs in the tab.
  });
}
