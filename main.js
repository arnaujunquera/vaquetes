import "./style.css";
import {
  demo,
  balance,
  delta,
  cents,
  parseRows,
  checkTransfer,
} from "./ledger";
import {
  createIcons,
  Drum,
  Network,
  Package,
  LayoutDashboard,
  ReceiptText,
  Landmark,
  ArrowLeftRight,
  Wallet,
  Users,
  Plus,
  ChevronRight,
  ArrowDownLeft,
  ArrowUpRight,
  Upload,
  ChevronDown,
  X,
  Menu,
  Check,
  RotateCcw,
  LogOut,
  Clock,
  Mail,
  Search,
  ClipboardCheck,
} from "lucide";
const icons = {
  Drum,
  Network,
  Package,
  LayoutDashboard,
  ReceiptText,
  Landmark,
  ArrowLeftRight,
  Wallet,
  Users,
  Plus,
  ChevronRight,
  ArrowDownLeft,
  ArrowUpRight,
  Upload,
  ChevronDown,
  X,
  Menu,
  Check,
  RotateCcw,
  LogOut,
  Clock,
  Mail,
  Search,
  ClipboardCheck,
};
const paint = () => createIcons({ icons });
const I = (n) => '<i data-lucide="' + n + '"></i>';
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  modal = $("dialog");
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const eur = (n) =>
  (n / 100).toLocaleString("ca-ES", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
  });
const signed = (n) => (n > 0 ? "+" : "") + eur(n);
const day = (d) => d.split("-").reverse().join("/");
const today = () => new Date().toLocaleDateString("sv-SE");
const key = "vaquetes-demo-v1",
  url = import.meta.env.VITE_SUPABASE_URL,
  pub = import.meta.env.VITE_SUPABASE_KEY;
let db,
  state,
  me,
  eco,
  year = today().slice(0, 4),
  page = 0,
  all,
  bank,
  pending,
  preview,
  filter = "all",
  timer;
const pages = [
  "Resum",
  "El meu balanç",
  "Despeses",
  "Banc",
  "Balanços",
  "Membres",
  "Comissions",
  "Inventari",
];
const symbols = [
  "layout-dashboard",
  "wallet",
  "receipt-text",
  "landmark",
  "arrow-left-right",
  "users",
  "network",
  "package",
];
const status = { pending: "Pendent", ok: "Aprovat", rejected: "Rebutjat" };
const kinds = {
  expense: "Despesa",
  bizum: "Bizum",
  adjust: "Ajust",
  bank: "Banc",
  link: "Conciliació",
};
const logo =
  '<div class="brand"><img src="./logo.png" alt="Vaquetes del Guinardó"></div>';
const btn = (a, t, cls = "") =>
  '<button type="button" class="' +
  cls +
  '" data-a="' +
  a +
  '">' +
  t +
  "</button>";
const option = (id, t, sel = false) =>
  '<option value="' +
  esc(id) +
  '" ' +
  (sel ? "selected" : "") +
  ">" +
  esc(t) +
  "</option>";
const name = (id) => state.users.find((u) => u.id === id)?.name || "—";
const avatar = (u) =>
  '<b class="avatar">' +
  esc(
    u
      .split(" ")
      .map((s) => s[0])
      .join("")
      .slice(0, 2),
  ) +
  "</b>";
const bal = (id) => balance(state.entries, id);
const sum = (rows) => rows.reduce((a, e) => a + e.amount, 0);
const money = (n) =>
  '<strong class="' + (n < 0 ? "neg" : "pos") + '">' + signed(n) + "</strong>";
