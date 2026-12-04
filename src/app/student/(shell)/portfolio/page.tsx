import { PageHeader } from "@/components/PageHeader";
import { PortfolioLinkCard, PortfolioWorkList } from "@/components/portfolio/PortfolioControls";
import { getDictionary } from "@/i18n/server";
import { requireUser } from "@/lib/auth";
import { formatDayMonth } from "@/lib/format";
import { pick } from "@/lib/learning";
import { requestOrigin } from "@/lib/request-origin";
import { featuredWork, getAcceptedWorks, getOwnPortfolio, portfolioPath } from "@/lib/portfolio";

/** The student's own settings for the public page of works. */
export default async function StudentPortfolioPage() {
  const user = await requireUser("STUDENT");
  const { t, locale } = await getDictionary();
  const [portfolio, works] = await Promise.all([getOwnPortfolio(user.id), getAcceptedWorks(user.id)]);

  // The link on the address the student is on (www.codov.uz in production)
  const origin = await requestOrigin();
  const url = portfolio ? `${origin}${portfolioPath(portfolio.code)}` : null;
  const hidden = new Set(portfolio?.hidden ?? []);
  const auto = featuredWork(works.filter((w) => !hidden.has(w.assignmentId)), null);

  return (
    <>
      <PageHeader title={t.portfolio.title} subtitle={t.portfolio.intro} />
      <div className="space-y-4">
        <PortfolioLinkCard
          t={t.portfolio}
          url={url}
          state={{
            exists: !!portfolio,
            isPublic: !!portfolio?.isPublic,
            requestedOn: portfolio?.requestedAt ? formatDayMonth(portfolio.requestedAt, locale) : null,
            wasOpened: !!portfolio?.consentAt,
            views: portfolio?.views ?? 0,
          }}
        />
        {portfolio && (
          <PortfolioWorkList
            t={t.portfolio}
            hidden={portfolio.hidden}
            featuredId={portfolio.featuredId && works.some((w) => w.assignmentId === portfolio.featuredId) ? portfolio.featuredId : null}
            autoFeaturedId={auto?.assignmentId ?? null}
            works={works.map((w) => ({
              assignmentId: w.assignmentId,
              title: pick(locale, w.assignment.titleUz, w.assignment.titleRu),
              place: `${pick(locale, w.assignment.lesson.module.course.titleUz, w.assignment.lesson.module.course.titleRu)} · ${pick(locale, w.assignment.lesson.titleUz, w.assignment.lesson.titleRu)}`,
              html: w.html,
              css: w.css,
              js: w.js,
            }))}
          />
        )}
      </div>
    </>
  );
}
