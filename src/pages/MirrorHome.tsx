import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

function makeRoom() {
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

export default function MirrorHome() {
  const nav = useNavigate();
  const [room, setRoom] = useState('');

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full">
        <h1 className="text-2xl font-bold text-slate-800 mb-1">🔄 Phone Mirroring</h1>
        <p className="text-sm text-slate-500 mb-6">
          Mirror your phone A's screen to phone B. This is a web-based mirror (Path A): phone A shares its browser tab; phone B watches and can tap to control.
        </p>

        <div className="space-y-4">
          <button
            onClick={() => nav(`/mirror/host/${makeRoom()}`)}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg py-3"
          >
            📱 I'm phone A — share my screen (Host)
          </button>

          <div className="flex items-center gap-2">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="text-xs text-slate-400">or join an existing room</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <div className="flex gap-2">
            <input
              value={room}
              onChange={(e) => setRoom(e.target.value.toUpperCase())}
              placeholder="Room code (e.g. ABC1)"
              className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm uppercase font-mono"
            />
            <button
              onClick={() => room.length >= 4 && nav(`/mirror/view/${room}`)}
              className="bg-slate-800 text-white rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-40"
              disabled={room.length < 4}
            >
              View
            </button>
          </div>
        </div>

        <div className="mt-6 bg-slate-50 rounded-lg p-3 text-xs text-slate-500 leading-relaxed">
          <b>How it works:</b> Phone A opens a host link, shares its screen. Phone B opens the viewer link with the same room code. Control taps are forwarded over a peer-to-peer data channel.
        </div>
      </div>
    </div>
  );
}
