'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Category, Task, TaskCompletion } from '@/lib/types';
import WeeklyGrid from '@/components/WeeklyGrid';
import TaskModal from '@/components/TaskModal';

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
}

export default function HomePage() {
const [currentMonday, setCurrentMonday] = useState<Date | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [completions, setCompletions] = useState<TaskCompletion[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultModalDate, setDefaultModalDate] = useState<string | undefined>(undefined);

  // Calcula la fecha recién en el navegador del usuario
  useEffect(() => {
    setCurrentMonday(getMonday(new Date()));
  }, []);

  const weekDays = useMemo(() => {
    if (!currentMonday) return [];
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(currentMonday);
      d.setDate(currentMonday.getDate() + i);
      return d;
    });
  }, [currentMonday]);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [catRes, taskRes, compRes] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('tasks').select('*').eq('is_archived', false),
      supabase.from('task_completions').select('*'),
    ]);

    if (catRes.data) setCategories(catRes.data as Category[]);
    if (taskRes.data) setTasks(taskRes.data as Task[]);
    if (compRes.data) setCompletions(compRes.data as TaskCompletion[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const completionsSet = useMemo(() => {
    const set = new Set<string>();
    completions.forEach((c) => set.add(`${c.task_id}_${c.completed_date}`));
    return set;
  }, [completions]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchesCat = selectedCategory === 'all' || t.category_id === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        (t.notes && t.notes.toLowerCase().includes(q));
      return matchesCat && matchesSearch;
    });
  }, [tasks, selectedCategory, searchQuery]);

  const handleToggleComplete = async (taskId: string, dateStr: string) => {
    const key = `${taskId}_${dateStr}`;
    const alreadyDone = completionsSet.has(key);

    if (alreadyDone) {
      await supabase
        .from('task_completions')
        .delete()
        .eq('task_id', taskId)
        .eq('completed_date', dateStr);
    } else {
      await supabase.from('task_completions').insert({
        task_id: taskId,
        completed_date: dateStr,
      });
    }
    await loadData();
  };

  const handleSaveTask = async (taskData: Partial<Task>) => {
    if (taskData.id) {
      const { id, ...rest } = taskData;
      await supabase.from('tasks').update(rest).eq('id', id);
    } else {
      await supabase.from('tasks').insert(taskData);
    }
    await loadData();
  };

  const handleDeleteTask = async (taskId: string) => {
    await supabase.from('tasks').delete().eq('id', taskId);
    await loadData();
  };

  const shiftWeek = (offsetDays: number) => {
    if (!currentMonday) return;
    const next = new Date(currentMonday);
    next.setDate(next.getDate() + offsetDays);
    setCurrentMonday(next);
  };

  const monthTitle = currentMonday
    ? currentMonday.toLocaleDateString('es-AR', {
        month: 'long',
        year: 'numeric',
      })
    : '';

  return (
    <main className="min-h-screen bg-zinc-100/70 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header superior */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Mi Agenda</h1>
            <p className="text-sm text-zinc-500 capitalize">{monthTitle}</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => shiftWeek(-7)}
              className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={() => setCurrentMonday(getMonday(new Date()))}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-sm font-medium hover:bg-zinc-50"
            >
              Hoy
            </button>
            <button
              onClick={() => shiftWeek(7)}
              className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              onClick={() => {
                setEditingTask(null);
                setDefaultModalDate(undefined);
                setIsModalOpen(true);
              }}
              className="ml-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Nueva
            </button>
          </div>
        </header>

        {/* Buscador general */}
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar tarea o nota..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filtros por categoría */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
              selectedCategory === 'all'
                ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800'
            }`}
          >
            Todas
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition border ${
                selectedCategory === cat.id
                  ? 'text-white border-transparent'
                  : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-800'
              }`}
              style={
                selectedCategory === cat.id ? { backgroundColor: cat.color } : undefined
              }
            >
              {cat.name}
            </button>
          ))}
        </div>

  {/* Grilla Semanal Responsive */}
        {loading || !currentMonday || weekDays.length === 0 ? (
          <div className="text-center py-20 text-sm text-zinc-500">Cargando agenda...</div>
        ) : (
          <WeeklyGrid
            weekDays={weekDays}
            tasks={filteredTasks}
            categories={categories}
            completionsSet={completionsSet}
            onToggleComplete={handleToggleComplete}
            onEditTask={(task) => {
              setEditingTask(task);
              setIsModalOpen(true);
            }}
            onNewTaskOnDate={(dateStr) => {
              setEditingTask(null);
              setDefaultModalDate(dateStr);
              setIsModalOpen(true);
            }}
          />
        )}
      </div>

      {/* Modal de Tarea */}
      <TaskModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
        categories={categories}
        initialTask={editingTask}
        defaultDate={defaultModalDate}
      />
    </main>
  );
}