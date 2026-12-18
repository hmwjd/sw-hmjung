/* 공통: 헤더·푸터 그리기, 작은 도우미 함수 */
(function () {
  var S = window.SITE || {};
  var page = document.body.getAttribute("data-page") || "";

  window.esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };
  window.courseById = function (id) {
    return (S.courses || []).filter(function (c) { return c.id === id; })[0];
  };

  var nav = [
    { id: "typing", href: "typing.html", label: "타자 연습" },
    { id: "courses", href: "courses.html", label: "강의 안내" },
    { id: "materials", href: "materials.html", label: "교안 자료실" },
    { id: "classroom", href: "classroom.html", label: "강의실 입장" }
  ];

  var header = document.getElementById("site-header");
  var footer = document.getElementById("site-footer");
  var baseTitle = document.title;
  function draw() {
    S = window.SITE || {};
    if (header) {
      header.className = "site-header";
      var open = header.querySelector(".nav.open");
      header.innerHTML =
        '<div class="wrap">' +
        '<a class="logo" href="index.html"><span class="logo-mark">' + esc((S.name || "배움터").charAt(0)) + "</span>" + esc(S.name || "배움터") + "</a>" +
        '<button class="menu-btn" aria-label="메뉴 열기">메뉴</button>' +
        '<nav class="nav' + (open ? " open" : "") + '">' +
        nav.map(function (n, i) {
          return '<a href="' + n.href + '"' + (n.id === page ? ' class="active"' : "") + '><span class="num">0' + (i + 1) + "</span>" + n.label + "</a>";
        }).join("") +
        "</nav></div>";
      header.querySelector(".menu-btn").addEventListener("click", function () {
        header.querySelector(".nav").classList.toggle("open");
      });
    }
    if (footer) {
      var t = S.instructor || {};
      footer.className = "site-footer";
      footer.innerHTML =
        '<div class="wrap"><span>© ' + new Date().getFullYear() + " " + esc(S.name || "") + (t.name ? " · " + esc(t.name) : "") + "</span>" +
        "<span>" + (t.email ? '문의 <a href="mailto:' + esc(t.email) + '">' + esc(t.email) + "</a>" : "") +
        (t.phone ? (t.email ? " · " : "") + esc(t.phone) : "") + (t.email || t.phone ? " · " : "") + '<a href="admin.html" style="color:inherit">관리자</a></span></div>';
    }
    if (S.name && !document.body.classList.contains("in-class")) document.title = baseTitle.replace("배움터", S.name);
    document.querySelectorAll(".logo-mark").forEach(function (m) {
      m.classList.toggle("has-img", !!S.logo);
      if (S.logo) m.innerHTML = '<img src="' + esc(S.logo) + '" alt="">'; else m.textContent = (S.name || "배움터").charAt(0);
    });
    // 브라우저 탭 아이콘
    var icon = document.querySelector("link[rel=icon]");
    if (S.logo) { if (!icon) { icon = document.createElement("link"); icon.rel = "icon"; document.head.appendChild(icon); } icon.href = S.logo; }
    else if (icon) icon.remove();
    var sn = document.getElementById("site-name"); if (sn) sn.textContent = S.name || "배움터";
  }
  draw();
  document.addEventListener("site:update", draw);
})();
