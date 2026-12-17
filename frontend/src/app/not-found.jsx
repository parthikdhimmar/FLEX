import Link from "next/link";
import { PageFrame } from "@/components/store/StoreUI";
export default function NotFound() {
  return (
    <PageFrame>
      <section className="not-found">
        <div className="not-found-copy">
          <span className="not-found-kicker">FLEX / ERROR 404</span>
          <h1>404</h1>
          <h2>PAGE NOT FOUND</h2>
          <p>We could not find the page you were looking for.</p>
          <Link className="primary-button" href="/">
            Return to homepage
          </Link>
        </div>
        <div className="not-found-media">
          <img
            src="/assets/images/not-found.png"
            alt="FLEX model wearing a technical jacket and crossbody bag"
          />
          <span className="not-found-media-label">KEEP MOVING / FLEX</span>
        </div>
      </section>
    </PageFrame>
  );
}
