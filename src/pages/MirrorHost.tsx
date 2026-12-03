import { useEffect, useRef, useState } from 'react';
import { Signaling, signalingUrl, iceServers } from '../lib/mirror';
import type { SignalMessage } from '../lib/mirror';

interface HostPageProps {
  room: string;
}

export default function HostPage({ room }: HostPageProps) {
  const [ready, setReady] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [status, setStatus] = useState('Waiting to connect…');
  const [error, setError] = useState('');

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const signalingRef = useRef<Signaling | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Capture the phone screen / tab and stream it.
  useEffect(() => {
    const sig = new Signaling(signalingUrl(room, 'host'));
    signalingRef.current = sig;
    let pc: RTCPeerConnection | null = null;

    const incomingOffer = async (msg: SignalMessage) => {
      const offer = msg.sdp as RTCSessionDescriptionInit;
      connect = pc || new RTCPeerConnection({ iceServers: iceServers() });
      pc = connect;

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => pc!.addTrack(t, localStreamRef.current!));
      }

      pc.ondatachannel = (ev) => {
        const dc = ev.channel;
        dcRef.current = dc;
        dc.onmessage = (e) => handleControl(JSON.parse(e.data));
        dc.onopen = () => setStreaming(true);
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate) sig.send({ type: 'ice', candidate: ev.candidate });
      };

      await pc.setRemoteDescription(offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      sig.send({ type: 'answer', sdp: pc.localDescription });
      setStatus('Connected — streaming your screen.');
    };

    const handleIce = async (msg: SignalMessage) => {
      if (pc) await pc.addIceCandidate(msg.candidate as RTCIceCandidateInit);
    };

    const handleControl = (d: { type: string; x?: number; y?: number; key?: string; text?: string; action?: string }) => {
      const frame = iframeRef.current?.contentDocument || document;
      if (d.type === 'pointer' && typeof d.x === 'number' && typeof d.y === 'number') {
        const el = frame.elementFromPoint(d.x, d.y);
        const target = el || frame.body || document.body;
        const action = d.action || 'click';
        const opts = { bubbles: true, cancelable: true, clientX: d.x, clientY: d.y };
        if (action === 'down' || action === 'click') {
          target.dispatchEvent(new PointerEvent('pointerdown', opts));
          target.dispatchEvent(new MouseEvent('mousedown', opts));
          target.dispatchEvent(new PointerEvent('pointerup', opts));
          target.dispatchEvent(new MouseEvent('mouseup', opts));
          target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        } else if (action === 'move') {
          target.dispatchEvent(new PointerEvent('pointermove', opts));
        } else if (action === 'up') {
          target.dispatchEvent(new PointerEvent('pointerup', opts));
          target.dispatchEvent(new MouseEvent('mouseup', opts));
        }
      } else if (d.type === 'key' && d.key) {
        const opts = { bubbles: true, cancelable: true, key: d.key };
        frame.dispatchEvent(new KeyboardEvent('keydown', opts));
        frame.dispatchEvent(new KeyboardEvent('keyup', opts));
      } else if (d.type === 'text' && d.text) {
        const active = (frame.activeElement as HTMLElement) || frame.body;
        if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
          const start = active.selectionStart || active.value.length;
          active.value = active.value.slice(0, start) + d.text + active.value.slice(active.selectionEnd || start);
          active.selectionStart = active.selectionEnd = start + d.text.length;
          active.dispatchEvent(new InputEvent('input', { bubbles: true, data: d.text }));
        } else {
          active.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, data: d.text }));
        }
      }
    };

    let connect: RTCPeerConnection | null = null;

    const incomingOfferWrap = incomingOffer;
    sig.onMessage = (msg) => {
      if (msg.type === 'offer') incomingOfferWrap(msg);
      else if (msg.type === 'ice') handleIce(msg);
      else if (msg.type === 'peer-ready') setConnecting(true);
    };
    sig.onClose = () => setStatus('Connection closed.');

    return () => {
      sig.close();
      pc?.close();
    };
  }, [room]);

  const startCapture = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      localStreamRef.current = stream;
      setReady(true);
      setStatus('Screen capture started. Now open the viewer on phone B.');
      stream.getVideoTracks()[0].onended = () => setStatus('Capture stopped.');
    } catch {
      setError('Screen capture was blocked. Please allow screen sharing permission.');
    }
  };

  const copyCode = () => {
    navigator.clipboard?.writeText(room);
    setStatus('Room code copied to clipboard.');
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-6 max-w-lg w-full">
        <h1 className="text-xl font-bold text-slate-800 mb-1">📱 Mirror Host</h1>
        <p className="text-sm text-slate-500 mb-4">This is phone A. It shares its screen with the viewer on phone B.</p>

        <div className="flex items-center gap-2 bg-slate-50 rounded-lg p-3 mb-4">
          <span className="text-sm text-slate-500">Room:</span>
          <span className="font-mono text-lg font-bold text-blue-700">{room}</span>
          <button onClick={copyCode} className="ml-auto text-xs bg-blue-600 text-white rounded px-2 py-1">Copy</button>
        </div>

        {error && <p className="text-red-600 text-sm bg-red-50 rounded p-2 mb-3">{error}</p>}
        <p className="text-sm text-slate-600 bg-slate-50 rounded p-2 mb-3">{status}</p>

        {!ready ? (
          <button
            onClick={startCapture}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-3"
          >
            Start sharing screen
          </button>
        ) : (
          <div className="rounded-lg overflow-hidden border border-slate-200 bg-black h-48 flex items-center justify-center">
            {streaming ? (
              <p className="text-white text-sm">● Live — viewer connected</p>
            ) : (
              <p className="text-white/70 text-sm">{connecting ? 'Waiting for viewer…' : 'Screen captured. Waiting for viewer to join.'}</p>
            )}
          </div>
        )}

        {/* The iframe is where remote taps land (claims the mirrored app). */}
        <iframe ref={iframeRef} title="mirror-target" className="hidden" />

        <p className="text-xs text-slate-400 mt-4 leading-relaxed">
          For full mirror+control of an app, load that app inside the host page (same origin). Remote taps are forwarded to the host page and dispatched to the element at those coordinates.
        </p>
      </div>
    </div>
  );
}
