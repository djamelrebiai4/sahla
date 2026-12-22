const BACKEND_URL =
  process.env.SAHLA_AI_BACKEND_URL ||
  "https://sahlab2-production.up.railway.app";

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.status(405).json({ message: "Method not allowed" });
    return;
  }

  const headers = {};
  if (req.headers.authorization) headers.Authorization = req.headers.authorization;

  try {
    const upstream = await fetch(`${BACKEND_URL.replace(/\/$/, "")}/api/ai/chat/status`, {
      method: req.method,
      headers,
    });
    const text = req.method === "HEAD" ? "" : await upstream.text();
    res.status(upstream.status);
    res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/json");
    res.setHeader("Cache-Control", "no-store");
    res.send(text);
  } catch (error) {
    res.status(502).json({ message: "تعذر الاتصال بخدمة الذكاء الاصطناعي" });
  }
};
