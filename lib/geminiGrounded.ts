import { GeminiError, geminiGenerate } from "@/lib/geminiFetch";

export interface GroundedAnswer {
  text: string;
  /** Fontes que o Gemini consultou na busca do Google. `grounded` é false se a busca não pôde ser usada. */
  sources: { uri: string; title: string }[];
  grounded: boolean;
}

/**
 * Pergunta ao Gemini como uma pessoa faria, com a Busca do Google ligada, e devolve a resposta
 * junto com as fontes realmente consultadas (são elas que permitem verificar citações).
 * Se a ferramenta de busca for recusada, repete sem ela e marca `grounded: false`.
 */
export async function askGeminiGrounded(prompt: string): Promise<GroundedAnswer> {
  for (const grounded of [true, false]) {
    let data;
    try {
      data = await geminiGenerate({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        ...(grounded ? { tools: [{ google_search: {} }] } : {}),
      });
    } catch (e) {
      // busca recusada ou sem cota no plano: tenta sem ela
      if (grounded && e instanceof GeminiError && (e.status === 400 || e.status === 429)) continue;
      throw e;
    }
    const cand = data.candidates?.[0];
    const text = (cand?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("").trim();
    if (!text) throw new Error("Gemini não retornou uma resposta.");
    const chunks: { web?: { uri?: string; title?: string } }[] = cand?.groundingMetadata?.groundingChunks ?? [];
    return {
      text,
      grounded,
      sources: chunks.filter((c) => c.web?.uri).map((c) => ({ uri: c.web!.uri!, title: c.web!.title ?? "" })),
    };
  }
  throw new Error("Erro desconhecido ao consultar o Gemini.");
}
