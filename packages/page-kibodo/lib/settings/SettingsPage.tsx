import { type Geometry, keyboardProps, type Layout } from "@keybr/keyboard";
import {
  Button,
  Card,
  classNames,
  Label,
  Segmented,
  SettingRow,
  themes,
  Toggle,
  toTheme,
} from "@keybr/kibodo-ui";
import { lessonProps } from "@keybr/lesson";
import { SpeedUnit, uiProps, useResults } from "@keybr/result";
import { ResultLoader } from "@keybr/result-loader";
import { type BooleanProp, Settings, useSettings } from "@keybr/settings";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { useAccount } from "../account/AccountProvider.tsx";
import { deleteAccount, signOut } from "../account/api.ts";
import { useAnalytics } from "../analytics/AnalyticsProvider.tsx";
import { vocabularies } from "../practice/shortcuts.ts";
import {
  geometries,
  geometryName,
  japaneseInputs,
  kibodoProps,
  koreanInputs,
  languages,
  selectInput,
  speedUnits,
} from "./props.ts";
import * as styles from "./Settings.module.less";

const sections = [
  ["keyboard", "Keyboard"],
  ["lessons", "Lessons"],
  ["appearance", "Appearance"],
  ["account", "Account"],
  ["data", "Data"],
] as const;

const geometryDetails: ReadonlyMap<Geometry, string> = new Map([
  [geometries[0], "69 keys · Fn on both sides · arrows on the right"],
  [geometries[1], "82 keys · F-row · Caps Lock right of Fn"],
  [geometries[2], "79 keys · Touch ID · Caps Lock bottom left"],
]);

export function SettingsPage(): ReactNode {
  const [active, setActive] = useState<string>("keyboard");
  return (
    <div className={styles.root}>
      <nav className={styles.side}>
        {sections.map(([id, title]) => (
          <a
            key={id}
            href={`#${id}`}
            className={classNames(id === active && styles.sideActive)}
            onClick={() => {
              setActive(id);
            }}
          >
            {title}
          </a>
        ))}
      </nav>
      <div className={styles.main}>
        <KeyboardSection />
        <LessonsSection />
        <AppearanceSection />
        <AccountSection />
        <DataSection />
      </div>
    </div>
  );
}

function BooleanRow({
  prop,
  title,
  description,
}: {
  readonly prop: BooleanProp;
  readonly title: string;
  readonly description: ReactNode;
}): ReactNode {
  const { settings, updateSettings } = useSettings();
  return (
    <SettingRow title={title} description={description}>
      <Toggle
        label={title}
        checked={settings.get(prop)}
        onChange={(value) => {
          updateSettings(settings.set(prop, value));
        }}
      />
    </SettingRow>
  );
}

