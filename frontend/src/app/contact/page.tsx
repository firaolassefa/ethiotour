import Link from "next/link";

const supportEmail = (process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "").trim();
const contactSubject = encodeURIComponent("EthioTour support request");

export default function ContactPage() {
  return (
    <div className="ethio-home">
      <header className="site-header">
        <div className="site-header__inner">
          <Link href="/" className="brand" aria-label="EthioTour home">
            <span className="brand__mark">E</span>
            <span>
              Ethio<span className="brand__accent">Tour</span>
            </span>
          </Link>
          <nav className="main-nav" aria-label="Main navigation">
            <Link href="/#destinations">Destinations</Link>
            <Link href="/contact" aria-current="page">
              Contact us
            </Link>
          </nav>
          <div className="header-actions">
            <Link href="/login" className="login-link">
              Sign in
            </Link>
            <Link
              href="/register"
              className="button button--small button--primary"
            >
              Start exploring
            </Link>
          </div>
        </div>
      </header>

      <main className="contact-page">
        <div className="contact-page__eyebrow">WE’RE HERE TO HELP</div>
        <h1>
          Contact <em>EthioTour</em>
        </h1>
        <p className="contact-page__intro">
          Have a question about planning a trip, your account, or a booking?
          Send our team a message and include enough detail for us to help.
        </p>

        <section className="contact-card" aria-labelledby="contact-card-title">
          <div className="contact-card__icon" aria-hidden="true">
            ✉
          </div>
          <div>
            <h2 id="contact-card-title">Email our team</h2>
            {supportEmail ? (
              <>
                <p>
                  Use your email app to contact EthioTour support. We’ll reply
                  to the address you send from.
                </p>
                <a
                  className="contact-card__link"
                  href={`mailto:${supportEmail}?subject=${contactSubject}`}
                >
                  {supportEmail}
                </a>
                <p className="contact-card__hint">
                  Selecting this link opens your device’s default email app.
                </p>
              </>
            ) : (
              <p className="contact-card__hint">
                The page is ready, but the support email hasn’t been configured.
                Add <code>NEXT_PUBLIC_CONTACT_EMAIL=your-support-address</code>{" "}
                to <code>frontend/.env.local</code>, then restart the frontend.
              </p>
            )}
          </div>
        </section>

        <Link className="contact-page__back" href="/">
          ← Back to explore Ethiopia
        </Link>
      </main>

      <footer className="site-footer">
        <Link href="/" className="brand">
          <span className="brand__mark">E</span>
          <span>
            Ethio<span className="brand__accent">Tour</span>
          </span>
        </Link>
        <span>Thoughtful travel, rooted in Ethiopia.</span>
        <div>
          <Link href="/#destinations">Destinations</Link>
          <Link href="/contact">Contact us</Link>
          <Link href="/register">Join EthioTour</Link>
        </div>
      </footer>
    </div>
  );
}
