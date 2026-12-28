'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { ChevronLeft, ChevronRight, LogOut, Moon, Plus, RefreshCw, Search, Settings, Sun, X } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { Category, Task, TaskCompletion } from '@/lib/types';
import WeeklyGrid from '@/components/WeeklyGrid';
import AllTasksList from '@/components/AllTasksList';
import TaskModal from '@/components/TaskModal';
import PushNotificationButton from '@/components/PushNotificationButton';
import AuthScreen from '@/components/AuthScreen';
import CategorySettingsModal from '@/components/CategorySettingsModal';

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
}

export default function HomePage() {
const [currentMonday, setCurrentMonday] = useState<Date | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [completions, setCompletions] = useState<TaskCompletion[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'week' | 'all_pending'>('week');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultModalDate, setDefaultModalDate] = useState<string | undefined>(undefined);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Calcula la fecha recién en el navegador del usuario
  useEffect(() => {
    setCurrentMonday(getMonday(new Date()));
  }, []);

  useEffect(() => {
    let cancelled = false;

    supabase.auth.getSession().then(({ data }) => {
      if (!cancelled) {
        setUser(data.session?.user ?? null);
        setAuthLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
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
    if (!user) return;
    setLoading(true);
    setErrorMsg(null);

    await supabase.rpc('claim_legacy_data');

    const [catRes, taskRes, compRes] = await Promise.all([
      supabase.from('categories').select('*').eq('user_id', user.id).order('sort_order'),
      supabase.from('tasks').select('*').eq('user_id', user.id).eq('is_archived', false),
      supabase.from('task_completions').select('*').eq('user_id', user.id),
    ]);

    const firstError = catRes.error || taskRes.error || compRes.error;
    if (firstError) {
      console.error('Error cargando datos de Supabase:', firstError);
      setErrorMsg(`Error al cargar datos: ${firstError.message}`);
    }

    if (catRes.data) setCategories(catRes.data as Category[]);
    if (taskRes.data) setTasks(taskRes.data as Task[]);
    if (compRes.data) setCompletions(compRes.data as TaskCompletion[]);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (user) {
      void loadData();
    }
  }, [loadData, user]);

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

    const { error } = alreadyDone
      ? await supabase
          .from('task_completions')
          .delete()
          .eq('task_id', taskId)
          .eq('completed_date', dateStr)
      : await supabase.from('task_completions').insert({
          task_id: taskId,
          completed_date: dateStr,
          user_id: user?.id,
        });

    if (error) {
      console.error('Error actualizando completado:', error);
      setErrorMsg(`No se pudo actualizar la tarea: ${error.message}`);
      return;
    }

    if (!alreadyDone && 'serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then((registration) => {
          registration.active?.postMessage({
            type: 'closeTaskNotification',
            taskId,
          });
        })
        .catch(() => {});
    }

    await loadData();
  };

  const handleSaveTask = async (taskData: Partial<Task>) => {
    const { id, ...rest } = taskData;
    const { error } = id
      ? await supabase.from('tasks').update(rest).eq('id', id)
      : await supabase.from('tasks').insert({
          ...rest,
          is_archived: false,
          user_id: user?.id,
        });

    if (error) {
      console.error('Error guardando tarea en Supabase:', error);
      throw new Error(error.message);
    }
    await loadData();
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!window.confirm('¿Querés eliminar esta tarea? Esta acción no se puede deshacer.')) {
      return false;
    }
    const { error } = await supabase.from('tasks').delete().eq('id', taskId);
    if (error) {
      console.error('Error eliminando tarea:', error);
      setErrorMsg(`Error al eliminar tarea: ${error.message}`);
      throw new Error(error.message);
    }
    await loadData();
    return true;
  };

  const shiftWeek = (offsetDays: number) => {
    if (!currentMonday) return;
    const next = new Date(currentMonday);
    next.setDate(next.getDate() + offsetDays);
    setCurrentMonday(next);
  };

  const monthTitle = currentMonday
    ? `${currentMonday
        .toLocaleDateString('es-AR', { month: 'short' })
        .replace('.', '')} - ${currentMonday.getFullYear()}`
    : '';

  const avatarUrl =
    (user?.user_metadata?.avatar_url as string | undefined) ||
    (user?.user_metadata?.picture as string | undefined) ||
    null;
  const displayName =
    (user?.user_metadata?.full_name as string | undefined) ||
    (user?.user_metadata?.name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Usuario';
  const toggleTheme = () => {
    const root = document.documentElement;
    const isDark = root.classList.toggle('dark');
    localStorage.setItem('mi_agenda_theme', isDark ? 'dark' : 'light');
  };
  const handleLogout = () => {
    if (window.confirm('¿Querés cerrar tu sesión en Mi Agenda?')) {
      void supabase.auth.signOut();
    }
  };
  const handleCategoriesChanged = async () => {
    setSelectedCategory('all');
    await loadData();
  };

  if (authLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-zinc-100 dark:bg-zinc-950">
        <p className="text-sm text-zinc-500">Cargando...</p>
      </main>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const filters = (
    <div className="space-y-3.5">
            <div className="segmented-filter w-full sm:w-auto inline-flex rounded-[20px] p-1.5">
              <button
                onClick={() => setDateFilter('week')}
                className={`flex-1 sm:flex-none px-4 py-2.5 rounded-[15px] text-sm font-semibold transition ${
                  dateFilter === 'week'
                    ? 'segment-active'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                Semana
              </button>
              <button
                onClick={() => setDateFilter('all_pending')}
                className={`flex-1 sm:flex-none px-4 py-2.5 rounded-[15px] text-sm font-semibold transition ${
                  dateFilter === 'all_pending'
                    ? 'segment-active'
                    : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                Todas las pendientes
              </button>
            </div>
        {/* Buscador general */}
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar tarea o nota..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="agenda-search w-full rounded-[15px] pl-10 pr-10 py-3 text-sm focus:outline-none"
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
        <div className="category-strip flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`category-pill h-11 px-4 rounded-full font-bold whitespace-nowrap ${
              selectedCategory === 'all' ? 'selected' : ''
            }`}
          >
            Todas
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`category-pill h-11 px-4 rounded-full font-bold whitespace-nowrap ${
                selectedCategory === cat.id ? 'selected' : ''
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
    </div>
  );

  return (
    <main className="agenda-shell min-h-screen text-zinc-900 dark:text-zinc-100 px-4 py-5 md:p-6 pb-24">
      <div className="max-w-7xl mx-auto space-y-4 md:space-y-5">
        {/* Header superior */}
        <header className="agenda-header flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start justify-between gap-3 w-full sm:w-auto">
            <div className="flex items-start gap-3">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt=""
                  className="profile-avatar w-11 h-11 rounded-full object-cover shadow-sm"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="profile-avatar w-11 h-11 rounded-full bg-gradient-to-br from-indigo-500 to-violet-700 text-white flex items-center justify-center text-sm font-bold shadow-sm">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <p className="profile-name text-sm font-semibold leading-tight mt-0.5">
                  {displayName}
                </p>
                <h1 className="agenda-title mt-4 md:mt-2 font-extrabold">
                  <span className="text-[34px] tracking-tight dark:hidden">Mi agenda</span>
                  <span className="hidden text-base dark:inline">Tareas</span>
                </h1>
                <p className="month-title text-sm mt-1 capitalize">{monthTitle}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PushNotificationButton />
            <div className="header-actions inline-flex items-center gap-0.5 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                aria-label="Configuración"
                title="Configuración"
                className="header-button inline-flex items-center justify-center w-11 h-11 rounded-[14px] text-zinc-600 dark:text-zinc-300"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Cambiar tema"
                title="Cambiar tema"
                className="header-button inline-flex items-center justify-center w-11 h-11 rounded-[14px] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Sun className="w-4 h-4 dark:hidden" />
                <Moon className="hidden w-4 h-4 dark:block" />
              </button>
              <button
                data-action="sync"
                onClick={loadData}
                disabled={loading}
                aria-label="Refrescar agenda"
                title="Sincronizar"
                className="header-button inline-flex items-center justify-center w-11 h-11 rounded-[14px] text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                data-action="logout"
                onClick={handleLogout}
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
                className="header-button inline-flex items-center justify-center w-11 h-11 rounded-[14px]"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
            {dateFilter === 'week' && (
              <div className="week-navigation w-full sm:w-auto flex items-center justify-end gap-3">
                <button
                  onClick={() => shiftWeek(-7)}
                  aria-label="Semana anterior"
                  title="Semana anterior"
                  className="week-arrow p-2"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setCurrentMonday(getMonday(new Date()))}
                  className="week-today px-4 py-2 text-sm font-bold"
                >
                  Hoy
                </button>
                <button
                  onClick={() => shiftWeek(7)}
                  aria-label="Semana siguiente"
                  title="Semana siguiente"
                  className="week-arrow p-2"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Error de Supabase */}
        {errorMsg && (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            <span>{errorMsg}</span>
            <button
              onClick={() => setErrorMsg(null)}
              className="text-red-500 hover:text-red-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Grilla Semanal o Todas las Pendientes */}
        {(dateFilter === 'all_pending' || loading || !currentMonday) && filters}
        {loading || !currentMonday || weekDays.length === 0 ? (
          <div className="text-center py-20 text-sm text-zinc-500">Cargando agenda...</div>
        ) : dateFilter === 'all_pending' ? (
          <AllTasksList
            tasks={filteredTasks}
            categories={categories}
            completionsSet={completionsSet}
            onToggleComplete={handleToggleComplete}
            onEditTask={(task) => {
              setEditingTask(task);
              setIsModalOpen(true);
            }}
            onDeleteTask={(taskId) => {
              void handleDeleteTask(taskId).catch(() => {});
            }}
          />
        ) : (
          <WeeklyGrid
            filters={filters}
            weekDays={weekDays}
            tasks={filteredTasks}
            categories={categories}
            completionsSet={completionsSet}
            onToggleComplete={handleToggleComplete}
            onPreviousWeek={() => shiftWeek(-7)}
            onNextWeek={() => shiftWeek(7)}
            onEditTask={(task) => {
              setEditingTask(task);
              setIsModalOpen(true);
            }}
            onDeleteTask={(taskId) => {
              void handleDeleteTask(taskId).catch(() => {});
            }}
            onNewTaskOnDate={(dateStr) => {
              setEditingTask(null);
              setDefaultModalDate(dateStr);
              setIsModalOpen(true);
            }}
          />
        )}
      </div>

      {/* Botón flotante + Nueva tarea */}
      <button
        onClick={() => {
          setEditingTask(null);
          setDefaultModalDate(undefined);
          setIsModalOpen(true);
        }}
        aria-label="Nueva tarea"
        className="floating-add fixed bottom-6 right-6 z-40 w-14 h-14 rounded-2xl text-white shadow-lg active:scale-95 transition flex items-center justify-center"
      >
        <Plus className="w-7 h-7" />
      </button>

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

      <CategorySettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        categories={categories}
        userId={user.id}
        onChanged={handleCategoriesChanged}
      />
    </main>
  );
}