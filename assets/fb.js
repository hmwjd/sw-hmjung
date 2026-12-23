/* Firebase 공통 연결 (설정이 없으면 null → 데모 모드) */
(function () {
  var VER = "10.12.2", base = "https://www.gstatic.com/firebasejs/" + VER + "/", p = null;

  /* 최고관리자인가 (firebase-config.js 의 SUPER_ADMIN_UIDS) */
  window.isSuperUid = function (uid) { return !!uid && (window.SUPER_ADMIN_UIDS || []).indexOf(uid) > -1; };

  /* 로그인한 사람의 역할: "super"(최고관리자) | "manager"(일반관리자, admins/{UID} 문서가 있음) | null
     익명 로그인(수강생)은 관리자가 아니에요 */
  window.adminRole = function (fb, u) {
    if (!u || u.isAnonymous || !u.uid) return Promise.resolve(null);
    if (window.isSuperUid(u.uid)) return Promise.resolve("super");
    return fb.F.getDoc(fb.F.doc(fb.db, "admins", u.uid)).then(function (d) { return d.exists() ? "manager" : null; }, function () { return null; });
  };

  /* opts.anonymous === false 이면 익명 로그인을 하지 않습니다 (관리자 페이지) */
  window.fbReady = function (opts) {
    if (!window.FIREBASE_CONFIG) return Promise.resolve(null);
    if (p) return p;
    opts = opts || {};
    var key = window.APP_CHECK_SITE_KEY;
    var mods = [import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")];
    if (key) mods.push(import(base + "firebase-app-check.js"));
    p = Promise.all(mods).then(function (m) {
      var A = m[1], F = m[2];
      var app = m[0].initializeApp(window.FIREBASE_CONFIG);
      /* App Check: 이 사이트에서 온 진짜 요청인지 reCAPTCHA v3로 확인해 봇의 접근을 막아요 */
      if (key && m[3]) {
        try { m[3].initializeAppCheck(app, { provider: new m[3].ReCaptchaV3Provider(key), isTokenAutoRefreshEnabled: true }); }
        catch (e) { if (window.console) console.warn("App Check를 켜지 못했어요", e); }
      }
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
