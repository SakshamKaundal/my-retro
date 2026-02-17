import type * as Party from "partykit/server";

type Card = {
  id: string;
  content: string;
  column: "went-well" | "to-improve" | "action-items";
  author: string;
  color: string;
  createdAt: number;
};

type User = {
  id: string;
  name: string;
  color: string;
  joinedAt: number;
};

type RoomState = {
  cards: Card[];
  users: User[];
};

export default class Server implements Party.Server {
  constructor(readonly room: Party.Room) {}

  state: RoomState = {
    cards: [],
    users: [],
  };

  onConnect(conn: Party.Connection, _ctx: Party.ConnectionContext) {
    const userId = conn.id;
    const colors = ["#ff6b6b", "#4ecdc4", "#ffe66d", "#95e1d3", "#f38181", "#aa96da", "#fcbad3", "#a8d8ea"];
    const user: User = {
      id: userId,
      name: `User-${userId.slice(0, 4)}`,
      color: colors[Math.floor(Math.random() * colors.length)],
      joinedAt: Date.now(),
    };

    this.state.users.push(user);

    this.room.broadcast(
      JSON.stringify({ type: "user-joined", user }),
      [conn.id]
    );

    this.room.broadcast(
      JSON.stringify({ type: "sync", state: this.state })
    );

    conn.send(JSON.stringify({ type: "welcome", user }));
  }

  onClose(conn: Party.Connection) {
    this.state.users = this.state.users.filter((u) => u.id !== conn.id);
    this.room.broadcast(
      JSON.stringify({ type: "user-left", userId: conn.id })
    );
  }

  onMessage(message: string, sender: Party.Connection) {
    const data = JSON.parse(message);

    switch (data.type) {
      case "update-name": {
        const user = this.state.users.find((u) => u.id === sender.id);
        if (user) {
          user.name = data.name;
          this.room.broadcast(JSON.stringify({ type: "user-updated", user }));
        }
        break;
      }

      case "add-card": {
        const card: Card = {
          id: data.id,
          content: data.content,
          column: data.column,
          author: data.author,
          color: data.color,
          createdAt: Date.now(),
        };
        this.state.cards.push(card);
        this.room.broadcast(JSON.stringify({ type: "card-added", card }));
        break;
      }

      case "update-card": {
        const card = this.state.cards.find((c) => c.id === data.id);
        if (card) {
          card.content = data.content;
          this.room.broadcast(
            JSON.stringify({ type: "card-updated", card })
          );
        }
        break;
      }

      case "delete-card": {
        this.state.cards = this.state.cards.filter((c) => c.id !== data.id);
        this.room.broadcast(
          JSON.stringify({ type: "card-deleted", cardId: data.id })
        );
        break;
      }

      case "move-card": {
        const card = this.state.cards.find((c) => c.id === data.id);
        if (card) {
          card.column = data.column;
          this.room.broadcast(
            JSON.stringify({ type: "card-moved", card })
          );
        }
        break;
      }
    }
  }
}
