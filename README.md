# 🐠 니모 (Nemo)

**Notion처럼 쓰는 로컬 노트 앱**입니다. 오픈소스 노트 앱 [AFFiNE](https://github.com/toeverything/AFFiNE)를 써 보고 참고해서, 핵심 기능만 골라 **빌드 도구 없이 순수 JavaScript로 처음부터 다시 만들었어요.**
기획·요구사항 정의·실행 검증·배포·보안 점검은 직접 했고, 코드 작성에는 AI 코딩 도구(Claude)를 활용했어요.
같은 코드로 **Windows 데스크톱 앱(Electron)** 과 **웹(nginx 정적 사이트)** 두 가지로 실행돼요.

> [!NOTE]
> **한눈에 보기**
> - 블록 편집기(`/` 메뉴), 하위 페이지, 데이터베이스(표·칸반 보드), 검색, 테마 6종, 대시보드 홈
> - 데이터는 서버 없이 **내 PC에만 저장** (데스크톱은 파일, 웹은 브라우저 저장소)
> - Electron 보안 설정(contextIsolation, CSP)과 nginx 보안 헤더 적용
> - <mark>**직접 테스트하다 찾은 보안 문제 2건을 고치고, 고친 뒤 다시 테스트해서 확인**</mark> → [테스트하며 찾고 고친 것](#-테스트하며-찾고-고친-것)
> - 자동 테스트: 웹 13/13 · 데스크톱 화면 13/13 · 실제 Electron 6/6 통과 (2026-12-17)

![대시보드 홈 (온실 테마)](docs/screenshots/05-dashboard.png)

---

## 📌 AFFiNE와의 관계

니모는 AFFiNE를 **포크한 것이 아니라 참고해서 새로 만든 것**이에요. AFFiNE의 코드는 한 줄도 가져오지 않았어요.

| | AFFiNE | 니모 |
|---|---|---|
| 성격 | 팀이 만드는 대규모 오픈소스 (Community Edition MIT) | 개인 학습용 작은 재구현 (AI 코딩 도구 활용) |
| 기술 | TypeScript, Rust, BlockSuite 편집기, Electron | **순수 JavaScript** + Electron, 빌드 과정 없음 |
| 코드 양 | 수십만 줄 | 약 1,800줄 (화면 1,346 + CSS 375 + Electron 49) |
| 참고한 것 | 블록 단위 편집, 페이지 트리, 데이터베이스 보드, 로컬 우선 저장이라는 **아이디어와 사용 흐름** | 이 흐름을 기능 단위로 정의하고 새로 구현 |

---

## ✨ 주요 기능

| 기능 | 설명 |
|---|---|
| 블록 편집 | `/` 를 치면 블록 메뉴(제목, 할 일, 토글, 콜아웃, 코드, 이미지 등 19종). Tab으로 들여쓰기, ⋮⋮ 를 끌어서 순서 변경 |
| 페이지 트리 | 페이지 안에 하위 페이지를 계속 만들 수 있음. 사이드바에서 접고 펼치기 |
| 데이터베이스 | 표 ↔ 칸반 보드 전환, 속성(선택·날짜·숫자·체크박스), 카드 끌어서 상태 변경 |
| 검색 | `Ctrl+K` 로 페이지 제목 검색 |
| 테마 | 시스템 · 라이트 · 다크 · 세피아 · 🐠 어항(물고기가 헤엄치는 배경) · 🪴 온실 |
| 대시보드 홈 | 시계, 날씨(예시 데이터), 할 일 진행률 위젯 |
| AI 도우미 패널 | 요약·다듬기·목차 만들기를 **규칙 기반**으로 처리 (외부 AI 연결 없음, 연결 지점 `window.PagebookAI.ask` 만 열어 둠) |
| 백업 | JSON 파일로 내보내기 / 가져오기 |

<details>
<summary>📷 화면 더 보기</summary>

| 블록 편집 | 데이터베이스 보드 |
|---|---|
| ![블록 편집](docs/screenshots/02-editor.png) | ![보드](docs/screenshots/03-board.png) |

| 🐠 어항 테마 | 다크 테마 |
|---|---|
| ![어항](docs/screenshots/04-theme-forest.png) | ![다크](docs/screenshots/04-theme-dark.png) |

</details>

---

## 🧩 구조

```mermaid
%%{init: {'theme':'base','themeVariables':{'fontSize':'14px','primaryColor':'#FFF4E6','primaryBorderColor':'#F4C38A','primaryTextColor':'#5B4636','lineColor':'#B8A9C9','edgeLabelBackground':'#FFFFFF','clusterBkg':'#F7F3FF','clusterBorder':'#D9CCF2'},'flowchart':{'curve':'basis','padding':18,'nodeSpacing':60,'rankSpacing':110}}}%%
flowchart LR
    UI["🖥️<br/>화면 코드<br/>renderer/app.js"]
    subgraph D["데스크톱 (Electron)"]
        PRE["🚪<br/>preload.js<br/>함수 3개만 공개"]
        MAIN["⚙️<br/>main.js<br/>파일 읽기·쓰기"]
        FILE["💾<br/>pagebook-data.json"]
    end
    subgraph W["웹 (nginx)"]
        LS["🗂️<br/>브라우저 저장소<br/>localStorage"]
    end
    UI --> PRE
    PRE --> MAIN
    MAIN --> FILE
    UI --> LS
    classDef pc fill:#E8F4FD,stroke:#8EC5E8,stroke-width:2px,rx:16,ry:16
    classDef fw fill:#FFE8EC,stroke:#F2A7B6,stroke-width:2px,rx:16,ry:16
    classDef srv fill:#FFF4E6,stroke:#F4C38A,stroke-width:2px,rx:16,ry:16
    classDef net fill:#E9F7EF,stroke:#9AD6B0,stroke-width:2px,rx:16,ry:16
    class UI pc
    class PRE fw
    class MAIN,FILE srv
    class LS net
```

화면 코드는 하나이고, 저장하는 곳만 다릅니다. Electron에서 `window.nativeStore` 가 있으면 파일에 저장하고, 없으면(웹) 브라우저 저장소에 저장해요.

```
nemo/
├─ app/                  데스크톱 앱 (Electron 33)
│  ├─ main.js            창 만들기, 파일 저장 (IPC)
│  ├─ preload.js         화면에 load / save / path 3개만 공개
│  ├─ package.json
│  └─ renderer/          화면 (index.html, app.js, style.css)
├─ web/                  웹 배포
│  ├─ site/index.html    화면 전체를 한 파일로 묶은 것
│  ├─ nginx.conf, Dockerfile, docker-compose.yml, DEPLOY.md
│  └─ update-csp.py      스크립트 해시로 CSP 다시 계산
├─ tests/                smoke.py (Playwright), electron-test.js
└─ docs/screenshots/
```

---

## 🔒 보안 설계

노트 앱이라도 **남의 글(백업 파일, 붙여넣기)이 내 화면에서 실행되면 안 된다**는 것을 기준으로 잡았어요.

| 위치 | 한 것 | 왜 |
|---|---|---|
| Electron 창 | `contextIsolation: true`, `nodeIntegration: false` | <mark>**화면 코드가 뚫려도 PC 파일이나 명령 실행에 바로 닿지 않게**</mark> |
| preload.js | `contextBridge` 로 함수 3개(불러오기·저장·경로)만 공개 | 화면이 할 수 있는 일을 최소로 |
| 화면 HTML | CSP `script-src 'self'` (웹은 스크립트 해시) | 끼어든 인라인 스크립트·이벤트 속성은 브라우저가 실행 거부 |
| 글 내용 | 허용한 태그(b, i, u, s, code, br)만 남기고 속성은 전부 삭제 | `onerror=` 같은 속성으로 스크립트가 실행되는 것 차단 |
| 붙여넣기 | HTML은 버리고 **글자만** 받기 | 웹에서 복사한 숨은 코드 차단 |
| 백업 가져오기 | 두 번 눌러야 열림 + 가져온 내용 전체 검사 | 실수로 덮어쓰기 방지, 조작된 파일 차단 |
| 파일 저장 | 임시 파일에 먼저 쓰고 바꿔 끼우기 | 저장 도중 꺼져도 노트 파일이 안 깨짐 |
| 외부 링크 | 앱 안이 아니라 기본 브라우저로 열기 | 앱 창에서 낯선 사이트가 열리지 않게 |
| nginx | `nosniff`, `X-Frame-Options`, `Referrer-Policy`, 버전 숨김 | 다른 사이트에 몰래 끼워 넣기(클릭재킹) 등 방지 |

---

## 🚀 실행 · 검증 방법

각 단계는 **명령 → 확인할 것 → 실제 결과** 순서예요. 실제 결과는 2026-12-17에 직접 돌린 값이에요.

### 1) 웹으로 실행

```bash
cd web
docker compose up -d --build        # http://localhost:8080
curl -sI http://localhost:8080/
```

- **확인할 것:** 200 응답, 보안 헤더 3개가 붙는지
- **실제 결과:** (Docker 대신 같은 `nginx.conf` 를 nginx 1.24에 올려 확인)
  ```
  HTTP/1.1 200 OK
  Server: nginx
  Cache-Control: no-cache
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: no-referrer
  ```
  없는 주소(`/some/path`)도 200 + `index.html` 로 응답하고, gzip 압축이 적용돼요.

### 2) 데스크톱 앱으로 실행

```bash
cd app
npm install
npm start
```

- **확인할 것:** "니모" 창이 뜨고, 노트가 파일로 저장되는지
- **실제 결과:** 창이 뜨고 데이터는 아래 위치에 저장돼요 (Windows 배포판은 `Nemo.exe` 더블클릭, 설치 필요 없음).
  - Windows `%APPDATA%\pagebook\pagebook-data.json`
  - Linux `~/.config/pagebook/pagebook-data.json`

### 3) 자동 테스트 (Playwright)

```bash
pip install playwright
python3 tests/smoke.py http://localhost:8080/            # 웹
python3 -m http.server 8090 -d app/renderer &
python3 tests/smoke.py http://localhost:8090/ electron   # 데스크톱 화면 (저장소를 가짜 nativeStore 로 바꿔 끼움)
```

- **확인할 것:** 실제 사용자가 하는 동작을 브라우저로 그대로 따라 하기
- **실제 결과:** 웹 **13/13**, 데스크톱 화면 **13/13** 통과

| # | 테스트 | 결과 |
|---|---|---|
| 1 | 첫 화면 로딩 | 제목 "니모", 기본 페이지 3개 |
| 2 | 새 페이지 만들기 | 사이드바 3 → 4개 |
| 3 | `/` 메뉴 → 할 일 블록 | 메뉴 표시, 할 일 블록 생성 |
| 4 | Enter 새 블록 + 제목 블록 | 통과 |
| 5 | 글자 굵게 (Ctrl+B) | `<b>` 생성 |
| 6 | 여러 줄 붙여넣기 | 3줄 → 블록 3개, 같이 붙인 HTML 코드는 실행 안 됨 |
| 7 | 데이터베이스 보드 | 열 4개, 카드 4개 |
| 8 | 검색 (Ctrl+K) | "아이디어" → 아이디어 노트만 남음 |
| 9 | 테마 전환 | light → dark → sepia → 어항 → 온실 |
| 10 | 대시보드 홈 | 위젯 3개 + 온실 테마 |
| 11 | 저장 유지 | 웹: 새로고침 후 유지 / 데스크톱: 파일 저장 함수로 저장, 브라우저 저장소 안 씀 |
| 12 | <mark>**조작된 백업 파일 가져오기**</mark> | **스크립트 실행 0건**, 남은 내용 `안녕 <b>굵게</b>` |
| 13 | 콘솔 오류 | 0건 |

### 4) 실제 Electron으로 테스트

```bash
cd app && npm install && npm i --no-save playwright-core@1.49 && cd ..
NODE_PATH=app/node_modules xvfb-run -a node tests/electron-test.js app   # Linux 기준
```

- **확인할 것:** 진짜 데스크톱 앱에서 보안 설정과 파일 저장이 동작하는지
- **실제 결과:** **6/6** 통과

| # | 테스트 | 결과 |
|---|---|---|
| E1 | 창 열림 | 제목 "니모" |
| E2 | 화면 코드에서 Node 차단 | `require`, `process` 없음. 열린 함수는 `load, save, path` 뿐 |
| E3 | CSP 설정 | `script-src 'self'` |
| E4 | 파일로 저장 | `~/.config/pagebook/pagebook-data.json` 에 새 페이지 기록 |
| E5 | 임시 파일 정리 | `.tmp` 남지 않음 |
| E6 | 다시 켜도 유지 | 앱을 껐다 켜도 새 페이지 그대로 |

---

## 🔧 테스트하며 찾고 고친 것

테스트를 처음 돌렸을 때 바로 통과하지 않은 부분들이에요.

### ① nginx 보안 헤더가 실제로는 안 붙고 있었음

- **증상:** `nginx.conf` 에 헤더 3개를 적었는데, `curl -I` 로 보면 `Cache-Control` 하나만 나옴
- **원인:** <mark>**nginx는 `location` 안에 `add_header` 가 하나라도 있으면 바깥(server)의 `add_header` 를 물려받지 않음**</mark>
- **수정:** 헤더를 모두 `location` 안으로 옮기고 `always` 추가, `server_tokens off` 로 버전도 숨김
- **결과:** 헤더 3개 모두 확인 (위 1번 결과)

### ② 조작된 백업 파일을 가져오면 스크립트가 실행됨 (웹 버전)

- **증상:** 블록 내용에 `<b/onmouseover="...">` 를 넣은 JSON을 가져오고 마우스를 올리니 **스크립트가 실행됨** (테스트 12번 실패)
- **원인 1:** 백업 가져오기는 내용을 검사하지 않고 그대로 화면에 넣음
- **원인 2:** 기존 검사 함수가 정규식이라 `<b/onmouseover=...>` 처럼 공백 대신 `/` 를 쓴 변형을 못 걸러냄
- **수정:**
  - 검사 함수를 **브라우저 파서로 읽고 허용 태그만 남기는 방식**으로 바꿈
  - 가져오기 때 모든 블록을 검사 (`sanitizeAll`)
  - 웹 버전에도 CSP 추가: 스크립트 해시로 허용해서 끼어든 인라인 코드는 실행 거부
- **결과:** 테스트 12번 통과. 데스크톱은 CSP가 한 번 더 막아서 차단 기록 2건이 남음 (<mark>**검사 함수 + CSP 이중 방어**</mark>)

### ③ 안 쓰는 코드 정리

- 어항 테마의 물고기 그리는 코드 묶음이 **똑같이 두 번** 들어 있었음 → 하나 삭제 (44줄)
- 어디서도 부르지 않는 옛 장식 코드(`buildFlora`, `buildWindowSvg` 등) 삭제 (258줄)
- 결과: `app.js` 1,626줄 → 1,346줄, 모든 테스트 그대로 통과

---

## 🙋 한계와 다음에 할 것

- 기기 간 동기화·공유·로그인은 없음 (일부러 로컬 전용)
- 날씨 위젯은 예시 데이터, AI 도우미는 규칙 기반 (외부 API 키를 앱에 넣지 않으려고)
- 웹 버전을 외부에 공개하면 누구나 접속 가능 → VPN, IP 제한, basic auth, HTTPS 권장 (`web/DEPLOY.md`)
- 다음: 블록 단위 실행 취소, 페이지 링크(`[[ ]]`), Windows 설치본 서명

## 📄 라이선스

MIT. 참고한 [AFFiNE](https://github.com/toeverything/AFFiNE) Community Edition도 MIT이며, 니모는 AFFiNE의 코드를 포함하지 않아요.
