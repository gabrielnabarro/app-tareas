'use client';

import { useEffect, useState } from 'react';
import { CalendarDays, Check } from 'lucide-react';

interface WidgetTask {
  id: string;
  title: string;
  due_time: string | null;
  category: string;
  color: string;
}

interface WidgetDay {
  date: string;
  count: number;
  tasks: WidgetTask[];
}

export default function WidgetPage() {
  const [days, setDays] = useState<WidgetDay[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch('/api/widget', { cache: 'no-store' });
        const data = await response.json();
        setDays(data.week ?? []);
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, []);

  return (
    <main className="min-h-screen bg-[#101114] text-white p-4 flex items-center justify-center">
      <section className="w-full max-w-sm aspect-[3/4] rounded-[32px] border border-white/10 bg-gradient-to-br from-[#1c1d22] to-[#111216] shadow-2xl p-5 overflow-hidden">
        <header className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center">
              <CalendarDays className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[11px] text-white/50">Mi Agenda</p>
              <h1 className="text-sm font-bold">Esta semana</h1>
            </div>
          </div>
          <span className="text-xs text-white/50">
            {days.reduce((total, day) => total + day.count, 0)} tareas
          </span>
        </header>

        {loading ? (
          <p className="text-sm text-white/50">Cargando...</p>
        ) : (
          <div className="space-y-2.5">
            {days.map((day) => {
              const date = new Date(`${day.date}T12:00:00`);
              const label = date.toLocaleDateString('es-AR', {
                weekday: 'short',
                day: 'numeric',
              });

              return (
                <div key={day.date} className="rounded-2xl bg-white/[0.055] px-3 py-2.5">
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-xs font-semibold capitalize text-white/70">{label}</p>
                    <span className="text-[10px] text-white/40">{day.count}</span>
                  </div>
                  {day.tasks.slice(0, 2).map((task) => (
                    <div key={task.id} className="flex items-center gap-2 py-1">
                      <span
                        className="w-4 h-4 shrink-0 rounded-full border flex items-center justify-center"
                        style={{ borderColor: task.color }}
                      >
                        <Check className="w-2.5 h-2.5 opacity-0" />
                      </span>
                      <p className="text-xs truncate flex-1">{task.title}</p>
                      {task.due_time && (
                        <span className="text-[10px] text-white/40">
                          {task.due_time.slice(0, 5)}
                        </span>
                      )}
                    </div>
                  ))}
                  {day.count === 0 && (
                    <p className="text-[11px] text-white/35 py-1">Sin tareas</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
