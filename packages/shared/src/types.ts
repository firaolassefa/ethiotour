/**
 * Shared TypeScript interfaces and enums for the AI-Based Smart Tour and
 * Tourism Management System.
 *
 * These types are shared between the frontend (Next.js) and the backend
 * (Express) via the @smart-tourism/shared package.
 */

// ─── Enums ────────────────────────────────────────────────────────────────────

/** User roles enforced by JWT claims and RBAC middleware. */
export enum Role {
  TOURIST = "TOURIST",
  SERVICE_PROVIDER = "SERVICE_PROVIDER",
  ADMIN = "ADMIN",
}

/** Booking lifecycle states. */
export enum BookingStatus {
  PENDING = "PENDING",
  CONFIRMED = "CONFIRMED",
  REJECTED = "REJECTED",
  CANCELLED = "CANCELLED",
}

/** Service provider account verification states. */
export enum ProviderStatus {
  PENDING = "PENDING",
  VERIFIED = "VERIFIED",
  REJECTED = "REJECTED",
}

/** Service listing publication states. */
export enum ListingStatus {
  PENDING = "PENDING",
  ACTIVE = "ACTIVE",
  REJECTED = "REJECTED",
}

/** Categories for service listings. */
export enum ListingCategory {
  ACCOMMODATION = "ACCOMMODATION",
  TOUR_PACKAGE = "TOUR_PACKAGE",
  TRANSPORTATION = "TRANSPORTATION",
}

/** Sentiment classification labels for tourist reviews. */
export enum Sentiment {
  POSITIVE = "POSITIVE",
  NEGATIVE = "NEGATIVE",
  NEUTRAL = "NEUTRAL",
}

/** Platform notification event types. */
export enum NotificationType {
  BOOKING_CREATED = "BOOKING_CREATED",
  BOOKING_CONFIRMED = "BOOKING_CONFIRMED",
  BOOKING_REJECTED = "BOOKING_REJECTED",
  BOOKING_CANCELLED = "BOOKING_CANCELLED",
  PROVIDER_VERIFIED = "PROVIDER_VERIFIED",
  PROVIDER_REJECTED = "PROVIDER_REJECTED",
  LISTING_APPROVED = "LISTING_APPROVED",
  LISTING_REJECTED = "LISTING_REJECTED",
  REVIEW_REMOVED = "REVIEW_REMOVED",
  ACCOUNT_DEACTIVATED = "ACCOUNT_DEACTIVATED",
}

/** Service provider business categories. */
export enum BusinessType {
  HOTEL = "HOTEL",
  TOUR_OPERATOR = "TOUR_OPERATOR",
  TRANSPORTATION = "TRANSPORTATION",
}

/** Chat message author roles for the AI chatbot. */
export enum ChatRole {
  USER = "USER",
  ASSISTANT = "ASSISTANT",
}

// ─── Supporting value types ───────────────────────────────────────────────────

/** GPS coordinates for a destination or location. */
export interface Coordinates {
  lat: number;
  lng: number;
}

/** Budget range expressed as minimum and maximum amounts (in USD or local currency). */
export interface BudgetRange {
  min: number;
  max: number;
}

/** Preferred travel date window for a tourist. */
export interface TravelDates {
  from: string; // ISO 8601 date string
  to: string; // ISO 8601 date string
}

/** Emergency service contact for a destination. */
export interface EmergencyContact {
  name: string;
  phone: string;
}

/** Contact information for a service provider. */
export interface ContactInfo {
  email: string;
  phone: string;
  address?: string;
}

/** Tour guide information attached to a tour package listing. */
export interface GuideInfo {
  name: string;
  experience: string; // e.g. "5 years"
  languages: string[]; // e.g. ["English", "Amharic"]
  contact: string; // phone or email
}

/** A single availability slot for a service listing. */
export interface AvailabilitySlot {
  date: string; // ISO 8601 date string
  capacity: number;
  booked: number;
}

// ─── Core domain interfaces ───────────────────────────────────────────────────

/**
 * Tourist profile.
 * Corresponds to the `Tourist` Prisma model joined with the `User` email.
 */
