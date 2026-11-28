import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HeartIcon } from "@/components/heart-icon";
import { ListingCard } from "@/components/listing-card";
import { authReady } from "@/lib/auth/config";
import { ensureProfile } from "@/lib/auth/profile";
import { getSession } from "@/lib/auth/session";
import { cardsFor } from "@/lib/cards";
import { isCountry } from "@/lib/countries";
import { savedPieces } from "@/lib/favourites/list";
import { getDictionary, type Dictionary } from "@/lib/i18n";
import { homePath, savedPath, signInPath } from "@/lib/paths";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ country: string }>;
}): Promise<Metadata> {
  const { country: raw } = await params;
  if (!isCountry(raw)) {
    return { robots: { index: false, follow: false }, title: "Saved" };
  }
  return {
    robots: { index: false, follow: false },
    title: getDictionary(raw).saved.title,
  };
}

export default async function SavedPage({
  params,
}: {
  params: Promise<{ country: string }>;
}) {
  const { country: raw } = await params;
  if (!isCountry(raw)) notFound();
  const dict = getDictionary(raw);

  if (!authReady()) {
    return (
      <SavedShell dict={dict}>
        <p>{dict.account.needAuth}</p>
      </SavedShell>
    );
  }

  const session = await getSession();
  const signInHref = `${signInPath(raw)}?next=${encodeURIComponent(savedPath(raw))}`;
  if (!session) {
    return (
      <SavedShell dict={dict}>
        <EmptyRail
          title={dict.saved.signInTitle}
          body={dict.saved.signInBody}
          action={dict.saved.signIn}
          href={signInHref}
        />
      </SavedShell>
    );
  }

  const profile = await ensureProfile(session.user, raw);
  const items = await savedPieces(profile.id);
  if (items.length === 0) {
    return (
      <SavedShell dict={dict}>
        <EmptyRail
          title={dict.saved.emptyTitle}
          body={dict.saved.emptyBody}
          action={dict.saved.browse}
          href={homePath(raw)}
        />
      </SavedShell>
    );
  }

  const cards = await cardsFor(items, raw, dict);
  return (
    <SavedShell dict={dict}>
      <div className="grid">
        {cards.map((card) => (
          <ListingCard key={card.listingId} {...card} />
        ))}
      </div>
    </SavedShell>
  );
}

function SavedShell({
  dict,
  children,
}: {
  dict: Dictionary;
  children: React.ReactNode;
}) {
  return (
    <section className="page-block">
      <div className="wrap saved-page">
        <p className="eyebrow">{dict.saved.navLabel}</p>
        <h1>{dict.saved.title}</h1>
        <p className="lead">{dict.saved.lead}</p>
        {children}
      </div>
    </section>
  );
}

function EmptyRail({
  title,
  body,
  action,
  href,
}: {
  title: string;
  body: string;
  action: string;
  href: string;
}) {
  return (
    <div className="saved-empty">
      <div className="heart-mark" aria-hidden="true">
        <HeartIcon filled={false} size={22} />
      </div>
      <h2>{title}</h2>
      <p>{body}</p>
      <Link className="btn btn-primary" href={href}>
        {action}
      </Link>
    </div>
  );
}
