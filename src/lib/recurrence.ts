import { Task } from './types';

function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function occursOnDate(task: Task, targetDate: Date): boolean {
  const targetStr = toISODate(targetDate);
  const start = new Date(`${task.start_date}T00:00:00`);
  const target = new Date(`${targetStr}T00:00:00`);

  if (task.is_archived) return false;
  if (target < start && task.recurrence_type !== 'custom') return false;

  switch (task.recurrence_type) {
    case 'once':
      return targetStr === task.start_date;

    case 'weekly': {
      // JS getDay(): 0=Dom..6=Sab -> convertimos a ISO 1=Lun..7=Dom
      const jsDay = target.getDay();
      const isoDay = jsDay === 0 ? 7 : jsDay;
      return Array.isArray(task.days_of_week) && task.days_of_week.includes(isoDay);
    }

    case 'monthly':
      return task.day_of_month === target.getDate();

    case 'interval': {
      if (!task.interval_days || task.interval_days <= 0) return false;
      const diffMs = target.getTime() - start.getTime();
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
      return diffDays >= 0 && diffDays % task.interval_days === 0;
    }

    case 'custom':
      return Array.isArray(task.custom_dates) && task.custom_dates.includes(targetStr);

    default:
      return false;
  }
}