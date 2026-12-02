// The genie effect: each section of the page leaves through the macOS "genie" warp. The menu
// is the dock: as a section scrolls off the top it is pulled up into its menu link, and it pours back
// out of the link when you scroll up again. The next section follows on its bottom edge, so the page
// moves as one. Fetched after the page itself (see src/main.jsx).
//
// How it works: a browser can't bend live HTML, so a picture is made of the last screenful of each
// section (a copy of the page drawn inside an SVG image). While the boundary between two sections is
// on screen, a canvas covers the upper one and paints its picture in thin rows, each row squeezed
// toward the menu link. How far the warp has gone depends only on how far the page is scrolled, so
// the browser's own scrolling drives it. Once a boundary is on screen the page finishes the move by
// itself (see `settle`), so it always comes to rest on the start of a section.

const SVG = "http://www.w3.org/2000/svg";
const root = document.getElementById("root");

// React may still be drawing the page when this file arrives (dev server): wait for the sections.
while (!document.querySelector("main > section")) await new Promise(requestAnimationFrame);

const html = document.documentElement;
const header = document.querySelector("header");
const footer = document.querySelector("footer");
const sections = [...document.querySelectorAll("main > section")];

const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);

// The left and right edge of the picture's row at height y, when `tall` of the picture's h pixels are
// still on screen. The sides curve in toward the menu link: fully at the top, not at all at the
// bottom edge, so the picture always meets the section below it at full width. The curve forms over
// the first quarter of the way, while the page is picking up speed.
export const row = (y, tall, w, h, linkLeft, linkRight) => {
  const pull = ease(1 - y / tall) * ease(Math.min((1 - tall / h) / 0.25, 1));
  return [linkLeft * pull, w - (w - linkRight) * pull];
};

// Tells the fingers pushing from the page coasting. A trackpad keeps sending wheel events for a second
// or more after the fingers lift, each one slower than the last. So an event belongs to a push when it
// follows a pause, or when the wheel is clearly faster than its slowest point since the last push.
// Takes an event's distance and the time since the previous event.
export const pushes = () => {
  let slowest = 0; // pixels per millisecond
  return (dy, gap) => {
    const pause = gap > 150;
    const speed = Math.abs(dy) / (pause ? 16 : Math.max(gap, 8));
    const push = pause || speed > 3 * slowest + 0.1;
    slowest = push ? speed : Math.min(slowest, speed);
    return push;
  };
};

if (import.meta.env.DEV) {
  // Self-check: a flick starts a push, its coasting is not one, and a swipe during the coasting is.
  const push = pushes();
  console.assert(push(4, 1000) && push(40, 16), "genie: a flick is a push");
  console.assert(![36, 30, 24, 18, 12, 8, 5, 3, 2, 1, 1].some((dy) => push(dy, 16)), "genie: coasting is not a push");
  console.assert(!push(2, 16) && push(6, 16), "genie: a swipe during coasting is a push");

  // Self-check: nothing moves while the whole picture is on screen. A quarter of the way in, the top
  // row is the link's width, and the bottom row is still the full width.
  console.assert(`${row(0, 900, 1000, 900, 470, 530)}` === "0,1000", "genie: row before the warp");
  console.assert(`${row(0, 675, 1000, 900, 470, 530)}` === "470,530", "genie: top row a quarter in");
  console.assert(`${row(675, 675, 1000, 900, 470, 530)}` === "0,1000", "genie: bottom row a quarter in");
}

// ---------- The canvas ----------

// The canvas the warp is painted on. It covers the screen below the header.
const canvas = document.createElement("canvas");
canvas.style.cssText = "position:fixed;left:0;z-index:40;pointer-events:none";
canvas.hidden = true;
const ctx = canvas.getContext("2d");
document.body.append(canvas);

let area; // the screen below the header, in CSS pixels: { top, w, h }
let ratio = 1; // canvas pixels per CSS pixel
let links = []; // for each section, where its picture goes
let pictures = []; // for each section but the last, its last screenful

// Where a section's picture goes: its link in the menu, or the menu button when the links are folded away.
const linkOf = (section) => {
  const link = header.querySelector(`a[href="#${section.id}"]`);
  return (link?.offsetWidth ? link : header.querySelector("button")).getBoundingClientRect();
};

// Measures the screen, and lays the page and the canvas out to match.
const fit = () => {
  const top = header.getBoundingClientRect().bottom;
  const w = html.clientWidth;
  const h = innerHeight - top;
  // Every section fills the screen at least (the last one shares it with the footer). So a section at
  // rest is the only one in view, and every section can be scrolled all the way up to the header.
  for (const s of sections) s.style.minHeight = `${h - (s === sections.at(-1) ? footer.offsetHeight : 0)}px`;
  html.style.scrollPaddingTop = `${top}px`; // a section snaps to just under the header

  // ponytail: a picture is capped at 8 megapixels (there is one per section), so on screens beyond 4K
  // the warp is slightly soft. Make pictures on demand instead if that ever shows.
  ratio = Math.min(devicePixelRatio, Math.sqrt(8e6 / (w * h)));
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  canvas.style.top = `${top}px`;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.fillStyle = getComputedStyle(root.firstElementChild).backgroundColor; // the page's background, for `draw`
  links = sections.map(linkOf);
  area = { top, w, h };
};

