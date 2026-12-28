import { wavefrontRadii, wavelength, type SeatSource } from '@/domain/acoustics'
import { ROOM, SEAT_LAYOUTS, seatLayout } from '@/domain/seats'
import type { Experiment } from './experiment'

export type View = 'pressure' | 'direction' | 'change'
const scale = 60
const width = ROOM.width * scale
const height = ROOM.depth * scale

// 세기나 음원 수에 따라 색 범위를 바꾸면 비교하기 어려워 모든 실험에서 고정한다.
function ramp(low: number[], middle: number[], high: number[]) {
  return Array.from({ length: 513 }, (_, i) => {
    const t = Math.abs(i - 256) / 256
    const end = i < 256 ? low : high
    return middle.map((channel, j) => Math.round(channel + (end[j] - channel) * t))
  })
}
const pressureColors = ramp([99, 133, 251], [14, 35, 55], [75, 235, 203])
const changeColors = ramp([224, 103, 22], [242, 240, 232], [0, 128, 119])

// 실수부 × cos − 허수부 × sin으로 한 시각의 압력을 복원한다.
export function pressureFrame(result: Pick<Experiment, 'bands' | 'stats'>, time: number, split: number, frame: Float32Array) {
  const { columns } = result.stats.grid
  frame.fill(0)
  for (const { values, frequencyHz } of result.bands) {
    const angle = time * 2 * Math.PI * frequencyHz
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    for (let i = 0; i < frame.length; i++) {
      const offset = i * 4 + (split === 1 || i % columns < split * (columns - 1) ? 0 : 2)
      frame[i] += values[offset] * cos - values[offset + 1] * sin
    }
  }
}

function arrows(ctx: CanvasRenderingContext2D, result: Experiment, split: number, small: boolean) {
  const { columns, rows } = result.stats.grid
  ctx.strokeStyle = '#b2fff1'
  ctx.lineWidth = small ? 4 : 2
  const gap = small ? 83 : 46
  const size = gap * 0.29
  ctx.beginPath()
  for (let y = gap / 2; y < height; y += gap) {
    for (let x = gap / 2; x < width; x += gap) {
      const i = Math.round(y / height * (rows - 1)) * columns + Math.round(x / width * (columns - 1))
      const offset = i * 4 + (x < split * width ? 0 : 2)
      const dx = result.directions[offset] * size
      const dy = result.directions[offset + 1] * size
      if (!dx && !dy) continue
      ctx.moveTo(x - dx, y - dy)
      ctx.lineTo(x + dx, y + dy)
      ctx.lineTo(x + dx * 0.4 + dy * 0.48, y + dy * 0.4 - dx * 0.48)
      ctx.moveTo(x + dx, y + dy)
      ctx.lineTo(x + dx * 0.4 - dy * 0.48, y + dy * 0.4 + dx * 0.48)
    }
  }
  ctx.stroke()
}

function markers(ctx: CanvasRenderingContext2D, result: Experiment, small: boolean, selected?: SeatSource) {
  const ids = new Set(result.sources.map(s => s.seatId))
  const { target, neighbor, speaker } = result.settings
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 17px system-ui'
  for (const { x, z, id } of SEAT_LAYOUTS) {
    const active = ids.has(id)
    ctx.save()
    ctx.translate(x * scale, z * scale)
    ctx.beginPath()
    if (small) ctx.arc(0, 0, 11, 0, Math.PI * 2)
    else ctx.roundRect(-21, -13, 42, 26, 7)
    ctx.fillStyle = active ? '#ffd17e' : '#102735'
    ctx.fill()
    ctx.lineWidth = small ? 4 : 1.5
    ctx.strokeStyle = active ? '#553700' : '#b0c6ce'
    ctx.stroke()
    if (!small) {
      ctx.fillStyle = active ? '#302000' : '#ffffff'
      ctx.fillText(id, 0, 0)
    }
    if (id === target || id === neighbor || id === selected?.seatId) {
      ctx.beginPath()
      if (small) ctx.arc(0, 0, 19, 0, Math.PI * 2)
      else ctx.roundRect(-25, -17, 50, 34, 9)
      if (id === neighbor) ctx.setLineDash([7, 5])
      ctx.strokeStyle = '#162437'
      ctx.lineWidth = small ? 9 : 6
      ctx.stroke()
      ctx.strokeStyle = id === target || id === neighbor ? '#fff' : '#ffd17e'
      ctx.lineWidth = small ? 5 : 3
      ctx.stroke()
    }
    ctx.restore()
  }
  const point = seatLayout(speaker).speaker.position
  ctx.save()
  ctx.translate(point.x * scale, point.z * scale)
  ctx.rotate(Math.PI / 4)
  ctx.fillStyle = '#bf235b'
  ctx.strokeStyle = 'white'
  ctx.lineWidth = 3
  ctx.fillRect(-9, -9, 18, 18)
  ctx.strokeRect(-9, -9, 18, 18)
  ctx.restore()
}

