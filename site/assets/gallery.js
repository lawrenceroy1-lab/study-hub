// One hero and accessible, non-interactive thumbnails. No duplicated live SVG IDs.
const Gallery = (() => {
  const thumbnail = (markup, index) => {
    const template = document.createElement("template");
    template.innerHTML = markup;
    const visual = template.content.querySelector("img, svg");
    if (!visual) return `<span aria-hidden="true">Picture ${index + 1}</span>`;
    if (visual.localName === "img") {
      const thumb = document.createElement("img");
      for (const name of ["src", "srcset", "sizes", "width", "height"]) {
        const value = visual.getAttribute(name);
        if (value !== null) thumb.setAttribute(name, value);
      }
      thumb.alt = "";
      thumb.loading = "lazy";
      thumb.decoding = "async";
      return thumb.outerHTML;
    }
    // Render an independent SVG image so IDs, labels and SVG links cannot clash
    // with the teaching diagram or add extra focus targets inside the button.
    const svg = visual.cloneNode(true);
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    svg.querySelectorAll("script, foreignObject").forEach(el => el.remove());
    for (const el of [svg, ...svg.querySelectorAll("*")]) {
      for (const a of [...el.attributes]) {
        if (/^on/i.test(a.name) || a.name === "tabindex") el.removeAttribute(a.name);
      }
    }
    const thumb = document.createElement("img");
    thumb.src = "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(new XMLSerializer().serializeToString(svg));
    thumb.alt = "";
    thumb.loading = "lazy";
    thumb.decoding = "async";
    return thumb.outerHTML;
  };
  const html = (list) => {
    list = (list || []).filter(Boolean);
    if (list.length < 2) return list[0] || "";
    const n = list.length;
    return `<div class="pg" data-pg><div class="pg-wrap">` +
      `<div class="pg-stage">${list.map((h, k) => `<div class="pg-slide"${k ? " hidden" : ""}>${h}</div>`).join("")}` +
      `<span class="pg-count" aria-live="polite">1 of ${n}</span></div>` +
      `<div class="pg-strip" role="group" aria-label="More pictures">${list.map((h, k) =>
        `<button type="button" class="pg-tile${k ? "" : " on"}" data-k="${k}" aria-pressed="${k ? "false" : "true"}" aria-label="Show picture ${k + 1} of ${n}">${thumbnail(h, k)}</button>`).join("")}</div>` +
      `</div></div>`;
  };
  function show(g, k) {
    if (!g || !g.isConnected) return;
    const slides = g.querySelectorAll(".pg-slide"), tiles = g.querySelectorAll(".pg-tile");
    const n = slides.length;
    if (!n || !Number.isInteger(k)) return;
    k = ((k % n) + n) % n;
    slides.forEach((s, j) => { s.hidden = j !== k; });
    tiles.forEach((t, j) => { t.classList.toggle("on", j === k); t.setAttribute("aria-pressed", j === k ? "true" : "false"); });
    const c = g.querySelector(".pg-count"); if (c) c.textContent = `${k + 1} of ${n}`;
    // Move only the thumbnail strip, never the whole lesson or sticky header.
    const t = tiles[k], strip = g.querySelector(".pg-strip");
    if (t && strip) {
      const a = t.getBoundingClientRect(), b = strip.getBoundingClientRect();
      if (a.left < b.left) strip.scrollLeft += a.left - b.left;
      if (a.right > b.right) strip.scrollLeft += a.right - b.right;
      if (a.top < b.top) strip.scrollTop += a.top - b.top;
      if (a.bottom > b.bottom) strip.scrollTop += a.bottom - b.bottom;
    }
    g.dataset.k = k;
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest(".pg-tile"); if (!t) return;
    const g = t.closest("[data-pg]"); if (!g) return;
    e.preventDefault(); e.stopPropagation(); show(g, +t.dataset.k);
  }, true);
  document.addEventListener("keydown", (e) => {
    const t = e.target.closest && e.target.closest(".pg-tile"); if (!t) return;
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const g = t.closest("[data-pg]"); if (!g) return;
    const d = (e.key === "ArrowRight" || e.key === "ArrowDown") ? 1 : -1;
    e.preventDefault(); e.stopPropagation();
    show(g, e.key === "Home" ? 0 : e.key === "End" ? g.querySelectorAll(".pg-slide").length - 1 : (+g.dataset.k || 0) + d);
    const nt = g.querySelector(".pg-tile.on"); if (nt) nt.focus({preventScroll:true});
  }, true);
  let gesture = null;
  document.addEventListener("pointerdown", (e) => {
    const st = e.target.closest && e.target.closest(".pg-stage");
    if (!st || e.pointerType === "mouse" || !e.isPrimary) return;
    gesture = {x:e.clientX, y:e.clientY, id:e.pointerId, gallery:st.closest("[data-pg]")};
  }, {passive:true});
  document.addEventListener("pointercancel", (e) => {
    if (gesture && e.pointerId === gesture.id) gesture = null;
  }, {passive:true});
  document.addEventListener("pointerup", (e) => {
    if (!gesture || e.pointerId !== gesture.id) return;
    const {x,y,gallery:g} = gesture; gesture = null;
    const dx = e.clientX - x, dy = e.clientY - y;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) show(g, (+g.dataset.k || 0) + (dx < 0 ? 1 : -1));
  }, {passive:true});
  return {html, show};
})();
