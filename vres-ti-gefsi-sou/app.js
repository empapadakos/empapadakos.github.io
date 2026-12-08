const elements = Object.fromEntries([
  "search-input", "search-form", "clear-search", "category-cards", "catalog-heading",
  "results-count", "catalog-grid", "catalog-state", "size-filter", "sort-filter",
  "show-unpublished", "selection-button", "selection-count", "selection-dialog",
  "selection-list", "clear-selection", "close-selection", "filter-reset",
  "status-message", "load-more",
].map(id => [id, document.getElementById(id)]));

const profileLabels = {
  all: "Όλα τα προφίλ",
  fruit: "Φρούτα",
  dessert: "Γλυκά",
  tobacco: "Καπνικά",
  fresh: "Δροσερά",
  other: "Άλλες γεύσεις",
};

const artworkByProduct = {
  4225: "strawberry-ice-cream",
  4226: "strawberry-ice-cream",
  4227: "blueberry-donut",
  4228: "blueberry-donut",
  4229: "gummy-strawberry",
  4230: "gummy-strawberry",
  4231: "gummy-watermelon",
  4232: "gummy-watermelon",
  5379: "banana-cream",
  5398: "gummy-strawberry",
  5583: "gummy-watermelon",
  5584: "strawberry-ice-cream",
  5585: "blueberry-donut",
  5878: "berry-yogurt",
};

const flavorAliases = [
  ["strawberry", "φράουλα"], ["blueberry", "μύρτιλο"], ["berries", "μούρα"],
  ["forest fruits", "φρούτα του δάσους"], ["red fruits", "κόκκινα φρούτα"],
  ["watermelon", "καρπούζι"], ["melon", "πεπόνι"], ["peach", "ροδάκινο"],
  ["pear", "αχλάδι"], ["banana", "μπανάνα"], ["mango", "μάνγκο"],
  ["pineapple", "ανανάς"], ["apple", "μήλο"], ["cherry", "κεράσι"],
  ["orange", "πορτοκάλι"], ["sanguine", "σαγκουίνι"], ["lemon", "λεμόνι"],
  ["lemonade", "λεμονάδα"], ["grape", "σταφύλι"], ["coconut", "καρύδα"],
  ["vanilla", "βανίλια"], ["cream", "κρέμα"], ["ice cream", "παγωτό"],
  ["chocolate", "σοκολάτα"], ["caramel", "καραμέλα"], ["biscuit", "μπισκότο"],
  ["donut", "ντόνατ"], ["jam", "μαρμελάδα"], ["syrup", "σιρόπι"],
  ["jelly beans", "ζελεδάκι"], ["honey", "μέλι"], ["coffee", "καφές"],
  ["cinnamon", "κανέλα"], ["tobacco", "καπνός", "καπνικό", "καπνικά"],
  ["mint", "μέντα"], ["ice", "πάγος"], ["yoghurt", "γιαούρτι"],
  ["almond", "αμύγδαλο"], ["pistachio", "φιστίκι"], ["walnut", "καρύδι"],
].map(group => group.map(normalize));

const categoryButtons = [...elements["category-cards"].querySelectorAll("button[data-profile]")];
const defaultHeading = elements["catalog-heading"].textContent;
const money = new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" });
const greekOrder = new Intl.Collator("el-GR", { sensitivity: "base", numeric: true });
const PAGE_SIZE = 12;
const SELECTION_KEY = "vres-ti-gefsi-sou:selection-v1";

let catalog = [];
let catalogById = new Map();
let selectedIds = restoreSelection();
let activeProfile = "all";
let displayLimit = PAGE_SIZE;
let loadState = "loading";

