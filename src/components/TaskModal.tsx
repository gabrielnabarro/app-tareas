'use client';

import { useState, useEffect } from 'react';
import { CalendarDays, Clock, X, Plus, Trash2 } from 'lucide-react';
import { Category, RecurrenceType, Task } from '@/lib/types';
import { toISODate } from '@/lib/recurrence';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (taskData: Partial<Task>) => Promise<void>;
  onDelete?: (taskId: string) => Promise<void>;
  categories: Category[];
  initialTask?: Task | null;
  defaultDate?: string;
}

const WEEK_DAYS = [
  { id: 1, label: 'L' },
  { id: 2, label: 'M' },
  { id: 3, label: 'X' },
  { id: 4, label: 'J' },
  { id: 5, label: 'V' },
  { id: 6, label: 'S' },
  { id: 7, label: 'D' },
];

export default function TaskModal({
  isOpen,
  onClose,
  onSave,
  onDelete,
  categories,
  initialTask,
  defaultDate,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [dueTime, setDueTime] = useState('');
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>('once');
  const [startDate, setStartDate] = useState(defaultDate || '');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([1, 3, 5]);
  const [dayOfMonth, setDayOfMonth] = useState<number>(1);
  const [intervalDays, setIntervalDays] = useState<number>(3);
  const [customDates, setCustomDates] = useState<string[]>([]);
  const [newCustomDate, setNewCustomDate] = useState(defaultDate || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Calcula "hoy" únicamente en el navegador para evitar el error de prerenderizado en Next.js 16
  useEffect(() => {
    if (isOpen) {
      const todayStr = toISODate(new Date());
      setErrorMsg(null);

      if (initialTask) {
        setTitle(initialTask.title);
        setNotes(initialTask.notes || '');
        setCategoryId(initialTask.category_id || '');
        setDueTime(initialTask.due_time ? initialTask.due_time.slice(0, 5) : '');
        setRecurrenceType(initialTask.recurrence_type);
        setStartDate(initialTask.start_date);
        setDaysOfWeek(initialTask.days_of_week || []);
        setDayOfMonth(initialTask.day_of_month || 1);
        setIntervalDays(initialTask.interval_days || 3);
        setCustomDates(initialTask.custom_dates || []);
        setNewCustomDate(defaultDate || todayStr);
      } else {
        setTitle('');
        setNotes('');
        setCategoryId(categories[0]?.id || '');
        setDueTime('');
        setRecurrenceType('once');
        setStartDate(defaultDate || todayStr);
        setDaysOfWeek([1, 3, 5]);
        setDayOfMonth(new Date().getDate());
        setIntervalDays(3);
        setCustomDates([]);
        setNewCustomDate(defaultDate || todayStr);
      }
    }
  }, [isOpen, initialTask, defaultDate, categories]);

  if (!isOpen) return null;

  const toggleWeekDay = (dayId: number) => {
    setDaysOfWeek((prev) =>
      prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId].sort()
    );
  };

  const addCustomDate = () => {
    if (newCustomDate && !customDates.includes(newCustomDate)) {
      setCustomDates((prev) => [...prev, newCustomDate].sort());
    }
  };

  const removeCustomDate = (dateToRemove: string) => {
    setCustomDates((prev) => prev.filter((d) => d !== dateToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setErrorMsg(null);

    if (!dueTime) {
      setErrorMsg('Seleccioná una hora.');
      return;
    }

    if (recurrenceType !== 'custom' && !startDate) {
      setErrorMsg('Seleccioná una fecha.');
      return;
    }

    if (recurrenceType === 'weekly' && daysOfWeek.length === 0) {
      setErrorMsg('Seleccioná al menos un día de la semana.');
      return;
    }

    // Si eligió "Fechas específicas" pero no apretó "+ Sumar", incluimos la fecha del input
    const effectiveCustomDates =
      recurrenceType === 'custom'
        ? customDates.length > 0
          ? customDates
          : newCustomDate
          ? [newCustomDate]
          : []
        : null;

    if (recurrenceType === 'custom' && (!effectiveCustomDates || effectiveCustomDates.length === 0)) {
      setErrorMsg('Agregá al menos una fecha específica.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        id: initialTask?.id,
        title: title.trim(),
        notes: notes.trim(),
        category_id: categoryId || null,
        due_time: `${dueTime}:00`,
        recurrence_type: recurrenceType,
        start_date: startDate || toISODate(new Date()),
        days_of_week: recurrenceType === 'weekly' ? daysOfWeek : null,
        day_of_month: recurrenceType === 'monthly' ? dayOfMonth : null,
        interval_days: recurrenceType === 'interval' ? intervalDays : null,
        custom_dates: effectiveCustomDates,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo guardar la tarea. Revisá la conexión.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div className="task-modal w-full max-w-lg rounded-t-[28px] sm:rounded-3xl bg-white dark:bg-zinc-950 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-zinc-200/70 dark:border-zinc-800/70">
          <h2 id="task-modal-title" className="task-modal-title text-3xl font-bold text-zinc-900 dark:text-zinc-100">
            {initialTask ? 'Editar tarea' : 'Nueva tarea'}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {errorMsg && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}
          <div>
            <input
              type="text"
              required
              placeholder="¿Qué tenés que hacer?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="task-title-input w-full rounded-xl px-4 py-3 text-base placeholder:text-zinc-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="task-field-label block text-sm font-semibold mb-2">Lista</label>
            <div className="flex gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCategoryId('')}
                className={`category-choice shrink-0 px-5 py-3 rounded-full text-sm font-bold ${
                  !categoryId ? 'active' : ''
                }`}
              >
                General
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  className={`category-choice shrink-0 px-5 py-3 rounded-full text-sm font-bold ${
                    categoryId === cat.id ? 'active' : ''
                  }`}
                  style={categoryId === cat.id ? { backgroundColor: cat.color } : undefined}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className={`grid grid-cols-1 gap-3 ${recurrenceType !== 'custom' ? 'sm:grid-cols-2' : ''}`}>
            <div className="order-2 sm:order-2">
              <label className="task-field-label block text-sm font-semibold mb-2">Hora</label>
              <div className="relative">
                <input
                  type="time"
                  required
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                  className="task-native-control block h-11 w-full min-w-0 max-w-full rounded-xl bg-zinc-100 dark:bg-zinc-800 px-3 pr-10 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <Clock className="pointer-events-none absolute right-3 top-1/2 w-4 h-4 -translate-y-1/2 text-zinc-500 dark:text-zinc-300" />
              </div>
            </div>

            {recurrenceType !== 'custom' && (
              <div className="order-1 sm:order-1">
                <label className="task-field-label block text-sm font-semibold mb-2">
                  {recurrenceType === 'once' ? 'Fecha' : 'Fecha de inicio'}
                </label>
                <div className="relative">
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="task-native-control block h-11 w-full min-w-0 max-w-full rounded-xl bg-zinc-100 dark:bg-zinc-800 px-3 pr-10 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <CalendarDays className="pointer-events-none absolute right-3 top-1/2 w-4 h-4 -translate-y-1/2 text-zinc-500 dark:text-zinc-300" />
                </div>
              </div>
            )}
          </div>

          {/* Frecuencia */}
          <div>
            <label className="task-field-label block text-sm font-semibold mb-2">Frecuencia</label>
            <select
              value={recurrenceType}
              onChange={(e) => setRecurrenceType(e.target.value as RecurrenceType)}
              className="w-full rounded-xl bg-zinc-100 dark:bg-zinc-800 px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="once">Una sola vez</option>
              <option value="weekly">Semanal (elegir días)</option>
              <option value="monthly">Mensual (día fijo del mes)</option>
              <option value="interval">Cada N días</option>
              <option value="custom">Fechas específicas (sin frecuencia)</option>
            </select>
          </div>

          {recurrenceType === 'weekly' && (
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-2">Repetir los días:</label>
              <div className="flex justify-between gap-1.5">
                {WEEK_DAYS.map((day) => {
                  const active = daysOfWeek.includes(day.id);
                  return (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => toggleWeekDay(day.id)}
                      className={`flex-1 py-2 rounded-xl text-sm font-semibold transition ${
                        active
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {recurrenceType === 'monthly' && (
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Día del mes (1–31)</label>
              <input
                type="number"
                min={1}
                max={31}
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(Number(e.target.value))}
                className="w-full rounded-xl bg-zinc-100 dark:bg-zinc-800 px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          {recurrenceType === 'interval' && (
            <div>
              <label className="block text-xs font-medium text-zinc-500 mb-1">Repetir cada cuántos días</label>
              <input
                type="number"
                min={1}
                value={intervalDays}
                onChange={(e) => setIntervalDays(Number(e.target.value))}
                className="w-full rounded-xl bg-zinc-100 dark:bg-zinc-800 px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}

          {recurrenceType === 'custom' && (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-500">Agregar fechas puntuales</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="date"
                    required
                    value={newCustomDate}
                    onChange={(e) => setNewCustomDate(e.target.value)}
                    className="task-native-control block h-11 w-full min-w-0 max-w-full rounded-xl bg-zinc-100 dark:bg-zinc-800 px-3 pr-10 text-sm text-zinc-900 dark:text-zinc-100"
                  />
                  <CalendarDays className="pointer-events-none absolute right-3 top-1/2 w-4 h-4 -translate-y-1/2 text-zinc-500 dark:text-zinc-300" />
                </div>
                <button
                  type="button"
                  onClick={addCustomDate}
                  className="px-3 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1 text-sm font-medium"
                >
                  <Plus className="w-4 h-4" /> Sumar
                </button>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {customDates.map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-medium"
                  >
                    {d}
                    <button type="button" onClick={() => removeCustomDate(d)}>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="task-field-label block text-sm font-semibold mb-2">Notas</label>
            <textarea
              rows={2}
              placeholder="Detalles adicionales..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl bg-zinc-100 dark:bg-zinc-800 px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
          </div>

          {/* Footer Buttons */}
          <div className="task-modal-footer flex items-center justify-between pt-2">
            {initialTask && onDelete ? (
              <button
                type="button"
                onClick={async () => {
                  setErrorMsg(null);
                  try {
                    await onDelete(initialTask.id);
                    onClose();
                  } catch (err) {
                    setErrorMsg(
                      err instanceof Error ? err.message : 'No se pudo eliminar la tarea.'
                    );
                  }
                }}
                className="flex items-center gap-1.5 text-sm font-medium text-red-600 hover:text-red-700 px-3 py-2 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <Trash2 className="w-4 h-4" /> Eliminar
              </button>
            ) : (
              <div />
            )}

            <div className="task-modal-actions flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="task-save-button px-5 py-3 rounded-xl text-sm font-bold disabled:opacity-50"
              >
                {saving ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}