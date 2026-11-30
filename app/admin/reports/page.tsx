import Link from "next/link";
import { dismissReport, setListingHidden } from "@/lib/admin/report-actions";
import { adminText } from "@/lib/admin/lang";
import { countryLabel, listReports } from "@/lib/admin/read";
import { isCountry } from "@/lib/countries";
import { listingPath } from "@/lib/paths";

export default async function AdminReportsPage() {
  const { copy } = await adminText();
  const reports = await listReports();
  return (
    <section className="admin-page">
      <h1>{copy.reports.title}</h1>
      <p className="lead">{copy.reports.lead}</p>
      {reports.length === 0 ? <p className="admin-note">{copy.reports.empty}</p> : null}
      <ul className="admin-list">
        {reports.map((report) => {
          const hidden = report.moderation === "hidden";
          const href = isCountry(report.country) ? listingPath(report.country, report.slug) : undefined;
          return (
            <li key={report.id}>
              <div>
                <h2>{href ? <Link href={href}>{report.title}</Link> : report.title}</h2>
                <p>
                  {countryLabel(report.country)} · {report.reason} · {report.reporter}
                </p>
                {report.note ? (
                  <p>
                    {copy.reports.note}: {report.note}
                  </p>
                ) : null}
                <p>{hidden ? copy.reports.hidden : copy.reports.live}</p>
                <time>{report.createdAt}</time>
              </div>
              <div className="admin-actions">
                <form action={setListingHidden.bind(null, report.listingId, !hidden)}>
                  <button type="submit" className="btn btn-primary">
                    {hidden ? copy.reports.unhide : copy.reports.hide}
                  </button>
                </form>
                {report.status === "open" ? (
                  <form action={dismissReport.bind(null, report.id)}>
                    <button type="submit" className="btn btn-ghost">
                      {copy.reports.dismiss}
                    </button>
                  </form>
                ) : (
                  <span className="admin-pill">{copy.reports.closed}</span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
