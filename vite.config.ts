import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // '@/contracts'처럼 쓰면 src 폴더에서 찾는다.
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // 음파 계산용 Web Worker도 ES 모듈로 묶는다.
  worker: { format: 'es' },
  test: {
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
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
          setupFiles: ['./src/test/setup.ts'],
        },
      },
    ],
  },
})
