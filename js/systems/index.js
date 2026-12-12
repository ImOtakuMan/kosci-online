// Rejestr systemów RPG. Kampania zapisuje id systemu (meta.system), a karta postaci
// i testy biorą zasady z odpowiedniego modułu. Nowy system = nowy plik i wpis poniżej.

import * as wfrp4 from "./wfrp4.js";

export const SYSTEMS = { [wfrp4.id]: wfrp4 };
export const DEFAULT_SYSTEM = wfrp4.id;

export function system(id) {
  return SYSTEMS[id] || SYSTEMS[DEFAULT_SYSTEM];
}
