import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { occursOnDate } from '@/lib/recurrence';
import { Task } from '@/lib/types';
export const dynamic = 'force-dynamic';

export async function GET() {
  // Para el widget usamos las variables de entorno en el servidor
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  const { data: tasks, error } = await supabase
    .from('tasks')
    .select('*, categories(name, color)')
    .eq('is_archived', false);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const todayTasks = (tasks as (Task & { categories?: { name: string; color: string } })[]).filter(
    (task) => occursOnDate(task, today)
  );

  return NextResponse.json({
    date: todayStr,
    count: todayTasks.length,
    tasks: todayTasks.map((t) => ({
      id: t.id,
      title: t.title,
      due_time: t.due_time,
      category: t.categories?.name ?? 'General',
      color: t.categories?.color ?? '#007AFF',
    })),
  });
}