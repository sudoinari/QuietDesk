// 화면이 자료를 읽고 바꾸는 유일한 통로. 데모(메모리)와 서버(Supabase)가 같은 인터페이스를 구현한다.
//
// 공통 약속
// - 회원 번호는 인자로 받지 않는다. 저장소가 로그인 상태에서 직접 확인한다.
// - 금액은 저장소가 다시 계산하고, 화면이 보낸 expected 금액과 다르면 'price-changed'로 거절한다.
// - 상태를 바꾸는 요청에는 requestId가 있다. 같은 요청을 다시 보내면 처음 결과를 그대로 돌려준다.
// - 실패하면 좌석, 잔액, 결제 기록이 하나도 바뀌지 않는다.
import type { AudioOccupancy, AudioStopReason } from './audio'
import type { Clock } from './clock'
import type { Minutes, RequestId, ReservationId, Result, TimeRange, Unsubscribe, UtcMs, Won } from './common'
import type { EntryCode, EntryCodeUse, LockerAvailability, LockerNumber, LockerRental } from './locker'
import type { MeasurementDraft, MeasurementSummary, SharedMeasurement } from './measurement'
import type { AuthState, Credentials, DemoAccount, Member, SignUpInput } from './member'
import type { Pass, PassProduct } from './pass'
import type { MockPayment, MockPaymentOutcome } from './payment'
import type { DataSource } from './provenance'
import type { PriceQuote, Reservation, SeatFunding } from './reservation'
import type { SeatId, SeatOccupancy } from './seat'
import type { CurrentUse, ExtensionLimit, ExtensionQuote, UsageSession } from './session'
import type { SpeakerRental } from './speaker'

/** 상태를 바꾸는 모든 요청이 갖는 칸. */
export interface Command {
  readonly requestId: RequestId
}

/** 모의 결제가 필요한 요청이 갖는 칸. 낼 금액이 0원이면 payment는 무시한다. */
export interface PaidCommand extends Command {
  readonly expectedTotalWon: Won
  readonly payment: MockPaymentOutcome
}

export interface AuthRepository {
  /** 상태가 바뀌기 전까지 같은 객체를 돌려준다. */
  getState(): AuthState
  subscribe(listener: () => void): Unsubscribe
  signIn(credentials: Credentials): Promise<Result<Member>>
  signUp(input: SignUpInput): Promise<Result<Member>>
  /** 로그아웃해도 좌석 이용은 끝나지 않는다. 퇴실은 sessions.checkOut이다. */
  signOut(): Promise<Result<void>>
  /** 서버 모드에서는 빈 배열이다. */
  readonly demoAccounts: readonly DemoAccount[]
}

export interface QuoteRequest {
  readonly range: TimeRange
  readonly funding: SeatFunding
  readonly withSpeaker: boolean
}

export interface ConfirmReservation extends PaidCommand, QuoteRequest {
  readonly seatId: SeatId
}

export interface ReservationRepository {
  /** 구간과 겹치는 모든 좌석 상태. 로그인하지 않아도 볼 수 있다. */
  listOccupancy(range: TimeRange): Promise<Result<readonly SeatOccupancy[]>>
  /** 내 예약. 최근에 시작하는 것이 먼저 온다. */
  listMine(): Promise<Result<readonly Reservation[]>>
  quote(request: QuoteRequest): Promise<Result<PriceQuote>>
  /** 성공 결과를 받은 뒤에만 화면에 예약 완료를 표시한다. */
  confirm(command: ConfirmReservation): Promise<Result<Reservation>>
  /** 입실 전에만 취소할 수 있다. */
  cancel(command: Command & { readonly reservationId: ReservationId }): Promise<Result<Reservation>>
}

export interface ExtensionRequest {
  readonly addMinutes: Minutes
  /** 빌린 스피커도 새 종료 시각까지 함께 늘린다. */
  readonly extendSpeaker: boolean
}

/** 아래 동작은 모두 내 현재 이용에 적용된다. */
export interface SessionRepository {
  /** 이용 중이거나 외출 중인 이용. 없으면 null. */
  getCurrent(): Promise<Result<CurrentUse | null>>
  /** 끝난 이용까지 포함한 내 이용. 최근 입실이 먼저 온다. */
  listMine(): Promise<Result<readonly UsageSession[]>>
  checkIn(command: Command & { readonly reservationId: ReservationId }): Promise<Result<CurrentUse>>
  startOuting(command: Command): Promise<Result<CurrentUse>>
  endOuting(command: Command): Promise<Result<CurrentUse>>
  getExtensionLimit(): Promise<Result<ExtensionLimit>>
  quoteExtension(request: ExtensionRequest): Promise<Result<ExtensionQuote>>
  extend(command: PaidCommand & ExtensionRequest): Promise<Result<CurrentUse>>
  /** 새 좌석을 잡았을 때만 기존 좌석을 돌려준다. 추가 결제는 없다. */
  move(command: Command & { readonly toSeatId: SeatId }): Promise<Result<CurrentUse>>
  checkOut(command: Command): Promise<Result<UsageSession>>
}

