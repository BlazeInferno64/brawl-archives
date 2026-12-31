const fs = require("fs"), path = require("path");
const baseUrl = "https://starrchive.netlify.app/starrpark.biz-archive/snapshots/20210702T2152Z/";
const prefixRe = /\/starrpark\.biz-archive\/snapshots\/20210702T2152Z\//gi;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (e.name !== "run.js") out.push(full);
  }
  return out;
}

(async () => {
  const files = walk(".");
  let fetched = 0, rewritten = 0;

  for (const file of files) {
    const buf = fs.readFileSync(file);
    const head = buf.slice(0, 256).toString("utf8").toLowerCase();
    const isText = /\.(html?|css)$/i.test(file) || head.includes("<!doctype html") || head.includes("<html");
    if (!isText) continue;

    const dir = path.dirname(file);
    const relToRoot = path.relative(dir, ".").replace(/\\/g, "/") || ".";
    const prefix = relToRoot === "." ? "./" : relToRoot + "/";

    let text = buf.toString("utf8");

    // 1) HTML background="..." attributes
    const attrMatches = [...text.matchAll(/(background=["\x27])([^"\x27#?]+)(["\x27])/gi)];
    for (const [fullMatch, pre, rawRef, tail] of attrMatches) {
      if (/^(https?:|data:|mailto:|javascript:|#)/i.test(rawRef)) continue;
      const rootRel = rawRef.replace(prefixRe, "").replace(/^(\.\.\/)+/, "").replace(/^\.\//, "").replace(/^\/+/, "");
      if (!rootRel) continue;
      const localTarget = path.join(".", rootRel);
      if (!fs.existsSync(localTarget)) {
        const res = await fetch(new URL(rootRel, baseUrl).href);
        if (res.ok) {
          fs.mkdirSync(path.dirname(localTarget), { recursive: true });
          fs.writeFileSync(localTarget, Buffer.from(await res.arrayBuffer()));
          fetched++;
        }
      }
      const nextRef = prefix + rootRel.replace(/\\/g, "/");
      if (nextRef !== rawRef) {
        text = text.split(fullMatch).join(`${pre}${nextRef}${tail}`);
        rewritten++;
      }
    }

    // 2) CSS / style url(...)
    const urlMatches = [...text.matchAll(/url\(\s*["\x27]?([^"\x27) ?#]+)["\x27]?\s*\)/gi)];
    for (const [fullMatch, rawRef] of urlMatches) {
      if (/^(https?:|data:|blob:|#)/i.test(rawRef)) continue;
      const rootRel = rawRef.replace(prefixRe, "").replace(/^(\.\.\/)+/, "").replace(/^\.\//, "").replace(/^\/+/, "");
      if (!rootRel) continue;
      const localTarget = path.join(".", rootRel);
      if (!fs.existsSync(localTarget)) {
        const res = await fetch(new URL(rootRel, baseUrl).href);
        if (res.ok) {
          fs.mkdirSync(path.dirname(localTarget), { recursive: true });
          fs.writeFileSync(localTarget, Buffer.from(await res.arrayBuffer()));
          fetched++;
        }
      }
      const nextRef = prefix + rootRel.replace(/\\/g, "/");
      if (nextRef !== rawRef) {
        text = text.split(fullMatch).join(`url("${nextRef}")`);
        rewritten++;
      }
    }

    fs.writeFileSync(file, text, "utf8");
  }

  console.log({ fetched, rewritten });
})();