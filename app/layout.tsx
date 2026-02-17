import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Incubyte Retro",
  description: "Team retrospective board for Incubyte",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
