import { WebSocketServer, WebSocket } from 'ws';
import type { Server as HttpServer } from 'http';

/**
 * Mirror signaling server.
 *
 * Relays WebRTC handshake messages (offer / answer / ICE candidates)
 * between a host (the phone whose screen is being shared) and a viewer
 * (the phone that watches + controls). Sessions are grouped by a room code.
 *
 * The actual media and control data flow peer-to-peer over WebRTC,
 * so this server only carries the short handshake messages.
 */

interface Session {
  host?: WebSocket;
  viewer?: WebSocket;
}

const rooms = new Map<string, Session>();

function attach(server: HttpServer) {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url || '', 'http://localhost');
    if (url.pathname !== '/ws/mirror') return;
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '', 'http://localhost');
    const room = (url.searchParams.get('room') || '').trim().toUpperCase();
    const role = url.searchParams.get('role') === 'view' ? 'view' : 'host';

    if (room.length < 4) {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid room code' }));
      ws.close();
      return;
    }

    let session = rooms.get(room);
    if (!session) {
      session = {};
      rooms.set(room, session);
    }

    // Simple conflict handling: don't allow two hosts or two viewers in one room.
    if (session[role]) {
      ws.send(JSON.stringify({ type: 'error', message: `Room already has a ${role}` }));
      ws.close();
      return;
    }

    session[role] = ws;

    const other = role === 'host' ? 'viewer' : 'host';
    ws.send(JSON.stringify({ type: 'joined', role, room }));

    // Notify peer that this side is ready.
    const peer = session[role === 'host' ? 'viewer' : 'host'];
    if (peer && peer.readyState === WebSocket.OPEN) {
      peer.send(JSON.stringify({ type: 'peer-ready' }));
    }

    const relay = (data: WebSocket.RawData) => {
      const target = session[role === 'host' ? 'viewer' : 'host'];
      if (target) {
        console.log('[debug] relay', role, '-> target readyState', target.readyState, 'type', (()=>{try{return JSON.parse(data.toString()).type}catch(e){return '?'}})());
      }
      if (target && target.readyState === WebSocket.OPEN) {
        target.send(data.toString());
      }
    };

    ws.on('message', (data) => {
      console.log('[debug] relay from', role, 'to target', (role === 'host' ? 'viewer' : 'host'), 'type', (()=>{try{return JSON.parse(data.toString()).type}catch(e){return 'parse-fail'}})());
      relay(data);
    });

    ws.on('close', () => {
      if (session && session[role] === ws) {
        delete session[role];
      }
      // Clean empty rooms.
      if (session && !session.host && !session.viewer) {
        rooms.delete(room);
      }
      const rem = session[role === 'host' ? 'viewer' : 'host'];
      if (rem && rem.readyState === WebSocket.OPEN) {
        rem.send(JSON.stringify({ type: 'peer-left' }));
      }
    });
  });

  return wss;
}

export { attach as attachMirrorServer, rooms };
