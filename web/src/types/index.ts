export type Priority = 'low' | 'normal' | 'high';
export type TaskStatus = 'open' | 'completed' | 'skipped';
export type RoutineKind =
  | 'daily'
  | 'weekdays'
  | 'every_n_days'
  | 'times_per_week'
  | 'weekly'
  | 'monthly'
  | 'flexible';
