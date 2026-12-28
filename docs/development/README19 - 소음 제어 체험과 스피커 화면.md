# 19. 소음 제어 체험과 스피커 화면

## 1. 문제

**문제 한 문장:** (워커가 적지 않음)

## 2. 해결

**완성 여부**
- [x] 실행 검증: PASS (워커 종료 코드 0 확인; 관련 로컬 테스트 4건 통과 (npm run typecheck, npm run lint, npm run test, npm run build); origin 연결됨 (커밋·리뷰 후속 진행, 푸시는 별도 승인))
- [ ] 사람 직접 확인: PENDING (확인 전까지 미확정)

## 3. 설계

**파일 구조 (이번에 바뀐 파일):**

- `src/pages/experience/MemberArea.tsx` (추가)
- `src/pages/experience/Preview.tsx` (추가)
- `src/pages/experience/SpeakerStory.tsx` (추가)
- `src/pages/experience/WaveLab.tsx` (추가)
- `src/pages/experience/content.ts` (추가)
- `src/pages/experience/index.tsx` (수정)
- `src/pages/experience/experience.test.tsx` (추가)
- `src/pages/experience/experience.css` (추가)

```text
src/pages/experience/index.tsx | 95 ++++++++++++++++++++++++++++++++++++++++--
 1 file changed, 92 insertions(+), 3 deletions(-)
```

## 4. 실행 링크·실행 방법

실행 방법은 [프로젝트 README](../../README.md)에 있다.

## 5. 실행 화면

이 단계에서 찍은 화면은 없다.

## 6. AI 활용

| 단계 | 도구 | 어떻게 썼나 |
| --- | --- | --- |
| 코드 작성 | `gemini-helium` (추론 `high`) | 배치에서 지정한 모델: sonnet / [폴백 알림] opus/claude-sonnet-5-6 사용량 한도 소진 -> astra/gpt-6.3-astra 로 전환합니다 (크레딧 자동 구매 없음). / [폴백 알림] astra/gpt-6.3-astra 사용량 한도 소진 -> helium/gemini-helium 로 전환합니다 (크레딧 자동 구매 없음). |

**요청:**

```text
소음 제어 체험과 스피커 화면
- 누구나 보는 영역: 제품 소개, 스피커 3D의 외형·단면·분해·부품 설명, 합성 파형으로 보는 원본·역위상·합성 그래프, 주파수·진폭·위상·지연 조절, 10초 미리듣기. 스크롤 분해 연출은 일반 스크롤을 막지 않는다. - 연령 버튼 5개를 둔다: 10세 이하 75, 11~19세 75, 20~40세 80, 41~60세 80, 61세 이상 75(dBA, 주 40시간 기준 설계 목표). 누르면 목표값을 보여 주고 미리듣기 음량의 최대치를 바꾼다. 80은 앱의 기본 최대치, 75는 그보다 5dB 낮은 값(진폭 0.56배)이다. 처음 선택은 75다. - 스피커 설명 바로 아래에 제품 설명처럼 작은 회색 글씨로 다음 문장을 적는다: "연령 버튼의 값은 WHO·ITU 안전 청취 기준(ITU-T H.870: 주 40시간에 성인 80dBA, 어린이 등 민감군 75dBA)을 바탕으로 정한 설계 목표입니다. 이 기준은 개인 음향기기용이라 책상 스피커에 그대로 적용되는 …
```

전체 요청과 AI 답변은 [PROMPT19](../prompts/PROMPT19%20-%20%EC%86%8C%EC%9D%8C%20%EC%A0%9C%EC%96%B4%20%EC%B2%B4%ED%97%98%EA%B3%BC%20%EC%8A%A4%ED%94%BC%EC%BB%A4%20%ED%99%94%EB%A9%B4.md)에 있다.

## 7. 역할

| 맡은 쪽 | 맡은 일 |
| --- | --- |
| jaehyun5471-del | 지시와 승인 |
| `gemini-helium` | 코드와 테스트 작성 |

## 8. 한계와 다음 계획

(워커가 적지 않음)

작성: 2026-12-28 12:06:51