function KeyboardSection(): ReactNode {
  const { settings, updateSettings } = useSettings();
  const selected = settings.get(keyboardProps.geometry);
  const target = settings.get(lessonProps.targetSpeed);
  return (
    <section id="keyboard" className={styles.section}>
      <h1 className={styles.title}>Keyboard</h1>
      <p className={styles.lead}>
        kibodo draws three keyboard models and their equivalents, whichever
        language you practice.
      </p>
      <div className={styles.models}>
        {geometries.map((geometry) => (
          <button
            key={geometry.id}
            type="button"
            className={styles.modelButton}
            aria-pressed={geometry === selected}
            onClick={() => {
              updateSettings(settings.set(keyboardProps.geometry, geometry));
            }}
          >
            <Card selected={geometry === selected} className={styles.model}>
              <Label>{geometry === selected ? "Selected" : "\u00a0"}</Label>
              <div className={styles.modelName}>{geometryName(geometry)}</div>
              <div className={styles.modelNote}>and equivalents</div>
              <div className={styles.modelDetails}>
                {geometryDetails.get(geometry)}
              </div>
            </Card>
          </button>
        ))}
      </div>
      <BooleanRow
        prop={keyboardProps.noRightShift}
        title="Never use right Shift"
        description="Highlight the left Shift for capitals and symbols, even when the key is on the left half."
      />
      <BooleanRow
        prop={kibodoProps.kana}
        title="Show kana on keys"
        description="Draw the JIS kana legend in the corner of each key during English lessons. Korean and Japanese lessons draw the legends they need."
      />
      <BooleanRow
        prop={kibodoProps.fingerZones}
        title="Finger zones"
        description={
          <>
            Shade each key by the finger that should press it.
            <br />
            We do not recommend same key-same finger. JIS layouts are different
            from US-ANSI.
          </>
        }
      />
      <SettingRow
        title="Speed unit"
        description="Characters per minute is the default."
      >
        <Segmented
          label="Speed unit"
          value={settings.get(uiProps.speedUnit)}
          onChange={(unit) => {
            updateSettings(settings.set(uiProps.speedUnit, unit));
          }}
          options={speedUnits.map((unit) => ({
            value: unit,
            label: unit.id.toUpperCase(),
          }))}
        />
      </SettingRow>
      <SettingRow
        title="Target speed"
        description="A key counts as learned once it reaches this speed."
      >
        <label className={styles.number}>
          <input
            type="number"
            min={75}
            max={750}
            step={5}
            value={target}
            aria-label="Target speed"
            onChange={(event) => {
              const value = Number(event.target.value);
              if (Number.isFinite(value) && value >= 75 && value <= 750) {
                updateSettings(settings.set(lessonProps.targetSpeed, value));
              }
            }}
          />
          {SpeedUnit.CPM.id}
        </label>
      </SettingRow>
    </section>
  );
}

function LessonsSection(): ReactNode {
  const { settings, updateSettings } = useSettings();
  return (
    <section id="lessons" className={styles.section}>
      <h2 className={styles.subtitle}>Lessons</h2>
      <SettingRow
        title="Practice language"
        description="Changes the words to type, not the interface. Also at the right of the top bar. Keep your system on English input, kibodo composes the characters itself."
      >
        <Segmented
          label="Language of the lessons"
          value={settings.get(keyboardProps.language)}
          onChange={(language) => {
            updateSettings(settings.set(keyboardProps.language, language));
          }}
          options={languages.map(({ language, label, name }) => ({
            value: language,
            label,
            name,
          }))}
        />
      </SettingRow>
      <InputRow
        title="Japanese input"
        description="Type with the kana printed on the keys, or spell them in romaji."
        value={settings.get(kibodoProps.japaneseInput)}
        inputs={japaneseInputs}
      />
      <InputRow
        title="Korean input"
        description="2-set is the standard layout. 3-set popular is also known as 390, and 3-set final as 391. 3-set unshifted types every syllable without Shift."
        value={settings.get(kibodoProps.koreanInput)}
        inputs={koreanInputs}
      />
      <SettingRow
        title="English vocabulary"
        description="Modern and classic are English word lists, code is real source code from bada, literature is passages of public-domain books. Also below the keyboard, or with Option/Alt+1 to 4."
      >
        <Segmented
          label="Vocabulary"
          value={settings.get(lessonProps.vocabulary)}
          onChange={(vocabulary) => {
            updateSettings(settings.set(lessonProps.vocabulary, vocabulary));
          }}
          options={vocabularies.map((value) => ({
            value,
            label: value.id,
          }))}
        />
      </SettingRow>
    </section>
  );
}

function InputRow({
  title,
  description,
  value,
  inputs,
}: {
  readonly title: string;
  readonly description: string;
  readonly value: Layout;
  readonly inputs: readonly Layout[];
}): ReactNode {
  const { settings, updateSettings } = useSettings();
  return (
    <SettingRow title={title} description={description}>
      <Segmented
        label={title}
        value={value}
        onChange={(layout) => {
          updateSettings(selectInput(settings, layout));
        }}
        options={inputs.map((layout) => ({
          value: layout,
          label: layout.name,
        }))}
      />
    </SettingRow>
  );
}

