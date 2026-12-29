// Saving a file the page made (the VIP pass, a spreadsheet of the list).
// On an ordinary website the browser saves it. Inside a claude.ai page, saving is only
// possible where the page was given the "downloads" capability for this viewer.

const framed = Boolean(self.claude && typeof self.claude.use === "function");
// inside some other page's frame a download may be blocked without any sign, so no save button is offered there
const boxed = !framed && self !== self.top;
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
  return framed ? Boolean(granted) : !boxed;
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
  if (boxed) return "failed";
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

/**
 * Copies text. Tries the browser's clipboard, then the older way, which also works in frames that block the first.
 * Call it from a click.
 * @param {string} text
 * @returns {Promise<boolean>} whether it was copied
 */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // fall through to the older way
  }
  const box = document.createElement("textarea");
  box.value = text;
  box.setAttribute("readonly", "");
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0";
  const before = document.activeElement;
  (before && before.closest("dialog[open]") ? before.closest("dialog[open]") : document.body).append(box);
  let done = false;
  try {
    box.select();
    done = document.execCommand("copy");
  } catch {
    done = false;
  }
  box.remove();
  if (before && before.focus) before.focus();
  return done;
}
