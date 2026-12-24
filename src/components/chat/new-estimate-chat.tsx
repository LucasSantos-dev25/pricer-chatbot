"use client";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Info,
  Loader2,
  MessageSquareText,
  Pencil,
  Send,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldHint, Label, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export interface DraftQuestion {
  id: string;
  question: string;
  why: string;
  defaultAnswer: string;
  answer: string;
}

export interface ResumeDraft {
  id: string;
  brief: string;
  questions: DraftQuestion[];
}

const SAMPLE_BRIEFING = `Portal do Associado para uma cooperativa de crédito regional. O associado deve fazer login com recuperação de senha, consultar e atualizar dados cadastrais com upload de documentos, emitir segunda via de boletos e acompanhar histórico de atendimentos e solicitações. Precisamos de integração com três sistemas legados (cobrança, cadastro e protocolo de atendimento), sendo que o de cobrança expõe API REST com documentação parcial. A identidade visual já existe e será fornecida pelo cliente. O time do cliente tem disponibilidade para validações semanais. Esperamos cerca de 15 mil associados acessando, com pico de 500 acessos simultâneos. O prazo desejado é de até 2 meses após o início do projeto.`;

const GENERATION_STAGES = [
  { label: "Buscando projetos similares na sua base…", hint: "RAG: 1 embedding + busca por similaridade no pgvector" },
  { label: "Montando entregáveis e horas por papel…", hint: "LLM: decomposição estruturada, sem valores monetários" },
  { label: "Calculando preço e prazo…", hint: "Motor determinístico via MCP: preço, faixa e cronograma" },
];

interface ApiError {
  error?: string;
  message?: string;
}

