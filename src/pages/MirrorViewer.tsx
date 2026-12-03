import { useEffect, useRef, useState } from 'react';
import { Signaling, signalingUrl, iceServers } from '../lib/mirror';
import type { SignalMessage } from '../lib/mirror';

interface ViewerPageProps {
  room: string;
}

export default function ViewerPage({ room }: ViewerPageProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const signalingRef = useRef<Signaling | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const [connected, setConnected] = useState(false);
  const [status, setStatus] = useState('Connecting…');
  const lastTapRef = useRef<{ x: number; y: number; t: number } | null>(null);

  // Compute coordinates relative to the video (0..1).
  const getCoords = (e: { clientX: number; clientY: number }) => {
    const v = videoRef.current;
    if (!v) return { x: 0, y: 0 };
    const r = v.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
    };
  };

  const sendControl = (msg: unknown) => {
    if (dcRef.current?.readyState === 'open') {
      dcRef.current.send(JSON.stringify(msg));
    }
  };

  useEffect(() => {
    const sig = new Signaling(signalingUrl(room, 'view'));
    signalingRef.current = sig;

    const pc = new RTCPeerConnection({ iceServers: iceServers() });
    pcRef.current = pc;

    // Viewer is the offerer: create the control data channel.
    const dc = pc.createDataChannel('control');
    dcRef.current = dc;
    dc.onopen = () => {
      setConnected(true);
      setStatus('Connected — you can tap/scroll now.');
    };
    dc.onclose = () => setStatus('Connection closed.');

    pc.ontrack = (ev) => {
      if (videoRef.current && ev.streams[0]) {
        videoRef.current.srcObject = ev.streams[0];
        videoRef.current.play().catch(() => {});
      }
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate) sig.send({ type: 'ice', candidate: ev.candidate });
    };

    pc.onconnectionstatechange = () => {
      setStatus(`State: ${pc.connectionState}`);
    };

    const makeOffer = async () => {
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sig.send({ type: 'offer', sdp: pc.localDescription });
      } catch (err) {
        setStatus('Failed to create offer: ' + (err as Error).message);
      }
    };

    const handleIce = async (msg: SignalMessage) => {
      const cand = msg.candidate as RTCIceCandidateInit | undefined;
      if (cand) await pc.addIceCandidate(cand);
    };

    sig.onMessage = (msg) => {
      if (msg.type === 'answer' && msg.sdp) {
        pc.setRemoteDescription(msg.sdp as RTCSessionDescriptionInit).catch((e) => console.error(e));
      } else if (msg.type === 'ice') {
        handleIce(msg).catch((e) => console.error(e));
      } else if (msg.type === 'peer-ready') {
        makeOffer();
      }
    };
    sig.onClose = () => setStatus('Signaling connection lost.');

    // As soon as the host signals peer-ready we make the offer; also try on open
    // in case host already connected.
    sig.onOpen = () => {
      // Wait a beat for host to register.
      setTimeout(() => {
        if (!pc.remoteDescription) makeOffer();
      }, 500);
    };

    return () => {
      sig.close();
      pc.close();
    };
  }, [room]);

  // Touch handlers: tap = pointer down+up. Drag = down/move/up. Scroll = wheel-like.
  const handlePointerDown = (e: React.PointerEvent) => {
    const { x, y } = getCoords(e);
    lastTapRef.current = { x, y, t: Date.now() };
    sendControl({ type: 'pointer', action: 'down', x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 });
  };
  const handlePointerMove = (e: React.PointerEvent) => {
    if (!lastTapRef.current) return;
    const { x, y } = getCoords(e);
    sendControl({ type: 'pointer', action: 'move', x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 });
  };
  const handlePointerUp = (e: React.PointerEvent) => {
    if (!lastTapRef.current) return;
    const { x, y } = getCoords(e);
    const dt = Date.now() - lastTapRef.current.t;
    sendControl({ type: 'pointer', action: 'up', x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 });
    if (dt < 300) {
      sendControl({ type: 'pointer', action: 'click', x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 });
    }
    lastTapRef.current = null;
  };
  const handleKey = (e: React.KeyboardEvent) => {
    sendControl({ type: 'key', key: e.key });
  };
  const handleText = (e: React.FormEvent<HTMLInputElement>) => {
    sendControl({ type: 'text', text: (e.target as HTMLInputElement).value });
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        <h1 className="text-xl font-bold text-white mb-1">📺 Mirror Viewer</h1>
        <p className="text-sm text-slate-400 mb-4">This is phone B — watching phone A. Tap the video to control phone A.</p>

        <div className="relative rounded-xl overflow-hidden bg-black aspect-video">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-contain"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onKeyDown={handleKey}
          />
          {!connected && (
            <div className="absolute inset-0 flex items-center justify-center">
              <p className="text-white/70 text-sm">{status}</p>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${connected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span className="text-sm text-slate-300">{connected ? 'Live' : status}</span>
          <input
            onInput={handleText}
            placeholder="Type to send text to phone A"
            className="ml-auto bg-slate-800 text-white text-sm rounded-lg px-3 py-2 w-48"
          />
        </div>

        <p className="text-xs text-slate-500 mt-4">
          Room: <span className="font-mono text-slate-300">{room}</span> · Remote control only works for apps running inside the host page (same origin).
        </p>
      </div>
    </div>
  );
}