// ---------- A picture of one section ----------

const dataUrl = async (url) => {
  const blob = await (await fetch(url)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

// Every style rule on the page as one string, with the font files written into it: an SVG image
// is sealed off and can't fetch anything itself. Built once.
let css;
const pageCss = () =>
  (css ??= (async () => {
    let text = "";
    for (const sheet of document.styleSheets) {
      for (const rule of sheet.cssRules) {
        const font = rule instanceof CSSFontFaceRule && /url\("?([^")]+)/.exec(rule.style.getPropertyValue("src"))?.[1];
        text += font
          ? rule.cssText.replace(/url\([^)]+\)/, `url("${await dataUrl(new URL(font, sheet.href ?? location.href))}")`)
          : rule.cssText;
      }
    }
    // The picture is a still: every animation and transition shows its resting state.
    return `${text} *, ::before, ::after { animation: none !important; transition: none !important; }`;
  })());

// The last screenful of section i: what is on screen just before the next section comes into view.
async function snapshot(i) {
  const { top, w, h } = area;
  // How far into the section that screenful starts.
  const from = sections[i + 1].getBoundingClientRect().top - sections[i].getBoundingClientRect().top - h;

  // Stands in for <html> and <body>, whose own styles don't reach inside an SVG.
  const body = getComputedStyle(document.body);
  const page = document.createElement("div");
  page.className = html.className;
  page.style.cssText = `width:${w}px;height:${h}px;overflow:hidden;font:${body.font};color:${body.color};background:${body.backgroundColor};-webkit-font-smoothing:${body.webkitFontSmoothing}`;

  const style = document.createElement("style");
  style.textContent = await pageCss();

  const copy = root.cloneNode(true);
  copy.querySelectorAll("main > section").forEach((s, j) => (s.hidden = j !== i));
  // The header isn't part of the picture, but it keeps its place so the section sits where it does on screen.
  copy.querySelector("header").style.visibility = "hidden";
  const scrolled = document.createElement("div");
  scrolled.style.transform = `translateY(${-from - top}px)`;
  scrolled.append(copy);
  page.append(style, scrolled);

  const foreign = document.createElementNS(SVG, "foreignObject");
  foreign.setAttribute("width", "100%");
  foreign.setAttribute("height", "100%");
  foreign.append(page);
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("width", w);
  svg.setAttribute("height", h);
  svg.append(foreign);

  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  await image.decode();

  // Draw it once at screen resolution; the warp then only copies pixels.
  const picture = document.createElement("canvas");
  picture.width = canvas.width;
  picture.height = canvas.height;
  picture.getContext("2d").drawImage(image, 0, 0, picture.width, picture.height);
  return picture;
}

// Makes all the pictures, one after another so the page never stalls for long. Run again when the
// window changes; an earlier run that is still going then stops.
let run = 0;
async function capture() {
  const mine = ++run;
  pictures = [];
  fit();
  update();
  try {
    for (let i = 0; i < sections.length - 1 && mine === run; i++) {
      const picture = await snapshot(i);
      if (mine === run) pictures[i] = picture;
      await new Promise((done) => setTimeout(done, 50));
    }
  } catch (err) {
    console.error(err); // no pictures (the browser refused the SVG copy): the page just scrolls
  }
}

// ---------- The warp ----------

// The boundary between two sections that is on screen, if one is: the upper section's number, and how
// far below the header that section ends.
const boundary = () => {
  for (let i = 0; i < sections.length - 1; i++) {
    const y = sections[i + 1].getBoundingClientRect().top - area.top;
    if (y >= 1) return y < area.h - 0.5 ? [i, y] : null;
  }
  return null;
};

// Paints section i with `tall` canvas pixels of it left on screen. It slides up into the link while
// its sides curve in (see `row`). Beside it is plain page background, which also hides the real,
// unwarped section underneath.
function draw(i, tall) {
  const { width: w, height: h } = canvas;
  const slide = h - tall;
  const step = Math.max(2, Math.round(2 * ratio)); // rows two CSS pixels tall

  ctx.clearRect(0, 0, w, h);
  ctx.fillRect(0, 0, w, tall);
  for (let y = 0; y < tall; y += step) {
    const [l, r] = row(y, tall, w, h, links[i].left * ratio, links[i].right * ratio);
    ctx.drawImage(pictures[i], 0, y + slide, w, step, l, y, r - l, step);
  }
}

// A boundary that came on screen before its picture was ready scrolls by plainly, rather than have
// the warp pop in halfway.
let plain = -1;

// Paints the warp for where the page is scrolled to now. Returns the boundary on screen, if any.
function update() {
  const at = boundary();
  if (!at) plain = -1;
  else if (!pictures[at[0]]) plain = at[0];
  canvas.hidden = !at || at[0] === plain;
  if (!canvas.hidden) draw(at[0], Math.round(at[1] * ratio));
  return at;
}

