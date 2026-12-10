/* =====================================================================
   LUNA — PAGE LOGIC
   You normally don't need to edit this file.
   All words, prices, products, photos, reviews and contact details live
   in the /content folder (edited by Luna in Pages CMS, or by hand).
   ===================================================================== */
(function () {
  "use strict";

  /* Categories are fixed here; their PRICES live in content/shop.json.
     To add a new category, add it here AND in .pages.yml (product "category" options). */
  const CATEGORIES = [
    { id: "keychains", label: "Keychains",    tag: "Keychain" },
    { id: "charms",    label: "Phone charms", tag: "Phone charm" },
    { id: "bags",      label: "Bag charms",   tag: "Bag charm" },
    { id: "canvas",    label: "Canvas art",   tag: "Canvas" },
  ];
  // Categories shown in their own row instead of the charm grid
  const OWN_ROW = ["canvas"];
  const inGrid = (p) => !OWN_ROW.includes(p.category);

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const hearts = (html) => html.replace(/♡/g, '<span aria-hidden="true">♡</span>'); // shown, not read aloud
  const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
  const hasValue = (v) => v !== null && v !== undefined && String(v).trim() !== "";
  // Image paths may come from the editor with a leading "/" — make them relative so the site works in any folder
  const imgPath = (p) => String(p || "").replace(/^\/+/, "");

  /* ---------- Load content ---------- */
  const files = ["page", "shop", "reviews", "faq", "contact"];
  Promise.all(files.map((f) => fetch(`content/${f}.json`, { cache: "no-cache" }).then((r) => {
    if (!r.ok) throw new Error(`content/${f}.json (${r.status})`);
    return r.json();
  })))
    .then(([page, shop, reviews, faq, contact]) => render({ page, shop, reviews, faq, contact }))
    .catch((err) => {
      console.error("Couldn't load site content:", err.message,
        "\n→ If you opened index.html by double-clicking, use Live Server instead (see README).",
        "\n→ Otherwise check that file for a typo (a missing comma or quote).");
      $("#products").innerHTML = '<p class="load-note">The shop couldn’t load. Please refresh the page.</p>';
    });

  function render({ page, shop, reviews, faq, contact }) {
    renderText(page || {});
    wireContact(contact || {});
    renderShop(shop || {}, page || {});
    // Lists may be stored as a bare array or wrapped in an object (the editor's format)
    renderReviews(Array.isArray(reviews) ? reviews : (reviews && reviews.reviews) || []);
    renderFaq(Array.isArray(faq) ? faq : (faq && faq.questions) || []);
    wireContactLinks(document);
  }

  /* ---------- Page text and photos ---------- */
  function renderText(page) {
    document.querySelectorAll("[data-text]").forEach((el) => {
      const v = page[el.dataset.text];
      if (hasValue(v)) el.innerHTML = hearts(esc(v));
    });

    // Headline with one highlighted word (e.g. "moonlit")
    const h1 = $("[data-hero-title]");
    if (h1 && hasValue(page.hero_title)) {
      let html = esc(page.hero_title);
      const hi = hasValue(page.hero_highlight) ? esc(page.hero_highlight) : "";
      if (hi && html.includes(hi)) html = html.replace(hi, `<em>${hi}</em>`);
      h1.innerHTML = hearts(html);
    }

    // Paragraph text: a blank line between paragraphs starts a new one
    document.querySelectorAll("[data-paras]").forEach((el) => {
      const v = page[el.dataset.paras];
      if (!hasValue(v)) return;
      el.innerHTML = String(v).split(/\n\s*\n/).map((p) => `<p>${hearts(esc(p.trim()))}</p>`).join("");
    });

    // Trust row
    (page.trust || []).slice(0, 3).forEach((t, i) => {
      const el = document.querySelector(`[data-trust="${i}"]`);
      if (el && hasValue(t)) el.innerHTML = hearts(esc(t));
    });

    // Custom order steps
    if ($("#custom-steps") && Array.isArray(page.custom_steps) && page.custom_steps.length) {
      $("#custom-steps").innerHTML = page.custom_steps
        .filter(hasValue)
        .map((s, i) => `<li><span class="num">${i + 1}</span><span>${hearts(esc(s))}</span></li>`)
        .join("");
    }

    // Photos
    const setImg = (sel, path, alt) => { const img = $(sel); if (img && hasValue(path)) { img.src = imgPath(path); if (alt !== undefined) img.alt = alt; } };
    // Hero frames: a list of canvas photos that shuffle (falls back to the old two-photo fields)
    const heroList = (Array.isArray(page.hero_photos) ? page.hero_photos : [page.hero_photo_1, page.hero_photo_2]).filter(hasValue).map(imgPath);
    startHeroShuffle(heroList);
    setImg("#about-photo", page.about_photo, "Luna Arts and Crafts logo");
    setImg("#collection-photo", page.collection_photo);
    if ((page.show_collection === false || page.show_collection === "false") && $("#collection")) $("#collection").hidden = true;
  }

  /* ---------- Hero: the two framed canvases shuffle through her paintings ---------- */
  let heroVisible = true;
  function startHeroShuffle(photos) {
    const frames = [...document.querySelectorAll(".stage .frame")];
    if (!frames.length || !photos.length) return;
    frames.forEach((f, i) => { const img = f.querySelector("img"); if (img) img.src = photos[i % photos.length]; });
    if (photos.length <= frames.length || reduceMotion) return; // nothing to shuffle, or the visitor prefers stillness
    photos.forEach((src) => { const pre = new Image(); pre.src = src; }); // preload so swaps never flash
    let next = frames.length, turn = 0;
    setInterval(() => {
      if (document.hidden || !heroVisible) return;
      swapFrame(frames[turn % frames.length], photos[next % photos.length]);
      next++; turn++;
    }, 3400);
  }
  function swapFrame(frame, src) {
    const old = frame.querySelectorAll("img");
    const img = new Image();
    img.alt = ""; img.className = "incoming"; img.src = src;
    (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => {
      frame.appendChild(img);
      requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add("in")));
      // a small "picked up and set down" nudge, like swapping a painting on a shelf
      frame.animate([{ scale: "1", translate: "0 0" }, { scale: "0.95", translate: "0 -6px" }, { scale: "1", translate: "0 0" }],
        { duration: 650, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
      setTimeout(() => old.forEach((o) => o.remove()), 700);
    });
  }

  /* ---------- Contact links ---------- */
  let phone = "", insta = "";
  function wireContact(contact) {
    phone = String(contact.whatsapp || "").replace(/\D/g, "");
    if (phone.length === 10) phone = "91" + phone; // a plain Indian mobile number → add the country code
    insta = String(contact.instagram || "").replace(/^@/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/\/.*$/, "").trim();
  }
  const links = {
    whatsapp: (el) => (phone ? `https://wa.me/${phone}?text=${encodeURIComponent(el.dataset.message || "Hi Luna!")}` : ""),
    instagram: () => (insta ? `https://instagram.com/${insta}` : ""),
    "instagram-dm": () => (insta ? `https://ig.me/m/${insta}` : ""),
  };
  function wireContactLinks(root) {
    root.querySelectorAll("[data-link]").forEach((el) => {
      if (el.dataset.wired) return;
      el.dataset.wired = "1";
      const href = (links[el.dataset.link] || (() => ""))(el);
      if (href) {
        el.href = href;
      } else {
        el.href = "#";
        el.removeAttribute("target");
        el.addEventListener("click", (e) => { e.preventDefault(); toast("Ordering opens soon ♡ Check back in a little while."); });
      }
    });
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(text) {
    const t = $("#toast");
    t.innerHTML = hearts(esc(text));
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  /* ---------- Shop ---------- */
  let currentFilter = "all";
  let products = [];
  let prices = {};
  let pricePrefix = ""; // e.g. "from" → "from ₹90". Set in content/page.json (price_prefix); empty = just "₹90"
  const catById = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
  const priceOf = (p) => (hasValue(p.price) ? Number(p.price) : hasValue(prices[p.category]) ? Number(prices[p.category]) : null);
  const isOn = (v) => v === true || v === "true";
  // Price label: "from ₹90" (prefix small and lighter)
  const priceHtml = (n) => `${pricePrefix ? `<small class="from">${esc(pricePrefix)}</small> ` : ""}${rupees(n)}`;
  const priceWords = (n) => `${pricePrefix ? pricePrefix + " " : ""}${rupees(n)}`;

  function renderShop(shop, page) {
    prices = shop.prices || {};
    pricePrefix = hasValue(page.price_prefix) ? String(page.price_prefix).trim() : "";
    products = (shop.products || []).filter((p) => hasValue(p.name) && hasValue(p.image));

    // Price tiles in the hero, for categories that have a price
    const tiles = $("#price-tiles"); if (tiles) tiles.innerHTML = CATEGORIES
      .filter((c) => hasValue(prices[c.id]))
      .slice(0, 3)
      .map((c) => `<div class="price-tile"><b>${priceHtml(prices[c.id])}</b><small>${esc(c.label)}</small></div>`)
      .join("");

    renderFilters();
    renderProducts();
    renderCouples();
    renderCanvasRow();
  }

  /* ---------- For two (couples) ---------- */
  function renderCouples() {
    const list = products.filter((p) => isOn(p.couple));
    const section = $("#for-two");
    section.hidden = !list.length;
    if (!list.length) return;
    $("#two-list").innerHTML = list.map((p) => {
      const price = priceOf(p);
      const hasPrice = price != null && !Number.isNaN(price);
      const message = hasPrice
        ? `Hi Luna! I would love the ${p.name} (${priceWords(price)}) as a pair. Could you make it for us?`
        : `Hi Luna! I love the ${p.name} for the two of us. Could you tell me the price?`;
      return `
        <article class="two-card">
          <div class="two-photo">
            <img src="${esc(imgPath(p.image))}" alt="${esc(hasValue(p.alt) ? p.alt : p.name)}" loading="lazy" width="1000" height="1000">
            <span class="pair"><svg width="36" height="22" viewBox="0 0 36 22" aria-hidden="true"><path d="M11 19.5S2.5 14.2 2.5 8.2A4.8 4.8 0 0 1 11 5.3a4.8 4.8 0 0 1 8.5 2.9c0 6-8.5 11.3-8.5 11.3Z" fill="#93AFD0"/><path class="h2" d="M24.5 19.5S16 14.2 16 8.2A4.8 4.8 0 0 1 24.5 5.3 4.8 4.8 0 0 1 33 8.2c0 6-8.5 11.3-8.5 11.3Z" fill="none" stroke="#132345" stroke-width="2.2" stroke-linejoin="round"/></svg>For two</span>
          </div>
          <div class="two-body">
            <h3>${hearts(esc(p.name))}</h3>
            ${hasValue(p.description) ? `<p>${hearts(esc(p.description))}</p>` : ""}
            <div class="two-foot">
              ${hasPrice ? `<b>${priceHtml(price)}</b>` : `<b class="ask-price">On request</b>`}
              <a class="ask press" data-link="instagram-dm" data-message="${esc(message)}" href="#" target="_blank" rel="noopener"><svg width="16" height="16" aria-hidden="true"><use href="#i-insta"/></svg><span>Order<span class="ask-long"> on Instagram</span></span></a>
            </div>
          </div>
        </article>`;
    }).join("");
    wireContactLinks($("#two-list"));
  }

  function renderFilters() {
    const used = CATEGORIES.filter((c) => !OWN_ROW.includes(c.id) && products.some((p) => p.category === c.id));
    $("#filters").innerHTML = [{ id: "all", label: "All" }, ...used]
      .map((t) => `<button type="button" class="chip press" data-filter="${esc(t.id)}" aria-pressed="${t.id === currentFilter}">${esc(t.label)}</button>`)
      .join("");
  }

  function productCard(p) {
    const price = priceOf(p);
    const hasPrice = price != null && !Number.isNaN(price);
    const hangs = p.hanging === true || p.hanging === "true";
    const tag = catById[p.category]?.tag || "";
    const message = hasPrice
      ? `Hi Luna! I would love a ${p.name} (${priceWords(price)}). Could you make one for me?`
      : `Hi Luna! I love the ${p.name}. Could you tell me the price?`;
    return `
      <article class="card">
        ${hangs ? '<span class="ring" aria-hidden="true"></span>' : ""}
        <div class="ph"${hangs ? " data-swing" : ""}>
          <div class="card-swing${hangs ? " hangs" : ""}">
            <img class="card-img" src="${esc(imgPath(p.image))}" alt="${esc(hasValue(p.alt) ? p.alt : p.name)}" loading="lazy" width="1000" height="1000">
          </div>
        </div>
        ${tag && inGrid(p) ? `<p class="cat">${esc(tag)}</p>` : ""}
        <h3>${hearts(esc(p.name))}</h3>
        ${hasValue(p.description) ? `<p>${hearts(esc(p.description))}</p>` : ""}
        <div class="meta">
          ${hasPrice ? `<b>${priceHtml(price)}</b>` : `<b class="ask-price">On request</b>`}
          <span>Made to order</span>
        </div>
        <a class="ask press" data-link="instagram-dm" data-message="${esc(message)}" href="#" target="_blank" rel="noopener"><svg width="16" height="16" aria-hidden="true"><use href="#i-insta"/></svg><span>Order<span class="ask-long"> on Instagram</span></span></a>
      </article>`;
  }

  /* Phones show the first few pieces, then a "Show all" button (CSS hides extras only under 640px) */
  const PHONE_PREVIEW = 6;
  let shopExpanded = false;
  function renderProducts() {
    const list = products.filter((p) => inGrid(p) && (currentFilter === "all" || p.category === currentFilter));
    const grid = $("#products");
    grid.innerHTML = list.map(productCard).join("");
    wireContactLinks(grid);
    const collapse = !shopExpanded && list.length > PHONE_PREVIEW;
    grid.classList.toggle("is-collapsed", collapse);
    const more = $("#shop-more");
    if (more) {
      more.hidden = !collapse;
      more.querySelector("span").textContent = `Show all ${list.length} pieces`;
    }
  }
  if ($("#shop-more")) $("#shop-more").addEventListener("click", () => {
    shopExpanded = true;
    $("#products").classList.remove("is-collapsed");
    $("#shop-more").hidden = true;
    const next = $("#products").children[PHONE_PREVIEW]; // move focus to the first newly shown piece
    if (next) { const a = next.querySelector("a"); if (a) a.focus({ preventScroll: true }); }
  });

  /* ---------- Canvas art: its own row ---------- */
  function renderCanvasRow() {
    const list = products.filter((p) => p.category === "canvas" && !isOn(p.couple));
    $("#canvas").hidden = !list.length;
    $("#canvas-list").innerHTML = list.map(productCard).join("");
    wireContactLinks($("#canvas-list"));
  }

  $("#filters").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-filter]");
    if (!btn || btn.dataset.filter === currentFilter) return;
    currentFilter = btn.dataset.filter;
    $("#filters").querySelectorAll("[data-filter]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.filter === currentFilter)));
    renderProducts(); // instant on purpose: filtering is frequent, so no animation
  });

  /* ---------- Swinging charms ---------- */
  function swing(el) {
    if (reduceMotion || !el.animate) return;
    if (el.getAnimations().some((a) => a.playState === "running")) return; // don't restart mid-swing
    el.animate(
      [
        { transform: "rotate(0deg)" }, { transform: "rotate(3.5deg)" }, { transform: "rotate(-2.6deg)" },
        { transform: "rotate(1.4deg)" }, { transform: "rotate(-0.6deg)" }, { transform: "rotate(0deg)" },
      ],
      { duration: 1300, easing: "ease-in-out" }
    );
  }
  $("#products").addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    const tile = e.target.closest("[data-swing]");
    if (tile && !tile.contains(e.relatedTarget)) swing(tile.firstElementChild);
  });
  $("#products").addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    const tile = e.target.closest("[data-swing]");
    if (tile) swing(tile.firstElementChild);
  });

  // Pause the hero's swaying charms while they're off screen
  const stage = $("#stage");
  if (stage && "IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      stage.classList.toggle("is-paused", !entry.isIntersecting);
    }).observe(stage);
  }

  /* ---------- Phones: order bar that stays at the bottom ----------
     Hidden while Hi there (with its own order button) or the footer is on screen,
     and while the shop's "Show all" button is near the bottom so it never covers it. */
  const bar = $("#sticky-order");
  if (bar && "IntersectionObserver" in window) {
    const seen = new Map();
    const update = () => {
      const off = [...seen.values()].some(Boolean);
      bar.classList.toggle("is-off", off);
      bar.setAttribute("aria-hidden", String(off));
      bar.tabIndex = off ? -1 : 0;
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target, e.isIntersecting));
      update();
    }, { rootMargin: "0px 0px -40px 0px" });
    ["#about", ".footer", "#shop-more"].forEach((sel) => { const el = $(sel); if (el) io.observe(el); });
  }

  /* ---------- Tap a photo to see it bigger ---------- */
  const lb = $("#lightbox");
  let lbReturn = null;
  function openPhoto(img) {
    const card = img.closest(".card, .two-card, .review");
    const name = card && card.querySelector("h3, blockquote");
    $("#lb-img").src = img.currentSrc || img.src;
    $("#lb-img").alt = img.alt || "";
    $("#lb-cap").textContent = name ? name.textContent.trim() : "";
    lbReturn = document.activeElement;
    lb.hidden = false;
    document.documentElement.classList.add("lb-open");
    requestAnimationFrame(() => lb.classList.add("is-in"));
    $("#lb-close").focus();
  }
  function closePhoto() {
    if (lb.hidden) return;
    lb.classList.remove("is-in");
    document.documentElement.classList.remove("lb-open");
    lb.hidden = true;
    if (lbReturn && lbReturn.focus) lbReturn.focus({ preventScroll: true });
  }
  if (lb) {
    document.addEventListener("click", (e) => {
      const img = e.target.closest(".card-img, .two-photo img, .review img");
      if (img) openPhoto(img);
    });
    lb.addEventListener("click", (e) => { if (!e.target.closest("#lb-img")) closePhoto(); });
    document.addEventListener("keydown", (e) => {
      if (lb.hidden) return;
      if (e.key === "Escape") closePhoto();
      if (e.key === "Tab") { e.preventDefault(); $("#lb-close").focus(); } // only one control inside
    });
  }

  /* ---------- Reviews ---------- */
  function renderReviews(reviews) {
    const list = reviews.filter((r) => hasValue(r.quote));
    $("#reviews-list").innerHTML = list
      .map((r) => `
        <figure class="review">
          ${hasValue(r.image) ? `<img src="${esc(imgPath(r.image))}" alt="${esc(r.alt || "")}" loading="lazy">` : ""}
          <blockquote>“${hearts(esc(String(r.quote).replace(/^["“]|["”]$/g, "")))}”</blockquote>
          <figcaption><strong>${esc(r.name)}</strong>${hasValue(r.piece) ? ` · ${esc(r.piece)}` : ""}</figcaption>
        </figure>`)
      .join("");
    $("#reviews-list").hidden = !list.length; // the section stays, so people can always send a review
  }

  /* ---------- FAQ ---------- */
  function renderFaq(faq) {
    $("#faq-list").innerHTML = faq
      .filter((f) => hasValue(f.question))
      .map((f) => `
        <details>
          <summary><span>${hearts(esc(f.question))}</span><svg class="plus" aria-hidden="true"><use href="#i-plus"/></svg></summary>
          <p>${hearts(esc(f.answer))}</p>
        </details>`)
      .join("");
  }

  $("#year").textContent = new Date().getFullYear();
})();
