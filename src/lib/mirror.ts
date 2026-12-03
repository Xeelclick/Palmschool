// WebRTC mirroring client helpers.

export interface SignalMessage {
  type: string;
  [key: string]: unknown;
}

export interface RtcConfig {
  stun?: string;
  turn?: { url: string; username: string; credential: string };
}

export function iceServers(cfg: RtcConfig = {}): RTCIceServer[] {
  const servers: RTCIceServer[] = [{ urls: cfg.stun || 'stun:stun.l.google.com:19302' }];
  if (cfg.turn) {
    servers.push({
      urls: cfg.turn.url,
      username: cfg.turn.username,
      credential: cfg.turn.credential,
    });
  }
  return servers;
}

/** Small WebSocket signaling client for a room. */
export class Signaling {
  ws: WebSocket;
  onMessage?: (msg: SignalMessage) => void;
  onOpen?: () => void;
  onClose?: () => void;
  onError?: (e: Event) => void;

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data as string);
        this.onMessage?.(msg);
      } catch {
        /* ignore non-JSON */
      }
    };
    this.ws.onopen = () => this.onOpen?.();
    this.ws.onclose = () => this.onClose?.();
    this.ws.onerror = (e) => this.onError?.(e);
  }

  send(msg: SignalMessage) {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  close() {
    this.ws.close();
  }
}

export function signalingUrl(room: string, role: 'host' | 'view'): string {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${location.host}/ws/mirror?room=${encodeURIComponent(room)}&role=${role}`;
}
