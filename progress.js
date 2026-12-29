const initialWork = [
  {
    "section": "27iS",
    "component": "Fuel system",
    "status": "In Progress",
    "pages": "Review section, especially pages 2, 3 and 7",
    "page": 2,
    "materials": "Loctite 565 or 567 from maintenance",
    "notes": "Sheet notes thread tape replacement with Loctite.",
    "id": "27"
  },
  {
    "section": "28iS/U",
    "component": "Rudder / brakes",
    "status": "In Progress",
    "pages": "Page 4",
    "page": 4,
    "materials": "Loctite 565 or 567",
    "notes": "Sheet notes draining brakes, adding barbs to plastic tubing and replacing tape with thread sealant.",
    "id": "28"
  },
  {
    "section": "38iS",
    "component": "Airframe assembly",
    "status": "In Progress",
    "pages": "Page 20, steps 3, 4, 5, 6 – 22",
    "page": 20,
    "materials": "",
    "notes": "Interior and exterior panels. Possible issue with two left steps.",
    "id": "38"
  },
  {
    "section": "39iS",
    "component": "Canopy",
    "status": "In Progress",
    "pages": "Page 16, step 5 – 24",
    "page": 16,
    "materials": "",
    "notes": "Fiberglassing done. Sanding, a little more epoxy, then seals.",
    "id": "39"
  },
  {
    "section": "40iS",
    "component": "Lighting system",
    "status": "In Progress",
    "pages": "Pages 8–12",
    "page": 8,
    "materials": "Fiberglass, flox and epoxy",
    "notes": "Sheet notes flox and epoxy for wing fit.",
    "id": "40"
  },
  {
    "section": "41A",
    "component": "Canopy molding",
    "status": "Ready to Start",
    "pages": "",
    "page": 0,
    "materials": "",
    "notes": "Interior molding",
    "id": "41"
  },
  {
    "section": "51iS/U",
    "component": "Placards and documentation",
    "status": "Pending Start",
    "pages": "",
    "page": 0,
    "materials": "",
    "notes": "Awaiting finish with the rest of the build.",
    "id": "51"
  }
];

const key = "ignite.progress.v1";
const byId = id => document.getElementById(id);
const list = byId("workList");
const dialog = byId("editWork");
const form = byId("workForm");
const endpoint = "https://human-slot-default-rtdb.firebaseio.com/igniteAviationProgressV1.json";
const statusLine = byId("sync");
let items = [], editing, removed, etag, revision = 0;
let writing = false, reading = false, generation = 0;
const message = "Shared list · Anyone can edit. Changes are public.";

function controls() {
  byId("addItem").querySelector("button").disabled = writing || !etag;
  byId("undoRemove").disabled = writing;
  list.inert = writing;
  byId("legacy").inert = writing;
  form.querySelectorAll("button").forEach(button => button.disabled = writing);
}

async function refresh() {
  if (writing || reading || dialog.open || document.hidden) return;
  reading = true;
  const version = generation;
  try {
    const response = await fetch(endpoint, {
      headers: {"X-Firebase-ETag":"true"}, cache:"no-store", signal:AbortSignal.timeout(15000)
    });
    const snapshot = await response.json();
    const tag = response.headers.get("ETag");
    if (!response.ok || !tag || !snapshot?.items) throw new Error();
    if (version !== generation || dialog.open || writing) return;
    if (tag !== etag) {
      items = Object.keys(snapshot.items).filter(k => /^\d{2}$/.test(k)).sort()
        .map(k => snapshot.items[k]);
      revision = snapshot.revision;
      etag = tag;
      render();
      showCopies();
    }
    statusLine.textContent = message;
  } catch {
    if (version === generation) statusLine.textContent = "Cannot refresh. Check your connection. Retrying…";
  } finally {
    reading = false;
    controls();
  }
}

