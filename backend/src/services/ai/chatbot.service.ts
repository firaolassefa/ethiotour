/**
 * AI Chatbot service.
 *
 * When a valid OpenAI key is configured, uses GPT for natural conversation.
 * Otherwise, uses a rich built-in knowledge engine with:
 *   - Live destination data from the database
 *   - Comprehensive Ethiopia travel knowledge base
 *   - Intent detection and context-aware responses
 *   - Multi-turn conversation memory
 */

import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import axios from "axios";
import { prisma } from "../../lib/prisma";
import { env } from "../../env";

const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });
const TIMEOUT_MS = 8000;

// ─── Types ─────────────────────────────────────────────────────────────────────

interface ConversationTurn {
  role: "USER" | "ASSISTANT";
  content: string;
}

// ─── Intent detection ──────────────────────────────────────────────────────────

type Intent =
  | "destination_info"
  | "destination_list"
  | "itinerary"
  | "weather"
  | "visa"
  | "currency"
  | "food"
  | "safety"
  | "language"
  | "transport"
  | "culture"
  | "booking"
  | "emergency"
  | "greeting"
  | "thanks"
  | "unknown";

function detectIntent(message: string): Intent {
  const m = message.toLowerCase();
  if (/^(hi|hello|hey|selam|good morning|good evening|howdy|greetings)/.test(m))
    return "greeting";
  if (/(thank|thanks|great|perfect|awesome|helpful)/.test(m)) return "thanks";
  if (/(visa|passport|entry|permit|immigration)/.test(m)) return "visa";
  if (/(currency|money|birr|etb|usd|dollar|exchange|atm|cash|pay)/.test(m))
    return "currency";
  if (
    /(food|eat|restaurant|cuisine|dish|injera|coffee|buna|tej|tibs|wat|menu)/.test(
      m,
    )
  )
    return "food";
  if (
    /(safe|danger|security|crime|risk|warning|threat|police|emergency)/.test(m)
  )
    return "safety";
  if (
    /(emergency|help|accident|hospital|doctor|ambulance|sick|hurt|lost)/.test(m)
  )
    return "emergency";
  if (/(amharic|language|phrase|speak|word|translate|communication)/.test(m))
    return "language";
  if (
    /(weather|climate|temperature|rain|season|hot|cold|when to visit|best time)/.test(
      m,
    )
  )
    return "weather";
  if (
    /(transport|flight|bus|car|taxi|minibus|drive|road|train|how to get|getting there)/.test(
      m,
    )
  )
    return "transport";
  if (
    /(culture|tradition|custom|religion|festival|ceremony|church|mosque|tribe|people|ethnic)/.test(
      m,
    )
  )
    return "culture";
  if (
    /(book|booking|reserve|reservation|hotel|lodge|accommodation|stay|room|price|cost)/.test(
      m,
    )
  )
    return "booking";
  if (
    /(itinerary|plan|day|schedule|trip plan|route|how many days|week|what to do)/.test(
      m,
    )
  )
    return "itinerary";
  if (
    /(list|all destination|recommend|suggest|top|best place|where.*go|what.*visit)/.test(
      m,
    )
  )
    return "destination_list";
  if (
    /(lalibela|axum|aksum|simien|danakil|erta ale|dallol|omo|mursi|hamer|gondar|harar|bale|awash)/.test(
      m,
    )
  )
    return "destination_info";
  return "unknown";
}

function extractDestinationName(message: string): string | null {
  const known = [
    "lalibela",
    "axum",
    "aksum",
    "simien mountains",
    "simien",
    "danakil",
    "erta ale",
    "omo valley",
    "omo",
    "gondar",
    "harar",
    "bale mountains",
    "awash",
  ];
  const m = message.toLowerCase();
  return known.find((d) => m.includes(d)) ?? null;
}

// ─── Knowledge base ────────────────────────────────────────────────────────────

