import type { Metadata } from 'next';

export const metadata: Metadata = {
 title: 'Jahatelo Club — Suscripción Premium',
 description: 'Hasta 50% de descuento en los mejores moteles de Paraguay. Suscribite por Gs. 25.000/mes.',
};

const BENEFITS = [
 { icon: '🏷️', title: 'Hasta 50% OFF', desc: 'Descuentos permanentes en consumo total en moteles seleccionados.' },
 { icon: '🎁', title: 'Premios exclusivos', desc: 'Bebidas de cortesía, upgrades de habitación y regalos sorpresa.' },
 { icon: '⚡', title: 'Acceso anticipado', desc: 'Enterate primero de nuevas promos y moteles recién sumados.' },
 { icon: '★', title: 'Badge Club', desc: 'Identificación exclusiva en tu perfil y en cada motel que visites.' },
];

export default function PremiumPage() {
 return (
 <div style={{ minHeight: '100vh', background: 'var(--background, #f8f5fc)', color: 'var(--foreground, #2A0038)' }}>
 {/* Hero */}
 <section style={{ background: 'linear-gradient(135deg, var(--accent, #b5547a), #d4849f)', padding: '80px 24px 60px', textAlign: 'center', color: '#fff' }}>
 <div style={{ fontSize: 56, marginBottom: 16 }}>★</div>
 <h1 style={{ fontSize: 42, fontWeight: 800, letterSpacing: -1, margin: '0 0 12px', lineHeight: 1.1 }}>Jahatelo Club</h1>
 <p style={{ fontSize: 18, opacity: 0.92, maxWidth: 480, margin: '0 auto', lineHeight: 1.6 }}>
 Descuentos exclusivos en los mejores moteles de Paraguay
 </p>
 </section>

 {/* Price Card */}
 <section style={{ maxWidth: 480, margin: '-32px auto 0', padding: '0 20px', position: 'relative', zIndex: 2 }}>
 <div style={{ background: 'var(--card, #fff)', border: '2px solid var(--accent, #b5547a)', borderRadius: 20, padding: '32px 24px', textAlign: 'center', boxShadow: '0 8px 32px rgba(181,84,122,0.15)' }}>
 <div style={{ position: 'absolute', top: 0, right: 24, background: '#FFF3CD', color: '#856404', fontSize: 10, fontWeight: 800, padding: '6px 14px', borderRadius: '0 0 12px 12px', letterSpacing: 0.5, textTransform: 'uppercase' as const }}>
 ⏳ Próximamente
 </div>
 <div style={{ fontSize: 12, color: 'var(--muted, #6a5e6e)', textTransform: 'uppercase' as const, letterSpacing: 1.2, fontWeight: 700, marginBottom: 4 }}>Suscripción mensual</div>
 <div style={{ fontSize: 42, fontWeight: 800, color: 'var(--accent, #b5547a)' }}>Gs. 25.000</div>
 <div style={{ fontSize: 14, color: 'var(--muted, #6a5e6e)', marginTop: 4 }}>por mes · Cancelá cuando quieras</div>
 </div>
 </section>

 {/* Benefits Grid */}
 <section style={{ maxWidth: 720, margin: '0 auto', padding: '48px 20px 32px' }}>
 <h2 style={{ fontSize: 13, fontWeight: 800, color: 'var(--muted, #6a5e6e)', textTransform: 'uppercase' as const, letterSpacing: 1.5, marginBottom: 28, textAlign: 'center' }}>
 Tus beneficios
 </h2>
 <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
 {BENEFITS.map((b) => (
 <div key={b.title} style={{ display: 'flex', alignItems: 'flex-start', gap: 16, padding: 20, background: 'var(--card, #fff)', borderRadius: 16, border: '1px solid var(--border, #e8e4ee)' }}>
 <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(181,84,122,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}>{b.icon}</div>
 <div>
 <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4, color: 'var(--foreground, #2A0038)' }}>
 {b.title}
 <span style={{ display: 'inline-block', marginLeft: 8, background: '#FFF3CD', color: '#856404', fontSize: 9, fontWeight: 800, padding: '2px 7px', borderRadius: 5, letterSpacing: 0.3, textTransform: 'uppercase' as const, verticalAlign: 'middle' }}>⏳ Próximamente</span>
 </div>
 <div style={{ fontSize: 13, color: 'var(--muted, #6a5e6e)', lineHeight: 1.5 }}>{b.desc}</div>
 </div>
 </div>
 ))}
 </div>
 </section>

 {/* CTA */}
 <section style={{ maxWidth: 480, margin: '0 auto', padding: '0 20px 60px', textAlign: 'center' }}>
 <button
 disabled
 style={{
 width: '100%',
 padding: '18px 24px',
 borderRadius: 16,
 border: 'none',
 fontSize: 17,
 fontWeight: 800,
 letterSpacing: 0.3,
 cursor: 'not-allowed',
 background: '#e8e4ee',
 color: '#9b93b8',
 display: 'flex',
 alignItems: 'center',
 justifyContent: 'center',
 gap: 8,
 }}
 >
 ⏳ Próximamente
 </button>
 <p style={{ fontSize: 12, color: 'var(--muted, #6a5e6e)', marginTop: 14, lineHeight: 1.6 }}>
 El sistema de pagos se habilitará próximamente.<br />
 Mientras tanto, explorá los moteles que se están sumando al programa.
 </p>
 </section>
 </div>
 );
}