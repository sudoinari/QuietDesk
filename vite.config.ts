import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// 실제 브라우저를 띄우는 검사다. 소프트웨어 WebGL이 무거워 다른 검사와 함께 돌리면 시간 초과가 난다.
const browserTests = [
  'src/three/room/viewer.test.ts',
  'src/three/speaker/{lifecycle,viewer,visual}.test.ts',
]

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // '@/contracts'처럼 쓰면 src 폴더에서 찾는다.
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // 음파 계산용 Web Worker도 ES 모듈로 묶는다.
  worker: { format: 'es' },
  test: {
    // 시험에서는 구글 로그인을 끄고 데모 계정으로 확인한다.
    env: { VITE_GOOGLE_CLIENT_ID: '' },
    // 파일 이름으로 실행 환경을 나눈다.
    // *.test.ts  : 계산, 규칙, DB 테스트 (Node)
    // *.test.tsx : 화면 테스트 (가짜 브라우저 jsdom)
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/**/*.test.ts', 'supabase/**/*.test.ts', 'native/**/*.test.ts'],
          exclude: browserTests,
        },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          environment: 'node',
          include: browserTests,
          // 나머지 검사가 끝난 뒤 한 파일씩 돌린다.
          sequence: { groupOrder: 1 },
          poolOptions: { forks: { singleFork: true } },
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
          setupFiles: ['./src/test/setup.ts'],
          // 여러 화면을 거치는 검사는 컴퓨터가 바쁘면 기본 5초를 넘긴다.
          testTimeout: 20_000,
        },
      },
    ],
  },
})
