/* 공지사항 저장소
   - Firebase: notices 컬렉션 (누구나 읽기, 강사만 쓰기)
   - Firebase 설정이 없으면: 관리자 데모 저장값(이 브라우저) → 없으면 data/site-data.js 의 notices */
(function () {
  var CACHE = "site:notices";
  function nid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function sort(list) {
    return list.slice().sort(function (a, b) {
      return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.date || "").localeCompare(String(a.date || "")) || (b.createdAt || 0) - (a.createdAt || 0);
    });
  }
  function demoGet() { try { return JSON.parse(localStorage.getItem("cs:notices")); } catch (e) { return null; } }
  function demoPut(list) { localStorage.setItem("cs:notices", JSON.stringify(list)); }

  window.noticeStore = {
    sort: sort,
    /* 마지막으로 받은 목록 (화면을 바로 그릴 때) */
    cached: function () {
      try { var c = JSON.parse(localStorage.getItem(CACHE)); if (c) return c; } catch (e) {}
      return window.FIREBASE_CONFIG ? null : sort((demoGet() || (window.SITE || {}).notices || []));
    },
    list: function (opts) {
      var job;
      if (!window.FIREBASE_CONFIG) job = Promise.resolve(demoGet() || ((window.SITE || {}).notices || []).map(function (n, i) { return Object.assign({ id: "sample" + i }, n); }));
      else job = window.fbReady(opts).then(function (fb) {
        return fb.F.getDocs(fb.F.collection(fb.db, "notices")).then(function (snap) {
          return snap.docs.map(function (d) { var x = d.data(); x.id = d.id; return x; });
        });
      });
      return job.then(function (list) {
        list = sort(list);
        try { localStorage.setItem(CACHE, JSON.stringify(list)); } catch (e) {}
        return list;
      });
    },
    save: function (n) {
      n = JSON.parse(JSON.stringify(n));
      var id = n.id || nid(); delete n.id;
      n.updatedAt = Date.now(); if (!n.createdAt) n.createdAt = Date.now();
      if (!window.FIREBASE_CONFIG) {
        var list = demoGet() || ((window.SITE || {}).notices || []).map(function (x, i) { return Object.assign({ id: "sample" + i }, x); });
        var i = list.findIndex(function (x) { return x.id === id; }); n.id = id;
        if (i > -1) list[i] = n; else list.push(n);
        demoPut(list); return Promise.resolve(id);
      }
      return window.fbReady().then(function (fb) { return fb.F.setDoc(fb.F.doc(fb.db, "notices", id), n); }).then(function () { return id; });
    },
    remove: function (id) {
      if (!window.FIREBASE_CONFIG) {
        var list = (demoGet() || ((window.SITE || {}).notices || []).map(function (x, i) { return Object.assign({ id: "sample" + i }, x); })).filter(function (x) { return x.id !== id; });
        demoPut(list); return Promise.resolve();
      }
      return window.fbReady().then(function (fb) { return fb.F.deleteDoc(fb.F.doc(fb.db, "notices", id)); });
    }
  };
})();
