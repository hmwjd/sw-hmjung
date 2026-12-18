# 배움터 – 강의 소개 · 교안 공유 · 타자 연습 포털

GitHub Pages로 무료 호스팅하는 정적 홈페이지입니다. 서버나 빌드 과정이 필요 없습니다.

## 메뉴
| 메뉴 | 파일 | 내용 |
|---|---|---|
| 01 타자 연습 | `typing.html` | 자리 연습(기본자리·윗자리·아랫자리·쌍자음) / 낱말 / 문장, 한글·영문, 타수·정확도·최고 기록 |
| 02 강의 안내 | `courses.html` | 모집중·진행중·종료 강의, 커리큘럼, 신청 방법 |
| 03 교안 자료실 | `materials.html` | 강의별 교안 목록, PDF 바로 보기, 수강생 공유용 QR 코드 |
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

## 참고
- 공개 저장소의 파일은 누구나 볼 수 있습니다. 수강생 개인정보나 비공개 자료는 올리지 마세요.
- 낱말·문장은 `assets/typing-data.js` 에서 더 추가할 수 있습니다.
