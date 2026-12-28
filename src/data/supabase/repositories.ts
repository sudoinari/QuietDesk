import {
  fail,
  ok,
  type AppServices,
  type FeatureFlags,
  type PaidCommand,
  type Result,
  type SeatFunding,
  type TimeRange,
} from '@/contracts'
import { pricingPolicy } from '@/domain/pricing'
import type { Rpc } from './rpc'

// 앱의 저장소 인터페이스를 DB 함수 호출로 바꾼다.
// 규칙 판단은 모두 supabase/migrations의 SQL이 한다. 여기서 성공을 미리 짐작하지 않는다.

export interface RepositoriesOptions {
  readonly rpc: Rpc
  readonly features: FeatureFlags
  /** 변경에 성공하면 함께 온 회원의 변경 번호를 알려 준다. */
  readonly onSignal: (signal: unknown) => void
}

export type ServerRepositories = Pick<
  AppServices,
  'reservations' | 'sessions' | 'passes' | 'payments' | 'speakers' | 'measurements' | 'lockers' | 'entryCodes' | 'admin'
>

const rangeArgs = (range: TimeRange) => ({ p_start_at: range.startAt, p_end_at: range.endAt })
const passIdOf = (funding: SeatFunding) => (funding.kind === 'pass' ? funding.passId : null)
const paymentArgs = (command: PaidCommand) => ({
  p_request_id: command.requestId,
  p_expected_total: command.expectedTotalWon,
  p_payment: command.payment,
})

export function createRepositories({ rpc, features, onSignal }: RepositoriesOptions): ServerRepositories {
  /** 조회. SQL이 계약과 같은 모양의 JSON을 만들고, 그 모양은 supabase/tests가 확인한다. */
  async function read<T>(name: string, args?: Record<string, unknown>): Promise<Result<T>> {
    return (await rpc(name, args)) as Result<T>
  }

  /** 변경. DB가 확정한 결과만 돌려준다. */
  async function change<T>(name: string, args: Record<string, unknown>): Promise<Result<T>> {
    const result = await rpc(name, args)
    if (!result.ok) return result
    const { value, signal } = result.value as { value: T; signal: unknown }
    onSignal(signal)
    return ok(value)
  }

  return {
    reservations: {
      listOccupancy: (range) => read('list_occupancy', rangeArgs(range)),
      listMine: () => read('list_my_reservations'),
      quote: ({ range, funding, withSpeaker }) =>
        read('quote_reservation', {
          ...rangeArgs(range),
          p_uses_pass: funding.kind === 'pass',
          p_with_speaker: withSpeaker,
        }),
      confirm: (command) =>
        change('confirm_reservation', {
          ...paymentArgs(command),
          ...rangeArgs(command.range),
          p_seat_id: command.seatId,
          p_pass_id: passIdOf(command.funding),
          p_with_speaker: command.withSpeaker,
        }),
      cancel: ({ requestId, reservationId }) =>
        change('cancel_reservation', { p_request_id: requestId, p_reservation_id: reservationId }),
    },

    sessions: {
      getCurrent: () => read('get_current_use'),
      listMine: () => read('list_my_sessions'),
      checkIn: ({ requestId, reservationId }) =>
        change('check_in', { p_request_id: requestId, p_reservation_id: reservationId }),
      startOuting: ({ requestId }) => change('start_outing', { p_request_id: requestId }),
      endOuting: ({ requestId }) => change('end_outing', { p_request_id: requestId }),
      getExtensionLimit: () => read('get_extension_limit'),
      quoteExtension: ({ addMinutes, extendSpeaker }) =>
        read('quote_extension', { p_add_minutes: addMinutes, p_extend_speaker: extendSpeaker }),
      extend: (command) =>
        change('extend_session', {
          ...paymentArgs(command),
          p_add_minutes: command.addMinutes,
          p_extend_speaker: command.extendSpeaker,
        }),
      move: ({ requestId, toSeatId }) => change('move_seat', { p_request_id: requestId, p_to_seat_id: toSeatId }),
      checkOut: ({ requestId }) => change('check_out', { p_request_id: requestId }),
    },

    passes: {
      listProducts: () =>
        pricingPolicy.products.filter(
          (item) => (features.fixedSeat || item.kind !== 'fixed-seat') && (features.locker || item.kind !== 'locker'),
        ),
      listMine: () => read('list_my_passes'),
      async purchase(command) {
        const { item } = command
        const productId = item.kind === 'product' ? item.productId : null
        const product = pricingPolicy.products.find((candidate) => candidate.id === productId)
        if (product?.kind === 'fixed-seat' && !features.fixedSeat) {
          return fail('feature-disabled', '고정석은 지금 쓸 수 없어요.')
        }
        return change('purchase_pass', {
          ...paymentArgs(command),
          p_product_id: productId,
          p_seat_id: item.kind === 'product' ? item.seatId : null,
          p_minutes: item.kind === 'custom-time' ? item.minutes : null,
        })
      },
    },

    payments: { listMine: () => read('list_my_payments') },

    speakers: {
      quoteAdd: (reservationId) => read('quote_speaker_add', { p_reservation_id: reservationId }),
      add: (command) => change('add_speaker', { ...paymentArgs(command), p_reservation_id: command.reservationId }),
      listMine: () => read('list_my_speakers'),
    },

    measurements: {
      save: ({ requestId, consent, summary }) =>
        change('save_measurement', { p_request_id: requestId, p_consent: consent, p_summary: summary }),
      listMine: () => read('list_my_measurements'),
      listShared: () => read('list_shared_measurements'),
    },

    lockers: {
      listAvailability: () => read('list_lockers'),
      listMine: () => read('list_my_lockers'),
      async rent(command) {
        if (!features.locker) return fail('feature-disabled', '사물함은 지금 쓸 수 없어요.')
        return change('rent_locker', { ...paymentArgs(command), p_locker_number: command.lockerNumber })
      },
      giveBack: ({ requestId, rentalId }) =>
        change('return_locker', { p_request_id: requestId, p_rental_id: rentalId }),
    },

    entryCodes: {
      async issue({ requestId, reservationId }) {
        if (!features.entryCode) return fail('feature-disabled', 'QR 출입증은 지금 쓸 수 없어요.')
        return change('issue_entry_code', { p_request_id: requestId, p_reservation_id: reservationId })
      },
      async redeem(code) {
        if (!features.entryCode) return fail('feature-disabled', 'QR 출입증은 지금 쓸 수 없어요.')
        return change('redeem_entry_code', { p_code: code })
      },
    },

    admin: { getSummary: () => read('get_admin_summary') },
  }
}
