/** 헤더용 가로형 로고. 좁은 화면에서는 글자를 숨기고 표시만 남긴다. */
export function BrandLogo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="290 290 674 424" className="h-7 w-auto shrink-0" aria-hidden="true">
        {/* 칸막이 좌석과 펼친 책을 이은 선 하나 */}
        <path
          d="M326 361V587C460 543 570 570 627 677C684 570 794 543 928 587V361"
          fill="none"
          stroke="var(--color-logo-navy)"
          strokeWidth="50"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* 학생을 뜻하는 점 하나 */}
        <circle cx="627" cy="371" r="70" fill="var(--color-logo-red)" />
      </svg>
      <span className="hidden text-sm font-semibold tracking-[0.14em] whitespace-nowrap text-logo-navy min-[380px]:inline">
        JUNGSAN STUDY
      </span>
    </span>
  )
}
