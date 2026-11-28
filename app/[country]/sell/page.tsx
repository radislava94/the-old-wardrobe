import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { SellForm } from "@/components/sell-form";
import { commissionConfig } from "@/lib/commission/config";
import { feePreviewCopy } from "@/lib/commission/preview-copy";
import { freeSalesLeftFor } from "@/lib/commission/remaining";
import { categoryKeys } from "@/lib/categories";
import { countries, countryCodes, isCountry, type CountryCode } from "@/lib/countries";
import { getDictionary } from "@/lib/i18n";
import { heroPhoto } from "@/lib/photos";
import { homePath, sellPath, signInPath } from "@/lib/paths";
import { UNITS_PER_EUR } from "@/lib/rates";
import { authReady } from "@/lib/auth/config";
import { getSession } from "@/lib/auth/session";
import { profileForAuthUser } from "@/lib/auth/profile";
import { sellCopy } from "@/lib/listings/sell-copy";
import { sellerCardFor } from "@/lib/listings/seller-card";
import {
  absoluteUrl,
  languageAlternates,
  pageMetadata,
  sellAlternatePaths,
} from "@/lib/seo";

export function generateStaticParams() {
  return countryCodes.map((country) => ({ country }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ country: string }>;
}): Promise<Metadata> {
  const { country: raw } = await params;
  if (!isCountry(raw)) return {};
  const dict = getDictionary(raw);
  return pageMetadata({
    title: dict.meta.sellTitle,
    description: dict.meta.sellDescription,
    canonicalPath: sellPath(raw),
    languages: languageAlternates(sellAlternatePaths(), sellPath("mk")),
    locale: countries[raw].ogLocale,
    image: {
      url: absoluteUrl(heroPhoto.src),
      alt: dict.hero.imageAlt,
      width: heroPhoto.width,
      height: heroPhoto.height,
    },
  });
}

export default async function SellPage({
  params,
}: {
  params: Promise<{ country: string }>;
}) {
  await connection();
  const { country: raw } = await params;
  if (!isCountry(raw)) notFound();
  const dict = getDictionary(raw);
  const country = countries[raw];
  const session = await getSession();
  if (!session && authReady()) {
    redirect(`${signInPath(raw)}?mode=sign-up&next=${encodeURIComponent(sellPath(raw))}`);
  }
  const profile = session ? await profileForAuthUser(session.user.id) : null;
  const [freeSalesLeft, seller] = await Promise.all([
    profile ? freeSalesLeftFor(profile.id) : Promise.resolve(commissionConfig.welcomeSales),
    sellerCardFor(profile, raw, dict),
  ]);
  const guide = [
    { title: dict.sell.flow.photos, body: dict.sell.flow.photosLead },
    { title: dict.sell.flow.story, body: dict.sell.flow.storyLead },
    { title: dict.sell.flow.price, body: dict.sell.flow.priceLead },
    { title: dict.sell.flow.shipping, body: dict.sell.flow.shippingLead },
  ];

  return (
    <section className="page-block">
      <div className="wrap sell-layout sell-layout-wide">
        <Breadcrumbs
          label={dict.breadcrumbLabel}
          items={[
            { name: dict.home, path: homePath(raw) },
            { name: dict.sell.title, path: sellPath(raw) },
          ]}
        />
        <div className="sell-intro">
          <p className="eyebrow">{dict.nav.sell}</p>
          <h1>{dict.sell.title}</h1>
          <p className="lead">{dict.sell.intro}</p>
        </div>
        <ol className="post-guide" aria-label={dict.sell.flow.stepsLabel}>
          {guide.map((step, index) => (
            <li key={step.title}>
              <span>{index + 1}</span>
              <strong>{step.title}</strong>
              <p>{step.body}</p>
            </li>
          ))}
        </ol>
        <SellForm
            locale={raw}
            seller={seller}
            signedIn={Boolean(session)}
            returnPath={sellPath(raw)}
            blobConfigured={Boolean(process.env.BLOB_READ_WRITE_TOKEN)}
            countries={countryCodes.map((code) => ({
              code,
              label: countries[code].nativeName,
              currency: countries[code].currency,
              currencyLabel: countries[code].currencyLabel,
              cities: [...countries[code].cities],
            }))}
            categories={categoryKeys.map((key) => ({
              value: key,
              label: dict.categories[key],
            }))}
            initial={{
              country: (profile?.country ?? raw) as CountryCode,
              title: "",
              category: "",
              size: "",
              price: "",
              city: profile?.city && country.cities.includes(profile.city) ? profile.city : "",
              brand: "",
              condition: dict.sell.conditions.loved,
              story: "",
              photoUrl: "",
              sellerKind: profile?.sellerKind === "business" ? "business" : "private",
            }}
            copy={sellCopy(dict)}
            freeSalesLeft={freeSalesLeft}
            fees={feePreviewCopy(dict, freeSalesLeft)}
          />
          <p className="rates-table">
            1 EUR = {UNITS_PER_EUR.MKD} MKD · {UNITS_PER_EUR.RSD} RSD · {UNITS_PER_EUR.ALL} ALL
          </p>
      </div>
    </section>
  );
}
