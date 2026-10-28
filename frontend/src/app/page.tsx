import Link from "next/link";

const DESTINATIONS = [
  {
    name: "Lalibela",
    tagline: "Rock-Hewn Churches",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Lalibela_Ethiopia.jpg/1200px-Lalibela_Ethiopia.jpg",
    category: "Cultural & Historical",
  },
  {
    name: "Simien Mountains",
    tagline: "Roof of Africa",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Simien_mountains_Gelada.jpg/1200px-Simien_mountains_Gelada.jpg",
    category: "Nature & Wildlife",
  },
  {
    name: "Danakil Depression",
    tagline: "Hottest Place on Earth",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/Erta_Ale_Lava_Lake.jpg/1200px-Erta_Ale_Lava_Lake.jpg",
    category: "Adventure & Geology",
  },
  {
    name: "Axum",
    tagline: "Ancient Obelisks",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a9/Aksum_Obelisk.jpg/800px-Aksum_Obelisk.jpg",
    category: "Cultural & Historical",
  },
  {
    name: "Omo Valley",
    tagline: "Tribal Cultures",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Mursi_women_Omo_Valley.jpg/800px-Mursi_women_Omo_Valley.jpg",
    category: "Cultural & Tribal",
  },
];

const FEATURES = [
  {
    icon: "🤖",
    title: "AI Trip Planner",
    desc: "Generate a personalized day-by-day itinerary based on your interests, budget, and travel dates.",
  },
  {
    icon: "🏨",
    title: "Curated Bookings",
    desc: "Book verified hotels, tour operators, and transport providers in one seamless experience.",
  },
  {
    icon: "💬",
    title: "24/7 AI Chatbot",
    desc: "Ask anything about Ethiopian culture, destinations, safety, or logistics. Instant answers.",
  },
  {
    icon: "⭐",
    title: "Trusted Reviews",
    desc: "Real reviews from verified travelers. AI sentiment analysis highlights what matters most.",
  },
  {
    icon: "🌍",
    title: "Language Bridge",
    desc: "Amharic ↔ English translation for key phrases so you connect with locals confidently.",
  },
  {
    icon: "⛅",
    title: "Live Weather",
    desc: "Real-time weather for every destination so you pack right and plan smart.",
  },
];

const STATS = [
  { value: "5+", label: "UNESCO Sites" },
  { value: "80+", label: "Ethnic Groups" },
  { value: "3,000+", label: "Years of History" },
  { value: "12M+", label: "Visitors / Year" },
];

