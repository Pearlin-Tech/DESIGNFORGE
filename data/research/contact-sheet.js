// Run in a browser tool on a page whose video is playing, then take ONE screenshot.
// Twelve frames on one sheet costs far fewer tokens than twelve screenshots.
(async () => {
  const v = document.querySelector("video");
  if (!v) return "no video on this page";
  v.pause();
  const c = document.createElement("canvas");
  c.width = innerWidth; c.height = innerHeight;
  c.style.cssText = "position:fixed;inset:0;z-index:2147483647";
  document.body.append(c);
  const g = c.getContext("2d");
  const w = c.width / 6, h = w * v.videoHeight / v.videoWidth;
  for (let i = 0; i < 12; i++) {
    v.currentTime = v.duration * (i + 0.5) / 12;
    await new Promise((r) => v.addEventListener("seeked", r, { once: true }));
    g.drawImage(v, (i % 6) * w, Math.floor(i / 6) * h, w, h);
  }
  return { seconds: v.duration };
})()
