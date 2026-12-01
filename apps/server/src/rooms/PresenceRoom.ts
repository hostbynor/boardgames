import { Room, type Client } from '@colyseus/core';
import type { PresenceSummary, RoomSummary } from '@boardgames/protocol';

const activeRooms = new Map<string, RoomSummary>();
const roomCodeIndex = new Map<string, string>(); // code -> roomId
const presenceListeners = new Set<PresenceRoom>();

export function registerRoomSummary(summary: RoomSummary) {
  activeRooms.set(summary.roomId, summary);
  roomCodeIndex.set(summary.code.toUpperCase(), summary.roomId);
  broadcastPresence();
}

export function unregisterRoomSummary(roomId: string) {
  const existing = activeRooms.get(roomId);
  if (existing) {
    roomCodeIndex.delete(existing.code.toUpperCase());
    activeRooms.delete(roomId);
    broadcastPresence();
  }
}

export function resolveRoomIdByCode(code: string): string | null {
  return roomCodeIndex.get(code.trim().toUpperCase()) ?? null;
}

export function getPresenceSummary(): PresenceSummary {
  const rooms = Array.from(activeRooms.values())
    .filter((r) => !r.isPrivate)
    .sort((a, b) => b.createdAt - a.createdAt);

  let playing = 0;
  for (const r of activeRooms.values()) {
    if (r.status === 'playing') playing += r.playerCount;
  }
  const connectedLobby = Array.from(presenceListeners).reduce((acc, room) => acc + room.clients.length, 0);
  const total = Math.max(connectedLobby, playing);
  const idle = Math.max(0, total - playing);

  return { total, idle, playing, rooms };
}

function broadcastPresence() {
  const summary = getPresenceSummary();
  for (const room of presenceListeners) {
    room.broadcast('presence', summary);
  }
}

export class PresenceRoom extends Room {
  onCreate() {
    this.maxClients = 500;
    presenceListeners.add(this);
  }

  onJoin(client: Client) {
    client.send('presence', getPresenceSummary());
    broadcastPresence();
  }

  onLeave() {
    broadcastPresence();
  }

  onDispose() {
    presenceListeners.delete(this);
  }
}
