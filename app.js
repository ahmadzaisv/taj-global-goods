/* Taj Global Goods - site behaviour. Data comes from data.js (build_site.py), text from i18n.js.
   One script for every page: the home page (body without data-page) and the fruit pages
   (body data-page="product" data-id="..." data-root="../../"). Parts a page lacks are skipped. */
(function () {
  "use strict";
  var D = window.TAJ, L = window.I18N, B = D.biz, P = D.products;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var on = function (s, ev, fn) { var el = typeof s === "string" ? $(s) : s; if (el) el.addEventListener(ev, fn); return el; };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("taj_" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("taj_" + k, JSON.stringify(v)); } catch (e) {} }
  };
  document.documentElement.classList.add("js");
  var body = document.body;
  var R = body.getAttribute("data-root") || "";          // path back to the site root
  var PAGE = body.getAttribute("data-page") || "home";
  var byId = {}; P.forEach(function (p) { byId[p.id] = p; });
  var CUR = PAGE === "product" ? byId[body.getAttribute("data-id")] : null;
  var SITE = (B.website || "").replace(/\/?$/, "/");

  /* ---------- language ---------- */
  var lang = store.get("lang", null);
  if (!L[lang]) {
    var nav = (navigator.languages || [navigator.language || "en"]).join(",").toLowerCase();
    lang = /(^|,)ps/.test(nav) ? "ps" : /(^|,)(fa|prs)/.test(nav) ? "fa" : "en";
  }
  function t(k, vars) {
    var s = (L[lang] && L[lang][k] != null) ? L[lang][k] : (L.en[k] != null ? L.en[k] : k);
    if (vars) for (var v in vars) s = s.split("{" + v + "}").join(vars[v]);
    return s;
  }
  function name(p) { return lang === "ps" ? p.ps : lang === "fa" ? p.fa : p.en; }
  function altName(p) { return lang === "en" ? (p.ps === p.fa ? p.fa : p.ps + " · " + p.fa) : p.en; }
  // name in messages to the shop: English plus the Pashto name for Pashto readers, the Dari name otherwise
  function msgName(p) { return p.en + " (" + (lang === "ps" ? p.ps : p.fa) + ")"; }
  function about(p) { return (p.about && (p.about[lang] || p.about.en)) || ""; }
  // LRI ... PDI keeps "$3.25" in the right order inside Pashto/Dari (RTL) text
  function money(n) { return "⁦$" + (Math.round(n * 100) / 100).toFixed(2) + "⁩"; }
  function qtyText(q) { return (Math.round(q * 100) / 100).toString(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pic(p) { return R + (p.img || "brand/icon.svg"); }
  function pageUrl(p) { return R + p.url; }
  function fullUrl(p) { return SITE + p.url; }
  function waLink(text) { return "https://wa.me/" + B.wa + (text ? "?text=" + encodeURIComponent(text) : ""); }
  function plainUrl(u) { return u.replace(/^https?:\/\//, "").replace(/\/$/, ""); }

  function applyLang() {
    var h = document.documentElement;
    h.lang = lang === "fa" ? "fa-AF" : lang === "ps" ? "ps-AF" : "en";
    h.dir = L[lang]._dir;
    $$("[data-t]").forEach(function (el) {
      var k = el.getAttribute("data-t");
      if (el.hasAttribute("data-html")) el.innerHTML = t(k); else el.textContent = t(k);
    });
    $$("[data-ph]").forEach(function (el) { el.placeholder = t(el.getAttribute("data-ph")); });
    $$(".lang button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-lang") === lang); b.setAttribute("aria-pressed", b.getAttribute("data-lang") === lang); });
    var min = Math.min.apply(null, P.map(function (p) { return p.price; }));
    if ($("#heroFrom")) $("#heroFrom").textContent = t("hero_from", { p: money(min) + " " + t("per_lb") });
    $("#validFrom").textContent = t("footer_valid", { d: D.validFrom });
    if ($("#waFloat")) $("#waFloat").href = waLink(CUR ? t("msg_ask", { n: msgName(CUR) }) + "\n" + fullUrl(CUR) : t("msg_hello"));
    if ($("#grid")) renderGrid();
    if ($("#bulkRows")) renderBulk();
    if (CUR) renderProduct();
    renderCart();
  }
  $$(".lang button").forEach(function (b) {
    b.addEventListener("click", function () { lang = b.getAttribute("data-lang"); store.set("lang", lang); applyLang(); });
  });

  /* ---------- parts every page has (footer, share) ---------- */
  function fillShared() {
    var addr = B.street + ", " + B.city;
    var mapQ = encodeURIComponent(B.name + ", " + addr);
    $("#footContact").innerHTML =
      '<a href="tel:' + B.tel[0] + '"><svg class="ic"><use href="#i-phone"/></svg><bdi>' + esc(B.phones[0]) + "</bdi></a>" +
      '<a href="mailto:' + B.email + '"><svg class="ic"><use href="#i-mail"/></svg><bdi>' + esc(B.email) + "</bdi></a>" +
      '<a href="https://www.google.com/maps/search/?api=1&query=' + mapQ + '" target="_blank" rel="noopener"><svg class="ic"><use href="#i-pin"/></svg><bdi>' + esc(addr) + "</bdi></a>";
    $("#year").textContent = new Date().getFullYear();
  }

  /* ---------- home page: parts made from data ---------- */
  function fillHome() {
    var addr = B.street + ", " + B.city;
    $("#heroCall").href = "tel:" + B.tel[0];
    $("#heroCall span").textContent = B.phones[0];
    var withImg = P.filter(function (p) { return p.img; });
    $("#orbit").innerHTML = withImg.map(function (p, i) {
      return '<div class="p" style="--a:' + (360 / withImg.length * i) + 'deg"><img src="' + p.img + '" alt="" loading="lazy"></div>';
    }).join("");
    var words = P.map(function (p) { return "<span>" + esc(p.en) + '</span><span class="ar">' + esc(p.fa) + "</span>"; }).join("");
    $("#marquee").innerHTML = words + words;
    var pics = [];
    P.forEach(function (p) { if (p.gallery[1]) pics.push(p.gallery[1]); });
    $("#collage").innerHTML = [0, 2, 4, 6].map(function (i) { var s = pics[i % pics.length] || pic(P[i % P.length]); return '<img src="' + s + '" alt="" loading="lazy">'; }).join("");
    $("#statFruits").textContent = P.length;
    $("#statPhones").textContent = B.phones.length;
    $("#cAddress").innerHTML = '<bdi dir="ltr">' + esc(B.street) + '</bdi><br><bdi dir="ltr">' + esc(B.city) + "</bdi>";
    $("#cDir").href = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(addr);
    $("#cPhones").innerHTML = B.phones.map(function (ph, i) {
      return '<a href="tel:' + B.tel[i] + '">' + esc(ph) + (ph === B.whatsapp ? " <small>WhatsApp</small>" : "") + "</a>";
    }).join("");
    $("#cEmail").href = "mailto:" + B.email; $("#cEmail").textContent = B.email;
    $("#cWa").href = waLink();
    var su = $("#siteUrl");
    if (su) { su.href = SITE; su.textContent = plainUrl(SITE); }
    var map = $("#map");
    var loadMap = function () { if (!map.src) map.src = "https://www.google.com/maps?q=" + encodeURIComponent(addr) + "&z=15&output=embed"; };
    if ("IntersectionObserver" in window) {
      var mo = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { loadMap(); mo.disconnect(); } }, { rootMargin: "400px" });
      mo.observe(map);
    } else loadMap();
  }

  /* ---------- share / copy a link ---------- */
  function copyText(text) {
    var done = function () { toast(t("p_copied")); };
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(done, function () { fallback(); }); return; }
    fallback();
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { window.prompt("", text); }
      ta.remove();
    }
  }
  function share(title, text, url) {
    if (navigator.share) { navigator.share({ title: title, text: text, url: url }).catch(function () {}); return; }
    copyText(url);
  }
  on("#shareSite", "click", function () { share(B.name, t("share_sub"), SITE); });
  on("#copySite", "click", function () { copyText(SITE); });

  /* ---------- stepper ---------- */
  function stepper(value, onChange, small) {
    var w = document.createElement("div");
    w.className = "stepper";
    w.innerHTML = '<button type="button" class="dn"><svg class="ic"><use href="#i-minus"/></svg></button>' +
      '<input class="qty" type="number" inputmode="decimal" min="0.5" step="0.5">' +
      (small ? "" : '<span class="u"></span>') +
      '<button type="button" class="up"><svg class="ic"><use href="#i-plus"/></svg></button>';
    var inp = $("input", w), u = $(".u", w);
    var set = function (v, fire) {
      v = Math.max(0.5, Math.min(999, Math.round((+v || 1) * 100) / 100));
      inp.value = qtyText(v);
      if (fire) onChange(v);
    };
    if (u) u.textContent = t("lb");
    $(".dn", w).setAttribute("aria-label", "−"); $(".up", w).setAttribute("aria-label", "+");
    inp.setAttribute("aria-label", t("qty"));
    $(".dn", w).addEventListener("click", function () { var v = +inp.value; set(v > 1 ? v - 1 : 0.5, true); });
    $(".up", w).addEventListener("click", function () { var v = +inp.value; set(v < 1 ? 1 : Math.floor(v) + 1, true); });
    inp.addEventListener("change", function () { set(inp.value, true); });
    set(value, false);
    return w;
  }

  /* ---------- product card: the whole card opens the fruit's own page ---------- */
  function cardEl(p, i) {
    var c = document.createElement("article");
    c.className = "card";
    var href = pageUrl(p);
    c.innerHTML =
      '<div class="ph">' +
      (p.img ? '<img class="main" src="' + pic(p) + '" alt="' + esc(p.en) + '" loading="lazy" width="720" height="720">' +
               (p.alt ? '<img class="alt" src="' + R + p.alt + '" alt="" loading="lazy" width="720" height="720">' : "")
             : '<span class="soon"><img src="' + R + 'brand/icon.svg" alt=""><em>' + esc(t("photo_soon")) + "</em></span>") +
      '<span class="view">' + esc(t("view")) + '<svg class="ic flip"><use href="#i-arrow"/></svg></span></div>' +
      (p.bulk ? '<span class="ribbon">' + esc(t("bulk_label")) + "</span>" : "") +
      '<div class="body"><h3><a class="stretch" href="' + href + '">' + esc(name(p)) + "</a></h3>" +
      '<p class="local" dir="' + (lang === "en" ? "rtl" : "ltr") + '">' + esc(altName(p)) + "</p>" +
      '<div class="card-row"><div class="price"><b>' + money(p.price) + '</b><span class="u">' + esc(t("per_lb")) + "</span>" +
      (p.bulk ? '<span class="bulk">' + esc(t("bulk_label")) + " <bdi>" + money(p.bulk) + "</bdi></span>" : "") + "</div>" +
      '<button type="button" class="qadd" aria-label="' + esc(t("quick_add") + ": " + name(p)) + '"><svg class="ic"><use href="#i-plus"/></svg><span>' + esc(t("add")) + "</span></button></div></div>";
    var add = $(".qadd", c);
    add.addEventListener("click", function () {
      addToCart(p.id, 1);
      add.classList.add("done"); $("use", add).setAttribute("href", "#i-check");
      setTimeout(function () { add.classList.remove("done"); $("use", add).setAttribute("href", "#i-plus"); }, 1400);
    });
    c.style.transitionDelay = Math.min(i, 7) * 60 + "ms";
    return c;
  }
  function placeCards(box, list) {
    box.innerHTML = "";
    list.forEach(function (p, i) {
      var c = cardEl(p, i);
      box.appendChild(c);
      if (seen || !cardObserver) c.classList.add("in"); else cardObserver.observe(c);
    });
  }

  /* ---------- shop (home) ---------- */
  var filter = "all", sort = "feat", query = "", seen = false, cardObserver = null;
  function renderGrid() {
    var q = query.trim().toLowerCase();
    var list = P.filter(function (p) {
      if (filter === "bulk" && !p.bulk) return false;
      if (!q) return true;
      return [p.en, p.ps, p.fa, p.id].join(" ").toLowerCase().indexOf(q) > -1;
    });
    if (sort === "low") list.sort(function (a, b) { return a.price - b.price; });
    if (sort === "high") list.sort(function (a, b) { return b.price - a.price; });
    if (sort === "az") list.sort(function (a, b) { return name(a).localeCompare(name(b), lang); });
    placeCards($("#grid"), list);
    $("#noResults").hidden = list.length > 0;
  }
  on("#q", "input", function (e) { query = e.target.value; renderGrid(); });
  on("#sort", "change", function (e) { sort = e.target.value; renderGrid(); });
  var anyBulk = P.some(function (p) { return p.bulk; });
  // the "bulk price" filter only makes sense while some product has a bulk price
  if ($(".chips") && !anyBulk) $(".chips").hidden = true;
  $$(".chip").forEach(function (ch) {
    ch.addEventListener("click", function () {
      filter = ch.getAttribute("data-filter");
      $$(".chip").forEach(function (x) { x.classList.toggle("on", x === ch); x.setAttribute("aria-pressed", x === ch); });
      renderGrid();
    });
  });

  function renderBulk() {
    var link = function (p) { return '<a href="' + pageUrl(p) + '">' + esc(name(p)) + '</a><span class="loc">' + esc(altName(p)) + "</span>"; };
    if (anyBulk) {
      $("#bulkTitle").textContent = t("bulk_table");
      $("#bulkHead").innerHTML = "<tr><th>" + esc(t("th_item")) + "</th><th>" + esc(t("th_retail")) + "</th><th>" + esc(t("th_bulk")) + "</th></tr>";
      $("#bulkRows").innerHTML = P.map(function (p) {
        return "<tr><td>" + link(p) + '</td><td class="m">' + money(p.price) + "</td>" +
          "<td>" + (p.bulk ? '<span class="m best">' + money(p.bulk) + "</span>" : '<span class="ask">' + esc(t("ask")) + "</span>") + "</td></tr>";
      }).join("");
    } else {
      // no bulk prices yet: a clean two-column price list, and the wholesale ask below it
      $("#bulkTitle").textContent = t("price_table");
      $("#bulkHead").innerHTML = "<tr><th>" + esc(t("th_item")) + "</th><th>" + esc(t("th_price")) + "</th></tr>";
      $("#bulkRows").innerHTML = P.map(function (p) {
        return "<tr><td>" + link(p) + '</td><td class="m best">' + money(p.price) + "</td></tr>";
      }).join("");
    }
    $("#bulkNote").textContent = t("bulk_ask");
  }

  /* ---------- fruit page ---------- */
  var ppQty = 1;
  function renderProduct() {
    var p = CUR, sec = /dried/i.test(p.section) ? t("sec_dried") : p.section;
    document.title = name(p) + " · " + B.name;
    $("#ppCrumb").textContent = name(p);
    $("#ppKicker").textContent = sec;
    $("#ppTitle").textContent = name(p);
    $("#ppLocal").textContent = altName(p);
    $("#ppLocal").dir = lang === "en" ? "rtl" : "ltr";
    $("#ppPrice").textContent = money(p.price);
    $("#ppAbout").textContent = about(p);
    var st = $("#ppStep"), ns = stepper(ppQty, function (v) { ppQty = v; $("#ppTotal").textContent = money(v * p.price); });
    ns.id = "ppStep"; st.parentNode.replaceChild(ns, st);
    $("#ppTotal").textContent = money(ppQty * p.price);
    var rows = [["d_en", p.en, "ltr"], ["d_ps", p.ps, "rtl"], ["d_fa", p.fa, "rtl"],
                ["d_unit", t("lb_word")], ["d_price", money(p.price) + " " + t("per_lb")]];
    if (p.bulk) rows.push(["th_bulk", money(p.bulk) + " " + t("per_lb")]);
    if (D.validFrom) rows.push(["d_valid", D.validFrom, "ltr"]);
    $("#ppDetails").innerHTML = rows.map(function (r) {
      return "<div><dt>" + esc(t(r[0])) + "</dt><dd" + (r[2] ? ' dir="' + r[2] + '"' : "") + ">" + esc(r[1]) + "</dd></div>";
    }).join("");
    $("#ppAsk").href = waLink(t("msg_ask", { n: msgName(p) }) + "\n" + fullUrl(p));
    // four other fruits, starting after this one, so every page shows a different set
    var k = P.indexOf(p), rel = [];
    for (var j = 1; j < P.length && rel.length < 4; j++) rel.push(P[(k + j) % P.length]);
    placeCards($("#related"), rel);
    $("#bbName").textContent = name(p);
    $("#bbPrice").textContent = money(p.price) + " " + t("per_lb");
  }
  function initProduct() {
    var p = CUR;
    on("#ppAdd", "click", function () { addToCart(p.id, ppQty); });
    on("#ppNow", "click", function () { addToCart(p.id, ppQty, true); openCart(); });
    on("#bbAdd", "click", function () { addToCart(p.id, ppQty); });
    on("#ppShare", "click", function () { share(name(p) + " · " + B.name, name(p) + " - " + money(p.price).replace(/[⁦⁩]/g, "") + " " + t("per_lb"), fullUrl(p)); });
    // photos: swipe on phones, arrows and thumbnails on computers
    var track = $("#ppTrack"), slides = $$(".pp-slide", track), thumbs = $$("#ppThumbs button"), cur = 0;
    function mark(i) {
      cur = i;
      thumbs.forEach(function (b, n) { b.classList.toggle("on", n === i); });
      if ($("#ppCount")) $("#ppCount").textContent = (i + 1) + " / " + slides.length;
    }
    function go(i) {
      i = (i + slides.length) % slides.length;
      track.scrollTo({ left: slides[i].offsetLeft, behavior: "smooth" });
      mark(i);
    }
    thumbs.forEach(function (b, n) { b.addEventListener("click", function () { go(n); }); });
    on("#ppPrev", "click", function () { go(cur - 1); });
    on("#ppNext", "click", function () { go(cur + 1); });
    var tick;
    track.addEventListener("scroll", function () {
      clearTimeout(tick);
      tick = setTimeout(function () { var i = Math.round(track.scrollLeft / track.clientWidth); if (i !== cur && slides[i]) mark(i); }, 60);
    }, { passive: true });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); go(cur + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(cur - 1); }
    });
    // phones: a small buy bar slides up once the big buttons are out of sight
    // (checked on every scroll: an observer misses a jump straight back to the top)
    var bar = $("#buybar"), addBtn = $("#ppAdd"), barTick = false;
    function barCheck() {
      barTick = false;
      bar.classList.toggle("show", addBtn.getBoundingClientRect().bottom < 0);
    }
    if (bar && addBtn) {
      window.addEventListener("scroll", function () { if (!barTick) { barTick = true; requestAnimationFrame(barCheck); } }, { passive: true });
      window.addEventListener("resize", barCheck);
      barCheck();
    }
  }

  /* ---------- cart ---------- */
  var cart = store.get("cart", {});
  Object.keys(cart).forEach(function (id) { if (!byId[id] || !(cart[id] > 0)) delete cart[id]; });
  function save() { store.set("cart", cart); }
  function addToCart(id, q, quiet) {
    cart[id] = Math.round(((cart[id] || 0) + q) * 100) / 100;
    save(); renderCart();
    var b = $("#cartBtn"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
    if (!quiet) toast(t("added") + " · " + name(byId[id]) + " · " + qtyText(q) + " " + t("lb"));
  }
  function total() { return Object.keys(cart).reduce(function (s, id) { return s + cart[id] * byId[id].price; }, 0); }
  function renderCart() {
    var ids = Object.keys(cart), list = $("#cartList");
    var count = ids.length;
    $("#cartCount").textContent = count;
    $("#cartEmpty").hidden = count > 0;
    $("#cartFoot").hidden = count === 0;
    list.innerHTML = "";
    ids.forEach(function (id) {
      var p = byId[id], row = document.createElement("div");
      row.className = "line";
      row.innerHTML = '<a href="' + pageUrl(p) + '" tabindex="-1"><img src="' + pic(p) + '" alt=""' + (p.img ? "" : ' class="noimg"') + "></a>" +
        '<div><h4><a href="' + pageUrl(p) + '">' + esc(name(p)) + '</a></h4><div class="meta"><bdi>' + money(p.price) + "</bdi> " + esc(t("per_lb")) + "</div></div>" +
        '<div class="right"><span class="sum">' + money(cart[id] * p.price) + "</span></div>";
      var right = $(".right", row);
      right.appendChild(stepper(cart[id], function (v) { cart[id] = v; save(); $(".sum", row).textContent = money(v * p.price); $("#cartTotal").textContent = money(total()); }, true));
      var rm = document.createElement("button");
      rm.type = "button"; rm.className = "rm"; rm.textContent = t("remove");
      rm.addEventListener("click", function () { delete cart[id]; save(); renderCart(); });
      right.appendChild(rm);
      list.appendChild(row);
    });
    $("#cartTotal").textContent = money(total());
  }

  var form = store.get("form", {});
  ["oName", "oPhone", "oNote"].forEach(function (id) {
    var el = $("#" + id); el.value = form[id] || "";
    el.addEventListener("input", function () { form[id] = el.value; store.set("form", form); el.classList.remove("bad"); $("#cartMsg").textContent = ""; });
  });
  function orderNo() {
    var d = new Date(), pad = function (n) { return (n < 10 ? "0" : "") + n; };
    return "TGG-" + String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate()) + "-" + (100 + Math.floor(Math.random() * 900));
  }
  function checkForm() {
    var ok = true;
    ["oName", "oPhone"].forEach(function (id) { var el = $("#" + id); if (!el.value.trim()) { el.classList.add("bad"); ok = false; } });
    if (!ok) { var m = $("#cartMsg"); m.className = "form-msg"; m.textContent = t("need_name"); }
    return ok;
  }
  function orderText(no) {
    var lines = [t("msg_hello"), t("order_no") + ": " + no, ""];
    Object.keys(cart).forEach(function (id) {
      var p = byId[id];
      lines.push("• " + msgName(p) + " - " + qtyText(cart[id]) + " lb × " + money(p.price) + " = " + money(cart[id] * p.price));
    });
    lines.push("", t("msg_total") + ": " + money(total()), "");
    lines.push(t("msg_name") + ": " + $("#oName").value.trim());
    lines.push(t("msg_phone") + ": " + $("#oPhone").value.trim());
    if ($("#oNote").value.trim()) lines.push(t("msg_note") + ": " + $("#oNote").value.trim());
    return lines.join("\n");
  }
  function sent() { var m = $("#cartMsg"); m.className = "form-msg ok"; m.textContent = t("sent_ok"); }
  on("#sendWa", "click", function () {
    if (!checkForm()) return;
    window.open(waLink(orderText(orderNo())), "_blank", "noopener"); sent();
  });
  on("#sendMail", "click", function () {
    if (!checkForm()) return;
    var no = orderNo();
    location.href = "mailto:" + B.email + "?subject=" + encodeURIComponent(t("order_no") + " " + no + " - " + B.name) + "&body=" + encodeURIComponent(orderText(no));
    sent();
  });
  on("#printOrder", "click", function () {
    var no = orderNo(), rows = Object.keys(cart).map(function (id) {
      var p = byId[id];
      return "<tr><td>" + esc(p.en) + " · " + esc(p.fa) + '</td><td class="n">' + qtyText(cart[id]) + ' lb</td><td class="n">' + money(p.price) + '</td><td class="n">' + money(cart[id] * p.price) + "</td></tr>";
    }).join("");
    $("#printArea").innerHTML = '<div class="p-head"><img class="logo" src="' + R + 'brand/logo-horizontal.svg" alt="">' +
      '<div class="p-qr"><img src="' + R + 'brand/qr.svg" alt=""><span>' + esc(plainUrl(SITE)) + "</span></div></div>" +
      "<h1>" + esc(t("cart_title")) + "</h1><p>" + esc(t("order_no")) + ": " + no + " · " + new Date().toLocaleDateString() + "<br>" +
      esc(t("msg_name")) + ": " + esc($("#oName").value) + " · " + esc(t("msg_phone")) + ": " + esc($("#oPhone").value) +
      ($("#oNote").value ? "<br>" + esc(t("msg_note")) + ": " + esc($("#oNote").value) : "") + "</p>" +
      "<table><thead><tr><th>" + esc(t("th_item")) + '</th><th class="n">' + esc(t("qty")) + '</th><th class="n">' + esc(t("per_lb")) + '</th><th class="n"></th></tr></thead><tbody>' + rows +
      '<tr class="tot"><td colspan="3">' + esc(t("subtotal")) + '</td><td class="n">' + money(total()) + "</td></tr></tbody></table>" +
      "<p>" + esc(t("cart_note")) + "</p><p>" + esc(B.name) + " · " + esc(B.street + ", " + B.city) + " · " + B.phones.join(" / ") + " · " + esc(B.email) + "</p>";
    window.print();
  });
  on("#clearCart", "click", function () { cart = {}; save(); renderCart(); });

  /* ---------- drawer ---------- */
  var lastFocus = null;
  function show(el) {
    lastFocus = document.activeElement;
    el.hidden = false; requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add("show"); }); });
    document.body.style.overflow = "hidden";
  }
  function hide(el) {
    el.classList.remove("show");
    setTimeout(function () { if (!el.classList.contains("show")) el.hidden = true; }, 420);
  }
  function openCart() { closeMenu(); show($("#overlay")); show($("#drawer")); setTimeout(function () { $("#drawer [data-close]").focus(); }, 60); }
  function closeAll() {
    ["#drawer", "#overlay"].forEach(function (s) { if (!$(s).hidden) hide($(s)); });
    document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  on("#cartBtn", "click", openCart);
  on("#overlay", "click", closeAll);
  $$("[data-close]").forEach(function (b) { b.addEventListener("click", closeAll); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeMenu(); if (!$("#drawer").hidden) closeAll(); }
  });

  /* ---------- wholesale quote (home) ---------- */
  function quoteText() {
    var f = $("#quoteForm"), v = function (n) { return f.elements[n].value.trim(); };
    var lines = [t("msg_whole") + " - " + B.name, ""];
    if (v("business")) lines.push(t("msg_business") + ": " + v("business"));
    lines.push(t("msg_name") + ": " + v("name"), t("msg_phone") + ": " + v("phone"), "", t("msg_items") + ":", v("items"));
    return lines.join("\n");
  }
  function quoteOk() {
    var f = $("#quoteForm"), ok = true;
    ["name", "phone", "items"].forEach(function (n) { var el = f.elements[n]; if (!el.value.trim()) { el.classList.add("bad"); ok = false; } });
    var m = $("#quoteMsg"); m.className = "form-msg"; m.textContent = ok ? "" : t("need_name");
    return ok;
  }
  $$("#quoteForm input, #quoteForm textarea").forEach(function (el) { el.addEventListener("input", function () { el.classList.remove("bad"); }); });
  on("#quoteForm", "submit", function (e) {
    e.preventDefault(); if (!quoteOk()) return;
    window.open(waLink(quoteText()), "_blank", "noopener");
    var m = $("#quoteMsg"); m.className = "form-msg ok"; m.textContent = t("sent_ok");
  });
  on("#quoteMail", "click", function () {
    if (!quoteOk()) return;
    location.href = "mailto:" + B.email + "?subject=" + encodeURIComponent(t("msg_whole") + " - " + B.name) + "&body=" + encodeURIComponent(quoteText());
    var m = $("#quoteMsg"); m.className = "form-msg ok"; m.textContent = t("sent_ok");
  });

  /* ---------- header, menu, scroll ---------- */
  var top = $("#top"), toTop = $("#toTop"), waFloat = $("#waFloat"), menuBtn = $("#menuBtn"), navEl = $("#nav");
  function onScroll() {
    var y = window.scrollY || document.documentElement.scrollTop;
    // the fruit pages have no dark hero, so their header is always the light one
    top.classList.toggle("solid", PAGE !== "home" || y > 40 || navEl.classList.contains("open"));
    toTop.classList.toggle("show", y > 700);
    waFloat.classList.toggle("show", PAGE !== "home" || y > 400);
  }
  function closeMenu() { navEl.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); onScroll(); }
  menuBtn.addEventListener("click", function () {
    var open = !navEl.classList.contains("open");
    navEl.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", String(open)); onScroll();
  });
  $$("#nav a").forEach(function (a) { a.addEventListener("click", closeMenu); });
  window.addEventListener("scroll", onScroll, { passive: true });
  toTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });

  var toastTimer;
  function toast(msg) {
    var el = $("#toast");
    el.innerHTML = '<svg class="ic"><use href="#i-check"/></svg><span></span>';
    $("span", el).textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }

  /* ---------- reveal + active section ---------- */
  if ("IntersectionObserver" in window) {
    var ro = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); ro.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    $$(".reveal").forEach(function (el) { ro.observe(el); });
    cardObserver = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); cardObserver.unobserve(e.target); seen = true; } });
    }, { threshold: 0.1 });
    if (PAGE === "home") {
      var links = {}; $$("#nav a").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
      var so = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) $$("#nav a").forEach(function (a) { a.classList.toggle("on", a === links[e.target.id]); });
        });
      }, { rootMargin: "-45% 0px -50% 0px" });
      ["hero", "shop", "wholesale", "how", "about", "faq", "contact"].forEach(function (id) { var s = document.getElementById(id); if (s) so.observe(s); });
    }
  } else {
    $$(".reveal").forEach(function (el) { el.classList.add("in"); }); seen = true;
  }

  fillShared();
  if (PAGE === "home") fillHome();
  if (CUR) initProduct();
  applyLang();
  onScroll();

  // old links to the home page with #p-<fruit> (from the earlier pop-up) go to the fruit page
  var m = /^#p-([a-z0-9-]+)$/.exec(location.hash);
  if (PAGE === "home" && m && byId[m[1]]) location.replace(pageUrl(byId[m[1]]));
})();
