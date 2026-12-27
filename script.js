// Shared by every page; sections that aren't on the current page are skipped.
const form = document.getElementById("contact-form");
// The address the contact form sends inquiries to (set in the content file, read from the form).
// The page carries it written backwards (data-email-r), so address-harvesting bots reading the page don't find it.
const unflip = (s) => (s || "").split("").reverse().join("");
const CONTACT_EMAIL = form ? unflip(form.dataset.emailR) : "";
// FormSubmit (formsubmit.co) emails each form to that inbox. No account needed: the very first submission
// sends an "Activate" email there, which must be clicked once. If data-formsubmit holds the random alias
// FormSubmit gives after activation (_data/forms.yml), it's used instead, so the address isn't needed at all.
const formsubmitUrl = (el) => `https://formsubmit.co/ajax/${el.dataset.formsubmit || unflip(el.dataset.emailR)}`;
const FORM_ENDPOINT = form ? formsubmitUrl(form) : "";

document.getElementById("year").textContent = new Date().getFullYear();

// ---------- Header background on scroll ----------
const header = document.querySelector(".site-header");
const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 20);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// ---------- Mobile menu ----------
const toggle = document.querySelector(".nav-toggle");
const links = document.getElementById("nav-links");

function setMenu(open) {
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  links.classList.toggle("is-open", open);
  header.classList.toggle("menu-open", open);
}
toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
links.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || toggle.getAttribute("aria-expanded") !== "true") return;
  setMenu(false);
  toggle.focus();
});

// ---------- Cookie notice (text in _data/cookies.yml): stays closed once it's been closed ----------
const cookieNotice = document.getElementById("cookie-notice");
if (cookieNotice) {
  let closed = false;
  try { closed = localStorage.getItem("cookie-notice") === "closed"; } catch (e) { /* storage blocked: show it */ }
  cookieNotice.hidden = closed;
  cookieNotice.querySelector("button").addEventListener("click", () => {
    cookieNotice.hidden = true;
    try { localStorage.setItem("cookie-notice", "closed"); } catch (e) { /* it'll show again next time */ }
  });
}

// ---------- Portfolio: photos of the same car sit together ----------
// The car is read from each photo's caption: "McLaren Solus GT badge" and "McLaren Solus GT cockpit" are both the
// "McLaren Solus GT". Endings like interior, seat, badge or "at Utah Lake" are ignored, and a caption that is the
// start of another ("Lotus Emira" / "Lotus Emira GT4") counts as the same car. Photos whose file names start with
// the same three words (porsche-992-carrera-lake.jpg / porsche-992-carrera-rolling.jpg) are kept together too.
// Each car's photos stay where its first photo was in the list.
document.querySelectorAll("[data-group-by-car]").forEach((grid) => {
  const MAKES = new Set("porsche ferrari lamborghini mclaren audi bmw mercedes benz aston martin lotus ford chevrolet chevy nissan toyota honda acura mazda mitsubishi subaru dodge jeep tesla bugatti pagani koenigsegg rolls royce bentley maserati alfa romeo jaguar lexus volkswagen vw cadillac lucid rivian hyundai kia genesis mini yamaha kawasaki ducati suzuki".split(" "));
  const STOP = new Set("at on in with from near during by and for".split(" "));
  const PARTS = new Set("interior interiors seat seats headrest headrests badge badges shot shots wheel wheels steering cockpit taillight taillights headlight headlights light lights brake brakes caliper calipers crest door doors mirror mirrors engine exhaust detail details dash dashboard logo emblem rolling roller front rear side closeup".split(" "));
  const carOf = (caption) => {
    const words = caption.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/\b([a-z]{1,3}) (\d{1,2})\b/g, "$1$2") // "RS 3" and "RS3" are the same car
      .split(/[^a-z0-9-]+/).filter(Boolean);
    const car = [];
    for (const w of words) { if (STOP.has(w) || w.startsWith("@")) break; car.push(w); }
    while (car.length && PARTS.has(car[car.length - 1])) car.pop();
    // "Singer Porsche 911": a maker's name after a tuner's name is left out, so it matches "Singer 911".
    return car.filter((w, i) => i === 0 || MAKES.has(car[0]) || !MAKES.has(w));
  };
  const items = [...grid.querySelectorAll(".shot")].map((el, i) => {
    const file = (el.dataset.src || "").split("/").pop().replace(/\.[^.]+$/, "").toLowerCase().split(/[^a-z0-9]+/);
    return { el, i, car: carOf(el.querySelector("figcaption")?.textContent || ""), file };
  });
  const parent = items.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const join = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[Math.max(ra, rb)] = Math.min(ra, rb); };
  const startsWith = (long, short) => short.length >= 2 && short.length <= long.length && short.every((w, k) => w === long[k]);
  for (const a of items) for (const b of items) {
    if (b.i <= a.i) continue;
    if (startsWith(a.car, b.car) || startsWith(b.car, a.car)) join(a.i, b.i);
    else if (a.file.length >= 3 && b.file.length >= 3 && a.file.slice(0, 3).join("-") === b.file.slice(0, 3).join("-")) join(a.i, b.i);
  }
  items.sort((a, b) => find(a.i) - find(b.i) || a.i - b.i).forEach(({ el }) => grid.append(el));
});

