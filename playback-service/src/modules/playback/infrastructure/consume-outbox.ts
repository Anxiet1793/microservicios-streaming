import type { Db, MongoClient } from "mongodb";
import type { StoredPlaybackEvent } from "./mongo";

export async function consumeNextEvent(client: MongoClient, db: Db) {
  const outbox = db.collection<StoredPlaybackEvent>("outbox_events");
  // Read the candidate outside the transaction so an empty queue has no write transaction.
  const event = await outbox.findOne({ deliveryStatus: "PENDING" }, { sort: { occurredAt: 1 } });
  if (!event) return null;
  return client.withSession((session) =>
    session.withTransaction(
      async () => {
        const deliveredAt = new Date();
        const acknowledged = await outbox.updateOne(
          { eventId: event.eventId, deliveryStatus: "PENDING" },
          { $set: { deliveryStatus: "DELIVERED", deliveredAt } },
          { session },
        );
        if (!acknowledged.modifiedCount) return null;

        // Acknowledgement and the projection commit together even across competing workers.
        await db
          .collection<{ _id: string; total: number }>("playback_event_totals")
          .updateOne(
            { _id: `${event.tituloId}:${event.eventType}` },
            { $inc: { total: 1 } },
            { upsert: true, session },
          );
        return { ...event, deliveryStatus: "DELIVERED" as const, deliveredAt };
      },
      { writeConcern: { w: "majority" }, timeoutMS: 15000 },
    ),
  );
}
