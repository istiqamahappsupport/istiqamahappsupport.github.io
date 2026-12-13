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
})();
