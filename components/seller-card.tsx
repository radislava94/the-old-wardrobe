import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Stars } from "@/components/stars";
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
}: {
  href?: string;
  heading: string;
  name: string;
  bio?: string;
  since?: string;
  summary: RatingSummary;
  figure: string;
  ratingLabel: string;
}) {
  const inner = (
    <>
      <div className="seller-top">
        <Avatar name={name} />
        <div>
          <h2>{heading}</h2>
          <p className="seller-name">{name}</p>
          <Stars summary={summary} figure={figure} label={ratingLabel} />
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
