import { geminiGenerate } from "@/lib/geminiFetch";

export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

export async function askGemini(systemContext: string, question: string, history: ChatTurn[] = []): Promise<string> {
  const data = await geminiGenerate({
    systemInstruction: { parts: [{ text: systemContext }] },
    contents: [
      ...history.map((turn) => ({ role: turn.role === "user" ? "user" : "model", parts: [{ text: turn.text }] })),
      { role: "user", parts: [{ text: question }] },
    ],
  });
  const text: string = (data.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("").trim();
  if (!text) throw new Error("Gemini não retornou uma resposta.");
  return text;
}
