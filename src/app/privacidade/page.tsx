import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacidade e LGPD" };

const sections = [
  {
    title: "O que armazenamos",
    body: "Para operar o produto guardamos seu nome, e-mail e hash de senha (Better Auth); os dados da sua organização (nome, cor, configuração de precificação, rate card); as estimativas que você criar (briefing, respostas, entregáveis, horas, time, premissas, exclusões, riscos, fontes e totais); e os documentos que você adicionar à base de conhecimento, com seus trechos e embeddings.",
  },
  {
    title: "Como os dados são usados",
    body: "Os dados da sua organização são usados apenas para gerar e exibir suas estimativas. Toda consulta é isolada por organização: usuários de uma empresa não conseguem ler nem editar estimativas ou documentos de outra (acesso cruzado responde 404).",
  },
  {
    title: "Provedor de IA em free tier",
    body: "As etapas de clarificação, decomposição e embeddings usam a API gratuita do Google AI Studio (Gemini). No free tier, o provedor pode utilizar o conteúdo enviado para melhorar seus serviços. Por isso: não cole dados reais ou sensíveis no modo demonstração e, em produção com dados de clientes, use um provedor com garantias contratuais adequadas à LGPD.",
  },
  {
    title: "O que você pode apagar",
    body: "Você pode excluir estimativas pelo dashboard ou pelo painel de revisão e remover documentos da base de conhecimento em Configurações. Ao excluir uma estimativa, o registro e seus totais são removidos; ao remover um documento, seus trechos e embeddings são apagados em cascata.",
  },
  {
    title: "Demonstração",
    body: "O tenant de demonstração (Aurora Software Studio) contém apenas dados fictícios. A sessão demo é criada no servidor e qualquer visitante que usar o botão de demonstração verá o mesmo ambiente — não insira informações pessoais ou confidenciais nele.",
  },
  {
    title: "Limites do MVP",
    body: "Este é um projeto de portfólio. Não há verificação de e-mail, recuperação de senha por e-mail, compartilhamento entre membros da mesma empresa nem retenção configurável. Estimativas geradas são não vinculantes e não constituem proposta comercial.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-slate-50 px-4 py-12">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft className="size-4" /> Voltar ao início
        </Link>
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-slate-900">Privacidade e LGPD</h1>
        <p className="mt-3 text-slate-600">
          Nota de privacidade resumida do Pricer Chatbot, um projeto de portfólio. Explicamos o que é armazenado, como
          a IA é usada e o que você pode apagar.
        </p>
        <div className="mt-8 space-y-4">
          {sections.map((section) => (
            <section key={section.title} className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-semibold text-slate-900">{section.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{section.body}</p>
            </section>
          ))}
        </div>
        <p className="mt-8 text-xs text-slate-400">
          Última atualização: dezembro de 2026. Em caso de dúvidas sobre o código, consulte o README do repositório.
        </p>
      </div>
    </div>
  );
}
