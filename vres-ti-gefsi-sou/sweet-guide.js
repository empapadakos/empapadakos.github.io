import { noteArtwork } from "./note-art.js?v=guide-26";

const families = [
  {
    id: "creamy",
    label: "Κρεμώδες",
    description: "Κρέμα, παγωτό, γιαούρτι",
    artwork: "notes/cream.webp",
    stems: [
      "cream", "ice-cream", "custard-vanilla", "custard-cream", "pudding", "yoghurt",
      "milk", "peanut-butter", "bavarian-cream", "dairy-cream", "pastry-cream",
      "whipped-cream", "cream-cheese", "sour-cream", "creme-brulee", "milkshake",
      "kaimaki", "cheesecake", "panna-cotta", "ricotta", "tiramisu",
    ],
  },
  {
    id: "biscuit",
    label: "Μπισκοτένιο",
    description: "Μπισκότο, ζύμη, ντόνατ",
    artwork: "notes/biscuit.webp",
    stems: [
      "biscuit", "dough", "donut", "wafer", "apple-pie", "cake", "cannoli", "bougatsa",
      "cereals", "cookie", "chocolate-sandwich-cookie", "graham-cracker", "cracker",
      "waffle", "puff-pastry", "pie", "tart", "croissant", "brioche", "sponge-cake",
      "strudel", "cupcake", "koulouraki", "ladyfingers", "speculoos", "crumble",
      "pancakes", "crepe", "torrija", "melomakarono", "kataifi", "macaron",
    ],
  },
  {
    id: "chocolate-caramel",
    label: "Σοκολάτα ή καραμέλα",
    description: "Σοκολάτα, καραμέλα, πραλίνα",
    artwork: "notes/chocolate.webp",
    stems: [
      "chocolate", "caramel", "butter-caramel", "praline", "salted-caramel",
      "dulce-de-leche", "toffee", "cocoa", "cocoa-butter", "white-chocolate",
      "milk-chocolate", "chocolate-sandwich-cookie", "chocolate-sprinkles", "mocha",
    ],
  },
  {
    id: "fruity-sweet",
    label: "Γλυκό με φρούτα",
    description: "Φράουλα, μύρτιλο, μπανάνα",
    artwork: "notes/strawberry.webp",
    stems: [
      "strawberry", "blueberry", "banana", "berries", "red-fruits", "forest-fruits",
      "watermelon", "melon", "pear", "apple", "orange", "grape", "mango", "pineapple",
      "peach", "cherry", "lime", "lemon", "grapefruit", "bergamot", "sanguine",
      "coconut", "avocado", "apple-pie", "blueberry-jam", "strawberry-syrup",
      "blackberry", "black-mulberry", "kiwi", "guava", "pomegranate", "passion-fruit",
      "dragon-fruit", "cranberry", "papaya", "raspberry", "currant", "blackcurrant",
      "green-apple", "raisin", "sour-cherry", "lychee", "mandarin", "plum", "apricot",
      "kiwano", "citron", "soursop", "quince", "cherimoya", "banana-passionfruit",
      "honeydew", "key-lime", "blue-raspberry", "citrus-mix", "assorted-fruits",
      "exotic-fruits", "tropical-fruits",
    ],
  },
  {
    id: "nuts",
    label: "Ξηροί καρποί",
    description: "Φουντούκι, αμύγδαλο, φιστίκι",
    artwork: "notes/mixed-nuts.webp",
    stems: [
      "almond", "chestnut", "hazel", "macadamia", "peanut", "pistachio", "walnut",
      "mixed-nuts", "peanut-butter", "pecan", "cashew", "praline", "sugared-almonds",
    ],
  },
  {
    id: "candy",
    label: "Ζαχαρωτά",
    description: "Τσίχλα, ζελεδάκι, γλειφιτζούρι",
    artwork: "notes/assorted-candy.webp",
    stems: [
      "jelly-beans", "bubble-gum", "blue-bubble-gum", "assorted-candy", "cotton-candy",
      "lollipop", "marshmallow", "sugared-almonds", "nougat", "licorice", "toffee",
    ],
  },
].map(family => ({ ...family, stems: new Set(family.stems) }));

export const SWEET_FAMILIES = Object.freeze(families.map(({ stems, ...family }) => Object.freeze(family)));

const noteOrder = new Intl.Collator("el-GR", { sensitivity: "base" });

function artworkStem(key) {
  const artwork = noteArtwork(key);
  return artwork ? artwork.slice("notes/".length, -".webp".length) : key.replaceAll(" ", "-");
}

function hasFamily(product, family) {
  return [...product.guideNotes.keys()].some(key => family.stems.has(artworkStem(key)));
}

export function matchesSweetFamilies(product, selectedFamilies = new Set()) {
  return selectedFamilies.size === 0 || families.some(family => (
    selectedFamilies.has(family.id) && hasFamily(product, family)
  ));
}

export function sweetFamilyOptions(products) {
  return SWEET_FAMILIES.map((family, index) => ({
    ...family,
    count: products.filter(product => hasFamily(product, families[index])).length,
  }));
}

