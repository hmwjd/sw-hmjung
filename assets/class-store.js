/* 강의실 저장소: 관리자가 만든 강의실·교안·이미지
   - Firebase 설정이 있으면 Firestore (classes/{입장코드})
   - 없으면 데모 모드: 이 브라우저(localStorage)에만 저장 */
(function () {
  function up(c) { return String(c || "").trim().toUpperCase(); }
  function nid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function L(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    } catch (e) { if (v !== undefined) throw new Error("브라우저 저장 공간이 가득 찼어요 (데모 모드)"); }
    return null;
  }

  /* ---------------- 데모 ---------------- */
  function demo() {
    function all() { try { return JSON.parse(L("cs:classes")) || {}; } catch (e) { return {}; } }
    function put(m) { L("cs:classes", JSON.stringify(m)); }
    var listeners = [];
    function admins() { try { return JSON.parse(L("cs:admins")) || {}; } catch (e) { return {}; } }
    function requests() { try { return JSON.parse(L("cs:requests")) || {}; } catch (e) { return {}; } }
    function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; }
    /* 데모에서는 이메일을 UID 대신 써요 */
    function me() {
      var uid = ss("bd:uid"); if (!uid) return { teacher: false, role: null, uid: null, email: null };
      var role = uid === "demo-super" ? "super" : admins()[uid] ? "manager" : null;
      ss("bd:teacher", role ? "1" : null);
      return { teacher: !!role, role: role, uid: uid, email: uid === "demo-super" ? null : uid, name: (admins()[uid] || {}).name || "" };
    }
    function fire() { var u = me(); listeners.forEach(function (cb) { cb(u); }); }
    return {
      mode: "demo",
      get: function (code) { return Promise.resolve(all()[up(code)] || null); },
      sessions: function (code) {
        var m = all()[up(code)], out = {};
        if (m) (m.days || []).forEach(function (d) { (d.sessions || []).forEach(function (s) { out[s.id] = L("cs:s:" + m.code + ":" + s.id) || ""; }); });
        return Promise.resolve(out);
      },
      getImage: function (code, id) { return Promise.resolve(L("cs:i:" + up(code) + ":" + id)); },
      list: function () {
        var a = all(), u = me();
        return Promise.resolve(Object.keys(a).map(function (k) { return a[k]; }).filter(function (c) { return u.role === "super" || (u.role === "manager" && c.owner === u.uid); }));
      },
      save: function (meta) { var a = all(); meta.code = up(meta.code); meta.updatedAt = Date.now(); a[meta.code] = meta; put(a); return Promise.resolve(meta); },
      saveSession: function (code, sid, md) { L("cs:s:" + up(code) + ":" + sid, md); return Promise.resolve(); },
      deleteSession: function (code, sid) { L("cs:s:" + up(code) + ":" + sid, null); return Promise.resolve(); },
      addImage: function (code, data) { var id = nid(); L("cs:i:" + up(code) + ":" + id, data); return Promise.resolve(id); },
      remove: function (code) {
        code = up(code); var a = all(); delete a[code]; put(a);
        try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf("cs:s:" + code + ":") === 0 || k.indexOf("cs:i:" + code + ":") === 0) localStorage.removeItem(k); }); } catch (e) {}
        return Promise.resolve();
      },
      copy: function (from, to) {
        from = up(from); to = up(to); var a = all();
        if (!a[from]) return Promise.reject(new Error("원본이 없어요"));
        if (a[to]) return Promise.reject(new Error("이미 있는 입장코드예요"));
        var m = JSON.parse(JSON.stringify(a[from])); m.code = to; m.updatedAt = Date.now(); a[to] = m; put(a);
        try { Object.keys(localStorage).forEach(function (k) {
          var pre = ["cs:s:", "cs:i:"].filter(function (p) { return k.indexOf(p + from + ":") === 0; })[0];
          if (pre) localStorage.setItem(pre + to + ":" + k.slice((pre + from + ":").length), localStorage.getItem(k));
        }); } catch (e) { return Promise.reject(new Error("브라우저 저장 공간이 부족해요")); }
        return Promise.resolve(m);
      },
      me: me,
      onAuth: function (cb) { listeners.push(cb); cb(me()); },
      /* 데모 로그인: 최고관리자 코드, 또는 이메일(등록돼 있으면 일반관리자, 아니면 신청 화면) */
      login: function (input) {
        input = String(input || "").trim();
        if (input === window.DEMO_TEACHER_CODE) ss("bd:uid", "demo-super");
        else if (/^[^@\s]+@[^@\s]+$/.test(input)) ss("bd:uid", input.toLowerCase());
        else return Promise.reject(new Error("최고관리자 코드나 이메일을 적어 주세요"));
        fire(); return Promise.resolve();
      },
      logout: function () { ss("bd:uid", null); ss("bd:teacher", null); fire(); return Promise.resolve(); },
      listAdmins: function () { var a = admins(); return Promise.resolve(Object.keys(a).map(function (k) { return Object.assign({ uid: k }, a[k]); })); },
      removeAdmin: function (uid) { var a = admins(); delete a[uid]; L("cs:admins", JSON.stringify(a)); return Promise.resolve(); },
      listRequests: function () { var r = requests(); return Promise.resolve(Object.keys(r).map(function (k) { return Object.assign({ uid: k }, r[k]); })); },
      myRequest: function () { var u = me(); return Promise.resolve(u.uid ? requests()[u.uid] || null : null); },
      requestAccess: function (name) {
        var u = me(), r = requests();
        r[u.uid] = { name: name, email: u.email, requestedAt: Date.now() };
        L("cs:requests", JSON.stringify(r)); return Promise.resolve();
      },
      approveRequest: function (req) {
        var a = admins(), r = requests();
        a[req.uid] = { name: req.name || "", email: req.email || "", addedAt: Date.now() };
        delete r[req.uid];
        L("cs:admins", JSON.stringify(a)); L("cs:requests", JSON.stringify(r)); return Promise.resolve(0);
      },
      declineRequest: function (uid) { var r = requests(); delete r[uid]; L("cs:requests", JSON.stringify(r)); return Promise.resolve(); }
    };
  }

  /* ---------------- Firebase ---------------- */
  function firebase(fb) {
    var A = fb.A, F = fb.F, db = fb.db;
    function cdoc(code) { return F.doc(db, "classes", up(code)); }
    function sub(code, name) { return F.collection(db, "classes", up(code), name); }
    var cur = { teacher: false, role: null, uid: null, email: null };
    function clearSub(code, name) {
      return F.getDocs(sub(code, name)).then(function (snap) {
        return Promise.all(snap.docs.map(function (d) { return F.deleteDoc(d.ref); }));
      });
    }
    return {
      mode: "firebase",
      get: function (code) {
        if (!up(code) || /[\/.]/.test(code)) return Promise.resolve(null);
        return F.getDoc(cdoc(code)).then(function (d) { return d.exists() ? d.data() : null; });
      },
      sessions: function (code) {
        return F.getDocs(sub(code, "sessions")).then(function (snap) { var o = {}; snap.docs.forEach(function (d) { o[d.id] = d.data().md || ""; }); return o; });
      },
      getImage: function (code, id) {
        return F.getDoc(F.doc(db, "classes", up(code), "images", id)).then(function (d) { return d.exists() ? d.data().data : null; });
      },
      /* 최고관리자는 모든 강의실, 일반관리자는 자기 강의실(owner)만 */
      list: function () {
        var col = F.collection(db, "classes");
        var q = cur.role === "super" ? col : F.query(col, F.where("owner", "==", cur.uid || "-"));
        return F.getDocs(q).then(function (snap) { return snap.docs.map(function (d) { return d.data(); }); });
      },
      save: function (meta) {
        meta.code = up(meta.code); meta.updatedAt = Date.now();
        return F.setDoc(cdoc(meta.code), JSON.parse(JSON.stringify(meta))).then(function () { return meta; });
      },
      saveSession: function (code, sid, md) { return F.setDoc(F.doc(db, "classes", up(code), "sessions", sid), { md: md }); },
      deleteSession: function (code, sid) { return F.deleteDoc(F.doc(db, "classes", up(code), "sessions", sid)); },
      addImage: function (code, data) {
        var id = nid();
        return F.setDoc(F.doc(db, "classes", up(code), "images", id), { data: data }).then(function () { return id; });
      },
      remove: function (code) {
        return Promise.all([clearSub(code, "sessions"), clearSub(code, "images")]).then(function () { return F.deleteDoc(cdoc(code)); });
      },
      copy: function (from, to) {
        var self = this;
        return Promise.all([self.get(from), self.get(to)]).then(function (r) {
          if (!r[0]) throw new Error("원본이 없어요");
          if (r[1]) throw new Error("이미 있는 입장코드예요");
          var m = JSON.parse(JSON.stringify(r[0])); m.code = up(to);
          return self.save(m).then(function () {
            return Promise.all(["sessions", "images"].map(function (name) {
              return F.getDocs(sub(from, name)).then(function (snap) {
                return Promise.all(snap.docs.map(function (d) { return F.setDoc(F.doc(db, "classes", up(to), name, d.id), d.data()); }));
              });
            }));
          }).then(function () { return m; });
        });
      },
      me: function () { return cur; },
      onAuth: function (cb) {
        A.onAuthStateChanged(fb.auth, function (u) {
          window.adminRole(fb, u).then(function (role) {
            var real = u && !u.isAnonymous;
            cur = { teacher: !!role, role: role, uid: real ? u.uid : null, email: real && u.email ? String(u.email).toLowerCase() : null, name: real ? u.displayName || "" : "" };
            cb(cur);
          });
        });
      },
      login: function () { return A.signInWithPopup(fb.auth, new A.GoogleAuthProvider()); },
      logout: function () { return A.signOut(fb.auth); },
      /* 일반관리자 명단 (최고관리자만) - 문서 이름이 UID 예요. 이메일은 공개되지 않는 데이터베이스 안에만 있어요 */
      listAdmins: function () {
        return F.getDocs(F.collection(db, "admins")).then(function (snap) { return snap.docs.map(function (d) { var x = d.data(); x.uid = d.id; return x; }); });
      },
      removeAdmin: function (uid) { return F.deleteDoc(F.doc(db, "admins", uid)); },
      /* 관리자 신청 · 승인 */
      listRequests: function () {
        return F.getDocs(F.collection(db, "adminRequests")).then(function (snap) { return snap.docs.map(function (d) { var x = d.data(); x.uid = d.id; return x; }); });
      },
      myRequest: function () {
        if (!cur.uid) return Promise.resolve(null);
        return F.getDoc(F.doc(db, "adminRequests", cur.uid)).then(function (d) { return d.exists() ? d.data() : null; }, function () { return null; });
      },
      requestAccess: function (name) {
        return F.setDoc(F.doc(db, "adminRequests", cur.uid), { name: String(name || "").slice(0, 40), email: cur.email || "", requestedAt: Date.now() });
      },
      /* 승인: admins/{UID} 를 만들고, 예전(이메일) 방식으로 그 사람에게 맡겼던 강의실을 UID로 옮겨요 */
      approveRequest: function (req) {
        return F.setDoc(F.doc(db, "admins", req.uid), { name: req.name || "", email: req.email || "", addedAt: Date.now(), addedBy: cur.uid })
          .then(function () { return F.deleteDoc(F.doc(db, "adminRequests", req.uid)); })
          .then(function () {
            if (!req.email) return 0;
            return F.getDocs(F.query(F.collection(db, "classes"), F.where("owner", "==", req.email))).then(function (snap) {
              return Promise.all(snap.docs.map(function (d) { return F.updateDoc(d.ref, { owner: req.uid }); })).then(function () { return snap.docs.length; });
            }).then(function (n) {
              return F.deleteDoc(F.doc(db, "admins", req.email)).catch(function () {}).then(function () { return n; });
            });
          });
      },
      declineRequest: function (uid) { return F.deleteDoc(F.doc(db, "adminRequests", uid)); }
    };
  }

  var cache = null;
  window.classStore = function (opts) {
    if (cache) return cache;
    cache = window.fbReady(opts).then(function (fb) { return fb ? firebase(fb) : demo(); });
    return cache;
  };
  window.classStoreUp = up;
  window.classStoreId = nid;
})();
