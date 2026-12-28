type LogoVariant = 'header' | 'full' | 'symbol' | 'small'

/** 작은 화면에서는 글자를 빼고 16px용으로 굵게 그린 표시를 쓴다. */
export function BrandLogo({ variant = 'header' }: { variant?: LogoVariant }) {
  if (variant !== 'header') {
    const [file, width] = { full: ['logo', 200], symbol: ['symbol', 64], small: ['favicon', 16] }[variant]
    return <img src={`/brand/${file}.svg`} width={width} alt="JUNGSAN STUDY" />
  }

  // 홈 링크의 이름은 공용 헤더가 읽어 주므로 장식과 글자를 중복해서 읽지 않는다.
  return (
    <span className="flex min-h-7 min-w-11 items-center gap-2.5" aria-hidden="true">
      <picture>
        <source media="(max-width: 379px)" srcSet="/brand/favicon.svg" />
        <img className="w-9 min-[380px]:w-11" src="/brand/symbol.svg" alt="" />
      </picture>
      <span className="hidden text-sm font-bold tracking-[0.11em] whitespace-nowrap text-logo-navy min-[380px]:inline">
        JUNGSAN STUDY
      </span>
    </span>
  )
}
