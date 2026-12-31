import { z } from 'zod';

export const routineKindEnum = z.enum([
  'daily',
  'weekdays',
  'every_n_days',
  'times_per_week',
  'weekly',
  'monthly',
  'flexible',
]);

export const routineFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Title is required')
      .max(200, 'Title must be 200 characters or less'),
    notes: z.string().max(5000).optional(),
    priority: z.enum(['low', 'normal', 'high']),
    scheduled_time: z
      .string()
      .regex(/^\d{2}:\d{2}$/, 'Use HH:MM format')
      .optional()
      .or(z.literal('')),
    duration_minutes: z
      .string()
      .optional()
      .refine(
        (val) => {
          if (!val || val.trim() === '') return true;
          const num = Number(val);
          return Number.isInteger(num) && num >= 1 && num <= 1440;
        },
        { message: 'Duration must be between 1 and 1440 minutes' },
      ),
    list_id: z.string().optional(),
    kind: routineKindEnum,
    weekdays: z.array(z.number().int().min(0).max(6)),
    interval_days: z.string().optional(),
    times_per_week: z.string().optional(),
    month_day: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if ((data.kind === 'weekdays' || data.kind === 'weekly') && data.weekdays.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Pick at least one weekday',
        path: ['weekdays'],
      });
    }
    if (data.kind === 'every_n_days') {
      const n = Number(data.interval_days);
      if (!Number.isInteger(n) || n < 2 || n > 365) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Interval must be between 2 and 365 days',
          path: ['interval_days'],
        });
      }
    }
    if (data.kind === 'times_per_week') {
      const t = Number(data.times_per_week);
      if (!Number.isInteger(t) || t < 1 || t > 21) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Target must be between 1 and 21 times per week',
          path: ['times_per_week'],
        });
      }
    }
    if (data.kind === 'monthly') {
      const d = Number(data.month_day);
      if (!Number.isInteger(d) || d < 1 || d > 31) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Day of month must be between 1 and 31',
          path: ['month_day'],
        });
      }
    }
  });

export type RoutineFormValues = z.infer<typeof routineFormSchema>;
