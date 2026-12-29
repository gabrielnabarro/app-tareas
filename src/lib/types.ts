export type RecurrenceType = 'once' | 'weekly' | 'monthly' | 'interval' | 'custom';

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  sort_order: number;
}

export interface Task {
  id: string;
  user_id?: string;
  category_id: string | null;
  title: string;
  notes: string;
  due_time: string | null;
  recurrence_type: RecurrenceType;
  start_date: string; // YYYY-MM-DD
  days_of_week: number[] | null; // 1=Lun .. 7=Dom
  day_of_month: number | null;
  interval_days: number | null;
  custom_dates: string[] | null;
  is_archived: boolean;
}

export interface TaskCompletion {
  id: string;
  task_id: string;
  completed_date: string; // YYYY-MM-DD
}