// 격자는 작은 캔버스에 먼저 그리고 좌석과 눈금은 큰 캔버스에 선명하게 얹는다.
export function mapPainter(canvas: HTMLCanvasElement, result: Experiment, view: View, split: number, selected?: SeatSource) {
  // 2D 그리기를 지원하지 않으면 지도 대신 좌석별 표로 값을 확인한다.
  if (typeof CanvasRenderingContext2D === 'undefined') return
  const ctx = canvas.getContext('2d')
  const layer = document.createElement('canvas')
  const buffer = layer.getContext('2d')
  if (!ctx || !buffer) return
  canvas.width = width
  canvas.height = height
  const { columns, rows } = result.stats.grid
  layer.width = columns
  layer.height = rows
  const pixels = buffer.createImageData(columns, rows)
  const frame = new Float32Array(columns * rows)
  const stepX = width / (columns - 1)
  const stepZ = height / (rows - 1)
  const change = view === 'change'
  const palette = change ? changeColors : pressureColors

  return (time: number) => {
    const small = canvas.clientWidth < 580
    if (view === 'direction') {
      ctx.fillStyle = '#112d3e'
      ctx.fillRect(0, 0, width, height)
      arrows(ctx, result, split, small)
    } else {
      if (!change) pressureFrame(result, time, split, frame)
      for (let i = 0; i < frame.length; i++) {
        const value = change ? result.changes[i] / 6 : frame[i]
        const color = palette[Math.round(256 + 256 * Math.max(-1, Math.min(1, value)))] ?? palette[256]
        pixels.data[4 * i] = color[0]
        pixels.data[4 * i + 1] = color[1]
        pixels.data[4 * i + 2] = color[2]
        pixels.data[4 * i + 3] = 255
      }
      buffer.putImageData(pixels, 0, 0)
      ctx.imageSmoothingEnabled = !change
      ctx.drawImage(layer, -stepX / 2, -stepZ / 2, width + stepX, height + stepZ)
      if (change && result.stats.unavailable) {
        ctx.strokeStyle = '#53575c'
        ctx.lineWidth = 2
        ctx.beginPath()
        result.changes.forEach((v, i) => {
          if (Number.isFinite(v)) return
          const x = (i % columns) * stepX
          const z = Math.floor(i / columns) * stepZ
          ctx.moveTo(x - stepX / 2, z + stepZ / 2)
          ctx.lineTo(x + stepX / 2, z - stepZ / 2)
        })
        ctx.stroke()
      }
    }

    // 1 m 간격의 보조선과 선택한 음원의 마루를 표시한다.
    ctx.beginPath()
    ctx.lineWidth = 1
    ctx.strokeStyle = change ? '#24323818' : '#ffffff25'
    for (let x = scale; x < width; x += scale) { ctx.moveTo(x, 0); ctx.lineTo(x, height) }
    for (let z = scale; z < height; z += scale) { ctx.moveTo(0, z); ctx.lineTo(width, z) }
    ctx.stroke()
    if (view === 'pressure' && selected) {
      const { x, z } = selected.position
      ctx.beginPath()
      ctx.strokeStyle = '#ffffff72'
      ctx.lineWidth = small ? 2.4 : 1.4
      for (const radius of wavefrontRadii(selected, time, Math.hypot(ROOM.width, ROOM.depth))) {
        ctx.moveTo((x + radius) * scale, z * scale)
        ctx.arc(x * scale, z * scale, radius * scale, 0, Math.PI * 2)
      }
      ctx.stroke()
      // 1파장의 실제 지도 길이를 네 등분한다.
      const length = wavelength(selected.frequencyHz) * scale
      ctx.fillStyle = '#102435de'
      ctx.fillRect(20, height - 79, Math.max(length + 36, small ? 270 : 155), 64)
      ctx.fillStyle = '#fff'
      ctx.font = '600 ' + (small ? 30 : 19) + 'px system-ui'
      ctx.fillText('λ ' + (length / scale).toFixed(3) + ' m', 37, height - 48)
      ctx.fillRect(37, height - 33, length, 3)
      for (let i = 0; i <= 4; i++) ctx.fillRect(37 + length * i / 4, height - 40, 2, 16)
    }
    if (!change && split > 0 && split < 1) {
      ctx.fillStyle = '#ffffffdb'
      ctx.fillRect(split * width - 1.5, 0, 3, height)
    }
    ctx.save()
    markers(ctx, result, small, selected)
    ctx.restore()
  }
}