const KB: Record<string, string> = {
  visa: `**Visa Requirements for Ethiopia:**

✅ Most nationalities can get an **e-Visa online** at evisa.gov.et
- Single entry (30 days): **USD 52**
- Single entry (90 days): **USD 72**
- Processing time: **3–5 business days**
- Requirements: passport valid 6+ months, return ticket, accommodation proof

🆓 **Visa on Arrival** available at Addis Ababa Bole Airport for select nationalities

📋 Always check current requirements at your nearest Ethiopian embassy as rules change.`,

  currency: `**Money & Currency in Ethiopia:**

💰 Currency: **Ethiopian Birr (ETB)**
📊 Exchange rate: ~**USD 1 ≈ ETB 57** (varies)

**ATMs:** Available in Addis Ababa, Lalibela, Gondar, Axum. Rare in remote areas.
**Cards:** Accepted at major hotels. Carry cash outside cities.
**Exchange:** Commercial Bank of Ethiopia (CBE) offers best rates.
**Tip:** Bring USD/EUR as backup. US bills must be printed after 2013.

💡 Budget tip: Ethiopia is affordable — mid-range travel costs ~USD 50–100/day.`,

  food: `**Ethiopian Cuisine — Must Tries:**

🍽️ **Injera** — Spongy sourdough flatbread, the base of every meal
🌶️ **Doro Wat** — Spicy chicken stew with boiled eggs (national dish)
🥩 **Tibs** — Sautéed beef or lamb with butter and spices
🫀 **Kitfo** — Ethiopian steak tartare, seasoned with mitmita
🐟 **Asa** — Tilapia fish, popular near Lake Tana and Awash
🫛 **Shiro** — Chickpea stew, excellent vegetarian option
🍵 **Buna (Coffee)** — Ethiopia is the birthplace of coffee! The coffee ceremony is a must-experience.
🍯 **Tej** — Traditional honey wine

**Fasting Food (Ye'tsom Megeb):** Ethiopian Orthodox Christians fast ~200 days/year — vegan food is everywhere and excellent.

🏠 **Where to eat:** Yod Abyssinia (Addis), Ben Abeba (Lalibela), Habesha Restaurant (Gondar)`,

  weather: `**Weather & Best Time to Visit Ethiopia:**

📅 **Best time:** October–February (dry season, cool highlands)
🌧️ **Rainy season (Kiremt):** June–September — roads can be muddy, but green landscapes
☀️ **Short rains (Belg):** March–May — shorter, less intense

**By region:**
- 🏔️ **Highlands** (Addis, Lalibela, Simien): 10–25°C year-round, cooler at altitude
- 🌋 **Danakil Depression**: 35–50°C — visit Oct–Feb only, avoid June–September
- 🌊 **Omo Valley**: 25–35°C, visit Oct–Feb
- 🏙️ **Addis Ababa** (2,400m altitude): Cool evenings, bring a jacket

**Pack:** Layers for highlands, extreme sun protection for Danakil, light clothes for Omo Valley.`,

  safety: `**Safety in Ethiopia:**

✅ **Generally safe** for tourists in main destinations
🟡 **Exercise caution:** Addis Ababa petty theft in crowded areas
🔴 **Avoid:** Tigray region (ongoing tensions), Somali Region border areas, Sudan border

**Tips for safe travel:**
- 📋 Register with your embassy on arrival
- 🔒 Use hotel safes for passports and valuables
- 🧭 Hire licensed guides in remote areas (Danakil, Omo Valley)
- 🚗 Use reputable transport companies
- 💊 Consult a travel doctor: malaria prophylaxis for lowlands, altitude sickness tablets for highlands
- 📱 Download offline maps (Maps.me)
- 🆘 Save the emergency number: **911** (or 08 for old network)

**Emergency contacts:**
- Police: **991**
- Ambulance: **907**
- Tourist Police: **+251-11-515-6015**`,

  language: `**Useful Amharic Phrases:**

| English | Amharic | Pronunciation |
|---------|---------|---------------|
| Hello | ሰላም | Selam |
| Thank you | አመሰግናለሁ | Amesegnalehu |
| How much? | ስንት ነው? | Sint new? |
| Where is...? | ...የት ነው? | ...yet new? |
| Help! | እርዳታ! | Irdata! |
| Water | ውሃ | Wuha |
| Food | ምግብ | Migib |
| Hotel | ሆቴል | Hotel |
| Toilet | ሽንት ቤት | Shint bet |
| Yes / No | አዎ / አይ | Awo / Ay |
| I don't understand | አልገባኝም | Algebanim |
| Call a doctor | ዶክተር ይጥሩ | Dokter yitru |

💡 Ethiopians are very welcoming — even a basic "Selam" goes a long way!
🌐 Use the **Translator** feature for more phrases.`,

  transport: `**Getting Around Ethiopia:**

✈️ **Domestic Flights:**
- Ethiopian Airlines has excellent domestic network
- Addis → Lalibela: ~1hr | Addis → Axum: ~1.5hr | Addis → Jimma: ~45min
- Book at ethiopianairlines.com

🚌 **Long-distance buses:**
- Selam Bus and Sky Bus: comfortable, A/C coaches
- Addis → Bahir Dar: ~8hrs | Addis → Gondar: ~10hrs

🚗 **Car rental with driver:**
- Recommended for flexibility (~USD 80–120/day)
- Roads outside main highways can be rough — 4WD advised

🛺 **Bajaj (auto-rickshaw):** Short trips in smaller towns, ~ETB 20–50
🚕 **Taxi:** Available in cities. Agree price before getting in.
🔵 **Ride apps:** Ride (like Uber) works in Addis Ababa

📍 **Tip:** For Danakil and Omo Valley, you MUST go with an organized tour — roads are impassable without a guide.`,

  culture: `**Ethiopian Culture & Customs:**

⛪ **Religion:** ~43% Ethiopian Orthodox Christian, ~34% Muslim, ~19% Protestant — very diverse and tolerant
🗓️ **Calendar:** Ethiopia uses its own calendar — 13 months! It's ~7–8 years behind the Gregorian calendar.
⏰ **Time:** Ethiopia uses a 12-hour clock starting at sunrise (6am = 12:00 Ethiopian time)

**Major festivals:**
- 🕊️ **Timkat (Epiphany):** January 19–20 — spectacular water blessing ceremonies
- ☩ **Meskel (Finding of the True Cross):** September 27 — huge bonfire festivals
- 🎊 **Enkutatash (New Year):** September 11 — flowers and singing
- 🌟 **Genna (Christmas):** January 7 — Ethiopian Orthodox Christmas

**Etiquette:**
- 👟 Remove shoes before entering churches and mosques
- 📸 Always ask permission before photographing people
- 🤝 Greet elders first, handshakes are common
- 🍽️ Eating from the same plate (gursha) is a sign of friendship
- ☕ Refusing coffee is considered impolite — accept at least the first cup!`,

  booking: `**Booking Accommodation & Tours in Ethiopia:**

🏨 **Hotels:**
- **Luxury:** Sheraton Addis, Radisson Blu, Kuriftu Resort
- **Mid-range:** Lalibela Lodge, Goha Hotel Gondar, Papyrus Guesthouse
- **Budget:** Tukul Village, local guesthouses (~USD 15–30/night)

📋 **Book through our platform** for verified providers and instant confirmation.

🧭 **Tours:**
- Use our **Search** page to find licensed tour operators
- Always check if guides are licensed by Ethiopian Tourism Organization (ETO)
- Typical costs: Danakil tour ~USD 300–500 for 3 days, Omo Valley ~USD 400–600 for 4 days

💡 **Tips:**
- Book Lalibela accommodation early — limited rooms fill fast especially for Timkat
- Simien Mountains requires a park permit (~USD 20/day) arranged at park HQ in Debark`,

  emergency: `**🆘 Emergency Information:**

**National Emergency Numbers:**
- 🚨 Police: **991**
- 🚑 Ambulance: **907**
- 🔥 Fire: **939**
- ☎️ Tourist Police: **+251-11-515-6015**

**Hospitals in major cities:**
- Addis Ababa: Black Lion Hospital, St. Paul's Hospital Millennium
- Lalibela: Lalibela Health Center (+251-333-600-200)
- Gondar: University of Gondar Hospital (+251-581-110-420)
- Axum: Axum Hospital (+251-347-752-001)

**Travel insurance:** Strongly recommended — covers medical evacuation which can cost USD 10,000+

**Lost passport:** Contact your embassy immediately and the nearest police station for a report.`,

  greeting: `Hello! Welcome to the Ethiopian Tourism Assistant 🦁

I'm here to help you plan an amazing trip to Ethiopia. I have detailed knowledge about:

🗺️ **Destinations** — Lalibela, Simien Mountains, Danakil Depression, Axum, Omo Valley and more
📅 **Planning** — Best time to visit, itineraries, what to pack
🏨 **Accommodation & Booking** — Hotels, lodges, tours
✈️ **Logistics** — Visa, flights, transport, currency
🍽️ **Food & Culture** — Ethiopian cuisine, traditions, festivals
🆘 **Safety & Emergency** — Tips and contacts

What would you like to know about Ethiopia?`,

  thanks: `You're welcome! 😊 

Is there anything else I can help you with? Whether it's more details about a destination, help planning your itinerary, or practical travel tips — I'm here.

**Safe travels to Ethiopia!** 🇪🇹`,
};

