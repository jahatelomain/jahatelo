'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ReportMetricsPanel } from '@/components/admin/ReportMetricsPanel';
import { TableSkeleton } from '@/components/SkeletonLoader';

type Person = { id: string; name: string | null; email: string };
type Note = { id: string; body: string; createdAt: string; author: Person };
type Report = {
  id: string; reason: string; comment: string | null; status: string; createdAt: string;
  assignedToId: string | null; resolutionSummary: string | null;
  motel: { id: string; name: string; city: string }; assignedTo: Person | null; user: Person | null; notes: Note[];
  review: { id: string; score: number; comment: string | null; createdAt: string; isAnonymous: boolean; user: Person | null } | null;
};

const labels: Record<string, string> = {
  PENDING: 'Pendiente', IN_REVIEW: 'En revisión', RESOLVED: 'Resuelto', DISMISSED: 'Descartado',
  PRICE: 'Precio', PHOTO: 'Foto', LOCATION_OR_CONTACT: 'Ubicación o contacto', CLOSED: 'Cerrado', INFORMATION: 'Información', OTHER: 'Otro',
  REVIEW_SPAM: 'Reseña: spam', REVIEW_OFFENSIVE: 'Reseña: contenido ofensivo', REVIEW_PRIVACY: 'Reseña: datos personales', REVIEW_FALSE: 'Reseña: información falsa', REVIEW_OTHER: 'Reseña: otro motivo',
};