async function save(next, success) {
  if (!etag || writing) return;
  const output = dialog.open ? byId("saveInfo") : statusLine;
  if (next.length > 100) {
    output.textContent = "List is full. Remove an item first.";
    return;
  }
  writing = true;
  generation++;
  controls();
  output.textContent = "Saving…";
  const records = {empty:true};
  next.forEach((item, i) => records[String(i).padStart(2,"0")] = item);
  try {
    const response = await fetch(endpoint, {
      method:"PUT", headers:{"Content-Type":"application/json", "if-match":etag},
      body:JSON.stringify({revision:revision+1, items:records}),
      signal:AbortSignal.timeout(20000)
    });
    if (response.status === 412 || response.status === 403) {
      output.textContent = dialog.open
        ? "List changed. Copy your edits, cancel and reopen the item to retry."
        : "List changed. Refresh and retry.";
      return;
    }
    if (!response.ok) throw new Error();
    items = next;
    revision++;
    etag = response.headers.get("ETag");
    success();
    render();
    showCopies();
    statusLine.textContent = "Saved for everyone.";
  } catch {
    output.textContent = "Save unconfirmed. Check the shared list before retrying.";
  } finally {
    writing = false;
    controls();
    if (!dialog.open) refresh();
  }
}

function showCopies() {
  let old;
  try { old = JSON.parse(localStorage.getItem(key)); } catch { return; }
  if (!Array.isArray(old)) return;
  const copies = byId("copies");
  copies.replaceChildren();
  const same = (a,b) => ["section","component","status","pages","notes","materials"].every(k => a[k] === b[k]);
  old.filter(item => item && ![...initialWork,...items].some(row => same(row,item))).forEach(item => {
    const row = node("article", "", "card");
    row.append(node("strong",item.component), node("p",[item.status,item.pages,item.materials,item.notes].filter(Boolean).join(" · ")));
    const add = node("button", "Add shared copy");
    add.onclick = () => save([item,...items], () => { if (removed) removed.index++; });
    row.append(add);
    copies.append(row);
  });
  byId("legacy").hidden = !copies.childElementCount;
}

function node(tag, text, className = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function edit(item) {
  byId("saveInfo").textContent = "";
  editing = item;
  for (const field of form.querySelectorAll("[name]")) field.value = item[field.name] || "";
  dialog.showModal();
}

function render() {
  list.replaceChildren();
  const done = items.filter(item => item.status === "Completed").length;
  byId("counts").textContent = (items.length - done) + " open · " + done + " completed";
  byId("undoRemove").hidden = !removed;
  if (!items.length) list.textContent = "Your list is empty.";
  items.forEach((item, index) => {
    const article = node("article", "", "card");
    const head = node("div", "", "work-head");
    const color = {"Ready to Start":"ready", "Pending Start":"pending", Completed:"done"};
    head.append(node("strong", item.section || "Workshop"), node("span", item.status, color[item.status]));
    article.append(head, node("h2", item.component));
    if (item.pages) article.append(node("small", item.pages));
    if (item.materials) article.append(node("p", "Materials · " + item.materials));
    if (item.notes) article.append(node("p", item.notes));
    const actions = node("div", "", "progress-tools");
    if (item.page) {
      const link = node("a", "PDF page " + item.page);
      link.href = "manuals.html?section=" + encodeURIComponent(item.id) + "&page=" + item.page;
      actions.append(link);
    }
    const change = node("button", "Edit");
    change.onclick = () => edit(item);
    const remove = node("button", "Remove", "remove");
    remove.onclick = () => {
      save(items.filter((_, i) => i !== index), () => { removed = {item,index}; });
    };
    actions.append(change,remove);
    article.append(actions);
    list.append(article);
  });
}

byId("undoRemove").onclick = () => {
  const next = items.slice();
  next.splice(removed.index,0,removed.item);
  save(next, () => { removed = null; });
};
byId("addItem").onsubmit = event => {
  event.preventDefault();
  const input = byId("newItem");
  const component = input.value.trim();
  if (!component) return;
  save([{component,status:"Pending Start"},...items], () => {
    if (removed) removed.index++;
    if (input.value.trim() === component) input.value = "";
  });
};
form.onsubmit = event => {
  event.preventDefault();
  if (!form.elements.component.value.trim()) return;
  const updated = {...editing};
  for (const [field,value] of new FormData(form)) updated[field] = value.trim();
  const page = updated.pages.match(/^pages?\s+(\d+)/i);
  if (updated.section && page) updated.page = Number(page[1]);
  save(items.map(item => item === editing ? updated : item), () => dialog.close());
};
byId("cancel").onclick = () => dialog.close();
dialog.oncancel = event => { if (writing) event.preventDefault(); };
dialog.onclose = refresh;
document.addEventListener("visibilitychange", refresh);
window.addEventListener("focus", refresh);
setInterval(refresh, 15000);
controls();
refresh();
