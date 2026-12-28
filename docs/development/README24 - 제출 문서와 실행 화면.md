# 24. 제출 문서와 실행 화면

> 한 줄 소개: 컴퓨터가 바쁠 때 실패하던 자동 검사를 안정적으로 돌도록 고쳤다.

## 1. 문제

**문제 한 문장:** 개발자가 전체 검사를 돌리면 3D 브라우저 검사가 다른 검사와 겹쳐 시간 초과로 실패했다.

**변경 이유:** 브라우저 검사가 다른 검사와 동시에 돌며 생기던 시간 초과와 크기 판정 실패를 없애려고 바꿨다.

**상황:**
- 선생님 피드백에 어느 화면이 답하는지 찾는다
- 시뮬레이션 값과 실측을 구분해 읽는다

**근거:**
- 수정 전 실행에서 4개가 실패했고 수정 후 실행에서 582개가 모두 통과했다.

## 2. 해결

**핵심 시나리오:** `README-2.md`를 연다 → 문제, 화면, 연구 결과 표를 읽는다 → 완성한 것과 PENDING 항목을 구분한다

| 구분 | 기능 |
| --- | --- |
| 필수 | ① 브라우저 검사 순차 실행 ② 화면 검사 시간 제한 20초 ③ 화면 갱신을 기다리는 검사 도우미 |
| 제외 | build와 e2e 실행 |

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**화면 흐름:** 홈 → 좌석 예약 → 내 좌석 → 소음 제어 체험 → 소음 지도

**기술 선택:**
- 선택과 이유: 브라우저 검사만 따로 묶어 하나씩 돌린다. 나머지 검사는 계속 동시에 돈다.
- 고르지 않은 안과 이유: 모든 검사를 순서대로 돌리는 방법은 전체 시간이 크게 늘 수 있어 고르지 않았다.

**파일 구조 (이번에 바뀐 파일):**

- `src/three/room/browser.ts` (수정) 3D 검사에서 쓰는 브라우저 도우미
- `vite.config.ts` (수정) 검사 묶음과 실행 순서 설정
- `e2e/screenshots.spec.ts` (추가)
- `README-2.md` (추가)
- `docs/screenshots/research-results.txt` (추가)
- `docs/screenshots/01-home.png` (추가)
- `docs/screenshots/02-booking-2d.png` (추가)
- `docs/screenshots/03-booking-3d.png` (추가)
- `docs/screenshots/04-seat-view.png` (추가)
- `docs/screenshots/05-passes.png` (추가)
- `docs/screenshots/06-my-seat.png` (추가)
- `docs/screenshots/07-outing.png` (추가)
- `docs/screenshots/08-seat-move.png` (추가)
- `docs/screenshots/09-speaker-exterior.png` (추가)
- `docs/screenshots/10-speaker-exploded.png` (추가)
- `docs/screenshots/10-speaker-section.png` (추가)
- `docs/screenshots/11-experience.png` (추가)
- `docs/screenshots/12-noise-map-example.png` (추가)
- `docs/screenshots/13-history.png` (추가)
- `docs/screenshots/14-wave-50.png` (추가)
- `docs/screenshots/15-direction-50.png` (추가)
- `docs/screenshots/16-change-50.png` (추가)

```text
src/three/room/browser.ts |  3 ++-
 vite.config.ts            | 20 ++++++++++++++++++++
 2 files changed, 22 insertions(+), 1 deletion(-)
```

## 4. 실행 링크·실행 방법

실행 방법은 [프로젝트 README](../../README.md)에 있다.

## 5. 실행 화면

![01-home](../../docs/screenshots/01-home.png)
![02-booking-2d](../../docs/screenshots/02-booking-2d.png)
![03-booking-3d](../../docs/screenshots/03-booking-3d.png)
![04-seat-view](../../docs/screenshots/04-seat-view.png)
![05-passes](../../docs/screenshots/05-passes.png)
![06-my-seat](../../docs/screenshots/06-my-seat.png)
![07-outing](../../docs/screenshots/07-outing.png)
![08-seat-move](../../docs/screenshots/08-seat-move.png)
![09-speaker-exterior](../../docs/screenshots/09-speaker-exterior.png)
![10-speaker-exploded](../../docs/screenshots/10-speaker-exploded.png)
![10-speaker-section](../../docs/screenshots/10-speaker-section.png)
![11-experience](../../docs/screenshots/11-experience.png)
![12-noise-map-example](../../docs/screenshots/12-noise-map-example.png)
![13-history](../../docs/screenshots/13-history.png)
![14-wave-50](../../docs/screenshots/14-wave-50.png)
![15-direction-50](../../docs/screenshots/15-direction-50.png)
![16-change-50](../../docs/screenshots/16-change-50.png)

## 6. AI 활용

| 단계 | 도구 | 어떻게 썼나 |
| --- | --- | --- |
| 코드 작성 | `claude-sonnet-5-6` (추론 `medium`) | 마감 때문에 추론 강도를 낮춤 |

**요청:**

```text
제출 문서와 실행 화면
- 올해 공식 양식이 있으면 따른다. 없으면 지난 대회 README와 같은 순서로 루트 README 초안을 만든다. 기존 README는 보존하고 교체는 사용자 승인을 받는다. - 맨 위에 `# 제목`과 `> 한 줄 소개:`를 쓴다. - 1 문제: 문제 한 문장, 상황, 근거. 2 해결: 핵심 시나리오, 필수·선택·제외 표, 완성 여부 체크. 3 설계: 화면 흐름, 데이터 구조, 기술 선택과 고르지 않은 안, 파일 구조. - 4 실행 링크·실행 방법. 최신 주소 https://quietdesk-nu.vercel.app 와 버전별 주소 표(버전, 올린 시각, 주소, 바뀐 점)를 둔다. 표의 주소는 사용자가 알려 준 것만 적고 없으면 비워 둔다. 5 실행 화면. 6 AI 활용: 단계·도구·쓴 방법 표, 효과적이었던 요청, 직접 고친 부분. 7 역할. 8 한계와 다음 계획. - 실제 화면 이름, 숫자, 파일 이름으로 구체적으로 쓴다. 단계별 `docs/developm …
```

전체 요청과 AI 답변은 [PROMPT24](../prompts/PROMPT24%20-%20%EC%A0%9C%EC%B6%9C%20%EB%AC%B8%EC%84%9C%EC%99%80%20%EC%8B%A4%ED%96%89%20%ED%99%94%EB%A9%B4.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `claude-sonnet-5-6` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

**한계:**
- 통과는 한 번 실행한 결과이며, 훨씬 느린 컴퓨터에서의 동작은 미확인이다.

**다음 계획:**
1. README 교체 승인
2. OpenStax 단원 확인
3. 루트 폴더 정리 후 재검사

작성: 2026-12-28 13:27:18