// ─── Build a response from the knowledge base ──────────────────────────────────

async function buildKBResponse(
  message: string,
  intent: Intent,
  history: ConversationTurn[],
): Promise<string> {
  // Destination-specific info from DB
  if (intent === "destination_info" || intent === "destination_list") {
    const destinations = await prisma.destination.findMany({
      where: { isActive: true },
      include: {
        reviews: { where: { isVisible: true }, select: { rating: true } },
      },
    });

    if (intent === "destination_list") {
      const list = destinations
        .map((d) => {
          const avg =
            d.reviews.length > 0
              ? (
                  d.reviews.reduce((s, r) => s + r.rating, 0) / d.reviews.length
                ).toFixed(1)
              : "No reviews yet";
          return `**${d.name}** (${d.region}) — ${d.category}\n   ⭐ ${avg} | ${d.activities.slice(0, 3).join(", ")}`;
        })
        .join("\n\n");
      return `🗺️ **Ethiopia's Top Destinations:**\n\n${list}\n\nAsk me about any of these for detailed information, best time to visit, or travel tips!`;
    }

    // Specific destination
    const destName = extractDestinationName(message);
    const dest = destinations.find(
      (d) => destName && d.name.toLowerCase().includes(destName),
    );

    if (dest) {
      const avg =
        dest.reviews.length > 0
          ? (
              dest.reviews.reduce((s, r) => s + r.rating, 0) /
              dest.reviews.length
            ).toFixed(1)
          : null;
      const activities = dest.activities.join(", ");
      const emergencyList = (
        dest.emergencyContacts as Array<{ name: string; phone: string }>
      )
        .map((c) => `${c.name}: ${c.phone}`)
        .join("\n   ");

      return `🏔️ **${dest.name}**
📍 Region: ${dest.region} | Category: ${dest.category}
${avg ? `⭐ Rating: ${avg}/5 (${dest.reviews.length} reviews)` : ""}

📖 **About:**
${dest.description}

🎯 **Activities:**
${dest.activities.map((a) => `• ${a}`).join("\n")}

🆘 **Emergency Contacts:**
   ${emergencyList || "Contact local tourism office"}

Would you like tips on **when to visit**, **how to get there**, or help **booking accommodation** near ${dest.name}?`;
    }
  }

  // Itinerary suggestions
  if (intent === "itinerary") {
    const destinations = await prisma.destination.findMany({
      where: { isActive: true },
      take: 5,
    });
    const names = destinations.map((d) => d.name).join(", ");
    return `📅 **Ethiopia Trip Planning:**

Here are some popular itinerary options:

**3 Days — Addis + Lalibela**
• Day 1: Addis Ababa (National Museum, Merkato, coffee ceremony)
• Day 2: Fly to Lalibela — afternoon church tour
• Day 3: Full day rock-hewn churches, evening flight back

**7 Days — Historical Circuit**
• Days 1–2: Addis Ababa
• Days 3–4: Lalibela (rock churches)
• Day 5: Axum (ancient obelisks, Queen of Sheba's bath)
• Days 6–7: Gondar (Fasil Ghebbi castles)

**10 Days — North + Danakil**
• Historical circuit above + 3 days Danakil Depression (Erta Ale volcano, Dallol)

**14 Days — Best of Ethiopia**
• Above + 4 days Omo Valley tribal experience + 1 day Simien Mountains

Use our **Trip Planner** feature for a personalized day-by-day itinerary with budget estimates!

Available destinations: ${names}`;
  }

  // Check KB
  const kbKey = intent === "unknown" ? detectFallbackTopic(message) : intent;
  if (kbKey && KB[kbKey]) return KB[kbKey]!;

  // Context-aware fallback — look at last user message for clues
  const lastAssistantMsg =
    [...history].reverse().find((h) => h.role === "ASSISTANT")?.content ?? "";
  if (
    lastAssistantMsg.includes("Lalibela") &&
    /more|detail|tell me/i.test(message)
  ) {
    return KB["culture"] ?? defaultResponse();
  }

  return defaultResponse();
}

