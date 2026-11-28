import Link from "next/link";
import type { CountryCode } from "@/lib/countries";
import { toggleFavourite } from "@/lib/favourites/actions";
import { HeartIcon } from "./heart-icon";

export function FavouriteButton({
  listingId,
  slug,
  country,
  view,
  saved,
  signedIn,
  label,
  signInHref,
}: {
  listingId: string;
  slug: string;
  country: CountryCode;
  view: CountryCode;
  saved: boolean;
  signedIn: boolean;
  label: string;
  signInHref: string;
}) {
  const icon = <HeartIcon filled={saved} />;
  if (!signedIn) {
    return (
      <Link href={signInHref} className="heart" aria-label={label}>
        {icon}
      </Link>
    );
  }
  return (
    <form className="heart-form" action={toggleFavourite}>
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="country" value={country} />
      <input type="hidden" name="view" value={view} />
      <button
        type="submit"
        className={saved ? "heart is-saved" : "heart"}
        aria-pressed={saved}
        aria-label={label}
      >
        {icon}
      </button>
    </form>
  );
}
