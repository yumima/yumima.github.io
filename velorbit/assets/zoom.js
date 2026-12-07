// finterm's viewer (finterm/assets/zoom.js), and a link ending in #<a link's data-shot> (the README's)
// opens that screen at once.
// Click a screenshot on the home page to see it large: fitted to the window,
// a click on it for its actual size (scroll or arrow keys to pan), Esc or × to
// close, ←/→ for the other screens. Without scripts the link opens the image itself.
(function () {
  var links = Array.prototype.slice.call(document.querySelectorAll("a.zoom"));
  if (!links.length || typeof HTMLDialogElement !== "function") return;

  var box = document.createElement("dialog");
  box.className = "zoom";
  box.setAttribute("aria-label", "Screenshot");
  box.innerHTML =
    '<div class="zoom-stage"><img alt=""></div>' +
    '<button type="button" class="zoom-close" aria-label="Close">×</button>' +
    '<div class="zoom-bar"><button type="button" class="zoom-prev" aria-label="Previous">‹</button>' +
    '<span class="zoom-said"></span><button type="button" class="zoom-next" aria-label="Next">›</button></div>';
  document.body.appendChild(box);
  var stage = box.querySelector(".zoom-stage"), img = box.querySelector("img"), said = box.querySelector(".zoom-said");
  var prev = box.querySelector(".zoom-prev"), next = box.querySelector(".zoom-next");
  if (links.length < 2) prev.hidden = next.hidden = true;
  var at = 0, downOnStage = false;

  function fitted() { // shown smaller than its actual size, so a click can enlarge it
    return img.complete && img.naturalWidth > 0 &&
      (img.clientWidth < img.naturalWidth || img.clientHeight < img.naturalHeight);
  }
  function mark() { box.classList.toggle("fits", !box.classList.contains("full") && fitted()); }

  function show(i) {
    at = (i + links.length) % links.length;
    var link = links[at], thumb = link.querySelector("img"), cap = link.parentNode.querySelector("figcaption");
    box.classList.remove("full", "fits");
    img.style.visibility = "hidden"; // not the last screen under the new caption while this one loads
    img.removeAttribute("src");
    img.src = link.href;
    img.alt = thumb ? thumb.alt : "";
    said.textContent = (cap ? cap.textContent + " · " : "") + (at + 1) + " / " + links.length;
  }
  function step(d) { if (links.length > 1) show(at + d); }
  img.addEventListener("load", function () { img.style.visibility = ""; mark(); });
  window.addEventListener("resize", function () { if (box.open) mark(); });

  links.forEach(function (link, i) {
    link.addEventListener("click", function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return; // new tab, download: as asked
      e.preventDefault();
      show(i);
      document.documentElement.style.overflow = "hidden"; // the page stays put behind the viewer
      box.showModal();
    });
  });

  img.addEventListener("click", function (e) {
    e.stopPropagation();
    if (!box.classList.contains("full") && !fitted()) return; // already at its actual size
    var rect = img.getBoundingClientRect(), fx = (e.clientX - rect.left) / rect.width, fy = (e.clientY - rect.top) / rect.height;
    box.classList.toggle("full");
    if (box.classList.contains("full")) { // keep the clicked spot in view
      stage.scrollLeft = fx * img.naturalWidth - stage.clientWidth / 2;
      stage.scrollTop = fy * img.naturalHeight - stage.clientHeight / 2;
    }
    mark();
  });
  // Closes on a click on the margin, not on a drag or a scrollbar press that ends there.
  stage.addEventListener("pointerdown", function (e) { downOnStage = e.target === stage && !box.classList.contains("full"); });
  stage.addEventListener("click", function (e) { if (e.target === stage && downOnStage) box.close(); downOnStage = false; });
  box.querySelector(".zoom-close").addEventListener("click", function () { box.close(); });
  prev.addEventListener("click", function () { step(-1); });
  next.addEventListener("click", function () { step(1); });
  box.addEventListener("keydown", function (e) {
    if (box.classList.contains("full")) return; // at actual size the arrows pan
    if (e.key === "ArrowLeft") { step(-1); e.preventDefault(); }
    else if (e.key === "ArrowRight") { step(1); e.preventDefault(); }
  });
  // Opened from a link to one screen (the README's pictures link here so).
  var opened = "";
  function fromHash() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    for (var i = 0; i < links.length; i++) {
      if (links[i].dataset.shot === id) {
        opened = location.hash;
        show(i);
        document.documentElement.style.overflow = "hidden";
        if (!box.open) box.showModal();
        return;
      }
    }
  }
  fromHash();
  window.addEventListener("hashchange", fromHash);
  box.addEventListener("close", function () {
    // The same link opens it again; a newer one, followed meanwhile, stays.
    if (opened && location.hash === opened) history.replaceState(null, "", location.pathname + location.search);
    opened = "";
    document.documentElement.style.overflow = "";
    links[at].focus({ preventScroll: true });
  });
})();
