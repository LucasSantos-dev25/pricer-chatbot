import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Pricer Chatbot — estimativas de software com preço, prazo e premissas",
    template: "%s · Pricer Chatbot",
  },
  description:
    "Copiloto de escopo e precificação para software houses: RAG na sua base de conhecimento, MCP e um motor determinístico que calcula preço, faixa e cronograma — o LLM nunca calcula dinheiro.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
