import { NextResponse } from 'next/server';
import { occursOnDate } from '@/lib/recurrence';
import { Task } from '@/lib/types';
import { getServerSupabase, sendPushToAll } from '@/lib/webpush';

const TIME_ZONE = 'America/Argentina/Buenos_Aires';

function getArgentinaNowParts() {
  const now = new Date();
  const dateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);

  return {
    dateStr,
    timeHHMM: timeParts, // "HH:MM"
    targetDate: new Date(`${dateStr}T12:00:00`),
  };
}

export async function GET(req: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = req.headers.get('authorization');
    const urlSecret = new URL(req.url).searchParams.get('secret');
    if (authHeader !== `Bearer ${cronSecret}` && urlSecret !== cronSecret) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  try {
    const supabase = getServerSupabase();
    const { dateStr, timeHHMM, targetDate } = getArgentinaNowParts();

    const [tasksRes, completionsRes] = await Promise.all([
      supabase.from('tasks').select('*').eq('is_archived', false).not('due_time', 'is', null),
      supabase.from('task_completions').select('task_id').eq('completed_date', dateStr),
    ]);

    if (tasksRes.error) {
      return NextResponse.json({ error: tasksRes.error.message }, { status: 500 });
    }
    if (completionsRes.error) {
      return NextResponse.json({ error: completionsRes.error.message }, { status: 500 });
    }

    const completedIds = new Set((completionsRes.data || []).map((c) => c.task_id as string));
    const dueTasks = ((tasksRes.data || []) as Task[]).filter((task) => {
      if (!task.due_time || completedIds.has(task.id)) return false;
      if (task.due_time.slice(0, 5) !== timeHHMM) return false;
      return occursOnDate(task, targetDate);
    });

    let notifiedCount = 0;

    for (const task of dueTasks) {
      // Evita enviar dos veces la misma notificación en el mismo minuto
      const { data: insertedLog, error: logError } = await supabase
        .from('notification_logs')
        .upsert(
          {
            task_id: task.id,
            notify_date: dateStr,
            notify_time: timeHHMM,
          },
          { onConflict: 'task_id,notify_date,notify_time', ignoreDuplicates: true }
        )
        .select('id');

      if (logError) {
        console.error('Error registrando notification_logs:', logError);
        continue;
      }

      if (!insertedLog || insertedLog.length === 0) {
        continue;
      }

      const pushResult = await sendPushToAll({
        title: `⏰ ${task.title}`,
        body: task.notes ? task.notes : `Programada para las ${timeHHMM}`,
        url: '/',
        tag: `task-${task.id}-${dateStr}-${timeHHMM}`,
        taskId: task.id,
      }, (task as Task & { user_id?: string }).user_id);

      if (pushResult.sent > 0) {
        notifiedCount += 1;
      }
    }

    return NextResponse.json({
      ok: true,
      date: dateStr,
      time: timeHHMM,
      matched: dueTasks.length,
      notified: notifiedCount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error ejecutando cron' },
      { status: 500 }
    );
  }
}
