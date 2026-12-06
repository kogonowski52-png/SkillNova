import type { AnswerValue, ExamState } from "@/domain/assessment";
import type { LessonKey } from "@/domain/learning";

export type Role = "student" | "editor" | "support" | "admin" | "superadmin";
export const roles = [
  "student",
  "editor",
  "support",
  "admin",
  "superadmin",
] as const;
export type Profile = {
  user_id: string;
  first_name: string;
  last_name: string | null;
  communication: boolean;
  created_at: string;
};
export type LegalDocument = {
  kind: "terms" | "privacy";
  version: string;
  title: string;
  body: string;
};

type Table<Row extends Record<string, unknown>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Update;
  Relationships: [];
};
type Rpc<Args, Returns> = { Args: Args; Returns: Returns };
type Empty = Record<PropertyKey, never>;

// Types for the public contract used by the app. Storage and Auth have SDK types.
export type Database = {
  public: {
    Tables: {
      profiles: Table<
        Profile,
        Partial<Pick<Profile, "first_name" | "last_name" | "communication">>
      >;
      user_roles: Table<{ user_id: string; role: Role }>;
      consents: Table<{
        id: number;
        user_id: string;
        kind: "terms" | "privacy" | "marketing";
        document_kind: "terms" | "privacy" | null;
        document_version: string | null;
        granted: boolean;
        recorded_at: string;
      }>;
      account_deletion_requests: Table<{
        id: string;
        user_id: string;
        state: "pending" | "completed" | "declined";
        requested_at: string;
      }>;
      enrollments: Table<{
        user_id: string;
        course_id: string;
        enrolled_at: string;
      }>;
      course_entitlements: Table<{
        user_id: string;
        course_id: string;
        source: "free_enrollment" | "admin" | "purchase" | "subscription";
        source_reference: string;
        granted_at: string;
        starts_at: string | null;
        revoked_at: string | null;
        expires_at: string | null;
      }>;
    };
    Views: Empty;
    Functions: {
      marketing_public: Rpc<{ place: string; target?: string }, unknown>;
      marketing_admin_read: Rpc<
        { section: string; page_no?: number; target?: string },
        unknown
      >;
      marketing_admin_write: Rpc<{ operation: string; data?: object }, unknown>;
      marketing_customer: Rpc<{ operation: string; payload?: object }, unknown>;
      offer_admin_list: Rpc<
        {
          section: string;
          search?: string;
          page_no?: number;
          status_filter?: string;
        },
        unknown
      >;
      offer_admin_product: Rpc<{ target: string }, unknown>;
      offer_admin_write: Rpc<
        { operation: string; target: string; payload: object },
        unknown
      >;
      offer_sales_report: Rpc<Empty, unknown>;
      learning_offers: Rpc<
        { section: string; target?: string; page_no?: number },
        unknown
      >;
      path_finish: Rpc<
        {
          target: string;
          given?: string;
          family?: string;
          confirmed?: boolean;
        },
        unknown
      >;
      path_project_approve: Rpc<{ target: string; reason: string }, unknown>;
      commerce_gateway_customer: Rpc<
        {
          operation: string;
          target: string;
          account_id: string;
          request_key?: string;
          selected_method?: string;
        },
        unknown
      >;
      commerce_gateway_admin: Rpc<
        { operation: string; target?: string },
        unknown
      >;
      commerce_claim_files: Rpc<
        {
          operation: string;
          claim: string;
          file?: string;
          payload?: Record<string, unknown>;
        },
        unknown
      >;
      commerce_finance_action: Rpc<
        { operation: string; payload?: Record<string, unknown> },
        unknown
      >;
      commerce_finance_read: Rpc<
        { operation: string; filters?: Record<string, unknown> },
        unknown
      >;
      commerce_limit: Rpc<
        { operation: string; payload?: Record<string, unknown> },
        unknown
      >;
      commerce_catalog: Rpc<
        { entries?: unknown; course_slug?: string },
        unknown
      >;
      commerce_cart: Rpc<
        { operation: string; payload?: Record<string, unknown> },
        unknown
      >;
      commerce_customer: Rpc<
        { section: string; target?: string; page_no?: number },
        unknown
      >;
      commerce_payment: Rpc<
        {
          operation: string;
          target: string;
          request_key?: string;
          selected_method?: string;
        },
        unknown
      >;
      commerce_machine: Rpc<
        { operation: string; raw: string; issued: number; signature: string },
        unknown
      >;
      commerce_admin: Rpc<
        { section: string; filters?: Record<string, unknown>; target?: string },
        unknown
      >;
      studio_production_categories: Rpc<Record<string, never>, unknown>;
      studio_move_lesson: Rpc<
        {
          target: string;
          edition: string;
          lesson_slug: string;
          destination: number;
          expected: number;
        },
        unknown
      >;
      studio_batch_enqueue: Rpc<
        { selection: { id: string; digest: string }[] },
        number
      >;
      project_package_info: Rpc<{ target: string }, unknown>;
      project_package_list: Rpc<
        { target: string; edition: string; section?: number; item?: number },
        unknown
      >;
      project_package_write: Rpc<
        { operation: string; payload: Record<string, unknown> },
        unknown
      >;
      studio_jobs_read: Rpc<{ filters?: Record<string, unknown> }, unknown>;
      studio_jobs_write: Rpc<
        { operation: string; payload: Record<string, unknown> },
        unknown
      >;
      studio_worker: Rpc<
        { operation: string; payload?: Record<string, unknown> },
        unknown
      >;
      studio_read: Rpc<
        { section: string; filters?: Record<string, unknown> },
        unknown
      >;
      studio_write: Rpc<
        { operation: string; payload: Record<string, unknown> },
        unknown
      >;
      admin_capabilities: Rpc<Empty, unknown>;
      admin_catalog: Rpc<
        { section: string; filters?: Record<string, unknown> },
        unknown
      >;
      admin_desk: Rpc<
        { section: string; filters?: Record<string, unknown> },
        unknown
      >;
      admin_content: Rpc<
        { section: string; filters?: Record<string, unknown> },
        unknown
      >;
      admin_assessments: Rpc<
        { section: string; filters?: Record<string, unknown> },
        unknown
      >;
      admin_media: Rpc<
        { section: string; filters?: Record<string, unknown> },
        unknown
      >;
      admin_catalog_update: Rpc<
        { operation: string; payload: Record<string, unknown> },
        unknown
      >;
      admin_desk_update: Rpc<
        { operation: string; payload: Record<string, unknown> },
        unknown
      >;
      admin_content_update: Rpc<
        { operation: string; payload: Record<string, unknown> },
        unknown
      >;
      admin_assessments_update: Rpc<
        { operation: string; payload: Record<string, unknown> },
        unknown
      >;
      admin_media_update: Rpc<
        { operation: string; payload: Record<string, unknown> },
        unknown
      >;
      admin_certificate_file: Rpc<{ document: string }, unknown>;
      analytics_record_local: Rpc<
        { raw: string; issued: number; signature: string },
        undefined
      >;
      analytics_local_report: Rpc<{ days: number }, unknown>;
      analytics_local_funnel: Rpc<{ days: number }, unknown>;
      website_sitemap_flags: Rpc<{ targets: string[] }, unknown>;
      website_seo: Rpc<{ path: string }, unknown>;
      platform_public_settings: Rpc<Empty, unknown>;
      website_public: Rpc<{ content_kind: string; target?: string }, unknown>;
      website_redirect: Rpc<{ path: string }, string | null>;
      support_self: Rpc<{ case_id?: string }, unknown>;
      support_self_send: Rpc<
        {
          case_id: string | null;
          category: string | null;
          title: string | null;
          body: string;
        },
        string
      >;
      assessments_for_course: Rpc<{ course_slug: string }, unknown>;
      assessment_overview: Rpc<Empty, unknown>;
      assessment_attempt: Rpc<{ attempt: string }, unknown>;
      assessment_start: Rpc<
        { course_slug: string; assessment_slug: string },
        string
      >;
      assessment_save: Rpc<
        {
          attempt: string;
          question: number;
          response: AnswerValue;
          marked: boolean;
          expected: number;
        },
        unknown
      >;
      assessment_finish: Rpc<{ attempt: string }, ExamState>;
      assessment_history: Rpc<
        {
          course_filter: string | null;
          status_filter: string | null;
          page_after: number;
        },
        unknown
      >;
      certificate_status: Rpc<{ attempt: string }, unknown>;
      certificate_claim: Rpc<
        { attempt: string; given: string; family: string; confirmed: boolean },
        string
      >;
      certificate_list: Rpc<Empty, unknown>;
      certificate_detail: Rpc<{ document: string }, unknown>;
      certificate_verify: Rpc<{ token: string }, unknown>;
      certificate_check_surname: Rpc<
        { token: string; candidate: string },
        "match" | "no_match" | "limited" | "unavailable"
      >;
      certificate_request_change: Rpc<
        { document: string; given: string; family: string; reason: string },
        boolean
      >;
      certificate_admin_queue: Rpc<Empty, unknown>;
      certificate_admin_change: Rpc<
        { request_id: string; decision: "accept" | "decline"; reason: string },
        boolean
      >;
      certificate_admin_revoke: Rpc<
        { document: string; reason: string },
        boolean
      >;
      lms_library: Rpc<Empty, unknown>;
      lms_outline: Rpc<{ course_slug: string }, unknown>;
      lms_enroll_free: Rpc<{ course_slug: string }, boolean>;
      lms_lesson: Rpc<LessonKey, unknown>;
      lms_progress: Rpc<
        LessonKey & { event: "open" | "complete" | "undo" },
        boolean
      >;
      lms_save_note: Rpc<
        LessonKey & { note_body: string; expected: number },
        unknown
      >;
      lms_bookmark: Rpc<LessonKey & { wanted: boolean }, boolean>;
      lms_report: Rpc<LessonKey & { report_body: string }, boolean>;
      lms_personal: Rpc<Empty, unknown>;
      lms_material_info: Rpc<{ material_id: string }, unknown>;
      get_public_catalog: Rpc<Empty, unknown>;
      get_public_sample: Rpc<{ course_slug: string }, string | null>;
      get_entitled_lesson: Rpc<{ course_slug: string }, string | null>;
      get_legal_documents: Rpc<Empty, LegalDocument[]>;
      get_favorite_slugs: Rpc<Empty, string[]>;
      merge_favorite_courses: Rpc<{ slugs: string[] }, string[]>;
      set_favorite_course: Rpc<
        { course_slug: string; wanted: boolean },
        string[]
      >;
      set_marketing_consent: Rpc<{ granted: boolean }, undefined>;
      request_account_deletion: Rpc<Empty, undefined>;
      export_account: Rpc<Empty, unknown>;
      get_material_key: Rpc<{ material_id: string }, string | null>;
      set_account_role: Rpc<{ target: string; new_role: Role }, undefined>;
      admin_grant_access: Rpc<
        { target_user: string; target_course: string },
        undefined
      >;
    };
    Enums: { account_role: Role };
    CompositeTypes: Empty;
  };
};
