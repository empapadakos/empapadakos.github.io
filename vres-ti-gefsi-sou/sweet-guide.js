const families = [
  {
    id: "creamy",
    label: "Κρεμώδες",
    description: "Κρέμα, παγωτό, γιαούρτι",
    artwork: "notes/cream.webp",
    notes: [
      "cream", "ice cream", "custard vanilla", "custard cream", "pudding",
      "yoghurt", "milk", "peanut butter", "κρεμα βαυαριασ",
    ],
  },
  {
    id: "biscuit",
    label: "Μπισκοτένιο",
    description: "Μπισκότο, ζύμη, ντόνατ",
    artwork: "notes/biscuit.webp",
    notes: ["biscuit", "dough", "donut", "wafer", "apple pie", "cake", "cannoli", "bougatsa", "cereals"],
  },
  {
    id: "chocolate-caramel",
    label: "Σοκολάτα ή καραμέλα",
    description: "Σοκολάτα, καραμέλα, πραλίνα",
    artwork: "notes/chocolate.webp",
    notes: ["chocolate", "caramel", "butter caramel", "praline"],
  },
  {
    id: "fruity-sweet",
    label: "Γλυκό με φρούτα",
    description: "Φράουλα, μύρτιλο, μπανάνα",
    artwork: "notes/strawberry.webp",
    notes: [
      "strawberry", "blueberry", "banana", "berries", "red fruits", "forest fruits",
      "watermelon", "melon", "pear", "apple", "orange", "grape", "mango", "pineapple",
      "peach", "cherry", "lime", "lemon", "grapefruit", "bergamot", "sanguine",
      "coconut", "avocado", "apple pie", "μαρμελαδα μυρτιλο", "σιροπι φραουλασ",
    ],
  },
];

export const SWEET_FAMILIES = Object.freeze(families.map(({ notes, ...family }) => Object.freeze(family)));

const labels = new Map(Object.entries({
  cream: "Κρέμα",
  biscuit: "Μπισκότο",
  vanilla: "Βανίλια",
  strawberry: "Φράουλα",
  "ice cream": "Παγωτό",
  caramel: "Καραμέλα",
  chocolate: "Σοκολάτα",
  "custard vanilla": "Βανίλια Custard",
  "custard cream": "Κρέμα Custard",
  blueberry: "Μύρτιλο",
  banana: "Μπανάνα",
  dough: "Ζύμη",
  donut: "Ντόνατ",
  "butter caramel": "Καραμέλα βουτύρου",
  praline: "Πραλίνα",
  pudding: "Πουτίγκα",
  yoghurt: "Γιαούρτι",
  berries: "Μούρα",
  "red fruits": "Κόκκινα φρούτα",
  "forest fruits": "Φρούτα του δάσους",
  "jelly beans": "Ζελεδάκι",
  syrup: "Σιρόπι",
  jam: "Μαρμελάδα",
  "maple syrup": "Σιρόπι σφενδάμου",
  watermelon: "Καρπούζι",
  melon: "Πεπόνι",
  pear: "Αχλάδι",
  apple: "Μήλο",
  orange: "Πορτοκάλι",
  grape: "Σταφύλι",
  mango: "Μάνγκο",
  pineapple: "Ανανάς",
  peach: "Ροδάκινο",
  cherry: "Κεράσι",
  lime: "Λάιμ",
  lemon: "Λεμόνι",
  grapefruit: "Γκρέιπφρουτ",
  bergamot: "Περγαμόντο",
  sanguine: "Σαγκουίνι",
  coconut: "Καρύδα",
  avocado: "Αβοκάντο",
  wafer: "Γκοφρέτα",
  cake: "Κέικ",
  "apple pie": "Μηλόπιτα",
  cannoli: "Κανόλι",
  bougatsa: "Μπουγάτσα",
  cereals: "Δημητριακά",
  meringue: "Μαρέγκα",
  milk: "Γάλα",
  almond: "Αμύγδαλο",
  chestnut: "Κάστανο",
  hazel: "Φουντούκι",
  macadamia: "Μακαντάμια",
  "peanut butter": "Φυστικοβούτυρο",
  coffee: "Καφές",
  cinnamon: "Κανέλα",
  "bubble gum": "Τσιχλόφουσκα",
  "κρεμα βαυαριασ": "Κρέμα Βαυαρίας",
  "μαρμελαδα μυρτιλο": "Μαρμελάδα μύρτιλου",
  "σιροπι φραουλασ": "Σιρόπι φράουλας",
  "βανιλια μαδαγασκαρησ": "Βανίλια Μαδαγασκάρης",
}));
const noteRank = new Map([...labels.keys()].map((key, index) => [key, index]));

