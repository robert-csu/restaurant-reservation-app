interface Props {
  size?: number;
}

// The Dibs cloche, drawn inline so it takes the text color around it
// (cream on our dark pages). The shine uses the page background color.
export function Logo({ size = 40 }: Props) {
  return (
    <svg
      viewBox="-230 -215 460 278"
      width={size}
      height={Math.round((size * 278) / 460)}
      aria-hidden="true"
      className="logo"
    >
      <line x1="-202" y1="34.8" x2="202" y2="34.8" stroke="currentColor" strokeWidth="22.8" strokeLinecap="round" />
      <path
        d="M -182 0 L -182 -40 C -182 -110.69 -100.52 -168 0 -168 C 100.52 -168 182 -110.69 182 -40 L 182 0 Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="22.8"
        strokeLinejoin="round"
      />
      <path d="M -116.48 -67.2 Q -100.1 -114.24 -45.5 -134.4" fill="none" stroke="var(--bg)" strokeWidth="9" strokeLinecap="round" />
      <circle cx="0" cy="-187" r="12" fill="currentColor" />
    </svg>
  );
}
