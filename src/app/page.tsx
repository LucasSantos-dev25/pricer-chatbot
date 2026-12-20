import { cn } from "@/lib/utils";

const pillars = [
  {
    title: "Motor determinístico",
    text: "Preço, faixa e cronograma calculados em TypeScript puro — o LLM nunca calcula dinheiro.",
  },
  {
    title: "RAG com fontes honestas",
    text: "Cases e propostas da própria software house calibram as horas, com citações conferidas.",
  },
  {
    title: "MCP + PDF com a sua marca",
    text: "Ferramentas de domínio expostas via MCP e uma proposta pronta para enviar ao cliente.",
  },
];

export default function HomePage() {
  return (
    <main className="min-h-dvh bg-white">
      <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6 py-8">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              P
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">Pricer Chatbot</p>
              <p className="text-xs text-slate-500">Estimativas para software houses</p>
            </div>
          </div>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
            MVP em construção
          </span>
        </header>

        <section className="flex flex-1 flex-col justify-center py-16">
          <p className="text-xs font-semibold tracking-[0.2em] text-indigo-600 uppercase">
            Escopo · preço · prazo
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
            Estimativas de software com o preço, o prazo e as premissas na mesa.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-slate-600">
            O time descreve o projeto em linguagem natural, a IA pergunta o que falta e decompõe o
            escopo usando a base de conhecimento da empresa. Um motor determinístico calcula preço,
            faixa e cronograma — e a proposta sai em PDF com a identidade da sua marca.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {pillars.map((pillar) => (
              <div
                key={pillar.title}
                className={cn(
                  "rounded-xl border border-slate-200 bg-slate-50/60 p-5",
                  "transition-colors hover:border-indigo-200 hover:bg-indigo-50/40",
                )}
              >
                <h2 className="text-sm font-semibold text-slate-900">{pillar.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{pillar.text}</p>
              </div>
            ))}
          </div>
        </section>

        <footer className="border-t border-slate-200 pt-5 text-xs text-slate-500">
          Projeto de portfólio — estimativas geradas são não vinculantes e não constituem proposta
          comercial.
        </footer>
      </div>
    </main>
  );
}
