import Link from "next/link";
import { loadDashboard } from "@/lib/admin/dashboard";
import { adminText } from "@/lib/admin/lang";

export default async function AdminHomePage() {
  const { copy } = await adminText();
  const stats = await loadDashboard();
  if (!stats.ok) return <p className="admin-note">{copy.home.failed}</p>;
  const cards = [
    [copy.home.listingsToday, stats.listingsToday],
    [copy.home.listingsWeek, stats.listingsWeek],
    [copy.home.live, stats.liveListings],
    [copy.home.usersToday, stats.usersToday],
    [copy.home.usersWeek, stats.usersWeek],
    [copy.home.sellers, stats.activeSellers],
    [copy.home.tickets, stats.openTickets],
    [copy.home.reports, stats.openReports],
  ] as const;
  const kinds = {
    listing: copy.home.listing,
    order: copy.home.order,
    user: copy.home.user,
    ticket: copy.home.ticket,
    report: copy.home.report,
  };

  return (
    <section className="admin-page">
      <h1>{copy.home.title}</h1>
      <p className="lead">{copy.home.lead}</p>
      <ul className="admin-stats">
        {cards.map(([label, value]) => (
          <li key={label}>
            <strong>{value}</strong>
            <span>{label}</span>
          </li>
        ))}
      </ul>
      <h2>{copy.home.orders}</h2>
      <ul className="admin-orders">
        <li>
          <strong>{stats.orders.pending}</strong> {copy.home.pending}
        </li>
        <li>
          <strong>{stats.orders.paid}</strong> {copy.home.paid}
        </li>
        <li>
          <strong>{stats.orders.refused}</strong> {copy.home.refused}
        </li>
        <li>
          <strong>{stats.orders.cancelled}</strong> {copy.home.cancelled}
        </li>
      </ul>
      <h2>{copy.home.activity}</h2>
      {stats.activity.length === 0 ? (
        <p className="admin-note">{copy.home.activityEmpty}</p>
      ) : (
        <ul className="admin-activity">
          {stats.activity.map((item) => (
            <li key={item.id}>
              <span>{kinds[item.kind]}</span>
              {item.href ? <Link href={item.href}>{item.label}</Link> : <strong>{item.label}</strong>}
              <time>{item.when}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
