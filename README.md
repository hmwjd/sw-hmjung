# 배움터 – 강의 소개 · 교안 공유 · 타자 연습 포털

GitHub Pages로 무료 호스팅하는 정적 홈페이지입니다. 서버나 빌드 과정이 필요 없습니다.

## 메뉴
| 메뉴 | 파일 | 내용 |
|---|---|---|
| 01 타자 연습 | `typing.html` | 자리 연습(기본자리·윗자리·아랫자리·쌍자음) / 낱말 / 문장, 한글·영문, 타수·정확도·최고 기록 |
| 02 강의 안내 | `courses.html` | 모집중·진행중·종료 강의, 커리큘럼, 신청 방법 |
| 03 교안 자료실 | `materials.html` | 강의별 교안 목록, PDF 바로 보기, 수강생 공유용 QR 코드 |
| 04 강의실 입장 | `classroom.html` | 입장코드로 들어가는 교안 뷰어: 목차·검색, 차시 탭, 워크시트 진도, 메모장, 확인 퀴즈, 만족도 조사 |
| 소통 보드 | `board.html` | 패들렛 같은 칸별 게시판: 글·댓글·공감, 강사 고정·삭제, 슬라이드쇼 (Firebase 저장) |
| 홈 | `index.html` | 오늘의 수업, 열린 강의, 공지사항, 강사 소개 |

## GitHub에 올리기 (처음 한 번)
1. github.com 로그인 → 오른쪽 위 **+** → **New repository**
2. 이름 입력(예: `baeumteo`) → **Public** 선택 → **Create repository**
3. **uploading an existing file** 클릭 → 이 폴더 안의 파일과 폴더를 **전부** 끌어다 놓기 → **Commit changes**
4. 저장소 **Settings → Pages** → Source: **Deploy from a branch**, Branch: **main / (root)** → **Save**
5. 1~2분 뒤 `https://아이디.github.io/저장소이름/` 주소로 접속됩니다.

> 주소를 `https://아이디.github.io/` 로 짧게 쓰고 싶다면 저장소 이름을 `아이디.github.io` 로 만드세요.

## 내용 고치기
모든 글은 **`data/site-data.js`** 한 파일에 있습니다.
- GitHub에서 파일 열기 → 연필(✏️) 아이콘 → 수정 → **Commit changes**
- 사이트 이름, 강사 소개, 오늘의 수업, 공지사항, 강의, 교안 목록, 타자 연습용 나만의 문장

## 교안 올리기
1. 저장소의 `materials` 폴더로 들어가 **Add file → Upload files** 로 PDF 업로드
   (파일 이름은 영어·숫자로: 예 `hangul-week4.pdf`)
2. `data/site-data.js` 의 `materials` 목록에 한 줄 추가
   ```js
   { course: "hangul-doc", week: 4, title: "4주차 – 그림 넣기", date: "2026-12-21", type: "pdf", url: "materials/hangul-week4.pdf" },
   ```
- `type` 이 `pdf` 면 사이트 안에서 바로 열리고, `hwp`·`ppt`·`doc` 는 다운로드, `link`·`video` 는 새 창으로 열립니다.
- 유튜브·구글 드라이브 링크는 `type: "link"` 로 넣으면 됩니다.
- 파일 하나는 25MB(웹 업로드 기준)까지 올릴 수 있습니다. 큰 영상은 유튜브 링크를 쓰세요.
- `materials/sample.pdf` 는 예시 파일이니 실제 교안을 올린 뒤 지워도 됩니다.

## 수업 시간에 쓰기
- 교안 자료실 → 강의 선택 → **📱 수강생과 공유** → 화면의 QR을 수강생이 휴대폰으로 찍으면 바로 그 강의 교안 목록이 열립니다.
- 타자 연습 바로가기: `typing.html#keys`, `typing.html#words`, `typing.html#sentences`
- 최고 기록은 각 컴퓨터(브라우저)에 저장됩니다.

