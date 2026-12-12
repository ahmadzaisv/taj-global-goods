/* Taj Global Goods - site behaviour. Data comes from data.js (build_site.py), text from i18n.js. */
(function () {
  "use strict";
  var D = window.TAJ, L = window.I18N, B = D.biz, P = D.products;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("taj_" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("taj_" + k, JSON.stringify(v)); } catch (e) {} }
  };
  document.documentElement.classList.add("js");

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
  // LRI ... PDI keeps "$3.25" in the right order inside Pashto/Dari (RTL) text
  function money(n) { return "⁦$" + (Math.round(n * 100) / 100).toFixed(2) + "⁩"; }
  function qtyText(q) { return (Math.round(q * 100) / 100).toString(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pic(p) { return p.img || "brand/icon.svg"; }
  function waLink(text) { return "https://wa.me/" + B.wa + (text ? "?text=" + encodeURIComponent(text) : ""); }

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
    $("#heroFrom").textContent = t("hero_from", { p: money(min) + " " + t("per_lb") });
    $("#validFrom").textContent = t("footer_valid", { d: D.validFrom });
    renderGrid(); renderBulk(); renderCart();
    if (openId) fillModal(openId, false);
  }
  $$(".lang button").forEach(function (b) {
    b.addEventListener("click", function () { lang = b.getAttribute("data-lang"); store.set("lang", lang); applyLang(); });
  });

  /* ---------- static parts from data ---------- */
  function fillStatic() {
    var addr = B.street + ", " + B.city;
    var mapQ = encodeURIComponent(B.name + ", " + addr);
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
    $("#cWa").href = waLink(); $("#waFloat").href = waLink(t("msg_hello"));
    $("#footContact").innerHTML =
      '<a href="tel:' + B.tel[0] + '"><svg class="ic"><use href="#i-phone"/></svg><bdi>' + esc(B.phones[0]) + "</bdi></a>" +
      '<a href="mailto:' + B.email + '"><svg class="ic"><use href="#i-mail"/></svg><bdi>' + esc(B.email) + "</bdi></a>" +
      '<a href="https://www.google.com/maps/search/?api=1&query=' + mapQ + '" target="_blank" rel="noopener"><svg class="ic"><use href="#i-pin"/></svg><bdi>' + esc(addr) + "</bdi></a>";
    $("#year").textContent = new Date().getFullYear();
    var map = $("#map");
    var loadMap = function () { if (!map.src) map.src = "https://www.google.com/maps?q=" + encodeURIComponent(addr) + "&z=15&output=embed"; };
    if ("IntersectionObserver" in window) {
      var mo = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { loadMap(); mo.disconnect(); } }, { rootMargin: "400px" });
      mo.observe(map);
    } else loadMap();
  }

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

  /* ---------- shop ---------- */
  var cardQty = {}, filter = "all", sort = "feat", query = "";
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
    var grid = $("#grid");
    grid.innerHTML = "";
    list.forEach(function (p, i) {
      var c = document.createElement("article");
      c.className = "card";
      c.innerHTML =
        '<button type="button" class="ph" aria-label="' + esc(t("view") + ": " + name(p)) + '">' +
        (p.img ? '<img src="' + p.img + '" alt="' + esc(p.en) + '" loading="lazy" width="720" height="720">'
               : '<span class="soon"><img src="brand/icon.svg" alt=""><em>' + esc(t("photo_soon")) + "</em></span>") +
        '<span class="view">' + esc(t("view")) + "</span></button>" +
        '<span class="num">' + (p.n < 10 ? "0" : "") + p.n + "</span>" +
        (p.bulk ? '<span class="ribbon">' + esc(t("bulk_label")) + "</span>" : "") +
        '<div class="body"><h3>' + esc(name(p)) + "</h3>" +
        '<p class="local" dir="' + (lang === "en" ? "rtl" : "ltr") + '">' + esc(altName(p)) + "</p>" +
        '<div class="price"><b>' + money(p.price) + '</b><span class="u">' + esc(t("per_lb")) + "</span>" +
        (p.bulk ? '<span class="bulk">' + esc(t("bulk_label")) + " <bdi>" + money(p.bulk) + "</bdi></span>" : "") + "</div>" +
        '<div class="buy"></div></div>';
      var buy = $(".buy", c);
      buy.appendChild(stepper(cardQty[p.id] || 1, function (v) { cardQty[p.id] = v; }));
      var add = document.createElement("button");
      add.type = "button"; add.className = "btn add";
      add.innerHTML = '<svg class="ic"><use href="#i-plus"/></svg><span>' + esc(t("add")) + "</span>";
      add.addEventListener("click", function () {
        addToCart(p.id, cardQty[p.id] || 1);
        add.classList.add("done"); $("use", add).setAttribute("href", "#i-check");
        setTimeout(function () { add.classList.remove("done"); $("use", add).setAttribute("href", "#i-plus"); }, 1400);
      });
      buy.appendChild(add);
      $(".ph", c).addEventListener("click", function () { openModal(p.id); });
      c.style.transitionDelay = Math.min(i, 7) * 60 + "ms";
      grid.appendChild(c);
      if (seen) c.classList.add("in"); else cardObserver && cardObserver.observe(c);
    });
    $("#noResults").hidden = list.length > 0;
  }
  var seen = false, cardObserver = null;
  $("#q").addEventListener("input", function (e) { query = e.target.value; renderGrid(); });
  $("#sort").addEventListener("change", function (e) { sort = e.target.value; renderGrid(); });
  // the "bulk price" filter only makes sense while some product has a bulk price
  if (!P.some(function (p) { return p.bulk; })) $(".chips").hidden = true;
  $$(".chip").forEach(function (ch) {
    ch.addEventListener("click", function () {
      filter = ch.getAttribute("data-filter");
      $$(".chip").forEach(function (x) { x.classList.toggle("on", x === ch); x.setAttribute("aria-pressed", x === ch); });
      renderGrid();
    });
  });

  function renderBulk() {
    $("#bulkRows").innerHTML = P.map(function (p) {
      return "<tr><td>" + esc(name(p)) + '<span class="loc">' + esc(altName(p)) + "</span></td>" +
        '<td class="m">' + money(p.price) + "</td>" +
        "<td>" + (p.bulk ? '<span class="m best">' + money(p.bulk) + "</span>" : '<span class="ask">' + esc(t("ask")) + "</span>") + "</td></tr>";
    }).join("");
  }

  /* ---------- cart ---------- */
  var cart = store.get("cart", {});
  Object.keys(cart).forEach(function (id) { if (!P.some(function (p) { return p.id === id; }) || !(cart[id] > 0)) delete cart[id]; });
  var byId = {}; P.forEach(function (p) { byId[p.id] = p; });
  function save() { store.set("cart", cart); }
  function addToCart(id, q) {
    cart[id] = Math.round(((cart[id] || 0) + q) * 100) / 100;
    save(); renderCart();
    var b = $("#cartBtn"); b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
    toast(t("added") + " · " + name(byId[id]) + " · " + qtyText(q) + " " + t("lb"));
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
      row.innerHTML = '<img src="' + pic(p) + '" alt=""' + (p.img ? "" : ' class="noimg"') + '>' +
        "<div><h4>" + esc(name(p)) + '</h4><div class="meta"><bdi>' + money(p.price) + "</bdi> " + esc(t("per_lb")) + "</div></div>" +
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
      lines.push("• " + p.en + " (" + p.fa + ") - " + qtyText(cart[id]) + " lb × " + money(p.price) + " = " + money(cart[id] * p.price));
    });
    lines.push("", t("msg_total") + ": " + money(total()), "");
    lines.push(t("msg_name") + ": " + $("#oName").value.trim());
    lines.push(t("msg_phone") + ": " + $("#oPhone").value.trim());
    if ($("#oNote").value.trim()) lines.push(t("msg_note") + ": " + $("#oNote").value.trim());
    return lines.join("\n");
  }
  function sent() { var m = $("#cartMsg"); m.className = "form-msg ok"; m.textContent = t("sent_ok"); }
  $("#sendWa").addEventListener("click", function () {
    if (!checkForm()) return;
    window.open(waLink(orderText(orderNo())), "_blank", "noopener"); sent();
  });
  $("#sendMail").addEventListener("click", function () {
    if (!checkForm()) return;
    var no = orderNo();
    location.href = "mailto:" + B.email + "?subject=" + encodeURIComponent(t("order_no") + " " + no + " - " + B.name) + "&body=" + encodeURIComponent(orderText(no));
    sent();
  });
  $("#printOrder").addEventListener("click", function () {
    var no = orderNo(), rows = Object.keys(cart).map(function (id) {
      var p = byId[id];
      return "<tr><td>" + esc(p.en) + " · " + esc(p.fa) + '</td><td class="n">' + qtyText(cart[id]) + ' lb</td><td class="n">' + money(p.price) + '</td><td class="n">' + money(cart[id] * p.price) + "</td></tr>";
    }).join("");
    $("#printArea").innerHTML = '<img class="logo" src="brand/logo-horizontal.svg" alt="">' +
      "<h1>" + esc(t("cart_title")) + "</h1><p>" + esc(t("order_no")) + ": " + no + " · " + new Date().toLocaleDateString() + "<br>" +
      esc(t("msg_name")) + ": " + esc($("#oName").value) + " · " + esc(t("msg_phone")) + ": " + esc($("#oPhone").value) +
      ($("#oNote").value ? "<br>" + esc(t("msg_note")) + ": " + esc($("#oNote").value) : "") + "</p>" +
      "<table><thead><tr><th>" + esc(t("th_item")) + '</th><th class="n">' + esc(t("qty")) + '</th><th class="n">' + esc(t("per_lb")) + '</th><th class="n"></th></tr></thead><tbody>' + rows +
      '<tr class="tot"><td colspan="3">' + esc(t("subtotal")) + '</td><td class="n">' + money(total()) + "</td></tr></tbody></table>" +
      "<p>" + esc(t("cart_note")) + "</p><p>" + esc(B.name) + " · " + esc(B.street + ", " + B.city) + " · " + B.phones.join(" / ") + " · " + esc(B.email) + "</p>";
    window.print();
  });
  $("#clearCart").addEventListener("click", function () { cart = {}; save(); renderCart(); });

  /* ---------- drawer / modal ---------- */
  var lastFocus = null, openId = null;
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
    ["#drawer", "#overlay", "#modal"].forEach(function (s) { if (!$(s).hidden) hide($(s)); });
    openId = null; document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  $("#cartBtn").addEventListener("click", openCart);
  $("#overlay").addEventListener("click", closeAll);
  $$("[data-close]").forEach(function (b) { b.addEventListener("click", closeAll); });
  $("#modal").addEventListener("click", function (e) { if (e.target.id === "modal") closeAll(); });

  var modalQty = 1;
  function fillModal(id, resetQty) {
    var p = byId[id];
    if (resetQty) modalQty = cardQty[id] || 1;
    $("#mNum").textContent = (p.n < 10 ? "0" : "") + p.n + " · " + (/dried/i.test(p.section) ? t("sec_dried") : p.section);
    $("#mTitle").textContent = name(p);
    $("#mLocal").textContent = altName(p);
    $("#mLocal").dir = lang === "en" ? "rtl" : "ltr";
    $("#mAbout").textContent = (p.about && (p.about[lang] || p.about.en)) || "";
    $("#mPrice").innerHTML = '<div class="row"><span>' + esc(t("th_retail")) + "</span><b>" + money(p.price) + " " + esc(t("per_lb")) + "</b></div>" +
      (p.bulk ? '<div class="row gold"><span>' + esc(t("th_bulk")) + "</span><b>" + money(p.bulk) + " " + esc(t("per_lb")) + "</b></div>" : "");
    var pics = p.gallery.length ? p.gallery : [pic(p)];
    var big = $("#mImg"); if (resetQty || !big.src) big.src = pics[0]; big.alt = p.en; big.classList.toggle("noimg", !p.img);
    $("#mThumbs").innerHTML = "";
    if (pics.length > 1) pics.forEach(function (src) {
      var b = document.createElement("button");
      b.type = "button"; b.innerHTML = '<img src="' + src + '" alt="">';
      if (big.getAttribute("src") === src) b.classList.add("on");
      b.addEventListener("click", function () { big.src = src; $$("#mThumbs button").forEach(function (x) { x.classList.toggle("on", x === b); }); });
      $("#mThumbs").appendChild(b);
    });
    var st = $("#mStep"), ns = stepper(modalQty, function (v) { modalQty = v; });
    ns.id = "mStep"; st.parentNode.replaceChild(ns, st);
    $("#mAdd span").textContent = t("add");
  }
  function openModal(id) { openId = id; fillModal(id, true); show($("#modal")); setTimeout(function () { $("#modal .m-close").focus(); }, 60); }
  $("#mAdd").addEventListener("click", function () { var id = openId; addToCart(id, modalQty); closeAll(); });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { closeMenu(); if (!$("#drawer").hidden || !$("#modal").hidden) closeAll(); }
  });

  /* ---------- wholesale quote ---------- */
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
  $("#quoteForm").addEventListener("submit", function (e) {
    e.preventDefault(); if (!quoteOk()) return;
    window.open(waLink(quoteText()), "_blank", "noopener");
    var m = $("#quoteMsg"); m.className = "form-msg ok"; m.textContent = t("sent_ok");
  });
  $("#quoteMail").addEventListener("click", function () {
    if (!quoteOk()) return;
    location.href = "mailto:" + B.email + "?subject=" + encodeURIComponent(t("msg_whole") + " - " + B.name) + "&body=" + encodeURIComponent(quoteText());
    var m = $("#quoteMsg"); m.className = "form-msg ok"; m.textContent = t("sent_ok");
  });

  /* ---------- header, menu, scroll ---------- */
  var top = $("#top"), toTop = $("#toTop"), waFloat = $("#waFloat"), menuBtn = $("#menuBtn"), navEl = $("#nav");
  function onScroll() {
    var y = window.scrollY || document.documentElement.scrollTop;
    top.classList.toggle("solid", y > 40 || navEl.classList.contains("open"));
    toTop.classList.toggle("show", y > 700);
    waFloat.classList.toggle("show", y > 400);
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
    var links = {}; $$("#nav a").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) $$("#nav a").forEach(function (a) { a.classList.toggle("on", a === links[e.target.id]); });
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    ["hero", "shop", "wholesale", "how", "about", "faq", "contact"].forEach(function (id) { so.observe(document.getElementById(id)); });
  } else {
    $$(".reveal").forEach(function (el) { el.classList.add("in"); }); seen = true;
  }

  fillStatic();
  applyLang();
  onScroll();
})();
