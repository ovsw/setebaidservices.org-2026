import { DownloadIcon } from "@sanity/icons/Download";
import { Box, Button, Card, Flex, Stack, Text } from "@sanity/ui";
import { useCallback, useEffect, useMemo, useState } from "react";
import { type SlugInputProps, useClient, useEditState, useFormValue } from "sanity";

import {
  CLINIC_SETTINGS_ID,
  clinicGeneralPagePath,
  clinicLabelTexts,
  type StoredClinicLabelTexts,
} from "../../shared/clinic-settings.ts";
import {
  clinicCodeError,
  clinicQrUrl,
  clinicShortAddress,
} from "../../shared/clinics.ts";
import { clinicLabelSheetPdf } from "./label-sheet-pdf.ts";
import { QR_QUIET_ZONE, qrModules, qrRuns } from "./qr.ts";

// Pixels per QR module in the downloaded image: about 4 cm at 300 dpi.
const PNG_MODULE_PIXELS = 20;

// The published Clinic settings, and whether they have unpublished changes.
const CLINIC_SETTINGS_QUERY = `{
  "published": *[_id == $id][0]{
    seasonLine,
    careTeamLeadIn,
    scanPrompt,
    scanPromptHighlight,
    firstCamp,
    secondCamp,
    datesAndPlace,
    closingSentence,
    "generalPageSlug": generalPage->slug.current
  },
  "hasDraft": defined(*[_id == $draftId][0]._id)
}`;

type ClinicSettingsState =
  | { status: "loading" }
  | { status: "error" }
  | {
      status: "ready";
      published: (StoredClinicLabelTexts & { generalPageSlug?: string | null }) | null;
      hasDraft: boolean;
    };

/** Reads the published Clinic settings; `refresh` reads them again. */
function useClinicSettings() {
  const client = useClient({ apiVersion: "2026-03-23" });
  const [state, setState] = useState<ClinicSettingsState>({ status: "loading" });

  const refresh = useCallback(async (): Promise<ClinicSettingsState> => {
    try {
      const result = await client
        .withConfig({ perspective: "raw" })
        .fetch<Omit<Extract<ClinicSettingsState, { status: "ready" }>, "status">>(
          CLINIC_SETTINGS_QUERY,
          { id: CLINIC_SETTINGS_ID, draftId: `drafts.${CLINIC_SETTINGS_ID}` },
        );
      const next: ClinicSettingsState = { status: "ready", ...result };
      setState(next);
      return next;
    } catch {
      const next: ClinicSettingsState = { status: "error" };
      setState(next);
      return next;
    }
  }, [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { settings: state, refresh };
}

/** What the panel says about the wording the labels use, or null when there is nothing to say. */
function wordingNotice(settings: ClinicSettingsState) {
  if (settings.status === "error") {
    return "Clinic settings could not be read, so the label sheet uses the standard wording.";
  }
  if (settings.status !== "ready") return null;
  if (!settings.published) {
    return settings.hasDraft
      ? "Clinic settings is not published yet, so the label sheet uses the standard wording. Publish Clinic settings to print the wording there."
      : "The label sheet uses the standard wording: Clinic settings has not been published yet.";
  }
  return settings.hasDraft
    ? "Clinic settings has unpublished changes. The label sheet uses its published wording until you publish them."
    : null;
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function qrPng(modules: boolean[][]): Promise<Blob> {
  const size = (modules.length + 2 * QR_QUIET_ZONE) * PNG_MODULE_PIXELS;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return Promise.reject(new Error("This browser cannot draw the image"));
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);
  context.fillStyle = "#000000";
  for (const [row, col, length] of qrRuns(modules)) {
    context.fillRect(
      (col + QR_QUIET_ZONE) * PNG_MODULE_PIXELS,
      (row + QR_QUIET_ZONE) * PNG_MODULE_PIXELS,
      length * PNG_MODULE_PIXELS,
      PNG_MODULE_PIXELS,
    );
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The image could not be made"))),
      "image/png",
    ),
  );
}

function QrPreview({ modules, label }: { modules: boolean[][]; label: string }) {
  const size = modules.length + 2 * QR_QUIET_ZONE;
  const path = qrRuns(modules)
    .map(([row, col, length]) => `M${col + QR_QUIET_ZONE} ${row + QR_QUIET_ZONE}h${length}v1h-${length}z`)
    .join("");
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={144}
      height={144}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
      style={{ background: "#fff", flex: "none" }}
    >
      <path d={path} fill="#000" />
    </svg>
  );
}

