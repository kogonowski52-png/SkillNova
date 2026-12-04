import type { Course } from "./course";

export interface PublicCatalogReader {
  list(): Promise<readonly Course[]>;
  findBySlug(slug: string): Promise<Course | null>;
}

export interface StudentIdentityProvider {
  authenticatedStudent(): Promise<{ id: string } | null>;
}

/** Resolve access on the server before authorizing a download. */
export interface LearningAccessProvider {
  mayReadCourse(studentId: string, courseId: string): Promise<boolean>;
}

export interface PrivateMaterialProvider {
  issueReadUrl(objectKey: string, ttlSeconds: number): Promise<URL>;
}

export type PaymentStatus =
  "pending" | "paid" | "failed" | "cancelled" | "expired";
export type PaymentMethod = "blik" | "transfer" | "card";

export interface PaymentSession {
  orderId: string;
  attemptId: string;
  amount: number;
  currency: "PLN";
  method: PaymentMethod;
  idempotencyKey: string;
}

export interface PaymentEvent {
  provider: string;
  environment: "test" | "production";
  eventId: string;
  orderId: string;
  attemptId: string;
  sessionId: string;
  amount: number;
  currency: string;
  type: Exclude<PaymentStatus, "pending">;
}

/** An adapter authenticates and normalizes events. Persisting them is the order service's responsibility. */
export interface PaymentProvider {
  createSession(
    attempt: PaymentSession,
  ): Promise<{ providerSessionId: string; checkoutUrl: URL }>;
  getStatus(providerSessionId: string): Promise<PaymentStatus | null>;
  verifyWebhook(body: Uint8Array, headers: Headers): PaymentEvent | null;
  refund?(request: {
    providerSessionId: string;
    amount: number;
    idempotencyKey: string;
  }): Promise<{ reference: string }>;
}
