import { countries, type CountryCode } from "../countries";
import { reviewsRepo } from "../data";
import { databaseEnabled } from "../db/runtime";
import type { Dictionary } from "../i18n";
import { emptySummary, formatRating } from "../ratings";
import type { RatingSummary } from "../types";

export type SellerCardData = {
  name: string;
  bio: string;
  handle: string | null;
  since: string;
  summary: RatingSummary;
  figure: string;
  ratingLabel: string;
  emptyLabel: string;
};

export async function sellerCardFor(
  profile: { id: string; handle: string; name: string; bio: string; memberSince: string } | null,
  country: CountryCode,
  dict: Dictionary,
): Promise<SellerCardData> {
  let summary = emptySummary();
  if (profile && (await databaseEnabled())) {
    summary = (await reviewsRepo.summariesFor([profile.id]))[profile.id] ?? emptySummary();
  }
  const figure = summary.count ? formatRating(summary.average, countries[country].intlLocale) : "";
  const joined = profile?.memberSince
    ? new Intl.DateTimeFormat(countries[country].intlLocale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(`${profile.memberSince}T00:00:00Z`))
    : "";
  return {
    name: profile?.name?.trim() || dict.sell.you,
    bio: profile?.bio?.trim() ?? "",
    handle: profile?.handle ?? null,
    since: joined ? `${dict.listing.memberSince} ${joined}` : "",
    summary,
    figure,
    ratingLabel: summary.count
      ? dict.rating.aria(figure, dict.rating.count(summary.count))
      : dict.rating.newSeller,
    emptyLabel: dict.rating.newSeller,
  };
}
