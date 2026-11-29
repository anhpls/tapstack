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
      member_profiles: {
        Row: {
          membership_id: string
          note: string | null
          tags: string[]
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          membership_id: string
          note?: string | null
          tags?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          membership_id?: string
          note?: string | null
          tags?: string[]
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_profiles_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: true
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      memberships: {
        Row: {
          card_back_image_path: string | null
          card_image_aspect: number | null
          card_image_path: string | null
          created_at: string | null
          hidden_at: string | null
          id: string
          member_number: string
          shop_id: string
          source: string | null
          user_id: string
        }
        Insert: {
          card_back_image_path?: string | null
          card_image_aspect?: number | null
          card_image_path?: string | null
          created_at?: string | null
          hidden_at?: string | null
          id?: string
          member_number?: string
          shop_id: string
          source?: string | null
          user_id: string
        }
        Update: {
          card_back_image_path?: string | null
          card_image_aspect?: number | null
          card_image_path?: string | null
          created_at?: string | null
          hidden_at?: string | null
          id?: string
          member_number?: string
          shop_id?: string
          source?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_cards: {
        Row: {
          category: string
          created_at: string | null
          id: string
          image_aspect: number | null
          image_back_aspect: number | null
          image_back_path: string | null
          image_path: string | null
          pending_stamps: number
          shop_name: string
          stamps_needed: number
          transferred_at: string | null
          user_id: string
        }
        Insert: {
          category: string
          created_at?: string | null
          id?: string
          image_aspect?: number | null
          image_back_aspect?: number | null
          image_back_path?: string | null
          image_path?: string | null
          pending_stamps?: number
          shop_name: string
          stamps_needed: number
          transferred_at?: string | null
          user_id?: string
        }
        Update: {
          category?: string
          created_at?: string | null
          id?: string
          image_aspect?: number | null
          image_back_aspect?: number | null
          image_back_path?: string | null
          image_path?: string | null
          pending_stamps?: number
          shop_name?: string
          stamps_needed?: number
          transferred_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          display_name: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          display_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          display_name?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      redemption_requests: {
        Row: {
          code: string
          created_at: string | null
          expires_at: string
          id: string
          membership_id: string
          status: string
        }
        Insert: {
          code: string
          created_at?: string | null
          expires_at?: string
          id?: string
          membership_id: string
          status?: string
        }
        Update: {
          code?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          membership_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "redemption_requests_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      redemptions: {
        Row: {
          created_at: string | null
          id: string
          membership_id: string
          redeemed_by: string | null
          reward: string
          stamps_used: number
        }
        Insert: {
          created_at?: string | null
          id?: string
          membership_id: string
          redeemed_by?: string | null
          reward: string
          stamps_used: number
        }
        Update: {
          created_at?: string | null
          id?: string
          membership_id?: string
          redeemed_by?: string | null
          reward?: string
          stamps_used?: number
        }
        Relationships: [
          {
            foreignKeyName: "redemptions_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_invites: {
        Row: {
          created_at: string
          email: string
          id: string
          invited_by: string | null
          role: Database["public"]["Enums"]["shop_role"]
          shop_id: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["shop_role"]
          shop_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          invited_by?: string | null
          role?: Database["public"]["Enums"]["shop_role"]
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_invites_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_members: {
        Row: {
          role: Database["public"]["Enums"]["shop_role"]
          shop_id: string
          user_id: string
        }
        Insert: {
          role: Database["public"]["Enums"]["shop_role"]
          shop_id: string
          user_id: string
        }
        Update: {
          role?: Database["public"]["Enums"]["shop_role"]
          shop_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shop_members_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shops: {
        Row: {
          address: string | null
          category: string
          color_hex: string
          created_at: string | null
          hours: string | null
          id: string
          is_test: boolean
          name: string
          paused_at: string | null
          timezone: string
        }
        Insert: {
          address?: string | null
          category: string
          color_hex?: string
          created_at?: string | null
          hours?: string | null
          id?: string
          is_test?: boolean
          name: string
          paused_at?: string | null
          timezone?: string
        }
        Update: {
          address?: string | null
          category?: string
          color_hex?: string
          created_at?: string | null
          hours?: string | null
          id?: string
          is_test?: boolean
          name?: string
          paused_at?: string | null
          timezone?: string
        }
        Relationships: []
      }
      stamp_programs: {
        Row: {
          cooldown_minutes: number
          id: string
          max_stamps_per_visit: number
          reward: string
          reward_cost: number | null
          shop_id: string
          spend_per_visit: number | null
          stamps_needed: number
        }
        Insert: {
          cooldown_minutes?: number
          id?: string
          max_stamps_per_visit?: number
          reward: string
          reward_cost?: number | null
          shop_id: string
          spend_per_visit?: number | null
          stamps_needed: number
        }
        Update: {
          cooldown_minutes?: number
          id?: string
          max_stamps_per_visit?: number
          reward?: string
          reward_cost?: number | null
          shop_id?: string
          spend_per_visit?: number | null
          stamps_needed?: number
        }
        Relationships: [
          {
            foreignKeyName: "stamp_programs_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      stamp_promos: {
        Row: {
          audience: string
          days_of_week: number[] | null
          end_time: string | null
          ends_at: string
          id: string
          multiplier: number
          name: string
          shop_id: string
          start_time: string | null
          starts_at: string
        }
        Insert: {
          audience?: string
          days_of_week?: number[] | null
          end_time?: string | null
          ends_at: string
          id?: string
          multiplier?: number
          name: string
          shop_id: string
          start_time?: string | null
          starts_at: string
        }
        Update: {
          audience?: string
          days_of_week?: number[] | null
          end_time?: string | null
          ends_at?: string
          id?: string
          multiplier?: number
          name?: string
          shop_id?: string
          start_time?: string | null
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stamp_promos_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      stamps: {
        Row: {
          amount: number
          created_at: string | null
          given_by: string | null
          id: string
          membership_id: string
          reason: string
          visit_id: string | null
        }
        Insert: {
          amount?: number
          created_at?: string | null
          given_by?: string | null
          id?: string
          membership_id: string
          reason?: string
          visit_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string | null
          given_by?: string | null
          id?: string
          membership_id?: string
          reason?: string
          visit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stamps_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      transfer_requests: {
        Row: {
          claimed_stamps: number
          code: string
          created_at: string | null
          expires_at: string
          id: string
          personal_card_id: string
          shop_id: string
          status: string
          user_id: string
        }
        Insert: {
          claimed_stamps: number
          code: string
          created_at?: string | null
          expires_at?: string
          id?: string
          personal_card_id: string
          shop_id: string
          status?: string
          user_id?: string
        }
        Update: {
          claimed_stamps?: number
          code?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          personal_card_id?: string
          shop_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transfer_requests_personal_card_id_fkey"
            columns: ["personal_card_id"]
            isOneToOne: false
            referencedRelation: "personal_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transfer_requests_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adjust_stamps: {
        Args: { p_change: number; p_member_number: string }
        Returns: number
      }
      balance: {
        Args: { m: Database["public"]["Tables"]["memberships"]["Row"] }
        Returns: number
      }
      card_history: {
        Args: { p_membership_id: string }
        Returns: {
          bonus: number
          change: number
          happened_at: string
          kind: string
          note: string
        }[]
      }
      claim_invites: { Args: never; Returns: number }
      complete_transfer: {
        Args: { p_code: string; p_confirmed: number; p_shop_id: string }
        Returns: number
      }
      counter_card: {
        Args: { p_member_number: string; p_shop_id: string }
        Returns: {
          balance: number
          max_per_visit: number
          member_number: string
          pending_code: string
          reward: string
          stamps_needed: number
        }[]
      }
      day_events: {
        Args: { p_day: string; p_shop_id: string; p_tz?: string }
        Returns: {
          at: string
          kind: string
        }[]
      }
      deal_results: {
        Args: { p_shop_id: string }
        Returns: {
          bonus_stamps: number
          ends_at: string
          expected: number
          id: string
          multiplier: number
          name: string
          new_members: number
          starts_at: string
          visits: number
        }[]
      }
      drift_candidates: {
        Args: { p_limit?: number; p_shop_id: string }
        Returns: {
          avg_gap_days: number
          balance: number
          days_since: number
          member_number: string
          stamps_needed: number
          visits: number
        }[]
      }
      give_stamps: {
        Args: { p_count?: number; p_member_number: string }
        Returns: number
      }
      hide_membership: { Args: { p_membership_id: string }; Returns: undefined }
      invite_member: {
        Args: {
          p_email: string
          p_role?: Database["public"]["Enums"]["shop_role"]
          p_shop_id: string
        }
        Returns: undefined
      }
      is_card_staff: { Args: { p_membership_id: string }; Returns: boolean }
      is_shop_manager: { Args: { p_shop_id: string }; Returns: boolean }
      is_shop_owner: { Args: { p_shop_id: string }; Returns: boolean }
      join_shop: {
        Args: { p_shop_id: string; p_source?: string }
        Returns: undefined
      }
      member_detail: {
        Args: { p_membership_id: string; p_tz?: string }
        Returns: Json
      }
      overview_stats: {
        Args: { p_days?: number; p_shop_id: string }
        Returns: {
          active_count: number
          new_members: number
          period: string
          repeat_count: number
          rewards: number
          visits: number
        }[]
      }
      promo_multiplier: {
        Args: { p_card: Database["public"]["Tables"]["memberships"]["Row"] }
        Returns: number
      }
      redeem_reward: { Args: { p_member_number: string }; Returns: number }
      remove_member: {
        Args: { p_shop_id: string; p_user_id: string }
        Returns: undefined
      }
      request_redemption: {
        Args: { p_membership_id: string }
        Returns: {
          code: string
          id: string
        }[]
      }
      request_transfer: {
        Args: { p_personal_card_id: string; p_shop_id: string }
        Returns: {
          code: string
          id: string
        }[]
      }
      set_member_role: {
        Args: {
          p_role: Database["public"]["Enums"]["shop_role"]
          p_shop_id: string
          p_user_id: string
        }
        Returns: undefined
      }
      set_shop_paused: {
        Args: { p_paused: boolean; p_shop_id: string }
        Returns: string
      }
      shop_activity: {
        Args: { p_days?: number; p_shop_id: string }
        Returns: {
          active_count: number
          repeat_count: number
        }[]
      }
      shop_customers: {
        Args: { p_shop_id: string }
        Returns: {
          avg_gap_days: number
          balance: number
          from_paper: boolean
          joined_at: string
          last_visit: string
          member_number: string
          membership_id: string
          note: string
          rewards: number
          source: string
          tags: string[]
          visits: number
        }[]
      }
      shop_feed: {
        Args: { p_days?: number; p_limit?: number; p_shop_id: string }
        Returns: {
          amount: number
          bonus: number
          happened_at: string
          id: string
          kind: string
          member_number: string
        }[]
      }
      shop_insights: {
        Args: { p_shop_id: string; p_tz?: string }
        Returns: Json
      }
      shop_team: {
        Args: { p_shop_id: string }
        Returns: {
          email: string
          is_you: boolean
          name: string
          role: Database["public"]["Enums"]["shop_role"]
          stamps_30d: number
          user_id: string
        }[]
      }
      today_vs_typical: {
        Args: { p_shop_id: string; p_tz?: string }
        Returns: {
          high: number
          hour: number
          low: number
          today: number
          typical: number
        }[]
      }
    }
    Enums: {
      shop_role: "owner" | "manager" | "staff"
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
    Enums: {
      shop_role: ["owner", "manager", "staff"],
    },
  },
} as const