// ---------- Finishing a move ----------

let settling = false; // the page is moving itself to the start of a section
let locked = false; // the visitor's scrolling is switched off
let quiet; // the timer that switches it back on
let lastWheel = 0; // when the last wheel event came
let lastY = scrollY;
let lastMove = 0; // when the page last moved
let heading = 1; // which way: 1 down, -1 up
let speed = 0; // how fast, in pixels per millisecond

const lock = (on) => {
  locked = on;
  html.style.overflow = on ? "hidden" : "";
};

// With the boundary under section i on screen, the page finishes the move by itself: on to the start
// of the next section when heading down, back to the start of section i when heading up. It carries
// on from `fast`, the speed the page already has, so a swipe runs into it without a break. The
// visitor's scrolling is off meanwhile, or the rest of a flick would scroll the section it lands on.
function settle(i, fast) {
  const from = scrollY;
  const far = Math.round(sections[heading > 0 ? i + 1 : i].getBoundingClientRect().top - area.top);
  if (!far) return;
  // Longer for a longer way, shorter when the page is already moving fast.
  const usual = Math.min(Math.max(Math.abs(far) * 0.75, 450), 900);
  const time = Math.min(usual, Math.max((2 * Math.abs(far)) / fast, 180));
  const lead = Math.sign(far) * Math.min(fast * time, 3 * Math.abs(far)); // the way the starting speed would carry it

  settling = true;
  lock(true);
  clearTimeout(quiet);
  let start;
  const frame = (now) => {
    start ??= now;
    const x = Math.min((now - start) / time, 1);
    // A curve that leaves at the starting speed and arrives at rest.
    const top = from + lead * (x - 2 * x * x + x ** 3) + far * (3 * x * x - 2 * x ** 3);
    scrollTo({ top, behavior: "instant" });
    update();
    if (x < 1) return requestAnimationFrame(frame);
    settling = false;
    quiet = setTimeout(lock, 150, false); // unless the wheel is still coasting: see below
  };
  requestAnimationFrame(frame);
}

function onScroll() {
  const now = performance.now();
  const moved = scrollY - lastY;
  if (moved) heading = Math.sign(moved);
  speed = Math.abs(moved) / Math.max(now - lastMove, 4);
  lastY = scrollY;
  lastMove = now;
  if (settling) return; // `settle` paints its own frames
  const at = update();
  // The wheel has brought a boundary on screen: the page takes it from here.
  if (at && !locked && now - lastWheel < 200) settle(at[0], speed);
}

const push = pushes();
function onWheel(e) {
  if (!e.deltaY || e.ctrlKey) return; // sideways scroll, or pinch to zoom
  const pushing = push(e.deltaY, e.timeStamp - lastWheel);
  lastWheel = e.timeStamp;
  if (!locked) return;
  // Once the page has settled, the rest of that flick is ignored, but a new push scrolls again at once.
  if (pushing && !settling) return lock(false);
  if (e.cancelable) e.preventDefault();
  if (!settling) {
    clearTimeout(quiet);
    quiet = setTimeout(lock, 150, false);
  }
}

// Keys, the scrollbar or a finger can leave a boundary on screen when they stop: finish that move too.
// ponytail: relies on the `scrollend` event. A browser without it (older Safari) leaves the page where
// those stopped; the wheel and trackpad don't depend on it.
function onScrollEnd() {
  const at = !settling && !locked && boundary();
  if (at) settle(at[0], 0);
}

// ---------- Start ----------

// Without html.motion (reduced motion; see index.html) this is the plain page: no warp, no snapping.
if (html.classList.contains("motion")) {
  // A touch screen has no wheel for `settle` to take over from, so there the browser's own snapping
  // brings the page to rest on a section: one flick, one section. A section taller than the screen
  // scrolls freely inside. The footer is a stop too, or it could not be reached.
  if (matchMedia("(pointer: coarse)").matches) {
    html.style.scrollSnapType = "y mandatory";
    for (const s of sections) Object.assign(s.style, { scrollSnapAlign: "start", scrollSnapStop: "always" });
    footer.style.scrollSnapAlign = "end";
  }
  html.style.scrollbarGutter = "stable"; // switching scrolling off must not change the page's width

  // Sections arrive by the warp, so the fade-in on scroll (useReveal in src/App.jsx) is switched off.
  // That fade-in is still what the page does if this file fails to load.
  document.querySelectorAll("[data-reveal]").forEach((el) => el.classList.add("is-in"));

  fit();
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("wheel", onWheel, { passive: false });
  addEventListener("scrollend", onScrollEnd);

  let timer;
  addEventListener("resize", () => {
    clearTimeout(timer);
    // A phone resizes the window when its address bar slides away: that is not worth new pictures.
    const changed = () => html.clientWidth !== area.w || Math.abs(innerHeight - area.top - area.h) > 150;
    timer = setTimeout(() => changed() && capture(), 200);
  });

  // ponytail: the pictures are made after a fixed 2s wait, when the hero's count-up is over. Scroll
  // sooner and the first boundary just scrolls by.
  setTimeout(capture, 2000);
}
