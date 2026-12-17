import Link from "next/link";
import { Icon, PageFrame } from "@/components/store/StoreUI";

const stats = [
  ["calendar", "2026", "Established", "A brand built with purpose."],
  ["users", "10K+", "Happy customers", "Chosen for everyday movement."],
  ["bag", "100+", "Modern products", "Designed with care and clarity."],
  ["globe", "15+", "Regions reached", "Growing with our community."],
];

const principles = [
  {
    icon: "target",
    title: "Our Mission",
    text: "Make modern clothing simple, comfortable and accessible for everyday life.",
  },
  {
    icon: "eye",
    title: "Our Vision",
    text: "Build a trusted clothing brand known for clean design, quality and versatile style.",
  },
  {
    icon: "diamond",
    title: "Our Values",
    values: ["Performance", "Integrity", "Innovation", "Sustainability"],
  },
  {
    icon: "star",
    title: "Why FLEX",
    text: "Thoughtful details, honest quality and everyday pieces made to move with you.",
  },
];

const standards = [
  ["rotate", "Performance first", "Engineered for everyday intensity."],
  ["layers", "Premium materials", "Comfort-led fabrics selected to last."],
  ["truck", "Purposeful products", "Clean design with a reason behind it."],
  ["users", "Community driven", "More than a wardrobe, a shared way forward."],
];

export default function Page() {
  return (
    <PageFrame>
      <div className="about-page">
        <section className="about-hero">
          <div className="about-copy">
            <p className="about-kicker">THE FLEX STANDARD</p>
            <h1>ABOUT FLEX</h1>
            <h3>Built for style. Designed for everyday.</h3>
            <p>
              FLEX was created from a simple belief: clothing should look modern,
              feel comfortable and work across every part of your day. From
              streetwear and seasonal layers to everyday essentials, every piece
              is selected with quality, detail and versatility in mind.
            </p>
            <strong>This is more than clothing. This is FLEX.</strong>
          </div>
          <div className="about-image">
            <img src="/assets/images/about.png" alt="FLEX clothing story" />
          </div>
        </section>

        <section className="stats-grid about-stats" aria-label="FLEX at a glance">
          {stats.map(([icon, value, label, detail]) => (
            <div className="stat" key={label}>
              <span className="about-stat-icon">
                <Icon name={icon} size={22} />
              </span>
              <p>
                <strong>{value}</strong>
                <small>{label}</small>
                <em>{detail}</em>
              </p>
            </div>
          ))}
        </section>

        <section className="about-principles" aria-label="The FLEX story">
          {principles.map((principle) => (
            <article className="about-principle" key={principle.title}>
              <span className="about-principle__icon">
                <Icon name={principle.icon} size={23} />
              </span>
              <div>
                <h2>{principle.title}</h2>
                {principle.values ? (
                  <ul>
                    {principle.values.map((value) => (
                      <li key={value}>
                        <Icon name="checkCircle" size={16} />
                        {value}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>{principle.text}</p>
                )}
              </div>
            </article>
          ))}
        </section>

        <section className="about-standard" aria-label="What makes FLEX different">
          <div className="about-section-heading">
            <p className="eyebrow">THE FLEX STANDARD</p>
            <h2>Made with intention.</h2>
            <p>Every product earns its place through comfort, function and considered design.</p>
          </div>
          <div className="about-standard__grid">
            {standards.map(([icon, title, text]) => (
              <article className="about-standard__item" key={title}>
                <span>
                  <Icon name={icon} size={25} />
                </span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="about-cta">
          <div>
            <p className="eyebrow">YOUR EVERYDAY, ELEVATED</p>
            <h2>Ready to move with FLEX?</h2>
            <p>Explore the collections or reach out to our team.</p>
          </div>
          <div className="about-cta__actions">
            <Link className="primary-button" href="/collections">
              Explore collections
              <Icon name="arrow" size={17} />
            </Link>
            <Link className="secondary-button" href="/contact-support">
              Contact support
              <Icon name="arrow" size={17} />
            </Link>
          </div>
        </section>
      </div>
    </PageFrame>
  );
}
