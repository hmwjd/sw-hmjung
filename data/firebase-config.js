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

/* 최고관리자 Google 계정 (firestore.rules 의 superEmails() 에도 똑같이 적어야 합니다)
   - 최고관리자: 사이트 정보, 공지사항, 강의 안내, 관리자 관리, 모든 강의실
   - 일반관리자: 관리자 페이지 → 👥 관리자 관리에서 최고관리자가 추가해요 (자기 강의실만 관리) */
window.SUPER_ADMINS = ["hmjung8964@gmail.com"];
window.TEACHER_EMAILS = window.SUPER_ADMINS; // 예전 이름 호환

/* 데모 모드에서만 쓰는 최고관리자 코드 (Firebase 연결 후에는 Google 로그인으로 대체) */
window.DEMO_TEACHER_CODE = "teacher";
