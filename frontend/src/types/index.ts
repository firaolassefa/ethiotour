// Shared domain types for the Smart Tourism Management System

export type Role = "TOURIST" | "SERVICE_PROVIDER" | "ADMIN";
export type BookingStatus = "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELLED";
export type ProviderStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type ListingStatus = "PENDING" | "ACTIVE" | "REJECTED";
export type ListingCategory =
  | "ACCOMMODATION"
  | "TOUR_PACKAGE"
  | "TRANSPORTATION";
export type Sentiment = "POSITIVE" | "NEGATIVE" | "NEUTRAL";
export type NotificationType =
  | "BOOKING_CREATED"
  | "BOOKING_CONFIRMED"
  | "BOOKING_REJECTED"
  | "BOOKING_CANCELLED"
  | "PROVIDER_VERIFIED"
  | "PROVIDER_REJECTED"
  | "LISTING_APPROVED"
  | "LISTING_REJECTED"
  | "REVIEW_REMOVED"
  | "ACCOUNT_DEACTIVATED"
  | "PAYMENT_COMPLETED"
  | "PAYMENT_FAILED";
export type BusinessType = "HOTEL" | "TOUR_OPERATOR" | "TRANSPORTATION";
export type ChatRole = "USER" | "ASSISTANT";
export type PaymentStatus = "PENDING" | "COMPLETED" | "FAILED" | "REFUNDED";

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  message: string;
  isRead: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  role: Role;
  email: string;
  name: string;
}
