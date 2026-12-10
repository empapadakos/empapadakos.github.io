const installButton = document.getElementById("install-app");
const standalone = window.matchMedia("(display-mode: standalone)");
let installPrompt;

window.addEventListener("beforeinstallprompt", event => {
  if (standalone.matches) return;
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});

installButton.addEventListener("click", async () => {
  if (!installPrompt) return;
  const prompt = installPrompt;
  installPrompt = undefined;
  installButton.disabled = true;
  try {
    await prompt.prompt();
  } catch (error) {
    console.warn("Could not open the installation prompt", error);
  } finally {
    installButton.hidden = !installPrompt || standalone.matches;
    installButton.disabled = false;
  }
});

window.addEventListener("appinstalled", () => {
  installPrompt = undefined;
  installButton.hidden = true;
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(new URL("./service-worker.js", import.meta.url)).catch(error => {
    console.warn("Could not register the app's service worker", error);
  });
}
