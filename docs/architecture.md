# 화면 흐름과 모듈 관계

```mermaid
flowchart TB
  subgraph SCREEN["화면 (src/pages)"]
    direction LR
    HOME["홈 /"] --> BOOK["좌석 예약 /booking"] --> SEAT["내 좌석 /my-seat"] --> HIST["내 이용 내역 /history"]
    HOME --> PASS["이용권 /passes"] --> BOOK
    HOME --> EXP["소음 제어 체험 /experience"]
    SEAT --> EXP
    SEAT --> EXTRA["출입증과 사물함 /extras"]
    SEAT --> NOISE["소음 지도 /noise-map"]
    AUTH["계정 /auth"]
    ADMIN["관리 /admin"]
    LAB["공간 음파 실험 /research/space<br/>메뉴에 없음, 심사용"]
  end

  SCREEN --> APP["src/app<br/>라우터, 공통 틀, 오류 경계<br/>useServices, useCurrentUse, usePermission"]
  SCREEN --> UI["src/ui, src/styles<br/>로고, 색 이름"]
  APP --> CONTRACT["src/contracts<br/>타입, 저장소 인터페이스, Clock, 오디오 점유"]
  APP --> PERM["src/domain/permission<br/>권한 판정"]
  START["src/main.tsx"] --> CREATE["src/data/createServices.ts"]
  START --> APP
  CREATE -->|연결 정보 없음| DEMO["src/data/memory<br/>데모: 합성 계정, 메모리 저장소"]
  CREATE -->|연결 정보 있음| SERVER["src/data/supabase<br/>서버: 아직 구현 전"]
  CREATE --> AUDIO["src/audio/occupancy.ts<br/>마이크와 소리 중 하나만"]
  DEMO --> PRICE["src/domain/pricing<br/>요금표 하나"]
  DEMO --> PERM
  DEMO --> CONTRACT
  SERVER --> CONTRACT
  AUDIO --> CONTRACT
```

화면 사이의 화살표는 완성했을 때의 흐름이다. 지금은 모든 화면이 "준비 중"이고 메뉴와 주소로만 이동한다.

## 다른 단계가 지킬 약속

- 화면은 `useServices()`로 저장소를 쓴다. `src/data`를 직접 가져오지 않는다.
- 요금은 `src/domain/pricing/index.ts`의 `pricingPolicy`에서만 얻는다. 이 이름과 `PricingPolicy` 타입을 유지한다.
- 서버 저장소는 `src/data/supabase/index.ts`의 `createSupabaseServices`를 채운다. 연결에 실패하면 예외를 던진다.
- 헤더는 `src/ui/BrandLogo.tsx`의 `BrandLogo`를, 앱은 `src/styles/index.css`를, 브라우저 탭은 `public/brand/favicon.svg`를 쓴다. 디자인을 바꿔도 이름은 유지한다.
- 마이크와 소리 모듈은 장치를 켜기 전에 `useServices().audio.acquire()`에 성공해야 한다. 화면을 옮기거나 외출, 이동, 퇴실, 만료, 로그아웃하면 앱이 `stopAll()`을 부른다.
- 화면은 `src/pages/<이름>/index.tsx`에서 기본 내보내기를 한다.
- 계산과 규칙 테스트는 `*.test.ts`(Node), 화면 테스트는 `*.test.tsx`(jsdom)로 이름을 짓는다.

## 데모 저장소가 정한 예시 규칙

- 시간권은 예약한 시간 전체를, 충전권은 입실부터 끝날 때까지의 시간을 차감한다. 입실하지 않은 예약은 이용권을 차감하지 않는다.
- 연장과 좌석 이동은 외출에서 돌아온 뒤에 할 수 있다.
- 사물함 12개, 출입 코드 60초, 지난 시작 시각 허용 5분은 예시 값이다.
- 데모 상태는 이 탭의 sessionStorage에만 남는다. 다른 탭이나 기기와 맞추지 않는다.
