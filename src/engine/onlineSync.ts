import Peer, { DataConnection } from 'peerjs';
import { HERO_CHARACTERS } from '../data/characters';
import { AiDifficulty, GameMode, GameState } from '../types/game';

export interface OnlinePlayerSlot {
  slotIndex: number; // 0 = Host (p1), 1..3 = Guests (p2..p4)
  peerId: string;
  playerId: string; // 'p1' | 'p2' | 'p3' | 'p4'
  name: string;
  heroId: string;
  deck: string[];
  ready: boolean;
  connected: boolean;
}

export interface OnlineRoomSnapshot {
  roomCode: string; // e.g. '4829' (shown as JNZ-4829)
  hostPeerId: string;
  gameMode: GameMode;
  aiDifficulty: AiDifficulty;
  fillWithAi: boolean;
  players: OnlinePlayerSlot[];
  started: boolean;
}

export type OnlineMessage =
  | { type: 'join_req'; name: string; heroId: string; deck: string[] }
  | { type: 'lobby_update'; snapshot: OnlineRoomSnapshot; yourSlotIndex?: number }
  | { type: 'player_update'; heroId?: string; deck?: string[]; ready?: boolean; name?: string }
  | { type: 'start_game'; state: GameState; snapshot: OnlineRoomSnapshot }
  | { type: 'sync_state'; state: GameState; fromPlayerId: string; seq: number }
  | { type: 'room_error'; message: string };

export interface OnlineSessionInfo {
  role: 'host' | 'guest';
  roomCode: string;
  localPlayerId: string;
  localSlotIndex: number;
}

type LobbyListener = (snapshot: OnlineRoomSnapshot) => void;
type StartListener = (state: GameState, snapshot: OnlineRoomSnapshot, session: OnlineSessionInfo) => void;
type StateListener = (state: GameState, fromPlayerId: string) => void;
type DisconnectListener = (playerId: string, name: string) => void;
type ErrorListener = (message: string) => void;

const PEER_PREFIX = 'jnz-zenith-room-';

function generateRoomCode(): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < 5; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function formatRoomCode(code: string): string {
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^JNZ/, '');
  return clean ? `JNZ-${clean}` : '';
}

export function normalizeRoomCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^JNZ/, '');
}

class OnlineManager {
  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null; // Guest -> Host
  private guestConns = new Map<string, DataConnection>(); // Host -> Guests (keyed by guest peerId)
  private role: 'none' | 'host' | 'guest' = 'none';
  private snapshot: OnlineRoomSnapshot | null = null;
  private localSlotIndex = 0;
  private syncSeq = 0;
  private lastRecvSeq = 0;

  private lobbyListeners = new Set<LobbyListener>();
  private startListeners = new Set<StartListener>();
  private stateListeners = new Set<StateListener>();
  private disconnectListeners = new Set<DisconnectListener>();
  private errorListeners = new Set<ErrorListener>();

  public getSession(): OnlineSessionInfo | null {
    if (this.role === 'none' || !this.snapshot) return null;
    return {
      role: this.role,
      roomCode: this.snapshot.roomCode,
      localPlayerId: `p${this.localSlotIndex + 1}`,
      localSlotIndex: this.localSlotIndex,
    };
  }

  public getSnapshot(): OnlineRoomSnapshot | null {
    return this.snapshot;
  }

  public isOnline(): boolean {
    return this.role !== 'none' && this.snapshot !== null;
  }

  public onLobbyUpdate(fn: LobbyListener): () => void {
    this.lobbyListeners.add(fn);
    return () => this.lobbyListeners.delete(fn);
  }

  public onGameStart(fn: StartListener): () => void {
    this.startListeners.add(fn);
    return () => this.startListeners.delete(fn);
  }

  public onStateSync(fn: StateListener): () => void {
    this.stateListeners.add(fn);
    return () => this.stateListeners.delete(fn);
  }

  public onPeerDisconnect(fn: DisconnectListener): () => void {
    this.disconnectListeners.add(fn);
    return () => this.disconnectListeners.delete(fn);
  }

  public onError(fn: ErrorListener): () => void {
    this.errorListeners.add(fn);
    return () => this.errorListeners.delete(fn);
  }

