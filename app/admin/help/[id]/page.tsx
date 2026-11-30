import Link from "next/link";
import { notFound } from "next/navigation";
import { TicketReply } from "@/components/admin/ticket-reply";
import { adminText } from "@/lib/admin/lang";
import { loadTicket } from "@/lib/admin/read";

export default async function AdminTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadTicket(id);
  if (!loaded) notFound();
  const { copy } = await adminText();
  const { ticket, replies } = loaded;
  return (
    <section className="admin-page">
      <p className="admin-back">
        <Link href="/admin/help">{copy.help.back}</Link>
      </p>
      <h1>{ticket.name}</h1>
      <p>
        {copy.help.from}: <a href={`mailto:${ticket.email}`}>{ticket.email}</a>
      </p>
      {ticket.link ? (
        <p>
          {copy.help.link}: {ticket.link}
        </p>
      ) : null}
      <h2>{copy.help.message}</h2>
      <p className="admin-prose">{ticket.message}</p>
      {replies.length > 0 ? (
        <ol className="admin-replies">
          {replies.map((reply) => (
            <li key={reply.id}>
              <time>{reply.createdAt.slice(0, 16).replace("T", " ")}</time>
              <p className="admin-prose">{reply.body}</p>
            </li>
          ))}
        </ol>
      ) : null}
      <TicketReply ticketId={ticket.id} email={ticket.email} copy={copy} status={ticket.status} />
    </section>
  );
}