// ---------- Gallery filters ----------
const shots = [...document.querySelectorAll(".shot")];
document.querySelectorAll(".filter").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach((b) => {
      b.classList.toggle("is-active", b === btn);
      b.setAttribute("aria-pressed", String(b === btn));
    });
    const cat = btn.dataset.filter;
    shots.filter((s) => s.closest(".gallery")).forEach((s) => s.classList.toggle("is-hidden", cat !== "all" && s.dataset.cat !== cat));
  });
});

// ---------- Portfolio: staggered (masonry) layout ----------
// Each photo is shown at its own proportions and dropped into the shortest column. The second
// column starts a little lower, so the columns are always staggered, even when every photo is the same shape.
document.querySelectorAll(".gallery.masonry").forEach((grid) => {
  const ROW = 2; // px per grid row (set in style.css)
  const items = [...grid.querySelectorAll(".shot")];
  items.forEach((shot) => { shot.dataset.ratio = shot.classList.contains("tall") ? 2 / 3 : 3 / 2; });
  const layout = () => {
    const visible = items.filter((s) => !s.classList.contains("is-hidden"));
    if (!visible.length || !grid.clientWidth) return;
    const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    const gap = parseFloat(getComputedStyle(visible[0]).marginBottom) || 0;
    const colW = (grid.clientWidth - parseFloat(getComputedStyle(grid).columnGap || 0) * (cols - 1)) / cols;
    const heights = new Array(cols).fill(0);
    if (cols > 1) heights[1] = Math.round((colW * 0.75) / ROW); // half a portrait photo
    visible.forEach((shot) => {
      const h = colW / shot.dataset.ratio;
      const span = Math.ceil((h + gap) / ROW);
      const c = heights.indexOf(Math.min(...heights));
      shot.style.height = `${h}px`;
      shot.style.gridColumn = String(c + 1);
      shot.style.gridRow = `${heights[c] + 1} / span ${span}`;
      heights[c] += span;
    });
  };
  items.forEach((shot) => {
    if (!shot.dataset.src) return;
    const img = new Image();
    img.onload = () => {
      shot.dataset.ratio = img.naturalWidth / img.naturalHeight;
      layout();
    };
    img.src = shot.dataset.src;
  });
  layout();
  window.addEventListener("resize", layout);
  // The filter buttons hide photos first (their handler is added earlier), then the columns are rebuilt.
  document.querySelectorAll(".filter").forEach((btn) => btn.addEventListener("click", layout));
});

// Rows show each photo at its own proportions
document.querySelectorAll(".reel-shot[data-src]").forEach((shot) => {
  const img = new Image();
  img.onload = () => shot.style.setProperty("--r", `${img.naturalWidth} / ${img.naturalHeight}`);
  img.src = shot.dataset.src;
});

// ---------- Lightbox ----------
const lightbox = document.getElementById("lightbox");
if (lightbox) {
const lbImg = lightbox.querySelector(".lightbox-img");
const lbCaption = lightbox.querySelector(".lightbox-caption");
let current = 0;

let group = null; // the row or grid of the photo that was opened
const visibleShots = () => shots.filter((s) => !s.classList.contains("is-hidden") && (!group || s.parentElement === group));

function show(index) {
  const list = visibleShots();
  current = (index + list.length) % list.length;
  const shot = list[current];
  const caption = shot.querySelector("figcaption").textContent;
  lbImg.style.backgroundImage = getComputedStyle(shot).backgroundImage;
  lbImg.setAttribute("aria-label", caption);
  lbCaption.textContent = caption;
}

function openLightbox(shot) {
  group = shot.parentElement;
  show(visibleShots().indexOf(shot));
  lightbox.hidden = false;
  document.body.style.overflow = "hidden";
  lightbox.querySelector(".lightbox-close").focus();
}

function closeLightbox() {
  lightbox.hidden = true;
  document.body.style.overflow = "";
  visibleShots()[current]?.focus();
}

shots.forEach((shot) => {
  shot.tabIndex = 0;
  shot.setAttribute("role", "button");
  shot.setAttribute("aria-label", `View photo: ${shot.querySelector("figcaption").textContent}`);
  shot.addEventListener("click", () => openLightbox(shot));
  shot.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openLightbox(shot);
    }
  });
});