  private emitLobby(): void {
    if (!this.snapshot) return;
    const copy: OnlineRoomSnapshot = JSON.parse(JSON.stringify(this.snapshot));
    this.lobbyListeners.forEach((fn) => fn(copy));
  }

  private emitError(msg: string): void {
    this.errorListeners.forEach((fn) => fn(msg));
  }

  public leaveRoom(): void {
    this.guestConns.forEach((c) => {
      try {
        c.close();
      } catch {
        // ignore
      }
    });
    this.guestConns.clear();
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.role = 'none';
    this.snapshot = null;
    this.localSlotIndex = 0;
    this.syncSeq = 0;
    this.lastRecvSeq = 0;
  }

  public createRoom(opts: {
    name: string;
    heroId: string;
    deck: string[];
    gameMode: GameMode;
    aiDifficulty: AiDifficulty;
    fillWithAi: boolean;
  }): Promise<OnlineRoomSnapshot> {
    this.leaveRoom();
    const roomCode = generateRoomCode();
    const peerId = `${PEER_PREFIX}${roomCode}`;

    return new Promise((resolve, reject) => {
      let settled = false;
      const peer = new Peer(peerId, { debug: 0 });
      this.peer = peer;

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.leaveRoom();
          reject(new Error('เชื่อมต่อเซิร์ฟเวอร์สร้างห้องไม่สำเร็จ (Timeout) — กรุณาลองใหม่อีกครั้ง'));
        }
      }, 12000);

      peer.on('open', (id) => {
        window.clearTimeout(timeout);
        this.role = 'host';
        this.localSlotIndex = 0;
        this.snapshot = {
          roomCode,
          hostPeerId: id,
          gameMode: opts.gameMode,
          aiDifficulty: opts.aiDifficulty,
          fillWithAi: opts.fillWithAi,
          started: false,
          players: [
            {
              slotIndex: 0,
              peerId: id,
              playerId: 'p1',
              name: opts.name,
              heroId: opts.heroId,
              deck: [...opts.deck],
              ready: true,
              connected: true,
            },
          ],
        };
        this.emitLobby();
        if (!settled) {
          settled = true;
          resolve(this.snapshot);
        }
      });

      peer.on('connection', (conn) => {
        this.handleIncomingGuestConn(conn);
      });

