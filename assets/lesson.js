/* 마크다운 교안 읽기·그리기 (강의실과 관리자 미리보기에서 함께 사용) */
(function () {
  function strip(s) { return String(s).replace(/[`*_~]/g, "").replace(/!?\[(.*?)\]\(.*?\)/g, "$1").trim(); }

  /* 목차·검색·워크시트에 쓰는 구조. prefix 는 제목 id 앞부분 */
  function parse(md, prefix) {
    var out = { title: "", heads: [], blocks: [] }, fence = false, n = 0, head = null, buf = [];
    function flush() { var t = strip(buf.join(" ")).replace(/\s+/g, " ").trim(); if (t) out.blocks.push({ head: head, text: t }); buf = []; }
    String(md || "").split(/\r?\n/).forEach(function (ln) {
      if (/^\s*(```|~~~)/.test(ln)) { fence = !fence; return; }
      var m = !fence && ln.match(/^(#{1,3})\s+(.*)$/);
      if (m && m[1].length > 1) {
        flush();
        head = { level: m[1].length, text: strip(m[2]), id: prefix + (n++) };
        head.step = head.level === 3 && /^STEP\b/i.test(head.text);
        out.heads.push(head);
      } else if (m) { if (!out.title) out.title = strip(m[2]); }
      else buf.push(ln.replace(/^>\s?\[!\w+\]\s*/, "").replace(/^[>\-|#\s]+/, "").replace(/\|/g, " ").replace(/^Q\.\s*/, ""));
    });
    flush();
    return out;
  }

  /* opts: { info: parse 결과, base: 상대 이미지 기준 경로, image: function(id) → Promise<url>, toast: fn } */
  function render(el, md, opts) {
    opts = opts || {};
    var esc = window.esc;
    var renderer = new marked.Renderer();
    renderer.image = function (href, title, text) {
      href = String(href || "");
      var cap = text ? "<figcaption>" + esc(text) + "</figcaption>" : "";
      if (/^img:/.test(href)) return '<figure><img data-img="' + esc(href.slice(4)) + '" alt="' + esc(text) + '">' + cap + "</figure>";
      if (!/^(https?:|data:|\/)/.test(href) && opts.base) href = opts.base + href;
      return '<figure><img src="' + esc(href) + '" alt="' + esc(text) + '" loading="lazy">' + cap + "</figure>";
    };
    renderer.code = function (code, lang) {
      if (lang === "quiz") return '<div class="quiz" data-q="' + encodeURIComponent(code) + '"></div>';
      return false;
    };
    renderer.paragraph = function (text) {
      if (/^<figure>[\s\S]*<\/figure>$/.test(text.trim())) return text;
      return "<p>" + text + "</p>\n";
    };
    renderer.html = function (html) { return esc(html); }; // 교안 속 HTML 은 글자로 보여 줍니다
    el.innerHTML = marked.parse(String(md || ""), { renderer: renderer, gfm: true, breaks: false });

    var info = opts.info || parse(md, "h-"), k = 0;
    el.querySelectorAll("h2,h3").forEach(function (h) {
      var hi = info.heads[k++]; if (!hi) return;
      h.id = hi.id;
      if (hi.step && opts.steps !== false) {
        var b = document.createElement("button");
        b.className = "step-check"; b.setAttribute("data-step", hi.id);
        h.appendChild(b);
      }
    });
    el.querySelectorAll("img[data-img]").forEach(function (img) {
      if (!opts.image) return;
      opts.image(img.getAttribute("data-img")).then(function (url) { if (url) img.src = url; else img.alt = "(이미지를 찾지 못했어요) " + img.alt; });
    });
    el.querySelectorAll("blockquote").forEach(function (bq) {
      var p = bq.querySelector("p"); if (!p) return;
      var m = p.innerHTML.match(/^\[!(NOTE|TIP|WARN|WARNING|IMPORTANT)\]\s*([^\n<]*)(\n|<br>)?/i);
      if (!m) return;
      var kind = m[1].toUpperCase(), label = m[2] || { NOTE: "참고", TIP: "도움말", WARN: "주의", WARNING: "주의", IMPORTANT: "중요" }[kind];
      bq.className = "callout " + (kind === "TIP" ? "tip" : /WARN/.test(kind) ? "warn" : "note");
      p.innerHTML = '<span class="ct">' + label + "</span>" + p.innerHTML.slice(m[0].length);
    });
    el.querySelectorAll("a[href]").forEach(function (a) {
      var h = a.getAttribute("href");
      if (/^\s*javascript:/i.test(h)) a.removeAttribute("href");
      else if (/^https?:/.test(h)) { a.target = "_blank"; a.rel = "noopener"; }
    });
    el.querySelectorAll("pre").forEach(function (pre) {
      var b = document.createElement("button"); b.className = "copy"; b.textContent = "복사"; b.setAttribute("data-copy", "1"); pre.appendChild(b);
    });
    el.querySelectorAll(".quiz").forEach(function (qz) { quiz(qz, decodeURIComponent(qz.getAttribute("data-q")), opts.toast); });
    return info;
  }

  function quiz(box, src, toast) {
    var esc = window.esc, qs = [], q = null;
    src.split(/\r?\n/).forEach(function (ln) {
      var t = ln.trim(), m; if (!t) return;
      if ((m = t.match(/^Q\.?\s*(.*)$/))) { q = { q: m[1], opts: [], exp: "" }; qs.push(q); }
      else if (q && (m = t.match(/^-\s*(\[x\]\s*)?(.*)$/i))) q.opts.push({ t: m[2], ok: !!m[1] });
      else if (q && (m = t.match(/^>\s*(.*)$/))) q.exp += (q.exp ? " " : "") + m[1];
    });
    box.innerHTML = qs.map(function (q, qi) {
      return '<div class="qz"><div class="q"><em>Q' + (qi + 1) + "</em>" + esc(q.q) + "</div>" +
        q.opts.map(function (o, oi) { return '<button data-oi="' + oi + '"' + (o.ok ? ' data-ok="1"' : "") + ">" + esc(o.t) + "</button>"; }).join("") +
        '<div class="exp">💡 ' + esc(q.exp || "") + "</div></div>";
    }).join("");
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-oi]"); if (!b) return;
      var card = b.closest(".qz");
      card.querySelectorAll("button").forEach(function (x) { x.disabled = true; if (x.getAttribute("data-ok")) x.classList.add("right"); });
      if (!b.getAttribute("data-ok")) b.classList.add("wrong");
      card.classList.add("answered");
      if (toast) toast(b.getAttribute("data-ok") ? "정답이에요! 👏" : "아쉬워요. 해설을 확인해 보세요");
    });
  }

  window.Lesson = { parse: parse, render: render, strip: strip };
})();
