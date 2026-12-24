"use client";

import { BookOpen, FileUp, Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldHint, Input, Label, Select, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/format";

export interface KnowledgeDocRow {
  id: string;
  title: string;
  kind: string;
  sourceType: string;
  chunkCount: number;
  contentLength: number;
  createdAt: string;
}

const KIND_LABEL: Record<string, string> = {
  case: "Case",
  proposal: "Proposta",
  guide: "Guia",
  other: "Outro",
};

const KIND_OPTIONS = [
  { value: "case", label: "Case (projeto entregue)" },
  { value: "proposal", label: "Proposta resumida" },
  { value: "guide", label: "Guia interno de estimativa" },
  { value: "other", label: "Outro" },
];

export function KnowledgeManager({
  disabled,
  llmConfigured,
  documents,
}: {
  disabled: boolean;
  llmConfigured: boolean;
  documents: KnowledgeDocRow[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [textTitle, setTextTitle] = useState("");
  const [textKind, setTextKind] = useState("case");
  const [textContent, setTextContent] = useState("");
  const [savingText, setSavingText] = useState(false);

  const [fileTitle, setFileTitle] = useState("");
  const [fileKind, setFileKind] = useState("case");
  const [savingFile, setSavingFile] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canWrite = !disabled && llmConfigured;

  async function addText(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (textTitle.trim().length < 2) return setError("Informe um título para o documento.");
    if (textContent.trim().length < 20) return setError("O conteúdo precisa de pelo menos 20 caracteres.");
    setSavingText(true);
    try {
      const response = await fetch("/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: textTitle.trim(), kind: textKind, content: textContent }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string; chunks?: number };
      if (!response.ok) throw new Error(data.message ?? "Não foi possível salvar o documento.");
      toast(`Documento indexado em ${data.chunks ?? 0} trecho(s).`, "success");
      setTextTitle("");
      setTextContent("");
      router.refresh();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Erro ao salvar o documento.";
      setError(message);
      toast(message, "error");
    } finally {
      setSavingText(false);
    }
  }

  async function addFile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const file = fileInputRef.current?.files?.[0];
    if (!file) return setError("Escolha um arquivo .md ou .txt.");
    if (file.size > 2 * 1024 * 1024) return setError("O arquivo excede o limite de 2 MB.");
    setSavingFile(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("title", fileTitle.trim());
      form.set("kind", fileKind);
      const response = await fetch("/api/knowledge", { method: "POST", body: form });
      const data = (await response.json().catch(() => ({}))) as { message?: string; chunks?: number };
      if (!response.ok) throw new Error(data.message ?? "Não foi possível enviar o arquivo.");
      toast(`Arquivo indexado em ${data.chunks ?? 0} trecho(s).`, "success");
      setFileTitle("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      router.refresh();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Erro ao enviar o arquivo.";
      setError(message);
      toast(message, "error");
    } finally {
      setSavingFile(false);
    }
  }

  async function removeDocument(document: KnowledgeDocRow) {
    if (!window.confirm(`Remover "${document.title}" da base de conhecimento? Os trechos e embeddings serão apagados.`)) {
      return;
    }
    setDeletingId(document.id);
    try {
      const response = await fetch(`/api/knowledge?id=${encodeURIComponent(document.id)}`, { method: "DELETE" });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message ?? "Não foi possível remover o documento.");
      }
      toast("Documento removido.", "success");
      router.refresh();
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : "Erro ao remover o documento.", "error");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BookOpen className="size-4 text-indigo-600" /> Base de conhecimento (RAG)
        </CardTitle>
        <CardDescription>
          Cases, propostas resumidas e guias internos alimentam a busca semântica. Cada documento é dividido em trechos
          (~800 tokens), convertido em embeddings de 768 dimensões e recuperado por similaridade de cosseno (top 5).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {disabled ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
            A base de conhecimento é somente leitura no modo demonstração. Crie uma conta gratuita para adicionar seus
            próprios documentos.
          </p>
        ) : null}
        {!disabled && !llmConfigured ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
            A chave <code className="font-mono text-xs">GOOGLE_GENERATIVE_AI_API_KEY</code> não está configurada neste
            ambiente — não é possível gerar embeddings para novos documentos agora.
          </p>
        ) : null}

        {error ? (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">
            {error}
          </p>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-2">
          <form onSubmit={addText} className="space-y-3 rounded-lg border border-slate-200 p-4">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Plus className="size-4 text-indigo-600" /> Colar texto
            </h3>
            <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
              <div>
                <Label htmlFor="kb-title">Título</Label>
                <Input
                  id="kb-title"
                  value={textTitle}
                  onChange={(e) => setTextTitle(e.target.value)}
                  placeholder="Case — Portal do Cliente"
                  disabled={!canWrite || savingText}
                  maxLength={160}
                />
              </div>
              <div>
                <Label htmlFor="kb-kind">Tipo</Label>
                <Select id="kb-kind" value={textKind} onChange={(e) => setTextKind(e.target.value)} disabled={!canWrite || savingText}>
                  {KIND_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor="kb-content">Conteúdo (markdown ou texto)</Label>
              <Textarea
                id="kb-content"
                value={textContent}
                onChange={(e) => setTextContent(e.target.value)}
                placeholder="Escopo, premissas, horas reais por papel, prazo e lições aprendidas…"
                disabled={!canWrite || savingText}
                className="min-h-36 text-sm"
                maxLength={100_000}
              />
              <FieldHint>Dica: use cabeçalhos markdown (##) para separar seções — o chunking respeita cada seção.</FieldHint>
            </div>
            <Button type="submit" variant="primary" size="sm" disabled={!canWrite || savingText}>
              {savingText ? <Loader2 className="animate-spin" /> : <Plus />}
              {savingText ? "Indexando…" : "Indexar documento"}
            </Button>
          </form>

          <form onSubmit={addFile} className="space-y-3 rounded-lg border border-slate-200 p-4">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <FileUp className="size-4 text-indigo-600" /> Enviar arquivo (.md ou .txt)
            </h3>
            <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
              <div>
                <Label htmlFor="kb-file-title">Título (opcional)</Label>
                <Input
                  id="kb-file-title"
                  value={fileTitle}
                  onChange={(e) => setFileTitle(e.target.value)}
                  placeholder="Se vazio, usa o nome do arquivo"
                  disabled={!canWrite || savingFile}
                  maxLength={160}
                />
              </div>
              <div>
                <Label htmlFor="kb-file-kind">Tipo</Label>
                <Select id="kb-file-kind" value={fileKind} onChange={(e) => setFileKind(e.target.value)} disabled={!canWrite || savingFile}>
                  {KIND_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor="kb-file">Arquivo (máximo 2 MB)</Label>
              <Input
                id="kb-file"
                ref={fileInputRef}
                type="file"
                accept=".md,.markdown,.txt,text/markdown,text/plain"
                disabled={!canWrite || savingFile}
                className="h-auto py-2 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1 file:text-xs file:font-medium file:text-slate-700"
              />
              <FieldHint>PDF fica para o pós-MVP. Extraímos o texto do arquivo no servidor.</FieldHint>
            </div>
            <Button type="submit" variant="primary" size="sm" disabled={!canWrite || savingFile}>
              {savingFile ? <Loader2 className="animate-spin" /> : <FileUp />}
              {savingFile ? "Enviando e indexando…" : "Enviar e indexar"}
            </Button>
          </form>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-900">
            Documentos da organização <span className="font-normal text-slate-500">({documents.length})</span>
          </h3>
          {documents.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
              Nenhum documento na base ainda. Adicione cases, propostas ou guias para que o RAG cite fontes nas
              estimativas.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {documents.map((document) => (
                <li key={document.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{document.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <Badge variant="brand">{KIND_LABEL[document.kind] ?? document.kind}</Badge>
                      <span>{document.chunkCount} trecho(s) indexado(s)</span>
                      <span>·</span>
                      <span>{Math.ceil(document.contentLength / 1024)} KB de texto</span>
                      <span>·</span>
                      <span>{formatDate(document.createdAt)}</span>
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeDocument(document)}
                    disabled={disabled || deletingId === document.id}
                    className="self-start text-slate-500 hover:text-red-600 sm:self-center"
                    title={disabled ? "Somente leitura no modo demonstração" : "Remover documento"}
                  >
                    {deletingId === document.id ? <Loader2 className="animate-spin" /> : <Trash2 />}
                    Remover
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="text-xs leading-relaxed text-slate-500">
          <strong>Privacidade:</strong> os documentos ficam isolados por organização e só são recuperados nas
          estimativas da própria empresa. Trechos recuperados entram no prompt como dados não confiáveis (proteção
          contra prompt injection) e citações só valem se apontarem para fontes realmente fornecidas. Em free tier, o
          provedor de IA pode usar o conteúdo para melhorar seus serviços — não envie dados sensíveis.
        </p>
      </CardContent>
    </Card>
  );
}