export function sweetNoteOptions(products, selectedNotes = new Map(), { familyId, limit = 4 } = {}) {
  const capacity = Number.isInteger(limit) ? Math.max(0, limit) : 4;
  if (!capacity || products.length < 2) return [];

  const options = new Map();
  products.forEach((product, index) => {
    for (const [key, label] of product.guideNotes) {
      if (selectedNotes.has(key)) continue;
      const option = options.get(key) ?? { key, label, matches: [] };
      option.matches.push(index);
      options.set(key, option);
    }
  });

  const context = selectedNotes.size === 0 ? families.find(family => family.id === familyId) : undefined;
  const ranked = [...options.values()]
    .filter(({ matches }) => matches.length < products.length)
    .map(({ key, label, matches }) => ({
      key, label, count: matches.length, stem: artworkStem(key),
      balance: Math.min(matches.length, products.length - matches.length),
      signature: matches.join(","),
    }));
  function priority({ key, stem }) {
    if (context?.id === "creamy" && key === "vanilla") return 2;
    return Number(context?.stems.has(stem) ?? false);
  }
  ranked.sort((a, b) => priority(b) - priority(a) || b.balance - a.balance ||
    b.count - a.count || noteOrder.compare(a.label, b.label) || a.key.localeCompare(b.key));

  // Two notes covering exactly the same products offer the same choice.
  const signatures = new Set();
  const distinct = ranked.filter(({ signature }) => {
    if (signatures.has(signature)) return false;
    signatures.add(signature);
    return true;
  });

  // After the first exact note, offer different directions before repeating
  // one. Later choices can focus on the best splits within a small set.
  const suggestions = new Set();
  if (selectedNotes.size === 1) {
    const represented = new Set();
    for (const option of distinct) {
      const family = families.find(({ id, stems }) => !represented.has(id) && stems.has(option.stem));
      if (!family) continue;
      represented.add(family.id);
      suggestions.add(option);
      if (suggestions.size >= capacity) break;
    }
  }
  for (const option of distinct) {
    if (suggestions.size >= capacity) break;
    suggestions.add(option);
  }
  return [...suggestions].map(({ key, label, count }) => ({ key, label, count }));
}

export function sweetShortlist(products, { selectedFamilies = new Set(), selectedNotes = new Map(), limit = 3 } = {}) {
  const capacity = Number.isInteger(limit) ? Math.min(5, Math.max(0, limit)) : 3;
  const noteKeys = [...selectedNotes.keys()];
  const candidates = products
    .filter(product => matchesSweetFamilies(product, selectedFamilies) &&
      noteKeys.every(key => product.guideNotes.has(key)))
    .map(product => {
      const subjects = [...product.guideNotes.keys()].map(key => [key, artworkStem(key)]);
      return {
        product,
        signature: JSON.stringify([...new Set(subjects.map(([, stem]) => stem))].sort()),
        evidence: new Map(families.map(family => [
          family.id, subjects.filter(([, stem]) => family.stems.has(stem)).map(([key]) => key),
        ])),
      };
    })
    .filter(({ product }) => product.guideNotes.size > 0);

  const shortlist = [];
  const pickedIds = new Set();
  const flavorSignatures = new Set();

  function choose(familyId) {
    if (shortlist.length >= capacity) return false;
    const available = candidates.filter(({ product, signature, evidence }) => !pickedIds.has(product.id) &&
      !flavorSignatures.has(signature) && (!familyId || evidence.get(familyId).length));
    const fallbackFamily = candidate => families.find(family => candidate.evidence.get(family.id).length)?.id;
    const relevance = candidate => candidate.evidence.get(familyId ?? fallbackFamily(candidate))?.length ?? 0;
    const isDessert = candidate => Number(candidate.product.profiles[0] === "dessert");
    const best = available.sort((a, b) => isDessert(b) - isDessert(a) || relevance(b) - relevance(a))[0];
    if (!best) return false;

    const { product, signature, evidence } = best;
    const matchedFamily = familyId ?? fallbackFamily(best);
    const keys = new Set([...noteKeys, ...(evidence.get(matchedFamily) ?? []), ...product.guideNotes.keys()]);
    const reasonNotes = [...keys].slice(0, 2).map(key => ({
      key, label: product.guideNotes.get(key),
    }));
    const reason = `Έχει ${reasonNotes.map(({ label }) => label.toLocaleLowerCase("el-GR")).join(" και ")}.`;
    shortlist.push({ product, familyId: matchedFamily, reason, reasonNotes });
    pickedIds.add(product.id);
    flavorSignatures.add(signature);
    return true;
  }

  const relevantFamilies = selectedFamilies.size
    ? SWEET_FAMILIES.filter(({ id }) => selectedFamilies.has(id))
    : SWEET_FAMILIES;
  for (const { id } of relevantFamilies) choose(id);
  const preferredFamily = selectedFamilies.size === 1 ? relevantFamilies[0]?.id : undefined;
  while (choose(preferredFamily)) { /* Fill with distinct recipes only. */ }
  return shortlist;
}
