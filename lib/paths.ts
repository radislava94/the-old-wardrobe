import { categorySlug } from "./categories";
import type { CountryCode } from "./countries";
import type { CategoryKey } from "./types";

export function homePath(country: CountryCode): string {
  return `/${country}`;
}

export function categoryPath(country: CountryCode, key: CategoryKey): string {
  return `/${country}/${categorySlug(country, key)}`;
}

export function listingPath(country: CountryCode, slug: string): string {
  return `/${country}/listing/${slug}`;
}

export function sellPath(country: CountryCode): string {
  return `/${country}/sell`;
}

export function searchPath(country: CountryCode): string {
  return `/${country}/search`;
}

export function sellerPath(country: CountryCode, handle: string): string {
  return `/${country}/seller/${handle}`;
}

export function blogIndexPath(country: CountryCode): string {
  return `/${country}/blog`;
}

export function blogPath(country: CountryCode, slug: string): string {
  return `/${country}/blog/${slug}`;
}

export function accountPath(country: CountryCode): string {
  return `/${country}/account`;
}

export function savedPath(country: CountryCode): string {
  return `/${country}/saved`;
}

export function signInPath(country: CountryCode): string {
  return `/${country}/sign-in`;
}

/** Create-account tab, then back to `next` after sign-up or sign-in. */
export function signUpPath(country: CountryCode, next: string): string {
  const params = new URLSearchParams({ mode: "sign-up", next });
  return `${signInPath(country)}?${params.toString()}`;
}

export function privacyPath(country: CountryCode): string {
  return `/${country}/privacy`;
}

/** Stay on this site. Reject protocol-relative and other-country targets. */
export function safeNextPath(country: CountryCode, next: string | undefined): string {
  if (!next || !next.startsWith(`/${country}/`) || next.startsWith("//") || next.includes("\\")) {
    return accountPath(country);
  }
  return next;
}
