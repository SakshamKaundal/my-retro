"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { createSocket, type Card, type User } from "../../lib/party";
import html2pdf from "html2pdf.js";

type Column = {
  id: string;
  title: string;
  color: string;
  borderColor: string;
};

const COLUMNS: Column[] = [
  { id: "went-well", title: "WENT WELL", color: "text-green-400", borderColor: "border-green-500" },
  { id: "to-improve", title: "TO IMPROVE", color: "text-yellow-400", borderColor: "border-yellow-500" },
  { id: "action-items", title: "ACTION ITEMS", color: "text-cyan-400", borderColor: "border-cyan-500" },
];

function Header({
  roomCode,
  users,
  currentUser,
  userName,
  isEditingName,
  onNameChange,
  onNameSubmit,
  onStartEditing,
  onCopyLink,
  onGoBack,
  onDownloadPdf,
}: {
  roomCode: string;
  users: User[];
  currentUser: User | null;
  userName: string;
  isEditingName: boolean;
  onNameChange: (name: string) => void;
  onNameSubmit: () => void;
  onStartEditing: () => void;
  onCopyLink: () => void;
  onGoBack: () => void;
  onDownloadPdf: () => void;
}) {
  return (
    <header className="bg-zinc-800 border-b border-zinc-700 p-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button onClick={onGoBack} className="text-zinc-400 hover:text-green-400 transition-colors">
            ← BACK
          </button>
          <span className="text-green-400 font-bold text-xl">RETRO</span>
          <span className="text-zinc-500">/</span>
          <span className="text-zinc-300">{roomCode}</span>
          <button onClick={onCopyLink} className="text-zinc-500 hover:text-zinc-300 text-sm transition-colors">
            [COPY LINK]
          </button>
          <button onClick={onDownloadPdf} className="text-zinc-500 hover:text-zinc-300 text-sm transition-colors">
            [DOWNLOAD PDF]
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex -space-x-2">
            {users.map((user) => (
              <div
                key={user.id}
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 border-zinc-800"
                style={{ backgroundColor: user.color }}
                title={user.name}
              >
                {user.name.charAt(0).toUpperCase()}
              </div>
            ))}
          </div>

          {isEditingName ? (
            <input
              type="text"
              value={userName}
              onChange={(e) => onNameChange(e.target.value)}
              onBlur={onNameSubmit}
              onKeyDown={(e) => e.key === "Enter" && onNameSubmit()}
              className="bg-zinc-700 border border-zinc-600 px-2 py-1 text-sm outline-none focus:border-green-500"
              autoFocus
            />
          ) : (
            <button onClick={onStartEditing} className="text-sm text-zinc-400 hover:text-white transition-colors">
              {currentUser?.name || "Loading..."}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

function Notification({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 bg-green-600 text-black px-4 py-2 rounded text-sm font-bold z-50 animate-pulse">
      {message}
    </div>
  );
}

export default function RoomPage() {
  const params = useParams();
  const router = useRouter();
  const roomCode = params.code as string;

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [userName, setUserName] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem(`retro-user-${roomCode}`) || "";
    }
    return "";
  });
  const [isEditingName, setIsEditingName] = useState(false);
  const [newCardContent, setNewCardContent] = useState<Record<string, string>>({});
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [notification, setNotification] = useState<string | null>(null);

  const socketRef = useRef<ReturnType<typeof createSocket> | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const currentUserIdRef = useRef<string | null>(null);
  const initialized = useRef(false);

  const showNotification = useCallback((message: string) => {
    setNotification(message);
  }, []);

  // Connect to WebSocket
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    const socket = createSocket(roomCode);
    socketRef.current = socket;

    socket.addEventListener("message", (event) => {
      const data = JSON.parse(event.data);

      switch (data.type) {
        case "welcome":
          setCurrentUser(data.user);
          currentUserIdRef.current = data.user.id;
          setUserName(data.user.name);
          localStorage.setItem(`retro-user-${roomCode}`, data.user.name);
          break;

        case "sync":
          setCards(data.state.cards);
          setUsers(data.state.users);
          break;

        case "user-joined":
          setUsers((prev) => [...prev, data.user]);
          showNotification(`${data.user.name} joined`);
          break;

        case "user-left":
          setUsers((prev) => prev.filter((u) => u.id !== data.userId));
          break;

        case "user-updated":
          setUsers((prev) => prev.map((u) => (u.id === data.user.id ? data.user : u)));
          if (currentUserIdRef.current && data.user.id === currentUserIdRef.current) {
            setCurrentUser(data.user);
          }
          break;

        case "card-added":
          setCards((prev) => [...prev, data.card]);
          break;

        case "card-updated":
          setCards((prev) => prev.map((c) => (c.id === data.card.id ? data.card : c)));
          break;

        case "card-deleted":
          setCards((prev) => prev.filter((c) => c.id !== data.cardId));
          break;

        case "card-moved":
          setCards((prev) => prev.map((c) => (c.id === data.card.id ? data.card : c)));
          break;
      }
    });

    return () => {
      socket.close();
    };
  }, [roomCode, showNotification]);

  const send = (data: object) => {
    socketRef.current?.send(JSON.stringify(data));
  };

  const handleUpdateName = () => {
    if (userName.trim()) {
      send({ type: "update-name", name: userName.trim() });
      localStorage.setItem(`retro-user-${roomCode}`, userName.trim());
      setIsEditingName(false);
    }
  };

  const handleAddCard = (columnId: string) => {
    const content = newCardContent[columnId]?.trim();
    if (!content) return;

    send({
      type: "add-card",
      id: crypto.randomUUID(),
      content,
      column: columnId,
      author: currentUser?.name || "Anonymous",
      color: currentUser?.color || "#888",
    });

    setNewCardContent((prev) => ({ ...prev, [columnId]: "" }));
  };

  const handleUpdateCard = (cardId: string) => {
    if (!editContent.trim()) return;
    send({ type: "update-card", id: cardId, content: editContent.trim() });
    setEditingCardId(null);
    setEditContent("");
  };

  const handleDeleteCard = (cardId: string) => {
    send({ type: "delete-card", id: cardId });
  };

  const handleMoveCard = (cardId: string, column: string) => {
    send({ type: "move-card", id: cardId, column });
  };

  const copyRoomLink = () => {
    navigator.clipboard.writeText(window.location.href);
    showNotification("Room link copied!");
  };

  const handleDownloadPdf = async () => {
    const printContent = contentRef.current;
    if (!printContent) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      showNotification("Failed to open print window");
      return;
    }

    const columnColors: Record<string, string> = {
      'went-well': '#22c55e',
      'to-improve': '#eab308',
      'action-items': '#06b6d4',
    };

    const today = new Date().toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Retro - ${today}</title>
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body { 
            font-family: monospace; 
            background: #09090b; 
            color: #fafafa; 
            padding: 20px;
          }
          h1 { color: #22c55e; margin-bottom: 20px; }
          .columns { display: flex; gap: 20px; }
          .column { 
            flex: 1; 
            background: #18181b; 
            border-radius: 8px; 
            padding: 16px;
          }
          .column-header { 
            font-weight: bold; 
            padding: 12px; 
            text-align: center;
            border-top: 4px solid;
            border-radius: 4px;
            margin-bottom: 12px;
          }
          .card { 
            background: #27272a; 
            border: 1px solid #3f3f46; 
            border-radius: 4px; 
            padding: 12px; 
            margin-bottom: 8px;
          }
          .card-content { white-space: pre-wrap; }
          .card-author { font-size: 12px; margin-top: 8px; }
        </style>
      </head>
      <body>
        <h1>RETRO - ${today}</h1>
        <div class="columns">
          ${COLUMNS.map(col => `
            <div class="column">
              <div class="column-header" style="border-color: ${columnColors[col.id]}; color: ${columnColors[col.id]}">
                ${col.title}
              </div>
              ${cards.filter(c => c.column === col.id).map(card => `
                <div class="card">
                  <div class="card-content">${card.content}</div>
                  <div class="card-author" style="color: ${card.color}">${card.author}</div>
                </div>
              `).join('')}
            </div>
          `).join('')}
        </div>
        <script>
          window.onload = () => {
            window.print();
            window.onafterprint = () => window.close();
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  return (
    <div className="min-h-screen bg-zinc-900 text-white font-mono">
      <Header
        roomCode={roomCode}
        users={users}
        currentUser={currentUser}
        userName={userName}
        isEditingName={isEditingName}
        onNameChange={setUserName}
        onNameSubmit={handleUpdateName}
        onStartEditing={() => setIsEditingName(true)}
        onCopyLink={copyRoomLink}
        onGoBack={() => router.push("/")}
        onDownloadPdf={handleDownloadPdf}
      />

      {notification && <Notification message={notification} onClose={() => setNotification(null)} />}

      <main className="p-6 overflow-x-auto" ref={contentRef}>
        <div className="flex gap-6 min-w-max">
          {COLUMNS.map((column) => (
            <div key={column.id} className="w-80 shrink-0">
              <div className={`border-t-4 ${column.borderColor} bg-zinc-800/50 rounded-b-lg`}>
                <h2 className={`text-center py-3 font-bold text-sm tracking-wider ${column.color}`}>
                  {column.title}
                </h2>

                <div className="p-3 space-y-3">
                  {cards
                    .filter((c) => c.column === column.id)
                    .sort((a, b) => a.createdAt - b.createdAt)
                    .map((card) => (
                      <div key={card.id} className="bg-zinc-800 border border-zinc-700 rounded p-3 group">
                        {editingCardId === card.id ? (
                          <>
                            <textarea
                              value={editContent}
                              onChange={(e) => setEditContent(e.target.value)}
                              className="w-full bg-zinc-700 border border-zinc-600 rounded p-2 text-sm outline-none focus:border-green-500 resize-none"
                              rows={3}
                              autoFocus
                            />
                            <div className="flex gap-2 mt-2">
                              <button
                                onClick={() => handleUpdateCard(card.id)}
                                className="text-xs text-green-400 hover:text-green-300"
                              >
                                SAVE
                              </button>
                              <button
                                onClick={() => {
                                  setEditingCardId(null);
                                  setEditContent("");
                                }}
                                className="text-xs text-zinc-500 hover:text-zinc-400"
                              >
                                CANCEL
                              </button>
                            </div>
                          </>
                        ) : (
                          <>
                            <p className="text-sm text-zinc-200 whitespace-pre-wrap">{card.content}</p>
                            <div className="mt-2 flex items-center justify-between">
                              <span className="text-xs" style={{ color: card.color }}>
                                {card.author}
                              </span>
                              <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <select
                                  onChange={(e) => handleMoveCard(card.id, e.target.value)}
                                  className="text-xs bg-zinc-700 border-none rounded px-1 py-0.5 text-zinc-400 cursor-pointer"
                                  value={card.column}
                                >
                                  {COLUMNS.map((col) => (
                                    <option key={col.id} value={col.id}>
                                      → {col.title}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  onClick={() => {
                                    setEditingCardId(card.id);
                                    setEditContent(card.content);
                                  }}
                                  className="text-xs text-zinc-500 hover:text-zinc-300"
                                >
                                  EDIT
                                </button>
                                <button
                                  onClick={() => handleDeleteCard(card.id)}
                                  className="text-xs text-red-500 hover:text-red-400"
                                >
                                  DEL
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    ))}

                  <div className="space-y-2">
                    <textarea
                      value={newCardContent[column.id] || ""}
                      onChange={(e) =>
                        setNewCardContent((prev) => ({ ...prev, [column.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleAddCard(column.id);
                        }
                      }}
                      placeholder="+ Add card..."
                      className="w-full bg-zinc-800/50 border border-zinc-700 border-dashed rounded p-2 text-sm outline-none focus:border-green-500 resize-none placeholder-zinc-500"
                      rows={2}
                    />
                    {newCardContent[column.id]?.trim() && (
                      <button
                        onClick={() => handleAddCard(column.id)}
                        className="w-full py-2 bg-green-600 hover:bg-green-500 text-black text-sm font-bold rounded transition-colors"
                      >
                        ADD CARD
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
