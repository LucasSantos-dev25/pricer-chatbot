export interface ChunkOptions {
  /** Tamanho máximo aproximado do chunk em caracteres (~4 chars/token). */
  maxChars?: number;
  /** Sobreposição entre chunks consecutivos da mesma seção. */
  overlapChars?: number;
}

export interface TextChunk {
  index: number;
  content: string;
  /** Título da seção (heading markdown) que originou o chunk, se houver. */
  section: string | null;
}

const DEFAULTS = { maxChars: 3_200, overlapChars: 400 };

interface Section {
  title: string | null;
  body: string;
}

/** Divide markdown em seções por cabeçalhos (#, ##, ###). */
export function splitMarkdownSections(content: string): Section[] {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const sections: Section[] = [];
  let currentTitle: string | null = null;
  let buffer: string[] = [];

  const flush = () => {
    const body = buffer.join("\n").trim();
    if (body.length > 0) sections.push({ title: currentTitle, body });
    buffer = [];
  };

  for (const line of lines) {
    const heading = /^(#{1,4})\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      flush();
      currentTitle = heading[2].trim();
      continue;
    }
    buffer.push(line);
  }
  flush();

  return sections.length > 0 ? sections : [{ title: null, body: content.trim() }];
}

function splitLongText(text: string, maxChars: number, overlapChars: number): string[] {
  const pieces: string[] = [];
  const sentences = text.split(/(?<=[.!?;])\s+|\n+/).filter((part) => part.trim().length > 0);
  let current = "";

  const pushCurrent = () => {
    if (current.trim().length > 0) pieces.push(current.trim());
    current = "";
  };

  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (trimmed.length > maxChars) {
      pushCurrent();
      // Sentença gigante: quebra por palavras com sobreposição.
      let start = 0;
      while (start < trimmed.length) {
        const end = Math.min(trimmed.length, start + maxChars);
        pieces.push(trimmed.slice(start, end).trim());
        if (end >= trimmed.length) break;
        start = Math.max(end - overlapChars, start + 1);
      }
      continue;
    }
    if ((current + " " + trimmed).trim().length > maxChars) {
      pushCurrent();
      // Sobreposição: repete o final do chunk anterior.
      const tail = pieces.length > 0 ? pieces[pieces.length - 1].slice(-overlapChars) : "";
      current = tail ? `${tail.trim()} ${trimmed}` : trimmed;
    } else {
      current = current ? `${current} ${trimmed}` : trimmed;
    }
  }
  pushCurrent();
  return pieces;
}

/**
 * Chunking para RAG: quebra por seção/cabeçalho e, dentro da seção, agrupa
 * parágrafos até maxChars com sobreposição entre chunks.
 */
export function chunkText(content: string, options: ChunkOptions = {}): TextChunk[] {
  const maxChars = options.maxChars ?? DEFAULTS.maxChars;
  const overlapChars = options.overlapChars ?? DEFAULTS.overlapChars;
  const sections = splitMarkdownSections(content);
  const chunks: TextChunk[] = [];

  for (const section of sections) {
    const prefix = section.title ? `${section.title}\n` : "";
    const paragraphs = section.body
      .split(/\n{2,}/)
      .map((paragraph) => paragraph.trim())
      .filter(Boolean);

    let current = "";
    const flush = () => {
      if (current.trim().length > 0) {
        chunks.push({ index: chunks.length, content: `${prefix}${current.trim()}`.trim(), section: section.title });
      }
      current = "";
    };

    for (const paragraph of paragraphs) {
      const candidate = current ? `${current}\n\n${paragraph}` : paragraph;
      if (candidate.length + prefix.length <= maxChars) {
        current = candidate;
        continue;
      }
      if (current) {
        flush();
        const tail = chunks.length > 0 ? chunks[chunks.length - 1].content.slice(-overlapChars) : "";
        const withOverlap = tail ? `${tail}\n\n${paragraph}` : paragraph;
        if (withOverlap.length + prefix.length <= maxChars) {
          current = withOverlap;
          continue;
        }
      }
      if (paragraph.length + prefix.length <= maxChars) {
        current = paragraph;
      } else {
        for (const piece of splitLongText(paragraph, Math.max(400, maxChars - prefix.length), overlapChars)) {
          chunks.push({ index: chunks.length, content: `${prefix}${piece}`.trim(), section: section.title });
        }
        current = "";
      }
    }
    flush();
  }

  return chunks;
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
