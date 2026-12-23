/* 관리자: 강의실(입장코드)·교안·소통 보드 관리 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var up = window.classStoreUp, nid = window.classStoreId;
  var ME = { role: null, email: null }, adminsCache = [];
  var ST, M = null, mds = {}, curSid = null, imgCache = {}, listCache = [];
  /* 입장코드: 영문과 숫자를 모두 섞어 6~20자 (- 사용 가능) */
  var CODE_RE = /^[A-Z0-9-]{6,20}$/;
  function strongCode(c) { c = up(c); return CODE_RE.test(c) && /[A-Z]/.test(c) && /[0-9]/.test(c); }
  var COLORS = ["#3d2c6e", "#24477a", "#1f6b5a", "#8a3b2e", "#2d3a4a", "#6b4e16"];

  function toast(msg) { var t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove("show"); }, 2200); }
  function fail(e) { console.error(e); toast((e && e.message) || "처리하지 못했어요. 권한과 연결을 확인해 주세요."); }
  function setLS(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function classLink(code) { return location.href.replace(/admin\.html.*$/, "") + "classroom.html?code=" + encodeURIComponent(code); }
  $("site-name").textContent = (window.SITE || {}).name || "배움터";

  /* ---------- 묻기 창 ---------- */
  function ask(o) {
    return new Promise(function (resolve) {
      $("ask-h").textContent = o.title; $("ask-p").textContent = o.text || "";
      $("ask-in").hidden = !o.input; $("ask-in").classList.toggle("code", !!o.code); $("ask-in").value = o.value || ""; $("ask-in").placeholder = o.placeholder || "";
      $("ask-err").textContent = "";
      $("ask-ok").textContent = o.ok || "확인";
      $("ask-ok").style.background = o.danger ? "var(--bad)" : "";
      var d = $("ask");
      function done(v) { d.close(); $("ask-form").onsubmit = null; $("ask-no").onclick = null; resolve(v); }
      $("ask-form").onsubmit = function (e) {
        e.preventDefault();
        if (!o.input) return done(true);
        var v = $("ask-in").value.trim();
        var err = o.validate ? o.validate(v) : "";
        if (err) { $("ask-err").textContent = err; return; }
        done(v);
      };
      $("ask-no").onclick = function () { done(null); };
      d.showModal();
      if (o.input) setTimeout(function () { $("ask-in").focus(); $("ask-in").select(); }, 30);
    });
  }
  function askCode(title, text) {
    return ask({ title: title, text: text, input: true, code: true, placeholder: "예: HWP27A (영문+숫자 6자 이상)", ok: "다음",
      validate: function (v) { return strongCode(v) ? "" : "영문과 숫자를 섞어 6~20자로 적어 주세요. (예: HWP27A, EXCEL-2027)"; } })
      .then(function (v) {
        if (!v) return null;
        v = up(v);
        return ST.get(v).then(function (ex) {
          if (ex || (window.CLASSES || []).some(function (c) { return up(c.code) === v; })) { toast("이미 쓰고 있는 입장코드예요"); return null; }
          return v;
        });
      });
  }

  /* ---------- 시작 · 로그인 ---------- */
  window.classStore({ anonymous: false }).then(function (store) {
    ST = store;
    var demo = ST.mode === "demo";
    $("mode").className = "mg-mode" + (demo ? " demo" : "");
    $("mode").innerHTML = "<i></i>" + (demo ? "데모 모드 (이 브라우저에만 저장)" : "Firebase 연결됨");
    $("login-desc").innerHTML = demo
      ? "아직 Firebase가 연결되지 않아 <b>데모 모드</b>예요. 저장한 내용은 이 브라우저에서만 보여요.<br>최고관리자는 <code>DEMO_TEACHER_CODE</code>(기본 <code>teacher</code>), 일반관리자는 이메일을 적어요(처음이면 신청 화면이 나와요)."
      : "관리자로 등록된 Google 계정으로 로그인해 주세요.";
    $("login-demo").hidden = !demo;
    $("login-btn").textContent = demo ? "로그인" : "Google 계정으로 로그인";
    ST.onAuth(function (u) {
      ME = u;
      $("who").textContent = u.teacher ? (u.role === "super" ? "" : (u.name ? u.name + " · " : "")) + "UID " + String(u.uid || "").slice(0, 6) + "…" : "";
      $("who").title = u.uid ? "내 사용자 UID: " + u.uid : "";
      $("logout").hidden = !u.teacher;
      $("role-badge").textContent = u.role === "super" ? "최고관리자" : u.role === "manager" ? "일반관리자" : "관리자";
      document.body.classList.toggle("role-manager", u.role === "manager");
      if (u.teacher) showMain();
      else {
        mainShown = false;
        $("main").hidden = true; $("login").hidden = false;
        var signed = !!u.uid;
        $("login-form").hidden = signed; $("apply").hidden = !signed;
        if (signed) {
          $("apply-uid").textContent = u.uid;
          $("apply-name").value = $("apply-name").value || u.name || "";
          ST.myRequest().then(function (r) { $("apply-form").hidden = !!r; $("apply-wait").hidden = !r; });
        }
      }
    });
  }).catch(function (e) {
    fail(e); $("login").hidden = false; $("l-err").textContent = "Firebase에 연결하지 못했어요. firebase-config.js 설정을 확인해 주세요.";
  });

  $("apply").addEventListener("submit", function (e) {
    e.preventDefault();
    var name = $("apply-name").value.trim(); if (!name) return;
    $("apply-btn").disabled = true;
    ST.requestAccess(name).then(function () { $("apply-form").hidden = true; $("apply-wait").hidden = false; },
      function (err) { fail(err); }).then(function () { $("apply-btn").disabled = false; });
  });
  $("apply-logout").addEventListener("click", function () { ST.logout(); });
  $("login-form").addEventListener("submit", function (e) {
    e.preventDefault(); $("l-err").textContent = "";
    ST.login($("l-code").value).catch(function (err) { $("l-err").textContent = err.message || "로그인하지 못했어요"; });
  });
  $("logout").addEventListener("click", function () { flushSave(); ST.logout(); });

  var mainShown = false;
  function showMain() {
    $("login").hidden = true; $("main").hidden = false;
    if (mainShown) return;
    mainShown = true;
    M = null; $("ed").hidden = true; $("empty").hidden = false; showPane(null);
    if (ME.role === "super") { ST.listAdmins().then(function (l) { adminsCache = l; renderList(); }, function () {}); checkRequests(); }
    loadList();
  }

  /* ---------- 강의실 목록 ---------- */
  var listErr = "";
  function loadList(sel) {
    $("db-list").innerHTML = '<p class="muted" style="font-size:14px;margin:4px">불러오는 중…</p>';
    return ST.list().then(function (list) {
      listErr = "";
      listCache = list;
      renderList(sel || (M && M.code));
    }, function (e) {
      console.error(e);
      listErr = /permission|insufficient/i.test(String(e && (e.code || e.message)))
        ? "목록을 볼 권한이 없어요. Firebase 규칙을 게시했는지, 강사 이메일이 맞는지 확인해 주세요."
        : "목록을 불러오지 못했어요. (" + (e && (e.code || e.message) || "알 수 없는 오류") + ")";
      renderList(sel || (M && M.code));
    });
  }
  function keepInList(meta) {
    if (!meta) return;
    var i = listCache.findIndex(function (x) { return x.code === meta.code; }), copy = JSON.parse(JSON.stringify(meta));
    if (i > -1) listCache[i] = copy; else listCache.push(copy);
  }
  function renderList(sel) {
    if (M) keepInList(M);
    listCache.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    var q = ($("list-q").value || "").trim().toLowerCase();
    var shown = listCache.filter(function (c) { return !q || ((c.title || "") + " " + c.code).toLowerCase().indexOf(q) > -1; });
    $("db-count").textContent = listCache.length ? listCache.length + "개" : "";
    $("db-list").innerHTML = (listErr ? '<div class="mg-err">' + esc(listErr) + '<br><button class="btn btn-ghost btn-sm" data-reload>다시 불러오기</button></div>' : "") +
      (shown.map(function (c) {
        return '<div class="mg-item' + (c.code === sel ? " on" : "") + '">' +
          '<button class="mg-item-main" data-open="' + esc(c.code) + '" title="열어서 수정"><b>' + esc(c.title || "(제목 없음)") + "</b>" +
          '<small><span class="code">' + esc(c.code) + "</span>" + (strongCode(c.code) ? "" : '<span class="off" title="영문+숫자 6자 이상으로 바꾸기를 권해요">⚠️ 약한 코드</span>') + (c.open === false ? '<span class="off">입장 닫힘</span>' : '<span class="on-t">입장 가능</span>') + "</small>" +
          (ME.role === "super" ? '<small><span class="owner">담당 ' + esc(ownerName(c.owner)) + "</span></small>" : "") + "</button>" +
          '<div class="mg-item-act"><button class="mini" data-open="' + esc(c.code) + '">✏️ 수정</button><button class="mini del" data-del="' + esc(c.code) + '">🗑 삭제</button></div></div>';
      }).join("") || (listErr ? "" : '<p class="muted" style="font-size:14px;margin:4px">' + (q ? "찾는 강의실이 없어요." : "아직 없어요. ＋ 새 강의실을 눌러 만들어 보세요.") + "</p>"));
    var files = window.CLASSES || [];
    $("file-h").hidden = !files.length;
    $("file-list").innerHTML = files.map(function (c) {
      var done = listCache.some(function (x) { return x.code === up(c.code); });
      return '<div class="mg-file"><b>' + esc(c.title) + "</b><small>" + esc(c.code) + " · data/classes.js</small>" +
        (done ? '<span class="muted" style="font-size:13px">가져와서 편집 중</span>' : '<button class="btn btn-ghost btn-sm" data-import="' + esc(c.code) + '">가져와서 편집</button>') + "</div>";
    }).join("");
  }
  $("db-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-open]"); if (b) { openClass(b.getAttribute("data-open")); return; }
    var d = e.target.closest("[data-del]"); if (d) { deleteClass(d.getAttribute("data-del")); return; }
    if (e.target.closest("[data-reload]")) loadList();
  });
  $("reload-list").addEventListener("click", function () { loadList(); });
  $("list-q").addEventListener("input", function () { renderList(M && M.code); });
  $("file-list").addEventListener("click", function (e) { var b = e.target.closest("[data-import]"); if (b) importFile(b.getAttribute("data-import"), b); });

  var STARTER = function (title) {
    return "# 1차시 · " + title + " 시작하기\n\n" +
      "이번 차시에서 배울 내용을 한두 줄로 소개해요.\n\n" +
      "> [!NOTE] 이번 차시를 마치면\n> 무엇을 할 수 있게 되는지 적어요.\n\n" +
      "## 1-1. 첫 번째 활동 (10분)\n\n" +
      "### STEP 1 · 할 일 (3분)\n\n설명을 적어요. 캡처 이미지는 Ctrl+V로 붙여 넣으세요.\n\n" +
      "### STEP 2 · 다음 할 일 (5분)\n\n설명을 적어요.\n\n" +
      "> [!TIP] 도움말\n> 알아 두면 좋은 내용을 적어요.\n\n" +
      "## 1차시 확인 퀴즈\n\n```quiz\nQ. 질문을 적어요\n- 보기 1\n- [x] 정답 보기\n- 보기 3\n> 해설을 적어요\n```\n";
  };
  $("new-btn").addEventListener("click", function () {
    flushSave();
    var code;
    askCode("새 강의실 ① 입장코드", "수강생이 입력할 코드예요. 나중에 바꿀 수도 있어요.").then(function (c) {
      if (!c) return null;
      code = c;
      return ask({ title: "새 강의실 ② 강의 제목", text: "목록과 강의실 맨 위에 보이는 이름이에요.", input: true, placeholder: "예: 엑셀 기초",
        validate: function (v) { return v ? "" : "강의 제목을 적어 주세요."; } });
    }).then(function (title) {
      if (!title) return;
      var sid = nid();
      var meta = {
        code: code, title: title, subtitle: "", surveyUrl: "", open: true, owner: ME.uid,
        board: { id: code.toLowerCase(), title: title + " 소통 보드", color: COLORS[0], columns: ["공지사항", "질문게시판", "작품 자랑", "정보 공유"] },
        days: [{ title: "1회차", sessions: [{ id: sid, title: "1차시 · " + title + " 시작하기" }] }]
      };
      return ST.save(meta)
        .then(function () { return ST.saveSession(code, sid, STARTER(title)); })
        .then(function () { return loadList(code); })
        .then(function () { return openClass(code, "lessons"); })
        .then(function () { selectSession(sid); startEdit(); toast("강의실을 만들었어요. 예시 내용을 고쳐 쓰고 💾 저장을 누르세요"); });
    }).catch(fail);
  });

  /* 파일 강의실 가져오기 */
  function importFile(code, btn) {
    var c = (window.CLASSES || []).filter(function (x) { return up(x.code) === up(code); })[0];
    if (!c) return;
    btn.disabled = true; btn.textContent = "가져오는 중…";
    ST.get(c.code).catch(function () { return null; }).then(function (ex) {
      if (ex) { toast("이미 다른 관리자가 가져간 강의실이에요"); btn.disabled = false; btn.textContent = "가져와서 편집"; return; }
      doImport(c, btn);
    });
  }
  function doImport(c, btn) {
    var meta = { code: up(c.code), title: c.title, subtitle: c.subtitle || "", surveyUrl: c.surveyUrl || "", open: true, owner: ME.uid, board: c.board ? JSON.parse(JSON.stringify(c.board)) : null, days: [] };
    var jobs = [];
    (c.days || []).forEach(function (d) {
      var day = { title: d.title, sessions: [] };
      meta.days.push(day);
      (d.sessions || []).forEach(function (s) {
        var sid = nid(); day.sessions.push({ id: sid, title: s.title });
        var dir = s.file.replace(/[^/]*$/, "");
        jobs.push(fetch(s.file).then(function (r) { return r.ok ? r.text() : "# " + s.title + "\n"; }).catch(function () { return "# " + s.title + "\n"; })
          .then(function (md) {
            md = md.replace(/(!\[[^\]]*\]\()(?!https?:|data:|img:|\/)([^)\s]+)/g, function (m, a, p) { return a + dir + p; });
            return { sid: sid, md: md };
          }));
      });
    });
    // 강의실을 먼저 만들고(담당자 기록) 교안을 저장해요
    Promise.all(jobs).then(function (mdList) {
      return ST.save(meta).then(function () { return Promise.all(mdList.map(function (x) { return ST.saveSession(meta.code, x.sid, x.md); })); });
    }).then(function () { return loadList(meta.code); })
      .then(function () { openClass(meta.code); toast("가져왔어요. 이제 여기서 고친 내용이 강의실에 보여요"); })
      .catch(function (e) { fail(e); btn.disabled = false; btn.textContent = "가져와서 편집"; });
  }

  /* ---------- 강의실 열기 ---------- */
  var tab = "info";
  function openClass(code, t) {
    flushSave();
    return Promise.all([ST.get(code), ST.sessions(code)]).then(function (r) {
      if (!r[0]) { toast("강의실을 찾지 못했어요"); return; }
      M = r[0]; mds = r[1]; curSid = null; imgCache = {};
      showPane(null);
      M.days = M.days || [];
      renderList(M.code);
      $("empty").hidden = true; $("ed").hidden = false;
      renderHead(); fillInfo(); renderOutline(); fillBoard(); selectSession(null);
      switchTab(t || tab);
    }).catch(fail);
  }
  function renderHead() {
    $("ed-code").textContent = "입장코드 " + M.code + (M.open === false ? " · 입장 닫힘" : "");
    $("ed-title").textContent = M.title || "(제목 없음)";
    $("open-class").href = classLink(M.code);
  }
  function saveMeta(msg) {
    return ST.save(M).then(function () {
      renderHead();
      keepInList(M);
      renderList(M.code);
      if (msg) toast(msg);
    }).catch(fail);
  }
  function switchTab(t) {
    tab = t;
    $("ed-tabs").querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-tab") === t); });
    ["info", "lessons", "board"].forEach(function (x) { $("tab-" + x).hidden = x !== t; });
    if (t === "lessons" && !curSid) { var f = firstSid(); if (f) selectSession(f); }
  }
  $("ed-tabs").addEventListener("click", function (e) { var t = e.target.getAttribute("data-tab"); if (t) { flushSave(); switchTab(t); } });

  /* ---------- 기본 정보 ---------- */
  function ownerName(uid) {
    if (!uid) return "없음 (최고관리자만)";
    if (window.isSuperUid(uid) || uid === "demo-super" || (uid === ME.uid && ME.role === "super")) return "최고관리자";
    var a = adminsCache.filter(function (x) { return x.uid === uid; })[0];
    if (a) return a.name || "일반관리자";
    if (String(uid).indexOf("@") > -1) return "예전 방식 등록 — 다시 지정 필요";
    return "알 수 없음 (UID " + String(uid).slice(0, 6) + "…)";
  }
  function fillOwner() {
    var show = ME.role === "super";
    $("owner-wrap").hidden = !show;
    if (!show) return;
    var opts = [{ v: "", t: "없음 — 최고관리자만 고칠 수 있어요" }];
    if (ME.uid) opts.push({ v: ME.uid, t: "최고관리자 (나)" });
    adminsCache.filter(function (a) { return String(a.uid).indexOf("@") < 0; }).forEach(function (a) { opts.push({ v: a.uid, t: (a.name || "일반관리자") + (a.email ? " · " + a.email : "") }); });
    if (M.owner && !opts.some(function (o) { return o.v === M.owner; })) opts.push({ v: M.owner, t: ownerName(M.owner) });
    $("f-owner").innerHTML = opts.map(function (o) { return '<option value="' + esc(o.v) + '"' + ((M.owner || "") === o.v ? " selected" : "") + ">" + esc(o.t) + "</option>"; }).join("");
  }
  function fillInfo() {
    fillOwner();
    $("weak-code").hidden = strongCode(M.code);
    $("f-code").value = M.code; $("f-code").readOnly = true; $("code-change").hidden = false;
    $("f-title").value = M.title || ""; $("f-sub").value = M.subtitle || ""; $("f-survey").value = M.surveyUrl || "";
    $("f-open").checked = M.open !== false; openText();
    $("link").textContent = classLink(M.code);
  }
  function openText() { $("f-open-t").textContent = $("f-open").checked ? "수강생이 들어올 수 있어요" : "지금은 입장할 수 없어요"; }
  $("f-open").addEventListener("change", openText);
  $("tab-info").addEventListener("submit", function (e) {
    e.preventDefault();
    var title = $("f-title").value.trim();
    if (!title) { $("f-title").focus(); return; }
    M.title = title; M.subtitle = $("f-sub").value.trim(); M.surveyUrl = $("f-survey").value.trim(); M.open = $("f-open").checked;
    if (ME.role === "super") M.owner = $("f-owner").value || null;
    saveMeta("저장했어요");
  });
  $("copy-link").addEventListener("click", function () {
    var t = classLink(M.code);
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast("입장 링크를 복사했어요"); }, function () { toast(t); }); else toast(t);
  });
  $("qr-btn").addEventListener("click", function () {
    var t = classLink(M.code);
    $("qr-url").textContent = t.replace(/^https?:\/\//, ""); $("qr-code").textContent = "입장코드 " + M.code;
    try { var q = qrcode(0, "M"); q.addData(t); q.make(); $("qr").innerHTML = q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }); } catch (e) { $("qr").innerHTML = ""; }
    $("qr-dlg").showModal();
  });
  $("qr-dlg").querySelector("[data-close]").addEventListener("click", function () { $("qr-dlg").close(); });

  $("code-change").addEventListener("click", function () {
    var old = M.code;
    askCode("입장코드 바꾸기", "지금 코드 " + old + " 는 더 이상 쓸 수 없게 돼요. 소통 보드 글은 그대로 남아요.").then(function (code) {
      if (!code) return;
      flushSave();
      return ST.copy(old, code).then(function () { return ST.remove(old); }).then(function () {
        listCache = listCache.filter(function (x) { return x.code !== old; });
        M = null; curSid = null; editing = false;
        return loadList(code);
      }).then(function () { openClass(code, "info"); toast("입장코드를 " + code + " 로 바꿨어요"); });
    }).catch(fail);
  });
  $("dup-btn").addEventListener("click", function () {
    var from = M.code;
    askCode("새 기수로 복제", "교안과 설정을 그대로 복사해 새 입장코드의 강의실을 만들어요. 소통 보드는 비어 있는 새 보드가 돼요.").then(function (code) {
      if (!code) return;
      flushSave();
      return ST.copy(from, code).then(function (m) {
        m.open = true; if (m.board) m.board.id = code.toLowerCase();
        m.title = m.title + " (복사본)";
        return ST.save(m);
      }).then(function () { return loadList(code); }).then(function () { openClass(code, "info"); toast("복제했어요. 제목과 부제를 고쳐 주세요"); });
    }).catch(fail);
  });
  function deleteClass(code) {
    var c = listCache.filter(function (x) { return x.code === code; })[0] || M || { title: code };
    ask({ title: "‘" + (c.title || code) + "’ 강의실을 삭제할까요?", text: "입장코드 " + code + " 의 교안과 이미지가 모두 지워지고 되돌릴 수 없어요. 소통 보드 글은 남아요.", ok: "삭제", danger: true }).then(function (y) {
      if (!y) return;
      var isOpen = M && M.code === code;
      if (isOpen) { curSid = null; dirty = false; editing = false; }
      return ST.remove(code).then(function () {
        listCache = listCache.filter(function (x) { return x.code !== code; });
        if (isOpen) { M = null; $("ed").hidden = true; $("empty").hidden = false; }
        renderList(M && M.code); toast("삭제했어요");
      });
    }).catch(fail);
  }
  $("del-btn").addEventListener("click", function () { if (M) deleteClass(M.code); });

  /* 넓게 쓰기: 왼쪽 목록과 회차 목록을 접어 편집 칸을 넓혀요 */
  function setWide(on) {
    document.body.classList.toggle("mg-wide", on);
    document.querySelectorAll(".wide-btn").forEach(function (b) { b.textContent = on ? "⤡ 목록 보기" : "⤢ 넓게"; });
    try { localStorage.setItem("ad:wide", on ? "1" : ""); } catch (e) {}
  }
  document.addEventListener("click", function (e) { if (e.target.closest(".wide-btn")) setWide(!document.body.classList.contains("mg-wide")); });
  try { if (localStorage.getItem("ad:wide")) setWide(true); } catch (e) {}

  /* ---------- 교안: 회차·차시 목록 ---------- */
  function firstSid() { for (var d = 0; d < M.days.length; d++) if ((M.days[d].sessions || [])[0]) return M.days[d].sessions[0].id; return null; }
  function findS(sid) {
    for (var d = 0; d < M.days.length; d++) { var ss = M.days[d].sessions || []; for (var i = 0; i < ss.length; i++) if (ss[i].id === sid) return { d: d, i: i, s: ss[i] }; }
    return null;
  }
  function renderOutline() {
    $("outline").innerHTML = M.days.map(function (d, di) {
      return '<div class="ol-day"><div class="ol-dh"><input value="' + esc(d.title) + '" data-dtitle="' + di + '" aria-label="회차 이름" maxlength="30">' +
        '<button class="mini" data-dmv="' + di + '|-1" title="위로">↑</button><button class="mini" data-dmv="' + di + '|1" title="아래로">↓</button><button class="mini" data-ddel="' + di + '" title="회차 삭제">✕</button></div>' +
        (d.sessions || []).map(function (s) {
          return '<div class="ol-s' + (s.id === curSid ? " on" : "") + '"><button class="t" data-sel="' + esc(s.id) + '">' + esc(s.title) + "</button>" +
            '<button class="mini" data-smv="' + esc(s.id) + '|-1" title="위로">↑</button><button class="mini" data-smv="' + esc(s.id) + '|1" title="아래로">↓</button><button class="mini" data-sdel="' + esc(s.id) + '" title="차시 삭제">✕</button></div>';
        }).join("") +
        '<button class="ol-add" data-sadd="' + di + '">＋ 차시 추가</button></div>';
    }).join("") || '<p class="muted" style="font-size:14px">회차를 추가해 주세요.</p>';
  }
  $("outline").addEventListener("change", function (e) {
    var di = e.target.getAttribute("data-dtitle"); if (di == null) return;
    M.days[+di].title = e.target.value.trim() || (+di + 1) + "회차"; saveMeta();
  });
  $("outline").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    var v;
    if ((v = b.getAttribute("data-sel"))) { flushSave(); selectSession(v); return; }
    if ((v = b.getAttribute("data-dmv"))) {
      var p = v.split("|"), a = +p[0], t = a + +p[1];
      if (t < 0 || t >= M.days.length) return;
      var x = M.days.splice(a, 1)[0]; M.days.splice(t, 0, x); renderOutline(); saveMeta(); return;
    }
    if ((v = b.getAttribute("data-ddel")) != null) {
      var day = M.days[+v];
      ask({ title: "‘" + day.title + "’ 를 삭제할까요?", text: "안에 있는 차시 " + (day.sessions || []).length + "개와 교안도 함께 지워져요.", ok: "삭제", danger: true }).then(function (y) {
        if (!y) return;
        (day.sessions || []).forEach(function (s) { ST.deleteSession(M.code, s.id).catch(function () {}); if (s.id === curSid) { curSid = null; dirty = false; } });
        M.days.splice(+v, 1); renderOutline(); if (!curSid) selectSession(null); saveMeta("삭제했어요");
      });
      return;
    }
    if ((v = b.getAttribute("data-sadd")) != null) {
      var d = M.days[+v], sid = nid(), n = 0;
      M.days.forEach(function (dd) { n += (dd.sessions || []).length; });
      var title = (n + 1) + "차시";
      (d.sessions = d.sessions || []).push({ id: sid, title: title });
      mds[sid] = "# " + title + "\n\n";
      flushSave();
      ST.saveSession(M.code, sid, mds[sid]).then(function () { return saveMeta(); }).then(function () { selectSession(sid); startEdit(); $("s-title").select(); }).catch(fail);
      return;
    }
    if ((v = b.getAttribute("data-smv"))) {
      var q = v.split("|"), f = findS(q[0]), dir = +q[1]; if (!f) return;
      var arr = M.days[f.d].sessions, ni = f.i + dir;
      if (ni >= 0 && ni < arr.length) { arr.splice(f.i, 1); arr.splice(ni, 0, f.s); }
      else if (ni < 0 && f.d > 0) { arr.splice(f.i, 1); (M.days[f.d - 1].sessions = M.days[f.d - 1].sessions || []).push(f.s); }
      else if (ni >= arr.length && f.d < M.days.length - 1) { arr.splice(f.i, 1); (M.days[f.d + 1].sessions = M.days[f.d + 1].sessions || []).unshift(f.s); }
      else return;
      renderOutline(); saveMeta(); return;
    }
    if ((v = b.getAttribute("data-sdel"))) {
      var g = findS(v); if (!g) return;
      ask({ title: "‘" + g.s.title + "’ 를 삭제할까요?", text: "이 차시의 교안이 지워지고 되돌릴 수 없어요.", ok: "삭제", danger: true }).then(function (y) {
        if (!y) return;
        if (v === curSid) { curSid = null; dirty = false; }
        M.days[g.d].sessions.splice(g.i, 1);
        ST.deleteSession(M.code, v).catch(function () {});
        renderOutline(); if (!curSid) selectSession(null); saveMeta("삭제했어요");
      });
    }
  });
  $("add-day").addEventListener("click", function () {
    M.days.push({ title: (M.days.length + 1) + "회차", sessions: [] }); renderOutline(); saveMeta();
  });

  /* ---------- 교안: 보기 · 편집 · 저장 ---------- */
  var dirty = false, editing = false, pvT = null;
  function setSt(t, cls) { $("save-st").textContent = t; $("save-st").className = "mg-save" + (cls ? " " + cls : ""); }
  function hasBody(md) { return String(md || "").replace(/^#\s.*$/m, "").trim().length > 0; }
  function selectSession(sid) {
    curSid = sid;
    renderOutline();
    $("w").hidden = !sid; $("w-empty").hidden = !!sid;
    if (sid) showView();
  }
  function showView() {
    editing = false; dirty = false;
    $("view-mode").hidden = false; $("edit-mode").hidden = true;
    var f = findS(curSid), md = mds[curSid] || "";
    $("s-name").textContent = f ? f.s.title : "";
    if (hasBody(md)) Lesson.render($("view"), md, { image: image, steps: false, toast: toast });
    else $("view").innerHTML = '<div class="mg-empty"><h2 style="font-size:20px">아직 내용이 없어요</h2><p class="muted">위의 <b>✏️ 편집</b>을 눌러 마크다운으로 교안을 써 주세요.</p></div>';
  }
  function startEdit() {
    if (!curSid) return;
    var f = findS(curSid);
    editing = true; dirty = false;
    $("view-mode").hidden = true; $("edit-mode").hidden = false;
    $("s-title").value = f ? f.s.title : "";
    $("md").value = mds[curSid] || "";
    setSt("저장됨");
    preview();
    setTimeout(function () { $("md").focus({ preventScroll: true }); window.scrollTo(0, 0); }, 30);
  }
  /* 편집 중인 내용(본문 + 차시 제목)을 저장. 다른 곳으로 옮길 때도 자동으로 불러요 */
  function flushSave() {
    if (!editing || !dirty || !curSid || !M) return Promise.resolve(true);
    var sid = curSid, code = M.code, md = $("md").value, f = findS(sid);
    var title = $("s-title").value.trim() || "차시", titleChanged = f && f.s.title !== title;
    if (f) f.s.title = title;
    setSt("저장하는 중…", "dirty");
    return ST.saveSession(code, sid, md).then(function () {
      mds[sid] = md; if (curSid === sid) dirty = false;
      if (titleChanged && M && M.code === code) { renderOutline(); return saveMeta(); }
    }).then(function () {
      setSt("저장됨 " + new Date().toTimeString().slice(0, 5)); return true;
    }, function (e) { setSt("저장 실패", "err"); fail(e); return false; });
  }
  function changed() {
    dirty = true; setSt("저장 안 됨", "dirty");
    clearTimeout(pvT); pvT = setTimeout(preview, 250);
  }
  /* 차시 제목 칸과 본문 맨 위 "# 제목" 을 서로 맞춰요 */
  $("md").addEventListener("input", function () {
    var m = $("md").value.match(/^#\s+(.+)$/m);
    if (m) $("s-title").value = Lesson.strip(m[1]);
    changed();
  });
  $("s-title").addEventListener("input", function () {
    var ta = $("md"), t = $("s-title").value;
    if (/^#\s+.*$/m.test(ta.value)) ta.value = ta.value.replace(/^#\s+.*$/m, "# " + t);
    else ta.value = "# " + t + "\n\n" + ta.value;
    changed();
  });
  $("edit-btn").addEventListener("click", startEdit);
  $("save-btn").addEventListener("click", function () {
    var wasDirty = dirty;
    flushSave().then(function (ok) { if (ok) { toast(wasDirty ? "저장했어요" : "바뀐 내용이 없어요"); showView(); } });
  });
  $("cancel-btn").addEventListener("click", function () {
    if (!dirty) return showView();
    ask({ title: "저장하지 않고 닫을까요?", text: "고친 내용이 사라져요.", ok: "닫기", danger: true }).then(function (y) { if (y) showView(); });
  });
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && !$("main").hidden) {
      e.preventDefault();
      if (editing) flushSave().then(function (ok) { if (ok) toast("저장했어요"); });
    }
  });
  window.addEventListener("beforeunload", function (e) { if (editing && dirty) { e.preventDefault(); e.returnValue = ""; } });

  function image(id) {
    return imgCache[id] || (imgCache[id] = ST.getImage(M.code, id).catch(function () { return null; }));
  }
  function preview() {
    if ($("split").classList.contains("nopv")) return;
    var md = $("md").value, el = $("pv"), sc = el.parentNode.scrollTop;
    Lesson.render(el, md, { image: image, steps: false, toast: toast });
    el.parentNode.scrollTop = sc;
  }

  /* 마크다운 도움말 */
  var HELP = [
    ["# 차시 제목", "맨 위에 한 번. 차시의 큰 제목"],
    ["## 1-1. 소제목 (10분)", "목차에 나오는 제목"],
    ["### STEP 1 · 할 일 (3분)", "STEP 으로 시작하면 ‘완료하기’ 체크와 워크시트 진도"],
    ["### 그냥 작은 제목", "목차에 들여 써서 나와요"],
    ["**굵게**", "굵은 글자"],
    ["- 항목", "점 목록 (1. 항목 은 번호 목록)"],
    ["[글자](https://주소)", "링크 (새 창으로 열려요)"],
    ["![설명](img:…)", "이미지 — 🖼 버튼이나 Ctrl+V 로 넣으면 자동으로 써져요"],
    ["> [!TIP] 제목\n> 내용", "초록 도움말 상자 ([!NOTE] 파랑, [!WARN] 빨강)"],
    ["| 칸 | 칸 |\n|---|---|\n| 값 | 값 |", "표"],
    ["```quiz\nQ. 질문\n- 보기\n- [x] 정답\n> 해설\n```", "확인 퀴즈 ([x] 가 정답)"],
    ["`Ctrl` + `S`", "키보드 키처럼 보이게"],
    ["빈 줄", "문단을 나눠요. 줄만 바꾸면 한 문단으로 이어져요"]
  ];
  $("md-help").innerHTML = "<table><thead><tr><th>이렇게 쓰면</th><th>이렇게 보여요</th></tr></thead><tbody>" +
    HELP.map(function (h) { return "<tr><td><pre>" + esc(h[0]) + "</pre></td><td>" + esc(h[1]) + "</td></tr>"; }).join("") + "</tbody></table>";

  /* 도구 막대 */
  function insert(text, selFrom, selLen, replaceSel) {
    var ta = $("md"), s = ta.selectionStart, e = ta.selectionEnd;
    if (!replaceSel) { // 블록 넣기는 고른 글자를 지우지 않고 그 줄 끝에 넣어요
      var nl = ta.value.indexOf("\n", e); s = e = nl < 0 ? ta.value.length : nl;
      if (s > 0 && ta.value.charAt(s - 1) !== "\n" && text.charAt(0) === "\n") { text = "\n" + text; if (selFrom != null) selFrom++; }
    }
    ta.focus();
    ta.setRangeText(text, s, e, "end");
    if (selFrom != null) { ta.selectionStart = s + selFrom; ta.selectionEnd = s + selFrom + (selLen || 0); }
    changed();
  }
  function wrap(a, b, ph) {
    var ta = $("md"), s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e) || ph;
    insert(a + sel + b, a.length, sel.length, true);
  }
  function nextStep() { var m = $("md").value.match(/^###\s+STEP\s+(\d+)/gim) || []; return m.length + 1; }
  var T = {
    h2: function () { insert("\n## 소제목 (10분)\n\n", 4, 3); },
    step: function () { var n = nextStep(); insert("\n### STEP " + n + " · 할 일 (3분)\n\n설명을 적어요.\n", ("\n### STEP " + n + " · ").length, 2); },
    bold: function () { wrap("**", "**", "굵은 글자"); },
    list: function () { insert("\n- 첫 번째\n- 두 번째\n", 3, 4); },
    help: function () { var h = $("md-help"); h.hidden = !h.hidden; $("help-btn").classList.toggle("on", !h.hidden); },
    tip: function () { insert("\n> [!TIP] 도움말\n> 내용을 적어요.\n", 18, 7); },
    warn: function () { insert("\n> [!WARN] 막혔을 때\n> 해결 방법을 적어요.\n", 20, 10); },
    table: function () { insert("\n| 항목 | 내용 |\n|---|---|\n| | |\n| | |\n"); },
    quiz: function () { insert("\n```quiz\nQ. 질문을 적어요\n- 보기 1\n- [x] 정답 보기\n- 보기 3\n> 해설을 적어요\n```\n", 12, 6); },
    link: function () { wrap("[", "](https://)", "링크 글자"); },
    img: function () { $("img-file").click(); },
    mdfile: function () { $("md-file").click(); },
    preview: function () { var on = $("split").classList.toggle("nopv"); $("pv-btn").classList.toggle("on", !on); if (!on) preview(); }
  };
  $("tools").addEventListener("click", function (e) { var b = e.target.closest("[data-ins]"); if (b && T[b.getAttribute("data-ins")]) T[b.getAttribute("data-ins")](); });

  /* 이미지: 줄여서 저장 (Firestore 문서 하나에 들어가도록) */
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var w = img.naturalWidth, h = img.naturalHeight, max = 1400, q = 0.85, out;
        if (w > max) { h = Math.round(h * max / w); w = max; }
        var cv = document.createElement("canvas");
        for (var tries = 0; tries < 8; tries++) {
          cv.width = w; cv.height = h;
          var ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
          out = cv.toDataURL("image/jpeg", q);
          if (out.length < 850000) return resolve(out);
          if (q > 0.6) q -= 0.1; else { w = Math.round(w * 0.8); h = Math.round(h * 0.8); }
        }
        reject(new Error("이미지가 너무 커요"));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error("이미지를 읽지 못했어요")); };
      img.src = url;
    });
  }
  function uploadImage(file) {
    if (!file || !/^image\//.test(file.type)) return;
    if (!curSid || !editing) { toast("✏️ 편집을 누른 뒤 이미지를 넣어 주세요"); return; }
    toast("이미지를 올리는 중…");
    shrink(file).then(function (data) { return ST.addImage(M.code, data).then(function (id) { imgCache[id] = Promise.resolve(data); return id; }); })
      .then(function (id) { insert("\n![이미지 설명](img:" + id + ")\n", 3, 6); toast("이미지를 넣었어요. 설명을 적어 주세요"); })
      .catch(fail);
  }
  $("img-file").addEventListener("change", function (e) { Array.prototype.forEach.call(e.target.files, uploadImage); e.target.value = ""; });
  $("md").addEventListener("paste", function (e) {
    var items = (e.clipboardData && e.clipboardData.items) || [], found = false;
    Array.prototype.forEach.call(items, function (it) { if (it.kind === "file" && /^image\//.test(it.type)) { found = true; uploadImage(it.getAsFile()); } });
    if (found) e.preventDefault();
  });
  $("md").addEventListener("dragover", function (e) { e.preventDefault(); $("md").classList.add("drop"); });
  $("md").addEventListener("dragleave", function () { $("md").classList.remove("drop"); });
  $("md").addEventListener("drop", function (e) {
    $("md").classList.remove("drop");
    var files = e.dataTransfer && e.dataTransfer.files; if (!files || !files.length) return;
    e.preventDefault();
    Array.prototype.forEach.call(files, function (f) { if (/^image\//.test(f.type)) uploadImage(f); else if (/\.(md|markdown|txt)$/i.test(f.name)) loadMd(f); });
  });
  function loadMd(file) {
    var r = new FileReader();
    r.onload = function () {
      var text = String(r.result || "");
      var go = $("md").value.trim().length > 20
        ? ask({ title: "지금 내용을 바꿀까요?", text: "‘" + file.name + "’ 내용으로 이 차시 교안을 바꿔요. 지금 쓴 내용은 사라져요.", ok: "바꾸기", danger: true })
        : Promise.resolve(true);
      go.then(function (y) {
        if (!y) return;
        $("md").value = text; changed();
        var t = text.match(/^#\s+(.+)$/m);
        if (t) $("s-title").value = Lesson.strip(t[1]);
        changed();
        toast("불러왔어요");
      });
    };
    r.readAsText(file, "utf-8");
  }
  $("md-file").addEventListener("change", function (e) { if (e.target.files[0]) loadMd(e.target.files[0]); e.target.value = ""; });

  /* ---------- 소통 보드 설정 ---------- */
  function fillBoard() {
    var b = M.board;
    $("b-on").checked = !!b;
    $("b-fields").hidden = !b;
    b = b || { id: M.code.toLowerCase(), title: "소통 보드", color: COLORS[0], columns: ["공지사항", "질문게시판", "작품 자랑", "정보 공유"] };
    $("b-title").value = b.title || ""; $("b-color").value = b.color || COLORS[0]; $("b-id").value = b.id || M.code.toLowerCase();
    renderCols(b.columns || []);
    $("open-board").hidden = !M.board;
    $("open-board").href = "board.html?code=" + encodeURIComponent(M.code);
  }
  function renderCols(cols) {
    $("cols").innerHTML = cols.map(function (c, i) {
      return '<div class="col-row"><input value="' + esc(c) + '" maxlength="30" aria-label="칸 이름"><button type="button" class="mini" data-cmv="' + i + '|-1">↑</button><button type="button" class="mini" data-cmv="' + i + '|1">↓</button><button type="button" class="mini" data-cdel="' + i + '">✕</button></div>';
    }).join("");
  }
  function readCols() { return Array.prototype.map.call($("cols").querySelectorAll("input"), function (i) { return i.value.trim(); }); }
  $("swatches").innerHTML = COLORS.map(function (c) { return '<button type="button" style="background:' + c + '" data-color="' + c + '" aria-label="' + c + '"></button>'; }).join("");
  $("swatches").addEventListener("click", function (e) { var c = e.target.getAttribute("data-color"); if (c) $("b-color").value = c; });
  $("b-on").addEventListener("change", function () { $("b-fields").hidden = !$("b-on").checked; });
  $("add-col").addEventListener("click", function () { var c = readCols(); c.push("새 칸"); renderCols(c); var ins = $("cols").querySelectorAll("input"); ins[ins.length - 1].select(); });
  $("cols").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    var c = readCols(), v;
    if ((v = b.getAttribute("data-cdel")) != null) { c.splice(+v, 1); renderCols(c); }
    if ((v = b.getAttribute("data-cmv"))) { var p = v.split("|"), a = +p[0], t = a + +p[1]; if (t < 0 || t >= c.length) return; var x = c.splice(a, 1)[0]; c.splice(t, 0, x); renderCols(c); }
  });
  $("tab-board").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!$("b-on").checked) { M.board = null; saveMeta("소통 보드를 껐어요"); fillBoard(); return; }
    var cols = readCols().filter(Boolean), id = $("b-id").value.trim().toLowerCase();
    if (!cols.length) { toast("칸을 하나 이상 만들어 주세요"); return; }
    if (!/^[a-z0-9-]{3,40}$/.test(id)) { toast("보드 주소 이름은 영문 소문자·숫자·- 3~40자예요"); return; }
    M.board = { id: id, title: $("b-title").value.trim() || "소통 보드", color: $("b-color").value, columns: cols };
    saveMeta("저장했어요"); fillBoard();
  });
  $("open-board").addEventListener("click", function () {
    try { if (!localStorage.getItem("cr:name")) localStorage.setItem("cr:name", "강사"); } catch (e) {}
    setLS("cr:code", M.code);
  });
  $("open-class").addEventListener("click", function () { flushSave(); });

  /* ---------- 사이트 정보 (Firebase settings/site) ---------- */
  var SS = [["ss-name", "name"], ["ss-tagline", "tagline"]], ST_ = [["ss-t-name", "name"], ["ss-t-title", "title"], ["ss-t-intro", "intro"], ["ss-t-email", "email"], ["ss-t-phone", "phone"]];
  var siteImg = { logo: "", photo: "" };
  function fillSite(v) {
    SS.forEach(function (f) { $(f[0]).value = v[f[1]] || ""; });
    ST_.forEach(function (f) { $(f[0]).value = (v.instructor || {})[f[1]] || ""; });
    siteImg.logo = v.logo || ""; siteImg.photo = (v.instructor || {}).photo || "";
    paintImgs();
  }
  function paintImgs() {
    [["logo", "ss-logo-pv", "로고 없음<br>(글자로 표시)"], ["photo", "ss-photo-pv", "사진 없음"]].forEach(function (x) {
      var el = $(x[1]), v = siteImg[x[0]];
      el.classList.toggle("has", !!v);
      el.innerHTML = v ? '<img src="' + esc(v) + '" alt="">' : x[2];
    });
    $("ss-logo-del").hidden = !siteImg.logo; $("ss-photo-del").hidden = !siteImg.photo;
  }
  /* 이미지 줄이기: 로고는 투명 배경을 살려 PNG(최대 256px), 사진은 가운데를 정사각형으로 잘라 JPEG(480px) */
  function readImg(file) {
    return new Promise(function (res, rej) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () { URL.revokeObjectURL(url); res(img); };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error("이미지를 읽지 못했어요")); };
      img.src = url;
    });
  }
  function makeLogo(img) {
    var max = 256, w = img.naturalWidth, h = img.naturalHeight, r = Math.min(1, max / Math.max(w, h));
    var cv = document.createElement("canvas"); cv.width = Math.round(w * r); cv.height = Math.round(h * r);
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    var out = cv.toDataURL("image/png");
    if (out.length > 200000) out = cv.toDataURL("image/webp", 0.9);
    if (out.length > 200000) out = cv.toDataURL("image/jpeg", 0.85);
    return out;
  }
  function makePhoto(img) {
    var size = 480, w = img.naturalWidth, h = img.naturalHeight, s = Math.min(w, h);
    var cv = document.createElement("canvas"); cv.width = cv.height = Math.min(size, s);
    var ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, cv.width, cv.height);
    return cv.toDataURL("image/jpeg", 0.85);
  }
  function hookUpload(kind, maker) {
    $("ss-" + kind + "-up").addEventListener("click", function () { $("ss-" + kind + "-file").click(); });
    $("ss-" + kind + "-file").addEventListener("change", function (e) {
      var f = e.target.files[0]; e.target.value = "";
      if (!f || !/^image\//.test(f.type)) return;
      readImg(f).then(function (img) {
        siteImg[kind] = maker(img); paintImgs();
        $("ss-st").textContent = "저장을 눌러야 사이트에 반영돼요"; $("ss-st").className = "mg-save dirty";
      }).catch(fail);
    });
    $("ss-" + kind + "-del").addEventListener("click", function () {
      siteImg[kind] = ""; paintImgs();
      $("ss-st").textContent = "저장을 눌러야 사이트에 반영돼요"; $("ss-st").className = "mg-save dirty";
    });
  }
  hookUpload("logo", makeLogo);
  hookUpload("photo", makePhoto);
  $("site-btn").addEventListener("click", function () {
    flushSave();
    M = null; curSid = null; editing = false;
    showPane("site");
    renderList();
    fillSite(window.siteSettings.current());
    $("ss-st").textContent = "불러오는 중…";
    window.siteSettings.load({ anonymous: false }).then(function (v) {
      if (v) fillSite(v);
      $("ss-st").textContent = v ? "" : "아직 저장한 적이 없어서 기본값이 들어 있어요";
    }, function (e) { console.error(e); $("ss-st").textContent = "저장된 값을 불러오지 못했어요"; });
  });
  $("site-pane").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = { instructor: {} };
    SS.forEach(function (f) { v[f[1]] = $(f[0]).value.trim(); });
    ST_.forEach(function (f) { v.instructor[f[1]] = $(f[0]).value.trim(); });
    v.logo = siteImg.logo; v.instructor.photo = siteImg.photo;
    if (!v.name) { $("ss-name").focus(); return; }
    $("ss-st").textContent = "저장하는 중…";
    window.siteSettings.save(v).then(function () {
      $("ss-st").textContent = "저장됨 " + new Date().toTimeString().slice(0, 5); $("ss-st").className = "mg-save";
      toast("사이트 정보를 저장했어요");
    }, function (err) {
      $("ss-st").textContent = "저장 실패";
      fail(/permission/i.test(String(err && (err.code || err.message))) ? new Error("저장할 권한이 없어요. Firebase 규칙을 새로 게시했는지 확인해 주세요.") : err);
    });
  });

  /* 오른쪽 화면 바꾸기: 강의실 편집 / 사이트 정보 / 공지사항 */
  function showPane(name) {
    ["site", "notice", "course", "admins"].forEach(function (k) {
      $(k + "-pane").hidden = name !== k; $(k + "-btn").classList.toggle("on", name === k);
    });
    if (name) { $("ed").hidden = true; $("empty").hidden = true; }
  }

  /* ---------- 공지사항 ---------- */
  var notices = [], ntEdit = null;
  function today() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function loadNotices() {
    $("nt-list").innerHTML = '<p class="muted">불러오는 중…</p>';
    return noticeStore.list({ anonymous: false }).then(function (list) {
      notices = list; drawNotices();
      var samples = (window.SITE || {}).notices || [];
      var show = !!window.FIREBASE_CONFIG && !list.length && samples.length;
      $("nt-import").hidden = !show;
      if (show) $("nt-import").innerHTML = "아직 Firebase에 저장된 공지가 없어요. <code>site-data.js</code>에 있던 예시 공지 " + samples.length + '개를 가져올까요? <button class="btn btn-ghost btn-sm" id="nt-import-btn">가져오기</button>';
    }, function (e) {
      console.error(e);
      $("nt-list").innerHTML = '<div class="mg-err">공지사항을 불러오지 못했어요. Firebase 규칙을 새로 게시했는지 확인해 주세요.</div>';
    });
  }
  function drawNotices() {
    $("nt-list").innerHTML = notices.map(function (n) {
      return '<div class="mg-nt' + (n.pinned ? " pin" : "") + '"><time>' + esc(n.date || "") + "</time><div><b>" +
        (n.pinned ? '<span class="badge 모집중" style="margin-right:6px">고정</span>' : "") + esc(n.title) + "</b><p>" + esc(n.body || "") + "</p></div>" +
        '<div class="acts"><button class="mini" data-nedit="' + esc(n.id) + '">✏️ 수정</button><button class="mini del" data-ndel="' + esc(n.id) + '">🗑 삭제</button></div></div>';
    }).join("") || '<p class="muted">아직 공지가 없어요. ＋ 새 공지를 눌러 써 보세요.</p>';
  }
  function openForm(n) {
    ntEdit = n || null;
    $("nt-form-h").textContent = n ? "공지 수정" : "새 공지";
    $("nt-date").value = n ? n.date || today() : today();
    $("nt-pin").checked = !!(n && n.pinned);
    $("nt-title").value = n ? n.title || "" : "";
    $("nt-body").value = n ? n.body || "" : "";
    $("nt-form").hidden = false;
    $("nt-title").focus();
  }
  $("notice-btn").addEventListener("click", function () {
    flushSave();
    M = null; curSid = null; editing = false;
    showPane("notice"); renderList();
    $("nt-form").hidden = true;
    loadNotices();
  });
  $("nt-new").addEventListener("click", function () { openForm(null); });
  $("nt-cancel").addEventListener("click", function () { $("nt-form").hidden = true; });
  $("nt-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var title = $("nt-title").value.trim(); if (!title) return;
    var n = { date: $("nt-date").value || today(), title: title, body: $("nt-body").value.trim(), pinned: $("nt-pin").checked };
    if (ntEdit) { n.id = ntEdit.id; n.createdAt = ntEdit.createdAt; }
    $("nt-save").disabled = true;
    noticeStore.save(n).then(function () {
      $("nt-form").hidden = true; toast(ntEdit ? "공지를 고쳤어요" : "공지를 올렸어요"); return loadNotices();
    }, function (err) {
      fail(/permission/i.test(String(err && (err.code || err.message))) ? new Error("저장할 권한이 없어요. Firebase 규칙을 새로 게시했는지 확인해 주세요.") : err);
    }).then(function () { $("nt-save").disabled = false; });
  });
  $("nt-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-nedit]");
    if (b) { openForm(notices.filter(function (x) { return x.id === b.getAttribute("data-nedit"); })[0]); window.scrollTo(0, 0); return; }
    var d = e.target.closest("[data-ndel]"); if (!d) return;
    var n = notices.filter(function (x) { return x.id === d.getAttribute("data-ndel"); })[0]; if (!n) return;
    ask({ title: "이 공지를 삭제할까요?", text: "‘" + n.title + "’ 공지가 홈 화면과 공지사항 페이지에서 사라져요.", ok: "삭제", danger: true }).then(function (y) {
      if (!y) return;
      noticeStore.remove(n.id).then(function () { toast("삭제했어요"); if (ntEdit && ntEdit.id === n.id) $("nt-form").hidden = true; return loadNotices(); }, fail);
    });
  });
  $("nt-import").addEventListener("click", function (e) {
    if (!e.target.closest("#nt-import-btn")) return;
    var samples = (window.SITE || {}).notices || [];
    Promise.all(samples.map(function (s) { return noticeStore.save({ date: s.date, title: s.title, body: s.body || "", pinned: false }); }))
      .then(function () { toast("가져왔어요"); return loadNotices(); }, fail);
  });

  /* ---------- 강의 안내 ---------- */
  var courses = [], coEdit = null;
  var CO_F = [["co-title", "title"], ["co-status", "status"], ["co-target", "target"], ["co-period", "period"], ["co-schedule", "schedule"], ["co-place", "place"], ["co-summary", "summary"], ["co-apply", "apply"]];
  function loadCourses() {
    $("co-list").innerHTML = '<p class="muted">불러오는 중…</p>';
    return courseStore.list({ anonymous: false }).then(function (list) {
      courses = list; drawCourses();
      var show = !!window.FIREBASE_CONFIG && !list.length && courseStore.samples.length;
      $("co-import").hidden = !show;
      if (show) $("co-import").innerHTML = "아직 Firebase에 저장된 강의가 없어요. <code>site-data.js</code>에 있던 예시 강의 " + courseStore.samples.length + '개를 가져올까요? <button class="btn btn-ghost btn-sm" id="co-import-btn">가져오기</button>';
    }, function (e) {
      console.error(e);
      $("co-list").innerHTML = '<div class="mg-err">강의 안내를 불러오지 못했어요. Firebase 규칙을 새로 게시했는지 확인해 주세요.</div>';
    });
  }
  function drawCourses() {
    $("co-list").innerHTML = courses.map(function (c, i) {
      return '<div class="mg-co"><div class="i"><span class="badge ' + esc(c.status || "모집중") + '">' + esc(c.status || "모집중") + "</span><b>" + esc(c.title) + "</b>" +
        "<small>" + esc([c.schedule, c.period].filter(Boolean).join(" · ")) + "</small><small>" + esc(c.place || "") + "</small></div>" +
        '<div class="acts"><button class="mini" data-cmv="' + i + '|-1" title="위로">↑</button><button class="mini" data-cmv="' + i + '|1" title="아래로">↓</button>' +
        '<button class="mini" data-cedit="' + esc(c.id) + '">✏️ 수정</button><button class="mini del" data-cdel="' + esc(c.id) + '">🗑 삭제</button></div></div>';
    }).join("") || '<p class="muted">아직 강의가 없어요. ＋ 새 강의를 눌러 만들어 보세요.</p>';
  }
  function openCourse(c) {
    coEdit = c || null;
    $("co-form-h").textContent = c ? "강의 수정" : "새 강의";
    CO_F.forEach(function (f) { $(f[0]).value = c ? c[f[1]] || "" : ""; });
    if (!c) $("co-status").value = "모집중";
    $("co-curri").value = c ? (c.curriculum || []).join("\n") : "";
    $("co-form").hidden = false; window.scrollTo(0, 0); $("co-title").focus();
  }
  $("course-btn").addEventListener("click", function () {
    flushSave();
    M = null; curSid = null; editing = false;
    showPane("course"); renderList();
    $("co-form").hidden = true;
    loadCourses();
  });
  $("co-new").addEventListener("click", function () { openCourse(null); });
  $("co-cancel").addEventListener("click", function () { $("co-form").hidden = true; });
  $("co-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var c = coEdit ? JSON.parse(JSON.stringify(coEdit)) : { order: courses.length ? Math.max.apply(null, courses.map(function (x) { return x.order || 0; })) + 1 : 0 };
    CO_F.forEach(function (f) { c[f[1]] = $(f[0]).value.trim(); });
    if (!c.title) return;
    c.curriculum = $("co-curri").value.split(/\r?\n/).map(function (x) { return x.replace(/^\s*(\d+\s*주(차)?[.)·:]?|[-•*]|\d+[.)])\s*/, "").trim(); }).filter(Boolean);
    $("co-save").disabled = true;
    courseStore.save(c).then(function () {
      $("co-form").hidden = true; toast(coEdit ? "강의를 고쳤어요" : "강의를 올렸어요"); return loadCourses();
    }, function (err) {
      fail(/permission/i.test(String(err && (err.code || err.message))) ? new Error("저장할 권한이 없어요. Firebase 규칙을 새로 게시했는지 확인해 주세요.") : err);
    }).then(function () { $("co-save").disabled = false; });
  });
  $("co-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-cedit]");
    if (b) { openCourse(courses.filter(function (x) { return x.id === b.getAttribute("data-cedit"); })[0]); return; }
    var mv = e.target.closest("[data-cmv]");
    if (mv) {
      var p = mv.getAttribute("data-cmv").split("|"), a = +p[0], t = a + +p[1];
      if (t < 0 || t >= courses.length) return;
      var x = courses.splice(a, 1)[0]; courses.splice(t, 0, x);
      courses.forEach(function (c, i) { c.order = i; });
      drawCourses();
      Promise.all([courses[a], courses[t]].map(function (c) { return courseStore.save(c); })).catch(fail);
      return;
    }
    var d = e.target.closest("[data-cdel]"); if (!d) return;
    var c = courses.filter(function (x) { return x.id === d.getAttribute("data-cdel"); })[0]; if (!c) return;
    ask({ title: "이 강의를 삭제할까요?", text: "‘" + c.title + "’ 이(가) 강의 안내 페이지와 홈 화면에서 사라져요. 강의실과 교안은 그대로 남아요.", ok: "삭제", danger: true }).then(function (y) {
      if (!y) return;
      courseStore.remove(c.id).then(function () { toast("삭제했어요"); if (coEdit && coEdit.id === c.id) $("co-form").hidden = true; return loadCourses(); }, fail);
    });
  });
  $("co-import").addEventListener("click", function (e) {
    if (!e.target.closest("#co-import-btn")) return;
    Promise.all(courseStore.samples.map(function (s) { return courseStore.save(s); }))
      .then(function () { toast("가져왔어요"); return loadCourses(); }, fail);
  });

  /* ---------- 👥 관리자 관리 (최고관리자) ---------- */
  var requestsCache = [];
  function fmtDate(t) { if (!t) return ""; var d = new Date(t); return d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate(); }
  function loadAdmins() {
    $("admin-url").textContent = location.href.split("#")[0].split("?")[0];
    $("super-list").innerHTML = '<div class="mg-ad"><span class="av s">★</span><div><b>최고관리자' + (ME.role === "super" ? " (나)" : "") + "</b><small>UID " +
      esc((window.SUPER_ADMIN_UIDS || []).join(", ") || ME.uid || "") + " · firebase-config.js와 firestore.rules에서 정해요</small></div></div>";
    $("rq-list").innerHTML = $("ad-list").innerHTML = '<p class="muted">불러오는 중…</p>';
    return Promise.all([ST.listRequests(), ST.listAdmins()]).then(function (r) {
      requestsCache = r[0].sort(function (a, b) { return (a.requestedAt || 0) - (b.requestedAt || 0); });
      adminsCache = r[1].sort(function (a, b) { return (a.addedAt || 0) - (b.addedAt || 0); });
      $("rq-count").textContent = requestsCache.length ? requestsCache.length + "명" : "";
      $("rq-list").innerHTML = requestsCache.map(function (q) {
        return '<div class="mg-ad req"><span class="av">' + esc((q.name || "?").charAt(0)) + "</span><div><b>" + esc(q.name || "(이름 없음)") + "</b><small>" +
          esc(q.email || "") + " · " + fmtDate(q.requestedAt) + " 신청 · UID " + esc(String(q.uid).slice(0, 8)) + "…</small></div>" +
          '<button class="mini ok" data-approve="' + esc(q.uid) + '">승인</button><button class="mini" data-decline="' + esc(q.uid) + '">거절</button></div>';
      }).join("") || '<p class="muted">승인을 기다리는 신청이 없어요.</p>';
      $("ad-count").textContent = adminsCache.length + "명";
      $("ad-list").innerHTML = adminsCache.map(function (a) {
        var old = String(a.uid).indexOf("@") > -1;
        return '<div class="mg-ad' + (old ? " old" : "") + '"><span class="av">' + esc((a.name || "?").charAt(0)) + "</span><div><b>" + esc(a.name || "(이름 없음)") + "</b><small>" +
          (old ? "예전 방식(이메일)으로 등록됨 — 이 사람이 관리자 페이지에서 다시 신청하면 승인할 때 강의실까지 자동으로 옮겨져요"
               : esc(a.email || "") + (a.addedAt ? " · " + fmtDate(a.addedAt) + " 승인" : "") + " · UID " + esc(String(a.uid).slice(0, 8)) + "…") +
          '</small></div><button class="mini del" data-rmadmin="' + esc(a.uid) + '">삭제</button></div>';
      }).join("") || '<p class="muted">아직 일반관리자가 없어요.</p>';
      renderList();
    }, function (e) {
      console.error(e);
      $("rq-list").innerHTML = "";
      $("ad-list").innerHTML = '<div class="mg-err">관리자 명단을 불러오지 못했어요. Firebase 규칙을 새로 게시했는지 확인해 주세요.</div>';
    });
  }
  $("admins-btn").addEventListener("click", function () {
    flushSave();
    M = null; curSid = null; editing = false;
    showPane("admins"); renderList();
    loadAdmins();
  });
  $("rq-list").addEventListener("click", function (e) {
    var ap = e.target.closest("[data-approve]"), de = e.target.closest("[data-decline]");
    var uid = (ap || de) && (ap || de).getAttribute(ap ? "data-approve" : "data-decline"); if (!uid) return;
    var q = requestsCache.filter(function (x) { return x.uid === uid; })[0]; if (!q) return;
    if (ap) {
      ap.disabled = true;
      ST.approveRequest(q).then(function (moved) {
        toast((q.name || "신청자") + " 님을 일반관리자로 승인했어요" + (moved ? " · 예전 강의실 " + moved + "개를 옮겼어요" : ""));
        return loadAdmins();
      }, function (err) { ap.disabled = false; fail(err); });
    } else {
      ask({ title: "신청을 거절할까요?", text: (q.name || "") + " 님의 관리자 신청을 지워요. 다시 신청할 수 있어요.", ok: "거절", danger: true }).then(function (y) {
        if (y) ST.declineRequest(uid).then(function () { toast("거절했어요"); return loadAdmins(); }, fail);
      });
    }
  });
  $("ad-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-rmadmin]"); if (!b) return;
    var uid = b.getAttribute("data-rmadmin"), a = adminsCache.filter(function (x) { return x.uid === uid; })[0] || {};
    ask({ title: "이 관리자를 삭제할까요?", text: (a.name || "이 관리자") + " 님은 더 이상 관리자 페이지에 들어올 수 없어요. 맡았던 강의실은 남아 있고, 최고관리자가 계속 관리할 수 있어요.", ok: "삭제", danger: true }).then(function (y) {
      if (!y) return;
      ST.removeAdmin(uid).then(function () { toast("삭제했어요"); return loadAdmins(); }, fail);
    });
  });
  /* 최고관리자는 승인 대기 신청이 있으면 알려 줘요 */
  function checkRequests() {
    if (ME.role !== "super") return;
    ST.listRequests().then(function (l) {
      var b = $("admins-btn");
      b.textContent = "👥 관리자 관리" + (l.length ? " (" + l.length + ")" : "");
      if (l.length) toast("관리자 신청 " + l.length + "건이 승인을 기다려요");
    }, function () {});
  }
})();
