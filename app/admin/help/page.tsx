import Link from "next/link";
import { adminText } from "@/lib/admin/lang";
import { listTickets } from "@/lib/admin/read";

const filters = ["open", "answered", "closed", "all"] as const;

export default async function AdminHelpPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { copy } = await adminText();
  const query = await searchParams;
  const status = filters.includes(query.status as (typeof filters)[number]) ? query.status : "open";
  const tickets = await listTickets(status === "all" ? undefined : status);
  const labels = {
    open: copy.help.open,
    answered: copy.help.answered,
    closed: copy.help.closed,
    all: copy.help.all,
  };
  return (
    <section className="admin-page">
      <h1>{copy.help.title}</h1>
      <p className="lead">{copy.help.lead}</p>
      <div className="admin-tabs">
        {filters.map((item) => (
          <Link
            key={item}
            href={item === "open" ? "/admin/help" : `/admin/help?status=${item}`}
            aria-current={status === item ? "page" : undefined}
          >
            {labels[item]}
          </Link>
        ))}
      </div>
      {tickets.length === 0 ? <p className="admin-note">{copy.help.empty}</p> : null}
      <ul className="admin-list">
        {tickets.map((ticket) => (
          <li key={ticket.id}>
            <div>
              <h2>
                <Link href={`/admin/help/${ticket.id}`}>{ticket.name}</Link>
              </h2>
              <p>{ticket.message.slice(0, 160)}</p>
              <time>{ticket.createdAt.slice(0, 16).replace("T", " ")}</time>
            </div>
            <span className="admin-pill">{labels[ticket.status as keyof typeof labels] ?? ticket.status}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
