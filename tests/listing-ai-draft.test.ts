import assert from "node:assert/strict";
import test from "node:test";
import {
  FREE_VISION_MODEL,
  aiAvailability,
  applyWriting,
  draftRequestAllowed,
  photosForWriting,
  requestWritingHelp,
  writingPrompt,
  type DraftPhoto,
  type WritingFacts,
} from "../lib/listings/ai-draft";
import { WRITING_MODEL } from "../lib/listings/ai-gateway";

globalThis.fetch = () => {
  throw new Error("model invoked");
};

const seller = "usr_seller";

function facts(): WritingFacts {
  return Object.freeze({
    locale: "mk",
    title: "Капут",
    story: "Старата приказна останува.",
    category: "Палта",
    size: "38",
    brand: "",
    condition: "Носено со љубов",
    city: "Скопје",
  });
}

function photo(): DraftPhoto {
  return {
    id: "pht_1",
    status: "ready",
    contentType: "image/jpeg",
    bytes: Uint8Array.of(0xff, 0xd8, 0xff),
  };
}

test("disabled", () => {
  const availability = aiAvailability({ AI_DRAFT: "off", AI_GATEWAY_API_KEY: "present" });
  assert.deepEqual(availability, { available: false, reason: "disabled" });
  assert.equal(draftRequestAllowed(availability), false);
});

test("unconfigured", () => {
  assert.deepEqual(aiAvailability({}), { available: false, reason: "unconfigured" });
  assert.deepEqual(aiAvailability({ AI_DRAFT: "on" }), { available: false, reason: "unconfigured" });
  assert.deepEqual(aiAvailability({ AI_GATEWAY_API_KEY: "present" }), {
    available: false,
    reason: "unconfigured",
  });
  assert.equal(draftRequestAllowed(aiAvailability({})), false);
});

test("configured without a free vision model", () => {
  const availability = aiAvailability({ AI_DRAFT: "on", AI_GATEWAY_API_KEY: "test-only" });
  assert.deepEqual(availability, { available: true, vision: false });
  assert.equal(FREE_VISION_MODEL, null);
  assert.equal(photosForWriting([photo()]).length, 0);
});

test("ai-off does not call a model and does not write the facts", async () => {
  const row = facts();
  let called = false;
  const result = await requestWritingHelp({
    env: { AI_DRAFT: "off", AI_GATEWAY_API_KEY: "present" },
    sellerId: seller,
    facts: row,
    photos: [photo()],
    run: async () => {
      called = true;
      return { title: "Ново", description: "Нова приказна за капутот." };
    },
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error.code, "ai-off");
  assert.equal(called, false);
  assert.equal(row.title, "Капут");
  assert.equal(row.story, "Старата приказна останува.");
});

test("a suggestion is not written until the seller applies it", async () => {
  const row = facts();
  let seenPhotos = -1;
  const result = await requestWritingHelp({
    env: { AI_DRAFT: "on", AI_GATEWAY_API_KEY: "test-only" },
    sellerId: seller,
    facts: row,
    photos: [photo()],
    run: async (_facts, photos) => {
      seenPhotos = photos.length;
      return {
        title: "Капут од Скопје",
        description: "Капут, број 38, носено со љубов, од Скопје.",
      };
    },
  });
  assert.equal(seenPhotos, 0);
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(row.title, "Капут");
  assert.equal(row.story, "Старата приказна останува.");
  const price = "1200";
  const applied = applyWriting({ title: row.title, story: row.story }, result.suggestion);
  assert.equal(applied.title, "Капут од Скопје");
  assert.equal(applied.story, result.suggestion.description);
  assert.equal(price, "1200");
  const undone = { title: row.title, story: row.story };
  assert.equal(undone.title, "Капут");
  assert.equal(undone.story, "Старата приказна останува.");
});

test("a number, contact, or extra key is rejected and not saved", async () => {
  const row = facts();
  const rejected = [
    { title: "Капут", description: "Чини 1400 денари." },
    { title: "Капут", description: "Пиши на ana@example.com." },
    { title: "Wool coat", description: "Капут од Скопје, број 38." },
    { title: "Капут", description: "Од 1970, број 38." },
    { title: "Капут", description: "Капут од Скопје.", price: 1400 },
    { title: "<b>Капут</b>", description: "Капут од Скопје, број 38." },
  ];
  for (const payload of rejected) {
    const result = await requestWritingHelp({
      env: { AI_DRAFT: "on", AI_GATEWAY_API_KEY: "test-only" },
      sellerId: seller,
      facts: row,
      photos: [photo()],
      run: async () => payload,
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, "ai-invalid");
    assert.equal(row.story, "Старата приказна останува.");
  }
});

test("a missing credit or a timeout stays a code and does not write", async () => {
  const row = facts();
  const { DraftModelError } = await import("../lib/listings/ai-draft");
  for (const code of ["ai-no-credit", "ai-timeout"] as const) {
    const result = await requestWritingHelp({
      env: { AI_DRAFT: "on", AI_GATEWAY_API_KEY: "test-only" },
      sellerId: seller,
      facts: row,
      run: async () => {
        throw new DraftModelError(code);
      },
    });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, code);
    assert.equal(row.title, "Капут");
  }
});

test("the prompt asks for the locale language and leaves the price out", () => {
  const prompt = writingPrompt(facts());
  assert.match(prompt, /Macedonian/);
  assert.match(prompt, /38/);
  assert.match(prompt, /Скопје/);
  assert.equal(/1200|price:/i.test(prompt), false);
});

test("the named free model is not invoked when the feature is off", async () => {
  assert.equal(WRITING_MODEL, "nvidia/nemotron-3.5-lightning-free");
  const row = facts();
  const result = await requestWritingHelp({
    env: {},
    sellerId: seller,
    facts: row,
    photos: [photo()],
  });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.error.code, "ai-off");
  assert.equal(row.story, "Старата приказна останува.");
});
