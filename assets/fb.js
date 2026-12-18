/* Firebase 공통 연결 (설정이 없으면 null → 데모 모드) */
(function () {
  var VER = "10.12.2", base = "https://www.gstatic.com/firebasejs/" + VER + "/", p = null;

  window.isTeacherEmail = function (email) {
    return !!email && (window.TEACHER_EMAILS || []).map(function (x) { return String(x).toLowerCase(); }).indexOf(String(email).toLowerCase()) > -1;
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
