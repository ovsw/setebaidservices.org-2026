import { DownloadIcon } from "@sanity/icons/Download";
import { Box, Button, Card, Flex, Stack, Text } from "@sanity/ui";
import { useMemo, useState } from "react";
import { type SlugInputProps, useEditState, useFormValue } from "sanity";

import {
  CLINIC_CATCH_ALL_PATH,
  clinicCodeError,
  clinicQrUrl,
  clinicShortAddress,
} from "../../shared/clinics.ts";
import { clinicLabelSheetPdf } from "./label-sheet-pdf.ts";
import { QR_QUIET_ZONE, qrModules, qrRuns } from "./qr.ts";

// Pixels per QR module in the downloaded image: about 4 cm at 300 dpi.
const PNG_MODULE_PIXELS = 20;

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

  function downloadLabels() {
    setError(null);
    try {
      const pdf = clinicLabelSheetPdf({ name: clinicName, code: code! });
      download(new Blob([pdf as BlobPart], { type: "application/pdf" }), `labels-${code}.pdf`);
    } catch (cause) {
      setError(`The label sheet could not be made: ${cause instanceof Error ? cause.message : String(cause)}`);
    }
  }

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
                  : `Goes to the catch-all clinic page, ${CLINIC_CATCH_ALL_PATH}.`}{" "}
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
                rack card label sheets, as many copies as you need.
              </Text>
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
