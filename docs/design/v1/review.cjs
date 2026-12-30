const { chromium } = require("playwright"),
  fs = require("fs");
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage(),
    dir = __dirname + "/",
    url = require("node:url").pathToFileURL(dir).href;
  const assert = require("node:assert/strict");
  const target = fs.mkdtempSync(require("node:os").tmpdir() + "/memory-v1-");
  console.log("Rendered proofs:", target);
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("requestfailed", (r) => errs.push(r.url()));
  const snap = async (name, selector = "main") => {
    await p.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((x) => x.decode()));
    });
    await p
      .locator(selector)
      .screenshot({
        path: target + "/" + name + ".png",
        animations: "disabled",
      });
  };
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(url + "index.html");
  await snap("timeline");

  await p.evaluate(() => change(1));
  await snap("capture");
  await p.evaluate(() => change(0));
  await p.click("#go");
  await p.evaluate(() => {
    clearInterval(tick);
    document.getElementById("clock").textContent = "00:18";
  });
  await snap("voice");

  await p.getByLabel("取消").click();
  await p.click(".dock button");
  await snap("attach");
  await p.click(".modal .entry");
  await p.fill("textarea", "今天绕了远路，走到了桥的另一边。");
  await snap("writing");
  await p.getByLabel("移除附件 1").click();
  assert.equal(await p.locator(".tray").count(), 0);
  assert.equal(
    await p.inputValue("textarea"),
    "今天绕了远路，走到了桥的另一边。",
  );
  await p.click(".dock button");
  await p.click(".modal .entry");
  await p.click("#extraMic");
  await p.getByLabel("结束并保存").click();
  assert.equal(await p.locator("#view .entry").count(), 5);
  assert.equal(await p.locator("#view .entry").first().locator(".audio").count(), 1);
  assert.equal(
    await p.locator("#view .entry").first().locator('svg[width="82"]').count(),
    1,
  );
  await p.reload();
  await p.click("#folder");
  await snap("files");
  await p.click(".modal .entry");
  await p.click(".x");
  await p.setViewportSize({ width: 1280, height: 900 });
  await snap("desktop");
  for (const width of [320, 375, 430, 768, 1280]) {
    await p.setViewportSize({ width, height: 740 });
    for (const v of [0, 1]) {
      await p.evaluate((v) => change(v), v);
      if (
        await p.evaluate(
          () =>
            document.body.scrollWidth > innerWidth ||
            document.querySelector("#view").scrollWidth > innerWidth,
        )
      )
        errs.push("overflow " + width);
    }
  }
  const brand = fs.readFileSync(dir + "assets/app-icon.svg", "utf8");
  await p.setViewportSize({ width: 1024, height: 1024 });
  await p.setContent('<body style="margin:0">' + brand);
  await snap("icon", "svg");
  await p.setViewportSize({ width: 1120, height: 1120 });
  await p.goto(url + "guide.html");
  await snap("board", "#front");
  await p.setViewportSize({ width: 1266, height: 944 });
  await p.setContent(
    '<body style="background:#eaece0;margin:0;display:flex;gap:22px;padding:24px 26px;font:500 16px sans-serif;color:#292d22">' +
      ["timeline", "capture", "voice"]
        .map(
          (t, i) =>
            "<div>" +
            ["01　时间线", "02　专注记录", "03　录音中"][i] +
            '<img style="margin-top:16px;border-radius:27px;display:block;width:390px" src="' +
            require("node:url").pathToFileURL(target + "/").href +
            t +
            '.png"></div>',
        )
        .join(""),
  );
  await p.screenshot({ path: target + "/overview.png" });
  for (const width of [350, 390, 1280]) {
    await p.setViewportSize({ width, height: 860 });
    await p.goto(url + "guide.html");
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
  }
  await b.close();
  assert.deepEqual(errs, []);
  for (const name of fs.readdirSync(target)) {
    if (
      !fs
        .readFileSync(target + "/" + name)
        .equals(fs.readFileSync(dir + "proofs/" + name))
    )
      console.log("Review changes:", name);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
