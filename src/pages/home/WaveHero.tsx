// 소음과 뒤집은 소리가 만나면 잔잔해지는 모습을 움직이는 선으로 보여 준다.
const W = 1200
const wave = (amplitude: number, flip: 1 | -1) => {
  let d = 'M0 60'
  for (let x = 0; x <= W * 2; x += 10) {
    const a = (x / W) * Math.PI * 2
    d += ` L${x} ${(60 + flip * amplitude * (Math.sin(a * 5) * 0.7 + Math.sin(a * 13) * 0.3)).toFixed(1)}`
  }
  return d
}

export function WaveHero() {
  return (
    <section className="home-width wave-hero qd-reveal" aria-labelledby="wave-title">
      <div className="wave-copy">
        <h2 id="wave-title">소음에 뒤집은 소리를 더하면</h2>
        <p>두 파형이 겹쳐 잔잔해져요.</p>
      </div>
      <svg className="wave-stage" viewBox={`0 0 ${W} 120`} preserveAspectRatio="none" role="img" aria-label="소음 파형과 뒤집은 파형이 겹쳐 평평해지는 그림">
        <g className="wave-move"><path className="wave-noise" d={wave(38, 1)} /></g>
        <g className="wave-move"><path className="wave-anti" d={wave(38, -1)} /></g>
        <g className="wave-move"><path className="wave-rest" d={wave(4, 1)} /></g>
      </svg>
      <ul className="wave-legend"><li data-kind="noise">소음</li><li data-kind="anti">뒤집은 소리</li><li data-kind="rest">남는 소리</li></ul>
    </section>
  )
}
