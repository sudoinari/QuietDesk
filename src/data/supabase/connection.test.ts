import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createManualClock } from '@/contracts'
import { createAudioOccupancy } from '@/audio/occupancy'
import { createLivePort } from './client'
import { createSupabaseServices } from './index'
import { createRpc, toAppError, type RpcFailure } from './rpc'
import { createServerClock } from './serverClock'

afterEach(() => {
  vi.unstubAllGlobals()
})

const failure = (change: Partial<RpcFailure>): RpcFailure => ({ code: '', message: 'internal detail', details: null, status: 400, ...change })

describe('DB 함수 호출', () => {
  it('서버가 정한 거절은 코드와 문장을 그대로 전한다', () => {
    expect(toAppError(failure({ code: 'QD001', details: 'seat-taken', message: '이미 잡힌 자리예요.' }))).toEqual({
      ok: false, error: { code: 'seat-taken', message: '이미 잡힌 자리예요.' },
    })
  })

  it.each([
    [{ status: 0 }, 'offline'],
    [{ status: 503 }, 'offline'],
    [{ status: 401, code: 'PGRST303' }, 'not-signed-in'],
    [{ status: 403, code: '42501' }, 'forbidden'],
    [{ code: '22P02' }, 'invalid-input'],
    [{ code: 'QD001', details: 'made-up-code' }, 'unknown'],
    [{ status: 500, code: 'XX000' }, 'unknown'],
  ])('%j은 %s로 바꾸고 내부 문장을 숨긴다', (change, code) => {
    const result = toAppError(failure(change))
    expect(result).toMatchObject({ ok: false, error: { code } })
    expect(JSON.stringify(result)).not.toContain('internal detail')
  })

  it('DB가 교착 때문에 취소한 요청만 같은 내용으로 한 번 다시 보낸다', async () => {
    const send = vi.fn()
      .mockResolvedValueOnce({ data: null, failure: failure({ code: '40P01' }) })
      .mockResolvedValueOnce({ data: 'done', failure: null })
    expect(await createRpc(send)('check_out', { p_request_id: 'r' })).toEqual({ ok: true, value: 'done' })
    expect(send.mock.calls).toEqual([['check_out', { p_request_id: 'r' }], ['check_out', { p_request_id: 'r' }]])

    const offline = vi.fn().mockResolvedValue({ data: null, failure: failure({ status: 0 }) })
    expect(await createRpc(offline)('check_out')).toMatchObject({ error: { code: 'offline' } })
    expect(offline).toHaveBeenCalledTimes(1)
  })
})

describe('서버에 맞춘 시계', () => {
  it('기기 시계가 10분 늦어도 서버 시각을 따르고, 1초 이하의 차이에는 흔들리지 않는다', () => {
    const device = createManualClock(1_000_000)
    const clock = createServerClock(device)
    clock.adjust(1_600_000, 1_000_000)
    expect(clock.now()).toBe(1_600_000)
    clock.adjust(1_600_900, 1_000_000)
    expect(clock.now()).toBe(1_600_000)
    device.advance(5_000)
    expect(clock.now()).toBe(1_605_000)
  })
})

describe('Supabase 연결', () => {
  it('서버에 닿지 못하면 데모로 바꾸지 않고 예외를 던진다', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')))
    await expect(
      createSupabaseServices(
        { url: 'http://127.0.0.1:9', anonKey: 'test-only' },
        { clock: createManualClock(0), audio: createAudioOccupancy(), features: { entryCode: true, fixedSeat: true, locker: true } },
      ),
    ).rejects.toThrow('서버에 연결되지 않았어요')
  })

  it('공개 좌석 상태와 내 변경 번호만 구독하고, 닫으면 채널을 없앤다', () => {
    const filters: unknown[] = []
    let report: (status: string) => void = () => {}
    const channel = {
      on: (_type: string, filter: unknown) => filters.push(filter),
      subscribe: (callback: (status: string) => void) => {
        report = callback
      },
    }
    const removeChannel = vi.fn()
    const live = createLivePort({ channel: () => channel, removeChannel } as unknown as SupabaseClient)
    const states: string[] = []
    const handlers = { onSeats() {}, onSignal() {}, onStatus: (state: string) => states.push(state) }

    const close = live.open('m1', handlers)
    expect(filters).toEqual([
      { event: '*', schema: 'public', table: 'seat_occupancy' },
      { event: 'UPDATE', schema: 'public', table: 'member_signals', filter: 'member_id=eq.m1' },
    ])
    for (const status of ['SUBSCRIBED', 'CHANNEL_ERROR', 'SUBSCRIBED', 'TIMED_OUT', 'CLOSED']) report(status)
    expect(states).toEqual(['online', 'offline', 'online', 'offline', 'offline'])
    close()
    expect(removeChannel).toHaveBeenCalledWith(channel)

    filters.length = 0
    live.open(null, handlers)
    expect(filters).toEqual([{ event: '*', schema: 'public', table: 'seat_occupancy' }])
  })
})
