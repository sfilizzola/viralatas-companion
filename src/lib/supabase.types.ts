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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      announcement_reactions: {
        Row: {
          announcement_id: string
          created_at: string
          emoji: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          created_at?: string
          emoji: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          created_at?: string
          emoji?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reactions_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcement_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          author_id: string
          content: string
          created_at: string
          festival_id: string
          id: string
          is_pinned: boolean
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string
          festival_id: string
          id?: string
          is_pinned?: boolean
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          festival_id?: string
          id?: string
          is_pinned?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "announcements_festival_id_fkey"
            columns: ["festival_id"]
            isOneToOne: false
            referencedRelation: "festivals"
            referencedColumns: ["id"]
          },
        ]
      }
      app_config: {
        Row: {
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          badges_enabled: boolean
          camping_latitude: number | null
          camping_longitude: number | null
          duck_enabled: boolean
          id: string
          moshsplit_enabled: boolean
          playlist_testing: boolean
          registration_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          badges_enabled?: boolean
          camping_latitude?: number | null
          camping_longitude?: number | null
          duck_enabled?: boolean
          id?: string
          moshsplit_enabled?: boolean
          playlist_testing?: boolean
          registration_enabled?: boolean
          updated_at?: string
        }
        Update: {
          badges_enabled?: boolean
          camping_latitude?: number | null
          camping_longitude?: number | null
          duck_enabled?: boolean
          id?: string
          moshsplit_enabled?: boolean
          playlist_testing?: boolean
          registration_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      bands: {
        Row: {
          category: string | null
          created_at: string
          end_time: string | null
          festival_id: string
          genre: string | null
          id: string
          image_url: string | null
          name: string
          slot_id: string | null
          stage: string | null
          start_time: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          end_time?: string | null
          festival_id: string
          genre?: string | null
          id?: string
          image_url?: string | null
          name: string
          slot_id?: string | null
          stage?: string | null
          start_time?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          end_time?: string | null
          festival_id?: string
          genre?: string | null
          id?: string
          image_url?: string | null
          name?: string
          slot_id?: string | null
          stage?: string | null
          start_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bands_festival_id_fkey"
            columns: ["festival_id"]
            isOneToOne: false
            referencedRelation: "festivals"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_posters: {
        Row: {
          blocked_at: string
          blocked_by: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_at?: string
          blocked_by: string
          user_id: string
        }
        Update: {
          blocked_at?: string
          blocked_by?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocked_posters_blocked_by_fkey"
            columns: ["blocked_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_posters_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      duck_quacks: {
        Row: {
          band_id: string
          id: string
          quacked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          band_id: string
          id?: string
          quacked_at?: string
          user_id: string
        }
        Update: {
          band_id?: string
          id?: string
          quacked_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "duck_quacks_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
        ]
      }
      festival_memberships: {
        Row: {
          festival_id: string
          opted_in_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          festival_id: string
          opted_in_at?: string
          user_id: string
        }
        Update: {
          festival_id?: string
          opted_in_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "festival_memberships_festival_id_fkey"
            columns: ["festival_id"]
            isOneToOne: false
            referencedRelation: "festivals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "festival_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      festivals: {
        Row: {
          cache_version: string
          closed_at: string | null
          created_at: string
          ends_at: string
          features: NonNullable<Json>
          id: string
          name: string
          slug: string
          starts_at: string
          timezone: string
        }
        ComputedFields: never
        Insert: {
          cache_version?: string
          closed_at?: string | null
          created_at?: string
          ends_at: string
          features?: NonNullable<Json>
          id?: string
          name: string
          slug: string
          starts_at: string
          timezone?: string
        }
        Update: {
          cache_version?: string
          closed_at?: string | null
          created_at?: string
          ends_at?: string
          features?: NonNullable<Json>
          id?: string
          name?: string
          slug?: string
          starts_at?: string
          timezone?: string
        }
        Relationships: []
      }
      live_band_test_config: {
        Row: {
          band_id: string | null
          enabled: boolean
          id: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          band_id?: string | null
          enabled?: boolean
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          band_id?: string | null
          enabled?: boolean
          id?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "live_band_test_config_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_band_test_config_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      metal_place_config: {
        Row: {
          id: number
          label: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          label?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: number
          label?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      metal_place_windows: {
        Row: {
          created_at: string
          end_time: string
          festival_day: number
          id: string
          sort_order: number
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_time: string
          festival_day: number
          id?: string
          sort_order?: number
          start_time: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          end_time?: string
          festival_day?: number
          id?: string
          sort_order?: number
          start_time?: string
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      user_badge_history: {
        Row: {
          consolidated_at: string
          festival_name: string
          festival_slug: string
          festival_year: number
          id: string
          image_path: string
          label_key: string
          slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consolidated_at?: string
          festival_name?: string
          festival_slug?: string
          festival_year: number
          id?: string
          image_path: string
          label_key: string
          slug: string
          user_id: string
        }
        Update: {
          consolidated_at?: string
          festival_name?: string
          festival_slug?: string
          festival_year?: number
          id?: string
          image_path?: string
          label_key?: string
          slug?: string
          user_id?: string
        }
        Relationships: []
      }
      user_band_ratings: {
        Row: {
          band_id: string
          rated_at: string
          score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          band_id: string
          rated_at?: string
          score: number
          user_id: string
        }
        Update: {
          band_id?: string
          rated_at?: string
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_band_ratings_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_band_ratings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_missed_bands: {
        Row: {
          band_id: string
          marked_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          band_id: string
          marked_at?: string
          user_id: string
        }
        Update: {
          band_id?: string
          marked_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_missed_bands_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_missed_bands_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_picks: {
        Row: {
          band_id: string
          created_at: string
          festival_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          band_id: string
          created_at?: string
          festival_id: string
          user_id: string
        }
        Update: {
          band_id?: string
          created_at?: string
          festival_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_picks_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_picks_festival_id_fkey"
            columns: ["festival_id"]
            isOneToOne: false
            referencedRelation: "festivals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_picks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_presence: {
        Row: {
          is_at_metal_place: boolean
          is_camping: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          is_at_metal_place?: boolean
          is_camping?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          is_at_metal_place?: boolean
          is_camping?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_presence_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          active_festival_id: string | null
          avatar_url: string | null
          country: string | null
          created_at: string
          display_name: string | null
          email: string
          id: string
          is_friend: boolean | null
          is_test_user: boolean
          preferred_language: string
          role: string
          special_badges: string[]
          wacken_arrival_day: string | null
          wacken_years: number[]
        }
        ComputedFields: never
        Insert: {
          active_festival_id?: string | null
          avatar_url?: string | null
          country?: string | null
          created_at?: string
          display_name?: string | null
          email: string
          id: string
          is_friend?: boolean | null
          is_test_user?: boolean
          preferred_language?: string
          role?: string
          special_badges?: string[]
          wacken_arrival_day?: string | null
          wacken_years?: number[]
        }
        Update: {
          active_festival_id?: string | null
          avatar_url?: string | null
          country?: string | null
          created_at?: string
          display_name?: string | null
          email?: string
          id?: string
          is_friend?: boolean | null
          is_test_user?: boolean
          preferred_language?: string
          role?: string
          special_badges?: string[]
          wacken_arrival_day?: string | null
          wacken_years?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "users_active_festival_id_fkey"
            columns: ["active_festival_id"]
            isOneToOne: false
            referencedRelation: "festivals"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      band_attendance: {
        Row: {
          band_id: string | null
          going_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "user_picks_band_id_fkey"
            columns: ["band_id"]
            isOneToOne: false
            referencedRelation: "bands"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      close_festival: { Args: { p_festival_id: string }; Returns: undefined }
      is_festival_member: { Args: { p_festival_id: string }; Returns: boolean }
      reopen_festival: { Args: { p_festival_id: string }; Returns: undefined }
      set_user_role: {
        Args: { new_role: string; target_user_id: string }
        Returns: undefined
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
