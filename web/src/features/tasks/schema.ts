import { z } from 'zod';

export const checklistItemSchema = z.object({
  id: z.string(),
  text: z.string().trim().min(1),
  done: z.boolean(),
});

export type ChecklistItem = z.infer<typeof checklistItemSchema>;

export const taskFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Title is required')
      .max(200, 'Title must be 200 characters or less'),
    notes: z.string().max(5000).optional(),
    priority: z.enum(['low', 'normal', 'high']),
    scheduled_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
      .optional()
      .or(z.literal('')),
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
    checklist: z.array(checklistItemSchema).optional(),
  })
  .refine((data) => !data.scheduled_time || Boolean(data.scheduled_date), {
    message: 'Pick a date before setting a time',
    path: ['scheduled_time'],
  });

export type TaskFormValues = z.infer<typeof taskFormSchema>;
