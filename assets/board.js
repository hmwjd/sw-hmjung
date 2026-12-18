/* 소통 보드 화면 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var E = window.REACTION_EMOJI;
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function toast(msg) { var t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove("show"); }, 2000); }

  /* ---------- 어느 강의의 보드인지 ---------- */
  var code = (new URLSearchParams(location.search).get("code") || get("cr:code") || "").toUpperCase();
  function goGate() { location.replace("classroom.html" + (code ? "?code=" + encodeURIComponent(code) : "")); }
  if (!code || !get("cr:name")) { goGate(); return; }
  window.classStore().then(function (cs) { return cs.get(code).catch(function () { return null; }); }).then(function (meta) {
    var C = meta && meta.open !== false ? meta : (window.CLASSES || []).filter(function (c) { return String(c.code).toUpperCase() === code; })[0];
    if (!C || !C.board) { goGate(); return; }
    start(C);
  });

  function start(C) {
  var B = C.board;
  B.id = B.id || code.toLowerCase();
  document.title = B.title + " · " + ((window.SITE || {}).name || "배움터");
  document.body.style.setProperty("--bd", B.color || "#3d2c6e");
  $("bd-title").textContent = B.title;
  $("bd-sub").textContent = C.title + (C.subtitle ? " · " + C.subtitle : "");
  $("back").href = "classroom.html";
  $("c-col").innerHTML = B.columns.map(function (c, i) { return '<option value="' + i + '">' + esc(c) + "</option>"; }).join("");

  var seed = [
    { column: 0, pinned: true, name: "강사", title: "소통 보드 사용법", body: "질문은 '질문게시판'에, 완성한 작품은 '작품 자랑'에 올려 주세요.\n다른 분 글에 공감과 댓글도 남겨 주세요 😊" },
    { column: 1, name: "강사", title: "실습 파일", body: "교안 자료실에서 받을 수 있어요.\n" + location.href.replace(/board\.html.*$/, "materials.html") }
  ];

  var S = null, posts = [], q = "", openCmts = {}, cmtUnsub = {}, cmtData = {};

  window.createBoardStore(B.id, seed).then(function (store) {
    S = store;
    var demo = S.mode === "demo";
    $("status").classList.toggle("demo", demo);
    $("status-t").textContent = demo ? "데모 모드" : "실시간 연결됨";
    $("demo-note").hidden = !demo;
    S.onUser(function (u) { $("teacher-btn").textContent = u.teacher ? "강사 로그아웃" : "강사 로그인"; render(); });
    S.subscribePosts(function (list) { posts = list; render(); }, function (err) {
      $("status").classList.add("demo"); $("status-t").textContent = "연결 오류";
      toast("보드를 불러오지 못했어요. Firebase 보안 규칙을 확인해 주세요."); console.error(err);
    });
  }).catch(function (err) {
    console.error(err);
    $("status-t").textContent = "연결 실패";
    $("cols").innerHTML = '<div class="bd-demo">보드에 연결하지 못했어요. Firebase 설정(익명 로그인 사용, 승인된 도메인)을 확인해 주세요.<br><small>' + esc(err && err.message || err) + "</small></div>";
  });

  /* ---------- 그리기 ---------- */
  function ago(t) {
    var s = (Date.now() - t) / 1000;
    if (s < 60) return "방금";
    if (s < 3600) return Math.floor(s / 60) + "분 전";
    if (s < 86400) return Math.floor(s / 3600) + "시간 전";
    if (s < 86400 * 7) return Math.floor(s / 86400) + "일 전";
    var d = new Date(t); return d.getFullYear() + "년 " + (d.getMonth() + 1) + "월 " + d.getDate() + "일";
  }
  function linkify(text) {
    return esc(text).replace(/(https?:\/\/[^\s<]+[^\s<.,)\]'"!?])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  }
  function mine(p) { return S && p.uid === S.user.uid; }
  function sorted(col) {
    return posts.filter(function (p) { return +p.column === col; })
      .filter(function (p) { return !q || ((p.title || "") + " " + p.body + " " + p.name).toLowerCase().indexOf(q) > -1; })
      .sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.createdAt - a.createdAt; });
  }
  function cardHTML(p, slide) {
    var u = S ? S.user : {}, rx = p.reactions || {};
    var rxHtml = Object.keys(E).filter(function (k) { return (rx[k] || []).length; }).map(function (k) {
      return '<button class="rx' + ((rx[k] || []).indexOf(u.uid) > -1 ? " me" : "") + '" data-rx="' + k + '">' + E[k] + " " + rx[k].length + "</button>";
    }).join("");
    var canMenu = !slide && (mine(p) || u.teacher);
    return '<article class="card-p' + (p.pinned ? " pinned" : "") + '" data-id="' + esc(p.id) + '">' +
      '<div class="cp-h"><div class="av' + (p.teacher ? " t" : "") + '">' + esc((p.name || "?").charAt(0)) + "</div>" +
      '<div class="cp-who"><b>' + esc(p.name) + "</b>" + (p.teacher ? '<span class="tag t">강사</span>' : "") + (p.pinned ? '<span class="tag pin">고정</span>' : "") +
      "<small>" + ago(p.createdAt) + (p.edited ? " · 수정됨" : "") + "</small></div>" +
      (canMenu ? '<button class="menu-b" data-menu aria-label="글 메뉴">⋮</button>' : "") + "</div>" +
      (p.title ? '<div class="cp-title">' + esc(p.title) + "</div>" : "") +
      '<div class="cp-body">' + linkify(p.body || "") + "</div>" +
      (slide ? "" :
        '<div class="cp-foot">' + rxHtml + '<button class="rx rx-add" data-rxadd aria-label="공감 추가">😊＋</button>' +
        '<button class="cm" data-cm>💬 ' + (p.commentCount || 0) + "</button></div>" +
        '<div class="cmts' + (openCmts[p.id] ? " open" : "") + '" data-cmts>' + cmtsHTML(p) + "</div>") +
      "</article>";
  }
  function cmtsHTML(p) {
    if (!openCmts[p.id]) return "";
    var u = S.user;
    return (cmtData[p.id] || []).map(function (c) {
      return '<div class="cmt"><div><b>' + esc(c.name) + "</b>" + (c.teacher ? '<span class="tag t">강사</span>' : "") + esc(c.body) + "<small>" + ago(c.createdAt) + "</small></div>" +
        (c.uid === u.uid || u.teacher ? '<button class="x" data-delc="' + esc(c.id) + '" aria-label="댓글 삭제">×</button>' : "") + "</div>";
    }).join("") + '<form class="cmt-f" data-cform><input maxlength="500" placeholder="댓글 추가" aria-label="댓글"><button>등록</button></form>';
  }
  function render() {
    if (!S) return;
    var active = document.activeElement, keep = active && active.closest && active.closest("[data-cform]") ? { id: active.closest(".card-p").getAttribute("data-id"), v: active.value } : null;
    $("cols").innerHTML = B.columns.map(function (name, ci) {
      var list = sorted(ci);
      return '<section class="bd-col"><div class="bd-col-h"><b>' + esc(name) + "</b><span>" + list.length + "</span></div>" +
        '<button class="bd-add" data-add="' + ci + '" aria-label="' + esc(name) + '에 글쓰기">＋</button>' +
        (list.length ? list.map(function (p) { return cardHTML(p); }).join("") : (q ? '<div class="bd-empty">검색 결과 없음</div>' : "")) + "</section>";
    }).join("");
    if (keep) { var inp = document.querySelector('.card-p[data-id="' + keep.id + '"] [data-cform] input'); if (inp) { inp.value = keep.v; inp.focus(); } }
  }

  /* ---------- 글쓰기 ---------- */
  var editing = null;
  function compose(col, post) {
    editing = post || null;
    $("c-head").textContent = post ? "글 고치기" : "새 글 쓰기";
    $("c-ok").textContent = post ? "저장" : "게시";
    $("c-col").value = post ? post.column : (col || 0);
    $("c-col").disabled = !!post;
    $("c-title").value = post ? post.title || "" : "";
    $("c-body").value = post ? post.body : "";
    $("compose").showModal();
    setTimeout(function () { $("c-body").focus(); }, 50);
  }
  $("fab").addEventListener("click", function () { compose(0); });
  $("c-cancel").addEventListener("click", function () { $("compose").close(); });
  $("cform").addEventListener("submit", function (e) {
    e.preventDefault();
    var body = $("c-body").value.trim(), title = $("c-title").value.trim();
    if (!body) return;
    var job = editing ? S.updatePost(editing.id, { title: title, body: body }) : S.addPost({ column: +$("c-col").value, title: title, body: body });
    $("c-ok").disabled = true;
    job.then(function () { $("compose").close(); toast(editing ? "고쳤어요" : "게시했어요"); }, function (err) { toast("저장하지 못했어요"); console.error(err); })
      .then(function () { $("c-ok").disabled = false; });
  });

  /* ---------- 카드 동작 ---------- */
  function closePop() { document.querySelectorAll(".pop").forEach(function (p) { p.remove(); }); }
  function pop(anchor, html, cls) {
    closePop();
    var r = anchor.getBoundingClientRect(), el = document.createElement("div");
    el.className = "pop " + (cls || ""); el.innerHTML = html;
    document.body.appendChild(el);
    var left = Math.min(r.left + window.scrollX, window.scrollX + innerWidth - el.offsetWidth - 10);
    el.style.left = Math.max(8, left) + "px"; el.style.top = (r.bottom + window.scrollY + 6) + "px";
    return el;
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest(".pop") && !e.target.closest("[data-menu],[data-rxadd]")) closePop();
  });

  $("cols").addEventListener("click", function (e) {
    var t = e.target, card = t.closest(".card-p"), id = card && card.getAttribute("data-id"), p = id && posts.filter(function (x) { return x.id === id; })[0];
    var add = t.closest("[data-add]");
    if (add) return compose(+add.getAttribute("data-add"));
    if (!p) return;
    var u = S.user;

    var rxb = t.closest("[data-rx]");
    if (rxb) { var k = rxb.getAttribute("data-rx"); S.toggleReaction(id, k, ((p.reactions || {})[k] || []).indexOf(u.uid) < 0).catch(fail); return; }

    if (t.closest("[data-rxadd]")) {
      var el = pop(t.closest("[data-rxadd]"), Object.keys(E).map(function (k) { return '<button data-pick="' + k + '">' + E[k] + "</button>"; }).join(""), "emo");
      el.addEventListener("click", function (ev) {
        var k = ev.target.getAttribute("data-pick"); if (!k) return;
        var on = ((p.reactions || {})[k] || []).indexOf(u.uid) < 0;
        S.toggleReaction(id, k, on).catch(fail); closePop();
      });
      return;
    }

    if (t.closest("[data-menu]")) {
      var items = "";
      if (mine(p)) items += '<button data-act="edit">고치기</button>';
      if (u.teacher) items += '<button data-act="pin">' + (p.pinned ? "고정 해제" : "맨 위에 고정") + "</button>";
      items += '<button class="danger" data-act="del">삭제</button>';
      var m = pop(t.closest("[data-menu]"), items);
      m.addEventListener("click", function (ev) {
        var a = ev.target.getAttribute("data-act"); if (!a) return; closePop();
        if (a === "edit") compose(null, p);
        if (a === "pin") S.setPin(id, !p.pinned).catch(fail);
        if (a === "del") confirmDel(function () { S.deletePost(id).then(function () { toast("삭제했어요"); }, fail); });
      });
      return;
    }

    if (t.closest("[data-cm]")) {
      if (openCmts[id]) { openCmts[id] = false; if (cmtUnsub[id]) cmtUnsub[id](); delete cmtUnsub[id]; render(); return; }
      openCmts[id] = true;
      cmtUnsub[id] = S.subscribeComments(id, function (list) { cmtData[id] = list; render(); });
      render();
      var inp = document.querySelector('.card-p[data-id="' + id + '"] [data-cform] input'); if (inp) inp.focus();
      return;
    }

    var dc = t.closest("[data-delc]");
    if (dc) { S.deleteComment(id, dc.getAttribute("data-delc")).catch(fail); }
  });
  $("cols").addEventListener("submit", function (e) {
    var f = e.target.closest("[data-cform]"); if (!f) return;
    e.preventDefault();
    var id = f.closest(".card-p").getAttribute("data-id"), inp = f.querySelector("input"), v = inp.value.trim();
    if (!v) return;
    inp.value = "";
    S.addComment(id, v).catch(fail);
  });
  function fail(err) { console.error(err); toast("처리하지 못했어요. 권한을 확인해 주세요."); }

  var delCb = null;
  function confirmDel(cb) {
    delCb = cb;
    var c = document.getElementById("del-dlg");
    if (!c) {
      document.body.insertAdjacentHTML("beforeend", '<dialog class="compose" id="del-dlg"><form method="dialog" style="padding:22px 24px"><h2>이 글을 삭제할까요?</h2><p class="muted" style="margin:0">삭제하면 되돌릴 수 없어요.</p><div class="row"><button type="button" class="btn btn-ghost" data-close>취소</button><button type="button" class="btn btn-primary" id="del-ok" style="background:var(--bad)">삭제</button></div></form></dialog>');
      c = document.getElementById("del-dlg");
      c.querySelector("[data-close]").addEventListener("click", function () { c.close(); });
      $("del-ok").addEventListener("click", function () { c.close(); if (delCb) delCb(); });
    }
    c.showModal();
  }

  /* ---------- 상단 도구 ---------- */
  $("search").addEventListener("input", function (e) { q = e.target.value.trim().toLowerCase(); render(); });
  $("share-btn").addEventListener("click", function () {
    var link = location.href.split("#")[0];
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(function () { toast("보드 링크를 복사했어요"); }, function () { toast(link); });
    else toast(link);
  });
  $("teacher-btn").addEventListener("click", function () {
    if (!S) return;
    if (S.user.teacher) { S.logout().then(function () { toast("강사 모드를 끝냈어요"); }); return; }
    if (S.mode === "demo") { $("t-err").textContent = ""; $("t-code").value = ""; $("tdlg").showModal(); return; }
    S.teacherLogin().then(function () {
      if (!S.user.teacher) toast("이 Google 계정은 강사로 등록되어 있지 않아요");
      else toast("강사로 로그인했어요");
    }, function (err) { console.error(err); toast("로그인하지 못했어요"); });
  });
  $("tform").addEventListener("submit", function (e) {
    e.preventDefault();
    S.teacherLogin($("t-code").value).then(function () { $("tdlg").close(); toast("강사 모드예요"); }, function (err) { $("t-err").textContent = err.message; });
  });
  $("tdlg").querySelector("[data-close]").addEventListener("click", function () { $("tdlg").close(); });

  /* ---------- 슬라이드쇼 ---------- */
  var slideList = [], si = 0;
  function showSlide() {
    if (!slideList.length) { $("slide-card").innerHTML = '<div class="card-p">아직 글이 없어요.</div>'; $("s-pos").textContent = ""; return; }
    var p = slideList[si];
    $("slide-card").innerHTML = '<div style="text-align:center;margin-bottom:14px;opacity:.85;font-weight:700">' + esc(B.columns[p.column] || "") + "</div>" + cardHTML(p, true);
    $("s-pos").textContent = (si + 1) + " / " + slideList.length;
  }
  $("slide-btn").addEventListener("click", function () {
    slideList = []; B.columns.forEach(function (c, ci) { slideList = slideList.concat(sorted(ci)); });
    si = 0; showSlide(); $("slide").classList.add("open");
  });
  function move(d) { if (!slideList.length) return; si = (si + d + slideList.length) % slideList.length; showSlide(); }
  $("s-prev").addEventListener("click", function () { move(-1); });
  $("s-next").addEventListener("click", function () { move(1); });
  $("s-close").addEventListener("click", function () { $("slide").classList.remove("open"); });
  document.addEventListener("keydown", function (e) {
    if (!$("slide").classList.contains("open")) return;
    if (e.key === "ArrowRight") move(1);
    if (e.key === "ArrowLeft") move(-1);
    if (e.key === "Escape") $("slide").classList.remove("open");
  });

  setInterval(function () { if (!document.activeElement || !document.activeElement.closest || !document.activeElement.closest("[data-cform]")) render(); }, 60000);
  }
})();
