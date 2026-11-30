// Clinic settings: the one Sanity document (`clinicSettings`, Studio "Clinic
// settings") with the wording of every clinic's label sheet and the general
// page for clinics. Everything here has a default, today's text, so a missing
// document or an empty field changes nothing. The Studio and the Website share
// these defaults and the rules that merge them.
import { pagePath } from "./content-routes.ts";

/** The settings document's id: the Studio's singletons use their type name. */
export const CLINIC_SETTINGS_ID = "clinicSettings";

/**
 * The general page for clinics when the settings name none: where a clinic
 * without its own page sends families, and the content that a clinic's own
 * page shows under its message.
 */
export const DEFAULT_CLINIC_GENERAL_PAGE_PATH = "/go/doctor";

/** Who signs Setebaid's note on a clinic's own page when the settings say nothing. */
export const DEFAULT_CLINIC_MESSAGE_SIGNATURE = "The Setebaid team";
export const CLINIC_MESSAGE_SIGNATURE_MAX_LENGTH = 40;

/** The signature under a clinic's message: the settings' text, else the standard one. */
export function clinicMessageSignature(signature: string | null | undefined) {
  return signature?.trim() || DEFAULT_CLINIC_MESSAGE_SIGNATURE;
}

/** The general page's slug when the settings document is first created. */
export const DEFAULT_CLINIC_GENERAL_PAGE_SLUG = DEFAULT_CLINIC_GENERAL_PAGE_PATH.slice(1);

export type ClinicLabelCamp = { name: string; subLine: string; ages: string };

/** Every text printed on a clinic label, apart from the clinic's name and address. */
export type ClinicLabelTexts = {
  seasonLine: string;
  careTeamLeadIn: string;
  scanPrompt: string;
  scanPromptHighlight: string;
  firstCamp: ClinicLabelCamp;
  secondCamp: ClinicLabelCamp;
  datesAndPlace: string;
  closingSentence: string;
};

/** The wording of October's labels, used wherever the settings leave a text empty. */
export const CLINIC_LABEL_DEFAULTS: ClinicLabelTexts = {
  seasonLine: "2027 Camp Season",
  careTeamLeadIn: "From your care team at",
  scanPrompt: "Scan for costs and financial help",
  scanPromptHighlight: "financial help",
  firstCamp: { name: "HDYC", subLine: "Harrisburg Diabetic Youth Camp", ages: "Ages 7–13" },
  secondCamp: { name: "Camp Setebaid®", subLine: "at Mount Luther", ages: "Ages 13–17" },
  datesAndPlace: "July 11–17, 2027 · Mifflinburg, PA",
  closingSentence:
    "Every camper has Type 1, so checks and carb counts are just part of the day.",
};

/**
 * The longest text each field takes. The label sheet still shrinks or wraps a
 * text that is long but within these limits until it fits its place.
 */
export const CLINIC_LABEL_MAX_LENGTHS = {
  seasonLine: 32,
  careTeamLeadIn: 40,
  scanPrompt: 48,
  scanPromptHighlight: 48,
  campName: 22,
  campSubLine: 44,
  campAges: 18,
  datesAndPlace: 48,
  closingSentence: 120,
} as const;

type MaybeText = string | null | undefined;
type StoredCamp = { name?: MaybeText; subLine?: MaybeText; ages?: MaybeText } | null | undefined;

/** The label fields as stored in Sanity, any of them missing. */
export type StoredClinicLabelTexts = {
  seasonLine?: MaybeText;
  careTeamLeadIn?: MaybeText;
  scanPrompt?: MaybeText;
  scanPromptHighlight?: MaybeText;
  firstCamp?: StoredCamp;
  secondCamp?: StoredCamp;
  datesAndPlace?: MaybeText;
  closingSentence?: MaybeText;
};

function text(value: MaybeText, fallback: string) {
  const trimmed = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  return trimmed || fallback;
}

function camp(value: StoredCamp, fallback: ClinicLabelCamp): ClinicLabelCamp {
  return {
    name: text(value?.name, fallback.name),
    subLine: text(value?.subLine, fallback.subLine),
    ages: text(value?.ages, fallback.ages),
  };
}

/** The label texts from the settings document, each missing or empty one at its default. */
export function clinicLabelTexts(settings: StoredClinicLabelTexts | null | undefined): ClinicLabelTexts {
  const defaults = CLINIC_LABEL_DEFAULTS;
  return {
    seasonLine: text(settings?.seasonLine, defaults.seasonLine),
    careTeamLeadIn: text(settings?.careTeamLeadIn, defaults.careTeamLeadIn),
    scanPrompt: text(settings?.scanPrompt, defaults.scanPrompt),
    // The highlight belongs to its line: a new line without a highlight of its own has none.
    scanPromptHighlight: text(
      settings?.scanPromptHighlight,
      text(settings?.scanPrompt, "") ? "" : defaults.scanPromptHighlight,
    ),
    firstCamp: camp(settings?.firstCamp, defaults.firstCamp),
    secondCamp: camp(settings?.secondCamp, defaults.secondCamp),
    datesAndPlace: text(settings?.datesAndPlace, defaults.datesAndPlace),
    closingSentence: text(settings?.closingSentence, defaults.closingSentence),
  };
}

/**
 * The address of the general page for clinics, from the slug of the page the
 * settings name. Without settings, a page, or a slug the Website can route,
 * it is /go/doctor.
 */
export function clinicGeneralPagePath(slug: string | null | undefined) {
  return pagePath(slug) ?? DEFAULT_CLINIC_GENERAL_PAGE_PATH;
}
