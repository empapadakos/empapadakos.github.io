import { noteArtwork } from "./note-art.js?v=guide-26";
import { cancelCartFlight, cancelCartFlights, flyFromCart, flyToCart } from "./cart-flight.js?v=guide-25";
import { captureProfileTiles, flyProfileTiles, cancelProfileTileFlights } from "./profile-flight.js?v=guide-22";
import { SWEET_FAMILIES, matchesSweetFamilies, sweetFamilyOptions, sweetNoteOptions, sweetShortlist } from "./sweet-guide.js?v=guide-27";
import { createQuoteQueue, fetchCatalog } from "./catalog-client.js?v=guide-23";
import { productScenes } from "./product-scenes.js?v=guide-26";

const elements = Object.fromEntries([
  "search-input", "search-form", "search-chips", "search-suggestions", "category-cards", "catalog-heading",
  "results-count", "catalog-grid", "catalog-state", "size-filter", "sort-filter",
  "selection-button", "selection-count", "selection-dialog",
  "selection-view", "selection-list", "clear-selection", "close-selection", "filter-reset", "start-checkout",
  "nicotine-view", "nicotine-heading", "nicotine-back", "nicotine-progress", "nicotine-product", "nicotine-options",
  "checkout-view", "checkout-heading", "checkout-back", "checkout-items", "checkout-status", "submit-checkout",
  "basket-view", "basket-heading", "basket-number",
  "status-message", "load-more", "guide-profiles", "guide-notes-panel", "guide-notes",
  "guide-reset", "guide-close", "guide-notes-heading", "guide-notes-reset", "guide-new-search", "guide-results", "guide-summary",
  "guide-results-count", "guide-results-unit", "guide-notes-prompt", "guided-sweet", "guided-choices",
  "guided-selected", "guided-options", "guided-recommendations", "guided-actions",
].map(id => [id, document.getElementById(id)]));

const profileLabels = {
  all: "Όλα τα προφίλ",
  fruit: "Φρούτα",
  dessert: "Γλυκά",
  tobacco: "Καπνικά",
  fresh: "Δροσερά",
  other: "Άλλες γεύσεις",
};

const sweetFamilyQuestions = {
  creamy: "Ποια γεύση να ξεχωρίζει στο κρεμώδες γλυκό σου;",
  biscuit: "Τι να θυμίζει το γλυκό σου;",
  "chocolate-caramel": "Ποια γλυκιά νότα να ξεχωρίζει;",
  "fruity-sweet": "Ποια νότα να ξεχωρίζει στο φρουτένιο γλυκό σου;",
  nuts: "Ποια γεύση να ξεχωρίζει στο γλυκό με ξηρούς καρπούς;",
  candy: "Τι γεύση να έχει το ζαχαρωτό σου;",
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

const flavorTerms = [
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
  ["peanut butter", "φυστικοβούτυρο", "φιστικοβούτυρο"], ["dough", "ζύμη"],
  ["butter caramel", "καραμέλα βουτύρου"], ["cereals", "δημητριακά"],
  ["custard vanilla", "βανίλια Custard", "vanilla custard"],
  ["custard cream", "κρέμα Custard", "cream custard"],
  ["cake", "κέικ"], ["pudding", "πουτίγκα"], ["milk", "γάλα"],
  ["turkish tobacco", "καπνός Τουρκίας"], ["belgian vanilla", "βανίλια Βελγίου"],
  ["havana cigar", "πούρο Αβάνας"], ["cardamom", "κάρδαμο"], ["brioche", "μπριός"],
  ["lollipop", "γλειφιτζούρι"], ["sponge cake", "παντεσπάνι"],
  ["white chocolate", "λευκή σοκολάτα"], ["chocolate sprinkles", "τρούφα ζαχαροπλαστικής"],
  ["french vanilla", "γαλλική βανίλια"], ["blackcurrant", "μαύρο φραγκοστάφυλο"],
  ["blue raspberry", "μπλε σμέουρο", "μπλε βατόμουρο"],
  ["cream cheese", "τυρί κρέμα"], ["cocoa butter", "βούτυρο κακάο"],
  ["strudel", "στρούντελ"], ["milk chocolate", "σοκολάτα γάλακτος"],
  ["kataifi", "κανταΐφι"], ["pink lemonade", "ροζ λεμονάδα"],
  ["blue bubble gum", "μπλε τσιχλόφουσκα"],
];

const flavorAliases = flavorTerms.map(group => group.map(normalize));
const guideAliases = new Map(flavorTerms.flatMap(([canonical, greek, ...aliases]) => (
  [canonical, greek, ...aliases].map(alias => [
    normalize(alias),
    { key: normalize(canonical), label: greek[0].toLocaleUpperCase("el-GR") + greek.slice(1) },
  ])
)));

const categoryButtons = [...elements["category-cards"].querySelectorAll("button[data-profile]")];
const guideButtons = [...elements["guide-profiles"].querySelectorAll("button[data-guide-profile]")];
const defaultHeading = elements["catalog-heading"].textContent;
const defaultSearchPlaceholder = elements["search-input"].placeholder;
const money = new Intl.NumberFormat("el-GR", { style: "currency", currency: "EUR" });
const greekOrder = new Intl.Collator("el-GR", { sensitivity: "base", numeric: true });
const PAGE_SIZE = 12;
const SEARCH_SUGGESTION_LIMIT = 8;
const SELECTION_KEY = "vres-ti-gefsi-sou:selection-v1";
const MAX_PRODUCT_QUANTITY = 1666;
const ADDITION_FEEDBACK_MS = 1000;
const REMOVAL_FEEDBACK_MS = 2000;
const PRODUCT_FEEDBACK_LABELS = {
  added: "Προσθήκη +1",
  removed: "Αφαιρέθηκε",
  limit: "Μέγιστη ποσότητα",
};
const BASKET_REQUEST_KEY = "vres-ti-gefsi-sou:basket-request-v1";
const BASKET_ENDPOINT = "https://dwzbpfjvgphhtnweugfg.supabase.co/functions/v1/flavor-basket";
const STOREFRONT_IMAGE_ORIGINS = new Set(["https://vapexperts.gr", "https://www.vapexperts.gr"]);
const STOREFRONT_IMAGE_PATH = /^\/images\/(?:[A-Za-z0-9._~!$&'()+,;=@-]|%[A-Fa-f0-9]{2})+(?:\/(?:[A-Za-z0-9._~!$&'()+,;=@-]|%[A-Fa-f0-9]{2})+)*$/;
const STOREFRONT_IMAGE_EXTENSION = /\.(?:avif|gif|jpe?g|png|webp)$/i;
const UNSAFE_IMAGE_ENCODING = /%(?:[01][0-9a-f]|23|25|2e|2f|3f|5c|7f)/i;
const QUOTE_LABELS = {
  idle: "Έλεγχος τιμής…",
  queued: "Έλεγχος τιμής…",
  loading: "Έλεγχος τιμής…",
  unavailable: "Μη διαθέσιμη τιμή",
  error: "Η τιμή δεν φορτώθηκε",
};
const CHECKOUT_VIEWS = ["selection", "nicotine", "checkout", "basket"];
const NICOTINE_STRENGTHS = [0, 1.5, 3, 4.5, 6, 7.5, 9, 12, 15, 18];
const strengthLabel = new Intl.NumberFormat("el-GR", { maximumFractionDigits: 1 });
const pendingBaskets = restorePendingBaskets();