export default function ReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [assignees, setAssignees] = useState<Person[]>([]);
  const [status, setStatus] = useState('ALL');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Report | null>(null);
  const [note, setNote] = useState('');
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFetchError(false);
    try {
      const params = new URLSearchParams({ status });
      if (query.trim()) params.set('query', query.trim());
      const response = await fetch(`/api/admin/motel-reports?${params}`, { cache: 'no-store' });
      if (response.ok) {
        const data = await response.json();
        setReports(data.reports || []);
        setAssignees(data.assignees || []);
        setSelected((current) => current ? (data.reports || []).find((item: Report) => item.id === current.id) || null : null);
      } else {
        setFetchError(true);
      }
    } catch {
      setFetchError(true);
    }
    setLoading(false);
  }, [query, status]);

  useEffect(() => { const timer = setTimeout(load, 250); return () => clearTimeout(timer); }, [load]);

  const update = async (changes: Record<string, unknown>) => {
    if (!selected) return;
    setSaving(true);
    const response = await fetch(`/api/admin/motel-reports/${selected.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(changes) });
    if (response.ok) { setNote(''); await load(); }
    setSaving(false);
  };

  const removeReportedReview = async () => {
    if (!selected?.review || !window.confirm('¿Eliminar definitivamente la reseña denunciada?')) return;
    setSaving(true);
    const response = await fetch(`/api/admin/reviews/${selected.review.id}`, { method: 'DELETE' });
    if (response.ok) {
      await update({ status: 'RESOLVED', resolutionSummary: resolutionSummary.trim() || 'Reseña eliminada por moderación.' });
    } else {
      setSaving(false);
    }
  };

  return (
    <main className="space-y-6 p-4 md:p-8">
      <div><p className="text-sm font-semibold text-violet-600">Catálogo</p><h1 className="text-3xl font-bold text-slate-900">Reportes de usuarios</h1><p className="mt-1 text-slate-600">Bandeja interna exclusiva para superadministradores.</p></div>
      <ReportMetricsPanel />
      <section className="grid gap-3 rounded-2xl border border-violet-100 bg-white p-4 shadow-sm md:grid-cols-[1fr_220px]">
        <input aria-label="Buscar reportes" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por motel o contenido de reseña" className="min-h-11 rounded-xl border border-slate-200 px-4 outline-none focus:border-violet-500" />
        <select aria-label="Filtrar por estado" value={status} onChange={(e) => setStatus(e.target.value)} className="min-h-11 rounded-xl border border-slate-200 px-3"><option value="ALL">Todos los estados</option>{['PENDING','IN_REVIEW','RESOLVED','DISMISSED'].map((value) => <option key={value} value={value}>{labels[value]}</option>)}</select>
      </section>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <section className="space-y-3" aria-busy={loading}>{loading ? <div className="rounded-2xl bg-white p-6"><TableSkeleton rows={5} /></div> : fetchError ? <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-white p-12 text-center"><span className="text-4xl">⚠️</span><p className="font-semibold text-slate-900">Error al cargar reportes</p><p className="text-sm text-slate-500">No se pudo obtener la información. Intentá nuevamente.</p><button onClick={load} className="mt-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100">Reintentar</button></div> : reports.length === 0 ? <div className="flex flex-col items-center justify-center gap-3 rounded-2xl bg-white p-12 text-center"><span className="text-4xl">📋</span><p className="font-semibold text-slate-900">Sin reportes generados</p><p className="text-sm text-slate-500">Los reportes se generan automáticamente cuando hay actividad de canjes, suscripciones o visitas.</p></div> : reports.map((report) => <button key={report.id} onClick={() => { setSelected(report); setResolutionSummary(report.resolutionSummary || ''); }} className={`w-full rounded-2xl border bg-white p-5 text-left shadow-sm transition hover:border-violet-300 ${selected?.id === report.id ? 'border-violet-500 ring-2 ring-violet-100' : 'border-slate-200'}`}><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold text-slate-900">{report.motel.name}</h2><span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">{labels[report.status]}</span></div><p className="mt-2 text-sm font-medium text-slate-700">{labels[report.reason]} · {report.motel.city}</p><p className="mt-2 line-clamp-2 text-sm text-slate-500">{report.comment || 'Sin comentario del usuario.'}</p><p className="mt-3 text-xs text-slate-400">Responsable: {report.assignedTo?.name || report.assignedTo?.email || 'Sin asignar'}</p></button>)}</section>
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm xl:sticky xl:top-24">{!selected ? <p className="text-slate-500">Seleccioná un reporte para gestionarlo.</p> : <div className="space-y-5"><div><h2 className="text-xl font-bold">{selected.motel.name}</h2><Link href={`/admin/motels/${selected.motel.id}?reportId=${selected.id}`} className="text-sm font-semibold text-violet-600 hover:underline">Abrir ficha del motel</Link></div>{selected.review && <section className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Reseña denunciada · {selected.review.score}/5</p><p className="mt-2 text-sm text-slate-700">{selected.review.comment || 'Sin comentario.'}</p><p className="mt-2 text-xs text-slate-500">{selected.review.isAnonymous ? 'Publicada como anónima' : selected.review.user?.name || selected.review.user?.email || 'Usuario'}</p><button type="button" onClick={removeReportedReview} disabled={saving} className="mt-3 min-h-10 rounded-lg bg-red-700 px-3 text-sm font-semibold text-white disabled:opacity-50">Eliminar reseña denunciada</button></section>}<label className="block text-sm font-semibold">Estado<select value={selected.status} onChange={(e) => update({ status: e.target.value })} disabled={saving} className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3">{['PENDING','IN_REVIEW','RESOLVED','DISMISSED'].map((value) => <option key={value} value={value}>{labels[value]}</option>)}</select></label><label className="block text-sm font-semibold">Responsable<select value={selected.assignedToId || ''} onChange={(e) => update({ assignedToId: e.target.value || null })} disabled={saving} className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 px-3"><option value="">Sin asignar</option>{assignees.map((person) => <option key={person.id} value={person.id}>{person.name || person.email}</option>)}</select></label><label className="block text-sm font-semibold">Resolución<textarea value={resolutionSummary} onChange={(e) => setResolutionSummary(e.target.value)} rows={3} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal" /><button onClick={() => update({ resolutionSummary: resolutionSummary || null })} disabled={saving} className="mt-2 min-h-11 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white">Guardar resolución</button></label><label className="block text-sm font-semibold">Nota interna<textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal" /><button onClick={() => update({ note })} disabled={saving || note.trim().length < 2} className="mt-2 min-h-11 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white disabled:opacity-50">Agregar nota</button></label><div><h3 className="font-semibold">Historial interno</h3><div className="mt-2 space-y-2">{selected.notes.length === 0 ? <p className="text-sm text-slate-500">Sin notas.</p> : selected.notes.map((item) => <article key={item.id} className="rounded-xl bg-slate-50 p-3"><p className="text-sm text-slate-700">{item.body}</p><p className="mt-1 text-xs text-slate-400">{item.author.name || item.author.email} · {new Date(item.createdAt).toLocaleString('es-PY')}</p></article>)}</div></div></div>}</aside>
      </div>
    </main>
  );
}
