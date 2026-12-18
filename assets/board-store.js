/* 소통 보드 저장소
   - Firebase 설정이 있으면 Firestore(실시간, 모두가 함께 봄)
   - 없으면 데모 모드(이 브라우저의 localStorage에만 저장) */
(function () {
  var FB_VER = "10.12.2";
  var REACTIONS = ["like", "heart", "clap", "wow", "idea"];

  function uidLocal() {
    try {
      var u = localStorage.getItem("bd:uid");
      if (!u) { u = "u" + Math.random().toString(36).slice(2, 10); localStorage.setItem("bd:uid", u); }
      return u;
    } catch (e) { return "u-temp"; }
  }
  function nameLocal() { try { return localStorage.getItem("cr:name") || "익명"; } catch (e) { return "익명"; } }
  function isTeacherEmail(email) {
    return !!email && (window.TEACHER_EMAILS || []).map(function (x) { return String(x).toLowerCase(); }).indexOf(String(email).toLowerCase()) > -1;
  }

  /* ---------------- 데모(로컬) 저장소 ---------------- */
  function demoStore(boardId, seed) {
    var KEY = "bd:" + boardId, postL = [], cmtL = {};
    var user = { uid: uidLocal(), name: nameLocal(), teacher: false };
    try { user.teacher = sessionStorage.getItem("bd:teacher") === "1"; } catch (e) {}
    var userL = [];

    function load() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
    function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} emit(); }
    var data = load();
    if (!data) { data = { posts: {}, comments: {} }; (seed || []).forEach(function (p, i) { var id = "seed" + i; data.posts[id] = Object.assign({ uid: "teacher-seed", teacher: true, pinned: false, reactions: {}, commentCount: 0, createdAt: Date.now() - (i + 1) * 3600e3 }, p); }); save(data); }
    function emit() {
      var arr = Object.keys(data.posts).map(function (id) { return Object.assign({ id: id }, data.posts[id]); });
      postL.forEach(function (cb) { cb(arr); });
      Object.keys(cmtL).forEach(function (pid) { var cs = list(pid); cmtL[pid].forEach(function (cb) { cb(cs); }); });
    }
    function list(pid) {
      var c = data.comments[pid] || {};
      return Object.keys(c).map(function (id) { return Object.assign({ id: id }, c[id]); }).sort(function (a, b) { return a.createdAt - b.createdAt; });
    }
    window.addEventListener("storage", function (e) { if (e.key === KEY) { data = load() || data; emit(); } });
    function nid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

    return Promise.resolve({
      mode: "demo",
      user: user,
      onUser: function (cb) { userL.push(cb); cb(user); },
      subscribePosts: function (cb) { postL.push(cb); setTimeout(emit, 0); return function () { postL = postL.filter(function (x) { return x !== cb; }); }; },
      addPost: function (p) {
        data.posts[nid()] = { column: p.column, title: p.title, body: p.body, name: user.name, uid: user.uid, teacher: user.teacher, pinned: false, reactions: {}, commentCount: 0, edited: false, createdAt: Date.now() };
        save(data); return Promise.resolve();
      },
      updatePost: function (id, p) { Object.assign(data.posts[id], { title: p.title, body: p.body, edited: true }); save(data); return Promise.resolve(); },
      deletePost: function (id) { delete data.posts[id]; delete data.comments[id]; save(data); return Promise.resolve(); },
      setPin: function (id, on) { data.posts[id].pinned = on; save(data); return Promise.resolve(); },
      toggleReaction: function (id, key, on) {
        var r = data.posts[id].reactions = data.posts[id].reactions || {}, a = r[key] = r[key] || [];
        var i = a.indexOf(user.uid); if (on && i < 0) a.push(user.uid); if (!on && i > -1) a.splice(i, 1);
        save(data); return Promise.resolve();
      },
      subscribeComments: function (pid, cb) {
        (cmtL[pid] = cmtL[pid] || []).push(cb); cb(list(pid));
        return function () { cmtL[pid] = (cmtL[pid] || []).filter(function (x) { return x !== cb; }); };
      },
      addComment: function (pid, body) {
        (data.comments[pid] = data.comments[pid] || {})[nid()] = { body: body, name: user.name, uid: user.uid, teacher: user.teacher, createdAt: Date.now() };
        data.posts[pid].commentCount = (data.posts[pid].commentCount || 0) + 1; save(data); return Promise.resolve();
      },
      deleteComment: function (pid, cid) {
        delete (data.comments[pid] || {})[cid]; data.posts[pid].commentCount = Math.max(0, (data.posts[pid].commentCount || 1) - 1); save(data); return Promise.resolve();
      },
      teacherLogin: function (code) {
        if (code !== window.DEMO_TEACHER_CODE) return Promise.reject(new Error("강사 코드가 맞지 않아요"));
        user.teacher = true; try { sessionStorage.setItem("bd:teacher", "1"); } catch (e) {}
        userL.forEach(function (cb) { cb(user); }); emit(); return Promise.resolve();
      },
      logout: function () { user.teacher = false; try { sessionStorage.removeItem("bd:teacher"); } catch (e) {} userL.forEach(function (cb) { cb(user); }); emit(); return Promise.resolve(); }
    });
  }

  /* ---------------- Firebase 저장소 ---------------- */
  function firebaseStore(boardId, cfg) {
    var base = "https://www.gstatic.com/firebasejs/" + FB_VER + "/";
    return Promise.all([import(base + "firebase-app.js"), import(base + "firebase-auth.js"), import(base + "firebase-firestore.js")]).then(function (m) {
      var A = m[1], F = m[2];
      var app = m[0].initializeApp(cfg);
      var auth = A.getAuth(app), db = F.getFirestore(app);
      var user = { uid: null, name: nameLocal(), teacher: false, email: null }, userL = [];
      var posts = F.collection(db, "boards", boardId, "posts");
      function pref(id) { return F.doc(db, "boards", boardId, "posts", id); }
      function cref(pid) { return F.collection(db, "boards", boardId, "posts", pid, "comments"); }
      function ms(t) { return t && t.toMillis ? t.toMillis() : Date.now(); }

      var api = {
        mode: "firebase",
        user: user,
        onUser: function (cb) { userL.push(cb); cb(user); },
        subscribePosts: function (cb, onErr) {
          return F.onSnapshot(F.query(posts, F.orderBy("createdAt", "desc")), function (snap) {
            cb(snap.docs.map(function (d) { var x = d.data({ serverTimestamps: "estimate" }); x.id = d.id; x.createdAt = ms(x.createdAt); return x; }));
          }, onErr);
        },
        addPost: function (p) {
          return F.addDoc(posts, { column: p.column, title: p.title, body: p.body, name: user.name, uid: user.uid, teacher: user.teacher, pinned: false, reactions: {}, commentCount: 0, edited: false, createdAt: F.serverTimestamp() });
        },
        updatePost: function (id, p) { return F.updateDoc(pref(id), { title: p.title, body: p.body, edited: true }); },
        deletePost: function (id) { return F.deleteDoc(pref(id)); },
        setPin: function (id, on) { return F.updateDoc(pref(id), { pinned: !!on }); },
        toggleReaction: function (id, key, on) {
          if (REACTIONS.indexOf(key) < 0) return Promise.resolve();
          var u = {}; u["reactions." + key] = on ? F.arrayUnion(user.uid) : F.arrayRemove(user.uid);
          return F.updateDoc(pref(id), u);
        },
        subscribeComments: function (pid, cb) {
          return F.onSnapshot(F.query(cref(pid), F.orderBy("createdAt", "asc")), function (snap) {
            cb(snap.docs.map(function (d) { var x = d.data({ serverTimestamps: "estimate" }); x.id = d.id; x.createdAt = ms(x.createdAt); return x; }));
          });
        },
        addComment: function (pid, body) {
          return F.addDoc(cref(pid), { body: body, name: user.name, uid: user.uid, teacher: user.teacher, createdAt: F.serverTimestamp() })
            .then(function () { return F.updateDoc(pref(pid), { commentCount: F.increment(1) }); });
        },
        deleteComment: function (pid, cid) {
          return F.deleteDoc(F.doc(db, "boards", boardId, "posts", pid, "comments", cid))
            .then(function () { return F.updateDoc(pref(pid), { commentCount: F.increment(-1) }); });
        },
        teacherLogin: function () { return A.signInWithPopup(auth, new A.GoogleAuthProvider()); },
        logout: function () { return A.signOut(auth); }
      };

      return new Promise(function (resolve, reject) {
        var first = true;
        A.onAuthStateChanged(auth, function (u) {
          if (!u) { A.signInAnonymously(auth).catch(reject); return; }
          user.uid = u.uid; user.email = u.email || null; user.teacher = isTeacherEmail(u.email);
          userL.forEach(function (cb) { cb(user); });
          if (first) { first = false; resolve(api); }
        });
      });
    });
  }

  window.REACTION_EMOJI = { like: "👍", heart: "❤️", clap: "👏", wow: "😮", idea: "💡" };
  window.createBoardStore = function (boardId, seed) {
    if (window.FIREBASE_CONFIG) return firebaseStore(boardId, window.FIREBASE_CONFIG);
    return demoStore(boardId, seed);
  };
})();
