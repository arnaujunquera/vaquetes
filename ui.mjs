import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import * as x from "@e965/xlsx";
const server = createServer(async (req, res) => {
  const path = req.url === "/" ? "/index.html" : req.url;
  if (!/^\/(index.html|logo.png|assets\/[\w.-]+)$/.test(path))
    return res.writeHead(404).end();
  res.setHeader(
    "content-type",
    path.endsWith(".png")
      ? "image/png"
      : path.endsWith(".js")
        ? "text/javascript"
        : path.endsWith("css")
          ? "text/css"
          : "text/html",
  );
  res.end(await readFile("docs" + path));
}).listen(0, "127.0.0.1");
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({ viewport: { width: 1360, height: 910 } });
  p.setDefaultTimeout(3000);
  p.on("pageerror", console.error);
  await p.goto(process.argv[2] || "http://127.0.0.1:" + server.address().port);
  const click = (a) =>
    p
      .locator('[data-a="' + a + '"]')
      .first()
      .click();
  const fill = (k, v) => p.locator('[name="' + k + '"]').fill(v);
  const submit = () => p.locator("dialog form .primary").click();
  await p.waitForSelector("h1");
  await p.screenshot({ path: "../../work/dashboard.png" });
  await p.locator(".grid .review").first().click();
  await submit();
  await click("switch");
  await click("as:2");
  assert.equal(await p.locator('[data-a="page:3"]').count(), 0);
  await click("expense");
  await fill("title", "Test");
  await fill("amount", "14,05");
  await submit();
  await click("switch");
  await click("as:1");
  await click("page:4");
  await click("bizum");
  await p.selectOption("[name=person]", "4");
  await p.selectOption("[name=dest]", "1");
  await fill("amount", "5");
  await submit();
  await click("page:3");
  const book = x.utils.book_new();
  x.utils.book_append_sheet(
    book,
    x.utils.aoa_to_sheet([
      ["Data", "Concepte", "Import"],
      ["01/12/2026", "Prova importació", "-12,30"],
    ]),
  );
  const buffer = x.write(book, { type: "buffer", bookType: "xlsx" });
  for (let i = 0; i < 2; i++) {
    await click("import");
    await p.setInputFiles("[name=file]", {
      name: "test.xlsx",
      mimeType: "application/octet-stream",
      buffer,
    });
    await submit();
    await p.waitForSelector(".preview");
    assert.equal(await p.isChecked(".preview input"), !i);
    if (!i) await submit();
    else await click("close");
  }
  await p.getByText("Prova importació", { exact: true }).click();
  await p.selectOption("[name=person]", "4");
  await submit();

  await click("page:6");
  await click("team");
  await fill("team", "Festes");
  await p.check("[name=check1]");
  await submit();
  await p.getByText("Festes", { exact: false }).first().waitFor();
  await p.locator(".groups section").last().getByText("Avís").click();
  await fill("subject", "Assaig");
  await fill("message", "Prova");
  await submit();
  await click("page:7");
  await click("asset");
  await fill("code", "TST");
  await fill("title", "Prova instrument");
  await p.selectOption("[name=status]", "En préstec");
  await p.selectOption("[name=holder]", "2");
  await submit();
  await p.getByText("Prova instrument", { exact: false }).first().click();
  await p.selectOption("[name=status]", "Disponible");
  await submit();
  await p.reload();
  await click("page:7");
  await p.fill("#findAsset", "TST");
  assert.equal(await p.locator(".asset").count(), 1);
  await p.locator(".asset").click();
  assert((await p.locator("summary").textContent()).includes("(2)"));
  await click("close");
  await click("switch");
  await click("as:2");
  await click("page:7");
  assert.equal(await p.locator("[data-a=asset]").count(), 0);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "../../work/mobile.png" });
  assert(await p.evaluate(() => document.body.scrollWidth <= 390));
  await click("menu");
  await click("page:0");
  assert(await p.evaluate(() => document.body.scrollWidth <= 390));
  console.log("UI OK");
} finally {
  await browser.close();
  server.close();
}
