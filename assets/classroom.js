/* 강의실: 입장코드 → 교안 뷰어
   강의실은 두 곳에서 찾습니다.
   1) 관리자 페이지에서 만든 강의실 (Firebase / 데모: 이 브라우저)
   2) data/classes.js 에 적은 강의실 (lessons 폴더의 .md 파일) */
(function () {
  var S = window.SITE || {};
  var $ = function (id) { return document.getElementById(id); };
  var up = window.classStoreUp;

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function getJ(k, d) { try { return JSON.parse(get(k)) || d; } catch (e) { return d; } }
  function toast(msg) { var t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove("show"); }, 1800); }
  function staticClass(code) { return (window.CLASSES || []).filter(function (c) { return up(c.code) === up(code); })[0]; }

  /* ---------- 강의실 찾기 ---------- */
  function lookup(code) {
    code = up(code);
    if (!code) return Promise.resolve({ err: "입장코드를 적어 주세요." });
    return window.classStore().then(function (store) {
      return store.get(code).catch(function () { return null; }).then(function (meta) {
        if (meta) {
          if (meta.open === false) return { err: "지금은 입장할 수 없는 강의실이에요. 강사님께 문의해 주세요." };
          return store.sessions(code).then(function (mds) {
            var imgCache = {};
            return {
              cls: meta, source: "db",
              md: function (s) { return Promise.resolve(mds[s.id] || "# " + s.title + "\n\n아직 내용이 없어요."); },
              image: function (id) { return imgCache[id] || (imgCache[id] = store.getImage(code, id).catch(function () { return null; })); }
            };
          });
        }
        var c = staticClass(code);
        if (c) return {
          cls: c, source: "file",
          md: function (s) {
            return fetch(s.file).then(function (r) { if (!r.ok) throw 0; return r.text(); })
              .catch(function () { return "# " + s.title + "\n\n> [!WARN] 교안 파일을 찾지 못했어요\n> `" + s.file + "` 경로를 확인해 주세요."; });
          },
          image: null
        };
        return { err: "입장코드를 다시 확인해 주세요." };
      });
    }).catch(function (e) { console.error(e); return { err: "강의실 정보를 불러오지 못했어요. 잠시 뒤 다시 해 주세요." }; });
  }

  /* ---------- 입장 화면 ---------- */
  var params = new URLSearchParams(location.search);
  var codeParam = params.get("code");
  $("g-code").value = up(codeParam || get("cr:code") || "");
  $("g-name").value = get("cr:name") || "";

  function busy(on) {
    var b = $("gate").querySelector("button[type=submit]");
    b.disabled = on; b.textContent = on ? "확인하는 중…" : "입장하기";
  }
  function tryEnter(code, name, auto) {
    $("g-err").textContent = "";
    if (!name) { if (!auto) $("g-err").textContent = "이름을 적어 주세요."; showGate(); return; }
    busy(true);
    lookup(code).then(function (r) {
      busy(false);
      if (r.err) { $("g-err").textContent = r.err; set("cr:code", null); showGate(); return; }
      set("cr:code", up(r.cls.code)); set("cr:name", name);
      enter(r);
    });
  }
  function showGate() {
    document.body.classList.remove("in-class");
    $("gate-wrap").hidden = false; $("app").hidden = true;
  }
  $("gate").addEventListener("submit", function (e) {
    e.preventDefault();
    tryEnter($("g-code").value, $("g-name").value.trim(), false);
  });

  var autoCode = codeParam || get("cr:code");
  if (autoCode && get("cr:name")) tryEnter(autoCode, get("cr:name"), true);
  else showGate();

  /* ---------- 강의실 ---------- */
  var R, C, flat = [], cur = -1, spy = null, store = {}, uiReady = false;

  function enter(r) {
    R = r; C = r.cls;
    document.body.classList.add("in-class");
    $("gate-wrap").hidden = true;
    $("app").hidden = false;
    document.title = C.title + " · " + (S.name || "배움터");
    $("site-name").textContent = S.name || "배움터";
    $("c-title").textContent = C.title;
    $("c-sub").textContent = (C.subtitle ? C.subtitle + " · " : "") + get("cr:name") + "님";
    $("board-btn").href = "board.html?code=" + encodeURIComponent(C.code);
    $("board-btn").hidden = !C.board;
    if (C.surveyUrl) { $("survey-btn").href = C.surveyUrl; $("survey-btn").hidden = false; } else $("survey-btn").hidden = true;
    store.ws = "cr:ws:" + up(C.code); store.memo = "cr:memo:" + up(C.code); store.last = "cr:last:" + up(C.code);

    flat = [];
    (C.days || []).forEach(function (d, di) {
      (d.sessions || []).forEach(function (s, si) {
        flat.push({ day: di, dayTitle: d.title, idx: si, title: s.title, s: s, md: "", info: { heads: [], blocks: [] } });
      });
    });
    $("doc").innerHTML = '<p class="muted">교안을 불러오는 중…</p>';
    $("tabs").innerHTML = ""; $("toc").innerHTML = "";
    if (!flat.length) { $("doc").innerHTML = "<h1>" + esc(C.title) + '</h1><p class="muted">아직 올라온 교안이 없어요.</p>'; initUI(); return; }
    Promise.all(flat.map(function (f) { return R.md(f.s).then(function (t) { f.md = t; }); })).then(function () {
      flat.forEach(function (f, i) { f.info = Lesson.parse(f.md, "h" + i + "-"); });
      initUI();
      var h = location.hash.match(/^#s(\d+)-(\d+)$/), start = 0;
      if (h) start = indexOf(+h[1] - 1, +h[2] - 1);
      else if (get(store.last) != null) start = Math.min(+get(store.last) || 0, flat.length - 1);
      show(Math.max(0, start));
    });
  }
  function indexOf(d, s) { for (var i = 0; i < flat.length; i++) if (flat[i].day === d && flat[i].idx === s) return i; return 0; }

  var tocMode = "all";
  function initUI() {
    renderToc(); updateWsCount();
    if (uiReady) return;
    uiReady = true;
    $("q").addEventListener("input", renderToc);
    $("q").addEventListener("keydown", function (e) { if (e.key === "Escape") { $("q").value = ""; renderToc(); } });
    $("qmode").addEventListener("click", function (e) {
      var m = e.target.getAttribute("data-m"); if (!m) return;
      tocMode = m;
      $("qmode").querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b === e.target); });
      renderToc();
    });
    $("toc").addEventListener("click", function (e) {
      var a = e.target.closest("[data-go]"); if (!a) return;
      e.preventDefault();
      var p = a.getAttribute("data-go").split("|");
      show(+p[0], p[1] || null);
      if (matchMedia("(max-width:860px)").matches) $("app").classList.remove("side-open");
    });
    function setTs(v) { $("side").style.setProperty("--toc-size", v + "px"); $("toc-size-v").textContent = v + "px"; $("toc-size").value = v; set("cr:tocsize", v); }
    setTs(+(get("cr:tocsize") || 14));
    $("toc-size").addEventListener("input", function (e) { setTs(e.target.value); });

    $("side-btn").addEventListener("click", function () {
      if (matchMedia("(max-width:860px)").matches) $("app").classList.toggle("side-open");
      else $("app").classList.toggle("collapsed");
    });
    $("scroll").addEventListener("click", function () { $("app").classList.remove("side-open"); });

    var sizes = [15, 17, 19, 22], fi = Math.max(0, sizes.indexOf(+(get("cr:font") || 17)));
    $("doc").style.setProperty("--fs", sizes[fi] + "px");
    $("font-btn").addEventListener("click", function () {
      fi = (fi + 1) % sizes.length; $("doc").style.setProperty("--fs", sizes[fi] + "px"); set("cr:font", sizes[fi]); toast("본문 글자 " + sizes[fi] + "px");
    });
    $("fs-btn").addEventListener("click", function () {
      try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () { toast("전체 화면을 쓸 수 없어요"); }); } catch (e) { toast("전체 화면을 쓸 수 없어요"); }
    });
    $("exit-btn").addEventListener("click", exitClass);

    function openPanel(id) { document.querySelectorAll(".panel").forEach(function (p) { p.classList.toggle("open", p.id === id && !p.classList.contains("open")); }); }
    $("ws-btn").addEventListener("click", function () { renderWs(); openPanel("ws-panel"); });
    $("memo-btn").addEventListener("click", function () { openPanel("memo-panel"); setTimeout(function () { $("memo").focus(); }, 200); });
    document.querySelectorAll(".panel [data-close]").forEach(function (b) { b.addEventListener("click", function () { b.closest(".panel").classList.remove("open"); }); });
    document.addEventListener("keydown", function (e) {
      if ($("app").hidden) return;
      if (e.key === "Escape") document.querySelectorAll(".panel.open").forEach(function (p) { p.classList.remove("open"); });
      if (e.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $("app").classList.remove("collapsed"); $("app").classList.add("side-open"); $("q").focus(); }
    });

    var memo = $("memo");
    memo.value = get(store.memo) || "";
    function memoInfo() { $("memo-info").textContent = "자동 저장 · " + memo.value.length + "자"; }
    memoInfo();
    memo.addEventListener("input", function () { set(store.memo, memo.value); memoInfo(); });
    $("memo-copy").addEventListener("click", function () {
      if (navigator.clipboard) navigator.clipboard.writeText(memo.value).then(function () { toast("메모를 복사했어요"); }, function () { memo.select(); toast("Ctrl+C로 복사하세요"); });
      else { memo.select(); toast("Ctrl+C로 복사하세요"); }
    });
    $("memo-dl").addEventListener("click", function () {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([memo.value], { type: "text/plain;charset=utf-8" }));
      a.download = C.title.replace(/[^\w가-힣 .-]/g, "") + " 메모.txt";
      document.body.appendChild(a); a.click(); a.remove();
    });

    $("ws-body").addEventListener("change", function (e) { var id = e.target.getAttribute("data-ws"); if (id) toggleStep(id, e.target.checked); });
    $("ws-body").addEventListener("click", function (e) {
      var a = e.target.closest("[data-go]"); if (!a) return;
      e.preventDefault(); var p = a.getAttribute("data-go").split("|"); show(+p[0], p[1]);
      $("ws-panel").classList.remove("open");
    });
    $("doc").addEventListener("click", onDocClick);
    window.addEventListener("hashchange", function () {
      var h = location.hash.match(/^#s(\d+)-(\d+)$/); if (h) { var i = indexOf(+h[1] - 1, +h[2] - 1); if (i !== cur) show(i); }
    });
  }

  function exitClass() {
    set("cr:code", null);
    document.querySelectorAll(".panel.open").forEach(function (p) { p.classList.remove("open"); });
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
    location.replace("classroom.html");
  }

  function renderToc() {
    var q = $("q").value.trim().toLowerCase(), html = "";
    if (!q) {
      var lastDay = -1, done = wsDone();
      flat.forEach(function (f, i) {
        if (f.day !== lastDay) { lastDay = f.day; html += '<div class="day">' + esc(f.dayTitle) + "</div>"; }
        html += '<a href="#" class="ses" data-go="' + i + '" data-ses="' + i + '">' + esc(f.title) + "</a>";
        f.info.heads.forEach(function (h) {
          html += '<a href="#" class="h' + h.level + (h.step && done[h.id] ? " done" : "") + '" data-go="' + i + "|" + h.id + '" data-h="' + h.id + '">' + esc(h.text) + "</a>";
        });
      });
    } else {
      var res = [];
      var mk = function (s) { var i = s.toLowerCase().indexOf(q); if (i < 0) return esc(s); return esc(s.slice(0, i)) + "<mark>" + esc(s.slice(i, i + q.length)) + "</mark>" + esc(s.slice(i + q.length)); };
      flat.forEach(function (f, i) {
        if (tocMode !== "body") {
          if (f.title.toLowerCase().indexOf(q) > -1) res.push('<a href="#" class="res" data-go="' + i + '"><small>' + esc(f.dayTitle) + "</small>" + mk(f.title) + "</a>");
          f.info.heads.forEach(function (h) {
            if (h.text.toLowerCase().indexOf(q) > -1) res.push('<a href="#" class="res" data-go="' + i + "|" + h.id + '"><small>' + esc(f.title) + "</small>" + mk(h.text) + "</a>");
          });
        }
        if (tocMode !== "title") {
          f.info.blocks.forEach(function (b) {
            var k = b.text.toLowerCase().indexOf(q); if (k < 0) return;
            var from = Math.max(0, k - 24), snip = (from ? "…" : "") + b.text.slice(from, k + q.length + 40) + (k + q.length + 40 < b.text.length ? "…" : "");
            res.push('<a href="#" class="res" data-go="' + i + (b.head ? "|" + b.head.id : "") + '"><small>' + esc(f.title) + (b.head ? " › " + esc(b.head.text) : "") + "</small><span>" + mk(snip) + "</span></a>");
          });
        }
      });
      html = res.length ? '<div class="day">검색 결과 ' + res.length + "건</div>" + res.join("") : '<div class="day">검색 결과가 없어요</div>';
    }
    $("toc").innerHTML = html;
    markToc();
  }
  var activeHead = null;
  function markToc() {
    $("toc").querySelectorAll(".on").forEach(function (a) { a.classList.remove("on"); });
    var a = activeHead && $("toc").querySelector('[data-h="' + activeHead + '"]');
    if (!a) a = $("toc").querySelector('[data-ses="' + cur + '"]');
    if (a) { a.classList.add("on"); var box = $("toc"), r = a.offsetTop - box.offsetTop; if (r < box.scrollTop || r > box.scrollTop + box.clientHeight - 40) box.scrollTop = r - 80; }
  }

  function show(i, headId) {
    if (!flat[i]) return;
    var f = flat[i], changed = i !== cur;
    cur = i; set(store.last, i);
    try { history.replaceState(null, "", location.pathname + location.search + "#s" + (f.day + 1) + "-" + (f.idx + 1)); } catch (e) {}

    var days = C.days || [];
    var tabs = days.length > 1 ? '<select class="dsel" id="dsel" aria-label="회차 선택">' + days.map(function (d, di) { return '<option value="' + di + '"' + (di === f.day ? " selected" : "") + ">" + esc(d.title) + "</option>"; }).join("") + "</select>" : "";
    var n = 0;
    flat.forEach(function (g, gi) { if (g.day === f.day) { n++; tabs += '<button data-i="' + gi + '"' + (gi === i ? ' class="on"' : "") + "><small>" + ("0" + n).slice(-2) + "</small>" + esc(g.title) + "</button>"; } });
    $("tabs").innerHTML = tabs;
    $("tabs").querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { show(+b.getAttribute("data-i")); }); });
    var ds = $("dsel"); if (ds) ds.addEventListener("change", function () { show(indexOf(+ds.value, 0)); });
    var on = $("tabs").querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest", inline: "center" });

    if (changed) renderDoc(f, i);
    $("cb-day").textContent = f.dayTitle;
    $("cb-sec").textContent = f.title;

    if (headId) { var el = document.getElementById(headId); if (el) { $("scroll").style.scrollBehavior = "auto"; el.scrollIntoView(); $("scroll").style.scrollBehavior = ""; } }
    else if (changed) $("scroll").scrollTop = 0;
    activeHead = headId || null;
    markToc();
  }

  function renderDoc(f, i) {
    var doc = $("doc");
    Lesson.render(doc, f.md, {
      info: f.info,
      base: f.s.file ? f.s.file.replace(/[^/]*$/, "") : "",
      image: R.image,
      toast: toast
    });
    paintSteps();
    var nav = '<nav class="doc-nav">';
    if (flat[i - 1]) nav += '<button data-nav="' + (i - 1) + '"><small>← 이전</small>' + esc(flat[i - 1].title) + "</button>";
    if (flat[i + 1]) nav += '<button class="next" data-nav="' + (i + 1) + '"><small>다음 →</small>' + esc(flat[i + 1].title) + "</button>";
    doc.insertAdjacentHTML("beforeend", nav + "</nav>");

    $("otp").innerHTML = "<b>이 페이지</b>" + f.info.heads.map(function (h) { return '<a href="#' + h.id + '" class="h' + h.level + '" data-oh="' + h.id + '">' + esc(h.text) + "</a>"; }).join("");
    $("otp").onclick = function (e) { var a = e.target.closest("[data-oh]"); if (!a) return; e.preventDefault(); document.getElementById(a.getAttribute("data-oh")).scrollIntoView(); };
    if (spy) spy.disconnect();
    spy = new IntersectionObserver(function () {
      var heads = Array.prototype.slice.call(doc.querySelectorAll("h2[id],h3[id]")), top = $("scroll").getBoundingClientRect().top, pick = null;
      heads.forEach(function (h) { if (h.getBoundingClientRect().top - top < 140) pick = h; });
      if (!pick) pick = heads[0];
      if (!pick) return;
      activeHead = pick.id;
      var hi = f.info.heads.filter(function (h) { return h.id === pick.id; })[0];
      $("cb-sec").textContent = hi ? hi.text : f.title;
      $("otp").querySelectorAll("a").forEach(function (a) { a.classList.toggle("on", a.getAttribute("data-oh") === pick.id); });
      markToc();
    }, { root: $("scroll"), rootMargin: "0px 0px -60% 0px", threshold: [0, 1] });
    doc.querySelectorAll("h2[id],h3[id]").forEach(function (h) { spy.observe(h); });
  }

  function onDocClick(e) {
    var s = e.target.closest("[data-step]");
    if (s) { var id = s.getAttribute("data-step"); toggleStep(id, !wsDone()[id]); return; }
    var n = e.target.closest("[data-nav]");
    if (n) { show(+n.getAttribute("data-nav")); return; }
    var c = e.target.closest("[data-copy]");
    if (c && navigator.clipboard) navigator.clipboard.writeText(c.parentNode.querySelector("code").textContent).then(function () { toast("복사했어요"); }, function () { toast("복사하지 못했어요"); });
  }

  /* ---------- 워크시트 ---------- */
  function wsDone() { return getJ(store.ws, {}); }
  function toggleStep(id, on) {
    var d = wsDone(); if (on) d[id] = 1; else delete d[id];
    set(store.ws, JSON.stringify(d));
    paintSteps(); updateWsCount(); renderToc();
    if ($("ws-panel").classList.contains("open")) renderWs();
    if (on) toast("완료했어요 ✓");
  }
  function allSteps() { var a = []; flat.forEach(function (f, i) { f.info.heads.forEach(function (h) { if (h.step) a.push({ f: f, i: i, h: h }); }); }); return a; }
  function updateWsCount() {
    var all = allSteps(), d = wsDone(), n = all.filter(function (s) { return d[s.h.id]; }).length;
    $("ws-cnt").textContent = n + "/" + all.length;
    $("ws-btn").hidden = !all.length;
  }
  function paintSteps() {
    var d = wsDone();
    document.querySelectorAll("[data-step]").forEach(function (b) {
      var on = !!d[b.getAttribute("data-step")];
      b.setAttribute("aria-pressed", on); b.textContent = on ? "✓ 완료" : "완료하기";
    });
  }
  function renderWs() {
    var all = allSteps(), d = wsDone(), n = all.filter(function (s) { return d[s.h.id]; }).length, html = "", last = null;
    html += '<div style="display:flex;justify-content:space-between;font-size:14px"><span>전체 진도</span><b>' + n + " / " + all.length + "</b></div>";
    html += '<div class="ws-bar"><i style="width:' + (all.length ? n / all.length * 100 : 0) + '%"></i></div>';
    all.forEach(function (s) {
      if (s.f !== last) { if (last) html += "</div>"; last = s.f; html += '<div class="ws-group"><b>' + esc(s.f.dayTitle + " · " + s.f.title) + "</b>"; }
      html += '<label class="ws-item"><input type="checkbox" data-ws="' + s.h.id + '"' + (d[s.h.id] ? " checked" : "") + '><a href="#" data-go="' + s.i + "|" + s.h.id + '">' + esc(s.h.text) + "</a></label>";
    });
    if (last) html += "</div>";
    $("ws-body").innerHTML = html || '<p class="muted">이 강의에는 STEP이 없어요.</p>';
  }
})();
