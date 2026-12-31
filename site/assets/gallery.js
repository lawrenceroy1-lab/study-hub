// Picture gallery: one big hero picture + small tiles (15 Dec 2026).
// Same file on every site. Markup comes from Gallery.html(list):
// list = array of HTML strings, the first one is the hero.
// Tap a tile (or swipe the big picture on a phone) to change the hero.
const Gallery = (() => {
  const html = (list) => {
    list = (list || []).filter(Boolean);
    if (list.length < 2) return list[0] || "";
    const n = list.length;
    const thumbnail = (markup) => {
      const t = document.createElement('template'); t.innerHTML = markup;
      const img = t.content.querySelector('img');
      if (!img) return '';
      const tile = img.cloneNode(false); tile.alt = ''; tile.removeAttribute('id'); tile.removeAttribute('title'); tile.removeAttribute('data-learning-image'); tile.removeAttribute('data-image-url'); tile.loading = 'lazy'; tile.fetchPriority = 'low';
      return tile.outerHTML;
    };
    return `<div class="pg" data-pg><div class="pg-wrap">` +
      `<div class="pg-stage">${list.map((h, k) => `<div class="pg-slide"${k ? " hidden" : ""}>${h}</div>`).join("")}` +
      `<span class="pg-count" aria-live="polite">1 of ${n}</span></div>` +
      `<div class="pg-strip" role="group" aria-label="More pictures">${list.map((h, k) =>
        `<button type="button" class="pg-tile${k ? "" : " on"}" data-k="${k}" aria-pressed="${k ? "false" : "true"}" aria-label="Show picture ${k + 1} of ${n}">${thumbnail(h)}</button>`).join("")}</div>` +
      `</div></div>`;
  };
  function show(g, k) {
    const slides = g.querySelectorAll(".pg-slide"), tiles = g.querySelectorAll(".pg-tile");
    const n = slides.length; k = (k + n) % n;
    slides.forEach((s, j) => {
      s.hidden = j !== k;
      const pic = s.querySelector('img[data-learning-image]');
      if (pic) { pic.loading = j === k ? 'eager' : 'lazy'; pic.fetchPriority = j === k ? 'high' : 'low'; }
    });
    tiles.forEach((t, j) => { t.classList.toggle("on", j === k); t.setAttribute("aria-pressed", j === k ? "true" : "false"); });
    const c = g.querySelector(".pg-count"); if (c) c.textContent = `${k + 1} of ${n}`;
    const t = tiles[k]; if (t && t.scrollIntoView) t.scrollIntoView({ block: "nearest", inline: "nearest" });
    g.dataset.k = k;
  }
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest(".pg-tile"); if (!t) return;
    const g = t.closest("[data-pg]"); if (!g) return;
    e.preventDefault(); e.stopPropagation(); show(g, +t.dataset.k);
  }, true);
  document.addEventListener("keydown", (e) => {
    const t = e.target.closest && e.target.closest(".pg-tile"); if (!t) return;
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const g = t.closest("[data-pg]"), d = (e.key === "ArrowRight" || e.key === "ArrowDown") ? 1 : -1;
    e.preventDefault(); e.stopPropagation(); show(g, (+g.dataset.k || 0) + d);
    const nt = g.querySelector(".pg-tile.on"); if (nt) nt.focus();
  }, true);
  let sx = null, sy = null, sg = null;
  document.addEventListener("pointerdown", (e) => {
    const st = e.target.closest && e.target.closest(".pg-stage"); if (!st || e.pointerType === "mouse") return;
    sx = e.clientX; sy = e.clientY; sg = st.closest("[data-pg]");
  }, { passive: true });
  document.addEventListener("pointerup", (e) => {
    if (!sg || sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy, g = sg; sx = sy = sg = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) show(g, (+g.dataset.k || 0) + (dx < 0 ? 1 : -1));
  }, { passive: true });
  return { html, show };
})();
