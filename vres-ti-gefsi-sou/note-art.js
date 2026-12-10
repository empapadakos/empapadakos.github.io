const artwork = new Set([
  "strawberry", "blueberry", "berries", "forest-fruits", "red-fruits", "watermelon",
  "melon", "peach", "pear", "banana", "mango", "pineapple", "apple", "cherry", "orange",
  "sanguine", "lemon", "lime", "grape", "coconut", "bergamot", "grapefruit", "avocado",
  "almond", "chestnut", "hazel", "macadamia", "peanut", "pistachio", "walnut", "mixed-nuts",
  "peanut-butter", "apple-pie", "biscuit", "bougatsa", "butter", "butter-caramel", "cake",
  "cannoli", "caramel", "cereals", "cream", "custard-vanilla", "dough", "ice-cream",
  "meringue", "pudding", "bavarian-cream", "bubble-gum", "chocolate", "donut", "cinnamon",
  "honey", "jam", "blueberry-jam", "jelly-beans", "maple-syrup", "popcorn", "praline",
  "brown-sugar", "sugar", "syrup", "strawberry-syrup", "wafer", "bourbon", "cocktail",
  "coffee", "ice", "juice", "lemonade", "malibu", "milk", "refreshment-drink", "salt",
  "tobacco", "kentucky-tobacco", "pipe-tobacco", "ry", "vanilla", "yoghurt",
]);

const variants = new Map([
  ["nuts mix", "mixed-nuts"],
  ["ξηροι καρποι", "mixed-nuts"],
  ["pop corn", "popcorn"],
  ["ry4", "ry"],
  ["sugar brown", "brown-sugar"],
  ["καστανη ζαχαρη", "brown-sugar"],
  ["sugar general", "sugar"],
  ["κρεμα βαυαριασ", "bavarian-cream"],
  ["custard cream", "cream"],
  ["μαρμελαδα μυρτιλο", "blueberry-jam"],
  ["σιροπι φραουλασ", "strawberry-syrup"],
  ["θαλασσινο αλατι", "salt"],
  ["βανιλια μαδαγασκαρησ", "vanilla"],
]);

export function noteArtwork(key) {
  const name = variants.get(key) ?? key.replaceAll(" ", "-");
  return artwork.has(name) ? `notes/${name}.webp` : null;
}
