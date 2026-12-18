/* 강의 안내 저장소
   - Firebase: courses 컬렉션 (누구나 읽기, 강사만 쓰기) → 관리자 페이지 📚 강의 안내에서 관리
   - Firebase 설정이 없으면: 관리자 데모 저장값(이 브라우저) → 없으면 data/site-data.js 의 courses
   페이지가 열리면 마지막으로 받은 목록을 먼저 쓰고, 최신 목록을 받아 바뀌었으면 "site:update" 로 다시 그리게 합니다. */
(function () {
  var CACHE = "site:courses";
  var S = window.SITE = window.SITE || {};
  var samples = (S.courses || []).map(function (c, i) { var x = JSON.parse(JSON.stringify(c)); x.order = i; return x; });

  function sort(list) {
    return list.slice().sort(function (a, b) {
      var ao = a.order == null ? 999 : a.order, bo = b.order == null ? 999 : b.order;
      return ao - bo || (a.createdAt || 0) - (b.createdAt || 0);
    });
  }
  function demoGet() { try { return JSON.parse(localStorage.getItem("cs:courses")); } catch (e) { return null; } }
  function demoPut(l) { localStorage.setItem("cs:courses", JSON.stringify(l)); }
  function cached() { try { return JSON.parse(localStorage.getItem(CACHE)); } catch (e) { return null; } }
  function nid() { return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }

  var c0 = cached();
  if (c0) S.courses = c0;
  else if (window.FIREBASE_CONFIG) S.courses = [];
  else S.courses = sort(demoGet() || samples);

  var store = window.courseStore = {
    samples: samples,
    sort: sort,
    list: function (opts) {
      var job = !window.FIREBASE_CONFIG ? Promise.resolve(demoGet() || samples)
        : window.fbReady(opts).then(function (fb) {
          return fb.F.getDocs(fb.F.collection(fb.db, "courses")).then(function (snap) {
            return snap.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; });
          });
        });
      return job.then(function (l) {
        l = sort(l);
        try { localStorage.setItem(CACHE, JSON.stringify(l)); } catch (e) {}
        return l;
      });
    },
    save: function (c) {
      c = JSON.parse(JSON.stringify(c));
      var id = c.id || nid(); c.id = id;
      c.updatedAt = Date.now(); if (!c.createdAt) c.createdAt = Date.now();
      if (!window.FIREBASE_CONFIG) {
        var l = demoGet() || JSON.parse(JSON.stringify(samples));
        var i = l.findIndex(function (x) { return x.id === id; });
        if (i > -1) l[i] = c; else l.push(c);
        demoPut(l); return Promise.resolve(id);
      }
      var data = JSON.parse(JSON.stringify(c)); delete data.id;
      return window.fbReady().then(function (fb) { return fb.F.setDoc(fb.F.doc(fb.db, "courses", id), data); }).then(function () { return id; });
    },
    remove: function (id) {
      if (!window.FIREBASE_CONFIG) {
        demoPut((demoGet() || JSON.parse(JSON.stringify(samples))).filter(function (x) { return x.id !== id; }));
        return Promise.resolve();
      }
      return window.fbReady().then(function (fb) { return fb.F.deleteDoc(fb.F.doc(fb.db, "courses", id)); });
    }
  };

  /* 관리자 페이지가 아니면 최신 목록을 받아 화면을 다시 그리게 해요 */
  var page = document.body && document.body.getAttribute("data-page");
  if (page !== "admin") {
    store.list().then(function (l) {
      if (JSON.stringify(l) === JSON.stringify(S.courses)) return;
      S.courses = l;
      try { document.dispatchEvent(new CustomEvent("site:update")); } catch (e) {}
    }, function (e) { if (window.console) console.warn("강의 안내를 불러오지 못했어요", e); });
  }
})();
