import { calculate, type Request } from './experiment'

// 계산 도중에도 브라우저가 입력과 화면 그리기를 계속할 수 있게 한다.
self.onmessage = ({ data }: MessageEvent<Request>) => {
  const result = calculate(data)
  const transfer = [result.changes.buffer, result.directions.buffer, ...result.bands.map(b => b.values.buffer)]
  self.postMessage(result, { transfer })
}
