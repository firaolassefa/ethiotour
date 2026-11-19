"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import api from "@/lib/api";
import { ThemeToggle } from "@/components/theme-provider";

interface Destination {
  id: string;
  name: string;
  description?: string;
  category?: string;
  region?: string;
  images?: string[];
  averageRating?: number;
  reviewCount?: number;
}

const FALLBACK_DESTINATIONS: Destination[] = [
  {
    id: "lalibela",
    name: "Lalibela",
    category: "Cultural & historical",
    region: "Amhara",
    description: "Step inside a living wonder carved from stone.",
    images: [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Lalibela_Ethiopia.jpg/1200px-Lalibela_Ethiopia.jpg",
    ],
  },
  {
    id: "simien-mountains",
    name: "Simien Mountains",
    category: "Nature & wildlife",
    region: "Amhara",
    description: "Follow highland trails above the clouds.",
    images: [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Simien_mountains_Gelada.jpg/1200px-Simien_mountains_Gelada.jpg",
    ],
  },
  {
    id: "danakil-depression",
    name: "Danakil Depression",
    category: "Adventure",
    region: "Afar",
    description: "Explore a landscape unlike anywhere else.",
    images: [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/Erta_Ale_Lava_Lake.jpg/1200px-Erta_Ale_Lava_Lake.jpg",
    ],
  },
  {
    id: "axum",
    name: "Axum",
    category: "History",
    region: "Tigray",
    description: "Discover the stories of an ancient kingdom.",
    images: [
      "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a9/Aksum_Obelisk.jpg/800px-Aksum_Obelisk.jpg",
    ],
  },
];
const FALLBACK_IMAGE = FALLBACK_DESTINATIONS[0].images![0];
const reveal = { hidden: { opacity: 0, y: 22 }, visible: { opacity: 1, y: 0 } };

