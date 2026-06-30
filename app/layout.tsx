import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DocuChat — Chat with your PDFs",
  description:
    "Upload any PDF and ask anything. Grounded, citation-backed answers with no hallucination. Built by Sanjna Aylani.",
  authors: [{ name: "Sanjna Aylani" }],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
