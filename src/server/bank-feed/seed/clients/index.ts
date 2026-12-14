import { acme } from "./acme";
import { northstar } from "./northstar";
import { kestrel } from "./kestrel";
import { harbor } from "./harbor";
import { redwood } from "./redwood";
import { lumina } from "./lumina";
import { summit } from "./summit";
import { vanguard } from "./vanguard";
import { cascade } from "./cascade";
import { meridian } from "./meridian";
import { solaris } from "./solaris";
import { bluefin } from "./bluefin";
import type { SeedClient } from "../types";

/** In the order the client switcher starts from. */
export const SEED_CLIENTS: SeedClient[] = [
  acme,
  northstar,
  kestrel,
  harbor,
  redwood,
  lumina,
  summit,
  vanguard,
  cascade,
  meridian,
  solaris,
  bluefin,
];

export const CLIENT_PROFILES = SEED_CLIENTS.map((client) => client.profile);
