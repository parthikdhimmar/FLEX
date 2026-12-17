import Link from "next/link";
import { Icon } from "./Icons";

export function StoreFooter() {
  return (
    <footer className="store-footer">
      <div>
        <h2>FLEX</h2>
        <p>
          Modern clothing built for every season, every style and every moment.
        </p>
        <div className="social-row" aria-label="FLEX social channels">
          <span>◎</span>
          <span>f</span>
          <span>♪</span>
          <span>▶</span>
        </div>
      </div>
      <div>
        <h4>SHOP</h4>
        <Link href="/shop">All Products</Link>
        <Link href="/men">Men</Link>
        <Link href="/women">Women</Link>
        <Link href="/categories">Categories</Link>
      </div>
      <div>
        <h4>HELP</h4>
        <Link href="/contact-support">Contact Support</Link>
        <Link href="/orders">Track Order</Link>
        <Link href="/return-request">Returns</Link>
        <Link href="/about">About FLEX</Link>
      </div>
      <div>
        <h4>STAY IN THE LOOP</h4>
        <p>New drops, offers and style updates.</p>
        <div className="newsletter">
          <input aria-label="Email address" placeholder="Enter your email" />
          <button aria-label="Subscribe" type="button">
            <Icon name="arrow" />
          </button>
        </div>
      </div>
      <div className="footer-bottom">© 2026 FLEX. All rights reserved.</div>
    </footer>
  );
}

export function FeatureStrip() {
  const features = [
    ["rotate", "Performance first", "Designed for everyday movement"],
    ["shield", "Premium materials", "Built to last, made to move"],
    ["truck", "Standard delivery", "Flat delivery fee of \u20B9199"],
    ["rotate", "Easy returns", "30-day return policy"],
  ];

  return (
    <div className="feature-strip">
      {features.map(([icon, title, text]) => (
        <div key={title}>
          <span>
            <Icon name={icon} />
          </span>
          <p>
            <strong>{title}</strong>
            <small>{text}</small>
          </p>
        </div>
      ))}
    </div>
  );
}

export function PageHeading({ title, subtitle, breadcrumb }) {
  return (
    <div className={`page-heading${breadcrumb ? "" : " page-heading--compact"}`}>
      {breadcrumb && <p className="breadcrumb">{breadcrumb}</p>}
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </div>
  );
}

export function ApiMessage({ error, loading, empty, children }) {
  if (loading) {
    return (
      <div className="api-message api-message--loading" role="status" aria-live="polite">
        <span className="spinner" />
        <h3>Loading your FLEX details</h3>
        <p>We are preparing the latest information for you.</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="api-message api-message--error error">
        <h3>Backend API is not running</h3>
        <p>{error}</p>
        <code>dotnet run --urls http://localhost:5000</code>
      </div>
    );
  }

  if (empty) {
    return (
      <div className="api-message api-message--empty">
        <h3>Nothing here yet</h3>
        <p>New FLEX details will appear here when they are available.</p>
      </div>
    );
  }

  return children;
}

export function SignInRequired({
  title = "Sign in required",
  message = "Please sign in to continue.",
}) {
  return (
    <div className="api-message api-message--signin">
      <h3>{title}</h3>
      <p>{message}</p>
      <Link className="primary-button" href="/login">
        Sign in
      </Link>
    </div>
  );
}