function detectFallbackTopic(message: string): string | null {
  const m = message.toLowerCase();
  if (/(visa|passport|entry)/.test(m)) return "visa";
  if (/(money|currency|birr|cost|price|cheap|expensive|budget)/.test(m))
    return "currency";
  if (/(food|eat|drink|cuisine|hungry|meal)/.test(m)) return "food";
  if (/(safe|danger|crime|warning)/.test(m)) return "safety";
  if (/(weather|season|rain|temperature|hot|cold|when)/.test(m))
    return "weather";
  if (/(amharic|phrase|word|say|speak)/.test(m)) return "language";
  if (/(bus|flight|taxi|transport|travel by|drive|road)/.test(m))
    return "transport";
  if (/(culture|tradition|festival|religion|orthodox|church|timkat)/.test(m))
    return "culture";
  if (/(hotel|lodge|accommodation|stay|book|reserve)/.test(m)) return "booking";
  if (/(emergency|help|hospital|doctor|police|sick|lost)/.test(m))
    return "emergency";
  if (/(lalibela|axum|simien|danakil|omo|gondar|harar)/.test(m))
    return "destination_info";
  if (/(destination|place|where|visit|see|explore|go)/.test(m))
    return "destination_list";
  return null;
}

function defaultResponse(): string {
  return `I'm your Ethiopian tourism assistant 🦁 — here's what I can help you with:

🗺️ **Destinations** — "Tell me about Lalibela" / "List all destinations"
📅 **Planning** — "Give me a 7-day itinerary"
⛅ **Weather** — "When is the best time to visit?"
✈️ **Transport** — "How do I get to Lalibela?"
🍽️ **Food** — "What Ethiopian food should I try?"
💰 **Money** — "What currency does Ethiopia use?"
🛂 **Visa** — "Do I need a visa for Ethiopia?"
🌐 **Language** — "Teach me Amharic phrases"
⛪ **Culture** — "Tell me about Ethiopian culture"
🏨 **Booking** — "How do I book a hotel?"
🆘 **Safety** — "Is Ethiopia safe to travel?"

What would you like to know?`;
}

