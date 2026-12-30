export type AppRole = "admin" | "collaborator" | "client";
export type PostStatus =
  | "idea" | "in_progress" | "in_design" | "internal_review" | "pending_client"
  | "changes_requested" | "approved" | "scheduled" | "published" | "archived";
export type PostFormat = "post" | "carousel" | "reel" | "story" | "video" | "other";
export type ProjectStatus = "planning" | "active" | "on_hold" | "done" | "cancelled";
export type TaskStatus = "todo" | "in_progress" | "review" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

export interface Profile {
  id: string; email: string; full_name: string | null; avatar_url: string | null;
  role: AppRole; is_active: boolean; created_at: string;
}

export interface LinkItem { label: string; url: string }
export interface LogoVariant { label: string; path: string }

export interface AgencySettings {
  id: number; trade_name: string; description: string | null; services: string | null;
  portfolio_url: string | null; website: string | null; instagram: string | null; facebook: string | null;
  tiktok: string | null; linkedin: string | null; whatsapp: string | null; whatsapp_message: string | null;
  email: string | null; phone: string | null; address: string | null; hours: string | null;
  contact_info: string | null; business_links: LinkItem[]; pdf_footer: string | null;
  logo_path: string | null; logo_variants: LogoVariant[]; updated_at: string;
  change_deadline_day: number; portal_package_message: string | null;
}

export interface Client {
  id: string; trade_name: string; legal_name: string | null; industry: string | null;
  description: string | null; contact_name: string | null; email: string | null; phone: string | null;
  whatsapp: string | null; website: string | null; address: string | null;
  status: "active" | "paused" | "archived"; start_date: string | null; accent_color: string | null;
  package_id: string | null; package_price: number | null; payment_frequency: "monthly" | "biweekly";
  package_since: string | null; greeting_name: string | null;
  created_at: string; updated_at: string;
}

export interface Package {
  id: string; name: string; summary: string | null; description: string | null; posts: number; reels: number;
  stories: number; carousels_max: number; price: number | null; position: number; active: boolean;
}
export interface PackageChange { id: string; client_id: string; from_package: string | null; to_package: string | null; price: number | null; effective_date: string; note: string | null; created_at: string }
export type PaymentStatus = "paid" | "pending" | "overdue" | "cancelled";
export interface Payment {
  id: string; client_id: string; concept: "package" | "ads" | "other"; description: string | null; period_start: string | null;
  due_date: string | null; amount: number; status: PaymentStatus; paid_at: string | null; method: string | null; created_at: string;
}

export interface ClientInternal { client_id: string; notes: string | null; monthly_fee: number | null; internal_costs: string | null }

export interface ColorItem { name: string; hex: string }
export interface FontItem { name: string; usage: string }

export interface ClientBrand {
  client_id: string; logo_path: string | null; logo_variants: LogoVariant[]; colors: ColorItem[]; fonts: FontItem[];
  manual_path: string | null; photo_style: string | null; personality: string | null; tone: string | null;
  words_use: string | null; words_avoid: string | null; audience: string | null; buyer_persona: string | null;
  products: string | null; differentiators: string | null; business_goals: string | null; social_goals: string | null;
  visual_references: string | null;
}

export interface ClientMember {
  client_id: string; user_id: string; member_role: "collaborator" | "client";
  can_edit_content: boolean; can_manage_files: boolean; can_change_status: boolean; can_manage_tasks: boolean;
  profiles?: Profile;
}

export interface SocialAccount {
  id: string; client_id: string; platform: string; username: string | null; url: string | null;
  account_type: string | null; connection_status: "manual" | "connected" | "error" | "disconnected";
  owner_id: string | null; notes: string | null;
}

export interface Project {
  id: string; client_id: string; name: string; kind: string | null; description: string | null;
  objectives: string | null; owner_id: string | null; start_date: string | null; end_date: string | null;
  status: ProjectStatus; position: number; created_at: string;
  clients?: Pick<Client, "trade_name" | "accent_color">;
}

export interface Pillar { name: string; color?: string; description?: string }

export interface ContentMonth {
  id: string; client_id: string; project_id: string | null; year: number; month: number;
  title: string | null; objectives: string | null; pillars: Pillar[];
}

export interface Slide { id: string; text: string; copy_in?: string; reference?: string; image_path?: string | null; notes?: string }
export interface Scene { id: string; description: string; on_screen_text?: string; voice?: string; shooting_notes?: string }

export interface Post {
  id: string; client_id: string; month_id: string | null; project_id: string | null; number: number | null;
  grid_position: number; title: string; scheduled_date: string | null; scheduled_time: string | null;
  platform: string; format: PostFormat; pillar: string | null; objective: string | null; concept: string | null;
  hook: string | null; copy_in: string | null; copy_out: string | null; cta: string | null; hashtags: string | null;
  visual_references: string | null; script: string | null; production_notes: string | null; design_notes: string | null;
  music_reference: string | null; slides: Slide[]; scenes: Scene[]; cover_path: string | null; final_path: string | null;
  placeholder_color: string | null; owner_id: string | null; status: PostStatus; current_version: number;
  approved_version: number | null; approved_at: string | null; approved_by: string | null;
  publish_mode: "none" | "manual" | "api"; published_at: string | null; external_post_id: string | null;
  created_at: string; updated_at: string;
  clients?: Pick<Client, "trade_name" | "accent_color">;
}

export interface PostVersion { id: string; post_id: string; version: number; snapshot: Partial<Post>; created_at: string; created_by: string | null }
export interface Approval { id: string; post_id: string; version: number; decision: "approved" | "changes_requested"; comment: string | null; user_id: string; created_at: string; profiles?: Pick<Profile, "full_name" | "email"> }

export interface Comment {
  id: string; client_id: string | null; post_id: string | null; task_id: string | null; project_id: string | null;
  user_id: string; body: string; is_internal: boolean; post_version: number | null; created_at: string;
  profiles?: Pick<Profile, "full_name" | "email" | "role">;
}

export interface Task {
  id: string; client_id: string | null; project_id: string | null; post_id: string | null; title: string;
  description: string | null; owner_id: string | null; due_date: string | null; priority: TaskPriority;
  status: TaskStatus; position: number; created_at: string;
  clients?: Pick<Client, "trade_name"> | null;
}

export interface Asset {
  id: string; client_id: string | null; project_id: string | null; folder_id: string | null; name: string;
  category: string; tags: string[]; description: string | null; mime_type: string | null; size_bytes: number | null;
  width: number | null; height: number | null; storage_path: string; client_visible: boolean; created_at: string;
}
export interface AssetFolder { id: string; client_id: string | null; parent_id: string | null; name: string }
export interface Collection { id: string; client_id: string | null; name: string; description: string | null }

export interface Template { id: string; kind: string; name: string; description: string | null; data: Record<string, unknown>; created_at: string }

export interface DeliverableSections {
  cover: boolean; objectives: boolean; pillars: boolean; calendar: boolean; grid: boolean;
  posts: boolean; comments: boolean; approval: boolean;
}
export interface Deliverable {
  id: string; client_id: string; month_id: string | null; title: string; mode: "eccola" | "client" | "joint";
  sections: DeliverableSections; share_token: string; is_shared: boolean; client_visible: boolean;
  expires_at: string | null; created_at: string;
}

export interface Notification { id: string; type: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string }
export interface Activity { id: number; client_id: string | null; actor_id: string | null; entity: string; entity_id: string | null; action: string; summary: string | null; created_at: string; profiles?: Pick<Profile, "full_name" | "email"> | null }
