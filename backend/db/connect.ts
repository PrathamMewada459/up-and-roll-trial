import dns from "node:dns";
import mongoose from "mongoose";
import { getConfig } from "@/lib/config";

let srvDnsPromise: Promise<void> | null = null;

/**
 * Windows/Node c-ares can default to loopback DNS (127.0.0.1), causing
 * querySrv ECONNREFUSED on mongodb+srv:// URIs. Fall back to public DNS
 * only when SRV lookup fails with ECONNREFUSED/ETIMEOUT.
 */
function ensureSrvDns(mongoUri: string): Promise<void> {
  if (!mongoUri.startsWith("mongodb+srv://")) return Promise.resolve();
  if (srvDnsPromise) return srvDnsPromise;

  srvDnsPromise = (async () => {
    try {
      const host = new URL(mongoUri).hostname;
      if (!host) return;
      await dns.promises.resolveSrv(`_mongodb._tcp.${host}`);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException | null)?.code;
      if (code === "ECONNREFUSED" || code === "ETIMEOUT") {
        dns.setServers(["8.8.8.8", "1.1.1.1"]);
      }
    }
  })();

  return srvDnsPromise;
}

/**
 * One connection promise per Mongoose module instance.
 * Next can compile more than one copy when backend/ and frontend/ resolve
 * different node_modules trees. A process-global connection object would
 * make the other copy skip connect(), and its queries then buffer until timeout.
 */
type ConnectSlot = {
  promise: Promise<typeof mongoose> | null;
};

declare global {
  var __upnrollMongoose: WeakMap<object, ConnectSlot> | undefined;
}

const slots = global.__upnrollMongoose ?? new WeakMap<object, ConnectSlot>();
if (!global.__upnrollMongoose) global.__upnrollMongoose = slots;

async function resetFailedConnect(slot: ConnectSlot): Promise<void> {
  // Drop a half-open client before clearing slot.promise so concurrent
  // callers don't start connect() while disconnect() is still tearing down.
  if (mongoose.connection.readyState !== 0) {
    try {
      await mongoose.disconnect();
    } catch {
      /* ignore  next connect() still replaces the client */
    }
  }
  slot.promise = null;
}

export async function connectDB(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) return mongoose;

  let slot = slots.get(mongoose);
  if (!slot) {
    slot = { promise: null };
    slots.set(mongoose, slot);
  }

  if (slot.promise) return slot.promise;

  const { MONGODB_URI } = getConfig();
  mongoose.set("bufferCommands", false);
  // family: 4 avoids Windows/Node preferring IPv6 for Atlas hosts when the
  // local path cannot complete TLS (secureConnect timeouts).
  slot.promise = (async () => {
    try {
      await ensureSrvDns(MONGODB_URI);
      await mongoose.connect(MONGODB_URI, {
        family: 4,
        serverSelectionTimeoutMS: 20_000,
        connectTimeoutMS: 20_000,
      });
      slot.promise = null;
      return mongoose;
    } catch (err: unknown) {
      await resetFailedConnect(slot!);
      throw err;
    }
  })();

  return slot.promise;
}
