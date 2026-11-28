import { listingsRepo } from "../data";
import type { Listing } from "../types";
import { savedListings } from "./queries";

/** Public pieces this person saved, newest first. Drafts and hidden rows stay off the rail. */
export async function savedPieces(userId: string): Promise<Listing[]> {
  const rows = await savedListings(userId);
  const found = await Promise.all(rows.map((row) => listingsRepo.getById(row.listingId)));
  return found.filter((listing): listing is Listing => {
    if (!listing) return false;
    if (listing.visibility === "draft") return false;
    if (listing.moderation === "hidden") return false;
    return true;
  });
}
