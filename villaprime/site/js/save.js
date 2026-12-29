// Saving a file the page made (the VIP pass, a spreadsheet of the list).
// On an ordinary website the browser saves it. Inside a claude.ai page, saving is only
// possible where the page was given the "downloads" capability for this viewer.

const framed = Boolean(self.claude && typeof self.claude.use === "function");
let granted = null;
const waiting = [];

if (framed) {
  self.claude
    .use("downloads")
    .then((downloads) => {
      granted = downloads || null;
      waiting.splice(0).forEach((fn) => fn(canSave()));
    })
    .catch(() => {});
}

export function canSave() {
  return framed ? Boolean(granted) : true;
}

/** Calls fn now with what is known, and again if saving becomes possible later. */
export function watchSave(fn) {
  fn(canSave());
  if (framed && !granted) waiting.push(fn);
}

/** Resolves "saved", "declined" (the viewer said no) or "failed". Call it from a click. */
export async function saveFile(filename, blob) {
  if (framed) {
    if (!granted) return "failed";
    try {
      await granted.save({ filename, data: blob });
      return "saved";
    } catch (error) {
      return error && error.code === "declined" ? "declined" : "failed";
    }
  }
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return "saved";
  } catch {
    return "failed";
  }
}
