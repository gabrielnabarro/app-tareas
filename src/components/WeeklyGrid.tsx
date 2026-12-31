'use client';

import { useState, useRef, type ReactNode, useEffect } from 'react';
import { Check, Clock, Trash2 } from 'lucide-react';
import { Category, Task } from '@/lib/types';
import { occursOnDate, toISODate } from '@/lib/recurrence';

interface WeeklyGridProps {
  filters: ReactNode;
  weekDays: Date[];
  tasks: Task[];
  categories: Category[];
  completionsSet: Set<string>; // formato "taskId_YYYY-MM-DD"
  onToggleComplete: (taskId: string, dateStr: string) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (taskId: string) => void;
  onNewTaskOnDate: (dateStr: string, title?: string) => void;
  onPreviousWeek: () => void;
  onNextWeek: () => void;
}

const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function InlineTaskRow({
  dateStr,
  onStart,
  autoFocus = false,
}: {
  dateStr: string;
  onStart: (dateStr: string, title: string) => void;
  autoFocus?: boolean;
}) {
  const [title, setTitle] = useState('');
  const submittedRef = useRef(false);

  const submit = () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle || submittedRef.current) return;
    submittedRef.current = true;
    onStart(dateStr, trimmedTitle);
  };

  return (
    <div
      className="mt-2 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-white/60 dark:bg-zinc-900/40"
    >
      <input
        type="text"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onFocus={(event) => event.currentTarget.select()}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            submit();
          }
        }}
        onBlur={submit}
        autoFocus={autoFocus}
        placeholder="Escribí el nombre de la tarea..."
        aria-label={`Nueva tarea para ${dateStr}`}
        className="w-full rounded-xl bg-transparent px-3 py-3 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none"
      />
    </div>
  );
}