let catalog = [];
let catalogById = new Map();
let selectedQuantities = restoreSelection();
const productFeedback = new Map();
let checkoutView = "selection";
let checkoutProducts = [];
let checkoutStrengths = [];
let checkoutIndex = 0;
let checkoutSubmitting = false;
let activeProfile = "all";
let guideDismissed = false;
let selectedNotes = new Map();
let sweetFamily = null;
let sweetView = "questions";
const searchChips = new Map();
let searchVocabulary = [];
let searchSuggestions = [];
let activeSuggestion = -1;
let displayLimit = PAGE_SIZE;
let loadState = "loading";
const quoteQueue = createQuoteQueue(updateProductQuote);
const quoteObserver = typeof IntersectionObserver === "function"
  ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.target.isConnected) continue;
      const product = catalogById.get(entry.target.dataset.productId);
      if (!product) continue;
      if (entry.isIntersecting) quoteQueue.enqueue(product);
      else quoteQueue.unqueue(product);
    }
  }, { rootMargin: "160px 0px" })
  : null;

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

function updateSearchVocabulary() {
  const flavors = new Map();
  const products = catalog.map(product => {
    for (const [key, label] of product.guideNotes) {
      if (flavors.has(key)) continue;
      const aliases = flavorAliases.find(group => group[0] === key) ?? [];
      flavors.set(key, {
        id: `flavor:${key}`, type: "flavor", value: key, label, meta: "Γεύση",
        variants: [...new Set([key, normalize(label), ...aliases])],
      });
    }
    return {
      id: `product:${product.id}`, type: "product", value: product.id,
      label: product.name, meta: product.sku ? `SKU ${product.sku}` : "Προϊόν",
      variants: [product.name, product.sku, product.id, `sku ${product.sku}`].map(normalize).filter(Boolean),
    };
  });
  searchVocabulary = [...flavors.values(), ...products];
}

function renderSearchChips() {
  const chips = [...searchChips.values()].map(({ id, label }) => {
    const chip = node("span", "search-chip");
    const remove = node("button", "search-chip-remove", "×");
    remove.type = "button";
    remove.dataset.removeSearchChip = id;
    remove.setAttribute("aria-label", `Αφαίρεση όρου ${label}`);
    chip.append(node("span", "search-chip-label", label), remove);
    return chip;
  });
  elements["search-chips"].replaceChildren(...chips);
  elements["search-input"].placeholder = chips.length ? "Πρόσθεσε γεύση" : defaultSearchPlaceholder;
}

function addSearchChip(choice) {
  searchChips.set(choice.id, choice);
}

function textChoice(text) {
  const value = normalize(text);
  if (!value) return null;
  return searchVocabulary.find(choice => choice.variants.includes(value))
    ?? { id: `text:${value}`, type: "text", value, label: text.trim() };
}

function suggestionRank(variants, query) {
  if (variants.includes(query)) return 0;
  if (variants.some(value => value.startsWith(query))) return 1;
  if (variants.some(value => value.includes(` ${query}`))) return 2;
  if (variants.some(value => value.includes(query))) return 3;
  return Infinity;
}

function closeSearchSuggestions() {
  searchSuggestions = [];
  activeSuggestion = -1;
  elements["search-suggestions"].hidden = true;
  elements["search-input"].setAttribute("aria-expanded", "false");
  elements["search-input"].removeAttribute("aria-activedescendant");
}

function renderSearchSuggestions() {
  const input = elements["search-input"];
  const list = elements["search-suggestions"];
  const query = normalize(input.value);
  if (!query || document.activeElement !== input) {
    closeSearchSuggestions();
    return;
  }
  searchSuggestions = searchVocabulary
    .filter(choice => !searchChips.has(choice.id))
    .map(choice => ({ choice, rank: suggestionRank(choice.variants, query) }))
    .filter(({ rank }) => Number.isFinite(rank))
    .sort((a, b) => a.rank - b.rank ||
      Number(a.choice.type === "product") - Number(b.choice.type === "product") ||
      greekOrder.compare(a.choice.label, b.choice.label))
    .slice(0, SEARCH_SUGGESTION_LIMIT)
    .map(({ choice }) => choice);
  if (searchSuggestions.length === 0) {
    closeSearchSuggestions();
    return;
  }

  activeSuggestion = -1;
  input.removeAttribute("aria-activedescendant");
  const options = searchSuggestions.map((choice, index) => {
    const option = node("div", "search-suggestion");
    option.id = `search-suggestion-${index}`;
    option.dataset.searchSuggestion = String(index);
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", "false");
    option.append(node("span", "search-suggestion-label", choice.label), node("small", "search-suggestion-meta", choice.meta));
    return option;
  });
  list.replaceChildren(...options);
  list.scrollTop = 0;
  list.hidden = false;
  input.setAttribute("aria-expanded", "true");
}

function chooseSearchSuggestion(choice) {
  addSearchChip(choice);
  elements["search-input"].value = "";
  closeSearchSuggestions();
  renderSearchChips();
  resetPage();
  elements["search-input"].focus();
}

function updateSearchInput() {
  const input = elements["search-input"];
  const complete = input.value.split(/[,;]+/u);
  const unfinished = complete.pop();
  if (complete.length) input.value = unfinished.trimStart();

  const query = normalize(input.value);
  if (query && /\s$/u.test(input.value) && input.selectionStart === input.value.length) {
    const exact = searchVocabulary.some(choice => choice.variants.includes(query));
    const canExtend = searchVocabulary.some(choice => choice.variants.some(value => value.startsWith(`${query} `)));
    if (exact || !canExtend) {
      complete.push(input.value);
      input.value = "";
    }
  }
  for (const term of complete) {
    const choice = textChoice(term);
    if (choice) addSearchChip(choice);
  }
  if (complete.length) renderSearchChips();
  resetPage();
  renderSearchSuggestions();
}

function removeSearchChip(id) {
  if (!searchChips.delete(id)) return;
  renderSearchChips();
  resetPage();
  elements["search-input"].focus();
  renderSearchSuggestions();
}

function clearSearch() {
  elements["search-input"].value = "";
  searchChips.clear();
  renderSearchChips();
  closeSearchSuggestions();
}

function restoreSelection() {
  const selection = new Map();
  try {
    const saved = JSON.parse(localStorage.getItem(SELECTION_KEY) ?? "[]");
    if (!Array.isArray(saved)) return selection;
    for (const entry of saved) {
      const [id, quantity] = typeof entry === "string" ? [entry, 1] : Array.isArray(entry) ? entry : [];
      if (typeof id === "string" && Number.isSafeInteger(quantity) && quantity > 0) {
        selection.set(id, Math.min(quantity, MAX_PRODUCT_QUANTITY));
      }
    }
  } catch {
    // The catalog starts with an empty basket when browser storage is unavailable.
  }
  return selection;
}