export default function HomePage() {
  return (
    <main className="min-h-screen bg-white font-sans">

      {/* ── Navigation ─────────────────────────────────────────── */}
      <nav className="fixed top-0 z-50 w-full border-b border-white/10 bg-black/30 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🦁</span>
            <span className="text-xl font-bold text-white tracking-tight">
              Ethio<span className="text-primary-400">Tour</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-5 py-2 text-sm font-medium text-white/80 transition hover:text-white"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-primary-500 px-5 py-2 text-sm font-semibold text-white transition hover:bg-primary-400"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* ── Hero ───────────────────────────────────────────────── */}
      <section className="relative flex min-h-screen items-center justify-center overflow-hidden">
        {/* Background image */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage:
              "url('https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Lalibela_Ethiopia.jpg/1200px-Lalibela_Ethiopia.jpg')",
          }}
        />
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-black/70" />

        <div className="relative z-10 mx-auto max-w-5xl px-6 text-center">
          <span className="mb-4 inline-block rounded-full border border-primary-400/40 bg-primary-500/20 px-4 py-1.5 text-sm font-medium text-primary-300 backdrop-blur-sm">
            🌍 Africa's Best Kept Secret
          </span>
          <h1 className="mt-4 text-5xl font-extrabold leading-tight tracking-tight text-white sm:text-6xl lg:text-7xl">
            Discover the Soul of{" "}
            <span className="bg-gradient-to-r from-primary-400 to-yellow-300 bg-clip-text text-transparent">
              Ethiopia
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-white/75 sm:text-xl">
            AI-powered travel planning, curated bookings, and local insights —
            everything you need for an unforgettable Ethiopian journey.
          </p>
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link
              href="/register"
              className="rounded-xl bg-primary-500 px-8 py-4 text-lg font-bold text-white shadow-lg shadow-primary-500/30 transition hover:bg-primary-400 hover:shadow-primary-400/40"
            >
              Start Planning Free →
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-white/30 bg-white/10 px-8 py-4 text-lg font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              Sign In
            </Link>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce text-white/50">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </section>

      {/* ── Stats bar ──────────────────────────────────────────── */}
      <section className="border-y border-gray-100 bg-gray-50">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-px sm:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="flex flex-col items-center py-10">
              <span className="text-4xl font-extrabold text-primary-600">{s.value}</span>
              <span className="mt-1 text-sm font-medium text-gray-500">{s.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── Destinations ───────────────────────────────────────── */}
      <section className="py-24 px-6">
        <div className="mx-auto max-w-7xl">
          <div className="mb-12 text-center">
            <h2 className="text-4xl font-extrabold text-gray-900">
              Iconic Destinations
            </h2>
            <p className="mt-3 text-lg text-gray-500">
              From ancient kingdoms to volcanic landscapes — Ethiopia has it all.
            </p>
          </div>

          {/* Featured large card + 4 smaller */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Large featured card */}
            <div className="group relative col-span-1 row-span-2 overflow-hidden rounded-3xl sm:col-span-2 lg:col-span-2 lg:row-span-2">
              <img
                src={DESTINATIONS[0].image}
                alt={DESTINATIONS[0].name}
                className="h-[420px] w-full object-cover transition duration-700 group-hover:scale-105 lg:h-full"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              <div className="absolute bottom-0 left-0 p-6">
                <span className="rounded-full bg-primary-500/80 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                  {DESTINATIONS[0].category}
                </span>
                <h3 className="mt-2 text-3xl font-bold text-white">{DESTINATIONS[0].name}</h3>
                <p className="mt-1 text-white/70">{DESTINATIONS[0].tagline}</p>
              </div>
            </div>

            {/* Smaller cards */}
            {DESTINATIONS.slice(1).map((d) => (
              <div key={d.name} className="group relative overflow-hidden rounded-3xl">
                <img
                  src={d.image}
                  alt={d.name}
                  className="h-52 w-full object-cover transition duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <div className="absolute bottom-0 left-0 p-4">
                  <span className="rounded-full bg-black/40 px-2 py-0.5 text-xs text-white/80 backdrop-blur-sm">
                    {d.category}
                  </span>
                  <h3 className="mt-1 text-lg font-bold text-white">{d.name}</h3>
                  <p className="text-sm text-white/70">{d.tagline}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 text-center">
            <Link
              href="/register"
              className="inline-block rounded-xl border border-primary-300 px-8 py-3 font-semibold text-primary-600 transition hover:bg-primary-50"
            >
              Explore All Destinations →
            </Link>
          </div>
        </div>
      </section>

      {/* ── Features ───────────────────────────────────────────── */}
      <section className="bg-gray-950 py-24 px-6">
        <div className="mx-auto max-w-7xl">
          <div className="mb-14 text-center">
            <h2 className="text-4xl font-extrabold text-white">
              Everything You Need to Travel Smart
            </h2>
            <p className="mt-3 text-lg text-gray-400">
              Powered by AI — built for Ethiopia.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-white/5 bg-white/5 p-6 backdrop-blur-sm transition hover:border-primary-500/30 hover:bg-white/10"
              >
                <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary-500/20 text-2xl">
                  {f.icon}
                </div>
                <h3 className="text-lg font-semibold text-white">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-400">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ───────────────────────────────────────── */}
      <section className="py-24 px-6">
        <div className="mx-auto max-w-5xl">
          <div className="mb-14 text-center">
            <h2 className="text-4xl font-extrabold text-gray-900">How It Works</h2>
            <p className="mt-3 text-lg text-gray-500">Three steps to your dream Ethiopian trip.</p>
          </div>
          <div className="grid gap-8 sm:grid-cols-3">
            {[
              { step: "01", title: "Create Your Profile", desc: "Tell us your interests, budget, and travel dates. Our AI learns what you love." },
              { step: "02", title: "Get AI Recommendations", desc: "Personalized destinations, itineraries, and service providers — curated just for you." },
              { step: "03", title: "Book & Go", desc: "Book hotels, tours, and transport in one place. Get real-time support on the ground." },
            ].map((item) => (
              <div key={item.step} className="relative rounded-2xl border border-gray-100 bg-white p-8 shadow-sm">
                <span className="mb-4 block text-5xl font-extrabold text-primary-100">{item.step}</span>
                <h3 className="text-lg font-bold text-gray-900">{item.title}</h3>
                <p className="mt-2 text-sm text-gray-500 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA Banner ─────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-primary-600 py-24 px-6">
        <div className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: "url('https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Simien_mountains_Gelada.jpg/1200px-Simien_mountains_Gelada.jpg')",
            backgroundSize: "cover", backgroundPosition: "center",
          }}
        />
        <div className="relative z-10 mx-auto max-w-3xl text-center">
          <h2 className="text-4xl font-extrabold text-white">
            Your Ethiopian Adventure Starts Today
          </h2>
          <p className="mt-4 text-lg text-primary-100">
            Join thousands of travelers who discovered Ethiopia with Samri. Free to get started.
          </p>
          <div className="mt-8 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link
              href="/register"
              className="rounded-xl bg-white px-8 py-4 text-lg font-bold text-primary-600 shadow-lg transition hover:bg-primary-50"
            >
              Create Free Account
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-white/40 px-8 py-4 text-lg font-semibold text-white transition hover:bg-white/10"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ─────────────────────────────────────────────── */}
      <footer className="border-t border-gray-100 bg-gray-950 py-12 px-6">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex items-center gap-2">
              <span className="text-xl">🦁</span>
              <span className="text-lg font-bold text-white">
                Ethio<span className="text-primary-400">Tour</span>
              </span>
            </div>
            <p className="text-sm text-gray-500">
              © 2026 EthioTour — Debre Berhan University
            </p>
            <div className="flex gap-6 text-sm text-gray-500">
              <Link href="/login" className="hover:text-primary-400 transition">Sign In</Link>
              <Link href="/register" className="hover:text-primary-400 transition">Register</Link>
            </div>
          </div>
        </div>
      </footer>

    </main>
  );
}
