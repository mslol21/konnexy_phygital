export type InviteThemeId = 'inauguracao' | 'aniversario' | 'natal' | 'clube';

export interface PublicInviteDTO {
  slug: string;
  store_name: string;
  logo_url: string | null;
  theme: InviteThemeId;
  sender_name: string;
  title: string;
  message: string;
  event_date: string | null;
  photo_url: string | null;
}

export interface InviteMetricsDTO {
  opens_total: number;
  opens_30d: number;
  shares_total: number;
  shares_30d: number;
}

export interface TenantInviteManageDTO {
  tenant_id: string;
  slug: string;
  store_name: string;
  module_enabled: boolean;
  is_published: boolean;
  theme: InviteThemeId;
  sender_name: string;
  title: string;
  message: string;
  event_date: string | null;
  photo_url: string | null;
  updated_at: string | null;
  metrics: InviteMetricsDTO;
}

export interface SuperAdminInviteOverviewDTO {
  tenant_id: string;
  slug: string;
  store_name: string;
  module_enabled: boolean;
  is_published: boolean;
  theme: InviteThemeId;
  opens_30d: number;
  shares_30d: number;
}
