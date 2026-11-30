import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { HelpForm } from "@/components/help-form";
import { getSession } from "@/lib/auth/session";
import { countries, isCountry } from "@/lib/countries";
import { getDictionary } from "@/lib/i18n";
import { helpPath, homePath } from "@/lib/paths";
import { helpAlternatePaths, languageAlternates, pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ country: string }>;
}): Promise<Metadata> {
  const { country } = await params;
  if (!isCountry(country)) return {};
  const copy = getDictionary(country).help;
  return pageMetadata({
    title: copy.title,
    description: copy.description,
    canonicalPath: helpPath(country),
    languages: languageAlternates(helpAlternatePaths(), helpPath("mk")),
    locale: countries[country].ogLocale,
  });
}

export default async function HelpPage({
  params,
  searchParams,
}: {
  params: Promise<{ country: string }>;
  searchParams: Promise<{ sent?: string }>;
}) {
  const { country } = await params;
  if (!isCountry(country)) notFound();
  const dict = getDictionary(country);
  const copy = dict.help;
  const session = await getSession();
  const sent = (await searchParams).sent === "1";
  return (
    <section className="finds page-block">
      <div className="wrap journal">
        <Breadcrumbs
          label={dict.breadcrumbLabel}
          items={[
            { name: dict.home, path: homePath(country) },
            { name: copy.title, path: helpPath(country) },
          ]}
        />
        <p className="eyebrow">{copy.nav}</p>
        <h1>{copy.title}</h1>
        <p className="lead">{copy.lead}</p>
        <h2>{copy.faqTitle}</h2>
        <div className="help-faq">
          {copy.questions.map((item) => (
            <article key={item.q}>
              <h3>{item.q}</h3>
              <p>{item.a}</p>
            </article>
          ))}
        </div>
        <HelpForm
          country={country}
          copy={copy}
          name={session?.user.name ?? ""}
          email={session?.user.email ?? ""}
          sent={sent}
        />
      </div>
    </section>
  );
}