function toast(s) {
  $("#toast").textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").textContent = ""), 4500);
}
async function rpc(action, payload = {}) {
  const { data, error } = await db.rpc("vaquetes", { action, payload });
  if (error) throw error;
  return data;
}
async function load() {
  if (!db) state = JSON.parse(localStorage.getItem(key)) || demo();
  else state = await rpc("read");
  render();
}
function render() {
  if (!db) prepare(state);
  me = state.users.find((u) => u.id === state.me);
  eco = me.teams.includes("Economia");
  all = state.entries
    .filter((e) => e.date.startsWith(year))
    .sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
  bank = all.filter((e) => e.kind === "bank");
  pending = state.entries.filter(
    (e) => e.status === "pending" && (eco || e.person === me.id),
  );
  const years = [
    ...new Set([
      year,
      today().slice(0, 4),
      ...state.entries.map((e) => e.date.slice(0, 4)),
    ]),
  ]
    .sort()
    .reverse();
  const nav = pages
    .map((t, i) =>
      [3, 4].includes(i) && !eco
        ? ""
        : (i === 5 ? "<label>GRUP</label>" : "") +
          btn(
            "page:" + i,
            I(symbols[i]) +
              t +
              (i === 2 && pending.length
                ? "<em>" + pending.length + "</em>"
                : ""),
            page === i ? "active" : "",
          ),
    )
    .join("");
  app.innerHTML = `<aside>${logo}<label>ECONOMIA</label>${nav}<footer>${!db ? `<section><b>Mode de prova</b><p>Dades fictícies i locals. Evita introduir-hi dades reals.</p>${btn("reset", I("rotate-ccw") + "Reinicia la demo")}</section>` : ""}
 ${btn(db ? "logout" : "switch", avatar(me.name) + "<span>" + esc(me.name) + "<small>" + (me.admin ? "Administració" : eco ? "Economia" : "Membre") + "</small></span>" + I(db ? "log-out" : "chevron-down"), "profile")}</footer></aside>
 <main><header>${btn("menu", I("menu"), "mobile")}<span>${page >= 5 ? "Grup" : "Economia"}</span>${I("chevron-right")}<b>${pages[page]}</b><div class="grow"></div>${!db ? btn("switch", "Demo · Canvia de perfil", "demo") : btn("refresh", "Actualitza")}<select ${page >= 5 ? "hidden" : ""} id="year" aria-label="Exercici">${years.map((y) => option(y, y, y === year)).join("")}</select></header>
 <article><div class="title"><h1>${page ? pages[page] : "Resum econòmic"}</h1><div class="actions">${eco && [0, 3].includes(page) ? btn("import", I("upload") + "Importa extracte") : ""}${page === 7 ? (manages() ? btn("asset", I("plus") + "Nou element", "primary") : "") : page === 6 ? (me.admin ? btn("team", I("plus") + "Nova comissió", "primary") : "") : page === 5 ? (me.admin ? btn("invite", db ? "Autoritza correu" : "Nou membre", "primary") : "") : page === 4 ? btn("adjust", "Quota o ajust") + btn("bizum", "Registra Bizum", "primary") : page === 3 ? btn("bank", I("plus") + "Moviment", "primary") : btn("expense", I("plus") + "Nova despesa", "primary")}</div></div>
 ${[summary, personal, expenses, bankView, balances, members, teamsView, inventory][page]()}</article></main>`;
  $("#year").onchange = (e) => {
    year = e.target.value;
    render();
  };
  paint();
}
function summary() {
  if (!eco)
    return (
      personal() +
      "<section><h3>Les meves despeses recents " +
      btn("page:2", "Veure despeses", "link") +
      "</h3>" +
      table(
        all
          .filter((e) => e.kind === "expense" && e.person === me.id)
          .slice(0, 5),
      ) +
      "</section>"
    );
  let total = sum(
    state.entries.filter(
      (e) => e.kind === "bank" && e.date.slice(0, 4) <= year,
    ),
  );
  const flows = bank.filter((e) => e.category !== "Obertura");
  return (
    '<div class="cards">' +
    [
      ["Saldo bancari", total, "landmark"],
      ["Entrades", sum(flows.filter((e) => e.amount > 0)), "arrow-down-left"],
      ["Sortides", -sum(flows.filter((e) => e.amount < 0)), "arrow-up-right"],
    ]
      .map(
        ([t, n, i]) =>
          `<section><b class="icon">${I(i)}</b><span>${t}</span><h2>${eur(n)}</h2></section>`,
      )
      .join("") +
    '</div><div class="grid"><section><h3>Evolució del saldo <small>En euros</small></h3>' +
    chart(total - sum(bank)) +
    "</section><section><h3>Per revisar <em>" +
    pending.length +
    "</em></h3>" +
    pending
      .slice(0, 3)
      .map((e) =>
        btn(
          "detail:" + e.id,
          avatar(name(e.person)) +
            "<span>" +
            esc(e.title) +
            "<small>" +
            esc(name(e.person)) +
            "</small></span><b>" +
            eur(e.amount) +
            "</b>" +
            I("chevron-right"),
          "review",
        ),
      )
      .join("") +
    (pending.length ? "" : "<p>Tot al dia.</p>") +
    btn("pending", "Veure despeses " + I("chevron-right"), "link") +
    "</section></div><section><h3>Últims moviments " +
    btn("page:3", "Veure el banc " + I("chevron-right"), "link") +
    "</h3>" +
    table(bank.slice(0, 5)) +
    "</section>"
  );
}
function chart(open) {
  const pts = "Gen Feb Mar Abr Mai Jun Jul Ago Set Oct Nov Des"
    .split(" ")
    .map((m, i) => [
      m,
      (open += sum(bank.filter((e) => +e.date.slice(5, 7) === i + 1))),
    ]);
  const max = Math.max(0, ...pts.map((p) => p[1])),
    min = Math.min(0, ...pts.map((p) => p[1])),
    unit = max - min < 100000 ? 1000 : 10000,
    base = Math.floor(min / unit) * unit,
    step = Math.max(1, Math.ceil((max - base) / (4 * unit))) * unit;
  const xy = pts.map(([, n], i) => [
    56 + 43 * i,
    184 - (40 * (n - base)) / step,
  ]);
  return `<svg class="chart" viewBox="0 0 550 222">${[0, 1, 2, 3, 4].map((i) => '<path stroke="#e9ebef" stroke-dasharray="4 4" d="M53 ' + (184 - 40 * i) + 'h480"/><text x="0" y="' + (188 - 40 * i) + '">' + ((base + i * step) / 100).toLocaleString("ca-ES") + "</text>").join("")}<defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#11a878" stop-opacity=".24"/><stop offset="1" stop-color="#11a878" stop-opacity=".01"/></linearGradient></defs><path fill="url(#fade)" d="M${xy.join(" L")}V184H56Z"/><path fill="none" stroke="#087652" stroke-width="3" stroke-linejoin="round" d="M${xy.join(" L")}"/>${xy.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4" fill="white" stroke="#087652" stroke-width="2.5"><title>${eur(pts[i][1])}</title></circle><text y="211" x="${x}" text-anchor="middle">${pts[i][0]}</text>`).join("")}</svg>`;
}
function table(rows, personalId) {
  const isBank = rows[0]?.kind === "bank";
  let running = personalId ? bal(personalId) - sumDelta(personalId, year) : 0;
  function sumDelta(id, y) {
    return state.entries
      .filter((e) => e.date.slice(0, 4) > y)
      .reduce((a, e) => a + delta(e, id), 0);
  }
  let bankTotal = sum(
    state.entries.filter(
      (e) => e.kind === "bank" && e.date.slice(0, 4) <= year,
    ),
  );
  return rows.length
    ? `<div class="scroll"><table><thead><tr><th>Data</th><th>Concepte</th><th>${personalId ? "Tipus" : isBank ? "Categoria" : "Membre"}</th><th>${personalId ? "Saldo" : isBank ? "Assignació" : "Estat"}</th><th>Import</th>${isBank ? "<th>Saldo</th>" : ""}<th></th></tr></thead><tbody>${rows
        .map((e) => {
          const n = personalId ? delta(e, personalId) : e.amount;
          const link = state.entries.find((l) => l.ref === e.id);
          const tr = `<tr data-a="detail:${e.id}"><td>${day(e.date)}</td><td><button type="button" class="plain">${esc(e.title)}</button></td><td>${personalId ? kinds[e.kind] : isBank ? '<span class="tag">' + esc(e.category) + "</span>" : esc(name(e.person))}</td><td>${personalId ? eur(running) : isBank ? esc(link ? name(link.person) : "—") : '<span class="tag ' + e.status + '">' + status[e.status] + "</span>"}</td><td>${money(n)}</td>${isBank ? "<td>" + eur(bankTotal) + "</td>" : ""}<td>${I("chevron-right")}</td></tr>`;
          running -= n;
          bankTotal -= e.amount;
          return tr;
        })
        .join("")}</tbody></table></div>`
    : "<p>Cap moviment per mostrar.</p>";
}
function personal(id = me.id) {
  const n = bal(id);
  return (
    "<section><h3>" +
    esc(name(id)) +
    " · Saldo acumulat</h3><h2>" +
    money(n) +
    "</h2><p>" +
    (n < 0
      ? "Deus diners a Vaquetes. Si has fet un Bizum a un altre membre, comunica’l a Economia perquè el registri."
      : n
        ? "Vaquetes et deu diners."
        : "Estàs al dia.") +
    "</p></section><section><h3>Historial de " +
    year +
    "</h3>" +
    table(
      all.filter((e) => delta(e, id)),
      id,
    ) +
    "</section>"
  );
}
function expenses() {
  return (
    "<section><h3>Despeses " +
    year +
    '<select id="filter">' +
    [["all", "Totes"], ...Object.entries(status)]
      .map(([k, t]) => option(k, t, k === filter))
      .join("") +
    "</select></h3>" +
    table(
      all.filter(
        (e) =>
          e.kind === "expense" &&
          (eco || e.person === me.id) &&
          (filter === "all" || e.status === filter),
      ),
    ) +
    "</section>"
  );
}
function bankView() {
  return (
    "<section><h3>Extracte de " +
    year +
    '<input type="search" id="search" placeholder="Cerca moviments"></h3><p>Selecciona un moviment per assignar-lo al balanç d’un membre.</p>' +
    table(bank) +
    "</section>"
  );
}
function balances() {
  return (
    "<section><h3>Saldo acumulat de cada membre</h3><p>El signe positiu indica que Vaquetes deu diners al membre.</p>" +
    state.users
      .map((u) =>
        btn(
          "history:" + u.id,
          avatar(u.name) +
            "<span>" +
            esc(u.name) +
            "</span>" +
            money(bal(u.id)) +
            I("chevron-right"),
          "review",
        ),
      )
      .join("") +
    "</section>"
  );
}
function members() {
  return (
    "<section><h3>Comissions i membres</h3>" +
    state.users
      .map((u) =>
        btn(
          "member:" + u.id,
          avatar(u.name) +
            "<span>" +
            esc(u.name) +
            "<small>" +
            esc(u.teams.join(" · ") || "Sense comissió") +
            "</small></span>" +
            (u.admin ? "Administrador" : "Usuari") +
            I("chevron-right"),
          "review",
        ),
      )
      .join("") +
    "</section>"
  );
}
const field = (label, k, type = "text", v = "", extra = "") =>
  `<label>${label}<input required type="${type}" name="${k}" value="${esc(v)}" ${extra}></label>`;
function pick(k, label, users = state.users) {
  return (
    "<label>" +
    label +
    '<select required name="' +
    k +
    '"><option value="">Selecciona…</option>' +
    users
      .map((u) => option(u.id, u.name + " · " + signed(bal(u.id))))
      .join("") +
    "</select></label>"
  );
}
function show(title, html, submit, fn) {
  modal.innerHTML =
    "<h3>" +
    esc(title) +
    btn("close", I("x"), "plain") +
    "</h3><form>" +
    html +
    '<div role="alert"></div>' +
    (submit ? '<button class="primary">' + submit + "</button>" : "") +
    "</form>";
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  paint();
  $("dialog form").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target,
      b = e.submitter;
    if (b) b.disabled = true;
    try {
      await fn(Object.fromEntries(new FormData(form)));
    } catch (err) {
      $("dialog [role=alert]").textContent = err.message;
    } finally {
      if (b) b.disabled = false;
    }
  };
}
function entry(kind) {
  let html =
    field("Data", "date", "date", today()) +
    field(
      "Concepte",
      "title",
      "text",
      kind === "bizum" ? "Bizum" : "",
      'maxlength="180"',
    ) +
    field("Import (€)", "amount", "text", "", 'inputmode="decimal"');
  if (kind === "adjust" || kind === "bank")
    html += "<p>Utilitza el signe − per a quotes, càrrecs o sortides.</p>";
  if (kind === "adjust") html += pick("person", "Membre");
  if (kind === "bizum")
    html +=
      pick(
        "person",
        "Qui ha pagat",
        state.users.filter((u) => bal(u.id) < 0),
      ) +
      pick(
        "dest",
        "Qui ha cobrat",
        state.users.filter((u) => bal(u.id) > 0),
      ) +
      "<p>Registra només pagaments ja efectuats. No es mouen diners des de l’aplicació.</p>";
  if (["expense", "bank"].includes(kind))
    html +=
      field(
        "Categoria",
        "category",
        "text",
        "Material",
        'list="cats" maxlength="60"',
      ) +
      '<datalist id="cats">' +
      [
        "Material",
        "Transport",
        "Dietes",
        "Bolos",
        "Quotes",
        "Local",
        "Obertura",
        "Altres",
      ]
        .map((c) => option(c, c))
        .join("") +
      "</datalist>";
  show(
    {
      adjust: "Quota o ajust individual",
      expense: "Nova despesa",
      bank: "Moviment bancari",
      bizum: "Registra un Bizum",
    }[kind],
    html,
    kind === "expense" ? "Envia a Economia" : "Desa",
    async (p) => {
      p.amount = cents(p.amount);
      if (!p.amount || (["expense", "bizum"].includes(kind) && p.amount < 0))
        throw Error("Revisa l’import.");
      if (kind === "bizum")
        checkTransfer(state.entries, p.person, p.dest, p.amount);
      if (kind === "expense") p.person = me.id;
      await save("add", { ...p, kind });
    },
  );
}
function detail(e) {
  const link = state.entries.find((l) => l.ref === e.id),
    source = state.entries.find((l) => l.id === e.ref);
  let html =
    "<h2>" +
    money(e.amount) +
    "</h2><p>" +
    esc(e.title) +
    " · " +
    day(e.date) +
    "</p>";
  for (const [t, v] of [
    ["Categoria", e.category],
    ["Membre", e.person && name(e.person)],
    ["Destí", e.dest && name(e.dest)],
    ["Registrat per", name(e.actor)],
    ["Registre", new Date(e.at).toLocaleString("ca-ES")],
    ["Estat", e.kind === "expense" && status[e.status]],
    [
      "Revisió",
      e.reviewer &&
        name(e.reviewer) + " · " + new Date(e.reviewed).toLocaleString("ca-ES"),
    ],
    ["Assignat a", link && name(link.person)],
    ["Referència", e.id],
    ["Moviment bancari", e.ref],
  ])
    if (v) html += "<p>" + t + " · <b>" + esc(v) + "</b></p>";
  if (source) html += btn("detail:" + source.id, "Veure moviment");
  if (eco && e.kind === "bank" && !link)
    return show(
      "Moviment bancari",
      html +
        pick("person", "Assigna l’import complet a") +
        "<p>La persona rebrà un abonament si és una entrada o un càrrec si és una sortida.</p>",
      "Confirma l’assignació",
      (p) => save("link", { ...p, id: e.id }),
    );
  if (eco && e.status === "pending")
    html +=
      e.person === me.id
        ? "<p>Ho ha de revisar un altre membre d’Economia.</p>"
        : '<div class="actions">' +
          btn("reject:" + e.id, "Rebutja") +
          btn("approve:" + e.id, "Aprova", "primary") +
          "</div>";
  show(kinds[e.kind], html);
}
async function save(action, p) {
  if (db) await rpc(action, p);
  else {
    let s = JSON.parse(localStorage.getItem(key)) || demo();
    changeGroup(prepare(s), action, p);
    const get = (id) => s.entries.find((e) => e.id === id);
    const add = (row) =>
      s.entries.push({
        ...row,
        id: crypto.randomUUID(),
        actor: me.id,
        at: new Date().toISOString(),
        status: row.kind === "expense" ? "pending" : "ok",
      });
    if (action === "add") {
      if (p.kind === "bizum")
        checkTransfer(s.entries, p.person, p.dest, p.amount);
      add(p);
    }
    if (action === "import") p.rows.forEach(add);
    if (action === "link") {
      const e = get(p.id);
      if (s.entries.some((l) => l.ref === p.id)) throw Error("Ja assignat");
      add({
        kind: "link",
        date: e.date,
        title: e.title,
        amount: e.amount,
        person: p.person,
        ref: e.id,
      });
    }
    if (action === "review") {
      const e = get(p.id);
      if (e.status !== "pending" || e.person === me.id)
        throw Error("No es pot revisar");
      Object.assign(e, {
        status: p.status,
        reviewer: me.id,
        reviewed: new Date().toISOString(),
      });
    }
    if (action === "member")
      Object.assign(
        s.users.find((u) => u.id === p.id),
        p,
      );
    localStorage.setItem(key, JSON.stringify(s));
  }
  year = (p.date || p.rows?.[0]?.date || year).slice(0, 4);
  modal.close();
  await load();
  toast("Canvis desats");
}
async function inspectFile() {
  const file = $("[name=file]").files[0];
  if (file.size > 5e6) throw Error("Màxim 5 MB.");
  const x = await import("@e965/xlsx");
  const book = x.read(await file.arrayBuffer(), {
    type: "array",
    raw: true,
    codepage: 65001,
    sheetRows: 1100,
  });
  const ws = book.Sheets[book.SheetNames[0]];
  if (ws["!fullref"] && x.utils.decode_range(ws["!fullref"]).e.r >= 1100)
    throw Error("Divideix el fitxer en blocs de 1.000 moviments.");
  preview = parseRows(x.utils.sheet_to_json(ws, { header: 1, defval: "" }));
  const sig = (e) => JSON.stringify([e.date, e.title, e.amount]);
  const seen = new Set(state.entries.filter((e) => e.kind === "bank").map(sig));
  show(
    "Revisa l’extracte",
    "<p>Primer full · " +
      preview.length +
      ' moviments. Els possibles duplicats queden desmarcats.</p><div class="preview">' +
      preview
        .map((e, i) => {
          let dup = seen.has(sig(e));
          seen.add(sig(e));
          return (
            '<label><input type="checkbox" name="' +
            i +
            '" ' +
            (dup ? "" : "checked") +
            ">" +
            day(e.date) +
            " · " +
            esc(e.title) +
            " " +
            money(e.amount) +
            '<input type="text" aria-label="Categoria" maxlength="60" data-cat="' +
            i +
            '" value="' +
            esc(e.category) +
            '">' +
            (dup ? " · Possible duplicat" : "") +
            "</label>"
          );
        })
        .join("") +
      "</div>",
    "Importa la selecció",
    (p) => {
      const rows = Object.keys(p).map((i) => ({
        ...preview[i],
        category: $('[data-cat="' + i + '"]').value.trim() || "Altres",
      }));
      if (!rows.length) throw Error("Selecciona moviments.");
      return save("import", { rows });
    },
  );
}
function member(u) {
  const mail =
    eco || me.admin ? btn("mail:" + u.id, I("mail") + "Envia un avís") : "";
  if (!me.admin)
    return show(u.name, "<p>" + esc(u.teams.join(", ")) + "</p>" + mail);
  show(
    u.name,
    field("Nom", "name", "text", u.name, 'maxlength="80"') +
      checks(
        state.teams.map((t) => [t, t]),
        u.teams,
      ) +
      '<p>«Economia» dona accés als comptes i a les aprovacions.</p><label><input name="admin" type="checkbox" ' +
      (u.admin ? "checked" : "") +
      "> Administrador</label>" +
      mail,
    "Desa",
    (p) => {
      if (u.id === me.id && !p.admin) throw Error("No et pots retirar el rol.");
      return save("member", {
        id: u.id,
        name: p.name,
        teams: state.teams.filter((t, i) => p["check" + i]),
        admin: !!p.admin,
      });
    },
  );
}
document.onchange = (e) => {
  if (e.target.id === "filter") {
    filter = e.target.value;
    render();
  }
};
document.oninput = (e) => {
  if (e.target.id === "search")
    document
      .querySelectorAll("tbody tr")
      .forEach(
        (r) =>
          (r.hidden = !r.textContent
            .toLowerCase()
            .includes(e.target.value.toLowerCase())),
      );
};
document.onclick = async (ev) => {
  const b = ev.target.closest("[data-a]");
  if (!b || b.disabled) return;
  const [a, id] = b.dataset.a.split(":");
  b.disabled = true;
  try {
    if (a === "team") editTeam(id);
    if (a === "asset") editAsset(id);
    if (a === "notify") notifyGroup(id);
    if (a === "menu") $("aside").classList.toggle("open");
    if (a === "close") modal.close();
    if (a === "page" || a === "pending") {
      page = a === "pending" ? 2 : +id;
      filter = a === "pending" ? "pending" : "all";
      if (a === "pending" && pending.length) year = pending[0].date.slice(0, 4);
      render();
    }
    if (a === "switch" && !db)
      show(
        "Prova un perfil",
        state.users
          .map((u) =>
            btn(
              "as:" + u.id,
              avatar(u.name) +
                "<span>" +
                esc(u.name) +
                "<small>" +
                esc(u.teams.join(", ")) +
                (u.admin ? " · Admin" : "") +
                "</small></span>",
              "review",
            ),
          )
          .join(""),
      );
    if (a === "as" && !db) {
      state.me = id;
      localStorage.setItem(key, JSON.stringify(state));
      modal.close();
      page = 0;
      render();
    }
    if (a === "reset")
      show(
        "Reinicia la demo",
        "<p>Es perdran els canvis locals de prova.</p>",
        "Reinicia",
        () => {
          localStorage.removeItem(key);
          location.reload();
        },
      );
    if (a === "import")
      show(
        "Importa extracte",
        "<p>Excel o CSV · Primer full. Calen data, concepte i import amb signe, o columnes IN i OUT. Categoria opcional.</p>" +
          field(
            "Fitxer bancari",
            "file",
            "file",
            "",
            'accept=".xlsx,.xls,.csv"',
          ),
        "Previsualitza",
        inspectFile,
      );
    if (["expense", "bank", "adjust", "bizum"].includes(a)) entry(a);
    if (a === "detail") detail(state.entries.find((e) => e.id === id));
    if (a === "history") show("Balanç individual", personal(id));
    if (["approve", "reject"].includes(a))
      await save("review", { id, status: a === "approve" ? "ok" : "rejected" });
    if (a === "member") member(state.users.find((u) => u.id === id));
    if (a === "invite")
      show(
        db ? "Autoritza el registre" : "Nou membre de prova",
        (db ? field("Correu electrònic", "email", "email") : "") +
          field("Nom", "name"),
        db ? "Autoritza" : "Crea",
        (p) => save("invite", p),
      );
    if (a === "mail")
      show(
        "Avís per a " + name(id),
        field("Assumpte", "subject") +
          '<label>Missatge<textarea required name="message"></textarea></label>',
        db ? "Envia" : "Simula l’enviament",
        async (p) => {
          if (db) {
            const { error } = await db.functions.invoke("notify", {
              body: { ...p, id },
            });
            if (error) throw error;
          }
          modal.close();
          toast(
            db
              ? "Correu enviat"
              : "Simulació local. No s’ha enviat cap correu.",
          );
        },
      );
    if (a === "logout") {
      await db.auth.signOut();
      location.reload();
    }
    if (a === "refresh") {
      page = 0;
      await load();
    }
    if (a === "recover")
      show(
        "Recupera la contrasenya",
        field("Correu", "email", "email"),
        "Demana un enllaç",
        async ({ email }) => {
          const { error } = await db.auth.resetPasswordForEmail(email, {
            redirectTo: location.origin + location.pathname + "?recover=1",
          });
          if (error) throw error;
          modal.close();
          toast("Si tens compte, rebràs un enllaç al correu.");
        },
      );
    if (a === "signup") login(true);
    if (a === "signin") login(false);
  } catch (e) {
    toast(e.message);
    if (modal.open && $("dialog [role=alert]"))
      $("dialog [role=alert]").textContent = e.message;
  } finally {
    b.disabled = false;
  }
};
function login(register = false) {
  app.innerHTML =
    '<div class="login">' +
    logo +
    "<section><form>" +
    field("Correu", "email", "email") +
    field("Contrasenya", "password", "password", "", 'minlength="10"') +
    '<button class="primary">' +
    (register ? "Crea el compte" : "Entra") +
    "</button></form>" +
    btn(
      register ? "signin" : "signup",
      register ? "Torna a l’accés" : "Registra’t amb un correu autoritzat",
      "link",
    ) +
    (register
      ? ""
      : "<br>" + btn("recover", "He oblidat la contrasenya", "link")) +
    "</section></div>";
  paint();
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const p = Object.fromEntries(new FormData(e.target));
    const { error, data } = register
      ? await db.auth.signUp(p)
      : await db.auth.signInWithPassword(p);
    if (error) return toast(error.message);
    if (data.session) location.reload();
    else toast("Confirma el correu per iniciar sessió.");
  };
}
async function start() {
  if (url || pub) {
    if (!url || !pub) throw Error("Configuració de Supabase incompleta.");
    const { createClient } = await import("@supabase/supabase-js");
    const recovering =
      new URLSearchParams(location.search).has("recover") ||
      location.hash.includes("type=recovery");
    db = createClient(url, pub);
    if (!(await db.auth.getSession()).data.session) return login();
    if (recovering) {
      app.innerHTML =
        '<div class="login">' +
        logo +
        "<section><form>" +
        field("Nova contrasenya", "password", "password", "", "minlength=10") +
        '<button class="primary">Desa la contrasenya</button></form></section></div>';
      $("form").onsubmit = async (e) => {
        e.preventDefault();
        const { error } = await db.auth.updateUser({
          password: e.target.elements.password.value,
        });
        if (error) return toast(error.message);
        location.replace(location.pathname);
      };
      return;
    }
  }
  await load();
}
const states = ["Disponible", "En préstec", "En reparació", "De baixa"];
const types = ["Instrument", "Material"];
const manages = () => me.admin || me.teams.includes("Material");
const people = (t) => state.users.filter((u) => u.teams.includes(t));
function prepare(s) {
  s.teams ??= [
    ...new Set(["Economia", "Material", ...s.users.flatMap((u) => u.teams)]),
  ];
  s.assets ??= [
    "Surdo 20″",
    "Caixa 14″",
    "Repinique",
    "Timbal",
    "Bossa de baquetes",
    "Peu de plat",
    "Carro de transport",
  ].map((title, i) => ({
    title,
    id: String(i),
    code: (i < 4 ? "INS" : "MAT") + "-00" + (i + 1),
    type: types[+(i >= 4)],
    place: "Local d’assaig",
    status: states[[0, 1, 1, 0, 0, 2, 0][i]],
    holder: [1, 2].includes(i) ? String(i + 1) : null,
    notes: "",
    version: 1,
    history: [],
  }));
  return s;
}
function changeGroup(s, action, p) {
  if (action === "invite")
    s.users.push({
      id: crypto.randomUUID(),
      name: p.name,
      teams: [],
      admin: false,
    });
  if (action === "team") {
    if (!s.teams.includes(p.team)) s.teams.push(p.team);
    for (const u of s.users)
      u.teams = [
        ...u.teams.filter((t) => t !== p.team),
        ...(p.ids.includes(u.id) ? [p.team] : []),
      ];
  }
  if (action === "asset") {
    const prev = s.assets.find((x) => x.id === p.id);
    if (prev && prev.version !== p.version)
      throw Error("La fitxa ha canviat. Actualitza la pàgina.");
    const next = {
      ...p,
      id: p.id || crypto.randomUUID(),
      version: p.version + 1,
    };
    s.assets = [
      {
        ...next,
        history: [
          { ...next, actor: me.id, at: new Date().toISOString() },
          ...(prev?.history || []),
        ],
      },
      ...s.assets.filter((x) => x !== prev),
    ];
  }
}
function checks(list, selected) {
  return (
    '<div class="checks">' +
    list
      .map(
        ([id, label], i) =>
          '<label><input type="checkbox" name="check' +
          i +
          '" ' +
          (selected.includes(id) ? "checked" : "") +
          ">" +
          esc(label) +
          "</label>",
      )
      .join("") +
    "</div>"
  );
}
function teamsView() {
  return (
    '<div class="groups">' +
    state.teams
      .map((t, i) => {
        const users = people(t);
        return (
          "<section><h3>" +
          esc(t) +
          "<em>" +
          users.length +
          '</em></h3><div class="roster">' +
          (users
            .map((u) =>
              btn("member:" + u.id, avatar(u.name) + esc(u.name), "review"),
            )
            .join("") || "<p>Sense integrants</p>") +
          '</div><div class="actions">' +
          (me.admin ? btn("team:" + i, "Edita integrants") : "") +
          ((eco || me.admin) && users.length
            ? btn("notify:" + i, I("mail") + "Avís", "link")
            : "") +
          "</div></section>"
        );
      })
      .join("") +
    "</div>"
  );
}
function editTeam(id) {
  const t = state.teams[id];
  show(
    t || "Nova comissió",
    (t ? "" : field("Nom", "team", "text", "", 'maxlength="50"')) +
      "<p>Selecciona els integrants. Economia dona accés als comptes i Material permet editar l’inventari.</p>" +
      checks(
        state.users.map((u) => [u.id, u.name]),
        people(t).map((u) => u.id),
      ),
    "Desa",
    (p) => {
      const team = t || p.team.trim();
      if (
        !team ||
        (!t && state.teams.some((s) => s.toLowerCase() === team.toLowerCase()))
      )
        throw Error("Nom buit o repetit.");
      return save("team", {
        team,
        create: !t,
        ids: state.users.filter((u, i) => p["check" + i]).map((u) => u.id),
      });
    },
  );
}
function notifyGroup(id) {
  const team = state.teams[id],
    users = people(team);
  show(
    "Avís · " + team,
    "<p>" +
      users.length +
      " destinataris · " +
      users.map((u) => esc(u.name)).join(", ") +
      "</p>" +
      field("Assumpte", "subject", "text", "", 'maxlength="160"') +
      '<label>Missatge<textarea required maxlength="8000" name="message"></textarea></label>',
    db ? "Envia a la comissió" : "Simula l’enviament",
    async (p) => {
      if (db) {
        const { error } = await db.functions.invoke("notify", {
          body: { ...p, ids: users.map((u) => u.id) },
        });
        if (error) throw error;
      }
      modal.close();
      toast(
        db
          ? "Avisos enviats"
          : "Simulació per a " +
              users.length +
              " membres. No s’ha enviat cap correu.",
      );
    },
  );
}
function inventory() {
  const count = (t) => state.assets.filter((x) => x.status === t).length;
  return (
    '<div class="stats">' +
    states
      .map(
        (t) =>
          "<section><small>" +
          t +
          "</small><h2>" +
          count(t) +
          "</h2></section>",
      )
      .join("") +
    '</div><section><div class="tools"><input type="search" id="findAsset" placeholder="Codi, nom o membre" aria-label="Cerca"><select id="assetType" aria-label="Tipus">' +
    option("", "Tots els tipus") +
    types.map((t) => option(t, t)).join("") +
    '</select><select id="assetStatus" aria-label="Estat">' +
    option("", "Tots els estats") +
    states.map((t) => option(t, t)).join("") +
    '</select></div><div id="stock">' +
    stock(true) +
    "</div></section>"
  );
}
function stock(reset = false) {
  const list = state.assets.filter(
    (x) =>
      (reset || !$("#assetType")?.value || x.type === $("#assetType").value) &&
      (reset ||
        !$("#assetStatus")?.value ||
        x.status === $("#assetStatus").value) &&
      [x.code, x.title, x.place, name(x.holder)]
        .join(" ")
        .toLowerCase()
        .includes(reset ? "" : $("#findAsset")?.value.toLowerCase() || ""),
  );
  return (
    list
      .map((x) =>
        btn(
          "asset:" + x.id,
          '<b class="avatar">' +
            I(x.type === types[0] ? "drum" : "package") +
            "</b><span>" +
            esc(x.title) +
            "<small>" +
            esc(x.code) +
            " · " +
            esc(x.type) +
            "</small></span><span>" +
            esc(x.holder ? name(x.holder) : x.place) +
            '</span><b class="tag ' +
            ["ok", "", "pending", "rejected"][states.indexOf(x.status)] +
            '">' +
            x.status +
            "</b>" +
            I("chevron-right"),
          "review asset",
        ),
      )
      .join("") || "<p>Cap element per mostrar.</p>"
  );
}
function editAsset(id) {
  const x = state.assets.find((a) => a.id === id) || {
    version: 0,
    history: [],
    status: states[0],
  };
  const hist =
    "<details><summary>Historial de canvis (" +
    x.history.length +
    ")</summary>" +
    x.history
      .map(
        (h) =>
          "<p>" +
          new Date(h.at).toLocaleString("ca-ES") +
          " · " +
          esc(name(h.actor)) +
          "<br>" +
          [
            h.code,
            h.title,
            h.status,
            h.holder && name(h.holder),
            h.place,
            h.notes,
          ]
            .filter(Boolean)
            .map(esc)
            .join(" · ") +
          "</p>",
      )
      .join("") +
    "</details>";
  if (!manages())
    return show(
      x.title,
      "<p>" +
        [x.code, x.type, x.status, x.holder && name(x.holder), x.place, x.notes]
          .filter(Boolean)
          .map(esc)
          .join(" · ") +
        "</p>" +
        hist,
    );
  const select = (k, t, items) =>
    "<label>" +
    t +
    '<select name="' +
    k +
    '">' +
    items.map((v) => option(v, v, x[k] === v)).join("") +
    "</select></label>";
  show(
    x.title || "Nou element",
    field("Codi únic", "code", "text", x.code, 'maxlength="40"') +
      field("Nom", "title", "text", x.title, 'maxlength="100"') +
      select("type", "Tipus", types) +
      select("status", "Estat", states) +
      '<label id="borrower">En préstec a<select name="holder">' +
      option("", "Selecciona un membre") +
      state.users.map((u) => option(u.id, u.name, u.id === x.holder)).join("") +
      "</select></label>" +
      field(
        "Ubicació habitual",
        "place",
        "text",
        x.place || "Local d’assaig",
        'maxlength="100"',
      ) +
      '<label>Observacions<textarea maxlength="600" name="notes">' +
      esc(x.notes) +
      "</textarea></label>" +
      hist,
    "Desa",
    (p) => {
      p.code = p.code.trim().toUpperCase();
      if (
        !p.code ||
        !p.title.trim() ||
        !p.place.trim() ||
        state.assets.some((a) => a.id !== id && a.code === p.code)
      )
        throw Error("Revisa els camps i el codi únic.");
      if (p.status !== states[1]) p.holder = null;
      else if (!p.holder) throw Error("Selecciona qui té el material.");
      return save("asset", { ...p, id: x.id, version: x.version });
    },
  );
  const selectStatus = $("[name=status]");
  const sync = () => ($("#borrower").hidden = selectStatus.value !== states[1]);
  selectStatus.onchange = sync;
  sync();
}
document.addEventListener("input", (e) => {
  if (["assetType", "assetStatus", "findAsset"].includes(e.target.id)) {
    $("#stock").innerHTML = stock();
    paint();
  }
});

start().catch((e) => {
  app.innerHTML =
    "<section>" + esc(e.message) + btn("logout", "Surt") + "</section>";
});