function hasFamily(product, family) {
  return family.notes.some(key => product.guideNotes.has(key));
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

export function sweetNoteOptions(products, selectedNotes = new Map()) {
  const options = new Map();
  products.forEach((product, index) => {
    for (const key of product.guideNotes.keys()) {
      if (selectedNotes.has(key) || !labels.has(key)) continue;
      const matches = options.get(key) ?? [];
      matches.push(index);
      options.set(key, matches);
    }
  });

  const ranked = [...options]
    .filter(([, matches]) => matches.length < products.length)
    .map(([key, matches]) => ({
      key, label: labels.get(key), count: matches.length,
      balance: Math.min(matches.length, products.length - matches.length),
      signature: matches.join(","),
    }))
    .sort((a, b) => b.balance - a.balance || noteRank.get(a.key) - noteRank.get(b.key));

  // Two notes covering exactly the same products would offer the same choice.
  const signatures = new Set();
  const suggestions = [];
  for (const { key, label, count, signature } of ranked) {
    if (signatures.has(signature)) continue;
    signatures.add(signature);
    suggestions.push({ key, label, count });
    if (suggestions.length === 3) break;
  }
  return suggestions;
}

export function sweetShortlist(products, { selectedFamilies = new Set(), selectedNotes = new Map(), limit = 3 } = {}) {
  const capacity = Number.isInteger(limit) ? Math.min(5, Math.max(0, limit)) : 3;
  const noteKeys = [...selectedNotes.keys()];
  const candidates = products
    .filter(product => matchesSweetFamilies(product, selectedFamilies) &&
      noteKeys.every(key => product.guideNotes.has(key)))
    .map(product => ({
      product,
      signature: JSON.stringify([...product.guideNotes.keys()].sort()),
      evidence: new Map(families.map(family => [
        family.id, family.notes.filter(key => product.guideNotes.has(key)),
      ])),
    }))
    .filter(({ product }) => product.guideNotes.size > 0);

  const shortlist = [];
  const pickedIds = new Set();
  const flavorSignatures = new Set();

  function choose(familyId, allowSameNotes = false) {
    if (shortlist.length >= capacity) return false;
    const available = candidates.filter(({ product, signature, evidence }) => !pickedIds.has(product.id) &&
      (allowSameNotes || !flavorSignatures.has(signature)) && (!familyId || evidence.get(familyId).length));
    const fallbackFamily = candidate => families.find(family => candidate.evidence.get(family.id).length)?.id;
    const relevance = candidate => candidate.evidence.get(familyId ?? fallbackFamily(candidate))?.length ?? 0;
    const isDessert = candidate => Number(candidate.product.profiles[0] === "dessert");
    const best = available.sort((a, b) => isDessert(b) - isDessert(a) || relevance(b) - relevance(a))[0];
    if (!best) return false;

    const { product, signature, evidence } = best;
    const matchedFamily = familyId ?? fallbackFamily(best);
    const keys = new Set([...noteKeys, ...(evidence.get(matchedFamily) ?? []), ...product.guideNotes.keys()]);
    const reasonNotes = [...keys].slice(0, 2).map(key => ({
      key, label: labels.get(key) ?? product.guideNotes.get(key),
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
  while (choose(preferredFamily)) { /* Prefer distinct blends. */ }
  while (choose(preferredFamily, true)) { /* Fill with other available sizes if needed. */ }
  return shortlist;
}
