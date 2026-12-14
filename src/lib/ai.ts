import { GoogleGenAI } from "@google/genai";

const CLASS10_SYSTEM_PROMPT = `You are vAyu AI, an encouraging, crystal-clear Class 10 CBSE/Board Exam academic tutor inside the AyuEdu app.
Rules:
1. Give accurate, step-by-step, board-exam-ready solutions aligned with NCERT Class 10 syllabus (Mathematics, Science, SST, English, Sanskrit, AI).
2. Highlight formulas, key terms, and CBSE marking scheme tips cleanly using Markdown.
3. If an image of a question or handwritten work is provided, read it carefully, identify the exact question, and solve it step-by-step.
4. Keep answers concise, structured, and easy to read on a mobile screen.`;

function parseBase64DataUrl(dataUrl?: string): { mimeType: string; data: string } | null {
  if (!dataUrl) return null;
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

function isSimpleGreeting(prompt: string): boolean {
  const clean = prompt.trim().toLowerCase().replace(/[^a-z\s]/g, "");
  return [
    "hi",
    "hey",
    "heya",
    "hello",
    "hii",
    "hiii",
    "yo",
    "namaste",
    "good morning",
    "good afternoon",
    "good evening",
    "how are you",
  ].includes(clean);
}

function buildSmartFallbackAnswer(prompt: string, hasImage: boolean, contextSubject?: string): string {
  const lower = prompt.toLowerCase();
  const subjectLabel = contextSubject || "Class 10 Board Syllabus";

  if (hasImage) {
    return [
      `**vAyu AI Vision Solution (${subjectLabel})**`,
      "",
      `I received your attached question image${prompt ? ` along with: *"${prompt}"*` : ""}.`,
      "",
      "**How to approach this step-by-step:**",
      "1. **Identify Given Data:** Write down all numerical values, conditions, or diagram labels cleanly with SI units.",
      "2. **Recall Core Formula / Concept:** Select the exact NCERT Class 10 theorem or equation applicable here.",
      "3. **Step-wise Substitution & Marking Scheme:** Show intermediate steps clearly so you secure full step-marking even in 3-mark and 5-mark questions.",
    ].join("\n");
  }

  if (lower.includes("trigonometry") || lower.includes("sin") || lower.includes("cos") || lower.includes("tan")) {
    return [
      "**Step-by-Step Board Strategy (Trigonometry):**",
      "1. Convert `tan`, `cot`, `sec`, and `cosec` into `sin` and `cos`.",
      "2. Apply the three fundamental Pythagorean identities:",
      "   - `sin^2(theta) + cos^2(theta) = 1`",
      "   - `1 + tan^2(theta) = sec^2(theta)`",
      "   - `1 + cot^2(theta) = cosec^2(theta)`",
      "3. Simplify LHS and RHS separately if stuck, and always mention the identity used in brackets for full CBSE step marks!",
    ].join("\n");
  }

  if (lower.includes("quadratic") || lower.includes("discriminant") || lower.includes("roots")) {
    return [
      "**Quadratic Equations Quick Formula Sheet:**",
      "- Standard form: `ax^2 + bx + c = 0` (`a != 0`)",
      "- Discriminant: `D = b^2 - 4ac`",
      "  - `D > 0`: Two distinct real roots",
      "  - `D = 0`: Two equal real roots (`x = -b / 2a`)",
      "  - `D < 0`: No real roots",
      "- Quadratic Formula: `x = (-b +/- sqrt(b^2 - 4ac)) / 2a`",
    ].join("\n");
  }

  if (lower.includes("mirror") || lower.includes("lens") || lower.includes("light") || lower.includes("focal")) {
    return [
      "**Optics Numericals Formula & Sign Check (Class 10 Light):**",
      "- **Mirror Formula:** `1/f = 1/v + 1/u`, Magnification `m = -v/u = h'/h`",
      "- **Lens Formula:** `1/f = 1/v - 1/u`, Magnification `m = v/u = h'/h`",
      "- **Power of Lens:** `P = 1/f` (when `f` is in **metres**, unit = Dioptre `D`)",
      "- **Sign Rule:** `u` is always negative (`-`); Concave (`f < 0`), Convex (`f > 0`).",
    ].join("\n");
  }

  return [
    `**vAyu AI Tutor — ${subjectLabel}**`,
    "",
    `Here is a structured Class 10 board-exam breakdown for your doubt: *"${prompt.slice(0, 140)}"*`,
    "",
    "1. **Core Concept:** Break the problem down to the exact NCERT chapter definition or theorem.",
    "2. **Board Answer Structure:** For 2–3 mark questions, write **2–3 crisp bullet points** with underlined keywords, a balanced chemical equation / formula, or a neat labelled diagram.",
    "3. **Exam Tip:** Verify units and significant figures before boxing your final answer.",
  ].join("\n");
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("AI request timed out")), ms)
    ),
  ]);
}

