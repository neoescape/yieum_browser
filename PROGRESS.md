# Yieum Browser 개발 진행사항

## 최종 업데이트: 2026-02-05

---

## 개발 대화 기록

### 세션 1: 초기 구현

**사용자 요청:**
- 크로스 플랫폼(Ubuntu/Mac/Windows 11) 경량 웹브라우저 구현
- Electron + TypeScript 기반
- 다크 테마 UI, 자동숨김 주소창
- 탭 브라우징 (최대 5개)
- 구글 로그인 지원
- 저사양 PC (RAM 4GB 이하) 대응

**구현 완료:**
- 프로젝트 구조 생성
- 메인/렌더러/프리로드 프로세스 구현
- 다크 테마 CSS
- 탭 컴포넌트 (최대 5개 제한)
- 주소창 자동숨김 (마우스 상단 호버 시 표시)
- webview 기반 웹페이지 렌더링

### 세션 2: 버그 수정 및 개선

**발생한 문제들:**

1. **TypeScript 컴파일 오류**
   - 원인: Electron webview 타입 정의 문제
   - 해결: 커스텀 WebviewElement 인터페이스 생성

2. **ES 모듈 import 경로 오류**
   - 원인: .js 확장자 누락
   - 해결: scripts/fix-imports.js 스크립트 생성하여 빌드 시 자동 수정

3. **CSS 호버 자동숨김 미작동**
   - 원인: CSS만으로는 복잡한 호버 로직 구현 불가
   - 해결: JavaScript 기반 mouseenter/mouseleave 이벤트로 구현

4. **Webview 하단 잘림 현상**
   - 원인: flex 컨테이너 높이 문제
   - 해결: `min-height: 0` 추가, webview display를 `inline-flex`로 변경

5. **URL 입력 시 두 번 호출 문제**
   - 원인: IME(한글 입력기) 처리 시 keydown + keyup 중복
   - 해결: isNavigating 플래그로 중복 호출 방지

6. **canGoBack() 오류**
   - 원인: webview dom-ready 이전에 호출
   - 해결: try-catch로 감싸서 처리

7. **ERR_ABORTED (-3) 네비게이션 오류** ⚠️ (현재 수정 중)
   - 원인: webview가 준비되기 전에 URL 로드 시도
   - 해결: dom-ready 이벤트 추적 및 pending navigation 큐 구현

**UI 개선 요청:**
- 탭을 주소창과 같은 줄에 배치 (완료)
- 최대 탭 개수 5개로 제한 (완료)
- 앱 아이콘 추가 (512x512 PNG, 완료)
- 모든 텍스트/주석 영어로 변경 (완료)

**플랫폼별 처리:**
- macOS/Ubuntu: 왼쪽에 트래픽 라이트 공간 확보 (80px padding)
- Windows: 오른쪽에 창 컨트롤 버튼 표시
- FHD(1920x1080) 이하: 창 최대화
- FHD 초과: 1400x900 크기로 중앙에 배치

---

## Phase 1: 프로젝트 초기화 ✅

- [x] 디렉토리 구조 생성
- [x] package.json 설정
- [x] tsconfig.json 설정
- [x] electron-builder.yml 설정

## Phase 2: 핵심 UI 구현 ✅

- [x] 다크 테마 스타일 (main.css)
- [x] Frameless window 설정
- [x] 자동숨김 주소창 구현
- [x] 탭 UI 컴포넌트
- [x] 탭과 주소창 같은 줄 배치

## Phase 3: 브라우저 기능 ⚠️ (일부 수정 중)

- [x] webview를 이용한 웹페이지 렌더링
- [x] 탭 관리 (생성/삭제/전환, 최대 5개)
- [x] 네비게이션 (뒤로/앞으로/새로고침)
- [x] 세션 및 쿠키 관리 (persist partition)
- [ ] URL 네비게이션 버그 수정 (진행 중)

## Phase 4: 구글 로그인 ✅

- [x] User-Agent 수정으로 Google 서비스 호환
- [x] webview allowpopups 설정

## Phase 5: 성능 최적화 ✅

- [x] 메모리 사용량 모니터링
- [x] 비활성 탭 언로드 기능
- [x] 저사양 모드 옵션 (--low-spec)
- [x] 정기적 캐시 정리

## Phase 6: 빌드 설정 ✅

- [x] electron-builder 설정 완료
- [x] 크로스 플랫폼 빌드 스크립트
- [x] macOS DMG 빌드 테스트 (~94MB)

