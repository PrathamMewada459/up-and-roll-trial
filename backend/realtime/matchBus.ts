import "server-only";
import { EventEmitter } from "node:events";

export type MatchRealtimeEvent = {
  matchId: string;
  reason: "status" | "score" | "undo" | "finalize" | "timer" | "assignment";
  at: number;
};

type GlobalMatchBus = {
  __upnrollMatchBus?: EventEmitter;
};

function getBus(): EventEmitter {
  const g = globalThis as unknown as GlobalMatchBus;
  if (!g.__upnrollMatchBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(500);
    g.__upnrollMatchBus = emitter;
  }
  return g.__upnrollMatchBus;
}

export function matchChannelName(matchId: string): string {
  return `match:${matchId}`;
}

export function publishMatchUpdate(matchId: string, reason: MatchRealtimeEvent["reason"]): void {
  const event: MatchRealtimeEvent = { matchId, reason, at: Date.now() };
  getBus().emit(matchChannelName(matchId), event);
}

export function subscribeToMatch(
  matchId: string,
  listener: (event: MatchRealtimeEvent) => void
): () => void {
  const bus = getBus();
  const channel = matchChannelName(matchId);
  bus.on(channel, listener);
  return () => {
    bus.off(channel, listener);
  };
}