function normalize(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("ς", "σ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function searchIndex(product) {
  const nameAndFlavors = normalize([product.name, ...product.flavors].join(" "));
  const padded = ` ${nameAndFlavors} `;
  const aliases = flavorAliases.flatMap(group => (
    group.some(word => padded.includes(` ${word} `)) ? group : []
  ));
  return normalize([
    nameAndFlavors,
    "sku", product.sku, product.id,
    ...product.profiles.map(profile => profileLabels[profile]),
    ...aliases,
  ].join(" "));
}

function readScope() {
  return elements["show-unpublished"].checked
    ? catalog
    : catalog.filter(product => product.published);
}

function restoreSelection() {
  try {
    const saved = JSON.parse(localStorage.getItem(SELECTION_KEY) ?? "[]");
    return new Set(Array.isArray(saved) ? saved.filter(id => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function persistSelection() {
  try {
    localStorage.setItem(SELECTION_KEY, JSON.stringify([...selectedIds]));
  } catch {
    // The current selection still works when browser storage is unavailable.
  }
}

function announce(message) {
  elements["status-message"].textContent = message;
}

function node(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value !== undefined) element.textContent = value;
  return element;
}

function updateSizes() {
  const select = elements["size-filter"];
  const previous = select.value;
  const sizes = [...new Set(readScope()
    .map(product => product.bottleMl)
    .filter(size => size !== null))].sort((a, b) => a - b);
  select.replaceChildren(new Option("Όλες οι συσκευασίες", ""));
  for (const size of sizes) {
    select.add(new Option(`${size} ml`, String(size)));
  }
  if (sizes.some(size => String(size) === previous)) select.value = previous;
}

function updateCategories(scope) {
  const counts = { all: scope.length };
  for (const product of scope) {
    for (const profile of product.profiles) {
      counts[profile] = (counts[profile] ?? 0) + 1;
    }
  }
  for (const button of categoryButtons) {
    const profile = button.dataset.profile;
    button.setAttribute("aria-pressed", String(profile === activeProfile));
    button.hidden = profile === "other" && profile !== activeProfile && !counts[profile];
    const count = button.querySelector("[data-count]");
    if (count) count.textContent = loadState === "ready" ? String(counts[profile] ?? 0) : "–";
  }
}

function matchingProducts(scope) {
  const terms = normalize(elements["search-input"].value).split(" ").filter(Boolean);
  const size = elements["size-filter"].value;
  const matching = scope.filter(product =>
    (activeProfile === "all" || product.profiles.includes(activeProfile)) &&
    (size === "" || String(product.bottleMl) === size) &&
    terms.every(term => product.searchIndex.includes(term))
  );
  const sort = elements["sort-filter"].value;

  if (sort === "name") {
    matching.sort((a, b) => greekOrder.compare(a.name, b.name));
  }
  if (sort === "price-asc" || sort === "price-desc") {
    const direction = sort === "price-asc" ? 1 : -1;
    matching.sort((a, b) => {
      if (a.price === null || b.price === null) return Number(a.price === null) - Number(b.price === null);
      return direction * (a.price - b.price);
    });
  }
  return matching;
}

function updateProductSelect(button, product) {
  const selected = selectedIds.has(product.id);
  button.textContent = selected ? "Επιλέχθηκε" : "Επιλογή";
  button.classList.toggle("is-selected", selected);
  button.setAttribute("aria-pressed", String(selected));
  button.setAttribute("aria-label", `Επιλογή προϊόντος ${product.name}`);
}

function productCard(product, index) {
  const card = node("article", "product-card");
  card.dataset.productId = product.id;
  const profile = product.profiles.includes(activeProfile) ? activeProfile : product.profiles[0] ?? "other";
  card.dataset.profile = profile;

  const image = node("img", "product-image");
  const artwork = Object.hasOwn(artworkByProduct, product.id) ? artworkByProduct[product.id] : profile;
  image.src = new URL(`./assets/${artwork}.webp`, import.meta.url).href;
  image.alt = "";
  image.loading = index < 3 ? "eager" : "lazy";
  image.decoding = "async";
  const body = node("div", "product-body");
  const meta = node("div", "product-meta");
  if (product.bottleMl !== null) {
    meta.append(node("span", "product-volume", `${product.bottleMl} ml`));
  }
  if (!product.published) {
    meta.append(node("span", "product-draft", "Μη δημοσιευμένο"));
  }
  body.append(meta, node("h3", "product-name", product.name));

  if (product.flavors.length) {
    body.append(node("p", "product-flavors", product.flavors.join(" · ")));
  }
  const footer = node("div", "product-footer");
  const price = node("span", "product-price", product.price === null ? "—" : money.format(product.price));
  const select = node("button", "product-select");
  select.type = "button";
  select.dataset.selectProduct = product.id;
  updateProductSelect(select, product);
  footer.append(price, select);
  body.append(footer);
  card.append(image, body);
  return card;
}

function updateFilterControls() {
  const hasText = elements["search-input"].value.length > 0;
  elements["clear-search"].hidden = !hasText;
  elements["filter-reset"].hidden = !(
    hasText || activeProfile !== "all" || elements["size-filter"].value !== "" ||
    elements["sort-filter"].value !== "featured" || elements["show-unpublished"].checked
  );
}

function resultLabel(count) {
  return count === 1 ? "1 προϊόν" : `${count} προϊόντα`;
}

function renderCatalog({ append = false } = {}) {
  const grid = elements["catalog-grid"];
  const state = elements["catalog-state"];
  const more = elements["load-more"];
  const resultCount = elements["results-count"];
  const scope = readScope();

  updateFilterControls();
  updateCategories(scope);
  elements["catalog-heading"].textContent = activeProfile === "all"
    ? defaultHeading
    : profileLabels[activeProfile];

  grid.setAttribute("aria-busy", String(loadState === "loading"));
  more.hidden = true;

  if (loadState !== "ready") {
    grid.replaceChildren();
    resultCount.textContent = "";
    state.hidden = false;
    state.textContent = loadState === "loading" ? "Ο κατάλογος φορτώνει…" : "Ο κατάλογος δεν φόρτωσε.";
    if (loadState === "error") {
      const retry = node("button", "catalog-retry", "Δοκίμασε ξανά");
      retry.type = "button";
      retry.addEventListener("click", loadCatalog);
      state.append(" ", retry);
    }
    return;
  }

  const products = matchingProducts(scope);
  resultCount.textContent = resultLabel(products.length);
  state.hidden = products.length > 0;
  state.textContent = products.length ? "" : "Δεν βρέθηκαν προϊόντα με αυτά τα φίλτρα.";
  const start = append ? grid.children.length : 0;
  const cards = products.slice(start, displayLimit).map((product, index) => productCard(product, start + index));
  if (append) grid.append(...cards);
  else grid.replaceChildren(...cards);
  more.hidden = displayLimit >= products.length;
}

function resetPage() {
  displayLimit = PAGE_SIZE;
  renderCatalog();
}

function resetFilters() {
  activeProfile = "all";
  elements["search-input"].value = "";
  elements["sort-filter"].value = "featured";
  elements["show-unpublished"].checked = false;
  updateSizes();
  elements["size-filter"].value = "";
  resetPage();
  elements["search-input"].focus();
}

function updateSelectionCount() {
  elements["selection-count"].textContent = String(selectedIds.size);
}

function renderSelection() {
  const list = elements["selection-list"];
  list.replaceChildren();
  elements["clear-selection"].hidden = selectedIds.size === 0;
  if (selectedIds.size === 0) {
    list.append(node("p", "selection-empty", "Δεν έχεις επιλέξει προϊόντα ακόμη."));
    return;
  }

  for (const id of selectedIds) {
    const product = catalogById.get(id);
    if (!product) continue;
    const row = node(list.tagName === "UL" || list.tagName === "OL" ? "li" : "div", "selection-row");
    const item = node("div", "selection-item");
    const details = [
      product.bottleMl === null ? null : `${product.bottleMl} ml`,
      product.price === null ? null : money.format(product.price),
      product.published ? null : "Μη δημοσιευμένο",
    ].filter(Boolean);
    item.append(node("strong", "", product.name), node("span", "", details.join(" · ")));
    const remove = node("button", "selection-remove", "Αφαίρεση");
    remove.type = "button";
    remove.dataset.removeProduct = id;
    remove.setAttribute("aria-label", `Αφαίρεση προϊόντος ${product.name}`);
    row.append(item, remove);
    list.append(row);
  }
}

function updateSelection() {
  persistSelection();
  updateSelectionCount();
  for (const button of elements["catalog-grid"].querySelectorAll("[data-select-product]")) {
    updateProductSelect(button, catalogById.get(button.dataset.selectProduct));
  }
  if (elements["selection-dialog"].open) renderSelection();
}

async function loadCatalog() {
  loadState = "loading";
  renderCatalog();
  try {
    const response = await fetch(new URL("./data/catalog.json", import.meta.url));
    if (!response.ok) throw new Error(`Catalog returned ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("Catalog must be an array");
    catalog = data.map(product => ({ ...product, searchIndex: searchIndex(product) }));
    catalogById = new Map(catalog.map(product => [product.id, product]));
    selectedIds = new Set([...selectedIds].filter(id => catalogById.has(id)));
    persistSelection();
    updateSelectionCount();
    updateSizes();
    loadState = "ready";
  } catch (error) {
    console.error("Could not load catalog", error);
    loadState = "error";
  }
  renderCatalog();
  if (elements["selection-dialog"].open) renderSelection();
}

elements["search-form"].addEventListener("submit", event => {
  event.preventDefault();
  resetPage();
  elements["catalog-heading"].focus({ preventScroll: true });
  document.getElementById("catalog").scrollIntoView();
});

elements["search-input"].addEventListener("input", resetPage);
elements["clear-search"].addEventListener("click", () => {
  elements["search-input"].value = "";
  resetPage();
  elements["search-input"].focus();
});

elements["category-cards"].addEventListener("click", event => {
  const button = event.target.closest("button[data-profile]");
  if (!button) return;
  activeProfile = button.dataset.profile;
  resetPage();
});

elements["size-filter"].addEventListener("change", resetPage);
elements["sort-filter"].addEventListener("change", resetPage);
elements["show-unpublished"].addEventListener("change", () => {
  updateSizes();
  resetPage();
});
elements["filter-reset"].addEventListener("click", resetFilters);
elements["load-more"].addEventListener("click", () => {
  const firstNewIndex = displayLimit;
  displayLimit += PAGE_SIZE;
  renderCatalog({ append: true });
  elements["catalog-grid"].children[firstNewIndex]?.querySelector(".product-select")?.focus();
});

elements["catalog-grid"].addEventListener("click", event => {
  const button = event.target.closest("[data-select-product]");
  if (!button) return;
  const product = catalogById.get(button.dataset.selectProduct);
  if (selectedIds.delete(product.id)) {
    announce(`Αφαιρέθηκε από τις επιλογές σου. ${product.name}`);
  } else {
    selectedIds.add(product.id);
    announce(`Προστέθηκε στις επιλογές σου. ${product.name}`);
  }
  updateSelection();
});

elements["selection-button"].addEventListener("click", () => {
  renderSelection();
  elements["selection-dialog"].showModal();
  elements["close-selection"].focus();
});
elements["close-selection"].addEventListener("click", () => elements["selection-dialog"].close());
elements["selection-dialog"].addEventListener("close", () => elements["selection-button"].focus());
elements["selection-dialog"].addEventListener("click", event => {
  const dialog = elements["selection-dialog"];
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});
elements["selection-list"].addEventListener("click", event => {
  const remove = event.target.closest("[data-remove-product]");
  if (!remove) return;
  const buttons = [...elements["selection-list"].querySelectorAll("[data-remove-product]")];
  const index = buttons.indexOf(remove);
  selectedIds.delete(remove.dataset.removeProduct);
  updateSelection();
  const remaining = elements["selection-list"].querySelectorAll("[data-remove-product]");
  (remaining[index] ?? remaining[index - 1] ?? elements["close-selection"]).focus();
  announce("Το προϊόν αφαιρέθηκε από τις επιλογές σου.");
});
elements["clear-selection"].addEventListener("click", () => {
  selectedIds.clear();
  updateSelection();
  elements["close-selection"].focus();
  announce("Η λίστα επιλογών καθαρίστηκε.");
});

updateSelectionCount();
loadCatalog();