---

## 현재 작업 중: URL 네비게이션 버그 수정

### 문제 상황
- 주소창에 URL 입력 후 Enter → ERR_ABORTED (-3) 오류 발생
- 일부 URL은 동작, 일부는 동작 안함

### 원인 분석
- webview 생성 시 초기 URL(google.com)을 바로 설정
- webview의 내부 프로세스가 준비되기 전에 새 URL 로드 시도
- 로드 충돌로 인한 ERR_ABORTED 발생

### 구현한 해결책 (2026-02-05)
1. **about:blank로 시작**: webview 생성 시 빈 페이지로 시작
2. **ready 상태 추적**: `readyWebviews: Set<string>` 추가
3. **pending navigation 큐**: `pendingNavigation: Map<string, string>` 추가
4. **dom-ready 이벤트**: webview 준비 완료 시 대기 중인 URL 로드
5. **navigate() 수정**: ready 상태에 따라 즉시 로드 또는 큐에 저장

### 변경된 코드 (webview.ts)
```typescript
// 새로 추가된 필드
private readyWebviews: Set<string> = new Set();
private pendingNavigation: Map<string, string> = new Map();

// createWebview: about:blank로 시작
webview.src = 'about:blank';
this.pendingNavigation.set(tab.id, tab.url);

// dom-ready 이벤트 리스너
webview.addEventListener('dom-ready', () => {
  this.readyWebviews.add(tabId);
  const pendingUrl = this.pendingNavigation.get(tabId);
  if (pendingUrl) {
    this.pendingNavigation.delete(tabId);
    webview.src = pendingUrl;
  }
});

// navigate: ready 상태 확인
if (this.readyWebviews.has(this.activeWebviewId)) {
  webview.src = url;
} else {
  this.pendingNavigation.set(this.activeWebviewId, url);
}
```

### 테스트 필요
- [ ] naver.com 입력 테스트
- [ ] 4wesome.com 입력 테스트
- [ ] google.com 입력 테스트
- [ ] 공백이 포함된 검색어 테스트

---

## 파일 구조

```
yieum-browser/
├── package.json
├── tsconfig.json
├── electron-builder.yml
├── src/
│   ├── main/
│   │   ├── main.ts          # 앱 진입점
│   │   ├── window.ts        # 윈도우 관리
│   │   └── ipc.ts           # IPC 통신
│   ├── renderer/
│   │   ├── index.html       # 메인 HTML
│   │   ├── renderer.ts      # 렌더러 진입점
│   │   ├── styles/
│   │   │   └── main.css     # 다크 테마 스타일
│   │   └── components/
│   │       ├── tabs.ts      # 탭 컴포넌트 (최대 5개)
│   │       ├── addressbar.ts # 주소창 컴포넌트
│   │       └── webview.ts   # 웹뷰 관리
│   └── preload/
│       └── preload.ts       # 프리로드 스크립트
├── scripts/
│   └── fix-imports.js       # ES 모듈 import 경로 수정
├── assets/
│   └── icon.png             # 앱 아이콘 (512x512)
├── PROGRESS.md              # 이 파일
└── README.md
```

---

## 주요 기능

1. **다크 테마**: 어두운 색상의 UI, 눈의 피로 감소
2. **자동숨김 주소창**: 마우스를 화면 상단에 올리면 표시
3. **다중 탭**: Ctrl+T로 새 탭, Ctrl+W로 탭 닫기 (최대 5개)
4. **키보드 단축키**: 주요 기능에 대한 단축키 지원
5. **세션 유지**: persist partition으로 쿠키/세션 유지
6. **구글 로그인 지원**: User-Agent 수정으로 호환성 확보
7. **저사양 모드**: --low-spec 플래그로 하드웨어 가속 비활성화

---

## 키보드 단축키

| 단축키 | 기능 |
|--------|------|
| Ctrl/Cmd + T | 새 탭 |
| Ctrl/Cmd + W | 탭 닫기 |
| Ctrl/Cmd + L | 주소창 포커스 |
| Ctrl/Cmd + R | 새로고침 |
| Alt + ← | 뒤로 가기 |
| Alt + → | 앞으로 가기 |
| F5 | 새로고침 |

---

## 다음 단계

1. URL 네비게이션 버그 수정 확인
2. 디버그용 console.log 제거
3. DevTools 자동 열기 제거
4. 실제 OS별 빌드 테스트
5. 각 기능 수동 테스트