function destinationHref(destination: Destination) {
  return destination.id.length > 20
    ? `/tourist/destinations/${destination.id}`
    : "/tourist/destinations";
}
function DestinationImage({ destination }: { destination: Destination }) {
  const [failed, setFailed] = useState(false);
  const candidate = destination.images?.find((image) =>
    image.startsWith("http"),
  );
  return (
    <img
      src={failed ? FALLBACK_IMAGE : (candidate ?? FALLBACK_IMAGE)}
      alt={destination.name}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}
function Icon({
  name,
}: {
  name: "search" | "arrow" | "pin" | "spark" | "menu";
}) {
  const paths = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    pin: (
      <>
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    spark: (
      <>
        <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
        <path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
      </>
    ),
    menu: (
      <>
        <path d="M4 7h16M4 12h16M4 17h16" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

export default function HomePage() {
  const reduceMotion = useReducedMotion();
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [apiAvailable, setApiAvailable] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get("/destinations")
      .then((response) => {
        if (active) {
          setDestinations(
            Array.isArray(response.data?.data) ? response.data.data : [],
          );
          setApiAvailable(true);
        }
      })
      .catch(() => {
        if (active) {
          setDestinations(FALLBACK_DESTINATIONS);
          setApiAvailable(false);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    setLoading(true);
    setSearching(Boolean(term));
    try {
      const response = await api.get("/destinations", {
        params: term ? { q: term } : undefined,
      });
      setDestinations(
        Array.isArray(response.data?.data) ? response.data.data : [],
      );
      setApiAvailable(true);
    } catch {
      setApiAvailable(false);
      setDestinations(
        term
          ? FALLBACK_DESTINATIONS.filter((destination) =>
              `${destination.name} ${destination.region} ${destination.category}`
                .toLowerCase()
                .includes(term.toLowerCase()),
            )
          : FALLBACK_DESTINATIONS,
      );
    } finally {
      setLoading(false);
    }
  }

  async function clearSearch() {
    setQuery("");
    setSearching(false);
    setLoading(true);
    try {
      const response = await api.get("/destinations");
      setDestinations(
        Array.isArray(response.data?.data) ? response.data.data : [],
      );
      setApiAvailable(true);
    } catch {
      setDestinations(FALLBACK_DESTINATIONS);
      setApiAvailable(false);
    } finally {
      setLoading(false);
    }
  }

  const featured = destinations.slice(0, 4);
  const motionProps = reduceMotion
    ? {}
    : {
        initial: "hidden",
        whileInView: "visible",
        viewport: { once: true, amount: 0.18 },
        variants: reveal,
        transition: { duration: 0.65, ease: "easeOut" as const },
      };

  return (
    <main className="ethio-home">
      <header className="site-header">
        <div className="site-header__inner">
          <Link href="/" className="brand" aria-label="EthioTour home">
            <span className="brand__mark">E</span>
            <span>
              Ethio<span className="brand__accent">Tour</span>
            </span>
          </Link>
          <button
            className="mobile-menu-button"
            type="button"
            aria-label="Toggle navigation"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          >
            <Icon name="menu" />
          </button>
          <nav
            className={`main-nav ${mobileMenuOpen ? "is-open" : ""}`}
            aria-label="Main navigation"
          >
            <a href="#destinations" onClick={() => setMobileMenuOpen(false)}>
              Destinations
            </a>
            <a href="#experiences" onClick={() => setMobileMenuOpen(false)}>
              Experiences
            </a>
            <Link
              href="/tourist/planner"
              onClick={() => setMobileMenuOpen(false)}
            >
              Plan your trip
            </Link>
            <Link href="/contact" onClick={() => setMobileMenuOpen(false)}>
              Contact us
            </Link>
          </nav>
          <div className="header-actions">
            <ThemeToggle />
            <Link href="/login" className="login-link">
              Sign in
            </Link>
            <Link
              href="/register"
              className="button button--small button--primary"
            >
              Start exploring <Icon name="arrow" />
            </Link>
          </div>
        </div>
      </header>

      <section className="hero-gallery" aria-labelledby="home-hero-title">
        <div className="hero-gallery__inner">
          <motion.div
            className="hero-gallery__copy"
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={reduceMotion ? {} : { opacity: 1, y: 0 }}
            transition={{ duration: 0.75, ease: "easeOut" }}
          >
            <div className="eyebrow">
              <span className="eyebrow__line" /> A JOURNEY THAT STAYS WITH YOU
            </div>
            <h1 id="home-hero-title">
              Discover Ethiopia,
              <br />
              <em>deeply.</em>
            </h1>
            <p>
              Ancient stories, open skies, and the warmth of a thousand
              welcomes. Find your way into a country unlike anywhere else.
            </p>
            <form className="hero-gallery__search" onSubmit={handleSearch}>
              <span className="hero-gallery__search-icon" aria-hidden="true">
                <Icon name="pin" />
              </span>
              <span className="hero-gallery__search-field">
                <label htmlFor="home-destination-search">
                  YOUR DESTINATION
                </label>
                <input
                  id="home-destination-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Where would you like to go?"
                  aria-label="Search destinations"
                />
              </span>
              <button
                className="button button--primary"
                type="submit"
                disabled={loading && searching}
              >
                <Icon name="search" />
                <span>
                  {loading && searching ? "Searching…" : "Find a place"}
                </span>
              </button>
            </form>
            <div
              className="hero-gallery__quicklinks"
              role="group"
              aria-label="Popular searches"
            >
              <span>Start with</span>
              {["Lalibela", "Simien Mountains", "Danakil"].map((place) => (
                <button
                  type="button"
                  key={place}
                  onClick={() => setQuery(place)}
                >
                  {place}
                </button>
              ))}
            </div>
          </motion.div>
          <motion.div
            className="hero-gallery__gallery"
            role="group"
            aria-label="Featured places in Ethiopia"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.97 }}
            animate={reduceMotion ? {} : { opacity: 1, scale: 1 }}
            transition={{ duration: 0.9, delay: 0.12, ease: "easeOut" }}
          >
            <figure className="hero-gallery__photo hero-gallery__photo--main">
              <img
                src="/images/destinations/lalibela.jpg"
                alt="Rock-hewn church carved into the stone landscape of Lalibela"
                fetchPriority="high"
              />
              <figcaption className="hero-gallery__caption">
                <strong>Lalibela</strong>
                <small>AMHARA REGION · LIVING HERITAGE</small>
              </figcaption>
            </figure>
            <figure className="hero-gallery__photo hero-gallery__photo--simien">
              <img
                src="/images/destinations/simien.jpg"
                alt="Highland mountain scenery in Simien Mountains National Park"
                loading="lazy"
              />
              <figcaption className="hero-gallery__caption">
                <strong>Simien Mountains</strong>
                <small>AMHARA · HIGHLAND TRAILS</small>
              </figcaption>
            </figure>
            <figure className="hero-gallery__photo hero-gallery__photo--danakil">
              <img
                src="/images/destinations/danakil.jpg"
                alt="Colorful volcanic and mineral landscape in the Danakil Depression"
                loading="lazy"
              />
              <figcaption className="hero-gallery__caption">
                <strong>Danakil Depression</strong>
                <small>AFAR · VOLCANIC HORIZONS</small>
              </figcaption>
            </figure>
            <div className="hero-gallery__note">
              Thoughtful travel, rooted in Ethiopia.
            </div>
          </motion.div>
        </div>
      </section>
      <section className="trust-strip" aria-label="Why travel with EthioTour">
        <div>
          <span className="trust-strip__number">01</span>
          <span>
            <strong>Locally rooted</strong>
            <small>Made with people who know</small>
          </span>
        </div>
        <div>
          <span className="trust-strip__number">02</span>
          <span>
            <strong>Thoughtfully chosen</strong>
            <small>Real experiences, not checklists</small>
          </span>
        </div>
        <div>
          <span className="trust-strip__number">03</span>
          <span>
            <strong>Travel with confidence</strong>
            <small>Verified hosts and local support</small>
          </span>
        </div>
        <div className="trust-strip__end">
          <span className="trust-stars">★★★★★</span>
          <span>
            <strong>Made for curious travelers</strong>
            <small>Start exploring at your own pace</small>
          </span>
        </div>
      </section>

      <motion.section
        className="section destinations-section"
        id="destinations"
        {...motionProps}
      >
        <div className="section-heading">
          <div>
            <div className="eyebrow">
              <span className="eyebrow__line" /> THE COUNTRY, OPENED UP
            </div>
            <h2>
              {searching
                ? "Your search results"
                : "A world of wonder. One country."}
            </h2>
            <p>
              {searching
                ? `Places matching “${query.trim()}”`
                : "From ancient kingdoms to volcanic horizons, find a place that speaks to you."}
            </p>
          </div>
          <Link href="/tourist/destinations" className="text-link">
            Explore all destinations <Icon name="arrow" />
          </Link>
        </div>
        {!apiAvailable && (
          <div className="api-note" role="status">
            Showing sample destinations because the API could not be reached.
            Set <code>NEXT_PUBLIC_API_URL</code> to your running backend URL.
          </div>
        )}
        {loading ? (
          <div className="destination-grid destination-grid--loading">
            {[1, 2, 3, 4].map((item) => (
              <div className="destination-skeleton" key={item} />
            ))}
          </div>
        ) : featured.length ? (
          <div className="destination-grid">
            {featured.map((destination, index) => (
              <motion.div
                key={destination.id}
                initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.48, delay: index * 0.08 }}
              >
                <Link
                  href={destinationHref(destination)}
                  className={`destination-card ${index === 0 && !searching ? "destination-card--featured" : ""}`}
                >
                  <div className="destination-card__image">
                    <DestinationImage destination={destination} />
                    <span className="destination-card__badge">
                      {destination.category ?? "Explore"}
                    </span>
                    <span className="destination-card__open">
                      <Icon name="arrow" />
                    </span>
                  </div>
                  <div className="destination-card__body">
                    <div>
                      <span className="destination-card__region">
                        <Icon name="pin" /> {destination.region ?? "Ethiopia"}
                      </span>
                      <h3>{destination.name}</h3>
                    </div>
                    <span className="destination-card__rating">
                      {destination.averageRating
                        ? `★ ${destination.averageRating.toFixed(1)}`
                        : "Discover"}
                    </span>
                  </div>
                  <p className="destination-card__description">
                    {destination.description ||
                      "A remarkable place to discover, with local experiences waiting to be found."}
                  </p>
                </Link>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <span>⌕</span>
            <h3>No places found</h3>
            <p>Try another destination name or clear your search.</p>
            <button type="button" className="text-link" onClick={clearSearch}>
              Clear search
            </button>
          </div>
        )}
      </motion.section>

      <motion.section
        className="planner-band"
        id="experiences"
        {...motionProps}
      >
        <div className="planner-band__decoration" aria-hidden="true">
          ✳
        </div>
        <div className="planner-band__icon">
          <Icon name="spark" />
        </div>
        <div className="planner-band__copy">
          <span className="eyebrow eyebrow--light">A LITTLE HELP FROM AI</span>
          <h2>Your journey, thoughtfully planned.</h2>
          <p>
            Tell us what you love. Get a day-by-day itinerary built around your
            pace, budget, and curiosity.
          </p>
        </div>
        <Link href="/tourist/planner" className="button button--outline-light">
          Create my itinerary <Icon name="arrow" />
        </Link>
      </motion.section>

      <motion.section className="section feature-section" {...motionProps}>
        <div className="section-heading">
          <div>
            <div className="eyebrow">
              <span className="eyebrow__line" /> THE GOOD KIND OF PREPARED
            </div>
            <h2>
              More wonder.
              <br />
              <em>Less guesswork.</em>
            </h2>
          </div>
          <p className="feature-intro">
            A better trip starts before takeoff. Bring the details together,
            then leave room for the unexpected.
          </p>
        </div>
        <div className="feature-grid">
          <article className="feature-card">
            <span className="feature-card__icon">
              <Icon name="spark" />
            </span>
            <span className="feature-card__number">01 / PLAN</span>
            <h3>Ideas that fit you</h3>
            <p>
              Get recommendations and a day-by-day plan shaped around your
              interests.
            </p>
            <Link href="/tourist/recommendations">
              Find your inspiration <Icon name="arrow" />
            </Link>
          </article>
          <article className="feature-card">
            <span className="feature-card__icon">⌖</span>
            <span className="feature-card__number">02 / CONNECT</span>
            <h3>Local, all the way</h3>
            <p>
              Meet verified guides and hosts who bring each place to life beyond
              the guidebook.
            </p>
            <Link href="/tourist/destinations">
              Meet the places <Icon name="arrow" />
            </Link>
          </article>
          <article className="feature-card">
            <span className="feature-card__icon">↗</span>
            <span className="feature-card__number">03 / GO</span>
            <h3>Travel with confidence</h3>
            <p>
              Explore stays, tours, and transport from trusted Ethiopian
              providers.
            </p>
            <Link href="/tourist/search">
              Explore experiences <Icon name="arrow" />
            </Link>
          </article>
        </div>
      </motion.section>

      <footer className="site-footer">
        <Link href="/" className="brand">
          <span className="brand__mark">E</span>
          <span>
            Ethio<span className="brand__accent">Tour</span>
          </span>
        </Link>
        <span>Thoughtful travel, rooted in Ethiopia.</span>
        <div>
          <Link href="/tourist/destinations">Destinations</Link>
          <Link href="/contact">Contact us</Link>
          <Link href="/register">Join EthioTour</Link>
        </div>
      </footer>
    </main>
  );
}