function AppearanceSection(): ReactNode {
  return (
    <section id="appearance" className={styles.section}>
      <h2 className={styles.subtitle}>Appearance</h2>
      <ThemeRow />
      <SettingRow
        title="Text size"
        description="Text size scales with the browser window. Use the browser zoom to change it."
      />
    </section>
  );
}

function ThemeRow(): ReactNode {
  const { settings, updateSettings } = useSettings();
  return (
    <SettingRow
      title="Theme"
      description="System follows the light or dark setting of your device."
    >
      <Segmented
        label="Theme"
        value={toTheme(settings.get(kibodoProps.theme))}
        onChange={(theme) => {
          updateSettings(settings.set(kibodoProps.theme, theme));
        }}
        options={themes.map((value) => ({
          value,
          label: value[0].toUpperCase() + value.substring(1),
        }))}
      />
    </SettingRow>
  );
}

function AccountSection(): ReactNode {
  const { account, setAccount } = useAccount();
  const [error, setError] = useState<string | null>(null);
  return (
    <section id="account" className={styles.section}>
      <h2 className={styles.subtitle}>Account</h2>
      {account == null ? (
        <SettingRow
          title="Not signed in"
          description="Your progress is stored in this browser. Sign in with a passkey or a hardware security key to keep it across devices."
        >
          <Link to="/sign-in" className={styles.linkButton}>
            Sign in
          </Link>
        </SettingRow>
      ) : (
        <>
          <SettingRow
            title={account.name}
            description="Signed in with a passkey. Progress and settings sync to your account."
          >
            <Button
              variant="ghost"
              onClick={() => {
                signOut()
                  .then(() => {
                    setAccount(null);
                  })
                  .catch((err: Error) => {
                    setError(err.message);
                  });
              }}
            >
              Sign out
            </Button>
          </SettingRow>
          <SettingRow
            title="Delete account"
            description="Deletes the account, its passkeys and everything synced to it."
          >
            <Button
              variant="ghost"
              onClick={() => {
                if (
                  window.confirm("Delete your account and all synced data?")
                ) {
                  deleteAccount()
                    .then(() => {
                      setAccount(null);
                    })
                    .catch((err: Error) => {
                      setError(err.message);
                    });
                }
              }}
            >
              Delete
            </Button>
          </SettingRow>
        </>
      )}
      {error != null && <p className={styles.error}>{error}</p>}
    </section>
  );
}

function DataSection(): ReactNode {
  const { settings, updateSettings } = useSettings();
  return (
    <section id="data" className={styles.section}>
      <h2 className={styles.subtitle}>Data</h2>
      <ResultLoader>
        <ResetResults />
      </ResultLoader>
      <AnalyticsRow />
      <SettingRow
        title="Reset settings"
        description="Restore every setting to its default. An analytics opt-out is kept."
      >
        <Button
          variant="ghost"
          disabled={Object.keys(settings.toJSON()).length === 0}
          onClick={() => {
            updateSettings(new Settings());
          }}
        >
          Reset
        </Button>
      </SettingRow>
    </section>
  );
}

function AnalyticsRow(): ReactNode {
  const { optedOut, setOptedOut } = useAnalytics();
  return (
    <SettingRow
      title="Vercel Analytics"
      description={
        <>
          Anonymous statistics about page views. When off, a visit only adds one
          to a daily count. <Link to="/about#analytics">What is collected</Link>
        </>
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
  );
}

function ResetResults(): ReactNode {
  const { results, clearResults } = useResults();
  return (
    <SettingRow
      title="Reset statistics"
      description={`Delete all ${results.length} recorded lessons.`}
    >
      <Button
        variant="ghost"
        disabled={results.length === 0}
        onClick={() => {
          if (window.confirm("Delete all recorded lessons?")) {
            clearResults();
          }
        }}
      >
        Reset
      </Button>
    </SettingRow>
  );
}
