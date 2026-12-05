import { setTimeout } from "node:timers/promises";
import { MongoClient } from "mongodb";
import { mongoConfig } from "../src/shared/config";
import { consumeNextEvent } from "../src/modules/playback/infrastructure/consume-outbox";

const settings = mongoConfig();
const client = new MongoClient(settings.MONGODB_URI, {
  serverSelectionTimeoutMS: 5000,
  connectTimeoutMS: 5000,
  socketTimeoutMS: 20000,
});
const db = client.db(settings.MONGODB_DATABASE);
const shutdown = new AbortController();
process.once("SIGINT", () => shutdown.abort());
process.once("SIGTERM", () => shutdown.abort());

try {
  while (!shutdown.signal.aborted) {
    let delay = 1000;
    try {
      const event = await consumeNextEvent(client, db);
      if (event) {
        console.info(
          JSON.stringify({
            timestamp: new Date().toISOString(),
            service: "playback-events",
            event: "playback_event_consumed",
            eventId: event.eventId,
            eventType: event.eventType,
            correlationId: event.correlationId,
            occurredAt: event.occurredAt,
            deliveredAt: event.deliveredAt,
          }),
        );
        continue;
      }
    } catch {
      delay = 2000;
      console.error(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          service: "playback-events",
          event: "playback_consumer_retry",
        }),
      );
    }
    await setTimeout(delay, undefined, { signal: shutdown.signal }).catch((error: unknown) => {
      if (!shutdown.signal.aborted) throw error;
    });
  }
} finally {
  await client.close();
}
