/* Firebase 공통 연결 (설정이 없으면 null → 데모 모드) */
(function () {
  var VER = "10.12.2", base = "https://www.gstatic.com/firebasejs/" + VER + "/", p = null;

  /* 최고관리자인가 (firebase-config.js 의 SUPER_ADMINS) */
  window.isSuperEmail = function (email) {
    return !!email && (window.SUPER_ADMINS || window.TEACHER_EMAILS || []).map(function (x) { return String(x).toLowerCase(); }).indexOf(String(email).toLowerCase()) > -1;
  };
  window.isTeacherEmail = window.isSuperEmail; // 예전 이름 호환

  /* 로그인한 사람의 역할: "super"(최고관리자) | "manager"(일반관리자, admins/{이메일} 문서가 있음) | null */
  window.adminRole = function (fb, u) {
    if (!u || !u.email) return Promise.resolve(null);
    var e = String(u.email).toLowerCase();
    if (window.isSuperEmail(e)) return Promise.resolve("super");
    return fb.F.getDoc(fb.F.doc(fb.db, "admins", e)).then(function (d) { return d.exists() ? "manager" : null; }, function () { return null; });
  };

  /* opts.anonymous === false 이면 익명 로그인을 하지 않습니다 (관리자 페이지) */
  window.fbReady = function (opts) {
    if (!window.FIREBASE_CONFIG) return Promise.resolve(null);
    if (p) return p;
    opts = opts || {};
    p = Promise.all([import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")]).then(function (m) {
      var A = m[1], F = m[2];
      var app = m[0].initializeApp(window.FIREBASE_CONFIG);
      var fb = { A: A, F: F, app: app, auth: A.getAuth(app), db: F.getFirestore(app), user: null };
      return new Promise(function (resolve, reject) {
        var first = true;
        A.onAuthStateChanged(fb.auth, function (u) {
          fb.user = u;
          if (!u && opts.anonymous !== false) { A.signInAnonymously(fb.auth).catch(reject); return; }
          if (first) { first = false; resolve(fb); }
        });
      });
    });
    return p;
  };
})();
