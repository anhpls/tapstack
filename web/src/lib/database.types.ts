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
      birthdays: {
        Row: {
          day: number
          month: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: number
          month: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          day?: number
          month?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      demo_asks: {
        Row: {
          asked_at: string
          shop_id: string
        }
        ComputedFields: never
        Insert: {
          asked_at?: string
          shop_id: string
        }
        Update: {
          asked_at?: string
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_asks_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      member_profiles: {
        Row: {
          membership_id: string
          note: string | null
          tags: string[]
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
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
          balance: number | null
          promo_multiplier: number | null
        }
        ComputedFields: "balance" | "promo_multiplier"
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
      night_shift_ideas: {
        Row: {
          cost: number
          created_at: string
          decided_at: string | null
          id: string
          kind: string
          offer_id: string | null
          payload: NonNullable<Json>
          predicted: number
          promo_id: string | null
          run_id: string | null
          shop_id: string
          status: string
          title: string
          why: string
        }
        ComputedFields: never
        Insert: {
          cost?: number
          created_at?: string
          decided_at?: string | null
          id?: string
          kind: string
          offer_id?: string | null
          payload?: NonNullable<Json>
          predicted?: number
          promo_id?: string | null
          run_id?: string | null
          shop_id: string
          status?: string
          title: string
          why: string
        }
        Update: {
          cost?: number
          created_at?: string
          decided_at?: string | null
          id?: string
          kind?: string
          offer_id?: string | null
          payload?: NonNullable<Json>
          predicted?: number
          promo_id?: string | null
          run_id?: string | null
          shop_id?: string
          status?: string
          title?: string
          why?: string
        }
        Relationships: [
          {
            foreignKeyName: "night_shift_ideas_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "night_shift_ideas_promo_id_fkey"
            columns: ["promo_id"]
            isOneToOne: false
            referencedRelation: "stamp_promos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "night_shift_ideas_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "night_shift_runs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "night_shift_ideas_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      night_shift_runs: {
        Row: {
          id: string
          notes: NonNullable<Json>
          ran_at: string
          shop_id: string
          stats: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: string
          notes?: NonNullable<Json>
          ran_at?: string
          shop_id: string
          stats?: NonNullable<Json>
        }
        Update: {
          id?: string
          notes?: NonNullable<Json>
          ran_at?: string
          shop_id?: string
          stats?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "night_shift_runs_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      night_shift_settings: {
        Row: {
          allow_birthday: boolean
          allow_boosts: boolean
          allow_offers: boolean
          allow_tuning: boolean
          enabled: boolean
          mode: string
          shop_id: string
          updated_at: string
          weekly_budget: number
        }
        ComputedFields: never
        Insert: {
          allow_birthday?: boolean
          allow_boosts?: boolean
          allow_offers?: boolean
          allow_tuning?: boolean
          enabled?: boolean
          mode?: string
          shop_id: string
          updated_at?: string
          weekly_budget?: number
        }
        Update: {
          allow_birthday?: boolean
          allow_boosts?: boolean
          allow_offers?: boolean
          allow_tuning?: boolean
          enabled?: boolean
          mode?: string
          shop_id?: string
          updated_at?: string
          weekly_budget?: number
        }
        Relationships: [
          {
            foreignKeyName: "night_shift_settings_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: true
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      night_shift_targets: {
        Row: {
          created_at: string
          held_back: boolean
          membership_id: string
          offer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          held_back: boolean
          membership_id: string
          offer_id: string
        }
        Update: {
          created_at?: string
          held_back?: boolean
          membership_id?: string
          offer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "night_shift_targets_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "night_shift_targets_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      offer_requests: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          id: string
          membership_id: string
          offer_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string
          id?: string
          membership_id: string
          offer_id: string
          status?: string
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          membership_id?: string
          offer_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "offer_requests_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_requests_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      offer_uses: {
        Row: {
          bill: number | null
          created_at: string
          id: string
          membership_id: string
          offer_id: string
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          bill?: number | null
          created_at?: string
          id?: string
          membership_id: string
          offer_id: string
          used_by?: string | null
        }
        Update: {
          bill?: number | null
          created_at?: string
          id?: string
          membership_id?: string
          offer_id?: string
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "offer_uses_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_uses_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
        ]
      }
      offers: {
        Row: {
          audience: string
          cost_per_use: number | null
          created_at: string
          days_of_week: number[] | null
          end_time: string | null
          ends_at: string
          free_item: string | null
          id: string
          item: string | null
          kind: string
          limit_kind: string
          limit_n: number | null
          min_spend: number | null
          name: string
          night_shift: boolean
          require_code: boolean
          shop_id: string
          start_time: string | null
          starts_at: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          audience?: string
          cost_per_use?: number | null
          created_at?: string
          days_of_week?: number[] | null
          end_time?: string | null
          ends_at: string
          free_item?: string | null
          id?: string
          item?: string | null
          kind: string
          limit_kind?: string
          limit_n?: number | null
          min_spend?: number | null
          name: string
          night_shift?: boolean
          require_code?: boolean
          shop_id: string
          start_time?: string | null
          starts_at: string
          value?: number | null
        }
        Update: {
          audience?: string
          cost_per_use?: number | null
          created_at?: string
          days_of_week?: number[] | null
          end_time?: string | null
          ends_at?: string
          free_item?: string | null
          id?: string
          item?: string | null
          kind?: string
          limit_kind?: string
          limit_n?: number | null
          min_spend?: number | null
          name?: string
          night_shift?: boolean
          require_code?: boolean
          shop_id?: string
          start_time?: string | null
          starts_at?: string
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "offers_shop_id_fkey"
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
          code_format: string | null
          color_hex: string | null
          created_at: string | null
          id: string
          image_aspect: number | null
          image_back_aspect: number | null
          image_back_path: string | null
          image_path: string | null
          kind: string
          member_code: string | null
          pending_stamps: number
          shop_name: string
          stamps_needed: number
          transferred_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          code_format?: string | null
          color_hex?: string | null
          created_at?: string | null
          id?: string
          image_aspect?: number | null
          image_back_aspect?: number | null
          image_back_path?: string | null
          image_path?: string | null
          kind?: string
          member_code?: string | null
          pending_stamps?: number
          shop_name: string
          stamps_needed: number
          transferred_at?: string | null
          user_id?: string
        }
        Update: {
          category?: string
          code_format?: string | null
          color_hex?: string | null
          created_at?: string | null
          id?: string
          image_aspect?: number | null
          image_back_aspect?: number | null
          image_back_path?: string | null
          image_path?: string | null
          kind?: string
          member_code?: string | null
          pending_stamps?: number
          shop_name?: string
          stamps_needed?: number
          transferred_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      poster_designs: {
        Row: {
          color: string | null
          cta: string | null
          font: string
          headline: string | null
          height_in: number | null
          qr_frame: number
          qr_size: number
          qr_spot: number
          scheme: string
          shop_id: string
          size: string
          style: string
          tent_back: string | null
          tent_color: string | null
          tent_cta: string | null
          tent_font: string | null
          tent_headline: string | null
          tent_scheme: string | null
          tent_steps: boolean
          updated_at: string
          upload_aspect: number | null
          upload_path: string | null
          width_in: number | null
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          cta?: string | null
          font?: string
          headline?: string | null
          height_in?: number | null
          qr_frame?: number
          qr_size?: number
          qr_spot?: number
          scheme?: string
          shop_id: string
          size?: string
          style?: string
          tent_back?: string | null
          tent_color?: string | null
          tent_cta?: string | null
          tent_font?: string | null
          tent_headline?: string | null
          tent_scheme?: string | null
          tent_steps?: boolean
          updated_at?: string
          upload_aspect?: number | null
          upload_path?: string | null
          width_in?: number | null
        }
        Update: {
          color?: string | null
          cta?: string | null
          font?: string
          headline?: string | null
          height_in?: number | null
          qr_frame?: number
          qr_size?: number
          qr_spot?: number
          scheme?: string
          shop_id?: string
          size?: string
          style?: string
          tent_back?: string | null
          tent_color?: string | null
          tent_cta?: string | null
          tent_font?: string | null
          tent_headline?: string | null
          tent_scheme?: string | null
          tent_steps?: boolean
          updated_at?: string
          upload_aspect?: number | null
          upload_path?: string | null
          width_in?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "poster_designs_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: true
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          display_name: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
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
      receipts: {
        Row: {
          bill: number | null
          created_at: string
          membership_id: string | null
          receipt_key: string
          shop_id: string
        }
        ComputedFields: never
        Insert: {
          bill?: number | null
          created_at?: string
          membership_id?: string | null
          receipt_key: string
          shop_id: string
        }
        Update: {
          bill?: number | null
          created_at?: string
          membership_id?: string | null
          receipt_key?: string
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipts_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receipts_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
          level_id: string | null
          membership_id: string
          redeemed_by: string | null
          reward: string
          stamps_used: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          level_id?: string | null
          membership_id: string
          redeemed_by?: string | null
          reward: string
          stamps_used: number
        }
        Update: {
          created_at?: string | null
          id?: string
          level_id?: string | null
          membership_id?: string
          redeemed_by?: string | null
          reward?: string
          stamps_used?: number
        }
        Relationships: [
          {
            foreignKeyName: "redemptions_level_id_fkey"
            columns: ["level_id"]
            isOneToOne: false
            referencedRelation: "reward_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "redemptions_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_levels: {
        Row: {
          cost: number | null
          created_at: string
          id: string
          name: string
          points: number
          shop_id: string
        }
        ComputedFields: never
        Insert: {
          cost?: number | null
          created_at?: string
          id?: string
          name: string
          points: number
          shop_id: string
        }
        Update: {
          cost?: number | null
          created_at?: string
          id?: string
          name?: string
          points?: number
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_levels_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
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
        ComputedFields: never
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
        ComputedFields: never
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
          is_demo: boolean
          is_test: boolean
          name: string
          paused_at: string | null
          timezone: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          category: string
          color_hex?: string
          created_at?: string | null
          hours?: string | null
          id?: string
          is_demo?: boolean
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
          is_demo?: boolean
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
          earn_type: string
          id: string
          max_stamps_per_visit: number
          min_spend: number
          points_expire_months: number | null
          points_per_dollar: number
          reward: string
          reward_cost: number | null
          shop_id: string
          spend_per_visit: number | null
          stamps_needed: number
        }
        ComputedFields: never
        Insert: {
          cooldown_minutes?: number
          earn_type?: string
          id?: string
          max_stamps_per_visit?: number
          min_spend?: number
          points_expire_months?: number | null
          points_per_dollar?: number
          reward: string
          reward_cost?: number | null
          shop_id: string
          spend_per_visit?: number | null
          stamps_needed: number
        }
        Update: {
          cooldown_minutes?: number
          earn_type?: string
          id?: string
          max_stamps_per_visit?: number
          min_spend?: number
          points_expire_months?: number | null
          points_per_dollar?: number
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
          night_shift: boolean
          shop_id: string
          start_time: string | null
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          days_of_week?: number[] | null
          end_time?: string | null
          ends_at: string
          id?: string
          multiplier?: number
          name: string
          night_shift?: boolean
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
          night_shift?: boolean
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
          bill: number | null
          created_at: string | null
          given_by: string | null
          id: string
          membership_id: string
          reason: string
          visit_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          bill?: number | null
          created_at?: string | null
          given_by?: string | null
          id?: string
          membership_id: string
          reason?: string
          visit_id?: string | null
        }
        Update: {
          amount?: number
          bill?: number | null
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
        ComputedFields: never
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
        Args: {
          m: Omit<
            Database["public"]["Tables"]["memberships"]["Row"],
            Database["public"]["Tables"]["memberships"]["ComputedFields"]
          >
        }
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
      card_offers: {
        Args: { p_member_number: string; p_shop_id: string }
        Returns: {
          free_item: string
          id: string
          item: string
          kind: string
          min_spend: number
          name: string
          pending_code: string
          require_code: boolean
          value: number
        }[]
      }
      claim_invites: { Args: Record<PropertyKey, never>; Returns: number }
      cleanup_demo: { Args: Record<PropertyKey, never>; Returns: undefined }
      complete_transfer: {
        Args: { p_code: string; p_confirmed: number; p_shop_id: string }
        Returns: number
      }
      convert_balances: {
        Args: {
          p_from_needed: number
          p_mode: string
          p_shop_id: string
          p_to_needed: number
        }
        Returns: number
      }
      counter_card: {
        Args: { p_member_number: string; p_shop_id: string }
        Returns: {
          balance: number
          earn_type: string
          max_per_visit: number
          member_number: string
          membership_id: string
          min_spend: number
          multiplier: number
          note: string
          pending_code: string
          points_per_dollar: number
          reward: string
          stamps_needed: number
        }[]
      }
      counter_waiting: {
        Args: { p_shop_id: string }
        Returns: {
          created_at: string
          detail: number
          expires_at: string
          kind: string
          member_number: string
          ref: string
        }[]
      }
      create_demo_shop: { Args: Record<PropertyKey, never>; Returns: string }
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
      demo_ask_ok: { Args: { p_shop_id: string }; Returns: boolean }
      demo_visit: {
        Args: {
          p_at: string
          p_bonus?: number
          p_by: string
          p_card: string
          p_n: number
        }
        Returns: undefined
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
      give_points: {
        Args: {
          p_bill: number
          p_member_number: string
          p_receipt_key?: string
        }
        Returns: number
      }
      give_stamps: {
        Args: { p_count?: number; p_member_number: string }
        Returns: number
      }
      hide_membership: { Args: { p_membership_id: string }; Returns: undefined }
      in_birthday_week: {
        Args: { p_days?: number; p_tz: string; p_user_id: string }
        Returns: boolean
      }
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
      my_offers: {
        Args: { p_membership_id: string }
        Returns: {
          days_of_week: number[]
          end_time: string
          ends_at: string
          free_item: string
          id: string
          item: string
          kind: string
          limit_kind: string
          limit_n: number
          min_spend: number
          name: string
          require_code: boolean
          start_time: string
          value: number
        }[]
      }
      night_shift_all: { Args: Record<PropertyKey, never>; Returns: number }
      night_shift_apply_idea: {
        Args: { p_idea_id: string }
        Returns: undefined
      }
      night_shift_decide: {
        Args: { p_approve: boolean; p_idea_id: string }
        Returns: string
      }
      night_shift_plan: { Args: { p_shop_id: string }; Returns: string }
      night_shift_proof: { Args: { p_shop_id: string }; Returns: Json }
      offer_ok: {
        Args: {
          p_card: Omit<
            Database["public"]["Tables"]["memberships"]["Row"],
            Database["public"]["Tables"]["memberships"]["ComputedFields"]
          >
          p_offer: Omit<
            Database["public"]["Tables"]["offers"]["Row"],
            Database["public"]["Tables"]["offers"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      offer_results: {
        Args: { p_shop_id: string }
        Returns: {
          came_back: number
          ends_at: string
          est_cost: number
          expected: number
          id: string
          kind: string
          name: string
          new_members: number
          people: number
          starts_at: string
          uses: number
          visits: number
        }[]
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
        Args: {
          p_card: Omit<
            Database["public"]["Tables"]["memberships"]["Row"],
            Database["public"]["Tables"]["memberships"]["ComputedFields"]
          >
        }
        Returns: number
      }
      redeem_level: {
        Args: { p_level_id: string; p_member_number: string }
        Returns: number
      }
      redeem_reward: { Args: { p_member_number: string }; Returns: number }
      remove_member: {
        Args: { p_shop_id: string; p_user_id: string }
        Returns: undefined
      }
      request_offer: {
        Args: { p_membership_id: string; p_offer_id: string }
        Returns: string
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
      shop_birthdays: { Args: { p_shop_id: string }; Returns: Json }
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
      undo_last: { Args: { p_member_number: string }; Returns: number }
      use_offer: {
        Args: {
          p_bill?: number
          p_code?: string
          p_member_number: string
          p_offer_id: string
        }
        Returns: string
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
