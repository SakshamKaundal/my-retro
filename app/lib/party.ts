"use client";

import PartySocket from "partysocket";

export type Card = {
  id: string;
  content: string;
  column: "went-well" | "to-improve" | "action-items";
  author: string;
  color: string;
  createdAt: number;
};

export type User = {
  id: string;
  name: string;
  color: string;
  joinedAt: number;
};

export type RoomState = {
  cards: Card[];
  users: User[];
};

export type Message =
  | { type: "welcome"; user: User }
  | { type: "sync"; state: RoomState }
  | { type: "user-joined"; user: User }
  | { type: "user-left"; userId: string }
  | { type: "user-updated"; user: User }
  | { type: "card-added"; card: Card }
  | { type: "card-updated"; card: Card }
  | { type: "card-deleted"; cardId: string }
  | { type: "card-moved"; card: Card };

export function createSocket(roomCode: string): PartySocket {
  return new PartySocket({
    host: process.env.NEXT_PUBLIC_PARTYKIT_HOST || "localhost:1999",
    room: roomCode,
  });
}

export function generateRoomCode(): string {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}
