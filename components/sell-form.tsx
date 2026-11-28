"use client";

import { upload } from "@vercel/blob/client";
import { useEffect, useId, useRef, useState } from "react";
import { SellerCard } from "@/components/seller-card";
import type { CountryCode } from "@/lib/countries";
import {
  listingAiAvailability,
  listingAiDraft,
  prepareListingPhoto,
  removeListingPhoto,
  saveListing,
  verifyListingPhoto,
} from "@/lib/listings/actions";
import { applyWriting, draftRequestAllowed, type AiAvailability } from "@/lib/listings/ai-draft";
import { photoProblem } from "@/lib/listings/photo-rules";
import type { PublishResult } from "@/lib/listings/publish-types";
import {
  MAX_LISTING_PHOTOS,
  MIN_LISTING_PHOTOS,
  clearDraft,
  countablePhoto,
  draftHasWords,
  draftStorageKey,
  draftsMatch,
  fillPattern,
  issuesForListing,
  issuesForPrice,
  loadDraft,
  moveItem,
  reorderItem,
  saveDraft,
  type StoredSellDraft,
} from "@/lib/listings/sell-steps";
import { euroEquivalent, formatEuro } from "@/lib/money";
import { signInPath } from "@/lib/paths";
import type { CategoryKey, CurrencyCode, RatingSummary } from "@/lib/types";
import { formatStoredMoney } from "@/lib/commission/format";
import { saleQuote } from "@/lib/commission/quote";

type Option = { value: string; label: string };

const TILTS = ["-1.1deg", "1.4deg", "-1.6deg", "1.1deg", "-0.8deg", "1.8deg", "-1.2deg", "0.6deg"];

export function receiveAmount(pattern: string, amount: string): string {
  return pattern.replaceAll("{amount}", amount);
}

export type FeePreviewCopy = {
  /** Already includes the remaining count. */
  freeLeft: string;
  /** Sentence with the literal placeholder `{amount}`. */
  youReceivePattern: string;
  enterPrice: string;
  platformFee: string;
  cap: string;
  courierCharge: string;
  courierBuyer: string;
  courierSeller: string;
  reasons: {
    launch_promo: string;
    welcome_sale: string;
    under_threshold: string;
    standard: string;
  };
};

type LocalPhoto = {
  key: string;
  file: File | null;
  name: string;
  type: string;
  previewUrl: string;
  dataUrl?: string;
  serverId?: string;
};

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function fileFromDataUrl(dataUrl: string, name: string, type: string): Promise<File> {
  const blob = await fetch(dataUrl).then((response) => response.blob());
  return new File([blob], name || "photo", { type: type || blob.type || "image/jpeg" });
}