/**
 * The clinic's code, with its QR code and the downloads under it: the QR
 * code as an image and the clinic's label sheet as a PDF. Both always use
 * setebaidservices.org/go/<code>, whatever the clinic's page setting.
 */
export function ClinicCodeInput(props: SlugInputProps) {
  const code = props.value?.current;
  const name = useFormValue(["name"]);
  const hasOwnPage = useFormValue(["hasOwnPage"]) === true;
  const documentId = String(useFormValue(["_id"]) ?? "").replace(/^drafts\./, "");
  const { published } = useEditState(documentId, "clinic");
  const publishedCode = (published?.code as { current?: string } | undefined)?.current;
  const [error, setError] = useState<string | null>(null);
  const { settings, refresh } = useClinicSettings();

  const valid = Boolean(code && !clinicCodeError(code));
  const modules = useMemo(() => (valid && code ? qrModules(clinicQrUrl(code)) : null), [code, valid]);

  if (!code || !modules) return props.renderDefault(props);

  const clinicName = typeof name === "string" && name.trim() ? name.trim() : code;

  async function downloadQr() {
    setError(null);
    try {
      download(await qrPng(modules!), `qr-code-${code}.png`);
    } catch (cause) {
      setError(`The QR code could not be downloaded: ${cause instanceof Error ? cause.message : String(cause)}`);
    }
  }

  async function downloadLabels() {
    setError(null);
    try {
      // Read the settings again, so the sheet has the latest published wording.
      const latest = await refresh();
      const texts = clinicLabelTexts(latest.status === "ready" ? latest.published : null);
      const pdf = clinicLabelSheetPdf({ name: clinicName, code: code! }, texts);
      download(new Blob([pdf as BlobPart], { type: "application/pdf" }), `labels-${code}.pdf`);
    } catch (cause) {
      setError(`The label sheet could not be made: ${cause instanceof Error ? cause.message : String(cause)}`);
    }
  }

  const generalPage = clinicGeneralPagePath(
    settings.status === "ready" ? settings.published?.generalPageSlug : null,
  );
  const wording = wordingNotice(settings);
  const notice = !published
    ? "This clinic is not published yet, so its address does not work yet. Publish it before you print."
    : publishedCode && publishedCode !== code
      ? `The published clinic still uses ${clinicShortAddress(publishedCode)}. Publish to change its address, and print new labels.`
      : null;

  return (
    <Stack space={3}>
      {props.renderDefault(props)}
      <Card border padding={3} radius={2}>
        <Flex gap={4} wrap="wrap" align="center">
          <QrPreview modules={modules} label={`QR code for ${clinicShortAddress(code)}`} />
          <Box flex={1} style={{ minWidth: 220 }}>
            <Stack space={3}>
              <Text size={1} weight="semibold">
                QR code and labels
              </Text>
              <Text size={1}>{clinicShortAddress(code)}</Text>
              <Text muted size={1}>
                {hasOwnPage
                  ? "Shows this clinic's own page."
                  : `Goes to the general page for clinics, ${generalPage}.`}{" "}
                Visits count for {code} on the team dashboard.
              </Text>
              <Flex gap={2} wrap="wrap">
                <Button
                  icon={DownloadIcon}
                  mode="ghost"
                  text="Download QR code (PNG)"
                  onClick={downloadQr}
                />
                <Button
                  icon={DownloadIcon}
                  mode="ghost"
                  text="Download label sheet (PDF)"
                  onClick={downloadLabels}
                />
              </Flex>
              <Text muted size={1}>
                The label sheet is one page of six labels. Print it at 100% (Actual size) on the
                rack card label sheets, as many copies as you need. Its wording is set in Clinic settings.
              </Text>
              {wording && (
                <Card padding={2} radius={2} tone="caution">
                  <Text size={1}>{wording}</Text>
                </Card>
              )}
              {notice && (
                <Card padding={2} radius={2} tone="caution">
                  <Text size={1}>{notice}</Text>
                </Card>
              )}
              {error && (
                <Card padding={2} radius={2} tone="critical">
                  <Text size={1}>{error}</Text>
                </Card>
              )}
            </Stack>
          </Box>
        </Flex>
      </Card>
    </Stack>
  );
}
