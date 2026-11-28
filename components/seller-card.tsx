import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { SellerRating } from "@/components/seller-rating";
import type { RatingSummary } from "@/lib/types";

export function SellerCard({
  href,
  heading,
  name,
  bio,
  since,
  summary,
  figure,
  ratingLabel,
  emptyLabel,
}: {
  href?: string;
  heading: string;
  name: string;
  bio?: string;
  since?: string;
  summary: RatingSummary;
  figure: string;
  ratingLabel: string;
  emptyLabel: string;
}) {
  const inner = (
    <>
      <div className="seller-top">
        <Avatar name={name} />
        <div>
          <h2>{heading}</h2>
          <p className="seller-name">{name}</p>
          <SellerRating
            summary={summary}
            figure={figure}
            label={ratingLabel}
            emptyLabel={emptyLabel}
          />
        </div>
      </div>
      {bio ? <p>{bio}</p> : null}
      {since ? <p className="hint">{since}</p> : null}
    </>
  );
  if (href) {
    return (
      <Link href={href} className="seller-card">
        {inner}
      </Link>
    );
  }
  return <div className="seller-card">{inner}</div>;
}
