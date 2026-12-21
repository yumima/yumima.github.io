// The download map of the landing page: countries shaded by the downloads of the
// ticked projects, asked for again every few seconds while the page is in view.
(function () {
  var base = window.downloadCounter, box = document.getElementById("downloads");
  if (!base || !box) return;
  var PROJECTS = ["finterm", "hearth", "velorbit"], EVERY = 10000, STEPS = 5, SURE = 3; // the shade of "sure" in style.css
  var holder = box.querySelector(".map"), tip = box.querySelector(".tip"), total = box.querySelector(".total"),
      key = box.querySelector(".key"), rows = box.querySelector("tbody"), note = box.querySelector(".note");
  var ticks = [].slice.call(box.querySelectorAll("input[type=checkbox]"));
  var data = null, before = null, timer = 0, names, at = null;
  try { names = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) {}

  function name(code) {
    if (code === "XX") return "Unknown";
    if (code === "T1") return "Tor";
    try { return (names && names.of(code)) || code; } catch (e) { return code; }
  }
  function number(n) { return n.toLocaleString("en"); }
  function on() { return ticks.filter(function (t) { return t.checked; }).map(function (t) { return t.value; }); }
  function day() { return new Date(data.since + "T00:00:00Z").toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }); }
  // Of before the counting: how many is known by project, and of the countries only that they are among them.
  function start(projects) { return projects.reduce(function (s, p) { return s + ((data.start || {})[p] || 0); }, 0); }
  function confirmed(c) { return (data.confirmed || []).indexOf(c) >= 0 && on().length > 0; }
  function sums(projects) {
    var out = {};
    if (data) projects.forEach(function (p) {
      var by = data.counts[p] || {};
      Object.keys(by).forEach(function (c) { out[c] = (out[c] || 0) + by[c]; });
    });
    return out;
  }
  // Steps that grow by the same factor: a few countries have most of them.
  function limits(max) {
    if (max <= STEPS) return Array.from({ length: max }, function (_, i) { return i + 1; });
    var out = [];
    for (var i = 1; i <= STEPS; i++) out.push(Math.max(Math.round(Math.pow(max, i / STEPS)), (out[i - 2] || 0) + 1));
    return out;
  }
  // The colour of step i of `of`: spread over the ramp, the most always the strongest.
  function shade(i, of) { return of === 1 ? STEPS : 1 + Math.round(i * (STEPS - 1) / (of - 1)); }

  function draw() {
    if (!data) return;
    var projects = on(), n = sums(projects), sure = (data.confirmed || []).filter(confirmed);
    sure.forEach(function (c) { n[c] = n[c] || 0; });
    var codes = Object.keys(n).sort(function (a, b) { return confirmed(b) - confirmed(a) || n[b] - n[a] || (name(a) < name(b) ? -1 : 1); });
    var early = start(projects), all = codes.reduce(function (s, c) { return s + n[c]; }, early);
    var top = limits(codes.reduce(function (m, c) { return Math.max(m, n[c]); }, 0));
    holder.querySelectorAll("[data-c]").forEach(function (shape) {
      var c = shape.dataset.c, here = n[c] || 0;
      var step = here ? shade(top.findIndex(function (t) { return here <= t; }), top.length) : 0;
      if (confirmed(c) && step <= SURE) step = "sure"; // more came from there than was counted: never paler for a count
      if (step) shape.dataset.step = step;
      else delete shape.dataset.step;
      if (before && here > (before[c] || 0) && before.of === projects.join()) {
        shape.classList.remove("new");
        shape.getBoundingClientRect(); // so that it starts again
        shape.classList.add("new");
      }
    });
    before = Object.assign({}, n, { of: projects.join() });
    var where = codes.filter(function (c) { return c !== "XX" && c !== "T1"; }).length;
    var word = document.createElement("span"); // left out where there is no room for it
    word.textContent = all === 1 ? " download" : " downloads";
    if (projects.length) total.replaceChildren(number(all), word, " from " + number(where) + (early ? "+" : "") + (where === 1 && !early ? " country" : " countries"));
    else total.textContent = "None ticked";
    key.replaceChildren.apply(key, top.map(function (t, i) {
      var li = document.createElement("li"), low = i ? top[i - 1] + 1 : 1, mark = document.createElement("i");
      mark.dataset.step = shade(i, top.length);
      li.append(mark, low === t ? number(t) : number(low) + "–" + number(t));
      return li;
    }));
    if (holder.querySelector("[data-step=sure]")) {
      var li = document.createElement("li"), mark = document.createElement("i");
      mark.dataset.step = "sure";
      li.append(mark, "confirmed");
      key.append(li);
    }
    function counted(c, k) { return !confirmed(c) ? number(k) : k ? "confirmed, +" + number(k) : "confirmed"; }
    var lines = codes.map(function (c) {
      return [name(c)].concat(PROJECTS.map(function (p) {
        return projects.indexOf(p) < 0 ? "–" : counted(c, (data.counts[p] || {})[c] || 0);
      }), counted(c, n[c]));
    });
    if (early) lines.unshift(["All countries, before " + day()].concat(PROJECTS.map(function (p) {
      return projects.indexOf(p) < 0 ? "–" : number(start([p]));
    }), number(early)));
    rows.replaceChildren.apply(rows, lines.map(function (line) {
      var tr = document.createElement("tr");
      line.forEach(function (text, i) {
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
    head.textContent = name(c) + ": " + (!confirmed(c) ? number(n) : n ? "confirmed, +" + number(n) + " since " + day() : "confirmed");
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
        note.textContent = d.start ? "GitHub's count until " + day() + "; since then live, by country, from these pages and the install commands."
          : "Counted live since " + day() + ".";
        draw();
      })
      .catch(function () { note.textContent = data ? "The counter does not answer: this is what it said last." : "The counter does not answer right now."; })
      .then(function () { clearTimeout(timer); timer = setTimeout(ask, EVERY); });
  }
  fetch("world.svg").then(function (r) { if (!r.ok) throw r.status; return r.text(); }).then(function (svg) {
    holder.insertAdjacentHTML("afterbegin", svg); // this site's own file
    box.hidden = false;
    document.addEventListener("visibilitychange", ask);
    ask();
  }).catch(function () {});
})();