## 강의실 만들기
강의실은 **`data/classes.js`** 에서 설정합니다.
- `code`: 수강생에게 알려 줄 입장코드 (예: `HWP2026`)
- `days`: 회차 → 차시 순서와 교안 파일 경로
- `board`: 소통 보드 이름·색·칸 이름
- `surveyUrl`: 만족도 조사 링크 (구글 설문 등)

수강생에게는 `https://hmwjd.github.io/sw-hmjung/classroom.html?code=HWP2026` 처럼 코드가 들어간 링크를 주면 코드 입력 없이 이름만 쓰고 들어옵니다.

> 입장코드는 '문'이지 '자물쇠'가 아니에요. 공개 저장소라서 교안 파일은 주소를 알면 누구나 볼 수 있으니 비공개 자료는 올리지 마세요.

## 교안 쓰는 법 (마크다운)
`lessons/강의이름/` 폴더에 차시마다 `.md` 파일 하나, 캡처 이미지는 `img/` 폴더에 넣습니다.

````markdown
# 3차시 · 표 만들기              ← 차시 제목
## 3-1. 표 넣기 (10분)           ← 큰 제목 (목차에 나옴)
### STEP 1 · 표 만들기 창 열기 (2분)   ← STEP 으로 시작하면 '완료하기' 체크가 생겨 워크시트 진도에 잡혀요
![① 줄 4, 칸 3 입력](img/table-dialog.png)   ← 이미지 + 아래 설명
> [!TIP] 단축키                   ← 알림 상자: [!NOTE] 참고 / [!TIP] 도움말 / [!WARN] 주의
> 저장은 Alt + S

```quiz
Q. 표 안에서 다음 칸으로 가는 키는?
- Enter
- [x] Tab                        ← [x] 가 정답
> Tab은 다음 칸, Shift+Tab은 이전 칸이에요.   ← 해설
```
````

`lessons/hangul-doc/` 의 샘플 교안 4개를 복사해서 고쳐 쓰면 가장 쉽습니다.

## 소통 보드 Firebase 연결 (처음 한 번, 15분)
연결 전에는 **데모 모드**로 동작해서 글이 각자 브라우저에만 저장됩니다.

1. https://console.firebase.google.com → **프로젝트 추가** (Google 애널리틱스는 꺼도 됩니다)
2. 왼쪽 **빌드 → Authentication → 시작하기** → 로그인 방법에서 **익명** 과 **Google** 을 각각 **사용 설정**
3. Authentication → **설정 → 승인된 도메인** → **도메인 추가** → `hmwjd.github.io`
4. 왼쪽 **빌드 → Firestore Database → 데이터베이스 만들기** → 위치 `asia-northeast3 (서울)` → **프로덕션 모드**
5. Firestore → **규칙** 탭 → 저장소의 `firestore.rules` 내용을 통째로 붙여 넣고, `teacher@gmail.com` 을 강사 Gmail 주소로 바꾼 뒤 **게시**
6. 톱니바퀴 **프로젝트 설정 → 내 앱 → 웹(</>)** → 앱 등록 → 나오는 `firebaseConfig { ... }` 값을 복사
7. 저장소의 `data/firebase-config.js` 에서
   - `window.FIREBASE_CONFIG = null;` 을 복사한 값으로 바꾸고
   - `TEACHER_EMAILS` 를 5번과 같은 Gmail 주소로 바꾼 뒤 **Commit changes**
8. 1~2분 뒤 소통 보드 왼쪽 위가 **● 실시간 연결됨** 으로 바뀌면 완료. 강사는 **강사 로그인**(Google)으로 들어가면 글 고정·삭제를 할 수 있어요.

- 수강생은 로그인 없이(익명) 쓰고, 자기 글만 고치거나 지울 수 있어요.
- Firebase 무료 요금제(Spark)로 수업 규모는 충분합니다.
- 보드를 기수별로 새로 쓰려면 `classes.js` 의 `board.id` 를 바꾸면 빈 보드가 됩니다.

## 참고
- 공개 저장소의 파일은 누구나 볼 수 있습니다. 수강생 개인정보나 비공개 자료는 올리지 마세요.
- 낱말·문장은 `assets/typing-data.js` 에서 더 추가할 수 있습니다.
