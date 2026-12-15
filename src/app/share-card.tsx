/** The 1200×630 image shown when a Trekkerz link is shared (Open Graph / X). */
export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

export function ShareCard({ title, subtitle, facts = [], host }: { title: string; subtitle: string; facts?: string[]; host: string }) {
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#f7f5f0', color: '#1b2a23' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '40px 64px', background: '#2f6b52', color: '#ffffff' }}>
        <svg width={56} height={56} viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="m8 3 4 8 5-5 5 15H2L8 3z" />
        </svg>
        <div style={{ fontSize: 44, fontWeight: 700 }}>Trekkerz</div>
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 64px', gap: 20 }}>
        <div style={{ fontSize: title.length > 28 ? 64 : 80, fontWeight: 700, lineHeight: 1.05 }}>{title}</div>
        <div style={{ fontSize: 34, color: '#4a5a52', lineHeight: 1.3 }}>{subtitle}</div>
        {facts.length ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 8 }}>
            {facts.map((fact) => (
              <div key={fact} style={{ display: 'flex', fontSize: 30, padding: '8px 22px', borderRadius: 999, background: '#e3ece6', color: '#234f3d' }}>
                {fact}
              </div>
            ))}
          </div>
        ) : null}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '24px 64px', borderTop: '2px solid #e2ded4', fontSize: 26, color: '#4a5a52' }}>
        <div>Treks, operator safety data and verified reviews</div>
        <div style={{ fontWeight: 700, color: '#2f6b52' }}>{host}</div>
      </div>
    </div>
  );
}
