/** The Trekkerz mark (a mountain) for generated PNG icons. `inset` keeps it inside the maskable safe zone. */
export function BrandIcon({ size }: { size: number }) {
  const mark = Math.round(size * 0.56);
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#2f6b52',
      }}
    >
      <svg width={mark} height={mark} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="m8 3 4 8 5-5 5 15H2L8 3z" />
      </svg>
    </div>
  );
}
