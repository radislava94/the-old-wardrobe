import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { CountryCode } from "@/lib/countries";
import type { RatingSummary } from "@/lib/types";
import { FavouriteButton } from "./favourite-button";
import { SellerRating } from "./seller-rating";

export function ListingCard({
  href,
  title,
  era,
  price,
  sizeLabel,
  condition,
  sold,
  soldLabel,
  soldSmall,
  rotation,
  image,
  sellerName,
  sellerHref,
  summary,
  ratingLabel,
  ratingFigure,
  newSeller,
  shipping,
  listingId,
  slug,
  country,
  view,
  saved,
  signedIn,
  saveLabel,
  unsaveLabel,
  signInHref,
}: {
  href: string;
  title: string;
  era: string;
  price: string;
  sizeLabel: string;
  condition: string;
  sold: boolean;
  soldLabel: string;
  soldSmall: string;
  rotation: string;
  image: StaticImageData | string;
  sellerName: string;
  sellerHref: string;
  summary: RatingSummary;
  ratingLabel: string;
  ratingFigure: string;
  newSeller: string;
  shipping: string[];
  listingId: string;
  slug: string;
  country: CountryCode;
  view: CountryCode;
  saved: boolean;
  signedIn: boolean;
  saveLabel: string;
  unsaveLabel: string;
  signInHref: string;
}) {
  const heartLabel = saved ? unsaveLabel : saveLabel;
  const wear = condition.trim();
  const showWear = wear.length > 0 && wear.toLowerCase() !== era.trim().toLowerCase();
  return (
    <article className={sold ? "card listing-card sold" : "card listing-card"} style={{ ["--r" as string]: rotation }}>
      <FavouriteButton
        listingId={listingId}
        slug={slug}
        country={country}
        view={view}
        saved={saved}
        signedIn={signedIn}
        label={heartLabel}
        signInHref={signInHref}
      />
      <Link href={href} className="card-link">
        <span className="size">{sizeLabel}</span>
        <div className="ph">
          <Image
            src={image}
            alt={title}
            fill
            sizes="(max-width: 760px) 46vw, (max-width: 1100px) 30vw, 250px"
          />
          {sold ? (
            <span className="stamp">
              {soldLabel}
              <small>{soldSmall}</small>
            </span>
          ) : null}
        </div>
        <div className="meta">
          <div className="card-copy">
            <h3>{title}</h3>
            <p className="era">{era}</p>
            {showWear ? <p className="card-wear">{wear}</p> : null}
          </div>
          <span className="price">{price}</span>
          {shipping.length > 0 ? (
            <p className="ship-note">
              {shipping.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </p>
          ) : null}
        </div>
      </Link>
      <Link href={sellerHref} className="card-seller">
        <span className="seller-name">{sellerName}</span>
        <SellerRating summary={summary} label={ratingLabel} figure={ratingFigure} emptyLabel={newSeller} />
      </Link>
    </article>
  );
}
