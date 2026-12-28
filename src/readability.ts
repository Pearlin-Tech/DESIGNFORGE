/**
 * Pixel checks that the DOM cannot answer: can the text be read over what is actually behind it,
 * and did a scroll position render as an empty screen. Scripts run inside the measured page.
 */

export interface TextBox {
  text: string;
  colour: string;
  large: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Capture {
  view: "desktop" | "phone";
  /** Scroll position from 0 to 1. */
  at: number;
  width: number;
  /** The frame with all text made invisible, so only the backgrounds remain. */
  bare: string;
  boxes: TextBox[];
}

export interface ReadabilityReport {
  unreadable: Array<{ view: string; at: number; text: string; contrast: number }>;
  blank: Array<{ view: string; at: number }>;
}

/** Visible, solid, uncovered text in the current viewport. */
export const COLLECT_TEXT = `(() => {
  const unhide = document.createElement("style");
  unhide.textContent = "*{pointer-events:auto!important}";
  document.head.append(unhide);
  const out = [];
  for (const el of document.querySelectorAll("body *")) {
    if (out.length >= 60) break;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own.length) continue;
    const range = document.createRange();
    range.selectNodeContents(own[0]);
    const box = range.getClientRects()[0];
    if (!box || box.width < 8 || box.height < 8 || box.bottom <= 0 || box.top >= innerHeight || box.right <= 0 || box.left >= innerWidth) continue;
    let opacity = 1;
    for (let node = el; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
    const style = getComputedStyle(el);
    // Faded text is usually mid-reveal or deliberately quiet; judging it would only cry wolf.
    if (opacity < 0.5 || style.visibility === "hidden") continue;
    const x = Math.max(0, box.left), y = Math.max(0, box.top);
    const w = Math.min(innerWidth, box.right) - x, h = Math.min(innerHeight, box.bottom) - y;
    if (w < 8 || h < box.height * 0.8) continue;
    const top = document.elementFromPoint(x + w / 2, y + h / 2);
    if (!top || !(el.contains(top) || top.contains(el))) continue;
    out.push({ text: own[0].textContent.trim().slice(0, 40), colour: style.color, large: parseFloat(style.fontSize) >= 24, x, y, w, h });
  }
  unhide.remove();
  return out;
})()`;

export const HIDE_TEXT = `(() => {
  const s = document.createElement("style");
  s.id = "df-bare";
  s.textContent = "*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important;text-decoration-color:transparent!important;transition:none!important}";
  document.head.append(s);
  return true;
})()`;

export const SHOW_TEXT = `(() => { document.getElementById("df-bare")?.remove(); return true; })()`;

/** Runs in a blank page. Thresholds are looser than WCAG so that only real failures are reported. */
export const judgeCaptures = (captures: Capture[]): string => `(async () => {
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d", { willReadFrequently: true });
  const rgb = (colour) => { g.clearRect(0, 0, 1, 1); g.fillStyle = colour; g.fillRect(0, 0, 1, 1); return g.getImageData(0, 0, 1, 1).data; };
  const lum = (r, gr, b) => {
    const f = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(r) + 0.7152 * f(gr) + 0.0722 * f(b);
  };
  const report = { unreadable: [], blank: [] };
  const seen = new Set();
  for (const shot of ${JSON.stringify(captures)}) {
    const img = new Image();
    img.src = "data:image/jpeg;base64," + shot.bare;
    await img.decode();
    canvas.width = img.width;
    canvas.height = img.height;
    g.drawImage(img, 0, 0);
    const k = img.width / shot.width;
    const inks = shot.boxes.map((b) => rgb(b.colour));
    canvas.width = img.width;
    g.drawImage(img, 0, 0);
    let min = 255, max = 0;
    const all = g.getImageData(0, 0, img.width, img.height).data;
    for (let i = 0; i < all.length; i += 4 * 97) {
      const v = (all[i] + all[i + 1] + all[i + 2]) / 3;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    if (max - min < 6 && !shot.boxes.length) report.blank.push({ view: shot.view, at: shot.at });
    shot.boxes.forEach((box, n) => {
      const ink = inks[n];
      if (ink[3] < 128) return;
      const data = g.getImageData(box.x * k, box.y * k, Math.max(1, box.w * k), Math.max(1, box.h * k)).data;
      const light = lum(ink[0], ink[1], ink[2]);
      const ratios = [];
      for (let i = 0; i < data.length; i += 4 * 7) {
        const under = lum(data[i], data[i + 1], data[i + 2]);
        ratios.push((Math.max(light, under) + 0.05) / (Math.min(light, under) + 0.05));
      }
      ratios.sort((a, b) => a - b);
      const median = ratios[Math.floor(ratios.length / 2)];
      const key = shot.view + box.text;
      if (median < (box.large ? 2.2 : 3) && !seen.has(key)) {
        seen.add(key);
        report.unreadable.push({ view: shot.view, at: shot.at, text: box.text, contrast: Math.round(median * 10) / 10 });
      }
    });
  }
  report.unreadable = report.unreadable.slice(0, 8);
  return report;
})()`;
