/* Istiqamah site tools: prayer times, Islamic date, Ramadan countdown. Runs in the browser; pages work without it. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  var TZ = "Europe/London";
  var hm = function (d) { return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ }); };
  var hijri = function (d, opts) {
    try { return new Intl.DateTimeFormat("en-GB-u-ca-islamic-umalqura", Object.assign({ timeZone: TZ }, opts || { day: "numeric", month: "long", year: "numeric" })).format(d); }
    catch (e) { return ""; }
  };

  /* ---------- prayer times ---------- */
  var pt = $("#pt");
  if (pt && window.adhan) {
    var A = window.adhan;
    var lat = parseFloat(pt.dataset.lat), lng = parseFloat(pt.dataset.lng);
    var mSel = $("#pt-method"), hSel = $("#pt-asr");
    mSel.value = store.get("ist-method") || "moonsighting";
    hSel.value = store.get("ist-asr") || "shafi";
    var params = function () {
      var m = mSel.value, p =
        m === "mwl" ? A.CalculationMethod.MuslimWorldLeague() :
        m === "isna" ? A.CalculationMethod.NorthAmerica() :
        m === "karachi" ? A.CalculationMethod.Karachi() :
        m === "egyptian" ? A.CalculationMethod.Egyptian() :
        m === "ummalqura" ? A.CalculationMethod.UmmAlQura() :
        A.CalculationMethod.MoonsightingCommittee();
      p.madhab = hSel.value === "hanafi" ? A.Madhab.Hanafi : A.Madhab.Shafi;
      if (Math.abs(lat) > 48) p.highLatitudeRule = A.HighLatitudeRule.recommended(new A.Coordinates(lat, lng));
      return p;
    };
    var ukNoon = function (y, mo, d) { return new Date(Date.UTC(y, mo, d, 12)); };
    var timesOn = function (date) { return new A.PrayerTimes(new A.Coordinates(lat, lng), date, params()); };
    var NAMES = [["fajr", "Fajr"], ["sunrise", "Sunrise"], ["dhuhr", "Dhuhr"], ["asr", "Asr"], ["maghrib", "Maghrib"], ["isha", "Isha"]];
    var render = function () {
      var now = new Date();
      var parts = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(now);
      var g = function (t) { return +parts.find(function (x) { return x.type === t; }).value; };
      var Y = g("year"), M = g("month") - 1, D = g("day");
      var today = timesOn(ukNoon(Y, M, D)), tomorrow = timesOn(ukNoon(Y, M, D + 1));
      $("#pt-date").textContent = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ }) + " · " + hijri(now);
      $("#pt-today").innerHTML = NAMES.map(function (n) {
        return '<div class="ptc" data-k="' + n[0] + '"><span>' + n[1] + "</span><b>" + hm(today[n[0]]) + "</b></div>";
      }).join("");
      var order = ["fajr", "dhuhr", "asr", "maghrib", "isha"], next = null;
      for (var i = 0; i < order.length; i++) if (today[order[i]] > now) { next = [order[i], today[order[i]]]; break; }
      if (!next) next = ["fajr", tomorrow.fajr];
      var mins = Math.max(0, Math.round((next[1] - now) / 60000));
      var label = NAMES.find(function (n) { return n[0] === next[0]; })[1];
      $("#pt-next").innerHTML = "Next: <b>" + label + "</b> at " + hm(next[1]) + " · in " + (mins >= 60 ? Math.floor(mins / 60) + "h " : "") + (mins % 60) + "m";
      var cur = pt.querySelector('.ptc[data-k="' + next[0] + '"]'); if (cur && next[1] === today[next[0]]) cur.classList.add("on");
      var dim = new Date(Date.UTC(Y, M + 1, 0)).getUTCDate(), rows = [];
      for (var d = 1; d <= dim; d++) {
        var t = timesOn(ukNoon(Y, M, d)), dt = ukNoon(Y, M, d);
        rows.push("<tr" + (d === D ? ' class="odd"' : "") + "><td>" + dt.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" }) + "</td>" +
          NAMES.map(function (n) { return '<td' + (n[0] === "fajr" || n[0] === "maghrib" ? ' class="k"' : "") + ">" + hm(t[n[0]]) + "</td>"; }).join("") + "</tr>");
      }
      $("#pt-month-title").textContent = ukNoon(Y, M, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
      $("#pt-month").innerHTML = rows.join("");
    };
    mSel.onchange = function () { store.set("ist-method", mSel.value); render(); };
    hSel.onchange = function () { store.set("ist-asr", hSel.value); render(); };
    pt.classList.add("live");
    render(); setInterval(render, 30000);
  }

  /* ---------- Islamic date today ---------- */
  var hd = $("#hijri-today");
  if (hd) {
    var tick = function () {
      var now = new Date(), h = hijri(now);
      if (!h) return;
      hd.textContent = h;
      $("#hijri-greg").textContent = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ });
    };
    tick(); setInterval(tick, 60000);
  }

  /* ---------- countdowns ---------- */
  document.querySelectorAll("[data-countdown]").forEach(function (el) {
    var target = new Date(el.dataset.countdown + "T00:00:00");
    var paint = function () {
      var ms = target - new Date();
      if (ms <= 0) { el.innerHTML = '<div class="cd-done">' + (el.dataset.done || "It's here") + "</div>"; return; }
      var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
      el.innerHTML = [[d, "days"], [h, "hours"], [m, "minutes"], [sec, "seconds"]].map(function (x) {
        return '<div class="cd"><b>' + x[0] + "</b><span>" + x[1] + "</span></div>";
      }).join("");
      var sub = el.parentNode.querySelector(".cd-sub");
      if (sub) sub.textContent = "That's about " + Math.floor(d / 7) + " weeks and " + (d % 7) + " days, or roughly " + (d / 30.44).toFixed(1) + " months.";
    };
    paint(); setInterval(paint, 1000);
  });

  /* ---------- print ---------- */
  document.querySelectorAll("[data-print]").forEach(function (b) { b.onclick = function () { window.print(); }; });

  /* ---------- tasbih counter ---------- */
  var tb = $("#tasbih");
  if (tb) {
    var sets = JSON.parse(tb.dataset.sets).concat([{ id: "free", name: "Free count", said: "", phrases: [["", "Free count", "Count anything you like", 0]] }]);
    var st = { set: sets[0].id, i: 0, n: 0 };
    try { var sv = JSON.parse(store.get("ist-tasbih")); if (sv && sets.some(function (s) { return s.id === sv.set && s.phrases[sv.i]; }) && sv.n >= 0) st = sv; } catch (e) {}
    var set = function () { return sets.find(function (s) { return s.id === st.set; }); };
    var msg = "";
    var draw = function () {
      var p = set().phrases[st.i];
      $("#tb-ar").textContent = p[0]; $("#tb-ar").style.display = p[0] ? "" : "none";
      $("#tb-la").textContent = p[1]; $("#tb-en").textContent = p[2];
      $("#tb-n").textContent = st.n; $("#tb-of").textContent = p[3] ? "of " + p[3] : "counted";
      $("#tb-msg").textContent = msg;
      tb.querySelectorAll("[data-set]").forEach(function (b) { b.classList.toggle("ghost", b.dataset.set !== st.set); b.setAttribute("aria-pressed", b.dataset.set === st.set); });
      store.set("ist-tasbih", JSON.stringify(st));
    };
    var buzz = function (x) { if (navigator.vibrate) try { navigator.vibrate(x); } catch (e) {} };
    $("#tb-tap").onclick = function () {
      var s = set(), p = s.phrases[st.i], done = p[3] && st.i === s.phrases.length - 1 && st.n >= p[3];
      if (done) { st.i = 0; st.n = 0; p = s.phrases[0]; }
      msg = ""; st.n++; buzz(12);
      if (p[3] && st.n >= p[3]) {
        buzz([40, 60, 40]);
        if (st.i < s.phrases.length - 1) { st.i++; st.n = 0; msg = st.i === s.phrases.length - 1 ? "Now the last one, once" : "Next: " + s.phrases[st.i][1]; }
        else msg = s.said;
      }
      draw();
    };
    $("#tb-undo").onclick = function () { msg = ""; if (st.n > 0) st.n--; else if (st.i > 0) { st.i--; st.n = set().phrases[st.i][3] - 1; } draw(); };
    $("#tb-reset").onclick = function () { msg = ""; st.i = 0; st.n = 0; draw(); };
    tb.querySelectorAll("[data-set]").forEach(function (b) { b.onclick = function () { st = { set: b.dataset.set, i: 0, n: 0 }; msg = ""; draw(); }; });
    draw();
  }

  /* ---------- Quran planner ---------- */
  if ($("#planner")) {
    var PAGES = 604, one = 86400000;
    var plan = function () {
      var a = Date.parse($("#qp-start").value + "T12:00:00Z"), b = Date.parse($("#qp-end").value + "T12:00:00Z");
      var from = Math.min(PAGES, Math.max(1, parseInt($("#qp-page").value, 10) || 1)), times = +$("#qp-times").value;
      var days = Math.round((b - a) / one) + 1, left = PAGES * times - from + 1;
      if (!(days > 0)) { $("#qp-out").textContent = "Check your dates"; $("#qp-sub").textContent = "The finish date needs to be after the start date."; $("#qp-rows").innerHTML = ""; return; }
      if (days > 1100) { $("#qp-out").textContent = "That's more than 3 years"; $("#qp-sub").textContent = "Choose a closer finish date to see a plan."; $("#qp-rows").innerHTML = ""; return; }
      var per = Math.ceil(left / days), each = Math.round(left / days / 5 * 2) / 2;
      $("#qp-out").textContent = per + (per === 1 ? " page a day" : " pages a day");
      $("#qp-sub").textContent = "For " + days + (days === 1 ? " day. " : " days. ") + (each >= 1 ? "That's about " + each + (each === 1 ? " page" : " pages") + " after each prayer." : "One sitting a day is enough.");
      var html = "", page = function (n) { return (n - 1) % PAGES + 1; };
      for (var d = 0, at = from; d < days; d++) {
        var end = from - 1 + Math.round(left * (d + 1) / days), day = new Date(a + d * one);
        html += "<tr><td>" + (d + 1) + '</td><td>' + day.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) + '</td><td class="k">' + (end < at ? "Rest" : page(at) + (end > at ? " to " + page(end) : "")) + "</td><td>☐</td></tr>";
        at = Math.max(at, end + 1);
      }
      $("#qp-rows").innerHTML = html;
    };
    ["#qp-start", "#qp-end", "#qp-page", "#qp-times"].forEach(function (s) { $(s).oninput = plan; });
    plan();
  }
})();
