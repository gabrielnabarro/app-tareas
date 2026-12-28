'use client';

import { Calendar, Check, Clock, Repeat, Trash2 } from 'lucide-react';
import { Category, Task } from '@/lib/types';
import { toISODate } from '@/lib/recurrence';

interface AllTasksListProps {
  tasks: Task[];
  categories: Category[];
  completionsSet: Set<string>;
  onToggleComplete: (taskId: string, dateStr: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (taskId: string) => void;
}

const RECURRENCE_LABELS: Record<Task['recurrence_type'], string> = {
  once: 'Una vez',
  weekly: 'Semanal',
  monthly: 'Mensual',
  interval: 'Por intervalo',
  custom: 'Fechas específicas',
};

function formatDateAR(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

export default function AllTasksList({
  tasks,
  categories,
  completionsSet,
  onToggleComplete,
  onEditTask,
  onDeleteTask,
}: AllTasksListProps) {
  const todayStr = toISODate(new Date());
  const getCategory = (id: string | null) => categories.find((c) => c.id === id);

  // Filtra tareas pendientes: oculta las de tipo "once" que ya fueron completadas en su fecha
  const pendingTasks = tasks
    .filter((task) => {
      if (task.recurrence_type === 'once') {
        return !completionsSet.has(`${task.id}_${task.start_date}`);
      }
      return !completionsSet.has(`${task.id}_${todayStr}`);
    })
    .sort((a, b) => {
      const dateCmp = (a.start_date || '9999-99-99').localeCompare(b.start_date || '9999-99-99');
      if (dateCmp !== 0) return dateCmp;
      return (a.due_time || '99:99').localeCompare(b.due_time || '99:99');
    });

  if (pendingTasks.length === 0) {
    return (
      <div className="text-center py-16 bg-white dark:bg-[#11182f] rounded-2xl border border-dashed border-zinc-300 dark:border-[#28324a]">
        <p className="text-sm text-zinc-500">No hay tareas pendientes</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {pendingTasks.map((task) => {
        const cat = getCategory(task.category_id);
        const targetDateStr = task.recurrence_type === 'once' ? task.start_date : todayStr;
        const completed = completionsSet.has(`${task.id}_${targetDateStr}`);

        return (
          <div
            key={task.id}
            className="flex items-start gap-3 p-3.5 rounded-2xl bg-white dark:bg-[#11182f] border border-zinc-200 dark:border-[#28324a] shadow-xs hover:border-indigo-400/60 transition"
          >
            <button
              onClick={() => onToggleComplete(task.id, targetDateStr)}
              className={`mt-0.5 flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition ${
                completed ? 'border-transparent text-white' : 'hover:scale-105'
              }`}
              style={{
                borderColor: completed ? 'transparent' : cat?.color || '#007AFF',
                backgroundColor: completed ? cat?.color || '#007AFF' : 'transparent',
              }}
              title="Marcar como completada"
            >
              {completed && <Check className="w-3 h-3 stroke-[3]" />}
            </button>

            <div className="flex-1 min-w-0 cursor-pointer" onClick={() => onEditTask(task)}>
              <p className="text-sm font-medium leading-snug break-words text-zinc-900 dark:text-zinc-100">
                {task.title}
              </p>

              {task.notes && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2">
                  {task.notes}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2">
                {task.recurrence_type === 'once' && task.start_date ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
                    <Calendar className="w-3 h-3" /> {formatDateAR(task.start_date)}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
                    <Repeat className="w-3 h-3" /> {RECURRENCE_LABELS[task.recurrence_type]}
                  </span>
                )}

                {task.due_time && (
                  <span className="inline-flex items-center gap-0.5 text-[11px] text-zinc-500">
                    <Clock className="w-3 h-3" /> {task.due_time.slice(0, 5)}
                  </span>
                )}

                {cat && (
                  <span
                    className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md"
                    style={{ backgroundColor: `${cat.color}18`, color: cat.color }}
                  >
                    {cat.name}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteTask(task.id);
              }}
              aria-label="Eliminar tarea"
              title="Eliminar tarea"
              className="flex-shrink-0 p-1 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
