const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/tts") {
      if (request.method === "OPTIONS") return new Response(null, { headers: cors });
      if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
      if (!env.HF_TOKEN) return json({ error: "Server is missing its HF_TOKEN secret. Add it in Cloudflare Worker settings." }, 500);
      try {
        const body = await request.json();
        const text = typeof body.text === "string" ? body.text.trim() : "";
        const voice = typeof body.voice === "string" ? body.voice : "af_heart";
        const allowed = new Set([
          "af_heart","af_bella","am_adam","am_michael","bf_emma","bf_isabella","bm_george","bm_lewis",
          "hf_alpha","hf_beta","hm_omega","hm_psi","ef_dora","em_alex","ff_siwis","if_sara",
          "pf_dora","pm_alex","jf_alpha","jm_kumo","zf_xiaobei","zm_yunjian"
        ]);
        if (!text) return json({ error: "Please enter text." }, 400);
        if (text.length > 2500) return json({ error: "Text limit is 2500 characters." }, 400);
        if (!allowed.has(voice)) return json({ error: "Unsupported voice selection." }, 400);

        const upstream = await fetch("https://router.huggingface.co/v1/audio/speech", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${env.HF_TOKEN}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ model: "hexgrad/Kokoro-82M", voice, input: text })
        });
        if (!upstream.ok) {
          const detail = await upstream.text();
          return json({ error: `AI provider error (${upstream.status}): ${detail.slice(0, 400)}` }, 502);
        }
        const audio = await upstream.arrayBuffer();
        return new Response(audio, {
          headers: {
            ...cors,
            "Content-Type": upstream.headers.get("Content-Type") || "audio/mpeg",
            "Content-Disposition": 'attachment; filename="voxora-voice.mp3"',
            "Cache-Control": "no-store"
          }
        });
      } catch (e) {
        return json({ error: "Could not process request. " + e.message }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  }
};
function json(data, status=200) {
  return new Response(JSON.stringify(data), {
    status, headers: { ...cors, "Content-Type": "application/json" }
  });
}
