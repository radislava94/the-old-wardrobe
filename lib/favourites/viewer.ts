import { authReady } from "../auth/config";
import { profileForAuthUser } from "../auth/profile";
import { getSession } from "../auth/session";
import { favouriteCount } from "./queries";

/**
 * Header badge. Zero when nobody is signed in, or when the database
 * cannot be read, so a public page still renders.
 */
export async function viewerSavedCount(): Promise<number> {
  if (!authReady()) return 0;
  try {
    const session = await getSession();
    if (!session) return 0;
    const profile = await profileForAuthUser(session.user.id);
    if (!profile) return 0;
    return favouriteCount(profile.id);
  } catch {
    return 0;
  }
}
