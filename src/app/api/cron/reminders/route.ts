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
    hourCycle: 'h23',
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
    const scheduledTasks = (tasksRes.data || []) as Task[];
    const dueTasks = scheduledTasks.filter((task) => {
      if (!task.due_time || completedIds.has(task.id)) return false;
      if (task.due_time.slice(0, 5) > timeHHMM) return false;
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
            notify_time: task.due_time!.slice(0, 5),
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

      try {
        const pushResult = await sendPushToAll({
          title: `⏰ ${task.title}`,
          body: task.notes ? task.notes : `Programada para las ${task.due_time!.slice(0, 5)}`,
          url: '/',
          tag: `task-${task.id}-${dateStr}-${task.due_time!.slice(0, 5)}`,
          taskId: task.id,
        }, task.user_id);

        if (pushResult.sent > 0) {
          notifiedCount += 1;
        } else {
          await supabase
            .from('notification_logs')
            .delete()
            .eq('task_id', task.id)
            .eq('notify_date', dateStr)
            .eq('notify_time', task.due_time!.slice(0, 5));
        }
      } catch (err) {
        console.error('Error enviando recordatorio:', err);
        await supabase
          .from('notification_logs')
          .delete()
          .eq('task_id', task.id)
          .eq('notify_date', dateStr)
          .eq('notify_time', task.due_time!.slice(0, 5));
      }
    }

    return NextResponse.json({
      ok: true,
      date: dateStr,
      time: timeHHMM,
      scheduled: scheduledTasks.length,
      completedToday: completedIds.size,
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

export const POST = GET;
