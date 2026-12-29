// Page numbers refer to PDF positions, which may differ from printed sheet numbers.
(() => {
  const api = "https://script.google.com/macros/s/AKfycbyycN9RYSSrKidhr42pSM7Koh7FCMjtftYLS30py08yNHGmjKpZkrVjyOtX8F6z-HU9Ow/exec";
  const viewer = document.getElementById("manualViewer");
  const dialog = document.getElementById("partsDialog");
  const pageSelect = document.getElementById("partsPage");
  const stepSelect = document.getElementById("partsStep");
  const list = document.getElementById("partsList");
  let index, pages, generation = 0;
  const cache = new Map();

  async function bags(part, output) {
    if (cache.has(part)) {
      output.textContent = cache.get(part);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(api + "?action=search&mode=keyword&limit=300&q=" +
        encodeURIComponent(part), {signal: controller.signal});
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error();
      // Allow inventory labels like "RIVET LP4-3", never a partial part number.
      const hits = data.matches.filter(row =>
        String(row.part).toUpperCase().split(/[\s,;()]+/).includes(part) && row.bag);
      const labels = hits.map(row => [
        /^bag\b/i.test(row.bag) ? row.bag : "Bag " + row.bag, row.location, row.status
      ].filter(Boolean).join(" · "));
      const text = [...new Set(labels)].join("\n") || "No matching bag found";
      cache.set(part, text);
      output.textContent = text;
    } catch {
      output.textContent = "Inventory unavailable. Reopen to retry.";
    } finally { clearTimeout(timer); }
  }

  function render() {
    const version = ++generation;
    const sheet = pages[pageSelect.selectedIndex];
    const parts = stepSelect.value ? sheet.steps[stepSelect.value] : sheet.parts;
    list.replaceChildren();
    if (!parts.length) {
      list.textContent = "No identifiers detected here. Check the full page and figures.";
      return;
    }
    const queue = parts.map(part => {
      const row = document.createElement("div");
      const link = document.createElement("a");
      link.href = "index.html?part=" + encodeURIComponent(part);
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = part;
      const output = document.createElement("span");
      output.textContent = "Looking up bags…";
      const reference = document.createElement("div");
      reference.className = "part-ref";
      const quantity = document.createElement("div");
      quantity.className = "quantity";
      const stepCounts = sheet.stepCounts?.[stepSelect.value]?.[part];
      const counts = stepCounts || sheet.counts?.[part] || [];
      const scope = stepSelect.value && !stepCounts ? "Page callout" : "Qty required";
      if (counts.length === 1) {
        quantity.textContent = scope + " · " + counts[0];
      } else if (counts.length > 1) {
        quantity.textContent = (stepCounts ? "Step" : "Page") + " callouts · " +
          counts.join(", ") + " (verify total)";
      } else {
        quantity.textContent = "Qty · Check PDF";
      }
      reference.append(link, quantity);
      row.append(reference, output);
      list.append(row);
      return {part, output};
    });
    async function worker() {
      while (queue.length && generation === version && dialog.open) {
        const item = queue.shift();
        await bags(item.part, item.output);
      }
    }
    worker();
    worker();
  }

  function changePage() {
    const sheet = pages[pageSelect.selectedIndex];
    stepSelect.replaceChildren(new Option("Whole page", ""));
    for (const number of Object.keys(sheet.steps)) {
      stepSelect.add(new Option("Step " + number, number));
    }
    stepSelect.disabled = !Object.keys(sheet.steps).length;
    render();
  }
  pageSelect.onchange = changePage;
  stepSelect.onchange = render;
  dialog.onclose = () => { generation++; };
  document.getElementById("showParts").onclick = async () => {
    const url = document.getElementById("manualExternal").href;
    const file = decodeURIComponent(new URL(url).pathname.split("/").pop());
    const bounds = viewer.getBoundingClientRect();
    let current = 0, best = 0;
    viewer.querySelectorAll(".manual-page").forEach((page, i) => {
      const rect = page.getBoundingClientRect();
      const visible = Math.min(rect.bottom, bounds.bottom) - Math.max(rect.top, bounds.top);
      if (visible > best) { current = i; best = visible; }
    });
    dialog.showModal();
    list.textContent = "Loading page references…";
    pageSelect.parentElement.hidden = true;
    try {
      if (!index) index = await (await fetch("page-parts.json")).json();
      pages = index[file];
      if (!pages) {
        list.textContent = "Parts lookup is available for construction plans only.";
        return;
      }
      pageSelect.parentElement.hidden = false;
      pageSelect.replaceChildren(...pages.map((_, i) => new Option("PDF page " + (i+1), i)));
      pageSelect.selectedIndex = current;
      changePage();
    } catch { list.textContent = "Could not load the parts index. Reopen to retry."; }
  };
})();