export type PassPurchaseItem =
  | { readonly kind: 'product'; readonly productId: string; readonly seatId: SeatId | null }
  | { readonly kind: 'custom-time'; readonly minutes: Minutes }

export interface PassRepository {
  listProducts(): readonly PassProduct[]
  /** 만료된 이용권도 포함한다. 만료가 빠른 것이 먼저 온다. */
  listMine(): Promise<Result<readonly Pass[]>>
  /** 고정석권은 seatId가 필요하고, 사물함은 lockers.rent로만 빌린다. */
  purchase(command: PaidCommand & { readonly item: PassPurchaseItem }): Promise<Result<Pass>>
}

export interface PaymentRepository {
  listMine(): Promise<Result<readonly MockPayment[]>>
}

export interface SpeakerRepository {
  /** 지금 빌리면 낼 금액. 남은 시간을 30분 단위로 올려 계산한다. */
  quoteAdd(reservationId: ReservationId): Promise<Result<PriceQuote>>
  add(command: PaidCommand & { readonly reservationId: ReservationId }): Promise<Result<SpeakerRental>>
  listMine(): Promise<Result<readonly SpeakerRental[]>>
}

export interface MeasurementRepository {
  /** 저장에 동의했고 권한이 있을 때만 저장한다. */
  save(command: Command & { readonly consent: true; readonly summary: MeasurementDraft }): Promise<Result<MeasurementSummary>>
  listMine(): Promise<Result<readonly MeasurementSummary[]>>
  listShared(): Promise<Result<readonly SharedMeasurement[]>>
}

export interface LockerRepository {
  listAvailability(): Promise<Result<readonly LockerAvailability[]>>
  listMine(): Promise<Result<readonly LockerRental[]>>
  rent(command: PaidCommand & { readonly lockerNumber: LockerNumber }): Promise<Result<LockerRental>>
  giveBack(command: Command & { readonly rentalId: string }): Promise<Result<LockerRental>>
}

export interface EntryCodeRepository {
  issue(command: Command & { readonly reservationId: ReservationId }): Promise<Result<EntryCode>>
  /** 한 번 쓰면 다시 쓸 수 없다. 다른 회원의 코드는 거절한다. 실제 문은 열지 않는다. */
  redeem(code: string): Promise<Result<EntryCodeUse>>
}

/** 개인을 알 수 없는 집계. */
export interface AdminSummary {
  readonly source: Extract<DataSource, 'measured' | 'synthetic'>
  readonly at: UtcMs
  readonly totalSeats: number
  readonly inUseSeats: number
  readonly awaySeats: number
  readonly reservedSeats: number
  /** 이용 중인 자리 가운데 스피커를 빌린 비율(0~1). 이용 중인 자리가 없으면 0. */
  readonly speakerRentalRate: number
  /** 전체 좌석 가운데 이용 중이거나 외출 중인 비율(0~1). */
  readonly utilizationRate: number
}

export interface AdminRepository {
  getSummary(): Promise<Result<AdminSummary>>
}

export type ConnectionState =
  | 'local' // 데모 모드: 서버를 쓰지 않는다
  | 'connecting'
  | 'online'
  | 'offline'

export interface ChangeEvent {
  /** 값이 있으면 앱이 마이크와 소리를 즉시 멈춘다. */
  readonly audioStop: AudioStopReason | null
}

/** 다른 화면, 탭, 기기의 변경을 알려 준다. 받은 쪽은 저장소를 다시 읽어 최신 상태를 얻는다. */
export interface SyncChannel {
  getConnection(): ConnectionState
  subscribeConnection(listener: () => void): Unsubscribe
  subscribeChanges(listener: (event: ChangeEvent) => void): Unsubscribe
}

/** 하나씩 끌 수 있는 부가 기능. 꺼도 예약과 이용은 동작한다. */
export interface FeatureFlags {
  readonly entryCode: boolean
  readonly fixedSeat: boolean
  readonly locker: boolean
}

export type AppMode = 'demo' | 'server'

/** 화면이 쓰는 모든 서비스 묶음. src/app의 useServices로 꺼내 쓴다. */
export interface AppServices {
  readonly mode: AppMode
  readonly clock: Clock
  readonly features: FeatureFlags
  readonly audio: AudioOccupancy
  readonly auth: AuthRepository
  readonly reservations: ReservationRepository
  readonly sessions: SessionRepository
  readonly passes: PassRepository
  readonly payments: PaymentRepository
  readonly speakers: SpeakerRepository
  readonly measurements: MeasurementRepository
  readonly lockers: LockerRepository
  readonly entryCodes: EntryCodeRepository
  readonly admin: AdminRepository
  readonly sync: SyncChannel
}
