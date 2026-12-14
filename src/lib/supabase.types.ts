export type Json = string | number | boolean | null | { [key: string]: Json } | Json[];

export type Database = {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          display_name: string | null;
          avatar_url: string | null;
          preferred_language: 'br' | 'en' | 'es' | 'de';
          is_test_user: boolean;
          is_friend: boolean | null;
          role: 'normal' | 'manager' | 'godlike';
          created_at: string;
          wacken_years: number[];
          country: string | null;
          special_badges: string[];
          wacken_arrival_day: string | null;
          active_festival_id: string | null;
        };
        Insert: {
          id?: string;
          email: string;
          display_name?: string | null;
          avatar_url?: string | null;
          preferred_language?: 'br' | 'en' | 'es' | 'de';
          is_test_user?: boolean;
          is_friend?: boolean | null;
          role?: 'normal' | 'manager' | 'godlike';
          created_at?: string;
          wacken_years?: number[];
          country?: string | null;
          special_badges?: string[];
          wacken_arrival_day?: string | null;
          active_festival_id?: string | null;
        };
        Update: {
          id?: string;
          email?: string;
          display_name?: string | null;
          avatar_url?: string | null;
          preferred_language?: 'br' | 'en' | 'es' | 'de';
          is_test_user?: boolean;
          is_friend?: boolean | null;
          role?: 'normal' | 'manager' | 'godlike';
          created_at?: string;
          wacken_years?: number[];
          country?: string | null;
          special_badges?: string[];
          wacken_arrival_day?: string | null;
          active_festival_id?: string | null;
        };
        Relationships: [];
      };
      festivals: {
        Row: {
          id: string;
          slug: string;
          name: string;
          timezone: string;
          starts_at: string;
          ends_at: string;
          features: Json;
          cache_version: string;
          closed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          timezone?: string;
          starts_at: string;
          ends_at: string;
          features?: Json;
          cache_version?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: string;
          timezone?: string;
          starts_at?: string;
          ends_at?: string;
          features?: Json;
          cache_version?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      festival_memberships: {
        Row: {
          user_id: string;
          festival_id: string;
          opted_in_at: string;
        };
        Insert: {
          user_id: string;
          festival_id: string;
          opted_in_at?: string;
        };
        Update: {
          user_id?: string;
          festival_id?: string;
          opted_in_at?: string;
        };
        Relationships: [];
      };
      bands: {
        Row: {
          id: string;
          festival_id: string;
          slot_id: string | null;
          name: string;
          stage: string | null;
          start_time: string | null;
          end_time: string | null;
          image_url: string | null;
          genre: string | null;
          category: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          festival_id: string;
          slot_id?: string | null;
          name: string;
          stage: string | null;
          start_time: string | null;
          end_time: string | null;
          image_url?: string | null;
          genre?: string | null;
          category?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          festival_id?: string;
          slot_id?: string | null;
          name?: string;
          stage?: string | null;
          start_time?: string | null;
          end_time?: string | null;
          image_url?: string | null;
          genre?: string | null;
          category?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      user_picks: {
        Row: {
          user_id: string;
          band_id: string;
          festival_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          band_id: string;
          festival_id: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          band_id?: string;
          festival_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      user_presence: {
        Row: {
          user_id: string;
          is_camping: boolean;
          is_at_metal_place?: boolean;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          is_camping?: boolean;
          is_at_metal_place?: boolean;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          is_camping?: boolean;
          is_at_metal_place?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      announcements: {
        Row: {
          id: string;
          festival_id: string;
          author_id: string;
          content: string;
          created_at: string;
          deleted_at: string | null;
          is_pinned: boolean;
        };
        Insert: {
          id?: string;
          festival_id: string;
          author_id: string;
          content: string;
          created_at?: string;
          deleted_at?: string | null;
          is_pinned?: boolean;
        };
        Update: {
          id?: string;
          festival_id?: string;
          author_id?: string;
          content?: string;
          created_at?: string;
          deleted_at?: string | null;
          is_pinned?: boolean;
        };
        Relationships: [];
      };
      announcement_reactions: {
        Row: {
          announcement_id: string;
          user_id: string;
          emoji: string;
          created_at: string;
        };
        Insert: {
          announcement_id: string;
          user_id: string;
          emoji: string;
          created_at?: string;
        };
        Update: {
          announcement_id?: string;
          user_id?: string;
          emoji?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      blocked_posters: {
        Row: {
          user_id: string;
          blocked_by: string;
          blocked_at: string;
        };
        Insert: {
          user_id: string;
          blocked_by: string;
          blocked_at?: string;
        };
        Update: {
          user_id?: string;
          blocked_by?: string;
          blocked_at?: string;
        };
        Relationships: [];
      };
      metal_place_config: {
        Row: {
          id: number;
          label: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: number;
          label?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: number;
          label?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      metal_place_windows: {
        Row: {
          id: string;
          festival_day: number;
          start_time: string;
          end_time: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          festival_day: number;
          start_time: string;
          end_time: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          festival_day?: number;
          start_time?: string;
          end_time?: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      live_band_test_config: {
        Row: {
          id?: number;
          band_id?: string | null;
          enabled?: boolean;
          updated_by?: string;
          updated_at?: string;
        };
        Insert: {
          id?: number;
          band_id?: string | null;
          enabled?: boolean;
          updated_by?: string;
          updated_at?: string;
        };
        Update: {
          id?: number;
          band_id?: string | null;
          enabled?: boolean;
          updated_by?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      app_settings: {
        Row: {
          id: string;
          registration_enabled: boolean;
          duck_enabled: boolean;
          playlist_testing: boolean;
          moshsplit_enabled: boolean;
          badges_enabled: boolean;
          camping_latitude: number | null;
          camping_longitude: number | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          registration_enabled?: boolean;
          duck_enabled?: boolean;
          playlist_testing?: boolean;
          moshsplit_enabled?: boolean;
          badges_enabled?: boolean;
          camping_latitude?: number | null;
          camping_longitude?: number | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          registration_enabled?: boolean;
          duck_enabled?: boolean;
          playlist_testing?: boolean;
          moshsplit_enabled?: boolean;
          badges_enabled?: boolean;
          camping_latitude?: number | null;
          camping_longitude?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      app_config: {
        Row: {
          key: string;
          value: string;
        };
        Insert: {
          key: string;
          value: string;
        };
        Update: {
          key?: string;
          value?: string;
        };
        Relationships: [];
      };
      user_missed_bands: {
        Row: {
          user_id: string;
          band_id: string;
          marked_at: string;
        };
        Insert: {
          user_id: string;
          band_id: string;
          marked_at?: string;
        };
        Update: {
          user_id?: string;
          band_id?: string;
          marked_at?: string;
        };
        Relationships: [];
      };
      user_band_ratings: {
        Row: {
          user_id: string;
          band_id: string;
          score: number;
          rated_at: string;
        };
        Insert: {
          user_id: string;
          band_id: string;
          score: number;
          rated_at?: string;
        };
        Update: {
          user_id?: string;
          band_id?: string;
          score?: number;
          rated_at?: string;
        };
        Relationships: [];
      };
      duck_quacks: {
        Row: {
          id: string;
          user_id: string;
          band_id: string;
          quacked_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          band_id: string;
          quacked_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          band_id?: string;
          quacked_at?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          endpoint?: string;
          p256dh?: string;
          auth?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      set_user_role: {
        Args: { target_user_id: string; new_role: string };
        Returns: void;
      };
      close_festival: {
        Args: { p_festival_id: string };
        Returns: void;
      };
      reopen_festival: {
        Args: { p_festival_id: string };
        Returns: void;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
