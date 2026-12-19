import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import * as x from "@e965/xlsx";
const server = createServer(async (req, res) => {
  const path = req.url === "/" ? "/index.html" : req.url;
  if (!/^\/(index.html|assets\/[\w.-]+)$/.test(path))
    return res.writeHead(404).end();
  res.setHeader(
    "content-type",
    path.endsWith(".js")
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
  await p.setViewportSize({ width: 390, height: 844 });
  await click("menu");
  await click("page:0");
  assert(await p.evaluate(() => document.body.scrollWidth <= 390));
  console.log("UI OK");
} finally {
  await browser.close();
  server.close();
}
