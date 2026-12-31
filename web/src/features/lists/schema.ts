import { z } from 'zod';

export const listFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'List name is required')
    .max(80, 'List name must be 80 characters or less'),
});

export type ListFormValues = z.infer<typeof listFormSchema>;
