// Below the map, the growth of the same ticked projects and kinds: a line each, a point a week
// (downloads.json: `growth`, tools/github_downloads.py), the last one this week as of now.
// The map of the landing page: a bubble on each country, its area the downloads and
// clones (those ticked) of the ticked projects, asked for again every few seconds while the page is in view.
// The counter knows the country, but hears only of installs and clicks that tell it.
// GitHub counts every download, without a country, and its figure is the project's total, the
// same one the project's own page shows: the counter only says where some of them came from
// (a click it heard of that GitHub did not count as a download adds nothing). Those of no known country
// (all before the counter began, and what GitHub has beyond it) are drawn one by one from
// the project's GUESS; the counted ones are added where they came from. Where some are new
// since yesterday began (UTC) the country's bubble has a green rim (for the guessed ones only
// where they are 3 or more and a 25th of all the new ones shown), gone when they are older:
// the counter's, where they came from, and what GitHub has beyond them in that time
// (downloads.json: `recent`, `clones_recent`), which are the last ones drawn from the GUESS.
// Clones are GitHub's too (its traffic figures, as of the deploy, in downloads.json), and have
// no country either: drawn from the same GUESS, but for those the counter was told of (/hit?k=clone).
(function () {
  var base = window.downloadCounter, box = document.getElementById("downloads");
  if (!base || !box) return;
  var PROJECTS = ["finterm", "hearth", "velorbit", "nyx"], EVERY = 10000, LARGEST = 30, SMALLEST = 3.5; // radii, in the map's units
  var FEW = 3, SHARE = 0.04; // new ones placed by the guess mark a country from 3 on, and from a 25th of all the new ones shown
  var holder = box.querySelector(".map"), tip = box.querySelector(".tip"), total = box.querySelector(".total"), rows = box.querySelector("tbody"), note = box.querySelector(".note");
  var growth = box.querySelector(".growth"), chart = box.querySelector(".chart"), chartTip = chart.querySelector(".tip"), guess = box.querySelector(".guess");
  var ticks = [].slice.call(box.querySelectorAll(".projects input")), kinds = [].slice.call(box.querySelectorAll(".kinds input"));
  var GITHUB_EVERY = 300000, KEY = "downloads-github"; // GitHub answers an address 60 times an hour
  // Weights, a guess and no measurement, of where each project is downloaded: finterm in the
  // US and Asia, hearth and nyx in the US and China, velorbit in the US and Europe.
  var GUESS = {
    finterm: { US: 34, JP: 8, IN: 8, SG: 7, HK: 6, KR: 6, CN: 5, TW: 5, GB: 4, AU: 3, CA: 3, DE: 3, ID: 2, VN: 2,
      AE: 1, BR: 1, FR: 1, MY: 1, NL: 1, PH: 1, TH: 1 },
    hearth: { US: 42, CN: 30, DE: 4, CA: 3, GB: 3, IN: 3, JP: 3, FR: 2, HK: 2, KR: 2, SG: 2, AU: 1, BR: 1, NL: 1,
      RU: 1, TW: 1 },
    velorbit: { US: 34, DE: 10, GB: 10, FR: 7, NL: 6, ES: 5, IT: 5, BE: 4, CA: 4, AU: 3, CH: 3, DK: 3, AT: 2, NO: 2,
      SE: 2, CZ: 1, IE: 1, JP: 1, NZ: 1, PL: 1, PT: 1 },
    nyx: { US: 42, CN: 30, DE: 4, CA: 3, GB: 3, IN: 3, JP: 3, FR: 2, HK: 2, KR: 2, SG: 2, AU: 1, BR: 1, NL: 1,
      RU: 1, TW: 1 }
  };
  var answer = null, estimated = {}, github = {}, cloned = {}, built = {}, known = false, askedGitHub = 0, failed = false, drawn = {};
  var data = null, before = null, timer = 0, names, at = null, places = {}, bubbles, marked = {};
  try { names = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) {}

  function name(code) {
    if (code === "XX") return "Unknown";
    if (code === "T1") return "Tor";
    try { return (names && names.of(code)) || code; } catch (e) { return code; }
  }
  function number(n) { return n.toLocaleString("en"); }
  function ticked(of) { return of.filter(function (t) { return t.checked; }).map(function (t) { return t.value; }); }
  // What is shown: "finterm" its downloads, "finterm clones" its clones.
  function ids(p, of) { return of.map(function (k) { return k === "clones" ? p + " clones" : p; }); }
  function on() {
    var of = ticked(kinds);
    return ticked(ticks).reduce(function (all, p) { return all.concat(ids(p, of)); }, []);
  }
  function sums(projects, of) {
    var out = {};
    if (data) projects.forEach(function (p) {
      var by = (of || data.counts)[p] || {};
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

  // A project's downloads: GitHub's count, as on its own page. The counter's total stands in
  // only while GitHub's is not known (downloads.json did not answer).
  function downloads(p) {
    return typeof github[p] === "number" ? github[p] : answer ? sum(answer.counts[p] || {}) : 0;
  }
  // The counted ones by country, no more of them than the total: the largest give way first.
  function within(by, total) {
    var out = Object.assign({}, by);
    for (var over = sum(out) - total; over > 0; over--) {
      var most = Object.keys(out).sort(function (a, b) { return out[b] - out[a] || (a < b ? -1 : 1); })[0];
      if (!--out[most]) delete out[most];
    }
    return out;
  }
  function sum(by) { return Object.keys(by).reduce(function (s, c) { return s + by[c]; }, 0); }
  // The countries of the first n of no known country, of a project's downloads or clones (id):
  // each drawn by the project's weights, in an order of chance that is the id's own and the
  // same for every reader. So one more download adds one, and moves none of those before it.
  function spread(id, p, n) {
    var d = drawn[id];
    if (!d || d.n > n) {
      var seed = 2166136261;
      for (var i = 0; i < id.length; i++) seed = Math.imul(seed ^ id.charCodeAt(i), 16777619);
      d = drawn[id] = { n: 0, seed: seed, by: {}, order: [], codes: Object.keys(GUESS[p]), all: sum(GUESS[p]) };
    }
    for (; d.n < n; d.n++) {
      var t = d.seed = d.seed + 0x6D2B79F5 | 0; // mulberry32
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      var roll = ((t ^ t >>> 14) >>> 0) / 4294967296 * d.all, k = 0;
      while (k < d.codes.length - 1 && (roll -= GUESS[p][d.codes[k]]) >= 0) k++;
      d.by[d.codes[k]] = (d.by[d.codes[k]] || 0) + 1;
      d.order.push(d.codes[k]);
    }
    return d.by;
  }
  // The countries of the last m of those n: the newest ones.
  function latest(id, n, m) {
    var by = {};
    drawn[id].order.slice(n - m, n).forEach(function (c) { by[c] = (by[c] || 0) + 1; });
    return by;
  }
  function merge() {
    if (!answer && !failed || !known) return; // the counter, or downloads.json, is still asked
    var seen = (answer && answer.counted) || {}, clones = (answer && answer.clones) || {};
    data = { counts: {}, week: {}, heard: {} };
    estimated = {};
    function place(id, p, known, total, week, githubWeek) {
      var by = within(known || {}, total);
      // the new ones heard of: among those counted, and no more than GitHub's total rose by
      var heard = {};
      Object.keys(week || {}).forEach(function (c) { if (by[c]) heard[c] = Math.min(week[c], by[c]); });
      week = within(heard, githubWeek);
      estimated[id] = Math.max(0, total - sum(by));
      var more = spread(id, p, estimated[id]);
      Object.keys(more).forEach(function (c) { if (more[c]) by[c] = (by[c] || 0) + more[c]; });
      data.counts[id] = by;
      // GitHub's new ones that the counter did not hear of: no country, the last drawn
      var fresh = Object.assign({}, week), last = latest(id, estimated[id], Math.min(estimated[id], Math.max(0, githubWeek - sum(fresh))));
      Object.keys(last).forEach(function (c) { fresh[c] = (fresh[c] || 0) + last[c]; });
      data.week[id] = fresh;
      data.heard[id] = week || {};
    }
    PROJECTS.forEach(function (p) {
      var its = built[p] || {}; // as of the deploy; what GitHub has counted since is new too
      place(p, p, seen[p], downloads(p), ((answer && answer.recent) || {})[p],
        (its.recent || 0) + Math.max(0, (github[p] || 0) - (its.total || 0)));
      var told = (clones.counted || {})[p] || {};
      place(p + " clones", p, told, Math.max(cloned[p] || 0, sum(told)), (clones.recent || {})[p],
        Math.max(its.clones_recent || 0, sum((clones.recent || {})[p] || {}))); // the record is as of the deploy: one told of since is new
    });
    draw();
  }

  function draw() {
    if (!data) return;
    var projects = on(), n = sums(projects), week = sums(projects, data.week), heard = sums(projects, data.heard), codes = Object.keys(n).sort(function (a, b) { return n[b] - n[a] || (name(a) < name(b) ? -1 : 1); });
    var all = codes.reduce(function (s, c) { return s + n[c]; }, 0);
    var guessed = projects.reduce(function (s, p) { return s + estimated[p]; }, 0);
    var fresh = sum(week);
    marked = {};
    var most = codes.reduce(function (m, c) { return places[c] ? Math.max(m, n[c]) : m; }, 0);
    bubbles.replaceChildren.apply(bubbles, codes.filter(function (c) { return places[c] && n[c]; }).map(function (c) { // the largest first: under the others
      var g = make("g"), circle = g.appendChild(make("circle")), r = Math.max(SMALLEST, LARGEST * Math.sqrt(n[c] / most));
      g.dataset.c = c;
      g.setAttribute("transform", "translate(" + places[c] + ")");
      circle.setAttribute("r", r);
      // A green rim: new ones the counter heard from here, or enough of the guessed ones to tell of
      if (heard[c] || week[c] >= Math.max(FEW, SHARE * fresh)) { circle.setAttribute("class", "week"); marked[c] = true; }
      if (r > 4 * number(n[c]).length) g.appendChild(make("text")).textContent = number(n[c]);
      if (before && n[c] > (before[c] || 0) && before.of === projects.join()) g.setAttribute("class", "new");
      return g;
    }));
    before = Object.assign({}, n, { of: projects.join() });
    var where = codes.filter(function (c) { return c !== "XX" && c !== "T1"; }).length;
    var word = document.createElement("span"), of = ticked(kinds); // left out where there is no room for it
    word.textContent = of.length > 1 ? " downloads and clones" : of[0] === "clones" ? (all === 1 ? " clone" : " clones") : all === 1 ? " download" : " downloads";
    if (projects.length) total.replaceChildren(number(all), word, where ? (guessed ? " from ~" : " from ") + number(where) + (where === 1 ? " country" : " countries") : "");
    else total.textContent = "None ticked";
    note.replaceChildren.apply(note, (fresh ? (Object.keys(marked).length ? [document.createElement("i")] : []).concat(number(fresh) + " new since yesterday" + (Object.keys(marked).length ? ": a green rim where the most are" : "")) : [])
      .concat(failed ? [(fresh ? ". " : "") + "The counter of countries does not answer right now."] : []));
    rows.replaceChildren.apply(rows, codes.map(function (c) {
      var tr = document.createElement("tr");
      [name(c)].concat(PROJECTS.map(function (p) {
        var its = ids(p, of).filter(function (id) { return projects.indexOf(id) >= 0; });
        return its.length ? number(sums(its)[c] || 0) : "–";
      }), number(n[c])).forEach(function (text, i) {
        var cell = document.createElement(i ? "td" : "th");
        if (!i) cell.scope = "row";
        cell.textContent = text;
        tr.append(cell);
      });
      return tr;
    }));
    if (at) show(at.shape, at.x, at.y);
    curves();
  }

  // The growth: for each ticked project the ticked kinds, added up, by the end of each week.
  var lines = [], weeks = [], scale = null, hover = -1;
  function when(i) {
    return i === weeks.length - 1 ? "This week so far" : "Week of " + weeks[i].toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });
  }
  function curves() {
    var of = ticked(kinds), shown = ticked(ticks).filter(function (p) { return built[p] && built[p].growth; });
    var some = PROJECTS.some(function (p) { return built[p] && built[p].growth; });
    growth.hidden = !some;
    if (!some) return;
    var told = (answer && answer.clones && answer.clones.counted) || {};
    lines = of.length ? shown.map(function (p) {
      var g = built[p].growth, last = g.clones.length - 1;
      return { p: p, guessed: of.length === 1 && of[0] === "downloads" ? g.guessed : 0, n: g.clones.map(function (c, i) {
        // the last week: what is known now, as on the map
        var d = i < last ? g.downloads[i] : Math.max(g.downloads[i], downloads(p));
        if (i === last) c = Math.max(c, cloned[p] || 0, sum(told[p] || {}));
        return (of.indexOf("downloads") >= 0 ? d : 0) + (of.indexOf("clones") >= 0 ? c : 0);
      }) };
    }) : [];
    var first = PROJECTS.map(function (p) { return built[p] && built[p].growth; }).filter(Boolean)[0];
    var from = Date.parse(first.from + "T00:00:00Z"), count = first.clones.length;
    // the weeks before anything shown began are left out, but for one
    var skip = lines.length ? Math.max(0, Math.min.apply(null, lines.map(function (l) {
      var i = l.n.findIndex(Boolean);
      return i < 0 ? count - 1 : i;
    })) - 1) : 0;
    skip = Math.min(skip, Math.max(0, count - 2));
    lines.forEach(function (l) { l.n = l.n.slice(skip); l.guessed = Math.max(0, l.guessed - skip); });
    weeks = [];
    for (var i = skip; i < count; i++) weeks.push(new Date(from + i * 6048e5));
    var W = chart.clientWidth || 800, H = W < 520 ? 190 : 230, small = W < 520;
    var left = 46, right = small ? 96 : 150, top = 12, bottom = 26, w = W - left - right, h = H - top - bottom;
    var most = Math.max(1, Math.max.apply(null, [0].concat(lines.map(function (l) { return Math.max.apply(null, l.n); }))));
    var step = Math.pow(10, Math.floor(Math.log10(most / 4 || 1)));
    step = Math.max(1, [1, 2, 5, 10].map(function (m) { return m * step; }).filter(function (s) { return most / s <= 5; })[0]);
    var high = Math.ceil(most / step) * step;
    function x(i) { return left + (weeks.length > 1 ? i * w / (weeks.length - 1) : w); }
    function y(v) { return top + h - v / high * h; }
    scale = { x: x, y: y, left: left, w: w, top: top, h: h };
    var svg = make("svg"), axis = svg.appendChild(make("g"));
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("height", H);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Growth by week: " + (lines.map(function (l) { return l.p + " " + number(l.n[l.n.length - 1]); }).join(", ") || "none ticked"));
    axis.setAttribute("class", "axis");
    for (var v = 0; v <= high; v += step) {
      var rule = axis.appendChild(make("line")), label = axis.appendChild(make("text"));
      rule.setAttribute("class", "grid");
      rule.setAttribute("x1", left); rule.setAttribute("x2", left + w);
      rule.setAttribute("y1", y(v)); rule.setAttribute("y2", y(v));
      label.setAttribute("x", left - 8); label.setAttribute("y", y(v));
      label.setAttribute("text-anchor", "end"); label.setAttribute("dominant-baseline", "central");
      label.textContent = v >= 1000 ? v / 1000 + "k" : v;
    }
    var each = Math.ceil(weeks.length / Math.max(2, Math.floor(w / 74)));
    weeks.forEach(function (d, i) {
      if ((weeks.length - 1 - i) % each) return; // counted from the last, which is always named
      var label = axis.appendChild(make("text"));
      label.setAttribute("x", x(i)); label.setAttribute("y", H - 6);
      label.setAttribute("text-anchor", i === weeks.length - 1 ? "end" : i ? "middle" : "start");
      label.textContent = d.toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });
    });
    function path(l, a, b, dashed) {
      if (b <= a) return;
      var line = make("path"), d = "";
      for (var i = a; i <= b; i++) d += (i === a ? "M" : "L") + x(i).toFixed(1) + " " + y(l.n[i]).toFixed(1);
      line.setAttribute("d", d);
      if (dashed) line.setAttribute("class", "est");
      l.g.appendChild(line);
    }
    var ends = lines.map(function (l) {
      l.g = svg.appendChild(make("g"));
      l.g.setAttribute("class", l.p);
      var cut = Math.min(l.guessed, l.n.length - 1);
      path(l, 0, cut, true);
      path(l, cut, l.n.length - 1, false);
      return { l: l, at: y(l.n[l.n.length - 1]) };
    }).sort(function (a, b) { return a.at - b.at; });
    // the names at the ends, moved apart where two lines end together
    ends.forEach(function (e, i) { e.to = i ? Math.max(e.at, ends[i - 1].to + 16) : e.at; });
    for (var k = ends.length - 1; k >= 0; k--) {
      ends[k].to = Math.min(ends[k].to, k === ends.length - 1 ? top + h + 4 : ends[k + 1].to - 16);
    }
    ends.forEach(function (e) {
      var g = e.l.g.appendChild(make("g")), dot = e.l.g.appendChild(make("circle")), text = g.appendChild(make("text")), n = text.appendChild(make("tspan"));
      g.setAttribute("class", "end");
      dot.setAttribute("cx", x(weeks.length - 1)); dot.setAttribute("cy", e.at); dot.setAttribute("r", 4);
      text.setAttribute("x", x(weeks.length - 1) + 10); text.setAttribute("y", e.to);
      text.insertBefore(document.createTextNode(e.l.p + " "), n);
      n.textContent = number(e.l.n[e.l.n.length - 1]);
    });
    var cross = svg.appendChild(make("g"));
    cross.setAttribute("class", "over");
    chart.replaceChildren(svg, chartTip);
    var late = lines.some(function (l) { return l.guessed; }) || of.indexOf("downloads") >= 0 && shown.some(function (p) { return built[p].growth.guessed > skip; });
    guess.textContent = late && lines.length ? "Downloads were not recorded before the week of " + new Date(from + first.guessed * 6048e5).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" })
      + ": until then they are an estimate, a straight line from each project's first day." : "";
    if (hover >= 0) point(Math.min(hover, weeks.length - 1));
  }
  function point(i) {
    var over = chart.querySelector(".over"), rule = make("line"), head = document.createElement("b");
    if (!over || !scale) return;
    hover = i;
    rule.setAttribute("class", "cross");
    rule.setAttribute("x1", scale.x(i)); rule.setAttribute("x2", scale.x(i));
    rule.setAttribute("y1", scale.top); rule.setAttribute("y2", scale.top + scale.h);
    over.replaceChildren.apply(over, [rule].concat(lines.map(function (l) {
      var g = make("g"), dot = g.appendChild(make("circle"));
      g.setAttribute("class", l.p);
      dot.setAttribute("cx", scale.x(i)); dot.setAttribute("cy", scale.y(l.n[i])); dot.setAttribute("r", 4);
      return g;
    })));
    head.textContent = when(i);
    chartTip.replaceChildren.apply(chartTip, [head].concat(lines.slice().sort(function (a, b) { return b.n[i] - a.n[i]; }).map(function (l) {
      var line = document.createElement("span");
      line.className = l.p;
      line.append(document.createElement("i"), l.p + " " + number(l.n[i]) + (i ? " (+" + number(Math.max(0, l.n[i] - l.n[i - 1])) + ")" : ""));
      return line;
    })));
    chartTip.hidden = false;
    var at = scale.x(i) + 12;
    chartTip.style.left = (at + chartTip.offsetWidth > chart.clientWidth ? scale.x(i) - 12 - chartTip.offsetWidth : at) + "px";
    chartTip.style.top = scale.top + "px";
  }
  function leave() {
    var over = chart.querySelector(".over");
    hover = -1;
    chartTip.hidden = true;
    if (over) over.replaceChildren();
  }
  function near(e) {
    if (!scale || !lines.length || weeks.length < 2) return;
    var r = chart.getBoundingClientRect(), i = Math.round((e.clientX - r.left - scale.left) / scale.w * (weeks.length - 1));
    point(Math.max(0, Math.min(weeks.length - 1, i)));
  }
  chart.addEventListener("pointermove", near);
  chart.addEventListener("pointerdown", near);
  chart.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch") leave(); });
  var sized = 0;
  window.addEventListener("resize", function () { cancelAnimationFrame(sized); sized = requestAnimationFrame(function () { if (data) curves(); }); });

  function show(shape, x, y) {
    var c = shape.dataset.c, projects = on(), n = sums(projects)[c] || 0, head = document.createElement("b");
    at = { shape: shape, x: x, y: y };
    var fresh = sums(projects, data.week)[c] || 0;
    head.textContent = name(c) + ": " + number(n);
    tip.replaceChildren(head);
    if (fresh) {
      var added = document.createElement("span");
      if (marked[c]) added.className = "week"; // green as its rim
      added.textContent = "+" + number(fresh) + " since yesterday";
      tip.append(added);
    }
    if (n && projects.length > 1) projects.forEach(function (p) {
      var line = document.createElement("span");
      line.textContent = p + (kinds.every(function (k) { return k.checked; }) && p.indexOf(" ") < 0 ? " downloads " : " ") + number((data.counts[p] || {})[c] || 0);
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
  ticks.concat(kinds).forEach(function (t) { t.addEventListener("change", draw); });

  // Figures only rise: GitHub can answer with an older one than it gave before.
  function raise(n) {
    PROJECTS.forEach(function (p) { if (n && typeof n[p] === "number" && !(n[p] <= github[p])) github[p] = n[p]; });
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
    fetch("downloads.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (file) {
      var last = null, n = {};
      built = file;
      PROJECTS.forEach(function (p) { n[p] = built[p].total; cloned[p] = built[p].clones || 0; });
      raise(n);
      ready();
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
    }).catch(function () {
      // No downloads.json: GitHub's figures as last read here, if any, and asked again at the next turn.
      askedGitHub = 0;
      try { var last = JSON.parse(localStorage.getItem(KEY)); if (last) raise(last.n); } catch (e) {}
      ready(); merge();
    });
  }

  function ready() { known = true; } // downloads.json has answered, or will not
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