lightbox.querySelector(".lightbox-close").addEventListener("click", closeLightbox);
lightbox.querySelector(".lightbox-prev").addEventListener("click", () => show(current - 1));
lightbox.querySelector(".lightbox-next").addEventListener("click", () => show(current + 1));
lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });
document.addEventListener("keydown", (e) => {
  if (lightbox.hidden) return;
  if (e.key === "Escape") closeLightbox();
  if (e.key === "ArrowLeft") show(current - 1);
  if (e.key === "ArrowRight") show(current + 1);
  if (e.key === "Tab") { // keep the keyboard inside the viewer while it's open
    const stops = [...lightbox.querySelectorAll("button, a[href], video")].filter((el) => el.offsetParent !== null || el.getClientRects().length);
    const first = stops[0], last = stops[stops.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
}

// ---------- Old links to the home page's booking section now go to the Packages page ----------
if (!form && location.hash === "#contact") {
  location.replace(document.querySelector(".logo").getAttribute("href") + "packages/#book");
}

// ---------- Contact form (emails each booking to CONTACT_EMAIL) ----------
if (form) {
// "Book this package" links arrive as /?package=Name#contact: preselect that shoot type.
const requested = new URLSearchParams(location.search).get("package");
if (requested) {
  const opt = [...form.type.options].find((o) => o.value.toLowerCase() === requested.toLowerCase());
  if (opt) form.type.value = opt.value;
}

// "Book this package" buttons on the same page: pick the package and scroll down without reloading.
document.querySelectorAll("[data-package]").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    const opt = [...form.type.options].find((o) => o.value.toLowerCase() === btn.dataset.package.toLowerCase());
    if (!opt) return; // let the link navigate normally
    e.preventDefault();
    form.type.value = opt.value;
    history.replaceState(null, "", btn.getAttribute("href"));
    document.getElementById("book").scrollIntoView({ behavior: "smooth" });
    setTimeout(() => form.name.focus({ preventScroll: true }), 600);
  });
});

const submitBtn = form.querySelector('button[type="submit"]');
const statusEl = document.getElementById("form-status");

function setStatus(kind, html) {
  statusEl.className = `form-status is-${kind}`;
  statusEl.innerHTML = html;
}

// Location: a spot from the list, "somewhere else" (shows a box to type it), or "I don't know yet".
const locationPick = form.querySelector('select[name="location_pick"]');
const locationBox = form.querySelector('input[name="location"]');
const showLocationBox = () => {
  const other = locationPick.value === "other";
  locationBox.hidden = !other;
  locationBox.required = other;
};
if (locationPick && locationBox) {
  locationPick.addEventListener("change", () => { showLocationBox(); if (!locationBox.hidden) locationBox.focus(); });
  form.addEventListener("reset", () => setTimeout(showLocationBox));
}
const chosenLocation = (data) => {
  const pick = data.get("location_pick");
  if (!locationPick) return data.get("location") || "";
  if (pick === "other") return (data.get("location") || "").trim();
  if (pick === "unsure") return "Not decided yet";
  return pick || "";
};

