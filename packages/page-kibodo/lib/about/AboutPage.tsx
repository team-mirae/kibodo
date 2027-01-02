import { Card, Label, SettingRow, Toggle } from "@keybr/kibodo-ui";
import { type ReactNode, useEffect } from "react";
import { useLocation } from "react-router";
import { useAnalytics } from "../analytics/AnalyticsProvider.tsx";
import * as styles from "./About.module.less";
import { analytics } from "./analytics.ts";
import { about } from "./text.ts";

const repo = "https://github.com/team-mirae/kibodo";

/** The commit this bundle was built from, if known. */
function sourceUrl(): string {
  const commit = process.env.KIBODO_COMMIT;
  return commit ? `${repo}/tree/${commit}` : repo;
}

export function AboutPage(): ReactNode {
  return (
    <div className={styles.root}>
      <div className={styles.top}>
        <div className={styles.main}>
          <Label>About</Label>
          <h1 className={styles.title}>{about.title}</h1>
          <p className={styles.intro}>{about.intro}</p>
          <p className={styles.muted}>{about.tagline}</p>
        </div>
        <div className={styles.side}>
          <Card label="License">
            <p className={styles.cardText}>{about.license}</p>
          </Card>
          <Card label="Source code">
            <p className={styles.mono}>
              <a href={repo}>{about.source}</a>
            </p>
            <a href={sourceUrl()} className={styles.buttonLink}>
              View source of this version
            </a>
          </Card>
          <Card label="Based on">
            <p className={styles.mono}>
              <a href="https://www.keybr.com/">keybr.com</a>
              <br />
              <a href="https://github.com/aradzie/keybr.com">
                github.com/aradzie/keybr.com
              </a>
            </p>
          </Card>
          <Card label="Made by">
            <p className={styles.cardText}>{about.madeBy}</p>
          </Card>
        </div>
      </div>
      <div className={styles.details}>
        <div className={styles.main}>
          <Label>Details</Label>
          <h2 className={styles.heading}>{about.whyTitle}</h2>
          {about.why.map((line) => (
            <p key={line} className={styles.paragraph}>
              {line}
            </p>
          ))}
          <h2 className={styles.heading}>{about.moreTitle}</h2>
          <p className={styles.paragraph}>{about.more}</p>
          <ul className={styles.list}>
            {about.criteria.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <h2 className={styles.heading}>{about.whoTitle}</h2>
          <p className={styles.paragraph}>
            {about.who} <a href="https://sennai.dev/">{about.whoLink}</a>
          </p>
        </div>
        <div className={styles.side}>
          <Card label="Changes from keybr.com">
            <ul className={styles.changes}>
              {about.changes.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
      <AnalyticsSection />
    </div>
  );
}

function AnalyticsSection(): ReactNode {
  const { optedOut, undecided, setOptedOut } = useAnalytics();
  const { hash, key } = useLocation();
  useEffect(() => {
    // The router does not scroll to anchors.
    if (hash === "#analytics") {
      document.getElementById("analytics")?.scrollIntoView();
    }
  }, [hash, key]);
  return (
    <section id="analytics" className={styles.details}>
      <div className={styles.main}>
        <Label>Privacy</Label>
        <h2 className={styles.heading}>{analytics.title}</h2>
        <p className={styles.paragraph}>{analytics.intro}</p>
        <SettingRow
          title="Vercel Analytics"
          description={
            undecided
              ? "Off until you allow it."
              : optedOut
                ? "You opted out."
                : "On. Switch off to opt out."
          }
        >
          <Toggle
            label="Vercel Analytics"
            checked={!optedOut}
            onChange={(value) => {
              setOptedOut(!value);
            }}
          />
        </SettingRow>
        <AnalyticsList title={analytics.extentTitle} lines={analytics.extent} />
        <AnalyticsList title={analytics.optOutTitle} lines={analytics.optOut} />
      </div>
      <div className={styles.side}>
        <Card label={analytics.collectedTitle}>
          <dl className={styles.collected}>
            {analytics.collected.map(([name, description]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{description}</dd>
              </div>
            ))}
          </dl>
          <a href="https://vercel.com/docs/analytics/privacy-policy">
            {analytics.source}
          </a>
        </Card>
        <Card label={analytics.neverTitle}>
          <ul className={styles.changes}>
            {analytics.never.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Card>
      </div>
    </section>
  );
}

function AnalyticsList({
  title,
  lines,
}: {
  readonly title: string;
  readonly lines: readonly string[];
}): ReactNode {
  return (
    <>
      <h3 className={styles.subheading}>{title}</h3>
      <ul className={styles.list}>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </>
  );
}
