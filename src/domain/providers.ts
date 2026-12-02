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

/** The order service calculates the amount and validates the idempotency key before creating a session. */
export interface PaymentProvider {
  createSession(order: {
    id: string;
    grosze: number;
    currency: "PLN";
    idempotencyKey: string;
  }): Promise<{ providerSessionId: string; checkoutUrl: URL }>;
}
