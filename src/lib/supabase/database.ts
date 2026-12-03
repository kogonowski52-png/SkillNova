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
        revoked_at: string | null;
        expires_at: string | null;
      }>;
    };
    Views: Empty;
    Functions: {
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
