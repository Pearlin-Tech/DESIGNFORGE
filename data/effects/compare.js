// [data-df-compare]: before/after wipe. Two <img> children; a range input keeps it accessible.
for (const box of document.querySelectorAll("[data-df-compare]")) {
  const range = document.createElement("input");
  range.type = "range";
  range.value = "50";
  range.setAttribute("aria-label", box.dataset.dfCompare || "Compare before and after");
  range.addEventListener("input", () => box.style.setProperty("--df-split", `${range.value}%`));
  box.append(range);
}
