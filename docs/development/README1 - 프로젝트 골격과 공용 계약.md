# 1. 프로젝트 골격과 공용 계약

> 한 줄 소개: JUNGSAN STUDY 웹앱의 골격과, 이후 작업이 함께 쓸 타입·저장소 인터페이스·데모 저장소를 만들었다.

## 1. 문제

**문제 한 문장:** 여러 작업이 서로 다른 폴더에서 동시에 진행될 때 공용 타입과 주소가 정해져 있지 않으면 코드가 서로 맞지 않는다.

**변경 이유:** 이용 상태 값의 타입이 넓게 추론되어 타입 검사가 실패했고, 그대로 두면 이후 작업이 공용 골격 위에서 검증을 통과할 수 없었기 때문이다.

**상황:**
- 예약 화면과 내 좌석 화면을 따로 만들어도 같은 예약 타입을 써야 한다
- 마이크 모듈과 소리 모듈을 따로 만들어도 둘이 동시에 켜지면 안 된다

**근거:**
- 공통 지침 `AGENTS.md`의 요금, 이용 규칙, 권한 조건을 따랐다. 단위·화면 테스트 71건과 E2E 17건이 통과했다.

## 2. 해결

**핵심 시나리오:** 사용자가 `/auth`에서 합성 데모 계정을 고른다 → 고른 계정에 "사용 중"이 표시된다 → 데모 모드로 로그인된다.

| 구분 | 기능 |
| --- | --- |
| 필수 | ① 11개 경로와 "준비 중" 임시 페이지 ② 홈, 좌석 예약, 이용권, 소음 제어 체험, 내 이용 내역 상단 메뉴 ③ 데모 모드 표시와 합성 계정 선택 ④ 권한 판정 함수 ⑤ 마이크와 소리 중 하나만 허용하는 오디오 점유 관리 ⑥ 요금 계산 |
| 제외 | 각 화면의 실제 기능 · Supabase 서버 저장소 구현 · 실제 결제 · 배포 |

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**화면 흐름:** 홈 → 좌석 예약 → 내 좌석 → 내 이용 내역 (완성했을 때의 흐름이며 지금은 메뉴와 주소로만 이동한다)

**데이터 구조:**

```
Reservation: id, memberId, seatId, range, status, funding, seatAmountWon, createdAt
UsageSession: id, reservationId, memberId, seatId, state, checkedInAt, endsAt, outings, moves, endedAt, endReason, settlement
OutingInterval: startedAt, returnDueAt, returnedAt
SpeakerRental: id, memberId, reservationId, range, amountWon, status
DataSource: measured(실측), synthetic(합성 예시), simulated(시뮬레이션)
```

**기술 선택:**
- 선택과 이유: React, TypeScript strict, Vite, Tailwind를 썼다. 화면은 저장소 인터페이스만 보게 해서 데모 저장소와 서버 저장소를 바꿔 끼울 수 있다.
- 고르지 않은 안과 이유: 화면이 `src/data`를 직접 가져오는 방법은 서버로 바꿀 때 화면까지 고쳐야 해서 고르지 않았다.

**파일 구조 (이번에 바뀐 파일):**