export default function WeeklyGrid({
  filters,
  weekDays,
  tasks,
  categories,
  completionsSet,
  onToggleComplete,
  onEditTask,
  onDeleteTask,
  onNewTaskOnDate,
  onPreviousWeek,
  onNextWeek,
}: WeeklyGridProps) {
  const [todayStr, setTodayStr] = useState('');
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [touchStartY, setTouchStartY] = useState<number | null>(null);
  const [selectedMobileDay, setSelectedMobileDay] = useState(() =>
    weekDays.length > 0 ? toISODate(weekDays[0]) : ''
  );

  // Calcula "hoy" únicamente en el navegador para evitar el error de Next.js 16
  useEffect(() => {
    const today = toISODate(new Date());
    setTodayStr(today);
    if (weekDays.some((d) => toISODate(d) === today)) {
      setSelectedMobileDay(today);
    }
  }, [weekDays]);

  const getCategory = (id: string | null) => categories.find((c) => c.id === id);

  const renderTaskCard = (task: Task, dateStr: string) => {
    const completed = completionsSet.has(`${task.id}_${dateStr}`);
    const cat = getCategory(task.category_id);

    return (
      <div
        key={`${task.id}-${dateStr}`}
        className={`group task-card-row flex items-start gap-1.5 lg:gap-1.5 p-2 rounded-xl border transition ${
          completed
            ? 'task-card done'
            : 'task-card'
        }`}
      >
        <button
          onClick={() => onToggleComplete(task.id, dateStr)}
          className={`task-check flex-shrink-0 w-8 h-8 lg:w-8 lg:h-8 rounded-full border-2 flex items-center justify-center transition ${
            completed ? 'border-transparent text-white' : 'hover:scale-105'
          }`}
          style={{
            borderColor: completed ? 'transparent' : cat?.color || '#007AFF',
            backgroundColor: completed ? cat?.color || '#007AFF' : 'transparent',
          }}
        >
          {completed && <Check className="w-4 h-4 stroke-[3]" />}
        </button>

        <div className="flex-1 min-w-0 cursor-pointer" onClick={() => onEditTask(task)}>
          <p
            className={`task-name font-bold leading-[1.15] text-[12px] lg:text-[12px] break-words ${
              completed ? 'line-through text-zinc-400' : 'text-zinc-900 dark:text-zinc-100'
            }`}
          >
            {task.title}
          </p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
            {task.due_time && (
              <span className="inline-flex items-center gap-0.5 task-meta text-[11px] lg:text-[11px]">
                <Clock className="w-3 h-3" /> {task.due_time.slice(0, 5)}
              </span>
            )}
            {cat && (
              <span
                className="task-category text-[11px] lg:text-[11px] font-bold px-1 py-0.5 rounded-md"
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
          className="delete-button flex-shrink-0 w-7 h-7 lg:w-7 lg:h-7 flex items-center justify-center rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    );
  };

  // Día seleccionado en Mobile
  const activeMobileDate =
    weekDays.find((d) => toISODate(d) === selectedMobileDay) || weekDays[0];
  const activeMobileDateStr = activeMobileDate ? toISODate(activeMobileDate) : '';
  const mobileTasks = activeMobileDate
    ? tasks
        .filter((t) => occursOnDate(t, activeMobileDate))
        .sort((a, b) => (a.due_time || '99:99').localeCompare(b.due_time || '99:99'))
    : [];

  const doneCount = mobileTasks.filter((t) =>
    completionsSet.has(`${t.id}_${activeMobileDateStr}`)
  ).length;

  return (
    <>
      {/* VISTA MOBILE (< 768px) */}
      <div
        className="md:hidden"
        onTouchStart={(event) => {
          const touch = event.touches[0];
          setTouchStartX(touch.clientX);
          setTouchStartY(touch.clientY);
        }}
        onTouchEnd={(event) => {
          if (touchStartX === null || touchStartY === null) return;
          const touch = event.changedTouches[0];
          const deltaX = touch.clientX - touchStartX;
          const deltaY = touch.clientY - touchStartY;

          if (Math.abs(deltaX) > 55 && Math.abs(deltaX) > Math.abs(deltaY)) {
            if (deltaX < 0) onNextWeek();
            else onPreviousWeek();
          }
          setTouchStartX(null);
          setTouchStartY(null);
        }}
      >
        {/* Tira de días tipo iOS */}
        <div className="week-strip grid grid-cols-7 gap-1 p-1.5 rounded-[22px]">
          {weekDays.map((day) => {
            const dStr = toISODate(day);
            const isToday = todayStr !== '' && dStr === todayStr;
            const isSelected = dStr === activeMobileDateStr;
            const hasTasks = tasks.some((t) => occursOnDate(t, day));

            return (
              <button
                key={dStr}
                onClick={() => setSelectedMobileDay(dStr)}
                className={`flex flex-col items-center py-2 rounded-xl transition ${
                  isSelected
                    ? 'day-active'
                    : isToday
                    ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400'
                    : ''
                }`}
              >
                <span className="text-[10px] font-medium uppercase">{DAY_NAMES[day.getDay()]}</span>
                <span className="text-sm font-bold mt-0.5">{day.getDate()}</span>
                <span
                  className={`w-1 h-1 rounded-full mt-1 ${
                    hasTasks ? (isSelected ? 'bg-white' : 'bg-blue-500') : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>

      </div>

      <div className="my-3.5">{filters}</div>

      {/* Lista de tareas del día seleccionado */}
      <div className="md:hidden">
        {mobileTasks.length > 0 && (
          <div className="mb-3">
            <div className="flex justify-between gap-2 mb-2">
              <b>{activeMobileDate.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric' })}</b>
              <span className="muted">{doneCount} de {mobileTasks.length} hechas</span>
            </div>
            <div className="progress-track h-1.5 rounded-full overflow-hidden">
              <div className="progress-fill h-full" style={{ width: `${(doneCount / mobileTasks.length) * 100}%` }} />
            </div>
          </div>
        )}
        <div className="space-y-2.5">
          {mobileTasks.length === 0 && (
            <p className="text-center py-3 text-sm text-zinc-500">Sin tareas para este día</p>
          )}
          {mobileTasks.map((t) => renderTaskCard(t, activeMobileDateStr))}
          <InlineTaskRow
            dateStr={activeMobileDateStr}
            autoFocus
            onStart={(dateStr, title) => onNewTaskOnDate(dateStr, title)}
          />
        </div>
      </div>

      {/* VISTA TABLET (md: scroll horizontal) y PC (lg: 7 columnas) */}
      <div className="hidden md:flex lg:grid lg:grid-cols-7 gap-3 overflow-x-auto pb-4">
        {weekDays.map((day) => {
          const dStr = toISODate(day);
          const isToday = todayStr !== '' && dStr === todayStr;
          const dayTasks = tasks
            .filter((t) => occursOnDate(t, day))
            .sort((a, b) => (a.due_time || '99:99').localeCompare(b.due_time || '99:99'));

          return (
            <div
              key={dStr}
              className={`min-w-[230px] lg:min-w-0 flex flex-col rounded-2xl border p-3 min-h-[420px] ${
                isToday
                  ? 'bg-blue-50/40 dark:bg-blue-950/15 border-blue-300 dark:border-blue-800/70'
                  : 'bg-zinc-50/70 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800'
              }`}
            >
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-zinc-200/70 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold uppercase ${
                      isToday ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-500'
                    }`}
                  >
                    {DAY_NAMES[day.getDay()]}
                  </span>
                  <span
                    className={`w-7 h-7 flex items-center justify-center rounded-full text-sm font-bold ${
                      isToday
                        ? 'bg-blue-600 text-white'
                        : 'text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    {day.getDate()}
                  </span>
                </div>
              </div>

              <div className="space-y-2 flex-1">
                {dayTasks.map((t) => renderTaskCard(t, dStr))}
                <InlineTaskRow
                  dateStr={dStr}
                  onStart={(dateStr, title) => onNewTaskOnDate(dateStr, title)}
                />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}