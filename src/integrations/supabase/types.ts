type FeatureTable<T, RequiredKeys extends keyof T> = {
  Row: T;
  Insert: Pick<T, RequiredKeys> & Partial<T>;
  Update: Partial<T>;
  Relationships: [];
};
export type Goal = { id: string; user_id: string; name: string; target: number; saved: number; target_date: string | null; created_at: string };
export type Recurring = { id: string; user_id: string; name: string; amount: number; category_name: string; bucket: string; due_day: number; start_month: string; active: boolean; created_at: string };
export type Reminder = { user_id: string; enabled: boolean; hour: number; review_day: number; last_daily: string | null; last_review: string | null };
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      savings_goals: FeatureTable<Goal, "name" | "target">;
      recurring_expenses: FeatureTable<Recurring, "name" | "amount" | "category_name" | "bucket" | "due_day" | "start_month">;
      reminder_settings: FeatureTable<Reminder, "user_id">;
      recurring_runs: FeatureTable<{user_id:string;month_id:string;recurring_id:string}, "month_id" | "recurring_id">;
      budget_categories: {
        Row: {
          bucket: string
          created_at: string
          id: string
          month_id: string
          name: string
          planned: number
          position: number
          user_id: string
        }
        Insert: {
          bucket: string
          created_at?: string
          id?: string
          month_id: string
          name: string
          planned?: number
          position?: number
          user_id?: string
        }
        Update: {
          bucket?: string
          created_at?: string
          id?: string
          month_id?: string
          name?: string
          planned?: number
          position?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_categories_month_id_fkey"
            columns: ["month_id"]
            isOneToOne: false
            referencedRelation: "budget_months"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_months: {
        Row: {
          created_at: string
          id: string
          month: string
          salary: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          month: string
          salary?: number
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          month?: string
          salary?: number
          user_id?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          category_id: string
          created_at: string
          id: string
          month_id: string
          note: string
          recurring_id: string | null;
          spent_on: string
          user_id: string
        }
        Insert: {
          amount: number
          category_id: string
          created_at?: string
          id?: string
          month_id: string
          note?: string
          recurring_id?: string | null;
          spent_on?: string
          user_id?: string
        }
        Update: {
          amount?: number
          category_id?: string
          created_at?: string
          id?: string
          month_id?: string
          note?: string
          recurring_id?: string | null;
          spent_on?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "budget_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_month_id_fkey"
            columns: ["month_id"]
            isOneToOne: false
            referencedRelation: "budget_months"
            referencedColumns: ["id"]
          },
        ]
      }
      user_settings: {
        Row: {
          currency: string
          updated_at: string
          user_id: string
        }
        Insert: {
          currency?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          currency?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_recurring_expenses: { Args: { p_month: string }; Returns: number };
      contribute_to_goal: { Args: { p_id: string; p_amount: number }; Returns: undefined };
      delete_my_account: { Args: Record<string, never>; Returns: undefined };
      budget_report: { Args: Record<string, never>; Returns: {month:string;salary:number;spent:number;planned:number}[] };
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
