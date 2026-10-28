/**
 * Notification service.
 *
 * Persists a notification to the database AND emits it to the connected
 * Socket.io client via `emitToUser`.
 *
 * The emitToUser import is lazy (dynamic require) to avoid a circular
 * dependency with notification.gateway.ts, which itself imports this service
 * indirectly via booking.service.ts → notification.service.ts.
 */

import { prisma } from "../lib/prisma";
import { NotificationType } from "@prisma/client";

export async function send(
  userId: string,
  type: NotificationType,
  message: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  // Persist to DB
  const notification = await prisma.notification.create({
    data: {
      userId,
      type,
      message,
      isRead: false,
      metadata: metadata ? (metadata as import("@prisma/client").Prisma.InputJsonValue) : undefined,
    },
  });

  // Lazy-import to avoid circular dependency
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { emitToUser } = require("../socket/notification.gateway") as {
      emitToUser: (userId: string, payload: unknown) => void;
    };
    emitToUser(userId, { ...notification });
  } catch {
    // Socket.io may not be initialized during tests — silently ignore
  }
}
