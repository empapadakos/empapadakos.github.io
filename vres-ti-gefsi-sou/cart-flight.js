const FLIGHT_TIME = 660;
const SPLASH_TIME = 390;
const RING_SIZE = 54;
const MAX_ACTIVE_FLIGHTS = 5;
const COLORS = ["#ead1ff", "#ba9dff", "#ffd9bc", "#ffaad8"];
const flights = new Map();
const cartPulses = new WeakMap();
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) cancelCartFlights();
});

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function center(rect) {
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function travelPath(start, end) {
  const distance = Math.hypot(end.x - start.x, end.y - start.y);
  const lift = clamp(distance * .25, 55, 142);
  const high = Math.max(18, start.y - lift * 1.36);
  const landing = Math.max(18, end.y - lift);
  return time => {
    const progress = time ** 1.19;
    const remaining = 1 - progress;
    return {
      x: start.x + (end.x - start.x) * progress,
      y: remaining ** 3 * start.y + 3 * remaining ** 2 * progress * high +
        3 * remaining * progress ** 2 * landing + progress ** 3 * end.y,
    };
  };
}

function pose(point, size, scale = 1, angle = 0) {
  const x = point.x - size / 2;
  const y = point.y - size / 2;
  return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${angle.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
}

function particle(layer, type, color, size) {
  const element = document.createElement("span");
  element.className = `cart-flight-${type}`;
  element.style.setProperty("--spark-color", color);
  element.style.setProperty("--spark-size", `${size}px`);
  layer.append(element);
  return element;
}

function trailAnimations(layer, path) {
  return Array.from({ length: 10 }, (_, index) => {
    const time = .16 + index * .078;
    const point = path(time);
    const spread = index % 2 === 0 ? 9 : -9;
    const size = 5 + index % 4;
    const spark = particle(layer, "trail", COLORS[index % COLORS.length], size);
    return spark.animate([
      { transform: pose(point, size, .7), opacity: .94 },
      { transform: pose({ x: point.x + spread, y: point.y + 19 }, size, .18), opacity: 0 },
    ], { delay: time * FLIGHT_TIME, duration: 210, easing: "ease-out", fill: "forwards" });
  });
}

function splashAnimations(layer, end) {
  const sparks = Array.from({ length: 12 }, (_, index) => {
    const angle = index * Math.PI / 6;
    const radius = 30 + index % 4 * 10;
    const size = 4 + index % 3 * 2;
    const spark = particle(layer, "spark", COLORS[index % COLORS.length], size);
    const outward = {
      x: end.x + Math.cos(angle) * radius,
      y: end.y + Math.sin(angle) * radius,
    };
    return spark.animate([
      { transform: pose(end, size, .65), opacity: 0 },
      { transform: pose(end, size, 1.05), opacity: 1, offset: .12 },
      { transform: pose(outward, size, .16, 95), opacity: 0 },
    ], { delay: FLIGHT_TIME + index % 3 * 15, duration: SPLASH_TIME, easing: "ease-out", fill: "forwards" });
  });
  const ring = document.createElement("span");
  ring.className = "cart-flight-ring";
  layer.append(ring);
  return [...sparks, ring.animate([
    { transform: pose(end, RING_SIZE, .53), opacity: .87 },
    { transform: pose(end, RING_SIZE, 1.95), opacity: 0 },
  ], { delay: FLIGHT_TIME, duration: SPLASH_TIME, easing: "ease-out", fill: "forwards" })];
}

function pulseCart(cart) {
  clearTimeout(cartPulses.get(cart));
  cart.classList.remove("is-cart-impact");
  // Reading the size restarts the pulse when two images land close together.
  void cart.offsetWidth;
  cart.classList.add("is-cart-impact");
  cartPulses.set(cart, setTimeout(() => {
    cart.classList.remove("is-cart-impact");
    cartPulses.delete(cart);
  }, 500));
}

export function cancelCartFlight(id) {
  const flight = flights.get(id);
  if (!flight) return;
  flights.delete(id);
  for (const animation of flight.animations) animation.cancel();
  flight.layer.remove();
}

export function cancelCartFlights() {
  for (const id of flights.keys()) cancelCartFlight(id);
}

export function flyToCart(id, artwork, control, cart) {
  flyCartProduct(id, artwork, control, cart, false);
}

export function flyFromCart(id, artwork, control, cart) {
  flyCartProduct(id, artwork, control, cart, true);
}

function flightArtwork(artwork) {
  if (artwork.matches("img")) {
    const image = document.createElement("img");
    image.className = "cart-flight-image";
    image.alt = "";
    image.draggable = false;
    image.referrerPolicy = artwork.referrerPolicy;
    image.src = artwork.currentSrc || artwork.src;
    return image;
  }
  const composition = artwork.cloneNode(true);
  composition.classList.add("cart-flight-image");
  for (const image of composition.querySelectorAll("img")) {
    image.loading = "eager";
    image.addEventListener("error", () => { image.hidden = true; }, { once: true });
  }
  return composition;
}

function flyCartProduct(id, artwork, control, cart, returning) {
  cancelCartFlight(id);
  if (!artwork || !cart.animate || reducedMotion.matches) return;
  const viewport = document.documentElement;
  const source = artwork.getBoundingClientRect();
  const cartBounds = cart.getBoundingClientRect();
  const cartPoint = center(cartBounds);
  if (cartBounds.width === 0 || cartBounds.height === 0 || cartPoint.x < 0 || cartPoint.x > viewport.clientWidth ||
      cartPoint.y < 0 || cartPoint.y > viewport.clientHeight) return;

  const visibleTop = Math.max(source.top, 0);
  const visibleBottom = Math.min(source.bottom, viewport.clientHeight);
  const productPoint = visibleBottom - visibleTop >= 20
    ? { x: center(source).x, y: (visibleTop + visibleBottom) / 2 }
    : center(control.getBoundingClientRect());
  const [start, end] = returning ? [cartPoint, productPoint] : [productPoint, cartPoint];
  const size = clamp(source.width * .33, 54, 86);
  const path = travelPath(start, end);

  if (flights.size >= MAX_ACTIVE_FLIGHTS) cancelCartFlight(flights.keys().next().value);
  const layer = document.createElement("div");
  layer.className = "cart-flight";
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  layer.style.setProperty("--flight-size", `${size}px`);
  document.body.append(layer);

  const animations = trailAnimations(layer, path);
  const photo = flightArtwork(artwork);
  layer.append(photo);
  const frames = Array.from({ length: 17 }, (_, index) => {
    const time = index / 16;
    const scale = time < .24 ? .68 + time * 1.54 : 1.05 - ((time - .24) / .76) ** 1.48 * .85;
    const opacity = time < .85 ? 1 : (1 - time) / .15;
    const angle = -Math.sin(time * Math.PI) * 18 + time ** 3 * 29;
    return { transform: pose(path(time), size, scale, angle), opacity, offset: time };
  });
  const photoAnimation = photo.animate(frames, { duration: FLIGHT_TIME, fill: "forwards" });
  animations.push(photoAnimation, ...splashAnimations(layer, end));
  const flight = { layer, animations };
  flights.set(id, flight);
  if (returning) {
    pulseCart(cart);
  } else {
    photoAnimation.finished.then(() => {
      if (flights.get(id) === flight) pulseCart(cart);
    }, () => {});
  }
  Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
    if (flights.get(id) === flight) flights.delete(id);
    layer.remove();
  });
}