function persistSelection() {
  try {
    localStorage.setItem(SELECTION_KEY, JSON.stringify([...selectedQuantities]));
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
  const sizes = [...new Set(catalog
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

function productNotes(flavors) {
  const notes = new Map();
  for (const flavor of flavors) {
    const key = normalize(flavor);
    if (!key) continue;
    const alias = guideAliases.get(key);
    notes.set(alias?.key ?? key, alias?.label ?? flavor);
  }
  return notes;
}

function guideNoteOptions(products) {
  const options = new Map();
  for (const product of products) {
    for (const [key, label] of product.guideNotes) {
      const option = options.get(key) ?? { key, label, count: 0 };
      option.count += 1;
      options.set(key, option);
    }
  }
  const selected = [...selectedNotes].map(([key, label]) => options.get(key) ?? { key, label, count: 0 });
  if (products.length === 1 && selected.length) return selected;
  const available = [...options.values()]
    .filter(({ key }) => !selectedNotes.has(key))
    .sort((a, b) => b.count - a.count || greekOrder.compare(a.label, b.label));
  return [...selected, ...available];
}

function renderSweetGuide(products) {
  const manual = sweetView === "notes";
  const question = elements["guided-choices"];
  const optionsArea = elements["guided-options"];
  const chips = [];
  const options = [];
  const recommendations = [];
  const actions = [];
  const choose = (label, className, action, value = "") => {
    const button = node("button", className, label);
    button.type = "button";
    button.dataset.sweetAction = action;
    button.dataset.sweetValue = value;
    return button;
  };
  const art = (className, filename) => {
    const image = node("img", className);
    image.src = new URL(`./assets/${filename}`, import.meta.url).href;
    image.alt = "";
    image.decoding = "async";
    return image;
  };
  const tile = ({ label, description, artwork, count }, action, value) => {
    const button = choose("", "guided-option", action, value);
    button.dataset.matchCount = String(count);
    const copy = node("span", "guided-option-copy");
    copy.append(node("strong", "guided-option-title", label));
    if (description) copy.append(node("span", "guided-option-description", description));
    copy.append(node("span", "guided-option-count", count === 1 ? "1 υγρό" : `${count} υγρά`));
    button.append(art("guided-option-art", artwork), copy);
    return button;
  };

  if (sweetFamily) {
    const chip = choose(`${sweetFamily.label} ×`, "guided-chip", "clear-family");
    chip.setAttribute("aria-label", `Αφαίρεση κατεύθυνσης ${sweetFamily.label}`);
    chips.push(chip);
  }
  for (const [key, label] of selectedNotes) {
    const chip = choose(`${label} ×`, "guided-chip", "clear-note", key);
    chip.setAttribute("aria-label", `Αφαίρεση νότας ${label}`);
    chips.push(chip);
  }

  const canRefine = !manual && products.length > 5;
  const families = canRefine && !sweetFamily && selectedNotes.size === 0
    ? sweetFamilyOptions(products).filter(family => family.count > 0 && family.count < products.length)
    : [];
  const notes = canRefine && families.length === 0
    ? sweetNoteOptions(products, selectedNotes, { familyId: sweetFamily?.id, limit: 4 })
    : [];
  const questionAvailable = families.length > 0 || notes.length > 0;
  const actionClass = "guided-action guided-action-quiet";
  const recommend = () => choose("Πρότεινέ μου", "guided-action guided-action-primary", "suggestions");
  optionsArea.dataset.sweetOptions = families.length ? "families" : "notes";
  if (manual) {
    question.textContent = "Ποια νότα ψάχνεις;";
    if (products.length > 0) actions.push(recommend());
    actions.push(choose("Πίσω στην καθοδήγηση", actionClass, "questions"));
  } else if (products.length === 0) {
    question.textContent = "Δεν βρήκα υγρό με αυτές τις επιλογές";
  } else if (sweetView === "questions" && questionAvailable) {
    if (families.length) question.textContent = "Τι είδους γλυκό έχεις στο μυαλό σου;";
    else if (selectedNotes.size) question.textContent = "Θέλεις να έχει και κάτι ακόμα;";
    else question.textContent = sweetFamilyQuestions[sweetFamily?.id] ?? "Ποια γεύση θέλεις να έχει σίγουρα;";
    options.push(...families.map(family => tile(family, "family", family.id)));
    options.push(...notes.map(note => tile({ ...note, artwork: noteArtwork(note.key) ?? "dessert.webp" }, "note", note.key)));
    actions.push(recommend());
  } else {
    question.textContent = products.length === 1 ? "Βρήκα το υγρό σου!" : "Υγρά που ταιριάζουν στις επιλογές σου";
    const selectedFamilies = sweetFamily ? new Set([sweetFamily.id]) : undefined;
    const shortlist = sweetShortlist(products, { selectedFamilies, selectedNotes, limit: 3 });
    if (products.length === 1 && shortlist.length === 0) shortlist.push({ product: products[0] });
    for (const { product, reason } of shortlist) {
      const card = choose("", "guided-recommendation", "product", product.id);
      const artwork = node("span", "guided-recommendation-visual");
      artwork.setAttribute("aria-hidden", "true");
      artwork.append(productArtwork(product, product.profiles[0] ?? "dessert", PAGE_SIZE));
      const copy = node("span", "guided-recommendation-copy");
      copy.append(node("strong", "guided-recommendation-title", product.name));
      if (reason) copy.append(node("span", "guided-recommendation-detail", reason));
      copy.append(node("span", "guided-recommendation-link", "Δες το υγρό ↓"));
      card.append(artwork, copy);
      recommendations.push(card);
    }
    if (sweetView === "suggestions" && questionAvailable) {
      actions.push(choose("Συνέχισε την καθοδήγηση", actionClass, "questions"));
    }
  }
  if (!manual && products.length > 0) actions.push(choose("Όλες οι νότες", actionClass, "notes"));
  if (selectedNotes.size || sweetFamily) {
    const undo = choose("Αναίρεση", actionClass, "undo");
    undo.setAttribute("aria-label", "Αναίρεση τελευταίας επιλογής");
    actions.push(undo);
  }
  elements["guided-selected"].replaceChildren(...chips);
  optionsArea.replaceChildren(...options);
  elements["guided-recommendations"].replaceChildren(...recommendations);
  elements["guided-actions"].replaceChildren(...actions);
}

function renderGuide(products) {
  const primary = guideButtons.find(button => button.dataset.guideProfile === activeProfile);
  const isOpen = Boolean(primary) && !guideDismissed;
  for (const button of guideButtons) {
    button.setAttribute("aria-pressed", String(button === primary));
    button.setAttribute("aria-expanded", String(button === primary && isOpen));
  }
  elements["guide-notes-panel"].hidden = !isOpen;
  elements["guide-reset"].hidden = !primary;
  if (!isOpen) return;

  const profileName = primary.textContent.trim().toLocaleLowerCase("el-GR");
  elements["guide-notes-heading"].textContent = `Θα είναι ${profileName}!`;
  elements["guide-notes-reset"].hidden = selectedNotes.size === 0;
  const guided = activeProfile === "dessert" && Array.isArray(products);
  const showExactNotes = !guided || sweetView === "notes";
  elements["guided-sweet"].hidden = !guided;
  elements["guide-notes-prompt"].hidden = guided;
  if (guided) renderSweetGuide(products);
  const container = elements["guide-notes"];
  container.hidden = !showExactNotes;
  container.setAttribute("aria-labelledby", guided ? "guided-choices" : "guide-notes-prompt");
  const activeNote = document.activeElement.dataset.guideNote;
  const previousIndex = [...container.children].indexOf(document.activeElement);
  const options = showExactNotes ? guideNoteOptions(products ?? []) : [];
  const buttons = options.map(({ key, label }) => {
    const button = node("button", "guide-note");
    const image = node("img", "guide-note-art");
    const artwork = noteArtwork(key) ?? `${activeProfile}.webp`;
    image.src = new URL(`./assets/${artwork}`, import.meta.url).href;
    image.alt = "";
    image.decoding = "async";
    image.loading = "lazy";
    button.type = "button";
    button.dataset.guideNote = key;
    button.setAttribute("aria-pressed", String(selectedNotes.has(key)));
    button.append(image, node("span", "guide-note-label", label));
    return button;
  });
  container.replaceChildren(...buttons);
  if (previousIndex >= 0) {
    const focusTarget = buttons.find(button => button.dataset.guideNote === activeNote)
      ?? buttons[Math.min(previousIndex, buttons.length - 1)]
      ?? elements["guide-notes-heading"];
    focusTarget.focus({ preventScroll: true });
  }

  const summary = elements["guide-summary"];
  const matchingCount = products?.length;
  elements["guide-results"].hidden = matchingCount === undefined;
  if (matchingCount !== undefined) {
    const count = elements["guide-results-count"];
    const next = String(matchingCount);
    if (count.textContent !== next) {
      const digits = count.parentElement;
      for (const animation of digits.getAnimations?.({ subtree: true }) ?? []) animation.cancel();
      digits.querySelector(".guide-results-outgoing")?.remove();
      count.textContent = next;
    }
    elements["guide-results-unit"].textContent = matchingCount === 1 ? "υγρό" : "υγρά";
  }
  if (matchingCount === undefined) {
    summary.textContent = loadState === "loading" ? "Ο κατάλογος φορτώνει…" : "Ο κατάλογος δεν φόρτωσε.";
  } else if (matchingCount === 0 && showExactNotes) {
    summary.textContent = "Δοκίμασε άλλες νότες ή φίλτρα.";
  } else if (showExactNotes && matchingCount > 0 && options.length === 0) {
    summary.textContent = "Δεν υπάρχουν καταγεγραμμένες νότες για αυτό το προφίλ.";
  } else {
    summary.textContent = "";
  }
}

function animateGuideCount(previous) {
  const count = elements["guide-results-count"];
  const next = count.textContent;
  if (!previous || previous === next || elements["guide-results"].hidden) return;

  const outgoing = node("strong", "guide-results-outgoing", previous);
  outgoing.setAttribute("aria-hidden", "true");
  count.before(outgoing);

  const step = Number(next) > Number(previous) ? 92 : -92;
  const timing = { duration: 420, easing: "cubic-bezier(.22,.75,.22,1)", fill: "backwards" };
  const retiring = outgoing.animate([
    { transform: "translateY(0)", opacity: 1 },
    { transform: `translateY(${-step}%)`, opacity: 0 },
  ], timing);
  retiring.onfinish = retiring.oncancel = () => outgoing.remove();
  count.animate([
    { transform: `translateY(${step}%)`, opacity: 0 },
    { transform: "translateY(0)", opacity: 1 },
  ], timing);
}

function animateGuideNotes(container, before, changedNote) {
  const positions = [...container.children].map(tile => [tile, tile.getBoundingClientRect()]);
  for (const [tile, after] of positions) {
    const previous = before.get(tile.dataset.guideNote);
    if (!previous) continue;
    const x = previous.left - after.left;
    const y = previous.top - after.top;
    const movingSelection = tile.dataset.guideNote === changedNote;
    const displaced = Math.abs(x) >= 1 || Math.abs(y) >= 1;
    if (!displaced && !movingSelection) continue;

    const layer = movingSelection ? 2 : 1;
    const frames = [
      { transform: `translate(${x}px, ${y}px)`, zIndex: layer, boxShadow: movingSelection ? "0 6px 18px #140b2090" : "none" },
      { transform: "translate(0, 0)", zIndex: layer, boxShadow: "none" },
    ];
    if (!displaced) frames.splice(1, 0, { transform: "translateY(-3px)", zIndex: layer, offset: .36 });
    tile.classList.add("is-moving");
    const animation = tile.animate(frames, { duration: movingSelection ? 420 : 340, easing: "cubic-bezier(.22,.75,.22,1)", fill: "backwards" });
    animation.oncancel = () => tile.classList.remove("is-moving");
    animation.onfinish = () => {
      tile.classList.remove("is-moving");
      if (movingSelection && document.activeElement === tile) {
        tile.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };
  }
}

function matchingProducts(scope) {
  const terms = normalize(elements["search-input"].value).split(" ").filter(Boolean);
  const size = elements["size-filter"].value;
  const notes = [...selectedNotes.keys()];
  const chips = [...searchChips.values()];
  const families = sweetFamily ? new Set([sweetFamily.id]) : null;
  const matching = scope.filter(product =>
    (activeProfile === "all" || product.profiles.includes(activeProfile)) &&
    (!families || matchesSweetFamilies(product, families)) &&
    (size === "" || String(product.bottleMl) === size) &&
    notes.every(note => product.guideNotes.has(note)) &&
    chips.every(chip => {
      if (chip.type === "flavor") return product.guideNotes.has(chip.value);
      if (chip.type === "product") return product.id === chip.value;
      return chip.value.split(" ").every(term => product.searchIndex.includes(term));
    }) &&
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
  const quantity = selectedQuantities.get(product.id) ?? 0;
  const selected = quantity > 0;
  const feedback = productFeedback.get(product.id)?.kind;
  const label = PRODUCT_FEEDBACK_LABELS[feedback] ?? (selected ? "Στο καλάθι" : "Το θέλω");
  const action = quantity === MAX_PRODUCT_QUANTITY
    ? `Μέγιστη ποσότητα ${MAX_PRODUCT_QUANTITY} τεμαχίων`
    : selected ? "Προσθήκη ενός ακόμη" : "Προσθήκη στο καλάθι";
  button.textContent = label;
  if (selected) {
    const badge = node("span", "product-select-quantity", `×${quantity}`);
    badge.setAttribute("aria-hidden", "true");
    button.append(" ", badge);
  }
  button.classList.toggle("is-selected", selected);
  button.classList.toggle("is-removed", feedback === "removed");
  button.disabled = product.quoteState !== "available";
  const units = selected ? ` · ${quantity} ${quantity === 1 ? "τεμάχιο" : "τεμάχια"}` : "";
  button.setAttribute("aria-label", `${label} · ${product.name}${units}. ${action}`);
  button.parentElement.querySelector(".product-remove").hidden = !selected;
}

function quoteRetryButton(product) {
  const retry = node("button", "quote-retry", "Ξανά");
  retry.type = "button";
  retry.dataset.retryQuote = product.id;
  retry.setAttribute("aria-label", `Δοκίμασε ξανά την τιμή για ${product.name}`);
  return retry;
}

function updateProductPrice(container, product) {
  const available = product.quoteState === "available";
  const label = available ? money.format(product.price) : QUOTE_LABELS[product.quoteState];
  const price = node("span", available ? "product-price-amount" : "product-price-status", label);
  price.id = `product-price-${product.id}`;
  container.replaceChildren(price);
  if (product.bottleMl !== null) {
    const volume = `${available ? "τα " : ""}${product.bottleMl} ml`;
    container.append(" ", node("span", "product-volume", volume));
  }
  if (product.quoteState === "error") container.append(quoteRetryButton(product));
}

function productGridCard(id) {
  return elements["catalog-grid"].querySelector(`[data-product-id="${CSS.escape(id)}"]`);
}

function focusProductCard(card) {
  const target = card?.querySelector(".product-select:not(:disabled)") ?? card?.querySelector(".product-name");
  target?.focus({ preventScroll: true });
}

function orderRenderedByPrice() {
  if (!elements["sort-filter"].value.startsWith("price-")) return;
  const grid = elements["catalog-grid"];
  const cards = new Map([...grid.children].map(card => [card.dataset.productId, card]));
  const ordered = matchingProducts(catalog).map(product => cards.get(product.id)).filter(Boolean);
  const focused = document.activeElement;
  for (const [index, card] of ordered.entries()) {
    if (grid.children[index] !== card) grid.insertBefore(card, grid.children[index]);
  }
  if (grid.contains(focused) && document.activeElement !== focused) focused.focus({ preventScroll: true });
}

function updateProductQuote(product) {
  if (catalogById.get(product.id) !== product) return;
  const card = productGridCard(product.id);
  if (card) {
    const price = card.querySelector(".product-price");
    const priceHadFocus = price.contains(document.activeElement);
    updateProductPrice(price, product);
    updateProductSelect(card.querySelector(".product-select"), product);
    if (product.quoteState === "available") orderRenderedByPrice();
    if (priceHadFocus) focusProductCard(card);
  }
  if (selectedQuantities.has(product.id) && checkoutView === "selection" && elements["selection-dialog"].open) {
    renderSelection();
  }
}

function clearProductFeedback(id) {
  clearTimeout(productFeedback.get(id)?.timer);
  productFeedback.delete(id);
}

function showProductFeedback(product, kind, duration) {
  clearProductFeedback(product.id);
  const timer = setTimeout(() => {
    productFeedback.delete(product.id);
    const button = elements["catalog-grid"].querySelector(`[data-select-product="${CSS.escape(product.id)}"]`);
    if (button) updateProductSelect(button, product);
  }, duration);
  productFeedback.set(product.id, { kind, timer });
}

function productAsset(file) {
  return new URL(`./assets/${file}`, import.meta.url).href;
}

function productArtworkImage(className, source, loading) {
  const image = node("img", className);
  image.alt = "";
  image.loading = loading;
  image.decoding = "async";
  image.draggable = false;
  image.referrerPolicy = "no-referrer";
  image.src = source;
  return image;
}

function productNoteComposition(files, profile, loading) {
  const composition = node("span", "product-art product-art-composition");
  composition.dataset.productArt = "notes";
  composition.dataset.artProfile = profile;
  composition.setAttribute("aria-hidden", "true");
  const stage = productArtworkImage("product-art-stage", productAsset(`product-scenes/stage-${profile}.webp`), "lazy");
  stage.addEventListener("error", () => { stage.hidden = true; }, { once: true });
  const arrangement = node("span", "product-art-arrangement");
  const rowCount = files.length > 4 ? Math.ceil(files.length / 5) : 1;
  const perRow = Math.ceil(files.length / rowCount);
  arrangement.classList.toggle("is-layered", rowCount > 1);
  for (let index = 0; index < files.length; index += perRow) {
    const row = node("span", "product-art-row");
    const notes = files.slice(index, index + perRow);
    row.style.setProperty("--ingredient-width", `${116 / notes.length}%`);
    for (const file of notes) {
      row.append(productArtworkImage("product-art-ingredient", productAsset(file), loading));
    }
    arrangement.append(row);
  }
  composition.append(stage, arrangement);
  return composition;
}

function productArtwork(product, profile, index) {
  const loading = index < 3 ? "eager" : "lazy";
  const photo = (source, kind) => {
    const image = productArtworkImage("product-image", source, loading);
    image.dataset.productArt = kind;
    return image;
  };
  if (Object.hasOwn(artworkByProduct, product.id)) {
    return photo(productAsset(`${artworkByProduct[product.id]}.webp`), "custom");
  }

  const files = [...new Set([...product.guideNotes.keys()].map(noteArtwork).filter(Boolean))];
  if (files.length === 0) {
    const fallback = productAsset(`${profile}.webp`);
    if (product.guideNotes.size > 0 || !product.productPhoto) return photo(fallback, "profile");
    const image = photo(product.productPhoto, "storefront");
    image.addEventListener("error", () => {
      image.dataset.productArt = "profile";
      image.src = fallback;
    }, { once: true });
    return image;
  }

  const stageProfile = product.profiles[0] ?? profile;
  const compose = () => productNoteComposition(files, stageProfile, loading);
  const key = files.map(file => file.slice("notes/".length, -".webp".length)).sort().join("+");
  const scene = productScenes.get(key);
  if (!scene) return compose();
  const image = photo(productAsset(`product-scenes/${scene}.webp`), "scene");
  image.addEventListener("error", () => image.replaceWith(compose()), { once: true });
  return image;
}

function productCard(product, index) {
  const card = node("article", "product-card");
  card.dataset.productId = product.id;
  const profile = product.profiles.includes(activeProfile) ? activeProfile : product.profiles[0] ?? "other";
  card.dataset.profile = profile;
  const artwork = productArtwork(product, profile, index);
  const body = node("div", "product-body");
  const heading = node("h3", "product-name", product.name);
  heading.tabIndex = -1;
  body.append(heading);

  if (product.flavors.length) {
    body.append(node("p", "product-flavors", product.flavors.join(" · ")));
  }
  const footer = node("div", "product-footer");
  const price = node("div", "product-price");
  updateProductPrice(price, product);
  const actions = node("div", "product-actions");
  const select = node("button", "product-select");
  select.type = "button";
  select.dataset.selectProduct = product.id;
  select.setAttribute("aria-describedby", `product-price-${product.id}`);
  const remove = node("button", "product-remove", "Αφαίρεση");
  remove.type = "button";
  remove.dataset.removeProduct = product.id;
  remove.setAttribute("aria-label", `Αφαίρεση όλων των τεμαχίων του προϊόντος ${product.name}`);
  actions.append(select, remove);
  updateProductSelect(select, product);
  footer.append(price, actions);
  body.append(footer);
  card.append(artwork, body);
  return card;
}

function updateFilterControls() {
  const hasSearch = elements["search-input"].value.length > 0 || searchChips.size > 0;
  elements["filter-reset"].hidden = !(
    hasSearch || activeProfile !== "all" || elements["size-filter"].value !== "" ||
    elements["sort-filter"].value !== "featured"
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
  const scope = catalog;

  updateFilterControls();
  updateCategories(scope);
  elements["catalog-heading"].textContent = activeProfile === "all"
    ? defaultHeading
    : profileLabels[activeProfile];

  grid.setAttribute("aria-busy", String(loadState === "loading"));
  more.hidden = true;

  if (loadState !== "ready") {
    quoteObserver?.disconnect();
    quoteQueue.clearVisible();
    renderGuide(null);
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
  renderGuide(products);
  resultCount.textContent = resultLabel(products.length);
  state.hidden = products.length > 0;
  state.textContent = products.length ? "" : "Δεν βρέθηκαν προϊόντα με αυτά τα φίλτρα.";
  const start = append ? grid.children.length : 0;
  const displayed = append ? new Set([...grid.children].map(card => card.dataset.productId)) : new Set();
  const page = products.filter(product => !displayed.has(product.id)).slice(0, displayLimit - start);
  const cards = page.map((product, index) => productCard(product, start + index));
  if (append) {
    grid.append(...cards);
    orderRenderedByPrice();
  } else {
    quoteObserver?.disconnect();
    quoteQueue.clearVisible();
    grid.replaceChildren(...cards);
  }
  if (quoteObserver) {
    for (const card of cards) quoteObserver.observe(card);
  } else {
    for (const product of page) quoteQueue.enqueue(product);
  }
  more.hidden = displayLimit >= products.length;
  return cards;
}

function resetPage() {
  displayLimit = PAGE_SIZE;
  renderCatalog();
}

function chooseProfile(profile) {
  const opening = elements["guide-notes-panel"].hidden && guideButtons.some(button => button.dataset.guideProfile === profile);
  cancelProfileTileFlights();
  const before = opening ? captureProfileTiles(guideButtons) : null;
  if (profile !== activeProfile) {
    activeProfile = profile;
    selectedNotes.clear();
    sweetFamily = null;
    sweetView = "questions";
  }
  guideDismissed = false;
  resetPage();
  if (before) flyProfileTiles(guideButtons, before, profile);
}

function resetFilters({ focusSearch = true } = {}) {
  cancelProfileTileFlights();
  activeProfile = "all";
  guideDismissed = false;
  selectedNotes.clear();
  sweetFamily = null;
  sweetView = "questions";
  clearSearch();
  elements["sort-filter"].value = "featured";
  updateSizes();
  updateSearchVocabulary();
  elements["size-filter"].value = "";
  resetPage();
  if (focusSearch) elements["search-input"].focus();
}

function showGuidedProduct(id) {
  const index = matchingProducts(catalog).findIndex(product => product.id === id);
  if (index < 0) return;
  if (!productGridCard(id)) {
    displayLimit = Math.max(displayLimit, Math.ceil((index + 1) / PAGE_SIZE) * PAGE_SIZE);
    renderCatalog();
  }
  const card = productGridCard(id);
  focusProductCard(card);
  card?.scrollIntoView({ block: "center" });
}

function chooseSweetStep(button) {
  const { sweetAction: action, sweetValue: value } = button.dataset;
  if (action === "product") {
    showGuidedProduct(value);
    return;
  }

  const previousCount = elements["guide-results-count"].textContent;
  switch (action) {
    case "family":
      sweetFamily = SWEET_FAMILIES.find(family => family.id === value) ?? null;
      sweetView = "questions";
      break;
    case "note":
      selectedNotes.set(value, button.querySelector(".guided-option-title").textContent);
      break;
    case "clear-family":
      sweetFamily = null;
      break;
    case "clear-note":
      selectedNotes.delete(value);
      break;
    case "undo":
      if (selectedNotes.size) selectedNotes.delete([...selectedNotes.keys()].at(-1));
      else sweetFamily = null;
      break;
    case "suggestions":
    case "notes":
    case "questions":
      sweetView = action;
      break;
    default:
      return;
  }
  resetPage();
  elements["guided-choices"].focus();
  if (typeof button.animate === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    animateGuideCount(previousCount);
  }
}

function updateSelectionCount() {
  const count = [...selectedQuantities.values()].reduce((total, quantity) => total + quantity, 0);
  elements["selection-count"].textContent = String(count);
  elements["selection-button"].setAttribute("aria-label", `Καλάθι, ${resultLabel(count)}`);
}

function purchasableProducts() {
  return [...selectedQuantities].flatMap(([id, quantity]) => {
    const product = catalogById.get(id);
    return product?.quoteState === "available" ? [{ ...product, quantity }] : [];
  });
}

function selectionQuotesReady() {
  return loadState === "ready" && [...selectedQuantities.keys()].every(id => {
    const state = catalogById.get(id)?.quoteState;
    return state === "available" || state === "unavailable";
  });
}

function requestSelectionQuotes() {
  if (loadState !== "ready") return;
  for (const id of selectedQuantities.keys()) {
    const product = catalogById.get(id);
    if (product) quoteQueue.enqueue(product, { priority: true });
  }
}

function priceDetails(product, quantity) {
  if (product.quoteState !== "available") return [QUOTE_LABELS[product.quoteState]];
  const unit = money.format(product.price);
  if (quantity === 1) return [unit];
  const subtotal = Math.round(product.price * 100) * quantity / 100;
  return [`${unit} / τεμ.`, `Σύνολο ${money.format(subtotal)}`];
}

function renderSelection() {
  const list = elements["selection-list"];
  const previousFocus = document.activeElement;
  const focusedRow = list.contains(previousFocus) ? previousFocus.closest("[data-selection-product]") : null;
  list.replaceChildren();
  elements["clear-selection"].hidden = selectedQuantities.size === 0;
  const purchaseCount = selectionQuotesReady()
    ? purchasableProducts().reduce((total, product) => total + product.quantity, 0)
    : 0;
  const start = elements["start-checkout"];
  start.hidden = purchaseCount === 0;
  start.textContent = purchaseCount === 1 ? "Θέλω να το αγοράσω" : `Θέλω να αγοράσω ${purchaseCount} προϊόντα`;
  if (selectedQuantities.size === 0) {
    list.append(node("p", "selection-empty", "Δεν έχεις επιλέξει προϊόντα ακόμη."));
    return;
  }
  if (loadState !== "ready") {
    list.append(node("p", "selection-empty", "Οι επιλογές σου διατηρούνται. Θα εμφανιστούν όταν φορτώσει ο κατάλογος."));
    return;
  }

  for (const [id, quantity] of selectedQuantities) {
    const product = catalogById.get(id);
    if (!product) continue;
    const row = node(list.tagName === "UL" || list.tagName === "OL" ? "li" : "div", "selection-row");
    row.dataset.selectionProduct = id;
    const item = node("div", "selection-item");
    const details = [
      `${quantity} τεμ.`,
      product.bottleMl === null ? null : `${product.bottleMl} ml`,
      ...priceDetails(product, quantity),
    ].filter(Boolean);
    item.append(node("strong", "", product.name), node("span", "", details.join(" · ")));
    const retry = product.quoteState === "error" ? quoteRetryButton(product) : null;
    if (retry) item.append(retry);
    const remove = node("button", "selection-remove", "Αφαίρεση");
    remove.type = "button";
    remove.dataset.removeProduct = id;
    remove.setAttribute("aria-label", `Αφαίρεση όλων των τεμαχίων του προϊόντος ${product.name}`);
    row.append(item, remove);
    list.append(row);
    if (focusedRow?.dataset.selectionProduct === id) {
      const restoreFocus = previousFocus.hasAttribute("data-retry-quote") ? retry ?? remove : remove;
      restoreFocus.focus({ preventScroll: true });
    }
  }
}

function showCheckoutView(view) {
  checkoutView = view;
  for (const name of CHECKOUT_VIEWS) elements[`${name}-view`].hidden = name !== view;
  elements["selection-dialog"].setAttribute("aria-labelledby", `${view}-heading`);
}

function showNicotineChoices(index) {
  checkoutIndex = index;
  const product = checkoutProducts[index];
  elements["nicotine-product"].textContent = `${product.name} · ${product.quantity} τεμ.`;
  elements["nicotine-progress"].hidden = checkoutProducts.length < 2;
  elements["nicotine-progress"].textContent = `Προϊόν ${index + 1} από ${checkoutProducts.length}`;
  for (const tile of elements["nicotine-options"].children) {
    tile.setAttribute("aria-pressed", String(Number(tile.dataset.nicotineStrength) === checkoutStrengths[index]));
  }
  showCheckoutView("nicotine");
  elements["nicotine-heading"].focus();
}

function showSelectionList() {
  checkoutProducts = [];
  checkoutStrengths = [];
  showCheckoutView("selection");
  if (elements["selection-dialog"].open) {
    const start = elements["start-checkout"];
    (start.hidden ? elements["close-selection"] : start).focus();
  }
}

function buildNicotineOptions() {
  const options = NICOTINE_STRENGTHS.map(strength => {
    const label = strengthLabel.format(strength);
    const button = node("button", "nicotine-tile");
    button.type = "button";
    button.dataset.nicotineStrength = String(strength);
    button.classList.toggle("is-fraction", !Number.isInteger(strength));
    button.setAttribute("aria-label", `${label} νικοτίνη`);
    button.append(
      node("strong", "nicotine-value", label),
      node("span", "", "νικοτίνη"),
    );
    return button;
  });
  elements["nicotine-options"].replaceChildren(...options);
}

function showCheckoutReview() {
  const items = checkoutProducts.map((product, index) => {
    const item = node("li", "checkout-item");
    const strength = strengthLabel.format(checkoutStrengths[index]);
    const pricing = [`${product.quantity} τεμ.`, ...priceDetails(product, product.quantity)].join(" · ");
    item.append(node("strong", "", product.name), node("span", "", `Νικοτίνη ${strength}`), node("small", "", pricing));
    return item;
  });
  elements["checkout-items"].replaceChildren(...items);
  setCheckoutStatus("");
  elements["submit-checkout"].textContent = "Δημιουργία καλαθιού";
  showCheckoutView("checkout");
  elements["checkout-heading"].focus();
}

function setCheckoutStatus(message, failed = false) {
  const status = elements["checkout-status"];
  status.hidden = !message;
  status.textContent = message;
  status.classList.toggle("is-error", failed);
}

function restorePendingBaskets() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(BASKET_REQUEST_KEY) ?? "[]");
    if (Array.isArray(stored)) {
      return new Map(stored.filter(entry => Array.isArray(entry) && typeof entry[0] === "string" &&
        /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(entry[1])));
    }
  } catch {
    // The current page can preserve the request ID when browser storage is unavailable.
  }
  return new Map();
}

function basketRequestId(items) {
  const signature = JSON.stringify(items);
  if (!pendingBaskets.has(signature)) {
    pendingBaskets.set(signature, crypto.randomUUID());
    try { sessionStorage.setItem(BASKET_REQUEST_KEY, JSON.stringify([...pendingBaskets])); } catch {}
  }
  return pendingBaskets.get(signature);
}

function showBasketNumber(number) {
  elements["basket-number"].textContent = `#${number}`;
  showCheckoutView("basket");
  elements["basket-heading"].focus();
  setTimeout(() => {
    pendingBaskets.clear();
    try { sessionStorage.removeItem(BASKET_REQUEST_KEY); } catch {}
    clearCart();
    resetFilters({ focusSearch: false });
    elements["selection-dialog"].close();
    window.scrollTo({ top: 0, behavior: "instant" });
  }, 5000);
}

async function submitCheckout() {
  if (checkoutSubmitting || checkoutView !== "checkout") return;
  checkoutSubmitting = true;
  const submit = elements["submit-checkout"];
  const back = elements["checkout-back"];
  submit.disabled = true;
  back.disabled = true;
  setCheckoutStatus("Δημιουργία καλαθιού…");
  try {
    const items = checkoutProducts.map((product, index) => ({
      productId: product.id,
      nicotineStrength: checkoutStrengths[index],
      ...(product.quantity > 1 ? { quantity: product.quantity } : {}),
    })).sort((a, b) => a.productId.localeCompare(b.productId));
    const requestId = basketRequestId(items);
    const response = await fetch(BASKET_ENDPOINT, {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId, items }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Basket request returned ${response.status}`);
    const { number } = await response.json();
    if (!Number.isSafeInteger(number) || number <= 0) throw new Error("Missing valid basket number");
    showBasketNumber(number);
  } catch {
    setCheckoutStatus("Το καλάθι δεν επιβεβαιώθηκε. Δοκίμασε ξανά.", true);
    submit.textContent = "Δοκίμασε ξανά";
  } finally {
    checkoutSubmitting = false;
    submit.disabled = false;
    back.disabled = false;
    if (checkoutView === "checkout") submit.focus();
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

function clearCart() {
  cancelCartFlights();
  for (const id of productFeedback.keys()) clearProductFeedback(id);
  selectedQuantities.clear();
  updateSelection();
}

function storefrontProductPhoto(value) {
  if (typeof value !== "string" || !/^[!-~]{1,512}$/.test(value) || /[?#\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.href !== value || !STOREFRONT_IMAGE_ORIGINS.has(url.origin) || url.username || url.password ||
        !STOREFRONT_IMAGE_PATH.test(url.pathname) || !STOREFRONT_IMAGE_EXTENSION.test(url.pathname) ||
        UNSAFE_IMAGE_ENCODING.test(url.pathname)) return null;
    return url.href;
  } catch {
    return null;
  }
}

function catalogSnapshot(data) {
  if (!Array.isArray(data)) throw new TypeError("Catalog must be an array");

  const seen = new Set();
  return data.map(row => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new TypeError("Invalid catalog row");
    const { id, sku, name, bottleMl, flavors, price = null, profiles, published } = row;
    const validId = typeof id === "string" && /^[1-9]\d{0,19}$/.test(id) && !seen.has(id);
    const validPrice = price === null || (Number.isFinite(price) && price >= 0);
    const validVolume = bottleMl === null || (Number.isFinite(bottleMl) && bottleMl >= 0);
    const validFlavors = Array.isArray(flavors) && flavors.every(flavor => typeof flavor === "string");
    const validProfiles = Array.isArray(profiles) && profiles.every(profile =>
      typeof profile === "string" && profile !== "all" && Object.hasOwn(profileLabels, profile));
    if (!validId || typeof sku !== "string" || typeof name !== "string" || !name.trim() ||
        published !== true || !validPrice || !validVolume || !validFlavors || !validProfiles) {
      throw new TypeError("Invalid catalog product");
    }

    seen.add(id);
    const product = {
      id, sku, name, bottleMl, flavors, price: null, quoteState: "idle",
      productPhoto: storefrontProductPhoto(row.productPhoto),
      profiles: profiles.length ? [...new Set(profiles)] : ["other"],
      published,
    };
    return { ...product, searchIndex: searchIndex(product), guideNotes: productNotes(flavors) };
  });
}

async function loadCatalog() {
  quoteQueue.reset();
  loadState = "loading";
  renderCatalog();
  if (elements["selection-dialog"].open) renderSelection();
  try {
    catalog = catalogSnapshot(await fetchCatalog());
    catalogById = new Map(catalog.map(product => [product.id, product]));
    selectedQuantities = new Map([...selectedQuantities].filter(([id]) => catalogById.has(id)));
    persistSelection();
    updateSelectionCount();
    updateSizes();
    updateSearchVocabulary();
    loadState = "ready";
  } catch (error) {
    console.error("Could not load catalog", error);
    loadState = "error";
  }
  renderCatalog();
  renderSearchSuggestions();
  if (elements["selection-dialog"].open) {
    requestSelectionQuotes();
    renderSelection();
  }
}

elements["search-form"].addEventListener("submit", event => {
  event.preventDefault();
  closeSearchSuggestions();
  resetPage();
  elements["catalog-heading"].focus({ preventScroll: true });
  document.getElementById("catalog").scrollIntoView();
});

elements["search-input"].addEventListener("input", event => {
  if (!event.isComposing) updateSearchInput();
});
elements["search-input"].addEventListener("compositionend", updateSearchInput);
elements["search-input"].addEventListener("focus", renderSearchSuggestions);
elements["search-input"].addEventListener("blur", closeSearchSuggestions);
elements["search-input"].addEventListener("keydown", event => {
  if (event.isComposing) return;
  if (event.key === "Escape" && searchSuggestions.length) {
    event.preventDefault();
    closeSearchSuggestions();
  } else if (event.key === "Enter" && activeSuggestion >= 0) {
    event.preventDefault();
    chooseSearchSuggestion(searchSuggestions[activeSuggestion]);
  } else if (event.key === "Backspace" && !event.target.value && searchChips.size) {
    event.preventDefault();
    removeSearchChip([...searchChips.keys()].at(-1));
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    if (!searchSuggestions.length) renderSearchSuggestions();
    if (!searchSuggestions.length) return;
    event.preventDefault();
    const options = elements["search-suggestions"].children;
    const direction = event.key === "ArrowDown" ? 1 : -1;
    options[activeSuggestion]?.setAttribute("aria-selected", "false");
    activeSuggestion = activeSuggestion < 0 && direction < 0
      ? options.length - 1
      : (activeSuggestion + direction + options.length) % options.length;
    const active = options[activeSuggestion];
    active.setAttribute("aria-selected", "true");
    event.target.setAttribute("aria-activedescendant", active.id);
    active.scrollIntoView({ block: "nearest" });
  }
});
elements["search-suggestions"].addEventListener("pointerdown", event => {
  if (event.target.closest("[data-search-suggestion]")) event.preventDefault();
});
elements["search-suggestions"].addEventListener("click", event => {
  const option = event.target.closest("[data-search-suggestion]");
  const choice = searchSuggestions[Number(option?.dataset.searchSuggestion)];
  if (choice) chooseSearchSuggestion(choice);
});
elements["search-chips"].addEventListener("click", event => {
  const remove = event.target.closest("[data-remove-search-chip]");
  if (remove) removeSearchChip(remove.dataset.removeSearchChip);
});
elements["category-cards"].addEventListener("click", event => {
  const button = event.target.closest("button[data-profile]");
  if (button) chooseProfile(button.dataset.profile);
});

elements["guide-profiles"].addEventListener("click", event => {
  const button = event.target.closest("button[data-guide-profile]");
  if (!button) return;
  chooseProfile(button.dataset.guideProfile);
  elements["guide-notes-heading"].focus();
});
elements["guide-close"].addEventListener("click", () => {
  cancelProfileTileFlights();
  guideDismissed = true;
  renderGuide();
  guideButtons.find(button => button.dataset.guideProfile === activeProfile)?.focus();
});
elements["guided-sweet"].addEventListener("click", event => {
  const button = event.target.closest("button[data-sweet-action]");
  if (button) chooseSweetStep(button);
});
elements["guide-notes"].addEventListener("click", event => {
  const button = event.target.closest("button[data-guide-note]");
  if (!button) return;
  const container = event.currentTarget;
  const animate = typeof button.animate === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const before = animate
    ? new Map([...container.children].map(tile => [tile.dataset.guideNote, tile.getBoundingClientRect()]))
    : null;
  const previousCount = elements["guide-results-count"].textContent;
  const key = button.dataset.guideNote;
  if (!selectedNotes.delete(key)) selectedNotes.set(key, button.querySelector(".guide-note-label").textContent);
  resetPage();
  if (before) {
    animateGuideNotes(container, before, key);
    animateGuideCount(previousCount);
  } else if (document.activeElement.dataset.guideNote === key) {
    document.activeElement.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
});
elements["guide-notes-reset"].addEventListener("click", () => {
  selectedNotes.clear();
  if (sweetView !== "notes") sweetView = "questions";
  resetPage();
  const focusTarget = elements["guide-notes"].querySelector(".guide-note")
    ?? (!elements["guided-sweet"].hidden ? elements["guided-choices"] : null)
    ?? elements["guide-notes-heading"];
  focusTarget.focus({ preventScroll: true });
});
elements["guide-new-search"].addEventListener("click", () => {
  resetFilters({ focusSearch: false });
  guideButtons[0].focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
});
elements["guide-reset"].addEventListener("click", () => {
  const primary = guideButtons.find(button => button.dataset.guideProfile === activeProfile);
  chooseProfile("all");
  primary?.focus({ preventScroll: true });
});
elements["guide-results"].addEventListener("click", event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  requestAnimationFrame(() => elements["catalog-heading"].focus({ preventScroll: true }));
});

elements["size-filter"].addEventListener("change", resetPage);
elements["sort-filter"].addEventListener("change", resetPage);
elements["filter-reset"].addEventListener("click", resetFilters);
elements["load-more"].addEventListener("click", () => {
  displayLimit += PAGE_SIZE;
  const [firstNewCard] = renderCatalog({ append: true });
  focusProductCard(firstNewCard);
  firstNewCard?.scrollIntoView({ block: "nearest" });
});

function retryProductQuote(target) {
  const retry = target.closest("[data-retry-quote]");
  if (!retry) return false;
  const product = catalogById.get(retry.dataset.retryQuote);
  if (product && loadState === "ready") quoteQueue.enqueue(product, { priority: true, retry: true });
  return true;
}

elements["catalog-grid"].addEventListener("click", event => {
  if (retryProductQuote(event.target)) return;
  const action = event.target.closest("[data-select-product], .product-remove");
  if (!action) return;
  const card = action.closest(".product-card");
  const button = card.querySelector("[data-select-product]");
  const product = catalogById.get(button.dataset.selectProduct);
  const quantity = selectedQuantities.get(product.id) ?? 0;
  const removing = action.classList.contains("product-remove");
  if (!removing && product.quoteState !== "available") return;

  if (!removing && quantity === MAX_PRODUCT_QUANTITY) {
    showProductFeedback(product, "limit", ADDITION_FEEDBACK_MS);
    updateProductSelect(button, product);
    announce(`Μέγιστη ποσότητα ${MAX_PRODUCT_QUANTITY} τεμαχίων για ${product.name}.`);
    return;
  }
  if (removing) {
    if (!selectedQuantities.delete(product.id)) return;
    showProductFeedback(product, "removed", REMOVAL_FEEDBACK_MS);
  } else {
    selectedQuantities.set(product.id, quantity + 1);
    if (quantity > 0) showProductFeedback(product, "added", ADDITION_FEEDBACK_MS);
    else clearProductFeedback(product.id);
  }

  updateSelection();
  if (removing) focusProductCard(card);
  const message = removing ? "Αφαιρέθηκε από το καλάθι." : "Προστέθηκε ένα τεμάχιο στο καλάθι.";
  announce(`${message} ${product.name}`);
  const artwork = card.querySelector("[data-product-art]");
  const flyProduct = removing ? flyFromCart : flyToCart;
  flyProduct(product.id, artwork, button, elements["selection-button"]);
});

elements["selection-button"].addEventListener("click", () => {
  requestSelectionQuotes();
  renderSelection();
  elements["selection-dialog"].showModal();
  elements["close-selection"].focus();
});
elements["close-selection"].addEventListener("click", () => elements["selection-dialog"].close());
elements["selection-dialog"].addEventListener("close", () => {
  showSelectionList();
  elements["selection-button"].focus({ preventScroll: true });
});
elements["selection-dialog"].addEventListener("cancel", event => {
  if (checkoutView === "selection") return;
  event.preventDefault();
  if (!checkoutSubmitting && checkoutView !== "basket") showSelectionList();
});
elements["selection-dialog"].addEventListener("click", event => {
  const dialog = elements["selection-dialog"];
  if (event.target !== dialog || checkoutSubmitting || checkoutView === "basket") return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX >= bounds.left && event.clientX <= bounds.right &&
      event.clientY >= bounds.top && event.clientY <= bounds.bottom) return;
  if (checkoutView === "selection") dialog.close();
  else showSelectionList();
});
elements["selection-list"].addEventListener("click", event => {
  if (retryProductQuote(event.target)) return;
  const remove = event.target.closest("[data-remove-product]");
  if (!remove) return;
  const buttons = [...elements["selection-list"].querySelectorAll("[data-remove-product]")];
  const index = buttons.indexOf(remove);
  selectedQuantities.delete(remove.dataset.removeProduct);
  clearProductFeedback(remove.dataset.removeProduct);
  cancelCartFlight(remove.dataset.removeProduct);
  updateSelection();
  const remaining = elements["selection-list"].querySelectorAll("[data-remove-product]");
  (remaining[index] ?? remaining[index - 1] ?? elements["close-selection"]).focus();
  announce("Το προϊόν αφαιρέθηκε από τις επιλογές σου.");
});
elements["start-checkout"].addEventListener("click", () => {
  if (!selectionQuotesReady()) return;
  checkoutProducts = purchasableProducts();
  if (checkoutProducts.length > 0) showNicotineChoices(0);
});
elements["nicotine-back"].addEventListener("click", () => {
  if (checkoutIndex > 0) showNicotineChoices(checkoutIndex - 1);
  else showSelectionList();
});
elements["nicotine-options"].addEventListener("click", event => {
  const tile = event.target.closest("[data-nicotine-strength]");
  if (!tile || checkoutView !== "nicotine") return;
  checkoutStrengths[checkoutIndex] = Number(tile.dataset.nicotineStrength);
  if (checkoutIndex + 1 < checkoutProducts.length) showNicotineChoices(checkoutIndex + 1);
  else showCheckoutReview();
});
elements["checkout-back"].addEventListener("click", () => showNicotineChoices(checkoutProducts.length - 1));
elements["submit-checkout"].addEventListener("click", submitCheckout);
elements["clear-selection"].addEventListener("click", () => {
  clearCart();
  elements["close-selection"].focus();
  announce("Η λίστα επιλογών καθαρίστηκε.");
});

updateSelectionCount();
buildNicotineOptions();
loadCatalog();