- `package.json` (추가)
- `eslint.config.js` (추가)
- `playwright.config.ts` (추가)
- `src/app/App.tsx` (추가)
- `src/app/AudioGuard.tsx` (추가)
- `src/app/ComingSoon.tsx` (추가)
- `src/app/ErrorBoundary.tsx` (추가)
- `src/app/Layout.tsx` (추가)
- `src/app/currentUse.tsx` (추가)
- `src/app/routes.ts` (추가)
- `src/app/services.tsx` (추가)
- `src/audio/occupancy.ts` (추가) 마이크와 소리 중 하나만 허용
- `src/contracts/audio.ts` (추가)
- `src/contracts/clock.ts` (추가)
- `src/contracts/common.ts` (추가)
- `src/contracts/index.ts` (추가)
- `src/contracts/locker.ts` (추가)
- `src/contracts/measurement.ts` (추가)
- `src/contracts/member.ts` (추가)
- `src/contracts/pass.ts` (추가)
- `src/contracts/payment.ts` (추가)
- `src/contracts/permission.ts` (추가)
- `src/contracts/provenance.ts` (추가)
- `src/contracts/repositories.ts` (추가)
- `src/contracts/reservation.ts` (추가)
- `src/contracts/rules.ts` (추가)
- `src/contracts/seat.ts` (추가)
- `src/contracts/session.ts` (추가)
- `src/contracts/speaker.ts` (추가)
- `src/data/createServices.ts` (추가)
- `src/data/memory/rules.ts` (추가)
- `src/data/memory/seed.ts` (추가)
- `src/data/memory/services.ts` (추가)
- `src/data/memory/state.ts` (추가)
- `src/data/memory/store.ts` (추가)
- `src/data/supabase/index.ts` (추가) 앞으로 채울 서버 저장소 자리
- `src/domain/permission/index.ts` (추가)
- `src/domain/pricing/index.ts` (추가)
- `src/env.d.ts` (추가)
- `src/lib/format.ts` (추가)
- `src/main.tsx` (추가)
- `src/pages/admin/index.tsx` (추가)
- `src/pages/auth/index.tsx` (추가)
- `src/pages/booking/index.tsx` (추가)
- `src/pages/experience/index.tsx` (추가)
- `src/pages/extras/index.tsx` (추가)
- `src/pages/history/index.tsx` (추가)
- `src/pages/home/index.tsx` (추가)
- `src/pages/my-seat/index.tsx` (추가)
- `src/pages/noise-map/index.tsx` (추가)
- `src/pages/passes/index.tsx` (추가)
- `src/pages/research/space/index.tsx` (추가)
- `src/test/setup.ts` (추가)
- `src/ui/BrandLogo.tsx` (추가)
- `tsconfig.json` (추가)
- `vercel.json` (추가)
- `vite.config.ts` (추가)
- `e2e/routes.spec.ts` (추가)
- `src/app/App.test.tsx` (추가)
- `src/audio/occupancy.test.ts` (추가)
- `src/contracts/contracts.test.ts` (추가)
- `src/data/memory/services.test.ts` (추가)
- `src/domain/permission/index.test.ts` (추가)
- `src/domain/pricing/index.test.ts` (추가)
- `src/lib/format.test.ts` (추가)
- `.env.example` (추가)
- `.gitignore` (수정)
- `docs/architecture.md` (추가) 화면 흐름과 모듈 관계 도식
- `index.html` (추가)
- `src/styles/index.css` (추가)
- `package-lock.json` (추가)
- `public/brand/favicon.svg` (추가)

```text
.gitignore | 12 ++++++++++--
 1 file changed, 10 insertions(+), 2 deletions(-)
```

## 4. 실행 링크·실행 방법

실행 방법은 [프로젝트 README](../../README.md)에 있다.

## 5. 실행 화면

이 단계에서 찍은 화면은 없다.

## 6. AI 활용

| 단계 | 도구 | 어떻게 썼나 |
| --- | --- | --- |
| 코드 작성 | `claude-opus-5-6` (추론 `high`) | 배치에서 지정한 모델: opus |

**요청:**

```text
프로젝트 골격과 공용 계약
React, TypeScript strict, Vite, Tailwind 앱을 만든다. 이후 작업이 서로 다른 폴더에서 동시에 진행되므로 이 작업이 공용 파일을 모두 확정한다. - 의존성: 이후에 필요한 패키지를 지금 한 번에 설치하고 lockfile을 만든다. react-router, @supabase/supabase-js, three, qrcode, vitest, jsdom, @testing-library/react, @playwright/test, eslint, typescript-eslint, PostgreSQL 마이그레이션 테스트용 @electric-sql/pglite. - `.gitignore`는 지금 Python용이다. `node_modules/`, `dist/`, `.env*.local`, `test-results/`, `playwright-report/`를 넣고, 소스 폴더를 가리는 `lib/`와 `lib64/` 규칙은 뺀다. `.env.e …
```

전체 요청과 AI 답변은 [PROMPT1](../prompts/PROMPT1%20-%20%ED%94%84%EB%A1%9C%EC%A0%9D%ED%8A%B8%20%EA%B3%A8%EA%B2%A9%EA%B3%BC%20%EA%B3%B5%EC%9A%A9%20%EA%B3%84%EC%95%BD.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `claude-opus-5-6` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

**한계:**
- 모든 화면이 아직 "준비 중"이다
- 데모 상태는 현재 탭의 sessionStorage에만 남는다
- 서버 모드는 아직 동작하지 않는다
- 사물함 12개와 출입 코드 60초는 예시 값이다

**다음 계획:**
1. 좌석 데이터와 예약 화면을 만든다
2. Supabase 저장소를 구현한다
3. `npm ci` 설치와 Vercel 새로고침을 확인한다

작성: 2026-12-28 09:07:08
