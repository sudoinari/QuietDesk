# PROMPT11 - 카페 3D 공간 초안 — 프롬프트·실행 상세 로그 (2026-12-28 09:52:56)

## 원본 지시
```text
[대회 11/24] 카페 3D 공간 초안
공용 좌석 모델을 읽어 50석 공간을 만든다. 좌표를 따로 적지 않는다. - 일반석은 둥근 칸막이의 원목 책상, 집중석은 높은 칸막이와 개별 조명의 부스, 오픈 라이브러리는 긴 공용 책상, 창가석은 창을 향한 긴 상판이다. 네 종류가 같은 상자로 보이지 않게 한다. - 곡면 의자와 다리, 콘센트, 책, 선반, 식물, 천장 조명, 유리문, 블라인드, 간판, 키오스크, 사물함 번호, 라운지 설비를 넣는다. `docs/design/references/`는 분위기만 참고한다. - 전체 보기, 좌석 1인칭, 입구와 라운지에서 서서 보기를 한 공간에서 카메라만 옮겨 제공한다. 사진을 붙인 가짜 360도를 쓰지 않는다. 좌석을 고르면 바로 그 자리의 눈높이로 이동하고 상하좌우로 둘러본다. - 예약 상태, 선택, 스피커 놓기를 바깥에서 바꿀 수 있는 API를 제공한다. 반복 가구는 인스턴스로 그린다. 검증: 좌석 ID와 카메라가 50석 모두 맞는다. 네 좌석 종류와 전체 화면을 찍어 부족한 점을 적는다.
```

## 라우팅 결정 및 사유
- 모드: `auto`
- 담당 워커: `astra`
- 모델: `gpt-6.3-astra`
- 추론 강도: `high`
- 작업 복잡도: `complex`
- 라우팅 사유: 배치에서 지정한 모델: astra

