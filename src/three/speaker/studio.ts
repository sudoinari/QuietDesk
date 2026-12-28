import * as T from 'three'

// 사방에 놓은 밝은 판을 작은 환경 그림으로 구워 금속과 고무에 비치게 한다.
function softboxes(renderer: T.WebGLRenderer) {
  const room = new T.Scene()
  room.background = new T.Color(0x59616a)
  const shape = new T.PlaneGeometry(1, 1)
  const materials: T.Material[] = []
  const panel = (at: [number, number, number], width: number, height: number, power: number, tint = 0xffffff) => {
    const material = new T.MeshBasicMaterial({ color: new T.Color(tint).multiplyScalar(power), side: T.DoubleSide })
    const light = new T.Mesh(shape, material)
    light.position.set(...at)
    light.scale.set(width, height, 1)
    light.lookAt(0, 0, 0)
    materials.push(material)
    room.add(light)
  }
  panel([0, 9, 2], 12, 6, 3.4, 0xfff8ef)
  panel([-9, 2, 4], 4, 9, 2.4)
  panel([9, 1, 3], 3, 8, 1.6, 0xe4eefc)
  panel([0, 3, -9], 14, 3, 3, 0xd8e8ff)
  // 정면과 바닥의 약한 판이 어두운 면의 색을 살린다.
  panel([0, 0, 10], 14, 8, 0.9)
  panel([0, -8, 3], 14, 8, 0.7)
  const generator = new T.PMREMGenerator(renderer)
  // 넓게 흐려 번쩍이는 점이 생기지 않게 한다.
  const map = generator.fromScene(room, 0.04)
  generator.dispose()
  shape.dispose()
  for (const material of materials) material.dispose()
  return map
}

// 가운데만 밝고 바깥으로 사라지는 바닥 그림이다.
function glow() {
  const n = 128, data = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const r = Math.min(1, Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2))
      data.set([255, 255, 255, 255 * (1 - r) ** 2 * (1 + 2 * r)], (y * n + x) * 4)
    }
  }
  const map = new T.DataTexture(data, n, n)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

export function createStudio(renderer: T.WebGLRenderer, scene: T.Scene, small: boolean) {
  // 상표 색이 바래지 않는 톤 매핑이다.
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.05
  const environment = softboxes(renderer)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.8

  const key = new T.DirectionalLight(0xfff4e6, 1.9)
  key.position.set(-170, 340, 250)
  // 뒤쪽 양옆의 조명은 어두운 배경에서 윤곽을 드러낸다.
  const rimLeft = new T.DirectionalLight(0xcfe3ff, 2.6), rimRight = new T.DirectionalLight(0xcfe3ff, 2.2)
  rimLeft.position.set(-230, 130, -240)
  rimRight.position.set(240, 170, -200)
  scene.add(key, rimLeft, rimRight)

  // 자세가 바뀔 때만 그림자를 다시 계산한다. 카메라만 움직이면 그대로 쓴다.
  renderer.shadowMap.enabled = true
  // 이 방식은 radius만큼 경계를 흐려 부드러운 그림자를 만든다.
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  key.castShadow = true
  key.shadow.mapSize.setScalar(small ? 1024 : 2048)
  key.shadow.radius = 4
  key.shadow.normalBias = 0.5
  key.shadow.bias = -0.0004

  // 조립했을 때만 보이는 바닥의 옅은 빛과, 몸체 바로 아래의 흐린 그림자다.
  const flat = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blur = glow()
  const pool = new T.MeshBasicMaterial({ color: 0x56616a, map: blur, transparent: true, depthWrite: false })
  const shade = new T.MeshBasicMaterial({ color: 0x07090b, map: blur, transparent: true, depthWrite: false })
  const ground = new T.Mesh(flat, pool), shadow = new T.Mesh(flat, shade)
  ground.scale.set(460, 1, 210)
  shadow.scale.set(286, 1, 118)
  ground.position.y = -42.9
  shadow.position.set(6, -42.8, -6)
  ground.renderOrder = -2
  shadow.renderOrder = -1
  scene.add(ground, shadow)

  // t는 분해율이다. 펼친 부품까지 그림자 범위에 넣고 바닥은 사라지게 한다.
  function adapt(t: number) {
    const half = T.MathUtils.lerp(125, 260, Math.min(1, t * 1.5))
    Object.assign(key.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 60, far: 900 })
    key.shadow.camera.updateProjectionMatrix()
    const strength = Math.max(0, 1 - t * 5)
    ground.visible = shadow.visible = strength > 0
    pool.opacity = 0.5 * strength
    shade.opacity = 0.95 * strength
    renderer.shadowMap.needsUpdate = true
  }

  function dispose() {
    key.shadow.dispose()
    environment.dispose()
    flat.dispose()
    blur.dispose()
    pool.dispose()
    shade.dispose()
    scene.environment = null
  }
  return { adapt, dispose }
}
