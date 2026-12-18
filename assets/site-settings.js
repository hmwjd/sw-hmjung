/* 사이트 정보(사이트 이름, 첫 화면 문구, 강사 정보) 불러오기
   - Firebase 의 settings/site 문서에 저장된 값을 씁니다 (관리자 → ⚙️ 사이트 정보에서 수정)
   - data/site-data.js 의 값은 Firebase 에 값이 없을 때 쓰는 기본값이에요
   - 화면이 깜빡이지 않도록 마지막으로 받은 값을 브라우저에 기억해 두었다가 먼저 보여 줍니다 */
(function () {
  var KEY = "site:settings";
  var S = window.SITE = window.SITE || {};
  var FIELDS = ["name", "tagline"], T_FIELDS = ["name", "title", "intro", "email", "phone", "photo"];

  function apply(v) {
    if (!v) return;
    FIELDS.forEach(function (k) { if (typeof v[k] === "string" && v[k]) S[k] = v[k]; });
    if (typeof v.logo === "string") S.logo = v.logo; // 빈 값이면 로고를 지운 것
    S.instructor = S.instructor || {};
    var t = v.instructor || {};
    T_FIELDS.forEach(function (k) { if (typeof t[k] === "string") S.instructor[k] = t[k]; });
  }
  function cached() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  function remember(v) { try { localStorage.setItem(KEY, JSON.stringify(v || null)); } catch (e) {} }

  apply(cached());

  /* 저장된 값 읽기 / 쓰기 (관리자 페이지에서도 사용) */
  window.siteSettings = {
    fields: FIELDS, instructorFields: T_FIELDS,
    current: function () {
      var t = S.instructor || {};
      return { name: S.name || "", tagline: S.tagline || "", logo: S.logo || "", instructor: { name: t.name || "", title: t.title || "", intro: t.intro || "", email: t.email || "", phone: t.phone || "", photo: t.photo || "" } };
    },
    load: function (opts) {
      if (!window.FIREBASE_CONFIG) {
        try { return Promise.resolve(JSON.parse(localStorage.getItem("cs:settings"))); } catch (e) { return Promise.resolve(null); }
      }
      return window.fbReady(opts).then(function (fb) {
        return fb.F.getDoc(fb.F.doc(fb.db, "settings", "site")).then(function (d) { return d.exists() ? d.data() : null; });
      });
    },
    save: function (v) {
      v = JSON.parse(JSON.stringify(v)); v.updatedAt = Date.now();
      var job = !window.FIREBASE_CONFIG
        ? Promise.resolve(localStorage.setItem("cs:settings", JSON.stringify(v)))
        : window.fbReady().then(function (fb) { return fb.F.setDoc(fb.F.doc(fb.db, "settings", "site"), v); });
      return job.then(function () { apply(v); remember(v); fire(); });
    }
  };
  function fire() { try { document.dispatchEvent(new CustomEvent("site:update")); } catch (e) {} }

  /* 페이지가 열리면 최신 값을 받아 와서, 바뀌었으면 다시 그립니다 */
  var admin = document.body && document.body.getAttribute("data-page") === "admin";
  window.siteSettings.load(admin ? { anonymous: false } : undefined).then(function (v) {
    if (!v) return;
    var before = JSON.stringify(cached());
    apply(v); remember(v);
    if (JSON.stringify(v) !== before) fire();
  }).catch(function (e) { if (window.console) console.warn("사이트 정보를 불러오지 못했어요", e); });
})();
