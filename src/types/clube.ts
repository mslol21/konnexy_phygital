export type WheelSlotKind = 'discount_percent' | 'gift' | 'try_again';
export type PrizeSource = 'wheel' | 'stamps';
export type PrizeStatus = 'pending' | 'redeemed' | 'expired';
export type ClubPinMode = 'daily' | 'fixed' | 'off';

export interface ClubSettings {
  tenant_id: string;
  is_active: boolean;
  stamp_goal: number;
  stamp_prize: string;
  welcome_text: string;
  require_whatsapp_code: boolean;
  pin_mode: ClubPinMode;
  fixed_pin: string | null;
  pin_salt?: string;
  created_at?: string;
  updated_at?: string;
}

export interface ClubWheelSlot {
  id: string;
  tenant_id: string;
  sort_order: number;
  label: string;
  kind: WheelSlotKind;
  value: number;
  weight: number;
  is_active: boolean;
  created_at?: string;
}

/**
 * Versão pública da fatia da roleta: omite `weight` (probabilidade) para o cliente final.
 */
export interface PublicClubWheelSlot {
  id: string;
  sort_order: number;
  label: string;
  kind: WheelSlotKind;
  value: number;
}

export interface ClubMember {
  id: string;
  tenant_id: string;
  name: string;
  whatsapp: string;
  stamps: number;
  total_visits: number;
  cycles_completed: number;
  created_at: string;
  last_visit_at: string | null;
}

export interface ClubPrize {
  id: string;
  tenant_id: string;
  member_id: string;
  visit_id: string | null;
  wheel_slot_id: string | null;
  source: PrizeSource;
  label: string;
  code: string;
  status: PrizeStatus;
  expires_at: string;
  created_at: string;
  redeemed_at: string | null;
  member_name?: string;
  member_whatsapp?: string;
}

export interface PublicClubStoreDTO {
  demo: boolean;
  tenant: {
    id: string;
    slug: string;
    name: string;
    nicho: string;
    logo_url: string | null;
    primary_color: string;
    whatsapp_feedback: string | null;
  };
  settings: {
    is_active: boolean;
    stamp_goal: number;
    stamp_prize: string;
    welcome_text: string;
    require_whatsapp_code: boolean;
    require_pin: boolean;
  };
  slots: PublicClubWheelSlot[];
}

export interface ClubMemberStateDTO {
  member: ClubMember;
  available_visit_id: string | null;
  cooldown_remaining_seconds: number;
  prizes: ClubPrize[];
  stamped?: boolean;
  needs_pin_to_stamp?: boolean;
  loyalty_prize_awarded?: ClubPrize | null;
}

export interface ClubDashboardDTO {
  period_days: number;
  has_panel_password: boolean;
  cashier_pin: {
    mode: ClubPinMode;
    current_pin: string | null;
    date_brt: string;
  };
  metrics: {
    total_members: number;
    visits_period: number;
    spins_period: number;
    prizes_pending: number;
    prizes_redeemed: number;
    prizes_expired: number;
  };
  settings: ClubSettings;
  slots: ClubWheelSlot[];
  members: ClubMember[];
  prizes: ClubPrize[];
}

export interface ClubAdminSummaryDTO {
  tenant_id: string;
  slug: string;
  name: string;
  is_active: boolean;
  has_panel_password: boolean;
  stamp_goal: number;
  total_members: number;
  total_visits: number;
  prizes_pending: number;
  prizes_redeemed: number;
}
