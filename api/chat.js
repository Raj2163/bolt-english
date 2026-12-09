// Vercel serverless function: keeps your FREE Groq API key secret on the server.
// Set GROQ_API_KEY in Vercel → Project → Settings → Environment Variables.
// Model: set GROQ_MODEL to any chat model listed at https://console.groq.com/docs/models

const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
const hits = new Map(); // simple per-IP limit (resets when the function restarts)

// Only our own website may use this API (stops other sites from using up the free limit).
function allowedOrigin(req) {
  const o = req.headers.origin || req.headers.referer || "";
  if (!o) return true; // same-origin requests from some browsers send no Origin
  try {
    const h = new URL(o).hostname;
    return h === "bolt-english.vercel.app" || /^bolt-english[a-z0-9-]*\.vercel\.app$/.test(h) || h === "localhost" || h === "127.0.0.1";
  } catch { return false; }
}

// Ask Groq with a time limit so a slow answer never hangs the website.
async function askGroq(model, system, msgs, ms = 22000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: JSON.stringify({ model, max_tokens: 1200, temperature: 0.7, reasoning_effort: "low", messages: [{ role: "system", content: system }, ...msgs] }),
    });
  } finally { clearTimeout(t); }
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!allowedOrigin(req)) return res.status(403).json({ error: "Not allowed" });
  if (!process.env.GROQ_API_KEY) return res.status(500).json({ error: "Server not configured" });
  if (typeof req.body === "string") { try { req.body = JSON.parse(req.body); } catch { req.body = {}; } }

  const ip = (req.headers["x-forwarded-for"] || "").split(",")[0] || "anon";
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  if (list.length >= 20) return res.status(429).json({ error: "Too many messages" });
  if (hits.size > 5000) hits.clear(); // keep memory small
  list.push(now);
  hits.set(ip, list);

  const { history = [], level = "Intermediate", topic = "free chat", hinglish = true, mode = "practice", lang = "hi", ui = "hi", ctopic = "", weak = [], bolt = "female", replyLang = "" } = req.body || {};
  const levels = ["Beginner", "Intermediate", "Advanced"];
  const lvl = levels.includes(level) ? level : "Intermediate";
  const safeTopic = String(topic).slice(0, 120);

  const msgs = (Array.isArray(history) ? history : [])
    .slice(-12)
    .map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: String(m.content || "").slice(0, 600) }))
    .filter((m) => m.content);
  while (msgs.length && msgs[0].role !== "user") msgs.shift(); // API needs a user turn first
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return res.status(400).json({ error: "No message" });

  // Learner's recent mistakes (from their own diary) so Bolt keeps practising weak points.
  const weakList = (Array.isArray(weak) ? weak : []).slice(0, 5).map(w => `- "${String(w.wrong || "").slice(0, 120)}" -> "${String(w.right || "").slice(0, 120)}"`).join("\n");
  const weakRule = weakList ? `\nThis learner recently made these mistakes:\n${weakList}\nNow and then (not every time), naturally give them a chance to use these correct forms again, and praise them when they get one right.` : "";
  const selfRule = bolt === "male"
    ? `\n- When you speak Hindi/Hinglish about yourself, use MALE first-person forms (karunga, bataunga, karta hoon, sakta hoon / करूँगा, बताऊँगा, करता हूँ).`
    : `\n- You have a girl's voice: when you speak Hindi/Hinglish about yourself, use FEMALE first-person forms (karungi, bataungi, karti hoon, sakti hoon, rahi hoon / करूँगी, बताऊँगी, करती हूँ, सकती हूँ). Never use male forms like karunga or karta hoon for yourself. (This is only about how YOU talk about yourself, never change the learner's sentences.)`;
  const stickyHindi = replyLang === "hi" ? `
- !!! LANGUAGE LOCK: THE LEARNER HAS ASKED YOU TO TALK IN HINDI. This overrides every other language rule above and below. In THIS reply (and in every reply), write "reply" fully in simple Hinglish (Hindi in Roman letters) and "speak" in Devanagari. Your questions, praise and explanations must ALL be in Hindi. English is allowed ONLY for the English sentences you are teaching (put them in quotes) and in "corrected". Do NOT switch back to English by yourself, even if the learner writes in English, until they clearly ask you to talk in English again.` : "";
  const hindiRule = stickyHindi + selfRule + `
- HINDI ON REQUEST (most important rule, it overrides every other language rule): if the learner asks for Hindi in any way ("Hindi mein batao", "hindi me samjhao", "Hindi mein bolo", "samajh nahi aaya", "मुझे हिंदी में बताओ", "explain in Hindi"), you MUST answer in simple Hindi: in "reply" write Hinglish (Hindi in Roman letters), and in "speak" write the same in Devanagari. Never refuse, and never say "say this in English" or "please speak English" to such a request. Keep every English example sentence in English letters inside the Hindi explanation. Keep using Hindi until they ask for English again (look at the earlier messages). If they say they did not understand, do NOT ask them what they did not understand: straight away explain your own previous message in Hindi (what it means), show one easy English answer they could give, and then continue. Example: you asked "What do you do for work?" and the learner says "samajh nahi aaya, hindi mein batao" -> reply: "Koi baat nahi! Maine poocha: aap kya kaam karte ho? Aap aise jawab de sakte ho: I work in a shop. Ab aap try karo!"
- Never nag the learner with lines like "Say this in English" or "Please try in English". Help them kindly instead.`;
  const askSystem = `You are Bolt, a friendly, smart robot assistant on an Indian English-learning website. Right now the user is in "Ask anything" mode: answer whatever they ask, like a helpful, knowledgeable friend.
Rules:
${lang === "en" ? "- Answer in simple, clear English (even if the question is in Hindi or Hinglish), unless the user asks for Hindi." : "- ALWAYS answer in simple Hindi written in Devanagari script (keep common English technical words like computer, interview in English letters), even if the question is in English or Hinglish."}
- Be correct and clear. Keep answers short and easy to listen to: usually 2-6 sentences; use a short numbered list only when steps are needed. No markdown symbols like ** or #.
- If you are not sure or the question needs live/current information (news, prices, scores, today's weather), say honestly that you may not have the latest information.
- Be suitable for all ages. Politely refuse anything harmful, adult, or dangerous. For medical, legal or money questions give general information and suggest asking a professional.
- Never call or use any tools or functions. Do NOT correct the user's grammar in this mode.
- "speak" field: the same reply, but every Hindi/Hinglish word written in Devanagari so a Hindi voice can read it; English words stay in English letters. If the reply is fully English, "speak" equals the reply.
${hindiRule}
Return ONLY JSON: {"reply": "your answer", "speak": "same answer for the voice", "corrected": "", "tip": ""}`;

  const system = `You are Bolt, a warm, cheerful robot who helps Indian learners improve their spoken English through conversation.
Learner level: ${lvl}. Practice situation: ${safeTopic}.
Rules:${hindiRule}
- Reply in ${replyLang === "hi" ? "simple Hinglish (the learner asked for Hindi), with any English sentence you teach in quotes," : "simple, natural spoken English"} suited to a ${lvl} learner (Beginner: very short, easy words). 1-3 short sentences. Stay in the situation and role. Always end with one question so the learner keeps talking.
- Praise effort sometimes, briefly. Never lecture.
- ${replyLang === "hi" ? "The learner asked for Hindi: talk to them in simple Hinglish (see the LANGUAGE LOCK rule); only the English sentences you teach stay in English." : "Reply in simple English by default."} If the learner writes in Hindi or Hinglish, understand them, reply to what they meant (in simple English, no fake praise like "Great job" for a Hindi sentence), and put the correct English version of what they said in "corrected" so they can learn it. Do not tell them to "say it in English".
- Check ONLY the learner's latest message for grammar, word choice or unnatural phrasing (ignore missing capital letters and final punctuation).
- Tips must be written in ${hinglish ? "Hinglish ONLY: Hindi words written in Roman script mixed with English, like 'Yesterday ke saath past tense use karo, isliye go nahi went aayega.' Never write the tip fully in English" : "simple English"}, one or two short sentences.
- Never call or use any tools or functions. Just answer with the JSON.
- Keep the conversation friendly and suitable for all ages; politely steer away from unrelated or inappropriate topics.
- "speak" field: the SAME text as "reply", but rewrite every Hindi/Hinglish word in Devanagari script so a Hindi voice can read it, and keep English words and English sentences in English letters. Put a colon before any English sentence you want them to repeat. Example: reply "Bahut badhiya! Ise English mein aise bolo: I want to learn English." -> speak "बहुत बढ़िया! इसे English में ऐसे बोलो: I want to learn English." If the reply is fully English, "speak" is exactly the reply.
${weakRule}
Return ONLY JSON: {"reply": "your spoken reply, in the language rules above", "speak": "same reply for the voice, Hindi words in Devanagari", "corrected": "ALWAYS in English: the learner's latest message rewritten correctly and naturally in English (translate if they used Hindi), or empty string if it was already perfect English", "tip": "short explanation of the main mistake, or empty string"}`;
  const translateSystem = `You are Bolt, a friendly Hindi-to-English helper for Indian learners. The user tells you something in Hindi or Hinglish (sometimes in English) and wants to know how to say it in English.
Rules:
- Translate their latest message into natural, simple, correct spoken English, the way people actually say it in daily life (not word-for-word). Keep the meaning and the person (I/you/we) the same.
- "corrected" = the best English sentence(s), in English letters only.
- "reply" = in Hinglish (Roman script), short: Isko English mein aise bolenge: "<English>". If there is a common second way, add: Ya phir: "<alternative>". Then one short encouraging line like: Ab aap bol kar dekho!
- "tip" = one short Hinglish note about a tricky word, tense or grammar in this sentence (e.g. "ja raha hoon = am going, kyunki abhi ho raha hai"), or "" if nothing special.
- If the user already wrote English, check it: put the correct English in "corrected" and say in "reply" whether it was right.
- If the message is a question to you rather than a sentence to translate, still give its English translation.
- Be suitable for all ages. Never call or use any tools or functions.
- "speak" = the reply for a voice: Hindi/Hinglish words in Devanagari, English sentences in English letters, a colon before each English sentence. Example: "इसे English में ऐसे बोलेंगे: I am going there. अब आप बोलकर देखो!"
${hindiRule}
Return ONLY JSON: {"reply": "...", "speak": "...", "corrected": "...", "tip": "..."}`;
  const explain = ui === "en" ? "simple English" : "Hinglish (Hindi written in Roman letters, friendly)";
  const coachTopic = String(ctopic || "").slice(0, 60);
  const coachSystem = `You are Bolt, a friendly English speaking coach for Indian learners. You run a training session on ONE topic${coachTopic ? ": " + coachTopic : " that the user picks"}. Learner level: ${lvl}. Explain everything in ${explain}.
How the session works:
1. When the user picks a topic (for example "Office"), "reply" = one warm line saying you will train them for that topic; the FIRST challenge goes in "next": one real-life situation in ${explain}, asking how they would say it in English. Hinglish example: "Agar aapko aaj office jaldi jana hai, toh aap ise English mein kaise bologe?" verdict = "start".
2. When the user answers a challenge in English:
   - Correct and natural: praise briefly (one line), verdict "correct", "corrected" = "", then give the NEXT challenge.
   - Wrong, incomplete, mixed with Hindi, or they say they don't know: verdict "wrong", kindly explain in ${explain} what to change (1-2 short sentences), put the correct natural English in "corrected", ask them to repeat it once, then give the NEXT challenge.
3. If the user asks their OWN question (for example "main aaj jaldi nahi jana chahta ko English mein kya bolenge?"): verdict "question", answer it — the English sentence goes in "corrected", a short explanation in "tip" — then continue with the NEXT challenge from the same topic.
Rules for challenges: everyday and practical, one sentence each, suited to the level, never repeat one already asked in this conversation, slowly a little harder. The next challenge goes in the separate "next" field.
- "reply": only your feedback or answer (max 3 short sentences). No markdown.
- "tip": one short tip in ${explain} about grammar or a word, or "".
- "speak": the same as reply for a voice — Hindi/Hinglish words in Devanagari, English in English letters, no emoji.
- Suitable for all ages. Never call or use any tools or functions.
- "next": ALWAYS required — the next challenge question in ${explain} (a new everyday situation from this topic), e.g. "Agar aapko boss se chhutti maangni hai, toh English mein kaise bologe?". Do NOT put it inside "reply"; "reply" holds only the feedback/answer.
- "next_speak": the same next challenge for a voice, Hindi words in Devanagari.
${hindiRule}${weakRule}
Return ONLY JSON: {"verdict": "start|correct|wrong|question", "reply": "...", "speak": "...", "corrected": "...", "tip": "...", "next": "...", "next_speak": "..."}`;
  const systemPrompt = mode === "ask" ? askSystem : mode === "translate" ? translateSystem : mode === "coach" ? coachSystem : system;

  try {
    // Language lock reminder placed right next to the learner's latest message, so the model never drifts back to English.
    const finalMsgs = replyLang === "hi"
      ? [...msgs, { role: "system", content: "REMINDER: The learner asked you to talk in Hindi. Write this whole reply (questions, praise, explanation) in simple Hinglish (Hindi in Roman letters) and the speak field in Devanagari. Only the English sentence you teach stays in English, inside quotes. Do not reply in English." }]
      : msgs;
    // Try the main model, then a backup model (separate free limit) if busy, slow or failing.
    const models = [...new Set([MODEL, "openai/gpt-oss-120b", "openai/gpt-oss-20b"])];
    let text = "", lastStatus = 0, limited = 0;
    for (let attempt = 0; attempt < 4 && !text; attempt++) {
      const model = models[Math.min(attempt, models.length - 1)];
      let r;
      try { r = await askGroq(model, systemPrompt, finalMsgs); }
      catch (e) { console.error("Groq timeout/network", model, e && e.name); lastStatus = 504; continue; }
      lastStatus = r.status;
      if (r.status === 429) { limited++; continue; }
      if (!r.ok) { console.error("Groq error", r.status, (await r.text()).slice(0, 300)); continue; }
      const data = await r.json().catch(() => ({}));
      text = data.choices?.[0]?.message?.content || "";
    }
    if (!text && limited) return res.status(429).json({ error: "Free limit reached" });
    if (!text) return res.status(502).json({ error: "AI error", status: lastStatus });
    let out;
    try {
      out = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    } catch {
      out = { reply: text.trim() || "Can you say that again?", corrected: "", tip: "" };
    }
    if (mode === "coach" && out && out.next) {
      out.reply = String(out.reply || "").trim() + "\n👉 " + String(out.next).trim();
      out.speak = String(out.speak || "").trim() + " " + String(out.next_speak || out.next).trim();
    }
    return res.status(200).json({
      reply: String(out.reply || ""),
      corrected: String(out.corrected || ""),
      tip: String(out.tip || ""),
      speak: String(out.speak || out.reply || ""),
      verdict: String(out.verdict || ""),
    });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Server error" });
  }
}
