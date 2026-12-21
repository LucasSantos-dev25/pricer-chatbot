import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Database,
  FileText,
  GitBranch,
  Lock,
  MessageSquareText,
  Plug,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { DemoButton } from "@/components/layout/demo-button";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";

const githubUrl = process.env.NEXT_PUBLIC_GITHUB_URL;

const steps = [
  {
    icon: MessageSquareText,
    title: "1 · Conte o briefing",
    text: "Cole a descrição do projeto ou escreva o escopo em linguagem natural: integrações, usuários, prazo e restrições.",
  },
  {
    icon: Sparkles,
    title: "2 · A IA pergunta e decompõe",
    text: "Até 4 perguntas de clarificação e, com base nos seus cases e guias (RAG), entregáveis com horas por papel e fontes citadas.",
  },
  {
    icon: Calculator,
    title: "3 · Preço e prazo na mesa",
    text: "O motor determinístico calcula custo, impostos, margem, faixa e cronograma. Edite o time, finalize e baixe o PDF com sua marca.",
  },
];

const differentials = [
  {
    icon: Calculator,
    title: "Motor determinístico",
    text: "O LLM nunca calcula dinheiro. Fórmulas puras em TypeScript, valores em centavos e testes automatizados garantem que custo + impostos + margem fechem exatamente no preço.",
  },
  {
    icon: Database,
    title: "RAG com fontes honestas",
    text: "Cases, propostas e guias internos viram embeddings no Postgres (pgvector). As citações são conferidas contra os trechos recuperados — sem fonte relevante, não há citação.",
  },
  {
    icon: Plug,
    title: "Ferramentas via MCP",
    text: "Cinco tools de domínio (configuração, catálogo, projetos similares, preço e cronograma) expostas por um servidor MCP — consumidas pelo orquestrador e por clientes externos via stdio.",
  },
  {
    icon: ShieldCheck,
    title: "Multi-tenant de verdade",
    text: "Cada consulta é filtrada pela organização da sessão. Acesso cruzado responde 404. O orgId nunca vem do cliente nem do LLM.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              P
            </span>
            <span className="text-sm font-semibold text-slate-900">Pricer Chatbot</span>
          </Link>
          <nav className="flex items-center gap-1 sm:gap-2">
            <a href="#como-funciona" className="hidden rounded-md px-3 py-2 text-sm text-slate-600 hover:text-slate-900 sm:block">
              Como funciona
            </a>
            <a href="#arquitetura" className="hidden rounded-md px-3 py-2 text-sm text-slate-600 hover:text-slate-900 sm:block">
              Arquitetura
            </a>
            <Link href="/login" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
              Entrar
            </Link>
            <Link href="/register" className={cn(buttonVariants({ variant: "primary", size: "sm" }))}>
              Criar conta
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-50 via-white to-white"
          />
          <div className="relative mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-24">
            <div>
              <Badge variant="brand" className="mb-5">
                <Sparkles className="mr-1 size-3.5" /> RAG + MCP + LLM com motor determinístico
              </Badge>
              <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
                Estimativas de software com o preço, o prazo e as premissas na mesa.
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
                O copiloto de escopo e precificação para software houses pequenas e médias. A IA organiza o briefing e
                busca referências nos seus projetos; um motor determinístico calcula o preço — e você entrega uma
                proposta com a sua marca.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <DemoButton size="lg" variant="primary" label="Ver demonstração" />
                <Link href="/register" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
                  Criar conta gratuita <ArrowRight />
                </Link>
              </div>
              <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-emerald-600" /> Demonstração em 1 clique
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-emerald-600" /> LLM em free tier
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-emerald-600" /> PDF com identidade própria
                </li>
              </ul>
            </div>

            {/* Mock do painel */}
            <div className="relative">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xl shadow-indigo-100/60">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                      AS
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Portal do Associado</p>
                      <p className="text-xs text-slate-500">Aurora Software Studio · exemplo</p>
                    </div>
                  </div>
                  <Badge variant="success">Finalizada</Badge>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-indigo-50 p-4">
                    <p className="text-[11px] font-medium tracking-wide text-indigo-700 uppercase">Preço recomendado</p>
                    <p className="mt-1 text-2xl font-bold text-indigo-700">{formatBRL(3_487_786)}</p>
                    <p className="mt-1 text-xs text-indigo-600/80">Faixa de referência calculada pelo motor</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">Prazo</p>
                    <p className="mt-1 text-2xl font-bold text-slate-900">2 sprints</p>
                    <p className="mt-1 text-xs text-slate-500">4 semanas · 2 devs + designer + QA</p>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  {[
                    { label: "Custo direto + contingência", width: "55%", color: "bg-slate-400", value: "R$ 21.230,00" },
                    { label: "Overhead", width: "9%", color: "bg-sky-500", value: "R$ 3.184,50" },
                    { label: "Impostos", width: "10%", color: "bg-amber-500", value: "R$ 3.487,79" },
                    { label: "Margem", width: "20%", color: "bg-indigo-600", value: "R$ 6.975,57" },
                  ].map((row) => (
                    <div key={row.label}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="text-slate-600">{row.label}</span>
                        <span className="font-medium text-slate-900">{row.value}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className={cn("h-full rounded-full", row.color)} style={{ width: row.width }} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                  <FileText className="mt-0.5 size-4 shrink-0 text-indigo-600" />
                  <span>
                    <strong className="text-slate-900">Fontes consultadas:</strong> Case — Portal do Associado; Guia
                    interno de estimativa.
                  </span>
                </div>
              </div>
              <div className="absolute -bottom-4 -right-3 hidden rotate-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-lg sm:block">
                Motor determinístico · números conferidos em teste
              </div>
            </div>
          </div>
        </section>

        {/* Como funciona */}
        <section id="como-funciona" className="border-y border-slate-200 bg-slate-50 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold tracking-wide text-indigo-600 uppercase">Como funciona</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                Do briefing ao PDF em três passos
              </h2>
              <p className="mt-3 text-slate-600">
                Menos planilha, mais clareza. Você mantém o controle das horas e do time; o cálculo fica com o motor.
              </p>
            </div>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {steps.map((step) => (
                <Card key={step.title} className="border-slate-200/80">
                  <CardContent className="pt-6">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <step.icon className="size-5" />
                    </span>
                    <h3 className="mt-4 font-semibold text-slate-900">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.text}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Arquitetura e diferenciais */}
        <section id="arquitetura" className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold tracking-wide text-indigo-600 uppercase">Arquitetura e diferenciais</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                Números confiáveis, decisões explicáveis
              </h2>
              <p className="mt-3 text-slate-600">
                Uma escolha deliberada: a IA cuida da linguagem e do escopo; a matemática fica isolada em código puro
                e testado.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs font-medium text-slate-700 sm:text-sm">
              {[
                { icon: MessageSquareText, label: "Briefing + respostas" },
                { icon: Database, label: "RAG na sua base (pgvector)" },
                { icon: Sparkles, label: "LLM: clarificar + decompor horas" },
                { icon: Plug, label: "MCP: config, catálogo, preço, cronograma" },
                { icon: Wrench, label: "Motor determinístico (TS)" },
                { icon: FileText, label: "Painel + PDF" },
              ].map((item, index) => (
                <div key={item.label} className="flex items-center gap-2">
                  <span className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 shadow-sm">
                    <item.icon className="size-3.5 text-indigo-600" /> {item.label}
                  </span>
                  {index < 5 ? <ArrowRight className="hidden size-3.5 text-slate-400 sm:block" /> : null}
                </div>
              ))}
            </div>

            <div className="mt-8 grid gap-6 sm:grid-cols-2">
              {differentials.map((item) => (
                <div key={item.title} className="flex gap-4 rounded-xl border border-slate-200 p-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
                    <item.icon className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-slate-900">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA final */}
        <section className="border-t border-slate-200 bg-slate-900 py-16 text-white">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Veja uma estimativa completa em menos de um minuto
              </h2>
              <p className="mt-2 max-w-2xl text-slate-300">
                A demonstração abre a Aurora Software Studio com rate card, base de conhecimento e duas estimativas
                prontas — sem cadastro.
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <DemoButton size="lg" variant="primary" label="Abrir demonstração" />
              <Link
                href="/register"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "border-slate-700 bg-transparent text-white hover:bg-slate-800 hover:text-white",
                )}
              >
                Criar minha conta
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 text-sm text-slate-500 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-600 text-xs font-bold text-white">
              P
            </span>
            <span>
              <strong className="text-slate-700">Pricer Chatbot</strong> · projeto de portfólio
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/privacidade" className="inline-flex items-center gap-1.5 hover:text-slate-900">
              <Lock className="size-3.5" /> Privacidade e LGPD
            </Link>
            {githubUrl ? (
              <a href={githubUrl} className="inline-flex items-center gap-1.5 hover:text-slate-900" target="_blank" rel="noreferrer">
                <GitBranch className="size-3.5" /> GitHub
              </a>
            ) : null}
          </div>
        </div>
        <p className="mx-auto mt-4 max-w-6xl px-4 text-xs text-slate-400 sm:px-6">
          A demonstração usa dados fictícios e LLM em free tier — não cole dados reais ou sensíveis. Estimativas são
          não vinculantes e não constituem proposta comercial.
        </p>
      </footer>
    </div>
  );
}
