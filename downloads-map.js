// The download map of the landing page: a bubble on each country, its area the
// downloads of the ticked projects, asked for again every few seconds while the page is in view.
// The counter knows the country, but hears only of installs and clicks that tell it.
// GitHub counts every download, without a country. The two count the same downloads, so
// a project has the larger of the two figures, never their sum. Those of no known country
// (all before the counter began, and what GitHub has beyond it) are spread over the
// countries by GUESS; the counted ones are added where they came from.
(function () {
  var base = window.downloadCounter, box = document.getElementById("downloads");
  if (!base || !box) return;
  var PROJECTS = ["finterm", "hearth", "velorbit"], EVERY = 10000, LARGEST = 30, SMALLEST = 3.5; // radii, in the map's units
  var holder = box.querySelector(".map"), tip = box.querySelector(".tip"), total = box.querySelector(".total"), rows = box.querySelector("tbody"), note = box.querySelector(".note");
  var ticks = [].slice.call(box.querySelectorAll("input[type=checkbox]"));
  var GITHUB_EVERY = 300000, KEY = "downloads-github"; // GitHub answers an address 60 times an hour
  // Per cent, a rough guess and no measurement: where open-source desktop and AI tools are usually downloaded.
  var GUESS = { US: 40, CN: 12, DE: 7, IN: 6, GB: 5, CA: 4, FR: 4, JP: 3, BR: 3, KR: 2, NL: 2, RU: 2, AU: 2, SG: 2,
    ES: 1, IT: 1, PL: 1, TW: 1, SE: 1, HK: 1 };
  var answer = null, estimated = {}, github = {}, askedGitHub = 0, failed = false;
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

  function sum(by) { return Object.keys(by).reduce(function (s, c) { return s + by[c]; }, 0); }
  // n in whole downloads by the weights of the countries: the rest of the rounding to the largest remainders.
  function spread(n, weights) {
    var all = sum(weights), out = {}, left = n;
    var codes = Object.keys(weights).sort(function (a, b) {
      return n * weights[b] / all % 1 - n * weights[a] / all % 1 || weights[b] - weights[a] || (a < b ? -1 : 1);
    });
    codes.forEach(function (c) { left -= out[c] = Math.floor(n * weights[c] / all); });
    codes.slice(0, left).forEach(function (c) { out[c]++; });
    return out;
  }
  function merge() {
    if (!answer && !failed) return; // the counter is still asked
    var seen = (answer && answer.counted) || {};
    data = { counts: {} };
    estimated = {};
    PROJECTS.forEach(function (p) {
      var by = Object.assign({}, seen[p]), total = Math.max(github[p] || 0, answer ? sum(answer.counts[p] || {}) : 0);
      estimated[p] = Math.max(0, total - sum(by));
      var more = spread(estimated[p], GUESS);
      Object.keys(more).forEach(function (c) { if (more[c]) by[c] = (by[c] || 0) + more[c]; });
      data.counts[p] = by;
    });
    draw();
  }

  function draw() {
    if (!data) return;
    var projects = on(), n = sums(projects), codes = Object.keys(n).sort(function (a, b) { return n[b] - n[a] || (name(a) < name(b) ? -1 : 1); });
    var all = codes.reduce(function (s, c) { return s + n[c]; }, 0);
    var guessed = projects.reduce(function (s, p) { return s + estimated[p]; }, 0);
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
    if (projects.length) total.replaceChildren(number(all), word, where ? (guessed ? " from ~" : " from ") + number(where) + (where === 1 ? " country" : " countries") : "");
    else total.textContent = "None ticked";
    note.textContent = [failed && "The counter of countries does not answer right now.",
      guessed && "The countries of " + number(guessed) + " are a rough estimate, as GitHub gives none" + (all > guessed ? "; the other " + number(all - guessed) + " were counted by country." : ".")].filter(Boolean).join(" ");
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

  // Figures only rise: GitHub can answer with an older one than it gave before.
  function raise(n) {
    PROJECTS.forEach(function (p) { if (n && typeof n[p] === "number" && n[p] > (github[p] || 0)) github[p] = n[p]; });
  }
  function releases(p, page) {
    return fetch("https://api.github.com/repos/yumima/" + p + "/releases?per_page=100&page=" + page)
      .then(function (r) { if (!r.ok) throw r.status; return r.json(); })
      .then(function (list) {
        return list.length < 100 ? list : releases(p, page + 1).then(function (more) { return list.concat(more); });
      });
  }
  // downloads.json: the figures as of the deploy, and which files count (tools/github_downloads.py).
  function askGitHub() {
    if (Date.now() - askedGitHub < GITHUB_EVERY) return;
    askedGitHub = Date.now();
    fetch("downloads.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (built) {
      var last = null, n = {};
      PROJECTS.forEach(function (p) { n[p] = built[p].total; });
      raise(n);
      try { last = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
      if (last && Date.now() - last.at < 864e5) raise(last.n);
      merge();
      if (last && Date.now() - last.at < GITHUB_EVERY) { askedGitHub = last.at; return; } // a page just reloaded
      return Promise.all(PROJECTS.map(function (p) {
        var its = built[p], files = new RegExp(its.files);
        return releases(p, 1).then(function (list) {
          var one = {};
          one[p] = its.kept;
          list.forEach(function (r) {
            if (its.kept_tags.indexOf(r.tag_name) < 0) r.assets.forEach(function (a) { if (files.test(a.name)) one[p] += a.download_count; });
          });
          raise(one);
          return true;
        }).catch(function () { return false; });
      })).then(function (all) {
        if (all.every(Boolean)) try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), n: github })); } catch (e) {}
        merge();
      });
    }).catch(function () {});
  }

  function ask() {
    clearTimeout(timer);
    if (document.hidden) return; // asked again when it is looked at
    askGitHub();
    fetch(base + "/counts", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw r.status; return r.json(); })
      .then(function (d) { answer = d; failed = false; })
      .catch(function () { failed = true; })
      .then(function () { merge(); clearTimeout(timer); timer = setTimeout(ask, EVERY); });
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
