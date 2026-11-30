import qrcode from "qrcode-generator";

/** Modules of light space a scanner needs around a QR code. */
export const QR_QUIET_ZONE = 4;

/**
 * The QR code for `text` as rows of modules, `true` for dark, with no quiet
 * zone. Error correction M, as on the October labels.
 */
export function qrModules(text: string): boolean[][] {
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => code.isDark(row, col)),
  );
}

/**
 * The dark modules of each row joined into runs, `[row, col, length]`, so a
 * drawing needs one rectangle per run instead of one per module.
 */
export function qrRuns(modules: boolean[][]): Array<[number, number, number]> {
  const runs: Array<[number, number, number]> = [];
  modules.forEach((cells, row) => {
    let start = -1;
    cells.forEach((dark, col) => {
      if (dark && start < 0) start = col;
      if (!dark && start >= 0) {
        runs.push([row, start, col - start]);
        start = -1;
      }
    });
    if (start >= 0) runs.push([row, start, cells.length - start]);
  });
  return runs;
}