export interface Tourist {
  id: string;
  userId: string;
  name: string;
  email: string;
  age?: number;
  preferredActivities: string[];
  budgetRange: BudgetRange;
  preferredTravelDates?: TravelDates;
  preferredDestinations: string[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Service provider profile.
 * Corresponds to the `ServiceProvider` Prisma model joined with the `User` email.
 */
export interface ServiceProvider {
  id: string;
  userId: string;
  businessName: string;
  businessType: BusinessType;
  contactInfo: ContactInfo;
  docUrls: string[];
  status: ProviderStatus;
  createdAt: string;
  updatedAt: string;
}

/**
 * Tourist destination managed by administrators.
 * Corresponds to the `Destination` Prisma model.
 */
export interface Destination {
  id: string;
  name: string;
  description: string;
  category: string;
  region: string;
  coordinates: Coordinates;
  images: string[];
  activities: string[];
  averageRating: number;
  emergencyContacts: EmergencyContact[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * A booking made by a tourist for an accommodation or tour package.
 * Corresponds to the `Booking` Prisma model.
 */
export interface Booking {
  id: string;
  touristId: string;
  listingId: string;
  status: BookingStatus;
  startDate: string; // ISO 8601 date string
  endDate: string; // ISO 8601 date string
  guestCount: number;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * A single day entry within a generated itinerary.
 */
export interface ItineraryDay {
  day: number; // 1-indexed
  activities: string[];
  accommodation: string;
  estimatedCost: number;
  notes: string;
}

/**
 * A day-by-day travel itinerary generated by the AI Trip Planner.
 * Corresponds to the `Itinerary` Prisma model.
 */
export interface Itinerary {
  id: string;
  touristId: string;
  destination: string;
  startDate: string; // ISO 8601 date string
  durationDays: number;
  budget: number;
  days: ItineraryDay[];
  totalEstimatedCost: number;
  savedAt?: string; // ISO 8601 timestamp — set when the tourist saves the itinerary
  createdAt: string;
}

/**
 * A tourist review for a destination or service listing.
 * Corresponds to the `Review` Prisma model.
 */
export interface Review {
  id: string;
  touristId: string;
  bookingId: string;
  targetId: string; // listingId or destinationId
  targetType: "DESTINATION" | "LISTING";
  rating: number; // 1–5
  text: string;
  sentiment: Sentiment;
  isVisible: boolean;
  createdAt: string;
}

/**
 * A service listing (accommodation, tour package, or transportation option)
 * created by a service provider.
 * Corresponds to the `ServiceListing` Prisma model.
 */
export interface ServiceListing {
  id: string;
  providerId: string;
  name: string;
  description: string;
  category: ListingCategory;
  price: number;
  destinationId?: string;
  status: ListingStatus;
  availableDates: AvailabilitySlot[];
  amenities: string[];
  images: string[];
  guideInfo?: GuideInfo; // Only for TOUR_PACKAGE
  rejectionReason?: string;
  averageRating?: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * A platform notification persisted to the database and pushed via Socket.io.
 * Corresponds to the `Notification` Prisma model.
 */
export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  message: string;
  isRead: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

/**
 * A single message within an AI chatbot session.
 * Corresponds to the `ChatMessage` Prisma model.
 */
export interface ChatMessage {
  id: string;
  sessionId: string;
  role: ChatRole;
  content: string;
  createdAt: string;
}

// ─── API response/request shapes ─────────────────────────────────────────────

/** Standard API success response envelope. */
export interface ApiResponse<T = unknown> {
  success: true;
  data: T;
}

/** Standard API error response envelope. */
export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

/** Pagination metadata included in list responses. */
export interface PaginationMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** Paginated list response envelope. */
export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: PaginationMeta;
}

// ─── AI-specific shapes ───────────────────────────────────────────────────────

/** A single destination recommendation from the AI Recommendation Engine. */
export interface DestinationRecommendation {
  destinationId: string;
  destination: Destination;
  reason: string;
  matchScore: number; // 0–1
}

/** Response from the Language Assistant for a supported phrase. */
export interface TranslationResult {
  translation: string;
  category: string;
}

/** Response from the Language Assistant for an unsupported phrase. */
export interface TranslationError {
  error: "PHRASE_NOT_AVAILABLE";
  suggestions: string[];
}

/** Union type for Language Assistant responses. */
export type TranslationResponse = TranslationResult | TranslationError;

/** JWT token pair returned after login or registration. */
export interface TokenPair {
  accessToken: string;
  expiresIn: number; // seconds
}