// No booking dates in the past.
const dateBox = form.querySelector('input[name="date"]');
if (dateBox) {
  const d = new Date();
  dateBox.min = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = new FormData(form);
  if (data.get("_honey")) return; // filled in by spam bots only

  const subject = `New shoot booking: ${data.get("type")}${data.get("car") ? " - " + data.get("car") : ""}`;
  const payload = {
    name: data.get("name"),
    email: data.get("email"),
    phone: data.get("phone") || "Not given",
    instagram: data.get("instagram") || "Not given",
    car: data.get("car") || "Not given",
    shoot_type: data.get("type"),
    preferred_date: data.get("date") || "Not given",
    location: chosenLocation(data) || "Not given",
    heard_about: data.get("source") || "Not given",
    add_ons: data.getAll("addons").join(", ") || "None",
    details: data.get("message") || "None",
    _subject: subject,
    _template: "table",
    _replyto: data.get("email"),
  };
  // The same answers, for SOP Studio's client records (stored encrypted until Studio collects them).
  const booking = {
    name: data.get("name"), email: data.get("email"), phone: data.get("phone"), instagram: data.get("instagram"),
    car: data.get("car"), type: data.get("type"), addons: data.getAll("addons"), date: data.get("date"),
    location: chosenLocation(data), source: data.get("source"), message: data.get("message"),
  };

  submitBtn.disabled = true;
  submitBtn.textContent = form.dataset.sending;
  setStatus("pending", "");

  const emailed = fetch(FORM_ENDPOINT, {
    method: "POST",
    // FormSubmit treats each referring page address as a separate form needing activation.
    // Sending only the site origin keeps one activation valid for every page, query string or hash.
    referrerPolicy: "origin",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  }).then(async (res) => {
    const result = await res.json().catch(() => ({}));
    if (!res.ok || String(result.success) === "false") throw new Error(result.message || res.statusText);
  });
  const recorded = fetch("/api/booking", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(booking),
  }).then((res) => { if (!res.ok) throw new Error(res.statusText); });

  try {
    // The request has reached me if either the email or the client-records copy got through.
    await Promise.any([emailed, recorded]);
    form.reset();
    statusEl.className = "form-status is-success";
    statusEl.textContent = form.dataset.success;
  } catch (err) {
    const body = Object.entries(payload)
      .filter(([k]) => !k.startsWith("_"))
      .map(([k, v]) => `${k.replace("_", " ")}: ${v}`)
      .join("\n");
    const mailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    statusEl.className = "form-status is-error";
    statusEl.textContent = form.dataset.error + " ";
    const link = document.createElement("a");
    link.href = mailto;
    link.textContent = form.dataset.errorLink;
    statusEl.append(link);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = submitBtn.dataset.label;
  }
});
}

// ---------- Reveal sections on scroll ----------
const revealTargets = document.querySelectorAll(".section-head, .gallery, .service, .process li, .about-photo, .about-text, .contact-info, .contact-form, .package, .addon, .notes, .location, .utm-form");
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -12% 0px" }); // starts as soon as the top comes into view, however tall the element is
  revealTargets.forEach((el) => {
    el.classList.add("reveal");
    io.observe(el);
  });
}

// ---------- Location cards: one sideways-scrolling row with arrow buttons ----------
document.querySelectorAll(".locations-scroller").forEach((wrap) => {
  const row = wrap.querySelector(".locations, .reel");
  const prev = wrap.querySelector(".locations-arrow.prev");
  const next = wrap.querySelector(".locations-arrow.next");
  const step = () => (row.firstElementChild?.offsetWidth || row.clientWidth) + (parseFloat(getComputedStyle(row).columnGap) || 16);
  const update = () => {
    prev.hidden = row.scrollLeft <= 4;
    next.hidden = row.scrollLeft + row.clientWidth >= row.scrollWidth - 4;
  };
  prev.addEventListener("click", () => row.scrollBy({ left: -step() }));
  next.addEventListener("click", () => row.scrollBy({ left: step() }));
  row.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
});

// ---------- Location photo switcher ----------
document.querySelectorAll(".location-media").forEach((media) => {
  const main = media.querySelector(".location-photo");
  const season = media.querySelector(".location-season");
  const credit = media.querySelector(".location-credit");
  const place = media.closest(".location").querySelector("h3")?.textContent || "";
  const press = (on) => media.querySelectorAll(".location-thumb").forEach((t) => t.setAttribute("aria-pressed", String(t === on)));
  press(media.querySelector(".location-thumb.is-active"));
  media.querySelectorAll(".location-thumb").forEach((thumb) => {
    thumb.addEventListener("click", () => {
      media.querySelectorAll(".location-thumb").forEach((t) => t.classList.toggle("is-active", t === thumb));
      main.style.setProperty("--img", `url('${thumb.dataset.img}')`);
      main.setAttribute("aria-label", [place, thumb.dataset.label].filter(Boolean).join(", "));
      press(thumb);
      season.textContent = thumb.dataset.label || "";
      credit.textContent = thumb.dataset.credit || "";
      credit.hidden = !thumb.dataset.credit;
      if (thumb.dataset.creditLink) credit.href = thumb.dataset.creditLink; else credit.removeAttribute("href");
    });
  });
});

