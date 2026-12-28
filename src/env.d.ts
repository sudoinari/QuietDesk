/// <reference types="vite/client" />

// .env.local에 적는 값. 브라우저에 공개되므로 비밀 값을 추가하지 않는다.
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
}