## 실제 워커 프롬프트
```text
카페 3D 공간 초안
공용 좌석 모델을 읽어 50석 공간을 만든다. 좌표를 따로 적지 않는다. - 일반석은 둥근 칸막이의 원목 책상, 집중석은 높은 칸막이와 개별 조명의 부스, 오픈 라이브러리는 긴 공용 책상, 창가석은 창을 향한 긴 상판이다. 네 종류가 같은 상자로 보이지 않게 한다. - 곡면 의자와 다리, 콘센트, 책, 선반, 식물, 천장 조명, 유리문, 블라인드, 간판, 키오스크, 사물함 번호, 라운지 설비를 넣는다. `docs/design/references/`는 분위기만 참고한다. - 전체 보기, 좌석 1인칭, 입구와 라운지에서 서서 보기를 한 공간에서 카메라만 옮겨 제공한다. 사진을 붙인 가짜 360도를 쓰지 않는다. 좌석을 고르면 바로 그 자리의 눈높이로 이동하고 상하좌우로 둘러본다. - 예약 상태, 선택, 스피커 놓기를 바깥에서 바꿀 수 있는 API를 제공한다. 반복 가구는 인스턴스로 그린다. 검증: 좌석 ID와 카메라가 50석 모두 맞는다. 네 좌석 종류와 전체 화면을 찍어 부족한 점을 적는다.

# SOLVER ENGINE Rules

- Respond concisely in Korean; minimize token usage.
- Select the lowest capable model and effort; escalate only on complexity or verified failure.
- Fable routing is disabled. Never call other AI models independently.
- Coordinators assign workers and lead the review: gpt-6.3-astra/medium for design and 3D, claude-opus-5-6/high for coding.
- Worker routing: repetitive edits, small style tweaks and documentation gemini-helium/high (no shell commands), to save the other quotas; simple coding claude-sonnet-5-6/high; general coding claude-sonnet-5-6/xhigh; complex coding, algorithms and 3D logic claude-opus-5-6/high; new UI/UX design and the look of 3D gpt-6.3-astra/high; data analysis gemini-helium/high.
- Final review at high effort: the coordinator in charge and gemini-helium, or both coordinators for mixed work. At most 3 concurrent workers, excluding the coordinators. Commit approval and remote push approval are separate.
- Use lightweight subagents for simple lookups; prefer local scripts over AI for deterministic tasks.
- Load only task-relevant skills and context. Ask before installing new skills.
- Avoid repeated file reads and full-context reviews; inspect changed files first.
- Run relevant local tests and secret/unsafe/dependency checks before AI review.
- Limit automatic retries (max 2) to prevent token waste.
- Preserve existing project Markdown files; save revisions as numbered versions.
- Keep original PROMPT logs verbatim (redact secrets only) and compact project memory without dropping decisions or unresolved issues.
- Mark human data verification as pending until confirmed.
- Explain key algorithms for competition Q&A. Complete core functionality before 3D.
- No tutorials, unauthorized deployment, or unapproved Git push.

[Relevant Skills — load only if needed]
- design-system: Design token architecture (primitive/semantic/component), CSS variables, component specs, token vali
- codebase-design: Deep-module design vocabulary
- design-taste-frontend: Frontend art direction with local browser checks

[Project Memory]
Unresolved:
- [unsafe] native/fft/fft.test.ts:1: child_process usage
Recent:
- [PASS] [대회 6/24] 음량 계산과 C++ FFT - 정규화된 입력의 RMS = sqrt(mean(x²)), dBFS = 20log10(RMS). 무음은 따로 표시한다. 10초와 60초 평균은 샘플 수를 반영한 제곱 평균 (opus/claude-opus-5-6/high)
- [PASS] [대회 9/24] 스피커 3D 초안 AGENTS.md의 스피커 설명과 `docs/design/speaker/`의 렌더를 보고 Three.js 기하로 직접 만든다. 외부 모델 파일을 쓰지 않는다. - 부품마다 ID, (astra/gpt-6.3-astra/high)
- [PASS] [대회 2/24] 요금과 이용권 규칙 AGENTS.md의 확정 요금만 쓰는 카탈로그와 순수 함수를 만든다. UI는 만들지 않는다. - 시간 요금, 스피커 요금, 이용권 구매, 잔액, 만료, 차감, 정산. 충전권은 외 (opus/claude-sonnet-5-6/xhigh)
- [PASS] [대회 4/24] 공용 DB, 인증, 실시간 동기화 버전이 있는 SQL 마이그레이션과 Supabase 저장소 구현을 만든다. 원격 DB에는 적용하지 않는다. 적용할 SQL과 순서를 문서로 남겨 사용자가 승인한 뒤 실 (opus/claude-opus-5-6/high)
- [PASS] [대회 5/24] 입실, 외출, 연장, 이동, 퇴실 상태 전이 입실 전, 이용 중, 외출 중, 퇴실, 만료 상태를 순수 함수로 관리한다. UI와 저장은 다루지 않는다. - 외출과 복귀 마감, 50분 알림, 종료 직전 (opus/claude-opus-5-6/high)
- [PASS] [대회 7/24] 역위상 상쇄와 여러 좌석의 음파 계산 선생님 피드백(소음의 파장이 움직이는 방향, 모든 자리에서 생기는 소음, 파장의 모습)에 답하는 핵심 계산 모듈이다. UI는 만들지 않는다. - 1차원: x = (astra/gpt-6.3-astra/high)
- [PASS] [대회 8/24] 디자인 시스템, 로고, 홈 - 색, 글자, 간격, 그림자, 포커스, 버튼, 입력, 선택과 불가 상태를 토큰과 컴포넌트로 만든다. 오프화이트, 차콜, 딥 그린, 원목 톤이다. 큰 글자와 넉넉한 여백으 (astra/gpt-6.3-astra/high)
- [PASS] [대회 10/24] 스피커 3D 개선(최대 세 번) 앞선 초안의 화면과 부족 목록을 보고 시작한다. 한 번 고칠 때마다 화면을 다시 찍어 확인하고, 기준을 만족하면 일찍 끝낸다. - 첫째, 구조와 치수: 부품끼리 겹 (opus/claude-opus-5-6/high)

[Stage README] Before the last line of your final report, write these labelled lines in plain Korean. They become the README of this stage, so be concrete: real screen names, values and file names, short sentences ending in '~다'. Never invent evidence, interviews, tests or results. Leave out a label that does not apply.
한 줄 소개: <무엇을 만들었는지 한 문장>
문제: <누가 언제 무엇 때문에 불편한지 한 문장>
상황: <구체적인 상황 | 다른 상황>
근거: <지시서, 코드, 측정값처럼 확인할 수 있는 것>
핵심 시나리오: <사용자가 하는 일 → 화면의 반응 → 결과>
만든 기능: <기능 | 기능>
제외: <이번에 하지 않은 것 | 것>
화면 흐름: <화면 → 화면>
데이터 구조: <이름: 필드, 필드 | 이름: 필드>
기술 선택: <선택과 이유>
고르지 않은 안: <다른 방법과 고르지 않은 이유>
파일 설명: <경로 = 하는 일 | 경로 = 하는 일>
한계: <남은 문제 | 문제>
다음 할 일: <할 일 | 할 일>

[Change reason] End your final report with exactly one line that says why the change was needed (the problem it solves, not a list of files), in plain Korean:
변경 이유: <한 문장>

[Project Instructions — AGENTS.md · sha256:f510a4a27f64] (전문은 기록하지 않음)

[Verification] The engine runs the package typecheck/lint/test/build scripts itself after you finish. If you cannot run them, say so; do not claim they passed.
```

