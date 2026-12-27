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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string
          admin_username: string
          created_at: string
          id: string
          member_id: string | null
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_username: string
          created_at?: string
          id?: string
          member_id?: string | null
          notes?: string | null
        }
        Update: {
          action?: string
          admin_username?: string
          created_at?: string
          id?: string
          member_id?: string | null
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      admins: {
        Row: {
          created_at: string
          id: string
          password_hash: string
          password_salt: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          password_hash: string
          password_salt: string
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          password_hash?: string
          password_salt?: string
          username?: string
        }
        Relationships: []
      }
      contributions: {
        Row: {
          amount: number
          created_at: string
          date: string
          id: string
          member_id: string
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          date: string
          id?: string
          member_id: string
          notes?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          id?: string
          member_id?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contributions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_corrections: {
        Row: {
          admin_username: string
          corrected_at: string
          entry_table: string
          id: string
          original_id: string
          reason: string
          replacement_id: string
        }
        ComputedFields: never
        Insert: {
          admin_username: string
          corrected_at?: string
          entry_table: string
          id?: string
          original_id: string
          reason: string
          replacement_id: string
        }
        Update: {
          admin_username?: string
          corrected_at?: string
          entry_table?: string
          id?: string
          original_id?: string
          reason?: string
          replacement_id?: string
        }
        Relationships: []
      }
      fund_year_snapshots: {
        Row: {
          admin_username: string
          closed_on: string
          created_at: string
          snapshot: NonNullable<Json>
          year: number
        }
        ComputedFields: never
        Insert: {
          admin_username: string
          closed_on: string
          created_at?: string
          snapshot: NonNullable<Json>
          year: number
        }
        Update: {
          admin_username?: string
          closed_on?: string
          created_at?: string
          snapshot?: NonNullable<Json>
          year?: number
        }
        Relationships: []
      }
      loan_payments: {
        Row: {
          created_at: string
          date: string
          id: string
          interest_paid: number
          loan_id: string
          notes: string | null
          principal_paid: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          id?: string
          interest_paid?: number
          loan_id: string
          notes?: string | null
          principal_paid?: number
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          interest_paid?: number
          loan_id?: string
          notes?: string | null
          principal_paid?: number
        }
        Relationships: [
          {
            foreignKeyName: "loan_payments_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "active_loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_payments_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "loans"
            referencedColumns: ["id"]
          },
        ]
      }
      loans: {
        Row: {
          created_at: string
          due_date: string | null
          fund_cycle_end: string | null
          id: string
          loan_date: string
          member_id: string
          monthly_interest_rate: number
          notes: string | null
          principal: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          due_date?: string | null
          fund_cycle_end?: string | null
          id?: string
          loan_date: string
          member_id: string
          monthly_interest_rate?: number
          notes?: string | null
          principal: number
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          due_date?: string | null
          fund_cycle_end?: string | null
          id?: string
          loan_date?: string
          member_id?: string
          monthly_interest_rate?: number
          notes?: string | null
          principal?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "loans_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          access_code: string
          contact: string | null
          created_at: string
          id: string
          last_login: string | null
          member_code: string
          name: string
          notes: string | null
          pin_hash: string
          pin_is_temporary: boolean
          pin_salt: string
          regular_amount: number
          starting_balance: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_code?: string
          contact?: string | null
          created_at?: string
          id?: string
          last_login?: string | null
          member_code: string
          name: string
          notes?: string | null
          pin_hash?: string
          pin_is_temporary?: boolean
          pin_salt?: string
          regular_amount?: number
          starting_balance?: number
          status?: string
          updated_at?: string
        }
        Update: {
          access_code?: string
          contact?: string | null
          created_at?: string
          id?: string
          last_login?: string | null
          member_code?: string
          name?: string
          notes?: string | null
          pin_hash?: string
          pin_is_temporary?: boolean
          pin_salt?: string
          regular_amount?: number
          starting_balance?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      outsider_borrowers: {
        Row: {
          access_code: string | null
          address: string | null
          contact: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          referred_by_member_id: string | null
          referred_by_name: string | null
          relationship: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_code?: string | null
          address?: string | null
          contact?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          referred_by_member_id?: string | null
          referred_by_name?: string | null
          relationship?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          access_code?: string | null
          address?: string | null
          contact?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          referred_by_member_id?: string | null
          referred_by_name?: string | null
          relationship?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "outsider_borrowers_referred_by_member_id_fkey"
            columns: ["referred_by_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      outsider_loan_payments: {
        Row: {
          created_at: string
          date: string
          id: string
          interest_paid: number
          notes: string | null
          outsider_loan_id: string
          principal_paid: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          id?: string
          interest_paid?: number
          notes?: string | null
          outsider_loan_id: string
          principal_paid?: number
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          interest_paid?: number
          notes?: string | null
          outsider_loan_id?: string
          principal_paid?: number
        }
        Relationships: [
          {
            foreignKeyName: "outsider_loan_payments_outsider_loan_id_fkey"
            columns: ["outsider_loan_id"]
            isOneToOne: false
            referencedRelation: "active_outsider_loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outsider_loan_payments_outsider_loan_id_fkey"
            columns: ["outsider_loan_id"]
            isOneToOne: false
            referencedRelation: "outsider_loans"
            referencedColumns: ["id"]
          },
        ]
      }
      outsider_loans: {
        Row: {
          created_at: string
          fund_cycle_end: string | null
          id: string
          loan_date: string
          monthly_interest_rate: number
          notes: string | null
          outsider_id: string
          principal: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fund_cycle_end?: string | null
          id?: string
          loan_date: string
          monthly_interest_rate?: number
          notes?: string | null
          outsider_id: string
          principal: number
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          fund_cycle_end?: string | null
          id?: string
          loan_date?: string
          monthly_interest_rate?: number
          notes?: string | null
          outsider_id?: string
          principal?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "outsider_loans_outsider_id_fkey"
            columns: ["outsider_id"]
            isOneToOne: false
            referencedRelation: "outsider_borrowers"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_loan_payments: {
        Row: {
          created_at: string
          date: string
          id: string
          notes: string | null
          personal_loan_id: string
          principal_paid: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          id?: string
          notes?: string | null
          personal_loan_id: string
          principal_paid?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          notes?: string | null
          personal_loan_id?: string
          principal_paid?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "personal_loan_payments_personal_loan_id_fkey"
            columns: ["personal_loan_id"]
            isOneToOne: false
            referencedRelation: "active_personal_loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personal_loan_payments_personal_loan_id_fkey"
            columns: ["personal_loan_id"]
            isOneToOne: false
            referencedRelation: "personal_loans"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_loans: {
        Row: {
          borrower_name: string
          created_at: string
          id: string
          loan_date: string
          notes: string | null
          principal: number
          relationship: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          borrower_name: string
          created_at?: string
          id?: string
          loan_date: string
          notes?: string | null
          principal?: number
          relationship?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          borrower_name?: string
          created_at?: string
          id?: string
          loan_date?: string
          notes?: string | null
          principal?: number
          relationship?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      sign_in_attempts: {
        Row: {
          attempts: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          attempts: number
          key: string
          window_start?: string
        }
        Update: {
          attempts?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      used_admin_recovery_keys: {
        Row: {
          admin_id: string
          key_hash: string
          used_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          key_hash: string
          used_at?: string
        }
        Update: {
          admin_id?: string
          key_hash?: string
          used_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      active_contributions: {
        Row: {
          amount: number | null
          created_at: string | null
          date: string | null
          id: string | null
          member_id: string | null
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string | null
          date?: string | null
          id?: string | null
          member_id?: string | null
          notes?: string | null
        }
        Update: {
          amount?: number | null
          created_at?: string | null
          date?: string | null
          id?: string | null
          member_id?: string | null
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contributions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      active_loan_payments: {
        Row: {
          created_at: string | null
          date: string | null
          id: string | null
          interest_paid: number | null
          loan_id: string | null
          notes: string | null
          principal_paid: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          date?: string | null
          id?: string | null
          interest_paid?: number | null
          loan_id?: string | null
          notes?: string | null
          principal_paid?: number | null
        }
        Update: {
          created_at?: string | null
          date?: string | null
          id?: string | null
          interest_paid?: number | null
          loan_id?: string | null
          notes?: string | null
          principal_paid?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "loan_payments_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "active_loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loan_payments_loan_id_fkey"
            columns: ["loan_id"]
            isOneToOne: false
            referencedRelation: "loans"
            referencedColumns: ["id"]
          },
        ]
      }
      active_loans: {
        Row: {
          created_at: string | null
          due_date: string | null
          fund_cycle_end: string | null
          id: string | null
          loan_date: string | null
          member_id: string | null
          monthly_interest_rate: number | null
          notes: string | null
          principal: number | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          due_date?: string | null
          fund_cycle_end?: string | null
          id?: string | null
          loan_date?: string | null
          member_id?: string | null
          monthly_interest_rate?: number | null
          notes?: string | null
          principal?: number | null
          status?: never
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          due_date?: string | null
          fund_cycle_end?: string | null
          id?: string | null
          loan_date?: string | null
          member_id?: string | null
          monthly_interest_rate?: number | null
          notes?: string | null
          principal?: number | null
          status?: never
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "loans_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      active_outsider_loan_payments: {
        Row: {
          created_at: string | null
          date: string | null
          id: string | null
          interest_paid: number | null
          notes: string | null
          outsider_loan_id: string | null
          principal_paid: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          date?: string | null
          id?: string | null
          interest_paid?: number | null
          notes?: string | null
          outsider_loan_id?: string | null
          principal_paid?: number | null
        }
        Update: {
          created_at?: string | null
          date?: string | null
          id?: string | null
          interest_paid?: number | null
          notes?: string | null
          outsider_loan_id?: string | null
          principal_paid?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "outsider_loan_payments_outsider_loan_id_fkey"
            columns: ["outsider_loan_id"]
            isOneToOne: false
            referencedRelation: "active_outsider_loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outsider_loan_payments_outsider_loan_id_fkey"
            columns: ["outsider_loan_id"]
            isOneToOne: false
            referencedRelation: "outsider_loans"
            referencedColumns: ["id"]
          },
        ]
      }
      active_outsider_loans: {
        Row: {
          created_at: string | null
          fund_cycle_end: string | null
          id: string | null
          loan_date: string | null
          monthly_interest_rate: number | null
          notes: string | null
          outsider_id: string | null
          principal: number | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          fund_cycle_end?: string | null
          id?: string | null
          loan_date?: string | null
          monthly_interest_rate?: number | null
          notes?: string | null
          outsider_id?: string | null
          principal?: number | null
          status?: never
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          fund_cycle_end?: string | null
          id?: string | null
          loan_date?: string | null
          monthly_interest_rate?: number | null
          notes?: string | null
          outsider_id?: string | null
          principal?: number | null
          status?: never
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outsider_loans_outsider_id_fkey"
            columns: ["outsider_id"]
            isOneToOne: false
            referencedRelation: "outsider_borrowers"
            referencedColumns: ["id"]
          },
        ]
      }
      active_personal_loan_payments: {
        Row: {
          created_at: string | null
          date: string | null
          id: string | null
          notes: string | null
          personal_loan_id: string | null
          principal_paid: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          date?: string | null
          id?: string | null
          notes?: string | null
          personal_loan_id?: string | null
          principal_paid?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          date?: string | null
          id?: string | null
          notes?: string | null
          personal_loan_id?: string | null
          principal_paid?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "personal_loan_payments_personal_loan_id_fkey"
            columns: ["personal_loan_id"]
            isOneToOne: false
            referencedRelation: "active_personal_loans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personal_loan_payments_personal_loan_id_fkey"
            columns: ["personal_loan_id"]
            isOneToOne: false
            referencedRelation: "personal_loans"
            referencedColumns: ["id"]
          },
        ]
      }
      active_personal_loans: {
        Row: {
          borrower_name: string | null
          created_at: string | null
          id: string | null
          loan_date: string | null
          notes: string | null
          principal: number | null
          relationship: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          borrower_name?: string | null
          created_at?: string | null
          id?: string | null
          loan_date?: string | null
          notes?: string | null
          principal?: number | null
          relationship?: string | null
          status?: never
          updated_at?: string | null
        }
        Update: {
          borrower_name?: string | null
          created_at?: string | null
          id?: string | null
          loan_date?: string | null
          notes?: string | null
          principal?: number | null
          relationship?: string | null
          status?: never
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      close_fund_year: {
        Args: {
          _admin: string
          _carry: number
          _fingerprint: string
          _year: number
        }
        Returns: Json
      }
      correct_financial_entry: {
        Args: {
          _admin: string
          _id: string
          _patch: Json
          _reason: string
          _table: string
        }
        Returns: string
      }
      preview_fund_year: { Args: Record<PropertyKey, never>; Returns: Json }
      recover_owner_password: {
        Args: {
          _expected_hash: string
          _hash: string
          _key_hash: string
          _salt: string
          _username: string
        }
        Returns: boolean
      }
      return_sign_in_attempt: { Args: { _key: string }; Returns: undefined }
      take_sign_in_attempt: {
        Args: { _key: string; _limit: number; _window_seconds: number }
        Returns: boolean
      }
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
