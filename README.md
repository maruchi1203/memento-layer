# Memento Layer

[![check](https://github.com/maruchi1203/memento-layer/actions/workflows/check.yml/badge.svg)](https://github.com/maruchi1203/memento-layer/actions/workflows/check.yml)

**남은 시간을 바탕화면에 보여주는 메멘토 모리 라이브 배경화면.**
A memento mori live wallpaper that shows how much of your life is left, behind your desktop icons.

![책상 위 포스트잇에 남은 2,766주와 메모가 적혀 있고, 공책에는 아기부터 노인까지 일곱 사람이 33%까지 검게 칠해져 있다](docs/images/desk.png)

생년월일과 목표 나이를 넣으면 남은 시간을 주, 일, 시간 중 하나로 보여줍니다.
공책 속 사람들은 살아온 만큼 왼쪽부터 검게 칠해집니다.

## 기능

- **바탕화면 아이콘 뒤에서 움직이는 배경.** 평소에는 클릭을 가로채지 않습니다.
- **메모.** 단축키(`Ctrl+Alt+M`, Mac은 `⌃⌥M`)를 누르면 배경이 앞으로 나와 바로 쓰고 지울 수 있습니다. 단축키는 바꿀 수 있습니다.
- **AI 연동.** Claude 같은 AI에게 "3월 말까지 자격증 따기 메모해 줘"라고 하면 바탕화면에 나타납니다.
- **테마.** SVG 파일 하나를 폴더에 넣으면 테마가 됩니다.

| 폴더에 넣은 SVG 테마 | 설정 창 |
|---|---|
| ![달밤 배경에 남은 시간, 진행 막대, 메모가 있는 테마](docs/images/folder-theme.png) | ![생년월일, 목표 나이, 시간 단위, 테마, 단축키를 고르는 설정 창](docs/images/settings.png) |

## 지원하는 운영체제

| | 빌드와 자동 검사 | 실제 바탕화면에서 확인 |
|---|---|---|
| Windows 11 (24H2 이후) | 통과 | 확인함 |
| Windows 10, 이전 Windows 11 | 통과 | 아직 |
| macOS | 통과 | 아직 |
| Linux (X11, XWayland) | 통과 | 아직 |

Linux에서는 데스크톱 환경에 따라 배경이 아이콘을 가릴 수 있습니다. Wayland에서는 단축키가 동작하지 않을 수 있으며, 그때는 트레이 메뉴로 메모를 편집합니다.

## 설치하기 (Windows)

1. [Releases](https://github.com/maruchi1203/memento-layer/releases)에서 `setup.exe`로 끝나는 파일을 내려받아 실행합니다. 관리자 권한은 필요 없습니다.
2. "Windows의 PC 보호" 창이 뜨면 **추가 정보 → 실행**을 누릅니다. 유료 인증서로 서명하지 않은 앱이라 나오는 창입니다. 스마트 앱 컨트롤이 켜진 PC에서는 막힐 수 있습니다.
3. 처음 켜면 설정 창이 열립니다. 생년월일과 목표 나이를 넣습니다. 그다음부터는 트레이 아이콘에서 엽니다.

컴퓨터를 켜면 자동으로 시작하고, 설정 창에서 끌 수 있습니다.
지울 때 "앱 데이터 삭제"를 고르면 메모와 직접 만든 테마도 함께 지워집니다.

## 직접 빌드하기

[Node.js 24](https://nodejs.org)와 [Tauri 준비물](https://v2.tauri.app/start/prerequisites/)(Rust와 운영체제별 도구)이 필요합니다. Mac과 Linux는 지금 이 방법만 있습니다.

```sh
git clone https://github.com/maruchi1203/memento-layer.git
cd memento-layer
npm ci
npm run app         # 개발용으로 실행 (설치한 앱은 먼저 종료)
npm run app:build   # 설치 파일 만들기, src-tauri/target/release/bundle/에 생김
```

## AI 연결하기

앱을 한 번 실행해 생년월일을 저장한 다음 연결합니다.

**Claude Desktop (Windows):** [Releases](https://github.com/maruchi1203/memento-layer/releases)에서 `.mcpb` 파일을 받아 더블클릭합니다. 직접 만들려면 `npm run mcpb`를 실행합니다.

**다른 AI 앱:** 로컬(stdio) MCP 서버를 지원하면 아래 설정으로 연결할 수 있습니다. 설정 파일의 위치와 형식은 앱마다 조금씩 다르고, 직접 확인한 앱은 Claude Desktop뿐입니다.

```json
{
  "mcpServers": {
    "memento-layer": {
      "command": "C:\\Users\\내이름\\AppData\\Local\\Memento Layer\\memento-layer.exe",
      "args": ["--mcp"]
    }
  }
}
```

| 도구 | 하는 일 |
|---|---|
| `get_remaining_time` | 남은 개월, 주, 일 |
| `list_memos` | 메모 목록 |
| `add_memo` | 메모 추가 (기한은 선택) |
| `delete_memo` | 메모 삭제 |

> **개인정보:** 데이터는 내 컴퓨터의 `data.json`에만 저장됩니다. 단, AI가 도구를 쓰면 그 결과(남은 시간, 메모 제목)는 해당 AI 회사로 전달됩니다.

## 테마 만들기

설정 창의 "테마 폴더 열기"를 누르면 예제 `starter.svg`가 든 폴더가 열립니다. 복사해서 고치고 저장하면 1초쯤 뒤에 바탕화면이 바뀝니다.
SVG 안의 `{{count}}`, `{{memo1}}` 같은 이름이 실제 값으로 채워집니다. 자세한 내용은 [테마 안내](src/themes/README.md)에 있습니다.

## 어떻게 만들었나

Tauri 2, Rust, React 19, TypeScript로 만들었습니다.

**아이콘 뒤에 창 넣기.** 운영체제마다 방법이 다릅니다. Windows는 탐색기의 바탕화면 창 안에 넣고, macOS는 창의 층을 낮추고, Linux는 창의 종류를 "바탕화면"으로 알립니다. [`src-tauri/src/desktop`](src-tauri/src/desktop)에 운영체제별 파일이 있고 함수 이름이 같아서, 나머지 코드는 차이를 거의 모릅니다.

**실행 파일 하나로 배경화면과 MCP 서버를 겸하기.** 사용자가 Node.js를 따로 설치하지 않아도 되도록 `--mcp`를 붙이면 같은 파일이 서버로 동작합니다. 그 대가로 시간 계산이 TypeScript와 Rust에 하나씩 있습니다. 둘이 어긋나지 않게 [같은 예제 파일](fixtures/cases.json)로 양쪽을 검사합니다. ([설계 문서](docs/specs/2026-12-15-mcp-server.md))

**남이 만든 테마를 안전하게 보여주기.** SVG에는 스크립트가 들어갈 수 있습니다. 화면에 직접 넣지 않고 `<img>`로만 보여줘서 스크립트가 실행되지 않습니다.

**두 프로그램이 같은 파일을 쓰기.** 배경화면과 MCP 서버가 `data.json`을 함께 씁니다. 임시 파일에 쓴 뒤 이름을 바꾸기 때문에 반쯤 써진 파일을 읽는 일이 없습니다. 파일이 손상되어 있으면 MCP 서버는 덮어쓰지 않고 오류를 알립니다.

### 검사

```sh
npm run test:ts     # 시간, 메모, 테마, 단축키 계산
npm run test:rust   # 같은 예제를 Rust로, 파일 읽고 쓰기
npm run test:mcp    # 실제 MCP 서버를 켜서 도구 호출 (npm run app을 한 번 실행한 뒤)
```

코드를 올릴 때마다 GitHub Actions가 Windows, macOS, Ubuntu에서 빌드하고 검사합니다.

## 앞으로 할 일

- [ ] Mac과 Linux 설치 파일 (실제 바탕화면에서 확인한 뒤)
- [ ] 다른 앱이 전체 화면일 때 멈추기, CPU와 GPU 사용량 재기
- [ ] 탐색기가 다시 시작되거나 해상도가 바뀌면 자동으로 다시 맞추기 (지금은 트레이 메뉴의 "바탕화면에 다시 붙이기")
- [ ] 여러 모니터 (지금은 주 모니터만)
- [ ] 시간이 흐르는 느낌을 더 자세히 보여주기

## 라이선스

코드와 그림은 [MIT](LICENSE)입니다.
책상 테마의 글꼴 [나눔손글씨 펜](public/fonts/NanumPenScript-OFL.txt)은 따로 SIL Open Font License를 따릅니다.