function prefersStillness(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export type SellerPreview = {
  name: string;
  bio: string;
  handle: string | null;
  since: string;
  summary: RatingSummary;
  figure: string;
  ratingLabel: string;
  emptyLabel: string;
};

export function SellForm({
  locale,
  countries,
  categories,
  initial,
  blobConfigured,
  copy,
  freeSalesLeft,
  fees,
  signedIn,
  returnPath,
  seller,
}: {
  locale: CountryCode;
  countries: {
    code: CountryCode;
    label: string;
    currency: string;
    currencyLabel: string;
    cities: string[];
  }[];
  categories: Option[];
  initial: {
    id?: string;
    country: CountryCode;
    title: string;
    category: string;
    size: string;
    price: string;
    city: string;
    brand: string;
    condition: string;
    story: string;
    photoUrl: string;
    photoIds?: string[];
    photoPreviews?: { id: string; url: string | null }[];
    sellerKind: "private" | "business";
  };
  blobConfigured: boolean;
  copy: {
    name: string;
    namePlaceholder: string;
    category: string;
    size: string;
    sizePlaceholder: string;
    price: string;
    city: string;
    story: string;
    storyPlaceholder: string;
    photo: string;
    photoHint: string;
    photoLocal: string;
    photoBlob: string;
    photoCount: string;
    submit: string;
    brand: string;
    condition: string;
    conditions: Option[];
    country: string;
    currency: string;
    sellerKind: string;
    sellerPrivate: string;
    sellerBusiness: string;
    signIn: string;
    signInLink: string;
    saveDraft: string;
    aiAsk: string;
    aiUndo: string;
    aiWorking: string;
    aiFilled: string;
    aiNeedFacts: string;
    aiApplyDescription: string;
    aiApplyWarning: string;
    aiWarningLabel: string;
    flow: {
      stepsLabel: string;
      photos: string;
      story: string;
      price: string;
      shipping: string;
      photosDrop: string;
      photosProgressFew: string;
      photosProgress: string;
      photosCover: string;
      photosMoveEarlier: string;
      photosMoveLater: string;
      photosRemove: string;
      photosDrag: string;
      photosNeed: string;
      photosTooMany: string;
      photosSaved: string;
      photosRetry: string;
      hang: string;
      hanging: string;
      working: string;
      continueDraft: string;
      discardDraft: string;
      draftFound: string;
      draftSaved: string;
      signInLead: string;
      stepHint: string;
      fieldTitle: string;
      fieldCategory: string;
      fieldSize: string;
      fieldCity: string;
      fieldStory: string;
      fieldPrice: string;
      fieldCondition: string;
      fieldBrand: string;
      fieldCountry: string;
      photoAlt: string;
      accountDraft: string;
    };
    sizeTagPattern: string;
    shippingNone: string;
    available: string;
    ships: string;
    storyHeading: string;
    sellerHeading: string;
    returnsPrivate: string;
    approxPattern: string;
    errors: Record<string, string>;
  };
  freeSalesLeft: number;
  fees: {
    youReceivePattern: string;
    enterPrice: string;
  };
  signedIn: boolean;
  returnPath: string;
  seller: SellerPreview;
}) {
  const formId = useId();
  const dragKey = useRef<string | null>(null);
  const opened = useRef(false);
  const storageKey = draftStorageKey(initial.country, initial.id);
  const previews = new Map((initial.photoPreviews ?? []).map((photo) => [photo.id, photo.url ?? ""]));
  const [country, setCountry] = useState(initial.country);
  const [listingId, setListingId] = useState(initial.id ?? "");
  const [sellerKind, setSellerKind] = useState(initial.sellerKind);
  const [title, setTitle] = useState(initial.title);
  const [category, setCategory] = useState(initial.category);
  const [size, setSize] = useState(initial.size);
  const [brand, setBrand] = useState(initial.brand);
  const [condition, setCondition] = useState(initial.condition);
  const [story, setStory] = useState(initial.story);
  const [city, setCity] = useState(initial.city);
  const [price, setPrice] = useState(initial.price);
  const [photos, setPhotos] = useState<LocalPhoto[]>(() =>
    (initial.photoIds ?? []).map((id) => ({
      key: id,
      file: null,
      serverId: id,
      name: "",
      type: "",
      previewUrl: previews.get(id) || (id === initial.photoIds?.[0] ? initial.photoUrl : ""),
    })),
  );
  const [issues, setIssues] = useState<string[]>([]);
  const [attempted, setAttempted] = useState(false);
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [failure, setFailure] = useState<PublishResult | null>(null);
  const [pending, setPending] = useState(false);
  const [hanging, setHanging] = useState(false);
  const [dropOver, setDropOver] = useState(false);
  const [ai, setAi] = useState<AiAvailability | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiPending, setAiPending] = useState(false);
  const [undo, setUndo] = useState<{ title: string; story: string } | null>(null);
  const [offer, setOffer] = useState<StoredSellDraft | null>(null);
  const [readyToSave, setReadyToSave] = useState(false);
  const [savedLocally, setSavedLocally] = useState(false);
  const [photosTrimmed, setPhotosTrimmed] = useState(false);
  const selected = countries.find((item) => item.code === country) ?? countries[0];
  const currency = (selected?.currency ?? "MKD") as CurrencyCode;
  const amount = Number(price);
  const quoted =
    Number.isFinite(amount) && amount > 0
      ? saleQuote({
          merchandiseTotal: amount,
          currency,
          freeSalesLeft,
          freeShipping: false,
        })
      : null;
  const photoCount = photos.filter((photo) => countablePhoto({ serverId: photo.serverId, hasFile: Boolean(photo.file) })).length;
  const progressPattern = photoCount < MIN_LISTING_PHOTOS ? copy.flow.photosProgressFew : copy.flow.photosProgress;
  const cover = photos[0]?.previewUrl || "";
  const priceOk = issuesForPrice(price).length === 0;
  const shownApprox = priceOk ? euroEquivalent(Number(price.trim()), currency) : null;
  const categoryLabel = categories.find((item) => item.value === category)?.label ?? "";

  function mark(field: string) {
    setTouched((current) => {
      if (current.has(field)) return current;
      const next = new Set(current);
      next.add(field);
      return next;
    });
  }

  function check() {
    return {
      photoCount,
      story: { title, category, size, city, story, condition, brand },
      categories: categories.map((item) => item.value),
      cities: selected?.cities ?? [],
      price,
    };
  }

  function say(code: string): string {
    const known: Record<string, string> = {
      "photos-few": copy.flow.photosNeed,
      "photos-many": copy.flow.photosTooMany,
      title: copy.flow.fieldTitle,
      category: copy.flow.fieldCategory,
      size: copy.flow.fieldSize,
      city: copy.flow.fieldCity,
      story: copy.flow.fieldStory,
      price: copy.flow.fieldPrice,
      condition: copy.flow.fieldCondition,
      brand: copy.flow.fieldBrand,
      country: copy.flow.fieldCountry,
    };
    return known[code] ?? copy.errors[code] ?? copy.flow.stepHint;
  }

  function visible(code: string): boolean {
    return issues.includes(code) && (attempted || touched.has(code.startsWith("photo") ? "photos" : code));
  }

  useEffect(() => {
    void listingAiAvailability().then(setAi);
  }, []);

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const parsed = loadDraft(window.localStorage, storageKey);
    const same = parsed
      ? draftsMatch(parsed, {
          title: initial.title,
          story: initial.story,
          price: initial.price,
          size: initial.size,
          brand: initial.brand,
          condition: initial.condition,
          category: initial.category,
          city: initial.city,
          country: initial.country,
          sellerKind: initial.sellerKind,
          photoIds: initial.photoIds ?? [],
        })
      : true;
    if (parsed && draftHasWords(parsed) && !same) setOffer(parsed);
    setReadyToSave(true);
  }, [initial, storageKey]);

  useEffect(() => {
    if (!readyToSave || offer) return;
    const handle = window.setTimeout(() => {
      const stored = {
        version: 1 as const,
        savedAt: Date.now(),
        step: "story" as const,
        ...(listingId ? { listingId } : {}),
        sellerKind,
        country,
        title,
        category,
        size,
        brand,
        condition,
        story,
        city,
        price,
        photos: photos.map((photo) => ({
          name: photo.name,
          type: photo.type,
          ...(photo.serverId ? { serverId: photo.serverId } : {}),
          ...(photo.dataUrl ? { dataUrl: photo.dataUrl } : {}),
        })),
      };
      const result = saveDraft(window.localStorage, storageKey, stored);
      const changed = !draftsMatch(stored, {
        title: initial.title,
        story: initial.story,
        price: initial.price,
        size: initial.size,
        brand: initial.brand,
        condition: initial.condition,
        category: initial.category,
        city: initial.city,
        country: initial.country,
        sellerKind: initial.sellerKind,
        photoIds: initial.photoIds ?? [],
      });
      setSavedLocally(result.saved && changed);
      if (result.trimmedPhotos) setPhotosTrimmed(true);
    }, 400);
    return () => window.clearTimeout(handle);
  }, [
    readyToSave,
    offer,
    storageKey,
    listingId,
    sellerKind,
    country,
    title,
    category,
    size,
    brand,
    condition,
    story,
    city,
    price,
    photos,
    initial,
  ]);

  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => {
    return () => {
      for (const photo of photosRef.current) {
        if (photo.previewUrl.startsWith("blob:")) URL.revokeObjectURL(photo.previewUrl);
      }
    };
  }, []);

  function addFiles(list: File[]) {
    const next = [...photos];
    const created: LocalPhoto[] = [];
    const problems: string[] = [];
    for (const file of list) {
      if (next.length >= MAX_LISTING_PHOTOS) {
        problems.push("photos-many");
        break;
      }
      const problem = photoProblem(file);
      if (problem) {
        problems.push(problem);
        continue;
      }
      const photo: LocalPhoto = {
        key: crypto.randomUUID(),
        file,
        name: file.name,
        type: file.type,
        previewUrl: URL.createObjectURL(file),
      };
      created.push(photo);
      next.push(photo);
    }
    setPhotos(next);
    setIssues([...new Set(problems)]);
    mark("photos");
    for (const photo of created) {
      if (!photo.file) continue;
      const key = photo.key;
      void readAsDataUrl(photo.file)
        .then((dataUrl) => {
          setPhotos((current) => current.map((item) => (item.key === key ? { ...item, dataUrl } : item)));
        })
        .catch(() => undefined);
    }
  }

  function shift(index: number, direction: -1 | 1) {
    const photo = photos[index];
    if (!photo) return;
    setPhotos((current) => moveItem(current, index, direction));
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(`[data-photo-key="${photo.key}"]`)?.focus();
    });
  }

  async function removePhoto(photo: LocalPhoto) {
    const index = photos.findIndex((item) => item.key === photo.key);
    setPhotos((current) => current.filter((item) => item.key !== photo.key));
    mark("photos");
    if (!photo.serverId || !listingId) {
      if (photo.previewUrl.startsWith("blob:")) URL.revokeObjectURL(photo.previewUrl);
      return;
    }
    const result = await removeListingPhoto(listingId, photo.serverId);
    if (!result.ok) {
      setPhotos((current) => {
        if (current.some((item) => item.key === photo.key)) return current;
        const copyPhotos = [...current];
        copyPhotos.splice(Math.min(Math.max(index, 0), copyPhotos.length), 0, photo);
        return copyPhotos;
      });
      setFailure(result);
    }
  }

  async function restore(draft: StoredSellDraft) {
    const known = countries.some((item) => item.code === draft.country);
    if (known) setCountry(draft.country as CountryCode);
    setSellerKind(draft.sellerKind);
    setTitle(draft.title);
    setCategory(draft.category);
    setSize(draft.size);
    setBrand(draft.brand);
    setCondition(draft.condition || initial.condition);
    setStory(draft.story);
    setCity(draft.city);
    setPrice(draft.price);
    setListingId(initial.id || draft.listingId || "");
    for (const photo of photos) {
      if (photo.previewUrl.startsWith("blob:")) URL.revokeObjectURL(photo.previewUrl);
    }
    const restored: LocalPhoto[] = [];
    let missing = false;
    for (const photo of draft.photos) {
      if (photo.dataUrl) {
        try {
          const file = await fileFromDataUrl(photo.dataUrl, photo.name, photo.type);
          restored.push({
            key: crypto.randomUUID(),
            file,
            name: photo.name,
            type: photo.type || file.type,
            previewUrl: photo.dataUrl,
            dataUrl: photo.dataUrl,
            ...(photo.serverId ? { serverId: photo.serverId } : {}),
          });
          continue;
        } catch {
          missing = true;
        }
      }
      if (photo.serverId) {
        restored.push({
          key: photo.serverId,
          file: null,
          serverId: photo.serverId,
          name: photo.name,
          type: photo.type,
          previewUrl: previews.get(photo.serverId) || "",
        });
        continue;
      }
      missing = true;
      restored.push({
        key: crypto.randomUUID(),
        file: null,
        name: photo.name,
        type: photo.type,
        previewUrl: "",
      });
    }
    setPhotos(restored);
    setPhotosTrimmed(missing);
    setOffer(null);
    setIssues([]);
  }

  function discardDraft() {
    clearDraft(window.localStorage, storageKey);
    setOffer(null);
  }

  function payload(intent: "draft" | "publish", ids: string[]) {
    return {
      id: listingId || undefined,
      intent,
      country,
      title,
      story,
      category,
      size,
      city,
      brand,
      condition,
      price: Number(price),
      freeShipping: false,
      freeShippingOver: null,
      sellerKind,
      photoIds: ids,
    };
  }

  async function uploadFresh(id: string, working: LocalPhoto[]): Promise<string[] | null> {
    const ids: string[] = [];
    const next = working.map((photo) => ({ ...photo }));
    for (let index = 0; index < next.length; index += 1) {
      const photo = next[index];
      if (!photo) continue;
      if (photo.serverId) {
        ids.push(photo.serverId);
        continue;
      }
      if (!photo.file) continue;
      const prepared = await prepareListingPhoto(id);
      if (!prepared.ok || !("pathname" in prepared)) {
        if (!prepared.ok) setFailure(prepared);
        return null;
      }
      try {
        await upload(prepared.pathname, photo.file, {
          access: "public",
          handleUploadUrl: "/api/listing-photo",
          clientPayload: JSON.stringify({ photoId: prepared.photoId }),
        });
      } catch {
        const verified = await verifyListingPhoto(id, prepared.photoId);
        if (!verified.ok) setFailure(verified);
        else setIssues(["photo"]);
        return null;
      }
      const verified = await verifyListingPhoto(id, prepared.photoId);
      if (!verified.ok || !("photoId" in verified)) {
        if (!verified.ok) setFailure(verified);
        return null;
      }
      next[index] = { ...photo, serverId: verified.photoId };
      if (!ids.includes(verified.photoId)) ids.push(verified.photoId);
      const stamped = next.map((item) => ({ ...item }));
      setPhotos((current) =>
        stamped.map((item) => {
          const fresh = current.find((candidate) => candidate.key === item.key);
          return fresh ? { ...fresh, serverId: item.serverId ?? fresh.serverId } : item;
        }),
      );
    }
    return ids;
  }

  function focusIssue(code: string) {
    const name = code.startsWith("photo") ? "photos" : code;
    document.querySelector<HTMLElement>(`[data-field="${name}"]`)?.focus();
  }

  async function persist() {
    setFailure(null);
    const found = issuesForListing(check());
    if (found.length > 0) {
      setAttempted(true);
      setIssues(found);
      focusIssue(found[0] ?? "title");
      return;
    }
    if (!signedIn) {
      setFailure({ ok: false, error: { code: "unauthenticated" } });
      return;
    }
    if (!blobConfigured) {
      setIssues(["photo-blob"]);
      setAttempted(true);
      focusIssue("photos");
      return;
    }
    setPending(true);
    try {
      let id = listingId;
      if (!id) {
        const created = await saveListing(payload("draft", photos.flatMap((photo) => (photo.serverId ? [photo.serverId] : []))));
        if (!created.ok) {
          setFailure(created);
          return;
        }
        id = created.listing.id;
        setListingId(id);
      }
      const ids = await uploadFresh(id, photos);
      if (!ids) return;
      const saved = await saveListing(payload("publish", ids));
      if (!saved.ok) {
        setFailure(saved);
        return;
      }
      setListingId(saved.listing.id);
      clearDraft(window.localStorage, storageKey);
      const href = `/${saved.listing.country}/listing/${saved.listing.slug}`;
      if (prefersStillness()) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- published page should load fresh
        window.location.assign(href);
        return;
      }
      setHanging(true);
      window.setTimeout(() => {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- published page should load fresh
        window.location.assign(href);
      }, 1400);
    } catch {
      setFailure({
        ok: false,
        error: { code: "invalid", fields: [{ field: "database", code: "database" }] },
      });
    } finally {
      setPending(false);
    }
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void persist();
  }

  function readyForHelp(): boolean {
    return Boolean(title.trim() || story.trim() || category || size.trim() || brand.trim() || city.trim());
  }

  async function askForWriting() {
    if (!ai || !draftRequestAllowed(ai)) return;
    if (!readyForHelp()) {
      setAiNote(copy.aiNeedFacts);
      return;
    }
    setAiNote(null);
    setAiPending(true);
    const previous = { title, story };
    try {
      const result = await listingAiDraft({
        locale,
        title,
        story,
        category: categoryLabel,
        size,
        brand,
        condition,
        city,
      });
      if (!result.ok) {
        if (result.error.code === "ai-off" || result.error.code === "ai-no-credit") {
          setAi({ available: false, reason: "unconfigured" });
          setAiNote(copy.errors["ai-off"] ?? null);
          return;
        }
        setAiNote(copy.errors[result.error.code] ?? copy.errors["ai-unavailable"] ?? null);
        return;
      }
      const next = applyWriting(previous, result.suggestion);
      setUndo(previous);
      setTitle(next.title);
      setStory(next.story);
      setAiNote(copy.aiFilled);
    } catch {
      setAiNote(copy.errors["ai-unavailable"] ?? null);
    } finally {
      setAiPending(false);
    }
  }

  function undoWriting() {
    if (!undo) return;
    setTitle(undo.title);
    setStory(undo.story);
    setUndo(null);
    setAiNote(null);
  }

  const accountHref = `${signInPath(locale)}?mode=sign-up&next=${encodeURIComponent(returnPath)}`;
  const fileProps = {
    name: "photo",
    type: "file" as const,
    accept: "image/jpeg,image/png,image/webp",
    multiple: true,
    "data-field": "photos",
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      addFiles([...(event.target.files ?? [])]);
      event.target.value = "";
    },
  };

  return (
    <form className="listing-editor" onSubmit={onSubmit} aria-busy={pending || hanging}>
      {signedIn ? null : (
        <p className="hint editor-account">
          <a href={accountHref}>{copy.signInLink}</a>
          {" · "}
          {copy.flow.signInLead}
        </p>
      )}
      {offer ? (
        <div className="draft-banner" role="status">
          <p>{copy.flow.draftFound}</p>
          <button type="button" className="btn btn-primary" onClick={() => void restore(offer)}>
            {copy.flow.continueDraft}
          </button>
          <button type="button" className="btn btn-ghost" onClick={discardDraft}>
            {copy.flow.discardDraft}
          </button>
        </div>
      ) : null}
      <div className="detail">
        <div className="editor-gallery">
          <div className={cover ? "polaroid" : "polaroid is-empty"} style={{ ["--tilt" as string]: "-1.1deg" }}>
            <span className="size">{size.trim() ? fillPattern(copy.sizeTagPattern, { size: size.trim() }) : copy.size}</span>
            <div
              className={dropOver ? "ph is-over" : "ph"}
              onDragOver={(event) => {
                if (![...event.dataTransfer.types].includes("Files")) return;
                event.preventDefault();
                setDropOver(true);
              }}
              onDragLeave={() => setDropOver(false)}
              onDrop={(event) => {
                if (![...event.dataTransfer.types].includes("Files")) return;
                event.preventDefault();
                setDropOver(false);
                addFiles([...event.dataTransfer.files]);
              }}
            >
              {cover ? (
                // eslint-disable-next-line @next/next/no-img-element -- local or already-stored preview
                <img src={cover} alt={title.trim() || copy.flow.photoAlt} />
              ) : (
                <div className="ph-empty editor-drop">
                  <p>{copy.flow.photosDrop}</p>
                  <input id={`${formId}-file`} className="editor-file" aria-describedby={`${formId}-photo-hint`} {...fileProps} />
                </div>
              )}
            </div>
          </div>
          <ul className="editor-film">
            {photos.map((photo, index) => (
              <li key={photo.key}>
                <article
                  className={index === 0 ? "editor-shot is-cover" : "editor-shot"}
                  style={{ ["--tilt" as string]: TILTS[index % TILTS.length] }}
                  data-photo-key={photo.key}
                  tabIndex={0}
                  aria-label={`${index + 1}. ${photo.name || copy.flow.photosSaved}${index === 0 ? `, ${copy.flow.photosCover}` : ""}`}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowLeft") {
                      event.preventDefault();
                      shift(index, -1);
                    }
                    if (event.key === "ArrowRight") {
                      event.preventDefault();
                      shift(index, 1);
                    }
                  }}
                  onDragOver={(event) => {
                    if (!dragKey.current) return;
                    event.preventDefault();
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const fromKey = dragKey.current;
                    dragKey.current = null;
                    if (!fromKey) return;
                    setPhotos((current) => {
                      const from = current.findIndex((item) => item.key === fromKey);
                      const to = current.findIndex((item) => item.key === photo.key);
                      return reorderItem(current, from, to);
                    });
                  }}
                >
                  {photo.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- local or already-stored preview
                    <img src={photo.previewUrl} alt="" />
                  ) : (
                    <div className="ph-empty" role="img" aria-label={copy.flow.photosSaved} />
                  )}
                  <div className="pile-actions">
                    <button
                      type="button"
                      className="drag-handle"
                      draggable
                      aria-label={copy.flow.photosDrag}
                      onDragStart={(event) => {
                        dragKey.current = photo.key;
                        event.dataTransfer.effectAllowed = "move";
                        event.dataTransfer.setData("text/plain", photo.key);
                      }}
                      onDragEnd={() => {
                        dragKey.current = null;
                      }}
                    >
                      ↕
                    </button>
                    <button type="button" aria-label={copy.flow.photosMoveEarlier} disabled={index === 0} onClick={() => shift(index, -1)}>
                      ‹
                    </button>
                    <button
                      type="button"
                      aria-label={copy.flow.photosMoveLater}
                      disabled={index === photos.length - 1}
                      onClick={() => shift(index, 1)}
                    >
                      ›
                    </button>
                    <button type="button" aria-label={copy.flow.photosRemove} onClick={() => void removePhoto(photo)}>
                      ×
                    </button>
                  </div>
                </article>
              </li>
            ))}
            {photos.length > 0 && photos.length < MAX_LISTING_PHOTOS ? (
              <li>
                <label className="editor-add">
                  <input className="editor-file" aria-label={copy.flow.photosDrop} {...fileProps} />
                  <span>+</span>
                </label>
              </li>
            ) : null}
          </ul>
          <p id={`${formId}-photo-hint`} className="photo-progress" aria-live="polite">
            <span className="photo-pips" aria-hidden="true">
              {Array.from({ length: MIN_LISTING_PHOTOS }, (_, index) => (
                <i key={index} className={index < photoCount ? "is-on" : undefined} />
              ))}
            </span>
            {fillPattern(progressPattern, { count: photoCount })}
          </p>
          <p className="hint">{blobConfigured ? copy.photoHint : copy.photoBlob}</p>
          {photosTrimmed ? <p className="hint">{copy.flow.photosRetry}</p> : null}
          {visible("photos-few") || visible("photos-many") || issues.includes("photo-blob") || issues.includes("photo") ? (
            <p className="field-hint" role="alert">
              {say(issues.find((code) => code.startsWith("photo")) ?? "photos-few")}
            </p>
          ) : null}
        </div>
        <div className="detail-copy">
          <p className="eyebrow">
            <label>
              <span className="editor-kicker">{copy.category}</span>
              <select
                name="category"
                className="editor-eyebrow"
                data-field="category"
                value={category}
                aria-invalid={visible("category") || undefined}
                onBlur={() => mark("category")}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option value="">{copy.category}</option>
                {categories.map((item) => (
                  <option key={item.value} value={item.value as CategoryKey}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <span aria-hidden="true">·</span>
            <span>{city.trim() || copy.city}</span>
            {visible("category") ? <small className="field-hint">{say("category")}</small> : null}
          </p>
          <h1>
            <label className="editor-kicker" htmlFor={`${formId}-title`}>
              {copy.name}
            </label>
            <textarea
              id={`${formId}-title`}
              className="editor-title"
              name="title"
              data-field="title"
              rows={1}
              maxLength={80}
              placeholder={copy.namePlaceholder}
              value={title}
              aria-invalid={visible("title") || undefined}
              onBlur={() => mark("title")}
              onChange={(event) => {
                setTitle(event.target.value.replace(/\s*\n+\s*/g, " "));
                const el = event.currentTarget;
                el.style.height = "auto";
                el.style.height = `${el.scrollHeight}px`;
              }}
            />
            {visible("title") ? <small className="field-hint">{say("title")}</small> : null}
          </h1>
          <p className={`price price-lg editor-price`}>
            {currency === "EUR" ? <span aria-hidden="true">€</span> : null}
            <label className="editor-kicker" htmlFor={`${formId}-price`}>
              {copy.price}
            </label>
            <input
              id={`${formId}-price`}
              name="price"
              data-field="price"
              inputMode="numeric"
              value={price}
              placeholder="0"
              aria-invalid={visible("price") || undefined}
              onBlur={() => mark("price")}
              onChange={(event) => setPrice(event.target.value.replace(/[^\d]/g, "").slice(0, 12))}
            />
            {currency === "EUR" ? null : <span>{selected?.currencyLabel}</span>}
            {visible("price") ? <small className="field-hint">{say("price")}</small> : null}
          </p>
          {shownApprox !== null ? <p className="approx">{fillPattern(copy.approxPattern, { eur: formatEuro(shownApprox) })}</p> : null}
          <p className="approx">
            {quoted
              ? receiveAmount(fees.youReceivePattern, formatStoredMoney(quoted.sellerPayoutAmount, quoted.currency))
              : fees.enterPrice}
          </p>
          <p className="approx editor-country">
            <label>
              {copy.country}
              <select
                name="country"
                value={country}
                onChange={(event) => {
                  const next = event.target.value as CountryCode;
                  setCountry(next);
                  const cities = countries.find((item) => item.code === next)?.cities ?? [];
                  setCity((current) => (cities.includes(current) ? current : ""));
                }}
              >
                {countries.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </p>
          <p className="status-line">
            {copy.available}
            {" · "}
            {copy.ships}
          </p>
          <p className="ship-note">
            <span>{copy.shippingNone}</span>
          </p>
          <div className="story-block">
            <div className="editor-tools">
              <h2>{copy.storyHeading}</h2>
              {ai && draftRequestAllowed(ai) ? (
                <button type="button" className="btn btn-ghost" onClick={() => void askForWriting()} disabled={pending || aiPending}>
                  {aiPending ? copy.aiWorking : copy.aiAsk}
                </button>
              ) : null}
              {undo ? (
                <button type="button" className="btn btn-ghost" onClick={undoWriting}>
                  {copy.aiUndo}
                </button>
              ) : null}
            </div>
            {aiNote ? <p className="hint">{aiNote}</p> : null}
            <label className="editor-kicker" htmlFor={`${formId}-story`}>
              {copy.story}
            </label>
            <textarea
              id={`${formId}-story`}
              className="story editor-story"
              name="story"
              data-field="story"
              rows={5}
              maxLength={600}
              placeholder={copy.storyPlaceholder}
              value={story}
              aria-invalid={visible("story") || undefined}
              onBlur={() => mark("story")}
              onChange={(event) => setStory(event.target.value)}
            />
            {visible("story") ? <small className="field-hint">{say("story")}</small> : null}
          </div>
          <dl className="facts">
            <div>
              <dt>
                <label htmlFor={`${formId}-size`}>{copy.size}</label>
              </dt>
              <dd>
                <input
                  id={`${formId}-size`}
                  className="editor-fact"
                  name="size"
                  data-field="size"
                  maxLength={12}
                  placeholder={copy.sizePlaceholder}
                  value={size}
                  aria-invalid={visible("size") || undefined}
                  onBlur={() => mark("size")}
                  onChange={(event) => setSize(event.target.value)}
                />
                {visible("size") ? <small className="field-hint">{say("size")}</small> : null}
              </dd>
            </div>
            <div>
              <dt>
                <label htmlFor={`${formId}-brand`}>{copy.brand}</label>
              </dt>
              <dd>
                <input
                  id={`${formId}-brand`}
                  className="editor-fact"
                  name="brand"
                  data-field="brand"
                  maxLength={40}
                  value={brand}
                  placeholder={copy.brand}
                  aria-invalid={visible("brand") || undefined}
                  onBlur={() => mark("brand")}
                  onChange={(event) => setBrand(event.target.value)}
                />
                {visible("brand") ? <small className="field-hint">{say("brand")}</small> : null}
              </dd>
            </div>
            <div>
              <dt>
                <label htmlFor={`${formId}-condition`}>{copy.condition}</label>
              </dt>
              <dd>
                <select
                  id={`${formId}-condition`}
                  className="editor-fact"
                  name="condition"
                  data-field="condition"
                  value={condition}
                  aria-invalid={visible("condition") || undefined}
                  onBlur={() => mark("condition")}
                  onChange={(event) => setCondition(event.target.value)}
                >
                  {copy.conditions.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
                {visible("condition") ? <small className="field-hint">{say("condition")}</small> : null}
              </dd>
            </div>
            <div>
              <dt>
                <label htmlFor={`${formId}-city`}>{copy.city}</label>
              </dt>
              <dd>
                <select
                  id={`${formId}-city`}
                  className="editor-fact"
                  name="city"
                  data-field="city"
                  value={city}
                  aria-invalid={visible("city") || undefined}
                  onBlur={() => mark("city")}
                  onChange={(event) => setCity(event.target.value)}
                >
                  <option value="">{copy.city}</option>
                  {selected?.cities.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                {visible("city") ? <small className="field-hint">{say("city")}</small> : null}
              </dd>
            </div>
          </dl>
          <div className="status-line editor-kind">
            <span>{copy.sellerKind}</span>
            <label>
              <input type="radio" name="sellerKind" value="private" checked={sellerKind !== "business"} onChange={() => setSellerKind("private")} />
              {copy.sellerPrivate}
            </label>
            <label>
              <input type="radio" name="sellerKind" value="business" checked={sellerKind === "business"} onChange={() => setSellerKind("business")} />
              {copy.sellerBusiness}
            </label>
          </div>
          {sellerKind === "business" ? null : <p className="returns-note">{copy.returnsPrivate}</p>}
          <SellerCard
            href={seller.handle ? `/${locale}/seller/${seller.handle}` : undefined}
            heading={copy.sellerHeading}
            name={seller.name}
            bio={seller.bio}
            since={seller.since}
            summary={seller.summary}
            figure={seller.figure}
            ratingLabel={seller.ratingLabel}
            emptyLabel={seller.emptyLabel}
          />
          {failure && !failure.ok ? (
            <div className="form-error" role="alert">
              {failure.error.code === "unauthenticated" ? <a href={accountHref}>{copy.signIn}</a> : null}
              {failure.error.code === "forbidden" ? <p>{copy.errors.forbidden}</p> : null}
              {failure.error.fields?.map((field) => (
                <p key={`${field.field}-${field.code}`}>{field.code !== "fields" && copy.errors[field.code] ? copy.errors[field.code] : say(field.field)}</p>
              ))}
              {failure.error.photos?.map((photo) => (
                <p key={`${photo.id ?? "photo"}-${photo.code}`}>{copy.errors[photo.code] ?? photo.code}</p>
              ))}
            </div>
          ) : null}
          <div className="detail-actions">
            <button type="submit" className="btn btn-primary hang-button" disabled={pending || hanging}>
              {copy.flow.hang}
            </button>
          </div>
          {pending ? (
            <p className="hint" role="status">
              {copy.flow.working}
            </p>
          ) : null}
          {savedLocally && !offer ? (
            <p className="hint" role="status">
              {copy.flow.draftSaved}
            </p>
          ) : null}
        </div>
      </div>
      {hanging ? (
        <div className="hang-curtain" role="status">
          <p>{copy.flow.hanging}</p>
        </div>
      ) : null}
    </form>
  );
}
