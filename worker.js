/* وسيط Cloudflare Worker للسبورة الذكية (الدروس + الصوت العربي الطبيعي) */
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGIN || "").replace(/\/+$/, "");
    const cors = {
      "Access-Control-Allow-Origin": allowed || "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers: cors });
    }
    if (allowed && origin && origin.replace(/\/+$/, "") !== allowed) {
      return new Response(JSON.stringify({ error: "Origin not allowed" }), {
        status: 403,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Missing GEMINI_API_KEY" }), {
        status: 500,
        headers: { ...cors, "Content-Type": "application/json" },
      });
    }

    const url = new URL(request.url);
    const body = await request.text();

    // مسار توليد الصوت العربي الطبيعي: POST /tts
    if (url.pathname === "/tts") {
      try {
        const { text, voice } = JSON.parse(body || "{}");
        const cleanText = String(text || "").trim().slice(0, 350);
        if (!cleanText) {
          return new Response(JSON.stringify({ error: "Empty text" }), {
            status: 400,
            headers: { ...cors, "Content-Type": "application/json" },
          });
        }
        const ttsModel = env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts";
        const ttsUrl = `https://generativelanguage.googleapis.com/v1beta/models/${ttsModel}:generateContent`;
        const r = await fetch(ttsUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: "اقرأ النص التالي بصوت أستاذ عربي واضح وهادئ وطبيعي بدون إضافات:\n" + cleanText }],
              },
            ],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: voice || "Sadaltager" },
                },
              },
            },
          }),
        });
        const data = await r.text();
        return new Response(data, {
          status: r.status,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      } catch (e) {
        return new Response(JSON.stringify({ error: "TTS failed" }), {
          status: 500,
          headers: { ...cors, "Content-Type": "application/json" },
        });
      }
    }

    // المسار الأساسي لحل المسائل وإنشاء الدروس: POST /
    const model = env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const r = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body,
    });
    const out = await r.text();
    return new Response(out, {
      status: r.status,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  },
};