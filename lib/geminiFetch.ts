// Chamada ao Gemini com plano B: se um modelo estiver sobrecarregado (503), sem cota (429) ou tiver sido
// desativado (404), tenta o próximo da lista antes de desistir.
const MODELS = ["gemini-3.1-flash-lite", "gemini-flash-lite-latest", "gemini-flash-latest"];
const ATTEMPTS_PER_MODEL = 2;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class GeminiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function geminiGenerate(body: object): Promise<any> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new GeminiError(0, "A chave do Gemini não está configurada.");

  let status = 0;
  let detail = "";
  for (const model of MODELS) {
    for (let attempt = 1; attempt <= ATTEMPTS_PER_MODEL; attempt++) {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(25000),
      }).catch(() => null);
      if (res?.ok) return res.json();
      status = res?.status ?? 503;
      detail = res ? (await res.text()).slice(0, 300) : "sem resposta";
      console.warn(`Gemini ${model}: ${status} ${detail}`);
      if (status === 404) break; // modelo desativado: próximo
      if (status !== 503 && status !== 429 && status !== 500) throw new GeminiError(status, `Gemini API ${status}: ${detail}`);
      if (attempt < ATTEMPTS_PER_MODEL) await sleep(900);
    }
  }
  if (status === 429) throw new GeminiError(status, "A cota gratuita do Gemini acabou por agora. Tente de novo mais tarde.");
  throw new GeminiError(status, "O Gemini está sobrecarregado agora. Tente de novo em um minuto.");
}
