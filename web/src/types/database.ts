export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          timezone: string;
          day_capacity_minutes: number;
          week_starts_on: number;
          theme: 'system' | 'light' | 'dark';
          quiet_start: string;
          quiet_end: string;
          daily_plan_time: string | null;
          weekly_review_time: string | null;
          weekly_review_day: number;
          updated_at: string;
        };
        Insert: {
          id?: string;
          timezone?: string;
          day_capacity_minutes?: number;
          week_starts_on?: number;
          theme?: 'system' | 'light' | 'dark';
          quiet_start?: string;
          quiet_end?: string;
          daily_plan_time?: string | null;
          weekly_review_time?: string | null;
          weekly_review_day?: number;
          updated_at?: string;
        };
        Update: {
          id?: string;
          timezone?: string;
          day_capacity_minutes?: number;
          week_starts_on?: number;
          theme?: 'system' | 'light' | 'dark';
          quiet_start?: string;
          quiet_end?: string;
          daily_plan_time?: string | null;
          weekly_review_time?: string | null;
          weekly_review_day?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      lists: {
        Row: {
          id: string;
          name: string;
          color: string | null;
          icon: string | null;
          sort_order: number;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          color?: string | null;
          icon?: string | null;
          sort_order?: number;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          color?: string | null;
          icon?: string | null;
          sort_order?: number;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          list_id: string | null;
          title: string;
          notes: string | null;
          status: 'open' | 'completed' | 'skipped';
          priority: 'low' | 'normal' | 'high';
          scheduled_date: string | null;
          scheduled_time: string | null;
          reminder_at: string | null;
          duration_minutes: number | null;
          checklist: Json;
          parent_id: string | null;
          move_count: number;
          completed_at: string | null;
          archived_at: string | null;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          list_id?: string | null;
          title: string;
          notes?: string | null;
          status?: 'open' | 'completed' | 'skipped';
          priority?: 'low' | 'normal' | 'high';
          scheduled_date?: string | null;
          scheduled_time?: string | null;
          reminder_at?: string | null;
          duration_minutes?: number | null;
          checklist?: Json;
          parent_id?: string | null;
          move_count?: number;
          completed_at?: string | null;
          archived_at?: string | null;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          list_id?: string | null;
          title?: string;
          notes?: string | null;
          status?: 'open' | 'completed' | 'skipped';
          priority?: 'low' | 'normal' | 'high';
          scheduled_date?: string | null;
          scheduled_time?: string | null;
          reminder_at?: string | null;
          duration_minutes?: number | null;
          checklist?: Json;
          parent_id?: string | null;
          move_count?: number;
          completed_at?: string | null;
          archived_at?: string | null;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      routines: {
        Row: {
          id: string;
          list_id: string | null;
          title: string;
          notes: string | null;
          priority: 'low' | 'normal' | 'high';
          scheduled_time: string | null;
          reminder_time: string | null;
          duration_minutes: number | null;
          paused_at: string | null;
          archived_at: string | null;
          deleted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          list_id?: string | null;
          title: string;
          notes?: string | null;
          priority?: 'low' | 'normal' | 'high';
          scheduled_time?: string | null;
          reminder_time?: string | null;
          duration_minutes?: number | null;
          paused_at?: string | null;
          archived_at?: string | null;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          list_id?: string | null;
          title?: string;
          notes?: string | null;
          priority?: 'low' | 'normal' | 'high';
          scheduled_time?: string | null;
          reminder_time?: string | null;
          duration_minutes?: number | null;
          paused_at?: string | null;
          archived_at?: string | null;
          deleted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      routine_schedules: {
        Row: {
          id: string;
          routine_id: string;
          effective_from: string;
          kind: 'daily' | 'weekdays' | 'every_n_days' | 'times_per_week' | 'weekly' | 'monthly' | 'flexible';
          weekdays: number[] | null;
          interval_days: number | null;
          times_per_week: number | null;
          month_day: number | null;
        };
        Insert: {
          id?: string;
          routine_id: string;
          effective_from: string;
          kind: 'daily' | 'weekdays' | 'every_n_days' | 'times_per_week' | 'weekly' | 'monthly' | 'flexible';
          weekdays?: number[] | null;
          interval_days?: number | null;
          times_per_week?: number | null;
          month_day?: number | null;
        };
        Update: {
          id?: string;
          routine_id?: string;
          effective_from?: string;
          kind?: 'daily' | 'weekdays' | 'every_n_days' | 'times_per_week' | 'weekly' | 'monthly' | 'flexible';
          weekdays?: number[] | null;
          interval_days?: number | null;
          times_per_week?: number | null;
          month_day?: number | null;
        };
        Relationships: [];
      };
      routine_logs: {
        Row: {
          id: string;
          routine_id: string;
          occurrence_date: string;
          seq: number;
          status: 'completed' | 'partial' | 'skipped' | 'moved';
          moved_to: string | null;
          completed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          routine_id: string;
          occurrence_date: string;
          seq?: number;
          status: 'completed' | 'partial' | 'skipped' | 'moved';
          moved_to?: string | null;
          completed_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          routine_id?: string;
          occurrence_date?: string;
          seq?: number;
          status?: 'completed' | 'partial' | 'skipped' | 'moved';
          moved_to?: string | null;
          completed_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      daily_plans: {
        Row: {
          plan_date: string;
          day_mode: 'normal' | 'light' | 'rest';
          capacity_minutes: number | null;
          recovery_dismissed: boolean;
          note: string;
        };
        Insert: {
          plan_date: string;
          day_mode?: 'normal' | 'light' | 'rest';
          capacity_minutes?: number | null;
          recovery_dismissed?: boolean;
          note?: string;
        };
        Update: {
          plan_date?: string;
          day_mode?: 'normal' | 'light' | 'rest';
          capacity_minutes?: number | null;
          recovery_dismissed?: boolean;
          note?: string;
        };
        Relationships: [];
      };
      daily_focus: {
        Row: {
          plan_date: string;
          position: number;
          task_id: string | null;
          routine_id: string | null;
        };
        Insert: {
          plan_date: string;
          position: number;
          task_id?: string | null;
          routine_id?: string | null;
        };
        Update: {
          plan_date?: string;
          position?: number;
          task_id?: string | null;
          routine_id?: string | null;
        };
        Relationships: [];
      };
      weekly_reviews: {
        Row: {
          week_start: string;
          note: string;
          updated_at: string;
        };
        Insert: {
          week_start: string;
          note?: string;
          updated_at?: string;
        };
        Update: {
          week_start?: string;
          note?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      task_history: {
        Row: {
          id: number;
          task_id: string;
          old_state: Json | null;
          new_state: Json;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type OutboxTableName = Exclude<keyof Database['public']['Tables'], 'task_history'>;
