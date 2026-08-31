import Link from "next/link";

export default function AdminNotFound() {
  return (
    <section className="nash-content-frame" aria-labelledby="admin-not-found-title">
      <div className="nash-empty-state">
        <p className="nash-page-eyebrow">NASH Admin</p>
        <h1 className="nash-page-title" id="admin-not-found-title">
          Page not found
        </h1>
        <p className="nash-page-description">The requested Admin page does not exist.</p>
        <div>
          <Link className="nash-button nash-button--primary nash-button--md" href="/admin">
            Return to overview
          </Link>
        </div>
      </div>
    </section>
  );
}
