const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const FLIGHT_DURATION = 540;
const PROFILE_STAGGER = 42;
let currentFlight = null;

reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) cancelProfileTileFlights();
});

export function captureProfileTiles(buttons) {
  if (reducedMotion.matches || typeof buttons[0]?.animate !== "function") return null;
  const tiles = buttons.map(button => {
    const style = getComputedStyle(button);
    return {
      profile: button.dataset.guideProfile,
      rect: button.getBoundingClientRect(),
      art: getComputedStyle(button, "::before").backgroundImage,
      tint: style.getPropertyValue("--tint").trim(),
      label: button.textContent.trim(),
      font: style.fontSize,
      radius: Number.parseFloat(style.borderRadius),
    };
  });
  return { tiles, scrollX: window.scrollX, scrollY: window.scrollY };
}

function releaseFlight(flight) {
  flight.listeners.abort();
  flight.layer.remove();
  if (currentFlight === flight) currentFlight = null;
}

export function cancelProfileTileFlights() {
  if (!currentFlight) return;
  const flight = currentFlight;
  for (const animation of flight.animations) animation.cancel();
  releaseFlight(flight);
}

function thumbnailCenter(button, rect) {
  const tile = getComputedStyle(button);
  const thumbnail = getComputedStyle(button, "::before");
  const height = Number.parseFloat(thumbnail.height) || Math.min(32, rect.height);
  const width = Number.parseFloat(thumbnail.width) || height;
  return {
    x: rect.left + Number.parseFloat(tile.borderLeftWidth) + Number.parseFloat(tile.paddingLeft) + width / 2,
    y: rect.top + rect.height / 2,
    width,
    height,
  };
}

function tileFrames(from, to) {
  const lift = Math.min(85, Math.max(19, Math.hypot(to.x - from.x, to.y - from.y) * .17));
  const direction = Math.sign(to.x - from.x) || 1;
  return Array.from({ length: 17 }, (_, index) => {
    const time = index / 16;
    const progress = time * time * (3 - 2 * time);
    const rise = Math.sin(progress * Math.PI);
    const width = from.width + (to.width - from.width) * progress;
    const height = from.height + (to.height - from.height) * progress;
    const x = from.x + (to.x - from.x) * progress - width / 2;
    const y = from.y + (to.y - from.y) * progress - lift * rise - height / 2;
    const turn = -direction * rise * 6;
    return {
      offset: time,
      transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${turn.toFixed(2)}deg)`,
      width: `${width.toFixed(2)}px`,
      height: `${height.toFixed(2)}px`,
      borderRadius: `${(from.radius + (5 - from.radius) * progress).toFixed(2)}px`,
      opacity: time < .78 ? 1 : (1 - time) / .22,
    };
  });
}

export function flyProfileTiles(buttons, before, activeProfile) {
  if (!before || reducedMotion.matches) return;
  cancelProfileTileFlights();

  const scrollX = window.scrollX;
  const scrollY = window.scrollY;
  const trips = before.tiles.flatMap(tile => {
    const button = buttons.find(tileButton => tileButton.dataset.guideProfile === tile.profile);
    if (!button?.isConnected || tile.art === "none") return [];
    const rect = button.getBoundingClientRect();
    const old = tile.rect;
    if (rect.height >= old.height - 2 || !rect.width) return [];
    const from = {
      x: old.left + old.width / 2 + before.scrollX - scrollX,
      y: old.top + old.height / 2 + before.scrollY - scrollY,
      width: old.width,
      height: old.height,
      radius: tile.radius,
    };
    const to = thumbnailCenter(button, rect);
    return [{ tile, from, to }];
  });
  if (!trips.length) return;

  const layer = document.createElement("div");
  layer.className = "profile-flight";
  layer.setAttribute("aria-hidden", "true");
  layer.inert = true;
  document.body.append(layer);

  const listeners = new AbortController();
  const updateScroll = () => {
    layer.style.setProperty("--profile-flight-scroll-x", `${scrollX - window.scrollX}px`);
    layer.style.setProperty("--profile-flight-scroll-y", `${scrollY - window.scrollY}px`);
  };
  window.addEventListener("scroll", updateScroll, { passive: true, signal: listeners.signal });
  window.addEventListener("resize", cancelProfileTileFlights, { signal: listeners.signal });

  trips.sort((a, b) => Number(b.tile.profile === activeProfile) - Number(a.tile.profile === activeProfile));
  const animations = trips.flatMap(({ tile, from, to }, index) => {
    const picture = document.createElement("div");
    picture.className = "profile-flight-tile";
    picture.dataset.profile = tile.profile;
    picture.dataset.currentProfile = String(tile.profile === activeProfile);
    picture.style.setProperty("--profile-flight-art", tile.art);
    picture.style.setProperty("--profile-flight-tint", tile.tint);
    picture.style.setProperty("--profile-flight-font", tile.font);
    const label = document.createElement("span");
    label.className = "profile-flight-label";
    label.textContent = tile.label;
    picture.append(label);
    layer.append(picture);

    const delay = index * PROFILE_STAGGER;
    return [
      picture.animate(tileFrames(from, to), { delay, duration: FLIGHT_DURATION, fill: "both" }),
      label.animate([{ opacity: 1 }, { opacity: 0 }], {
        delay: delay + 70,
        duration: 230,
        easing: "ease-out",
        fill: "both",
      }),
    ];
  });
  const flight = { layer, animations, listeners };
  currentFlight = flight;
  Promise.allSettled(animations.map(animation => animation.finished)).then(() => releaseFlight(flight));
}
