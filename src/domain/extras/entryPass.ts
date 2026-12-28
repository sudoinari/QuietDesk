import QRCode from 'qrcode'
import type { Reservation, UtcMs } from '@/contracts'

// QR 출입증에 필요한 계산. 코드를 만들고 한 번만 쓰게 하는 판단은 저장소(entryCodes)가 한다.

/** QR을 만들 수 있는 예약: 아직 끝나지 않은 확정·이용 중 예약. 이용 중인 것이 먼저, 그다음은 시작이 빠른 것. */
export function entryReservations(reservations: readonly Reservation[], now: UtcMs): Reservation[] {
  return reservations
    .filter((item) => (item.status === 'confirmed' || item.status === 'in-use') && now < item.range.endAt)
    .sort((a, b) => Number(b.status === 'in-use') - Number(a.status === 'in-use') || a.range.startAt - b.range.startAt)
}

/** 코드가 만료될 때까지 남은 초. 1초 미만은 올려서 쓸 수 있는 동안에는 0이 되지 않는다. */
export function secondsLeft(expiresAt: UtcMs, now: UtcMs): number {
  return Math.max(0, Math.ceil((expiresAt - now) / 1000))
}

/** QR 둘레에 비워 두는 칸 수. 이 여백이 있어야 카메라가 QR을 찾는다. */
const QUIET_ZONE = 4

/**
 * 글자를 QR의 검은 칸으로 바꿔 SVG 경로로 돌려준다.
 * 넣는 글자는 저장소가 준 일회용 코드 하나뿐이다. 좌석, 회원, 로그인 정보를 덧붙이지 않는다.
 */
export function qrPath(code: string): { readonly size: number; readonly path: string } {
  const { modules } = QRCode.create(code, { errorCorrectionLevel: 'M' })
  let path = ''
  for (let row = 0; row < modules.size; row += 1) {
    for (let col = 0; col < modules.size; col += 1) {
      // 검은 칸마다 한 변이 1인 정사각형을 그린다.
      if (modules.data[row * modules.size + col]) path += `M${col + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`
    }
  }
  return { size: modules.size + QUIET_ZONE * 2, path }
}
