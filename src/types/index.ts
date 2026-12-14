export type {
  Festival,
  FestivalFeatureKey,
  FestivalFeatures,
  FestivalMembership,
} from './festival';

export type UserRole = 'normal' | 'manager' | 'godlike';

export type Country = 'de' | 'es' | 'br' | 'us' | 'co' | 'be' | 'other';

export type User = {
  id: string;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  preferred_language: 'br' | 'en' | 'es' | 'de';
  is_test_user: boolean;
  is_friend?: boolean | null;
  role: UserRole;
  created_at: string;
  wacken_years: number[];
  country: Country | null;
  wacken_arrival_day?: string | null;
  active_festival_id?: string | null;
};

export type CrewUser = Pick<
  User,
  'id' | 'display_name' | 'avatar_url' | 'wacken_arrival_day' | 'is_friend'
> & {
  special_badges?: string[];
};

export type BandCategory = 'band' | 'ceremony';

export type Band = {
  id: string;
  festival_id: string;
  slot_id: string | null;
  name: string;
  stage: string | null;
  start_time: string | null;
  end_time: string | null;
  image_url: string | null;
  genre: string | null;
  category: BandCategory | null;
  /** Announcement timestamp — drives the `/now` planning "just announced" list. */
  created_at: string;
};

export type UserPick = {
  user_id: string;
  band_id: string;
  festival_id: string;
  created_at: string;
};

export type UserMissedBand = {
  user_id: string;
  band_id: string;
  marked_at: string;
};

export type BandRatingScore = 1 | 2 | 3 | 4 | 5;

export type UserBandRating = {
  user_id: string;
  band_id: string;
  score: BandRatingScore;
  rated_at: string;
};

export type UserBadgeHistory = {
  id?: string;
  user_id: string;
  festival_year: number;
  festival_slug: string;
  festival_name: string;
  slug: string;
  image_path: string;
  label_key: string;
  consolidated_at?: string;
};

export type UserPresence = {
  user_id: string;
  is_camping: boolean;
  is_at_metal_place?: boolean;
  updated_at: string;
};

export type Announcement = {
  id: string;
  festival_id: string;
  author_id: string;
  content: string;
  created_at: string;
  deleted_at: string | null;
  is_pinned: boolean;
};

export type BlockedPoster = {
  user_id: string;
  blocked_by: string;
  blocked_at: string;
};

export type UsefulLink = {
  title: string;
  url: string;
  icon?: string;
};

export type UsefulLinksFile = {
  /** Fallback when Active Festival has no dedicated list (or unknown slug). */
  links: UsefulLink[];
  /** Optional per-Festival overrides keyed by `festivals.slug`. */
  linksByFestival?: Record<string, UsefulLink[]>;
};

export type MetalPlaceWindow = {
  id: string;
  festival_day: number;
  start_time: string;
  end_time: string;
  sort_order?: number;
  created_at?: string;
  updated_at?: string;
};

export type MetalPlaceConfig = {
  id?: number;
  label?: string;
  windows: MetalPlaceWindow[];
  updated_by?: string;
  updated_at?: string;
};

export type LiveBandTestConfig = {
  id?: number;
  band_id?: string | null;
  enabled?: boolean;
  updated_by?: string;
  updated_at?: string;
};

export type CampLocation = {
  lat: number;
  lng: number;
};

export type AlertContext = {
  currentTime: string;
  festivalDay: number;
  triggeringUserId: string;
  crewPicks: {
    userId: string;
    displayName: string;
    picks: {
      bandId: string;
      bandName: string;
      stage: string;
      startTime: string;
      endTime: string;
    }[];
  }[];
  fullSchedule: Band[];
};
