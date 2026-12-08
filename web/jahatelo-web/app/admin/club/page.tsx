'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/contexts/ToastContext';
import { TableSkeleton } from '@/components/SkeletonLoader';
import ConfirmModal from '@/components/admin/ConfirmModal';
import DirtyBanner from '@/components/admin/DirtyBanner';
import SearchableSelect from '@/components/admin/SearchableSelect';
import { BadgeCheck, Pencil, Plus, Trash2 } from 'lucide-react';

type Motel = {
  id: string;
  name: string;
  city: string;
  plan?: string | null;
};

type Agreement = {
  id: string;
  motelId: string;
  motel: Motel;
  isActive: boolean;
  discountType: DiscountType;
  discountValue: number;
  benefitSummary: string;
  extraBenefit: string | null;
  validFrom: string;
  validUntil: string | null;
  agreedPlanPrice: number | null;
  originalPlanPrice: number | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

type DiscountType =
  | 'PERCENTAGE_TOTAL'
  | 'PERCENTAGE_ROOM'
  | 'FIXED_AMOUNT'
  | 'FREE_PRODUCT'
  | 'COMBINED';

const DISCOUNT_TYPE_OPTIONS: { value: DiscountType; label: string }[] = [
  { value: 'PERCENTAGE_TOTAL', label: '% sobre consumo total' },
  { value: 'PERCENTAGE_ROOM', label: '% sobre habitaciones' },
  { value: 'FIXED_AMOUNT', label: 'Monto fijo (Gs.)' },
  { value: 'FREE_PRODUCT', label: 'Producto/regalo gratis' },
  { value: 'COMBINED', label: 'Combinado (descuento + regalo)' },
];

const getDiscountTypeLabel = (type: DiscountType) =>
  DISCOUNT_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? type;

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('es-PY', { style: 'currency', currency: 'PYG', maximumFractionDigits: 0 }).format(value);

const formatDate = (dateStr: string | null) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('es-PY', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

type FormData = {
  motelId: string;
  discountType: DiscountType;
  discountValue: string;
  benefitSummary: string;
  extraBenefit: string;
  validFrom: string;
  validUntil: string;
  agreedPlanPrice: string;
  originalPlanPrice: string;
  notes: string;
};

const emptyForm: FormData = {
  motelId: '',
  discountType: 'PERCENTAGE_TOTAL',
  discountValue: '30',
  benefitSummary: '',
  extraBenefit: '',
  validFrom: new Date().toISOString().slice(0, 10),
  validUntil: '',
  agreedPlanPrice: '',
  originalPlanPrice: '',
  notes: '',
};

export default function ClubAgreementsPage() {
  const router = useRouter();
  const toast = useToast();
  const formRef = useRef<HTMLDivElement | null>(null);

  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [motels, setMotels] = useState<Motel[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<FormData>(emptyForm);
  const [formDirty, setFormDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // Auth check
  useEffect(() => {
    const checkAccess = async () => {
      try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        if (!data.user || data.user.role !== 'SUPERADMIN') {
          router.push('/admin');
          return;
        }
        fetchAgreements();
        fetchMotels();
      } catch {
        router.push('/admin');
      }
    };
    void checkAccess();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  const fetchAgreements = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/club/agreements');
      if (!res.ok) throw new Error('Error al cargar acuerdos');
      const data = await res.json();
      setAgreements(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Error al cargar acuerdos del club');
    } finally {
      setLoading(false);
    }
  };

  const fetchMotels = async () => {
    try {
      const res = await fetch('/api/admin/motels');
      if (!res.ok) throw new Error('Error al cargar moteles');
      const data = await res.json();
      const list = Array.isArray(data) ? data : Array.isArray(data?.motels) ? data.motels : [];
      setMotels(list);
    } catch {
      toast.error('Error al cargar lista de moteles');
    }
  };

  // Form dirty tracking
  useEffect(() => {
    if (!showForm) {
      setFormDirty(false);
      return;
    }
    const snapshot = JSON.stringify(formData);
    const baseline = editingId ? '' : JSON.stringify(emptyForm);
    setFormDirty(snapshot !== baseline);
  }, [formData, showForm, editingId]);

  const handleOpenCreate = () => {
    setEditingId(null);
    setFormData(emptyForm);
    setShowForm(true);
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  };

  const handleOpenEdit = (agreement: Agreement) => {
    setEditingId(agreement.id);
    setFormData({
      motelId: agreement.motelId,
      discountType: agreement.discountType,
      discountValue: String(agreement.discountValue),
      benefitSummary: agreement.benefitSummary,
      extraBenefit: agreement.extraBenefit ?? '',
      validFrom: agreement.validFrom ? agreement.validFrom.slice(0, 10) : '',
      validUntil: agreement.validUntil ? agreement.validUntil.slice(0, 10) : '',
      agreedPlanPrice: agreement.agreedPlanPrice != null ? String(agreement.agreedPlanPrice) : '',
      originalPlanPrice: agreement.originalPlanPrice != null ? String(agreement.originalPlanPrice) : '',
      notes: agreement.notes ?? '',
    });
    setShowForm(true);
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  };

  const handleCancel = () => {
    if (formDirty) {
      setConfirmAction({
        title: '¿Descartar cambios?',
        message: 'Tenés cambios sin guardar. ¿Estás seguro de que querés salir?',
        onConfirm: () => {
          setShowForm(false);
          setEditingId(null);
          setFormData(emptyForm);
          setConfirmAction(null);
        },
      });
    } else {
      setShowForm(false);
      setEditingId(null);
      setFormData(emptyForm);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.motelId || !formData.benefitSummary.trim()) {
      toast.error('Motel y beneficio son obligatorios');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        motelId: formData.motelId,
        discountType: formData.discountType,
        discountValue: parseFloat(formData.discountValue) || 0,
        benefitSummary: formData.benefitSummary.trim(),
        extraBenefit: formData.extraBenefit.trim() || null,
        validFrom: formData.validFrom || undefined,
        validUntil: formData.validUntil || null,
        agreedPlanPrice: formData.agreedPlanPrice ? parseInt(formData.agreedPlanPrice, 10) : null,
        originalPlanPrice: formData.originalPlanPrice ? parseInt(formData.originalPlanPrice, 10) : null,
        notes: formData.notes.trim() || null,
      };

      const res = await fetch('/api/admin/club/agreements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Error desconocido' }));
        throw new Error(err.error || 'Error al guardar acuerdo');
      }

      toast.success(editingId ? 'Acuerdo actualizado correctamente' : 'Acuerdo creado correctamente');
      setShowForm(false);
      setEditingId(null);
      setFormData(emptyForm);
      setFormDirty(false);
      await fetchAgreements();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Error al guardar acuerdo');
    } finally {
      setSaving(false);
    }
  };

  const activeCount = agreements.filter((a) => a.isActive).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <BadgeCheck className="w-7 h-7 text-emerald-600" />
            Acuerdos Jahatelo Club
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Gestioná los acuerdos de descuento B2B por motel. {activeCount} activo{activeCount !== 1 ? 's' : ''} de {agreements.length}.
          </p>
        </div>
        {!showForm && (
          <button
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-medium shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Nuevo Acuerdo
          </button>
        )}
      </div>

      {/* Formulario */}
      {showForm && (
        <div ref={formRef} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-4">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-slate-900">
              {editingId ? 'Editar Acuerdo' : 'Nuevo Acuerdo'}
            </h3>
            <button onClick={handleCancel} className="text-slate-400 hover:text-slate-600 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          <DirtyBanner visible={formDirty} />

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Fila 1: Motel + Tipo de descuento */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Motel *</label>
                <SearchableSelect
                  value={formData.motelId}
                  onChange={(motelId) => setFormData({ ...formData, motelId })}
                  options={motels.map((m) => ({
                    value: m.id,
                    label: `${m.name} - ${m.city}`,
                    searchText: `${m.name} ${m.city}`,
                  }))}
                  placeholder="Buscá un motel..."
                  required
                  disabled={editingId !== null}
                />
                {editingId && (
                  <p className="text-xs text-slate-500 mt-1">No se puede cambiar el motel al editar</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Tipo de Descuento *</label>
                <select
                  value={formData.discountType}
                  onChange={(e) => setFormData({ ...formData, discountType: e.target.value as DiscountType })}
                  className="w-full border border-slate-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                  required
                >
                  {DISCOUNT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Fila 2: Valor descuento + Benefit Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Valor del Descuento *
                  <span className="text-xs text-slate-400 ml-2">
                    ({formData.discountType.startsWith('PERCENTAGE') ? '%' : 'Gs.'})
                  </span>
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={formData.discountValue}
                  onChange={(e) => setFormData({ ...formData, discountValue: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                  placeholder={formData.discountType.startsWith('PERCENTAGE') ? 'Ej: 30' : 'Ej: 50000'}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Beneficio (texto para UI) *
                </label>
                <input
                  type="text"
                  value={formData.benefitSummary}
                  onChange={(e) => setFormData({ ...formData, benefitSummary: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                  placeholder='Ej: "30% OFF + BEBIDA GRATIS"'
                  required
                />
                <p className="text-xs text-slate-500 mt-1">Texto cacheado que se muestra en la app</p>
              </div>
            </div>

            {/* Extra Benefit */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Beneficio Adicional <span className="text-slate-400">(opcional)</span>
              </label>
              <input
                type="text"
                value={formData.extraBenefit}
                onChange={(e) => setFormData({ ...formData, extraBenefit: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                placeholder="Ej: Bebida de cortesía en recepción"
              />
            </div>

            {/* Fechas de vigencia */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Válido desde *</label>
                <input
                  type="date"
                  value={formData.validFrom}
                  onChange={(e) => setFormData({ ...formData, validFrom: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Válido hasta <span className="text-slate-400">(vacío = indefinido)</span>
                </label>
                <input
                  type="date"
                  value={formData.validUntil}
                  onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                />
              </div>
            </div>

            {/* Precios del plan */}
            <div className="border border-slate-200 rounded-xl p-4 space-y-4">
              <h4 className="text-sm font-semibold text-slate-800">Precios del Plan B2B</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Precio Acordado <span className="text-slate-400">(Gs., opcional)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.agreedPlanPrice}
                    onChange={(e) => setFormData({ ...formData, agreedPlanPrice: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                    placeholder="Ej: 150000"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">
                    Precio Original <span className="text-slate-400">(Gs., opcional)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.originalPlanPrice}
                    onChange={(e) => setFormData({ ...formData, originalPlanPrice: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                    placeholder="Ej: 200000"
                  />
                </div>
              </div>
            </div>

            {/* Notas internas */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Notas Internas <span className="text-slate-400">(opcional)</span>
              </label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                placeholder="Detalles de la negociación, contacto del gerente, etc."
                rows={3}
              />
            </div>

            {/* Botones */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'Guardando...' : editingId ? 'Actualizar Acuerdo' : 'Crear Acuerdo'}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                className="px-6 py-2.5 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tabla de acuerdos */}
      {loading ? (
        <TableSkeleton rows={5} />
      ) : agreements.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
          <BadgeCheck className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-slate-900 mb-2">Sin acuerdos registrados</h3>
          <p className="text-slate-500 mb-4">Creá el primer acuerdo de descuento para un motel.</p>
          {!showForm && (
            <button
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-medium"
            >
              <Plus className="w-4 h-4" />
              Crear Acuerdo
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold text-slate-700">Motel</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-700">Tipo</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-700">Valor</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-700">Beneficio</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-700">Vigencia</th>
                  <th className="text-left px-4 py-3 font-semibold text-slate-700">Plan B2B</th>
                  <th className="text-right px-4 py-3 font-semibold text-slate-700">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {agreements.map((agreement) => (
                  <tr key={agreement.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{agreement.motel.name}</div>
                      <div className="text-xs text-slate-500">{agreement.motel.city}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700">
                        {getDiscountTypeLabel(agreement.discountType)}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      {agreement.discountType.startsWith('PERCENTAGE')
                        ? `${agreement.discountValue}%`
                        : formatCurrency(agreement.discountValue)}
                    </td>
                    <td className="px-4 py-3 max-w-[200px]">
                      <div className="truncate font-medium text-slate-800">{agreement.benefitSummary}</div>
                      {agreement.extraBenefit && (
                        <div className="truncate text-xs text-slate-500 mt-0.5">+ {agreement.extraBenefit}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <div className="text-xs">
                        Desde: {formatDate(agreement.validFrom)}
                      </div>
                      <div className="text-xs">
                        Hasta: {formatDate(agreement.validUntil)}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {agreement.agreedPlanPrice != null ? (
                        <div className="text-xs">
                          <span className="font-medium">{formatCurrency(agreement.agreedPlanPrice)}</span>
                          {agreement.originalPlanPrice != null && (
                            <span className="line-through text-slate-400 ml-1">
                              {formatCurrency(agreement.originalPlanPrice)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleOpenEdit(agreement)}
                          className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                          title="Editar"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de confirmación */}
      {confirmAction && (
        <ConfirmModal
          open={!!confirmAction}
          title={confirmAction.title}
          message={confirmAction.message}
          confirmText="Sí, descartar"
          cancelText="Seguir editando"
          danger
          onConfirm={confirmAction.onConfirm}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </div>
  );
}