/* 타자 연습 프로그램 */
(function () {
  var S = window.SITE || {};
  var D = window.TYPING_DATA;
  var custom = (S.typing && S.typing.customSentences) || {};
  ["ko", "en"].forEach(function (l) { D.sentences[l] = D.sentences[l].concat(custom[l] || []); });

  /* ---------- 키보드 배열 (물리 키 → 영문 / 두벌식 한글 / Shift 한글) ---------- */
  var ROWS = [
    [["KeyQ", "q", "ㅂ", "ㅃ"], ["KeyW", "w", "ㅈ", "ㅉ"], ["KeyE", "e", "ㄷ", "ㄸ"], ["KeyR", "r", "ㄱ", "ㄲ"], ["KeyT", "t", "ㅅ", "ㅆ"],
     ["KeyY", "y", "ㅛ"], ["KeyU", "u", "ㅕ"], ["KeyI", "i", "ㅑ"], ["KeyO", "o", "ㅐ", "ㅒ"], ["KeyP", "p", "ㅔ", "ㅖ"]],
    [["KeyA", "a", "ㅁ"], ["KeyS", "s", "ㄴ"], ["KeyD", "d", "ㅇ"], ["KeyF", "f", "ㄹ"], ["KeyG", "g", "ㅎ"],
     ["KeyH", "h", "ㅗ"], ["KeyJ", "j", "ㅓ"], ["KeyK", "k", "ㅏ"], ["KeyL", "l", "ㅣ"], ["Semicolon", ";", ";"]],
    [["KeyZ", "z", "ㅋ"], ["KeyX", "x", "ㅌ"], ["KeyC", "c", "ㅊ"], ["KeyV", "v", "ㅍ"], ["KeyB", "b", "ㅠ"],
     ["KeyN", "n", "ㅜ"], ["KeyM", "m", "ㅡ"], ["Comma", ",", ","], ["Period", ".", "."], ["Slash", "/", "/"]]
  ];
  var FINGER_OF_COL = [0, 1, 2, 3, 3, 4, 4, 5, 6, 7];
  var FINGER_NAME = ["왼손 새끼", "왼손 약지", "왼손 중지", "왼손 검지", "오른손 검지", "오른손 중지", "오른손 약지", "오른손 새끼"];
  var KEYINFO = {};
  ROWS.forEach(function (row, r) { row.forEach(function (k, c) { KEYINFO[k[0]] = { row: r, col: c, en: k[1], ko: k[2], koS: k[3], finger: FINGER_OF_COL[c] }; }); });

  var STAGES = {
    ko: [
      { id: "home", label: "기본자리", keys: ["KeyA", "KeyS", "KeyD", "KeyF", "KeyJ", "KeyK", "KeyL"] },
      { id: "home2", label: "기본+가운데", keys: ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL"] },
      { id: "top", label: "윗자리", keys: ROWS[0].map(function (k) { return k[0]; }) },
      { id: "bottom", label: "아랫자리", keys: ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM"] },
      { id: "shift", label: "쌍자음·Shift", shift: true, keys: ["KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyO", "KeyP"] },
      { id: "all", label: "전체", mix: true }
    ],
    en: [
      { id: "home", label: "Home row", keys: ["KeyA", "KeyS", "KeyD", "KeyF", "KeyJ", "KeyK", "KeyL", "Semicolon"] },
      { id: "home2", label: "Home + G/H", keys: ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon"] },
      { id: "top", label: "Top row", keys: ROWS[0].map(function (k) { return k[0]; }) },
      { id: "bottom", label: "Bottom row", keys: ROWS[2].map(function (k) { return k[0]; }) },
      { id: "shift", label: "대문자", shift: true, keys: ROWS[0].concat(ROWS[1], ROWS[2]).map(function (k) { return k[0]; }).filter(function (c) { return c.indexOf("Key") === 0; }) },
      { id: "all", label: "전체", mix: true }
    ]
  };

  /* ---------- 한글 타수 계산 (두벌식 기준 실제 누르는 횟수) ---------- */
  var JUNG2 = { 9: 1, 10: 1, 11: 1, 14: 1, 15: 1, 16: 1, 19: 1 };              // ㅘㅙㅚㅝㅞㅟㅢ
  var JONG2 = { 3: 1, 5: 1, 6: 1, 9: 1, 10: 1, 11: 1, 12: 1, 13: 1, 14: 1, 15: 1, 18: 1 }; // ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ
  function strokes(ch) {
    var c = ch.charCodeAt(0) - 0xac00;
    if (c < 0 || c > 11171) return 1;
    var jung = Math.floor((c % 588) / 28), jong = c % 28;
    return 1 + (JUNG2[jung] ? 2 : 1) + (jong ? (JONG2[jong] ? 2 : 1) : 0);
  }

  /* ---------- 상태 ---------- */
  var state = { mode: "keys", lang: "ko", stage: 0 };
  var run = null; // 현재 연습 회차
  var $ = function (id) { return document.getElementById(id); };
  var stage = $("stage");

  function store(key, val) {
    try {
      if (val === undefined) return JSON.parse(localStorage.getItem(key) || "null");
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { return null; }
  }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function fmtTime(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2); }

  /* ---------- 화면 키보드 ---------- */
  function drawKeyboard() {
    var html = ROWS.map(function (row, r) {
      var keys = row.map(function (k, c) {
        var main = state.lang === "ko" ? k[2] : k[1].toUpperCase();
        var sub = state.lang === "ko" ? k[1].toUpperCase() : "";
        var home = (k[0] === "KeyF" || k[0] === "KeyJ") ? " home" : "";
        return '<div class="kk f' + FINGER_OF_COL[c] + home + '" data-code="' + k[0] + '"><small>' + sub + "</small>" + esc(main) + "</div>";
      }).join("");
      if (r === 2) keys = '<div class="kk wide" data-code="ShiftLeft">Shift</div>' + keys + '<div class="kk wide" data-code="ShiftRight">Shift</div>';
      return '<div class="kb-row">' + keys + "</div>";
    }).join("") + '<div class="kb-row"><div class="kk space" data-code="Space">Space</div></div>';
    $("kb").innerHTML = html;
    $("kb-note").textContent = "F와 J 키의 돌기에 검지를 올려 두세요. 키 아래 색은 담당 손가락입니다.";
  }
  function highlight(codes) {
    document.querySelectorAll(".kk.target-key").forEach(function (k) { k.classList.remove("target-key"); });
    (codes || []).forEach(function (c) { var el = document.querySelector('.kk[data-code="' + c + '"]'); if (el) el.classList.add("target-key"); });
  }
  document.addEventListener("keydown", function (e) {
    var el = document.querySelector('.kk[data-code="' + e.code + '"]');
    if (el) { el.classList.add("pressed"); setTimeout(function () { el.classList.remove("pressed"); }, 120); }
  });

  /* ---------- 통계 표시 ---------- */
  function setStats(speed, acc, done, total, ms) {
    $("s-speed").innerHTML = Math.round(speed) + "<em>타/분</em>";
    $("s-acc").innerHTML = (acc == null ? "-" : Math.round(acc)) + "<em>%</em>";
    $("s-prog").innerHTML = done + "<em>/ " + total + "</em>";
    $("s-time").textContent = fmtTime(ms);
  }
  var ticker = setInterval(function () { if (run && run.start && !run.finished) run.tick(); }, 250);

  function showBest() {
    var names = { keys: "자리 연습", words: "낱말 연습", sentences: "문장 연습" };
    var parts = [];
    ["keys", "words", "sentences"].forEach(function (m) {
      var b = store("typing:" + state.lang + ":" + m);
      if (b) parts.push(names[m] + " 최고 <b>" + b.speed + "타</b> (" + b.acc + "%)");
    });
    $("best").innerHTML = parts.length ? "🏆 이 컴퓨터에 저장된 기록 · " + parts.join(" · ") : "";
  }

  function finish(speed, acc, ms) {
    run.finished = true;
    speed = Math.round(speed); acc = Math.round(acc);
    var key = "typing:" + state.lang + ":" + state.mode;
    var best = store(key), msg = "";
    if (!best || speed > best.speed) { store(key, { speed: speed, acc: acc }); msg = best ? "최고 기록 갱신! (이전 " + best.speed + "타)" : "첫 기록이 저장되었어요."; }
    else msg = "최고 기록: " + best.speed + "타";
    $("r-speed").textContent = speed;
    $("r-acc").textContent = acc + "%";
    $("r-time").textContent = fmtTime(ms);
    $("r-best").textContent = msg;
    showBest();
    $("result-dlg").showModal();
  }
  $("r-again").addEventListener("click", function () { $("result-dlg").close(); start(); });
  $("r-close").addEventListener("click", function () { $("result-dlg").close(); });

  /* =========================================================
     1) 자리 연습 — 물리 키 기준이라 한/영 입력 상태와 관계없이 동작
     ========================================================= */
  function startKeys() {
    var stages = STAGES[state.lang], st = stages[state.stage] || stages[0];
    var pool = [];
    if (st.mix) {
      Object.keys(KEYINFO).forEach(function (code) {
        var k = KEYINFO[code];
        if (state.lang === "ko" && !/^Key/.test(code)) return;
        pool.push({ code: code, shift: false });
      });
    } else st.keys.forEach(function (code) { pool.push({ code: code, shift: !!st.shift }); });

    var N = 40, seq = [];
    while (seq.length < N) { var p = pool[Math.floor(Math.random() * pool.length)]; if (!seq.length || seq[seq.length - 1].code !== p.code || pool.length < 2) seq.push(p); }

    function label(it) {
      var k = KEYINFO[it.code];
      if (state.lang === "ko") return it.shift ? k.koS : k.ko;
      return it.shift ? k.en.toUpperCase() : k.en;
    }

    stage.innerHTML =
      '<div class="stage-opts">' + stages.map(function (s, i) { return '<button class="chip' + (i === state.stage ? " on" : "") + '" data-stage="' + i + '">' + s.label + "</button>"; }).join("") + "</div>" +
      '<div class="key-now"><div class="key-big" id="kbig"></div><div class="key-next" id="knext"></div></div>' +
      '<div class="finger-hint" id="fhint"></div>';

    run = { i: 0, ok: 0, bad: 0, start: 0, seq: seq };
    run.tick = function () {
      var ms = Date.now() - run.start;
      setStats(run.ok / Math.max(ms / 60000, 2 / 60), run.ok + run.bad ? run.ok / (run.ok + run.bad) * 100 : null, run.i, N, ms);
    };
    function paint() {
      var it = seq[run.i];
      $("kbig").textContent = label(it);
      $("knext").innerHTML = seq.slice(run.i + 1, run.i + 5).map(function (n) { return "<span>" + esc(label(n)) + "</span>"; }).join("");
      var k = KEYINFO[it.code];
      var shiftSide = k.finger < 4 ? "ShiftRight" : "ShiftLeft";
      $("fhint").innerHTML = "<b>" + FINGER_NAME[k.finger] + "</b> 손가락" + (it.shift ? " + 반대쪽 손 새끼손가락으로 <b>Shift</b>" : "");
      highlight(it.shift ? [it.code, shiftSide] : [it.code]);
    }
    run.onKey = function (e) {
      if (!KEYINFO[e.code] && e.code !== "Space") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!run.start) run.start = Date.now();
      var it = seq[run.i];
      if (e.code === it.code && e.shiftKey === it.shift) {
        run.ok++; run.i++;
        if (run.i >= N) { highlight([]); var ms = Date.now() - run.start; run.tick(); return finish(run.ok / (ms / 60000), run.ok / (run.ok + run.bad) * 100, ms); }
        paint();
      } else {
        run.bad++;
        var b = $("kbig"); b.classList.remove("wrong"); void b.offsetWidth; b.classList.add("wrong");
      }
      run.tick();
    };
    paint();
    setStats(0, null, 0, N, 0);
    stage.querySelectorAll("[data-stage]").forEach(function (b) {
      b.addEventListener("click", function () { state.stage = +b.getAttribute("data-stage"); b.blur(); start(); });
    });
  }
  document.addEventListener("keydown", function (e) {
    if (state.mode === "keys" && run && run.onKey && !run.finished && !$("result-dlg").open) run.onKey(e);
  });

  /* =========================================================
     2) 낱말 / 3) 문장 연습 — 입력창 사용 (한글 조합 중 글자 처리)
     ========================================================= */
  function paintTarget(el, target, typed, composing) {
    var html = "";
    for (var i = 0; i < target.length; i++) {
      var cls = "rest";
      if (i < typed.length) cls = (composing && i === typed.length - 1) ? "cur" : (typed[i] === target[i] ? "ok" : "bad");
      else if (i === typed.length) cls = "next";
      html += '<span class="' + cls + '">' + esc(target[i]) + "</span>";
    }
    if (typed.length > target.length) html += '<span class="bad">' + esc(typed.slice(target.length)) + "</span>";
    el.innerHTML = html;
  }
  function score(target, typed, composing) {
    var n = composing ? typed.length - 1 : typed.length, ok = 0, st = 0;
    for (var i = 0; i < n && i < target.length; i++) if (typed[i] === target[i]) { ok++; st += strokes(target[i]); }
    return { okChars: ok, strokes: st };
  }

  function startText() {
    var isWords = state.mode === "words";
    var src = isWords ? D.words[state.lang] : D.sentences[state.lang];
    var N = isWords ? 30 : 10;
    var items = shuffle(src); while (items.length < N) items = items.concat(shuffle(src)); items = items.slice(0, N);

    stage.innerHTML =
      '<div class="target' + (isWords ? "" : " sentence") + '" id="tgt"></div>' +
      '<input class="ty-input" id="inp" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="' +
      (state.lang === "ko" ? "한/영 키로 한글 입력 상태인지 확인하고 시작하세요" : "Switch your keyboard to English and start typing") + '">' +
      '<div class="ty-sub"><span>' + (isWords ? "다 치면 Enter 또는 Space" : "다 치면 Enter") + '</span><span id="nexttxt"></span></div>' +
      '<div class="prev-line" id="prev"></div>';
    highlight([]);

    var inp = $("inp"), tgt = $("tgt");
    run = { i: 0, start: 0, doneStrokes: 0, doneOk: 0, doneTotal: 0, composing: false, pending: false, last: 0 };

    function cur() { return items[run.i]; }
    function paint() {
      paintTarget(tgt, cur(), inp.value, run.composing);
      $("nexttxt").textContent = items[run.i + 1] ? "다음: " + items[run.i + 1] : "마지막입니다";
    }
    run.tick = function () {
      var ms = Date.now() - run.start;
      var live = score(cur() || "", inp.value, run.composing);
      setStats((run.doneStrokes + live.strokes) / Math.max(ms / 60000, 2 / 60), run.doneTotal ? run.doneOk / run.doneTotal * 100 : null, run.i, N, ms);
    };
    function submit() {
      var now = Date.now();
      if (now - run.last < 60 || run.finished) return;
      run.last = now; run.pending = false;
      var t = cur(), typed = inp.value.replace(/\s+$/, "");
      if (!typed) return;
      var sc = score(t, typed, false);
      run.doneStrokes += sc.strokes; run.doneOk += sc.okChars; run.doneTotal += Math.max(t.length, typed.length);
      var perfect = typed === t;
      $("prev").innerHTML = (perfect ? '<span class="ok">✔</span> ' : '<span class="bad">✘</span> ') + esc(typed) + (perfect ? "" : ' <span class="muted">→ ' + esc(t) + "</span>");
      run.i++; inp.value = "";
      if (run.i >= N) {
        var ms = Date.now() - run.start; run.tick();
        inp.disabled = true;
        return finish(run.doneStrokes / (ms / 60000), run.doneOk / run.doneTotal * 100, ms);
      }
      paint(); run.tick();
    }

    inp.addEventListener("compositionstart", function () { run.composing = true; });
    inp.addEventListener("compositionend", function () {
      run.composing = false; paint();
      if (run.pending) setTimeout(submit, 0);
    });
    inp.addEventListener("input", function (e) {
      if (!run.start) run.start = Date.now();
      if (e.isComposing !== undefined) run.composing = e.isComposing;
      if (isWords && / $/.test(inp.value) && !run.composing) { inp.value = inp.value.trim(); submit(); return; }
      paint();
    });
    inp.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.keyCode === 13) {
        e.preventDefault();
        if (e.isComposing) run.pending = true; else submit();
      }
    });
    inp.addEventListener("paste", function (e) { e.preventDefault(); });

    paint();
    setStats(0, null, 0, N, 0);
    setTimeout(function () { inp.focus(); }, 30);
  }

  /* ---------- 시작/전환 ---------- */
  function start() {
    if (run) run.finished = true;
    if (state.mode === "keys") startKeys(); else startText();
    showBest();
  }
  function seg(id, attr, key) {
    $(id).addEventListener("click", function (e) {
      var v = e.target.getAttribute(attr); if (!v) return;
      state[key] = v;
      $(id).querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b === e.target); });
      e.target.blur();
      if (key === "lang") drawKeyboard();
      start();
    });
  }
  seg("mode-seg", "data-mode", "mode");
  seg("lang-seg", "data-lang", "lang");

  var hash = location.hash.replace("#", "");
  if (/^(keys|words|sentences)$/.test(hash)) {
    state.mode = hash;
    $("mode-seg").querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-mode") === hash); });
  }
  drawKeyboard();
  start();
})();
