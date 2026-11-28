import { headers } from "next/headers";
import { cache } from "react";
import { authReady } from "./config";
import { getAuth } from "../auth";

/** One session read per request, shared by the header badge and the page. */
export const getSession = cache(async () => {
  if (!authReady()) return null;
  return getAuth().api.getSession({ headers: await headers() });
});
