/* 강의실: 입장코드 → 마크다운 교안 뷰어 */
(function () {
  var S = window.SITE || {};
  var CLASSES = window.CLASSES || [];
  var $ = function (id) { return document.getElementById(id); };

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function getJ(k, d) { try { return JSON.parse(get(k)) || d; } catch (e) { return d; } }
  function toast(msg) { var t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove("show"); }, 1800); }
  function findClass(code) {
    code = String(code || "").trim().toUpperCase();
    return CLASSES.filter(function (c) { return String(c.code).toUpperCase() === code; })[0];
  }
  function strip(s) { return String(s).replace(/[`*_~]/g, "").replace(/\[(.*?)\]\(.*?\)/g, "$1").trim(); }

  /* ---------- 입장 ---------- */
  var params = new URLSearchParams(location.search);
  var codeParam = params.get("code");
  if (codeParam) $("g-code").value = codeParam.toUpperCase();
  $("g-name").value = get("cr:name") || "";

  $("gate").addEventListener("submit", function (e) {
    e.preventDefault();
    var c = findClass($("g-code").value), name = $("g-name").value.trim();
    if (!c) { $("g-err").textContent = "입장코드를 다시 확인해 주세요."; $("g-code").focus(); return; }
    if (!name) { $("g-err").textContent = "이름을 적어 주세요."; return; }
    set("cr:code", c.code); set("cr:name", name);
    enter(c);
  });

  var saved = findClass(get("cr:code"));
  if (saved && get("cr:name") && (!codeParam || findClass(codeParam) === saved)) enter(saved);
  else if (codeParam && findClass(codeParam) && get("cr:name")) { set("cr:code", findClass(codeParam).code); enter(findClass(codeParam)); }

  /* ---------- 상태 ---------- */
  var C, flat = [], cur = -1, spy = null;
  var store = {};

  function enter(c) {
    C = c;
    document.body.classList.add("in-class");
    $("gate-wrap").hidden = true;
    $("app").hidden = false;
    document.title = c.title + " · " + (S.name || "배움터");
    $("site-name").textContent = S.name || "배움터";
    $("c-title").textContent = c.title;
    $("c-sub").textContent = c.subtitle || "";
    $("board-btn").href = "board.html?code=" + encodeURIComponent(c.code);
    if (c.surveyUrl) $("survey-btn").href = c.surveyUrl; else $("survey-btn").hidden = true;
    if (!c.board) $("board-btn").hidden = true;
    store.ws = "cr:ws:" + c.code; store.memo = "cr:memo:" + c.code; store.last = "cr:last:" + c.code;

    flat = [];
    (c.days || []).forEach(function (d, di) {
      (d.sessions || []).forEach(function (s, si) {
        flat.push({ day: di, dayTitle: d.title, idx: si, title: s.title, file: s.file, md: "", heads: [], blocks: [] });
      });
    });
    $("doc").innerHTML = '<p class="muted">교안을 불러오는 중…</p>';
    Promise.all(flat.map(function (f) {
      return fetch(f.file).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then(function (t) { f.md = t; }, function () { f.md = "# " + f.title + "\n\n> [!WARN] 교안 파일을 찾지 못했어요\n> `" + f.file + "` 경로를 확인해 주세요."; });
    })).then(function () {
      flat.forEach(function (f, i) { parse(f, i); });
      initUI();
      var h = location.hash.match(/^#s(\d+)-(\d+)$/), start = 0;
      if (h) start = indexOf(+h[1] - 1, +h[2] - 1);
      else if (get(store.last) != null) start = Math.min(+get(store.last) || 0, flat.length - 1);
      show(Math.max(0, start));
    });
  }
  function indexOf(d, s) { for (var i = 0; i < flat.length; i++) if (flat[i].day === d && flat[i].idx === s) return i; return 0; }

  /* ---------- 마크다운 구조 읽기 (목차·검색·워크시트용) ---------- */
  function parse(f, si) {
    var lines = f.md.split(/\r?\n/), fence = false, n = 0, head = null, buf = [];
    function flush() { var t = strip(buf.join(" ")).replace(/\s+/g, " ").trim(); if (t) f.blocks.push({ head: head, text: t }); buf = []; }
    lines.forEach(function (ln) {
      if (/^\s*(```|~~~)/.test(ln)) { fence = !fence; return; }
      var m = !fence && ln.match(/^(#{1,3})\s+(.*)$/);
      if (m && m[1].length > 1) {
        flush();
        head = { level: m[1].length, text: strip(m[2]), id: "h" + si + "-" + (n++) };
        head.step = head.level === 3 && /^STEP\b/i.test(head.text);
        f.heads.push(head);
      } else if (m) { /* h1: 차시 제목 */ }
      else buf.push(ln.replace(/^>\s?\[!\w+\]\s*/, "").replace(/^[>\-|#\s]+/, "").replace(/\|/g, " ").replace(/^Q\.\s*/, ""));
    });
    flush();
  }

  /* ---------- 화면 ---------- */
  var tocMode = "all";
  function initUI() {
    renderToc();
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
    var ts = +(get("cr:tocsize") || 14);
    function setTs(v) { $("side").style.setProperty("--toc-size", v + "px"); $("toc-size-v").textContent = v + "px"; $("toc-size").value = v; set("cr:tocsize", v); }
    setTs(ts);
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
      try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast("전체 화면을 쓸 수 없어요"); }
    });
    $("exit-btn").addEventListener("click", function () {
      set("cr:code", null); location.href = "classroom.html";
    });

    // 패널
    function openPanel(id) { document.querySelectorAll(".panel").forEach(function (p) { p.classList.toggle("open", p.id === id && !p.classList.contains("open")); }); }
    $("ws-btn").addEventListener("click", function () { renderWs(); openPanel("ws-panel"); });
    $("memo-btn").addEventListener("click", function () { openPanel("memo-panel"); setTimeout(function () { $("memo").focus(); }, 200); });
    document.querySelectorAll(".panel [data-close]").forEach(function (b) { b.addEventListener("click", function () { b.closest(".panel").classList.remove("open"); }); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") document.querySelectorAll(".panel.open").forEach(function (p) { p.classList.remove("open"); });
      if (e.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $("app").classList.remove("collapsed"); $("app").classList.add("side-open"); $("q").focus(); }
    });

    // 메모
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

    $("ws-body").addEventListener("change", function (e) {
      var id = e.target.getAttribute("data-ws"); if (!id) return;
      toggleStep(id, e.target.checked);
    });
    $("ws-body").addEventListener("click", function (e) {
      var a = e.target.closest("[data-go]"); if (!a) return;
      e.preventDefault(); var p = a.getAttribute("data-go").split("|"); show(+p[0], p[1]);
      $("ws-panel").classList.remove("open");
    });
    window.addEventListener("hashchange", function () {
      var h = location.hash.match(/^#s(\d+)-(\d+)$/); if (h) { var i = indexOf(+h[1] - 1, +h[2] - 1); if (i !== cur) show(i); }
    });
    $("doc").addEventListener("click", onDocClick);
    updateWsCount();
  }

  /* 목차 / 검색 결과 */
  function renderToc() {
    var q = $("q").value.trim().toLowerCase(), html = "";
    if (!q) {
      var lastDay = -1, done = wsDone();
      flat.forEach(function (f, i) {
        if (f.day !== lastDay) { lastDay = f.day; html += '<div class="day">' + esc(f.dayTitle) + "</div>"; }
        html += '<a href="#" class="ses" data-go="' + i + '" data-ses="' + i + '">' + esc(f.title) + "</a>";
        f.heads.forEach(function (h) {
          html += '<a href="#" class="h' + h.level + (h.step && done[h.id] ? " done" : "") + '" data-go="' + i + "|" + h.id + '" data-h="' + h.id + '">' + esc(h.text) + "</a>";
        });
      });
    } else {
      var res = [];
      function mk(s) { var e = esc(s), i = s.toLowerCase().indexOf(q); if (i < 0) return e; return esc(s.slice(0, i)) + "<mark>" + esc(s.slice(i, i + q.length)) + "</mark>" + esc(s.slice(i + q.length)); }
      flat.forEach(function (f, i) {
        if (tocMode !== "body") {
          if (f.title.toLowerCase().indexOf(q) > -1) res.push('<a href="#" class="res" data-go="' + i + '"><small>' + esc(f.dayTitle) + "</small>" + mk(f.title) + "</a>");
          f.heads.forEach(function (h) {
            if (h.text.toLowerCase().indexOf(q) > -1) res.push('<a href="#" class="res" data-go="' + i + "|" + h.id + '"><small>' + esc(f.title) + "</small>" + mk(h.text) + "</a>");
          });
        }
        if (tocMode !== "title") {
          f.blocks.forEach(function (b) {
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

  /* ---------- 차시 보여 주기 ---------- */
  function resolve(src, file) {
    if (/^(https?:|data:|\/)/.test(src)) return src;
    return file.replace(/[^/]*$/, "") + src;
  }
  function show(i, headId) {
    if (!flat[i]) return;
    var f = flat[i], changed = i !== cur;
    cur = i; set(store.last, i);
    try { history.replaceState(null, "", "#s" + (f.day + 1) + "-" + (f.idx + 1)); } catch (e) {}

    // 차시 탭 (같은 회차)
    var days = C.days || [];
    var tabs = days.length > 1 ? '<select class="dsel" id="dsel" aria-label="회차 선택">' + days.map(function (d, di) { return '<option value="' + di + '"' + (di === f.day ? " selected" : "") + ">" + esc(d.title) + "</option>"; }).join("") + "</select>" : "";
    var n = 0;
    flat.forEach(function (g, gi) { if (g.day === f.day) { n++; tabs += '<button data-i="' + gi + '"' + (gi === i ? ' class="on"' : "") + "><small>" + ("0" + n).slice(-2) + "</small>" + esc(g.title) + "</button>"; } });
    $("tabs").innerHTML = tabs;
    $("tabs").querySelectorAll("button").forEach(function (b) { b.addEventListener("click", function () { show(+b.getAttribute("data-i")); }); });
    var ds = $("dsel"); if (ds) ds.addEventListener("change", function () { show(indexOf(+ds.value, 0)); });
    var on = $("tabs").querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest", inline: "center" });

    if (changed || !$("doc").children.length) renderDoc(f, i);
    $("cb-day").textContent = f.dayTitle;
    $("cb-sec").textContent = f.title;

    if (headId) { var el = document.getElementById(headId); if (el) { $("scroll").style.scrollBehavior = "auto"; el.scrollIntoView(); $("scroll").style.scrollBehavior = ""; } }
    else if (changed) $("scroll").scrollTop = 0;
    activeHead = headId || null;
    markToc();
  }

  function renderDoc(f, i) {
    var renderer = new marked.Renderer();
    renderer.image = function (href, title, text) {
      return '<figure><img src="' + esc(resolve(href, f.file)) + '" alt="' + esc(text) + '" loading="lazy">' + (text ? "<figcaption>" + esc(text) + "</figcaption>" : "") + "</figure>";
    };
    renderer.code = function (code, lang) {
      if (lang === "quiz") return '<div class="quiz" data-q="' + encodeURIComponent(code) + '"></div>';
      return false;
    };
    renderer.paragraph = function (text) {
      if (/^<figure>[\s\S]*<\/figure>$/.test(text.trim())) return text;
      return "<p>" + text + "</p>\n";
    };
    var doc = $("doc");
    doc.innerHTML = marked.parse(f.md, { renderer: renderer, gfm: true, breaks: false });

    // 제목 id (목차와 같은 순서)
    var k = 0;
    doc.querySelectorAll("h2,h3").forEach(function (h) {
      var info = f.heads[k++]; if (!info) return;
      h.id = info.id;
      if (info.step) {
        var b = document.createElement("button");
        b.className = "step-check"; b.setAttribute("data-step", info.id);
        h.appendChild(b);
      }
    });
    paintSteps();

    // 알림 상자 [!NOTE] [!TIP] [!WARN]
    doc.querySelectorAll("blockquote").forEach(function (bq) {
      var p = bq.querySelector("p"); if (!p) return;
      var m = p.innerHTML.match(/^\[!(NOTE|TIP|WARN|WARNING|IMPORTANT)\]\s*([^\n<]*)(\n|<br>)?/i);
      if (!m) return;
      var kind = m[1].toUpperCase(), label = m[2] || { NOTE: "참고", TIP: "도움말", WARN: "주의", WARNING: "주의", IMPORTANT: "중요" }[kind];
      bq.className = "callout " + (kind === "TIP" ? "tip" : /WARN/.test(kind) ? "warn" : "note");
      p.innerHTML = '<span class="ct">' + label + "</span>" + p.innerHTML.slice(m[0].length);
    });
    // 바깥 링크는 새 창
    doc.querySelectorAll("a[href]").forEach(function (a) { if (/^https?:/.test(a.getAttribute("href"))) { a.target = "_blank"; a.rel = "noopener"; } });
    // 코드 복사
    doc.querySelectorAll("pre").forEach(function (pre) {
      var b = document.createElement("button"); b.className = "copy"; b.textContent = "복사"; b.setAttribute("data-copy", "1"); pre.appendChild(b);
    });
    // 퀴즈
    doc.querySelectorAll(".quiz").forEach(function (qz, qi) { buildQuiz(qz, decodeURIComponent(qz.getAttribute("data-q")), i + "-" + qi); });

    // 이전/다음
    var nav = '<nav class="doc-nav">';
    if (flat[i - 1]) nav += '<button data-nav="' + (i - 1) + '"><small>← 이전</small>' + esc(flat[i - 1].title) + "</button>";
    if (flat[i + 1]) nav += '<button class="next" data-nav="' + (i + 1) + '"><small>다음 →</small>' + esc(flat[i + 1].title) + "</button>";
    doc.insertAdjacentHTML("beforeend", nav + "</nav>");

    // 이 페이지 목차 + 스크롤 따라가기
    $("otp").innerHTML = "<b>이 페이지</b>" + f.heads.map(function (h) { return '<a href="#' + h.id + '" class="h' + h.level + '" data-oh="' + h.id + '">' + esc(h.text) + "</a>"; }).join("");
    $("otp").onclick = function (e) { var a = e.target.closest("[data-oh]"); if (!a) return; e.preventDefault(); document.getElementById(a.getAttribute("data-oh")).scrollIntoView(); };
    if (spy) spy.disconnect();
    var vis = {};
    spy = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) { vis[en.target.id] = en.isIntersecting ? en.boundingClientRect.top : undefined; });
      var heads = Array.prototype.slice.call(doc.querySelectorAll("h2[id],h3[id]")), top = $("scroll").getBoundingClientRect().top, pick = null;
      heads.forEach(function (h) { if (h.getBoundingClientRect().top - top < 140) pick = h; });
      if (!pick) pick = heads[0];
      if (!pick) return;
      activeHead = pick.id;
      var hi = f.heads.filter(function (h) { return h.id === pick.id; })[0];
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
    if (c) {
      var txt = c.parentNode.querySelector("code").textContent;
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast("복사했어요"); }, function () { toast("복사하지 못했어요"); });
    }
  }

  /* ---------- 퀴즈 ---------- */
  function buildQuiz(box, src, key) {
    var qs = [], q = null;
    src.split(/\r?\n/).forEach(function (ln) {
      var t = ln.trim(); if (!t) return;
      var m;
      if ((m = t.match(/^Q\.?\s*(.*)$/))) { q = { q: m[1], opts: [], exp: "" }; qs.push(q); }
      else if (q && (m = t.match(/^-\s*(\[x\]\s*)?(.*)$/i))) q.opts.push({ t: m[2], ok: !!m[1] });
      else if (q && (m = t.match(/^>\s*(.*)$/))) q.exp += (q.exp ? " " : "") + m[1];
    });
    box.innerHTML = qs.map(function (q, qi) {
      return '<div class="qz" data-k="' + key + "-" + qi + '"><div class="q"><em>Q' + (qi + 1) + "</em>" + esc(q.q) + "</div>" +
        q.opts.map(function (o, oi) { return '<button data-oi="' + oi + '"' + (o.ok ? ' data-ok="1"' : "") + ">" + esc(o.t) + "</button>"; }).join("") +
        '<div class="exp">💡 ' + esc(q.exp || "") + "</div></div>";
    }).join("");
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-oi]"); if (!b) return;
      var card = b.closest(".qz");
      card.querySelectorAll("button").forEach(function (x) { x.disabled = true; if (x.getAttribute("data-ok")) x.classList.add("right"); });
      if (!b.getAttribute("data-ok")) b.classList.add("wrong");
      card.classList.add("answered");
      toast(b.getAttribute("data-ok") ? "정답이에요! 👏" : "아쉬워요. 해설을 확인해 보세요");
    });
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
  function allSteps() { var a = []; flat.forEach(function (f, i) { f.heads.forEach(function (h) { if (h.step) a.push({ f: f, i: i, h: h }); }); }); return a; }
  function updateWsCount() {
    var all = allSteps(), d = wsDone(), n = all.filter(function (s) { return d[s.h.id]; }).length;
    $("ws-cnt").textContent = n + "/" + all.length;
    if (!all.length) $("ws-btn").hidden = true;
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