## 워커 응답
```text
카페 3D 공간 초안을 완성했습니다. `src/three/room/` 안에서만 작업했으며 커밋하지 않았습니다.

- **검증 통과** — 50석 ID·카메라·스피커 위치, 테스트 3건, 타입 검사, ESLint, 비밀정보·의존성 점검.
- **화면 확인** — 클릭·드래그·방향키·WebGL 미지원 안내와 5개 화면 폭의 가로 넘침을 확인했습니다.
- **촬영 결과** — [전체](src/three/room/captures/overview.jpg) · [일반석](src/three/room/captures/A02.jpg) · [집중석](src/three/room/captures/F06.jpg) · [라이브러리](src/three/room/captures/L08.jpg) · [창가석](src/three/room/captures/W03.jpg)
- **남은 문제** — 사물함 번호 가독성, 유리 반사, 창밖 나무 표현은 [개선 기록](src/three/room/captures/notes-01.md)에 정리했습니다. 실기기 평가는 PENDING입니다.
- **통합 요청** — 예약 화면에 `RoomViewer`를 연결하고 다음 단계에서 간이 스피커를 완성 모델로 교체해야 합니다.

한 줄 소개: JUNGSAN STUDY의 50석을 한 공간에서 둘러보는 Three.js 시제품을 만들었다.  
문제: 학생이 예약 전에 좌석별 칸막이와 주변 환경을 평면도만으로 파악하기 어렵다.  
근거: 공용 좌석 모델의 50석과 눈높이 1.18m를 적용했다.  
핵심 시나리오: 전체 보기에서 좌석을 선택하면 해당 자리로 이동하고 방향키나 드래그로 둘러볼 수 있다.  
만든 기능: 네 종류의 좌석과 입구·라운지 시점, 예약 상태 표시, 스피커 배치 API를 구현했다.  
제외: 실제 예약 확정과 완성 스피커 모델 연결은 제외했다.  
화면 흐름: 전체 보기 → 좌석에서 보기 → 입구 또는 라운지 → 전체 보기로 이동한다.  
데이터 구조: SeatLayout의 id, desk, camera, speaker를 읽고 SeatOccupancy의 seatId와 state를 표시한다.  
기술 선택: 반복 가구는 InstancedMesh로 묶어 그리기 호출을 줄였다.  
고르지 않은 안: 사진 기반 360도 화면은 좌석마다 정확한 시점을 제공하기 어려워 사용하지 않았다.  
파일 설명: room.ts는 장면과 상태를 관리하고 camera.ts는 시점과 선택을 계산하며 RoomViewer.tsx는 조작 화면을 제공한다.  
한계: 작은 상태 글자와 유리 반사, 창밖 나무 표현에 개선이 필요하다.  
다음 할 일: 완성 스피커 모델을 연결하고 재질과 모바일 성능을 검증한다.  
변경 이유: 학생이 예약 전에 실제로 앉을 위치의 시야와 주변 시설을 가상 공간에서 확인할 수 있도록 했다.
```

## 실제 변경 내역
- `[??]` `src/three/room/RoomViewer.tsx`
- `[??]` `src/three/room/architecture.ts`
- `[??]` `src/three/room/camera.ts`
- `[??]` `src/three/room/facilities.ts`
- `[??]` `src/three/room/furniture.ts`
- `[??]` `src/three/room/index.ts`
- `[??]` `src/three/room/parts.ts`
- `[??]` `src/three/room/room.ts`
- `[??]` `src/three/room/room.test.ts`
- `[??]` `src/three/room/captures/notes-01.md`
- `[??]` `src/three/room/room.css`
- `[??]` `src/three/room/captures/A02.jpg`
- `[??]` `src/three/room/captures/F06.jpg`
- `[??]` `src/three/room/captures/L08.jpg`
- `[??]` `src/three/room/captures/W03.jpg`
- `[??]` `src/three/room/captures/entrance.jpg`
- `[??]` `src/three/room/captures/lounge.jpg`
- `[??]` `src/three/room/captures/overview.jpg`

## 검증 결과
- 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- 사람 데이터·동작 검증: PENDING (확인 전까지 미확정)

## 적용된 프로젝트 지침 (AGENTS.md)
- 파일: `AGENTS.md` (10614 bytes, sha256 `f510a4a27f6455471023833f5340ea9de466a48030914341ce8588844250ef88`)
- 적용 방식: injected
- 우선순위: SOLVER ENGINE 규칙·보안 정책 > AGENTS.md
- 충돌 가능 지시 없음

## Astra·Gemini 검토 결과
- 일괄 최종 리뷰에서 1회 검토
