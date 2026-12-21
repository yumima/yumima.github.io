// The download map of the landing page: a bubble on each country, its area the
// downloads of the ticked projects, asked for again every few seconds while the page is in view.
(function () {
  var base = window.downloadCounter, box = document.getElementById("downloads");
  if (!base || !box) return;
  var PROJECTS = ["finterm", "hearth", "velorbit"], EVERY = 10000, LARGEST = 30, SMALLEST = 3.5; // radii, in the map's units
  var holder = box.querySelector(".map"), tip = box.querySelector(".tip"), total = box.querySelector(".total"), rows = box.querySelector("tbody"), note = box.querySelector(".note");
  var ticks = [].slice.call(box.querySelectorAll("input[type=checkbox]"));
  var data = null, before = null, timer = 0, names, at = null, places = {}, bubbles;
  try { names = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) {}

  function name(code) {
    if (code === "XX") return "Unknown";
    if (code === "T1") return "Tor";
    try { return (names && names.of(code)) || code; } catch (e) { return code; }
  }
  function number(n) { return n.toLocaleString("en"); }
  function on() { return ticks.filter(function (t) { return t.checked; }).map(function (t) { return t.value; }); }
  function sums(projects) {
    var out = {};
    if (data) projects.forEach(function (p) {
      var by = data.counts[p] || {};
      Object.keys(by).forEach(function (c) { out[c] = (out[c] || 0) + by[c]; });
    });
    return out;
  }
  function make(tag) { return document.createElementNS("http://www.w3.org/2000/svg", tag); }
  // The middle of a country: of its largest piece of land. (The smallest ones are a circle in the file.)
  function middle(shape) {
    if (shape.localName === "circle") return [+shape.getAttribute("cx"), +shape.getAttribute("cy")];
    var most = 0, place = null;
    shape.getAttribute("d").split("M").slice(1).forEach(function (piece) {
      var p = piece.match(/-?[\d.]+/g).map(Number), area = 0, x = 0, y = 0;
      for (var i = 0; i < p.length; i += 2) {
        var u = p[(i + 2) % p.length], v = p[(i + 3) % p.length], cross = p[i] * v - u * p[i + 1];
        area += cross; x += (p[i] + u) * cross; y += (p[i + 1] + v) * cross;
      }
      if (Math.abs(area) > most) { most = Math.abs(area); place = [x / (3 * area), y / (3 * area)]; }
    });
    return place;
  }

  function draw() {
    if (!data) return;
    var projects = on(), n = sums(projects), codes = Object.keys(n).sort(function (a, b) { return n[b] - n[a] || (name(a) < name(b) ? -1 : 1); });
    var all = codes.reduce(function (s, c) { return s + n[c]; }, 0);
    var most = codes.reduce(function (m, c) { return places[c] ? Math.max(m, n[c]) : m; }, 0);
    bubbles.replaceChildren.apply(bubbles, codes.filter(function (c) { return places[c] && n[c]; }).map(function (c) { // the largest first: under the others
      var g = make("g"), circle = g.appendChild(make("circle")), r = Math.max(SMALLEST, LARGEST * Math.sqrt(n[c] / most));
      g.dataset.c = c;
      g.setAttribute("transform", "translate(" + places[c] + ")");
      circle.setAttribute("r", r);
      if (r > 4 * number(n[c]).length) g.appendChild(make("text")).textContent = number(n[c]);
      if (before && n[c] > (before[c] || 0) && before.of === projects.join()) g.setAttribute("class", "new");
      return g;
    }));
    before = Object.assign({}, n, { of: projects.join() });
    var where = codes.filter(function (c) { return c !== "XX" && c !== "T1"; }).length;
    var word = document.createElement("span"); // left out where there is no room for it
    word.textContent = all === 1 ? " download" : " downloads";
    if (projects.length) total.replaceChildren(number(all), word, " from " + number(where) + (where === 1 ? " country" : " countries"));
    else total.textContent = "None ticked";
    rows.replaceChildren.apply(rows, codes.map(function (c) {
      var tr = document.createElement("tr");
      [name(c)].concat(PROJECTS.map(function (p) {
        return projects.indexOf(p) < 0 ? "–" : number((data.counts[p] || {})[c] || 0);
      }), number(n[c])).forEach(function (text, i) {
        var cell = document.createElement(i ? "td" : "th");
        if (!i) cell.scope = "row";
        cell.textContent = text;
        tr.append(cell);
      });
      return tr;
    }));
    if (at) show(at.shape, at.x, at.y);
  }

  function show(shape, x, y) {
    var c = shape.dataset.c, projects = on(), n = sums(projects)[c] || 0, head = document.createElement("b");
    at = { shape: shape, x: x, y: y };
    head.textContent = name(c) + ": " + number(n);
    tip.replaceChildren(head);
    if (n && projects.length > 1) projects.forEach(function (p) {
      var line = document.createElement("span");
      line.textContent = p + " " + number((data.counts[p] || {})[c] || 0);
      tip.append(line);
    });
    tip.hidden = false;
    var r = holder.getBoundingClientRect();
    tip.style.left = Math.max(0, Math.min(x - r.left + 12, r.width - tip.offsetWidth)) + "px";
    tip.style.top = Math.max(0, y - r.top - tip.offsetHeight - 10) + "px";
  }
  function hide() { tip.hidden = true; at = null; }
  holder.addEventListener("pointermove", function (e) {
    var shape = data && e.target.closest("[data-c]");
    if (shape) show(shape, e.clientX, e.clientY); else hide();
  });
  holder.addEventListener("pointerdown", function (e) {
    var shape = data && e.target.closest("[data-c]");
    if (shape) show(shape, e.clientX, e.clientY);
  });
  holder.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch") hide(); });
  ticks.forEach(function (t) { t.addEventListener("change", draw); });

  function ask() {
    clearTimeout(timer);
    if (document.hidden) return; // asked again when it is looked at
    fetch(base + "/counts", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw r.status; return r.json(); })
      .then(function (d) {
        data = d;
        note.textContent = "";
        draw();
      })
      .catch(function () { note.textContent = data ? "The counter does not answer: this is what it said last." : "The counter does not answer right now."; })
      .then(function () { clearTimeout(timer); timer = setTimeout(ask, EVERY); });
  }
  fetch("world.svg").then(function (r) { if (!r.ok) throw r.status; return r.text(); }).then(function (svg) {
    holder.insertAdjacentHTML("afterbegin", svg); // this site's own file
    holder.querySelectorAll("[data-c]").forEach(function (shape) { places[shape.dataset.c] = middle(shape); });
    bubbles = holder.querySelector("svg").appendChild(make("g"));
    box.hidden = false;
    document.addEventListener("visibilitychange", ask);
    ask();
  }).catch(function () {});
})();
