'use client';

import { useEffect, useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Category } from '@/lib/types';

interface CategorySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
  userId: string;
  onChanged: () => Promise<void>;
}

const COLORS = ['#6258EE', '#007AFF', '#34C759', '#FF9500', '#FF3B30', '#AF52DE', '#A58D5A'];

export default function CategorySettingsModal({
  isOpen,
  onClose,
  categories,
  userId,
  onChanged,
}: CategorySettingsModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setEditingId(null);
      setName('');
      setColor(COLORS[0]);
      setErrorMsg(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setColor(COLORS[0]);
  };

  const startEdit = (category: Category) => {
    setEditingId(category.id);
    setName(category.name);
    setColor(category.color);
  };

  const saveCategory = async () => {
    const trimmedName = name.trim();
    if (!trimmedName) return;

    setSaving(true);
    setErrorMsg(null);

    const result = editingId
      ? await supabase
          .from('categories')
          .update({ name: trimmedName, color })
          .eq('id', editingId)
          .eq('user_id', userId)
      : await supabase.from('categories').insert({
          name: trimmedName,
          color,
          icon: 'tag',
          sort_order: categories.length + 1,
          user_id: userId,
        });

    if (result.error) {
      setErrorMsg(result.error.message);
    } else {
      resetForm();
      await onChanged();
    }
    setSaving(false);
  };

  const deleteCategory = async (category: Category) => {
    if (!window.confirm(`¿Querés eliminar la categoría "${category.name}"?`)) return;

    setSaving(true);
    setErrorMsg(null);

    await supabase
      .from('tasks')
      .update({ category_id: null })
      .eq('category_id', category.id)
      .eq('user_id', userId);

    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', category.id)
      .eq('user_id', userId);

    if (error) {
      setErrorMsg(error.message);
    } else {
      resetForm();
      await onChanged();
    }
    setSaving(false);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-settings-title"
    >
      <div className="task-modal w-full max-w-lg rounded-t-[28px] sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-5 border-b border-zinc-200/70 dark:border-zinc-800/70">
          <h2 id="category-settings-title" className="task-modal-title text-3xl font-bold">
            Categorías
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Cerrar configuración"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {errorMsg && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="space-y-3">
            <label className="task-field-label block text-sm font-semibold">
              {editingId ? 'Editar categoría' : 'Nueva categoría'}
            </label>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nombre de la categoría"
              className="task-title-input w-full h-[52px] rounded-xl px-4 text-sm focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2">
              {COLORS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setColor(option)}
                  aria-label={`Usar color ${option}`}
                  className="w-9 h-9 rounded-full border-2 border-transparent flex items-center justify-center"
                  style={{
                    backgroundColor: option,
                    boxShadow: color === option ? `0 0 0 3px ${option}55` : undefined,
                  }}
                >
                  {color === option && <Check className="w-4 h-4 text-white stroke-[3]" />}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 h-12 rounded-xl text-sm font-semibold bg-zinc-100 dark:bg-zinc-800"
                >
                  Cancelar
                </button>
              )}
              <button
                type="button"
                onClick={() => void saveCategory()}
                disabled={saving || !name.trim()}
                className="task-save-button flex-1 h-12 px-5 rounded-xl text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {editingId ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Agregar categoría'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {categories.map((category) => (
              <div
                key={category.id}
                className="flex items-center gap-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 px-3 py-2.5"
              >
                <span
                  className="w-3.5 h-3.5 rounded-full shrink-0"
                  style={{ backgroundColor: category.color }}
                />
                <span className="flex-1 font-semibold">{category.name}</span>
                <button
                  type="button"
                  onClick={() => startEdit(category)}
                  className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  aria-label={`Editar ${category.name}`}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void deleteCategory(category)}
                  disabled={saving}
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                  aria-label={`Eliminar ${category.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
