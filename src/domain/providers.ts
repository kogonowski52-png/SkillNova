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

export interface PaymentReference {
  orderId: string;
  attemptId: string;
  accountId?: string;
  reference?: string;
}

export interface PaymentSession extends PaymentReference {
  amount: number;
  currency: "PLN";
  method: PaymentMethod;
  idempotencyKey: string;
}

export interface PaymentEvent {
  provider: string;
  environment: "test" | "production";
  eventId?: string;
  orderId?: string;
  attemptId?: string;
  accountId?: string;
  reference?: string;
  paymentId?: string;
  sessionId?: string;
  amount: number;
  currency: string;
  type: PaymentStatus;
}

export interface ProviderTransaction {
  reference: string;
  paymentId: string;
  sessionId?: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
}

export interface UnclassifiedProviderRead {
  observations: readonly {
    reference: string;
    paymentId: string;
    amount: number;
    rawStatus: string;
  }[];
}

export interface PaymentRefundRequest {
  accountId: string;
  paymentId: string;
  currency: "PLN";
  amount: number;
  idempotencyKey: string;
  reason: string;
}

/** Adapters authenticate and normalize events. The order service persists them. */
export interface PaymentProvider {
  capabilities(): {
    methods: readonly PaymentMethod[];
    statusRead: boolean;
    refunds: boolean;
  };
  createSession(attempt: PaymentSession): Promise<{
    providerSessionId?: string;
    paymentId?: string;
    checkoutUrl: URL;
    transaction?: ProviderTransaction;
  }>;
  getStatus(reference: string): Promise<PaymentStatus | null>;
  verifyWebhook(
    body: Uint8Array,
    headers: Headers,
  ): PaymentEvent | null | Promise<PaymentEvent | null>;
  reconcilePayment(
    reference: string,
  ): Promise<ProviderTransaction | UnclassifiedProviderRead | null>;
  refund?(request: PaymentRefundRequest): Promise<{
    reference: string;
    state: "queued" | "pending" | "failed" | "completed";
  }>;
}
