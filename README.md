# Bolt – English Practice Robot (FREE website version)

Is website par koi bhi bina login ke Bolt se English mein baat kar sakta hai.
Sab kuch free hai: Groq (AI) + Vercel (hosting) + GitHub. Credit card ki zaroorat nahi.

## Files
- `index.html` – website (robot, chat, mic, awaaz)
- `api/chat.js` – chhota server function; aapki Groq key isi mein chhupi rehti hai

## Online kaise daalein (5 steps, sab free)
1. **Free AI key lo:** https://console.groq.com par sign up karo (Google se bhi ho jata hai) → *API Keys* → *Create API Key* → key copy karke sambhal lo (`gsk_...`).
2. **GitHub par daalo:** https://github.com par account banao → *New repository* → naam do (jaise `bolt-english`) → *uploading an existing file* par click karke `index.html`, `api` folder aur `README.md` drag-drop kar do → *Commit*.
3. **Vercel se jodo:** https://vercel.com par *Continue with GitHub* se login karo → *Add New → Project* → apna `bolt-english` repository *Import* karo.
4. **Key daalo:** Deploy se pehle *Environment Variables* kholo aur daalo:
   - Name: `GROQ_API_KEY`
   - Value: aapki Groq key
5. **Deploy** dabao. Link milega jaise `https://bolt-english.vercel.app` — yahi sabko bhejo. Koi login nahi maangega.

## Dhyan rakhein
- Groq ka free plan hamesha free hai, par limit hai (har minute aur har din kitne message). Limit khatam hone par Bolt kahega "Thoda ruko"; agle din apne aap fir chalega. Aapse kabhi paisa nahi katega.
- Agar bahut log ek saath use karein to limit jaldi khatam ho sakti hai — dosto/class ke liye kaafi hai.
- Key kabhi bhi `index.html` mein mat daalna — sirf Vercel ke Environment Variables mein.
- Agar Bolt "Oops" bolta rahe, to ho sakta hai model band ho gaya ho: https://console.groq.com/docs/models se koi chat model ka naam copy karke Vercel mein `GROQ_MODEL` variable bana do, phir *Redeploy* karo.
- Mic (🎤) Chrome / Edge / Android Chrome mein sabse achha chalta hai. Jahan nahi chalta, log type kar sakte hain.