      peer.on('error', (err) => {
        window.clearTimeout(timeout);
        const msg = err?.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อห้อง Online';
        this.emitError(msg);
        if (!settled) {
          settled = true;
          this.leaveRoom();
          reject(new Error(msg));
        }
      });
    });
  }

  private handleIncomingGuestConn(conn: DataConnection): void {
    conn.on('data', (raw) => {
      const msg = raw as OnlineMessage;
      if (!msg || !this.snapshot) return;

      if (msg.type === 'join_req') {
        if (this.snapshot.started) {
          conn.send({ type: 'room_error', message: 'ห้องนี้เริ่มเกมไปแล้ว ไม่สามารถเข้าร่วมได้' } as OnlineMessage);
          return;
        }
        if (this.snapshot.players.length >= 4) {
          conn.send({ type: 'room_error', message: 'ห้องเต็มแล้ว (สูงสุด 4 ผู้เล่น)' } as OnlineMessage);
          return;
        }
        const usedHeroes = new Set(this.snapshot.players.map((p) => p.heroId));
        let chosenHero = msg.heroId;
        let chosenDeck = [...msg.deck];
        if (usedHeroes.has(chosenHero)) {
          const fallback = HERO_CHARACTERS.find((h) => !usedHeroes.has(h.id)) ?? HERO_CHARACTERS[0];
          chosenHero = fallback.id;
          chosenDeck = [...fallback.starterDeck];
        }
        const slotIndex = this.snapshot.players.length;
        const slot: OnlinePlayerSlot = {
          slotIndex,
          peerId: conn.peer,
          playerId: `p${slotIndex + 1}`,
          name: msg.name || `Player ${slotIndex + 1}`,
          heroId: chosenHero,
          deck: chosenDeck,
          ready: false,
          connected: true,
        };
        this.guestConns.set(conn.peer, conn);
        this.snapshot.players.push(slot);
        this.broadcastLobbyToGuests();
        this.emitLobby();
      } else if (msg.type === 'player_update') {
        const slot = this.snapshot.players.find((p) => p.peerId === conn.peer);
        if (!slot) return;
        if (msg.heroId) {
          const taken = this.snapshot.players.some((p) => p.peerId !== conn.peer && p.heroId === msg.heroId);
          if (!taken) slot.heroId = msg.heroId;
        }
        if (msg.deck && msg.deck.length >= 6) slot.deck = [...msg.deck];
        if (typeof msg.ready === 'boolean') slot.ready = msg.ready;
        if (msg.name) slot.name = msg.name;
        this.broadcastLobbyToGuests();
        this.emitLobby();
      } else if (msg.type === 'sync_state') {
        if (msg.seq > this.lastRecvSeq) {
          this.lastRecvSeq = msg.seq;
          // Relay to all other guests
          this.guestConns.forEach((otherConn, pid) => {
            if (pid !== conn.peer && otherConn.open) {
              otherConn.send(msg);
            }
          });
          this.stateListeners.forEach((fn) => fn(msg.state, msg.fromPlayerId));
        }
      }
    });

    conn.on('close', () => {
      this.guestConns.delete(conn.peer);
      if (!this.snapshot) return;
      const idx = this.snapshot.players.findIndex((p) => p.peerId === conn.peer);
      if (idx < 0) return;
      const leaving = this.snapshot.players[idx];
      if (!this.snapshot.started) {
        this.snapshot.players.splice(idx, 1);
        // Re-index slots cleanly in lobby
        this.snapshot.players.forEach((p, i) => {
          p.slotIndex = i;
          p.playerId = `p${i + 1}`;
        });
        this.broadcastLobbyToGuests();
        this.emitLobby();
      } else {
        leaving.connected = false;
        this.broadcastLobbyToGuests();
        this.emitLobby();
        this.disconnectListeners.forEach((fn) => fn(leaving.playerId, leaving.name));
      }
    });
  }

  private broadcastLobbyToGuests(): void {
    if (this.role !== 'host' || !this.snapshot) return;
    this.guestConns.forEach((conn, pid) => {
      if (!conn.open) return;
      const slot = this.snapshot!.players.find((p) => p.peerId === pid);
      conn.send({
        type: 'lobby_update',
        snapshot: this.snapshot!,
        yourSlotIndex: slot?.slotIndex,
      } as OnlineMessage);
    });
  }

  public joinRoom(opts: {
    roomCode: string;
    name: string;
    heroId: string;
    deck: string[];
  }): Promise<OnlineRoomSnapshot> {
    this.leaveRoom();
    const cleanCode = normalizeRoomCode(opts.roomCode);
    if (!cleanCode) {
      return Promise.reject(new Error('กรุณากรอกรหัสห้องให้ถูกต้อง (เช่น JNZ-4829)'));
    }
    const targetPeerId = `${PEER_PREFIX}${cleanCode}`;

    return new Promise((resolve, reject) => {
      let settled = false;
      const peer = new Peer({ debug: 0 });
      this.peer = peer;

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          this.leaveRoom();
          reject(new Error('ไม่พบห้องนี้หรือ Host ปิดห้องไปแล้ว — ตรวจสอบรหัสห้องแล้วลองใหม่ครับ'));
        }
      }, 12000);

      peer.on('open', () => {
        const conn = peer.connect(targetPeerId, { reliable: true });
        this.hostConn = conn;

        conn.on('open', () => {
          this.role = 'guest';
          conn.send({
            type: 'join_req',
            name: opts.name,
            heroId: opts.heroId,
            deck: [...opts.deck],
          } as OnlineMessage);
        });

        conn.on('data', (raw) => {
          const msg = raw as OnlineMessage;
          if (!msg) return;

          if (msg.type === 'room_error') {
            window.clearTimeout(timeout);
            this.emitError(msg.message);
            if (!settled) {
              settled = true;
              this.leaveRoom();
              reject(new Error(msg.message));
            }
          } else if (msg.type === 'lobby_update') {
            window.clearTimeout(timeout);
            this.snapshot = msg.snapshot;
            if (typeof msg.yourSlotIndex === 'number') {
              this.localSlotIndex = msg.yourSlotIndex;
            }
            this.emitLobby();
            if (!settled) {
              settled = true;
              resolve(msg.snapshot);
            }
          } else if (msg.type === 'start_game') {
            this.snapshot = msg.snapshot;
            const session = this.getSession();
            if (session) {
              this.startListeners.forEach((fn) => fn(msg.state, msg.snapshot, session));
            }
          } else if (msg.type === 'sync_state') {
            if (msg.seq > this.lastRecvSeq) {
              this.lastRecvSeq = msg.seq;
              this.stateListeners.forEach((fn) => fn(msg.state, msg.fromPlayerId));
            }
          }
        });

        conn.on('close', () => {
          if (this.role === 'guest') {
            this.emitError('ขาดการเชื่อมต่อจาก Host (ห้องถูกปิดแล้ว)');
            this.disconnectListeners.forEach((fn) => fn('p1', 'Host'));
          }
        });

        conn.on('error', () => {
          window.clearTimeout(timeout);
          if (!settled) {
            settled = true;
            this.leaveRoom();
            reject(new Error('ไม่สามารถเชื่อมต่อกับห้องของ Host ได้'));
          }
        });
      });

      peer.on('error', (err) => {
        window.clearTimeout(timeout);
        const msg = err?.type === 'peer-unavailable'
          ? 'ไม่พบรหัสห้องนี้ — ตรวจสอบรหัสห้องจาก Host อีกครั้งครับ'
          : err?.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ Online';
        this.emitError(msg);
        if (!settled) {
          settled = true;
          this.leaveRoom();
          reject(new Error(msg));
        }
      });
    });
  }

  public updateHostSettings(patch: Partial<Pick<OnlineRoomSnapshot, 'gameMode' | 'aiDifficulty' | 'fillWithAi'>>): void {
    if (this.role !== 'host' || !this.snapshot) return;
    if (patch.gameMode) this.snapshot.gameMode = patch.gameMode;
    if (patch.aiDifficulty) this.snapshot.aiDifficulty = patch.aiDifficulty;
    if (typeof patch.fillWithAi === 'boolean') this.snapshot.fillWithAi = patch.fillWithAi;
    this.broadcastLobbyToGuests();
    this.emitLobby();
  }

  public updateLocalPlayer(patch: { heroId?: string; deck?: string[]; ready?: boolean; name?: string }): void {
    if (!this.snapshot) return;
    if (this.role === 'host') {
      const slot = this.snapshot.players[0];
      if (!slot) return;
      if (patch.heroId) {
        const taken = this.snapshot.players.some((p, i) => i !== 0 && p.heroId === patch.heroId);
        if (!taken) slot.heroId = patch.heroId;
      }
      if (patch.deck && patch.deck.length >= 6) slot.deck = [...patch.deck];
      if (typeof patch.ready === 'boolean') slot.ready = patch.ready;
      if (patch.name) slot.name = patch.name;
      this.broadcastLobbyToGuests();
      this.emitLobby();
    } else if (this.role === 'guest' && this.hostConn?.open) {
      this.hostConn.send({ type: 'player_update', ...patch } as OnlineMessage);
    }
  }

  public broadcastGameStart(initialState: GameState): void {
    if (this.role !== 'host' || !this.snapshot) return;
    this.snapshot.started = true;
    const msg: OnlineMessage = {
      type: 'start_game',
      state: JSON.parse(JSON.stringify(initialState)),
      snapshot: this.snapshot,
    };
    this.guestConns.forEach((conn) => {
      if (conn.open) conn.send(msg);
    });
  }

  public broadcastGameState(state: GameState): void {
    const session = this.getSession();
    if (!session) return;
    this.syncSeq = Math.max(this.syncSeq, this.lastRecvSeq) + 1;
    const msg: OnlineMessage = {
      type: 'sync_state',
      state: JSON.parse(JSON.stringify(state)),
      fromPlayerId: session.localPlayerId,
      seq: this.syncSeq,
    };
    if (this.role === 'host') {
      this.guestConns.forEach((conn) => {
        if (conn.open) conn.send(msg);
      });
    } else if (this.role === 'guest' && this.hostConn?.open) {
      this.hostConn.send(msg);
    }
  }
}

export const onlineManager = new OnlineManager();
