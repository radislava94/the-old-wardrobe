"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { replyToTicket, setTicketStatus } from "@/lib/admin/help-actions";
import type { AdminCopy } from "@/lib/admin/copy";

export function TicketReply({
  ticketId,
  email,
  copy,
  status,
}: {
  ticketId: string;
  email: string;
  copy: AdminCopy;
  status: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [mailto, setMailto] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="admin-reply">
      <label>
        <span>{copy.help.reply}</span>
        <textarea rows={6} value={body} onChange={(event) => setBody(event.target.value)} />
      </label>
      {note ? <p className="hint">{note}</p> : null}
      {mailto ? (
        <p>
          <a href={mailto}>{copy.help.mailto}</a>
        </p>
      ) : null}
      <div className="admin-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={pending || body.trim().length === 0}
          onClick={() => {
            const text = body;
            startTransition(async () => {
              const result = await replyToTicket(ticketId, text);
              if (!result.ok) return;
              setBody("");
              if (result.emailed) {
                setNote(copy.help.sent);
                setMailto(null);
              } else {
                setNote(copy.help.stored);
                setMailto(
                  `mailto:${email}?subject=${encodeURIComponent("The Old Wardrobe")}&body=${encodeURIComponent(text)}`,
                );
              }
              router.refresh();
            });
          }}
        >
          {copy.help.send}
        </button>
        {status !== "closed" ? (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              startTransition(async () => {
                await setTicketStatus(ticketId, "closed");
                router.refresh();
              });
            }}
          >
            {copy.help.close}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              startTransition(async () => {
                await setTicketStatus(ticketId, "open");
                router.refresh();
              });
            }}
          >
            {copy.help.reopen}
          </button>
        )}
      </div>
    </div>
  );
}
