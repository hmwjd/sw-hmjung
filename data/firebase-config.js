/* =========================================================
   Firebase 연결 설정 (소통보드 저장용)
   ---------------------------------------------------------
   README.md 의 "소통보드 Firebase 연결" 순서대로 프로젝트를 만든 뒤,
   Firebase 콘솔에서 복사한 firebaseConfig 값을 아래 null 자리에 붙여 넣으세요.

   비어 있으면(null) 소통보드는 '데모 모드'로 동작합니다.
   데모 모드에서는 글이 각자 브라우저에만 저장되어 다른 사람에게 보이지 않아요.

   ※ 이 값은 공개되어도 괜찮은 '주소'입니다. 실제 보호는
     firestore.rules (보안 규칙)이 담당합니다.
   ========================================================= */

window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyBVGkCdWuS0Nd_96soJSB7TiTmcp07QPaY",
  authDomain: "sw-hmjung.firebaseapp.com",
  projectId: "sw-hmjung",
  storageBucket: "sw-hmjung.firebasestorage.app",
  messagingSenderId: "513120488459",
  appId: "1:513120488459:web:7fcc9c66e7caba60098b0e"
};
/* 예시)
window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "my-class.firebaseapp.com",
  projectId: "my-class",
  storageBucket: "my-class.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
*/

/* 최고관리자 Firebase 사용자 UID (이메일 대신 UID를 써서 공개 저장소에 이메일이 드러나지 않아요)
   - firestore.rules 의 superUids() 에도 똑같이 적어야 합니다
   - UID 찾기: Firebase 콘솔 → Authentication → 사용자 → '사용자 UID'
     (관리자 페이지에 로그인했을 때 화면 위쪽에도 표시돼요)
   - 최고관리자: 사이트 정보, 공지사항, 강의 안내, 관리자 관리, 모든 강의실
   - 일반관리자: 관리자 페이지에서 '관리자 신청' → 최고관리자가 👥 관리자 관리에서 승인 (자기 강의실만 관리) */
window.SUPER_ADMIN_UIDS = ["4pMEeRMuaCONSSW84MuRWZC81k23"];

/* Firebase App Check (봇 차단) - reCAPTCHA v3 '사이트 키'
   README.md 의 'App Check 켜기' 순서대로 키를 만든 뒤 null 자리에 "따옴표 안에" 넣으세요. */
window.APP_CHECK_SITE_KEY = null;

/* 데모 모드에서만 쓰는 최고관리자 코드 (Firebase 연결 후에는 Google 로그인으로 대체) */
window.DEMO_TEACHER_CODE = "teacher";