// ─── chat ──────────────────────────────────────────────────────────────────────

export async function chat(
  sessionId: string | null,
  touristId: string,
  message: string,
): Promise<{ sessionId: string; reply: string }> {
  // Load or create session
  let session = sessionId
    ? await prisma.chatSession.findUnique({
        where: { id: sessionId },
        include: { messages: { orderBy: { createdAt: "asc" }, take: 20 } },
      })
    : null;

  if (session && session.touristId !== touristId) {
    throw new Error("Chat session not found.");
  }
  if (!session) {
    session = await prisma.chatSession.create({
      data: { touristId },
      include: { messages: true },
    });
  }

  const history: ConversationTurn[] = (
    (
      session as typeof session & {
        messages?: Array<{ role: string; content: string }>;
      }
    ).messages ?? []
  ).map((m) => ({ role: m.role as "USER" | "ASSISTANT", content: m.content }));

  let reply: string;

  // ── Helper: build destination context ────────────────────────────────────────
  const destinations = await prisma.destination.findMany({
    where: { isActive: true },
    select: { name: true, region: true, category: true, description: true, activities: true },
  });
  const destContext = destinations
    .map((d) => `- ${d.name} (${d.region}, ${d.category}): ${d.description.slice(0, 120)}... Activities: ${d.activities.slice(0, 3).join(", ")}`)
    .join("\n");

  const systemPrompt = `You are a knowledgeable, friendly Ethiopian tourism assistant named EthioBot.
Help tourists plan trips to Ethiopia — destinations, itineraries, culture, food, safety, visa, transport, and booking.
Be warm, specific, and practical. Use bullet points and bold text (**text**) for clarity. Keep replies under 400 words.
Current destination catalog:\n${destContext}`;

  // ── 1. Try Gemini (free) ──────────────────────────────────────────────────────
  const geminiKey = env.GEMINI_API_KEY;
  const hasGemini = geminiKey && geminiKey.length > 10 && !geminiKey.includes("your-gemini");

  if (hasGemini) {
    try {
      // Use axios to call Gemini REST API directly
      const geminiHistory = history.slice(-10).map((h) => ({
        role: h.role === "USER" ? "user" : "model",
        parts: [{ text: h.content }],
      }));

      const contents = [
        ...geminiHistory,
        { role: "user", parts: [{ text: message }] },
      ];

      const geminiRes = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`,
        {
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { maxOutputTokens: 600 },
        },
        {
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": geminiKey,
          },
          timeout: 15000,
        },
      );

      const geminiData = geminiRes.data as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      reply = geminiData.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      if (!reply) throw new Error("Empty Gemini response");
    } catch (err) {
      console.error("[chatbot] Gemini failed, falling back to KB:", (err as Error).message);
      const intent = detectIntent(message);
      reply = await buildKBResponse(message, intent, history);
    }
  }

  // ── 2. Try OpenAI (if no Gemini) ─────────────────────────────────────────────
  else {
    const apiKey = env.OPENAI_API_KEY;
    const hasRealKey =
      apiKey &&
      apiKey.startsWith("sk-") &&
      apiKey.length > 40 &&
      !apiKey.includes("your-openai") &&
      !apiKey.includes("placeholder");

    if (hasRealKey) {
      const historyMsgs = history.slice(-10).map((h) => ({
        role: h.role.toLowerCase() as "user" | "assistant",
        content: h.content,
      }));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const response = await openai.chat.completions.create(
          {
            model: "gpt-4o-mini",
            messages: [
              { role: "system", content: systemPrompt },
              ...historyMsgs,
              { role: "user", content: message },
            ],
            temperature: 0.7,
            max_tokens: 600,
          },
          { signal: controller.signal },
        );
        clearTimeout(timer);
        reply = response.choices[0]?.message?.content ?? "";
        if (!reply) throw new Error("Empty OpenAI response");
      } catch {
        clearTimeout(timer);
        const intent = detectIntent(message);
        reply = await buildKBResponse(message, intent, history);
      }
    }

    // ── 3. Built-in knowledge base (no AI key) ──────────────────────────────────
    else {
      const intent = detectIntent(message);
      reply = await buildKBResponse(message, intent, history);
    }
  }

  // Persist messages
  await prisma.chatMessage.createMany({
    data: [
      { sessionId: session.id, role: "USER", content: message },
      { sessionId: session.id, role: "ASSISTANT", content: reply },
    ],
  });

  return { sessionId: session.id, reply };
}
