// Fake data for anything that is not the point of the demo, and a fallback
// when a live API or the venue Wi-Fi fails on stage.
import items from "./items.json";

export type Item = (typeof items)[number];
export const fixtureItems: Item[] = items;

export const mockAiReply =
  "This is a mock AI reply. Set AI_PROVIDER and an API key in .env.local to use a real model. " +
  "Keeping a mock means the demo path always works, even offline.";
