const BACKEND_URL =
  process.env.SAHLA_AI_BACKEND_URL ||
  "https://sahlab2-production.up.railway.app";

module.exports = async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  if (req.method !== "POST") {
    res.status(405).json({ message: "Method not allowed" });
    return;
  }

  const headers = { "Content-Type": "application/json" };
  if (req.headers.authorization) headers.Authorization = req.headers.authorization;

  let body;
  if (typeof req.body === "string") body = req.body;
  else if (Buffer.isBuffer(req.body)) body = req.body;
  else body = JSON.stringify(req.body ?? {});

  try {
    const upstream = await fetch(`${BACKEND_URL.replace(/\/$/, "")}/api/ai/chat`, {
      method: "POST",
      headers,
      body,
    });
    const text = await upstream.text();
    res.status(upstream.status);
    res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/json");
    res.setHeader("Cache-Control", "no-store");
    res.send(text);
  } catch (error) {
    res.status(502).json({ message: "تعذر الاتصال بخدمة الذكاء الاصطناعي" });
  }
};
