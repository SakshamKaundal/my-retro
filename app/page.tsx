"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { generateRoomCode } from "./lib/party";

export default function Home() {
  const router = useRouter();
  const [joinCode, setJoinCode] = useState("");

  const handleCreateRoom = () => {
    const code = generateRoomCode();
    router.push(`/room/${code}`);
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (joinCode.trim()) {
      router.push(`/room/${joinCode.trim().toUpperCase()}`);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-green-400 mb-2 tracking-wider font-mono">
            RETRO
          </h1>
          <p className="text-zinc-500 font-mono text-sm">
            {"// team retrospective board"}
          </p>
        </div>

        <div className="space-y-6">
          <button
            onClick={handleCreateRoom}
            className="w-full py-4 px-6 bg-green-600 hover:bg-green-500 text-black font-bold font-mono rounded transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            [+ CREATE NEW ROOM]
          </button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-zinc-700"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-zinc-900 text-zinc-500 font-mono">
                OR
              </span>
            </div>
          </div>

          <form onSubmit={handleJoinRoom} className="space-y-4">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="ENTER ROOM CODE"
              maxLength={6}
              className="w-full py-4 px-4 bg-zinc-800 border-2 border-zinc-700 focus:border-green-500 text-center text-xl font-mono text-white placeholder-zinc-500 rounded outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={!joinCode.trim()}
              className="w-full py-4 px-6 bg-zinc-700 hover:bg-zinc-600 disabled:bg-zinc-800 disabled:text-zinc-600 text-white font-bold font-mono rounded transition-all disabled:cursor-not-allowed"
            >
              [ JOIN ROOM ]
            </button>
          </form>
        </div>

        <div className="mt-12 text-center">
          <p className="text-zinc-600 text-xs font-mono">
            real-time collaboration • no account needed
          </p>
        </div>
      </div>
    </div>
  );
}