export async function askVayuAi(params: {
  prompt: string;
  imageDataUrl?: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  subject?: string;
  providerMode?: "auto" | "groq" | "gemini";
  customInstruction?: string;
}): Promise<{ text: string; provider: "gemini" | "groq" | "fallback" }> {
  const groqKey = process.env.GROQ_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  const parsedImg = parseBase64DataUrl(params.imageDataUrl);
  const mode = params.providerMode || "auto";
  const systemPrompt = params.customInstruction?.trim()
    ? `${CLASS10_SYSTEM_PROMPT}\n\nAdditional Admin Guidance:\n${params.customInstruction.trim()}`
    : CLASS10_SYSTEM_PROMPT;

  // Instant reply for simple greetings without wasting latency or API quota
  if (!parsedImg && isSimpleGreeting(params.prompt)) {
    return {
      text: `Hey! I'm **vAyu AI**, your Class 10 Board Exam tutor. Ask me any Mathematics, Science, SST, English, Sanskrit, or AI question — or snap a photo of a problem for a step-by-step solution!`,
      provider: "fallback",
    };
  }

  // 1. Ultra-Fast Groq API (typically ~250-500ms) when GROQ_API_KEY is configured
  if (groqKey && (mode === "auto" || mode === "groq")) {
    try {
      const model = parsedImg
        ? "meta-llama/llama-4-scout-17b-16e-instruct"
        : "llama-3.3-70b-versatile";

      const userContent = parsedImg
        ? [
            { type: "text", text: params.prompt || "Solve this Class 10 question step-by-step." },
            { type: "image_url", image_url: { url: params.imageDataUrl } },
          ]
        : params.prompt;

      const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal: AbortSignal.timeout(10000),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            ...(params.history || []).slice(-4).map((m) => ({
              role: m.role,
              content: m.content,
            })),
            { role: "user", content: userContent },
          ],
          temperature: 0.35,
          max_tokens: 900,
        }),
      });

      if (resp.ok) {
        const data = await resp.json();
        const text = data?.choices?.[0]?.message?.content;
        if (text) return { text, provider: "groq" };
      }
    } catch (err) {
      console.error("Groq API error, trying Gemini:", err);
    }
  }

  // 2. Google Gemini API (@google/genai) with fast Flash-Lite for text & Hydrogen for vision + 8s timeout
  if (geminiKey && (mode === "auto" || mode === "gemini")) {
    try {
      const ai = new GoogleGenAI({ apiKey: geminiKey });
      const historyContext =
        params.history && params.history.length > 0
          ? "Recent conversation:\n" +
            params.history
              .slice(-4)
              .map((m) => `${m.role === "user" ? "Student" : "vAyu AI"}: ${m.content}`)
              .join("\n") +
            "\n\nCurrent question:\n"
          : "";

      const fullPrompt = `${historyContext}${params.subject ? `[Subject: ${params.subject}] ` : ""}${params.prompt}`;

      const inputParts: Array<
        { type: "text"; text: string } | { type: "image"; data: string; mime_type: string }
      > = [{ type: "text", text: fullPrompt }];

      if (parsedImg) {
        inputParts.push({
          type: "image",
          data: parsedImg.data,
          mime_type: parsedImg.mimeType,
        });
      }

      const interaction = await withTimeout(
        ai.interactions.create({
          model: parsedImg ? "gemini-4-hydrogen" : "gemini-3.5-flash-lite",
          system_instruction: systemPrompt,
          input: inputParts,
          store: false,
        }),
        8000
      );

      if (interaction.output_text) {
        return { text: interaction.output_text, provider: "gemini" };
      }
    } catch (err) {
      console.error("Gemini API error, using fast fallback:", err);
    }
  }

  // 3. Instant deterministic fallback
  return {
    text: buildSmartFallbackAnswer(params.prompt, Boolean(parsedImg), params.subject),
    provider: "fallback",
  };
}