export function NewEstimateChat({ draft, isDemo }: { draft: ResumeDraft | null; isDemo: boolean }) {
  const router = useRouter();
  const { toast } = useToast();

  const [phase, setPhase] = useState<"briefing" | "clarifying" | "generating">(draft ? "clarifying" : "briefing");
  const [estimateId, setEstimateId] = useState<string | null>(draft?.id ?? null);
  const [briefing, setBriefing] = useState(draft?.brief ?? "");
  const [questions, setQuestions] = useState<DraftQuestion[]>(draft?.questions ?? []);
  const [error, setError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [stage, setStage] = useState(0);
  const [generating, setGenerating] = useState(false);
  const stageTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (stageTimer.current) clearInterval(stageTimer.current);
    };
  }, []);

  function resetToBriefing() {
    if (stageTimer.current) clearInterval(stageTimer.current);
    setPhase("briefing");
    setQuestions([]);
    setError(null);
    setGenerating(false);
  }

  async function discardDraftAndEdit() {
    const currentId = estimateId;
    if (currentId) {
      fetch(`/api/estimates/${currentId}`, { method: "DELETE" }).catch(() => undefined);
    }
    setEstimateId(null);
    resetToBriefing();
  }

  async function handleAnalyze(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const trimmed = briefing.trim();
    if (trimmed.length < 20) {
      setError("Descreva o projeto com pelo menos 20 caracteres.");
      return;
    }
    setError(null);
    setAnalyzing(true);
    try {
      const response = await fetch("/api/estimates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefing: trimmed }),
      });
      const data = (await response.json().catch(() => ({}))) as ApiError & {
        id?: string;
        questions?: Array<{ id: string; question: string; why: string; defaultAnswer: string }>;
      };
      if (!response.ok || !data.id) {
        throw new Error(data.message ?? "Não foi possível analisar o briefing agora.");
      }
      setEstimateId(data.id);
      setQuestions(
        (data.questions ?? []).map((question) => ({
          ...question,
          answer: question.defaultAnswer,
        })),
      );
      setPhase("clarifying");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Erro inesperado ao analisar o briefing.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleGenerate(useDefaults = false) {
    if (!estimateId) return;
    const answers = useDefaults
      ? questions.map((question) => ({ ...question, answer: question.defaultAnswer }))
      : questions;
    if (useDefaults) setQuestions(answers);

    setError(null);
    setGenerating(true);
    setPhase("generating");
    setStage(0);
    if (stageTimer.current) clearInterval(stageTimer.current);
    stageTimer.current = setInterval(() => {
      setStage((current) => Math.min(current + 1, GENERATION_STAGES.length - 1));
    }, 2_500);

    try {
      const response = await fetch(`/api/estimates/${estimateId}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers: answers.map((question) => ({
            questionId: question.id,
            question: question.question,
            answer: question.answer.trim() || question.defaultAnswer,
          })),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as ApiError;
      if (!response.ok) {
        throw new Error(data.message ?? "Não foi possível gerar a estimativa agora.");
      }
      if (stageTimer.current) clearInterval(stageTimer.current);
      toast("Estimativa gerada! Revise as horas e o time no painel.", "success");
      router.push(`/estimates/${estimateId}`);
      router.refresh();
    } catch (caught) {
      if (stageTimer.current) clearInterval(stageTimer.current);
      setGenerating(false);
      setPhase("clarifying");
      setError(caught instanceof Error ? caught.message : "Erro inesperado ao gerar a estimativa.");
    }
  }

  const stageLabels = ["Briefing", "Clarificação", "Estimativa"];

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm text-slate-500">Nova estimativa</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Conte o projeto. O resto a gente organiza.</h1>
        <p className="mt-1 text-sm text-slate-600">
          A IA clarifica e decompõe o escopo em horas por papel; o motor determinístico calcula preço, faixa e prazo.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          {/* Trilha de progresso */}
          <ol className="flex items-center gap-2 text-xs font-medium">
            {stageLabels.map((label, index) => {
              const activeIndex = phase === "briefing" ? 0 : phase === "clarifying" ? 1 : 2;
              const done = index < activeIndex || (index === 2 && phase === "generating");
              return (
                <li key={label} className="flex flex-1 items-center gap-2">
                  <span
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                      done
                        ? "bg-emerald-600 text-white"
                        : index === activeIndex
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-200 text-slate-500",
                    )}
                  >
                    {done ? <CheckCircle2 className="size-3.5" /> : index + 1}
                  </span>
                  <span className={cn(index === activeIndex ? "text-slate-900" : "text-slate-500")}>{label}</span>
                  {index < stageLabels.length - 1 ? <span className="h-px flex-1 bg-slate-200" /> : null}
                </li>
              );
            })}
          </ol>

          {/* Erro com retry */}
          {error ? (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="flex gap-2.5">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p className="font-medium">Algo não saiu como esperado</p>
                  <p className="mt-0.5">{error}</p>
                </div>
              </div>
              {phase === "clarifying" && estimateId ? (
                <Button variant="outline" size="sm" onClick={() => handleGenerate(false)} disabled={generating}>
                  Tentar novamente
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={() => setError(null)}>
                  Fechar
                </Button>
              )}
            </div>
          ) : null}

          {phase === "briefing" ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquareText className="size-4 text-indigo-600" /> Briefing do projeto
                </CardTitle>
                <CardDescription>
                  Cole o briefing que você recebeu do cliente ou descreva o projeto com suas palavras.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAnalyze} className="space-y-3">
                  <Label htmlFor="briefing" className="sr-only">
                    Briefing do projeto
                  </Label>
                  <Textarea
                    id="briefing"
                    value={briefing}
                    onChange={(event) => setBriefing(event.target.value)}
                    placeholder="Ex.: Portal web para associados com login, segunda via de boletos e integração com o sistema legado de cobrança. Cerca de 15 mil usuários, prazo de 2 meses…"
                    className="min-h-56 text-[15px] leading-relaxed"
                    maxLength={12_000}
                    disabled={analyzing}
                    autoFocus
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{briefing.trim().length.toLocaleString("pt-BR")} / 12.000 caracteres</span>
                    <button
                      type="button"
                      onClick={() => setBriefing(SAMPLE_BRIEFING)}
                      disabled={analyzing}
                      className="font-medium text-indigo-600 hover:underline disabled:opacity-50"
                    >
                      Usar briefing de exemplo
                    </button>
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" variant="primary" disabled={analyzing}>
                      {analyzing ? <Loader2 className="animate-spin" /> : <Sparkles />}
                      {analyzing ? "Analisando briefing…" : "Analisar briefing"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {phase !== "briefing" ? (
            <div className="space-y-4">
              {/* Mensagem do usuário */}
              <div className="flex justify-end">
                <div className="max-w-[92%] rounded-2xl rounded-br-sm bg-slate-900 px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-white">
                  {briefing}
                </div>
              </div>

              {/* Mensagem do assistente */}
              <div className="flex gap-3">
                <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
                  <Sparkles className="size-4" />
                </span>
                <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm border border-slate-200 bg-white p-4 shadow-sm">
                  {questions.length > 0 ? (
                    <>
                      <p className="text-sm text-slate-700">
                        Antes de estimar, preciso confirmar {questions.length}{" "}
                        {questions.length === 1 ? "ponto" : "pontos"}. Responda abaixo ou use as respostas padrão
                        sugeridas.
                      </p>
                      <div className="mt-4 space-y-4">
                        {questions.map((question, index) => (
                          <div key={question.id} className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
                            <Label htmlFor={`answer-${question.id}`} className="text-sm text-slate-900">
                              {index + 1}. {question.question}
                            </Label>
                            {question.why ? <FieldHint className="mb-2 mt-0.5">{question.why}</FieldHint> : null}
                            <Textarea
                              id={`answer-${question.id}`}
                              value={question.answer}
                              onChange={(event) =>
                                setQuestions((current) =>
                                  current.map((item) =>
                                    item.id === question.id ? { ...item, answer: event.target.value } : item,
                                  ),
                                )
                              }
                              disabled={generating}
                              className="min-h-16 bg-white text-sm"
                              maxLength={2_000}
                            />
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={discardDraftAndEdit}
                          disabled={generating}
                          className="self-start"
                        >
                          <Pencil /> Editar briefing
                        </Button>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <Button variant="outline" onClick={() => handleGenerate(true)} disabled={generating}>
                            Usar padrões
                          </Button>
                          <Button variant="primary" onClick={() => handleGenerate(false)} disabled={generating}>
                            {generating ? <Loader2 className="animate-spin" /> : <Send />}
                            Gerar estimativa
                          </Button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-sm text-slate-700">
                        O briefing já está claro — não preciso de perguntas extras. Você pode gerar a estimativa
                        agora.
                      </p>
                      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={discardDraftAndEdit}
                          disabled={generating}
                          className="self-start"
                        >
                          <Pencil /> Editar briefing
                        </Button>
                        <Button variant="primary" onClick={() => handleGenerate(false)} disabled={generating}>
                          {generating ? <Loader2 className="animate-spin" /> : <Send />}
                          Gerar estimativa
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          ) : null}

          {phase === "generating" ? (
            <Card className="border-indigo-200 bg-indigo-50/40">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin text-indigo-600" /> Gerando sua estimativa…
                </CardTitle>
                <CardDescription>Normalmente leva de 10 a 30 segundos. Não feche esta página.</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  {GENERATION_STAGES.map((item, index) => {
                    const state = index < stage ? "done" : index === stage ? "active" : "pending";
                    return (
                      <li key={item.label} className="flex items-start gap-3">
                        <span
                          className={cn(
                            "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                            state === "done"
                              ? "bg-emerald-600 text-white"
                              : state === "active"
                                ? "bg-indigo-600 text-white"
                                : "bg-slate-200 text-slate-500",
                          )}
                        >
                          {state === "done" ? (
                            <CheckCircle2 className="size-3.5" />
                          ) : state === "active" ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <span className="text-[11px] font-semibold">{index + 1}</span>
                          )}
                        </span>
                        <div>
                          <p className={cn("text-sm font-medium", state === "pending" ? "text-slate-500" : "text-slate-900")}>
                            {item.label}
                          </p>
                          <p className="text-xs text-slate-500">{item.hint}</p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          ) : null}
        </div>

        {/* Painel lateral */}
        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">O que ajuda a acertar</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-600">
              <p>Inclua no briefing, se souber:</p>
              <ul className="list-disc space-y-1 pl-4">
                <li>Entregáveis e funcionalidades principais</li>
                <li>Integrações com sistemas externos ou legados</li>
                <li>Perfis e volume de usuários</li>
                <li>Prazo desejado e restrições</li>
                <li>Plataformas (web, mobile, offline) e dados/LGPD</li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Como funciona por dentro</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600">
              <p>
                <Badge variant="brand" className="mr-1.5">RAG</Badge>
                Busca trechos de cases, propostas e guias da sua base de conhecimento.
              </p>
              <p>
                <Badge variant="brand" className="mr-1.5">LLM</Badge>
                Faz até 4 perguntas e estima horas por papel. Nunca calcula dinheiro.
              </p>
              <p>
                <Badge variant="brand" className="mr-1.5">Motor</Badge>
                Calcula preço, faixa e cronograma com o seu rate card e configuração.
              </p>
            </CardContent>
          </Card>

          {isDemo ? (
            <div className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" />
              <p>
                <strong>Modo demonstração:</strong> use apenas dados fictícios. No free tier o provedor de IA pode usar o
                conteúdo para melhorar seus serviços.
              </p>
            </div>
          ) : (
            <div className="flex gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-500">
              <Info className="mt-0.5 size-4 shrink-0" />
              <p>
                As chamadas de IA usam o free tier do Google AI Studio. Não cole dados pessoais ou confidenciais de
                clientes. <a href="/privacidade" className="underline">Saiba mais</a>.
              </p>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
            <ArrowRight className="mr-1 inline size-3.5" />
            Ao final você revisa horas, time e premissas antes de finalizar e baixar o PDF.
          </div>
        </aside>
      </div>
    </div>
  );
}
