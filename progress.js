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
let items = initialWork;
let editing, removed;
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (Array.isArray(saved)) items = saved;
} catch { byId("sync").textContent = "Could not read this browser’s saved list."; }

function save() {
  try {
    localStorage.setItem(key, JSON.stringify(items));
    byId("sync").textContent = "Saved in this browser only. No team sync.";
  } catch { byId("sync").textContent = "Storage unavailable. Changes will be lost on reload."; }
  render();
}

function node(tag, text, className = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function edit(item) {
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
      removed = {item,index};
      items.splice(index,1);
      save();
    };
    actions.append(change,remove);
    article.append(actions);
    list.append(article);
  });
}

byId("undoRemove").onclick = () => {
  items.splice(removed.index,0,removed.item);
  removed = null;
  save();
};
byId("addItem").onsubmit = event => {
  event.preventDefault();
  const input = byId("newItem");
  if (!input.value.trim()) return;
  if (removed) removed.index++;
  items.unshift({component:input.value.trim(),status:"Pending Start"});
  input.value = "";
  save();
};
form.onsubmit = event => {
  event.preventDefault();
  if (!form.elements.component.value.trim()) return;
  for (const [field,value] of new FormData(form)) editing[field] = value.trim();
  const page = editing.pages.match(/^pages?\s+(\d+)/i);
  if (editing.section && page) editing.page = Number(page[1]);
  dialog.close();
  save();
};
byId("cancel").onclick = () => dialog.close();
render();
