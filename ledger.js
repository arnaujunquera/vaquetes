export function cents(raw) {
  if (
    typeof raw === "number" &&
    Math.abs(raw * 100 - Math.round(raw * 100)) < 1e-6
  )
    raw = raw.toFixed(2);
  let s = String(raw).replace(/[\s€]/g, "").replace(/−/g, "-");
  if (/^[+-]?\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replaceAll(".", "");
  s = s.replace(",", ".");
  if (!/^[+-]?\d+(\.\d{1,2})?$/.test(s) || Math.abs(+s) > 99999999)
    throw Error("Import incorrecte: " + raw);
  return Math.round(+s * 100);
}
export function delta(e, id) {
  if (e.status !== "ok" || e.kind === "bank") return 0;
  return e.person === id ? e.amount : e.dest === id ? -e.amount : 0;
}
export const balance = (entries, id) =>
  entries.reduce((a, e) => a + delta(e, id), 0);
export function checkTransfer(entries, p, d, a) {
  if (
    !p ||
    !d ||
    p === d ||
    a <= 0 ||
    a > Math.min(-balance(entries, p), balance(entries, d))
  )
    throw Error(
      "El Bizum supera el deute de qui paga o el saldo a favor de qui cobra.",
    );
}
export function demo() {
  const users = [
    "Laia Serra",
    "Pol Vidal",
    "Nora Rius",
    "Biel Font",
    "Ona Bosch",
    "Pau Prat",
  ].map((name, i) => ({
    name,
    id: String(i + 1),
    admin: !i,
    teams: [
      [
        "Economia",
        "Comunicació",
        "Economia",
        "Material",
        "Actuacions",
        "Material",
      ][i],
    ],
  }));
  const entries = [];
  function add(
    kind,
    date,
    title,
    amount,
    person = null,
    category = "",
    status = "ok",
    dest = null,
  ) {
    entries.push({
      kind,
      date: "2026-" + date,
      title,
      amount,
      person,
      category,
      status,
      dest,
      id: String(entries.length + 1),
      actor: kind === "expense" ? person : "1",
      at: "2026-" + date + "T12:00Z",
    });
  }
  add("bank", "01-01", "Saldo inicial", 232000, null, "Obertura");
  [380, 610, -320, 760, 260, -410, 890, 420, -270, 640, 380, 320].forEach(
    (n, i) => {
      let m = String(i + 1).padStart(2, "0");
      add("bank", m + "-04", "Lloguer del local", -45000, null, "Local");
      add(
        "bank",
        m + "-10",
        "Actuació · " +
          [
            "Sant Antoni",
            "Carnestoltes",
            "Cercavila de primavera",
            "Sant Jordi",
            "Festa Major",
            "Revetlla",
            "Festa del barri",
            "Gràcia",
            "La Mercè",
            "Correfoc",
            "Castanyada",
            "Fira de Nadal",
          ][i],
        (450 + n) * 100,
        null,
        "Bolos",
      );
    },
  );
  add("bank", "12-14", "Compra de baquetes", -8650, null, "Material");
  add("bank", "12-16", "Quotes de desembre", 15000, null, "Quotes");
  add("bank", "12-18", "Cercavila del Guinardó", 47500, null, "Bolos");
  users.forEach((u) => add("adjust", "01-02", "Quota anual", -5000, u.id));
  add("expense", "10-01", "Reparació de timbals", 12450, "1", "Material", "ok");
  add(
    "expense",
    "11-01",
    "Transport de material",
    8200,
    "3",
    "Transport",
    "ok",
  );
  add("bizum", "11-10", "Bizum", 1500, "2", "", "ok", "1");
  add("expense", "12-18", "Pells de surdo", 6850, "2", "Material", "pending");
  add(
    "expense",
    "12-17",
    "Benzina de la furgoneta",
    3420,
    "4",
    "Transport",
    "pending",
  );
  add(
    "expense",
    "12-15",
    "Aigua per a la cercavila",
    1275,
    "5",
    "Dietes",
    "pending",
  );
  return { users, entries, me: "1" };
}
const normalized = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
export function parseRows(rows) {
  const patterns = [
    /^(data|fecha|date)/,
    /^(concept|descrip|detalle|movim|text|operaci)/,
    /^(import|cantidad|amount|eur)/,
    /^(in$|abono|haber|entrada|ingr|credit)/,
    /^(out$|cargo|debe|sortid|salida|debit)/,
    /^categ/,
  ];
  let cols;
  const start = rows.findIndex((r) => {
    cols = patterns.map((p) => r.findIndex((c) => p.test(normalized(c))));
    return (
      cols[0] >= 0 &&
      cols[1] >= 0 &&
      (cols[2] >= 0 || (cols[3] >= 0 && cols[4] >= 0))
    );
  });
  if (start < 0)
    throw Error("Calen columnes Data, Concepte i Import o bé IN i OUT.");
  const result = [];
  rows.slice(start + 1).forEach((r, i) => {
    if (!r.some((v) => String(v ?? "").trim())) return;
    try {
      let [d, t, a, inc, out, c] = cols.map((k) => r[k]);
      let date =
        typeof d === "number"
          ? new Date((Math.floor(d) - 25569) * 86400000)
              .toISOString()
              .slice(0, 10)
          : String(d).trim().split(/[ T]/)[0];
      let parts = date.split(/[-/.]/);
      if (parts[0].length !== 4) parts.reverse();
      date = parts.map((x) => x.padStart(2, "0")).join("-");
      if (
        !/^\d{4}-\d\d-\d\d$/.test(date) ||
        new Date(date).toISOString().slice(0, 10) !== date ||
        !String(t ?? "").trim()
      )
        throw Error("Data o concepte incorrecte");
      const amount =
        cols[2] >= 0 ? cents(a) : cents(inc || 0) - Math.abs(cents(out || 0));
      if (!amount) throw Error("Import zero");
      result.push({
        date,
        title: String(t).trim(),
        amount,
        category: String(c || "Altres"),
        kind: "bank",
      });
    } catch (e) {
      throw Error("Fila " + (start + i + 2) + " · " + e.message);
    }
  });
  if (!result.length || result.length > 1000)
    throw Error("Selecciona entre 1 i 1.000 moviments.");
  return result;
}