// ---------- UTMedia application form (emailed via FormSubmit, like bookings) ----------
const utmForm = document.getElementById("utm-form");
if (utmForm) {
  const btn = utmForm.querySelector('button[type="submit"]');
  const status = utmForm.querySelector(".form-status");
  utmForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(utmForm);
    if (data.get("_honey")) return; // filled in by spam bots only
    const ds = utmForm.dataset;
    const name = (data.get("name") || "").trim();
    const payload = {
      name,
      social_handles: (data.get("socials") || "").trim(),
      why_they_want_to_join: (data.get("why") || "").trim(),
      _subject: `${ds.subject}: ${name}`,
      _template: "table",
    };
    btn.disabled = true;
    btn.textContent = ds.sending;
    status.className = "form-status";
    status.textContent = "";
    try {
      const res = await fetch(formsubmitUrl(utmForm), {
        method: "POST",
        referrerPolicy: "origin", // one FormSubmit activation covers every page
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || String(result.success) === "false") throw new Error(result.message || res.statusText);
      utmForm.reset();
      status.className = "form-status is-success";
      status.textContent = ds.success;
    } catch (err) {
      const body = `Name: ${payload.name}\nSocial handles: ${payload.social_handles}\n\nWhy I want to join:\n${payload.why_they_want_to_join}`;
      status.className = "form-status is-error";
      status.textContent = ds.error + " ";
      const link = document.createElement("a");
      link.href = `mailto:${unflip(ds.emailR)}?subject=${encodeURIComponent(payload._subject)}&body=${encodeURIComponent(body)}`;
      link.textContent = ds.errorLink;
      status.append(link);
    } finally {
      btn.disabled = false;
      btn.textContent = btn.dataset.label;
    }
  });
}

// ---------- "Suggest your own location" card (emailed via FormSubmit, like bookings) ----------
const suggestForm = document.getElementById("suggest-form");
if (suggestForm) {
  const btn = suggestForm.querySelector('button[type="submit"]');
  const status = suggestForm.querySelector(".form-status");
  suggestForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(suggestForm);
    if (data.get("_honey")) return; // filled in by spam bots only
    const ds = suggestForm.dataset;
    const loc = (data.get("location") || "").trim();
    const payload = {
      location: loc,
      details: (data.get("why") || "").trim() || "None",
      suggested_by: (data.get("from") || "").trim() || "Not given",
      _subject: `${ds.subject}: ${loc}`,
      _template: "table",
    };
    btn.disabled = true;
    btn.textContent = ds.sending;
    status.className = "form-status";
    status.textContent = "";
    try {
      const res = await fetch(formsubmitUrl(suggestForm), {
        method: "POST",
        referrerPolicy: "origin", // one FormSubmit activation covers every page
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || String(result.success) === "false") throw new Error(result.message || res.statusText);
      suggestForm.reset();
      status.className = "form-status is-success";
      status.textContent = ds.success;
    } catch (err) {
      const body = `Location: ${payload.location}
Details: ${payload.details}
Suggested by: ${payload.suggested_by}`;
      status.className = "form-status is-error";
      status.textContent = ds.error + " ";
      const link = document.createElement("a");
      link.href = `mailto:${unflip(ds.emailR)}?subject=${encodeURIComponent(payload._subject)}&body=${encodeURIComponent(body)}`;
      link.textContent = ds.errorLink;
      status.append(link);
    } finally {
      btn.disabled = false;
      btn.textContent = btn.dataset.label;
    }
  });
}

// ---------- Client gallery box (home page): paste a gallery link, go to /g/<code>/ ----------
const galleryOpen = document.querySelector("[data-gallery-open]");
if (galleryOpen) {
  const input = galleryOpen.querySelector("input");
  const error = galleryOpen.querySelector(".gallery-open-error");
  galleryOpen.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = input.value.trim();
    // Accepts the full link (with or without https://, www.) or just the code at the end.
    let code = (raw.match(/\/g\/([^/?#\s]+)/) || [])[1] || (/^[\w-]+$/.test(raw) ? raw : "");
    try { code = decodeURIComponent(code); } catch (_) {}
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,80}$/.test(code)) {
      error.textContent = galleryOpen.dataset.error;
      error.hidden = false;
      input.focus();
      return;
    }
    location.href = `/g/${encodeURIComponent(code)}/`;
  });
  input.addEventListener("input", () => { error.hidden = true; });
}
