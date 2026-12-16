import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = join(ROOT, "site-config.json");
const OUTPUT_PATH = join(ROOT, "resources.js");
const INDEX_PATH = join(ROOT, "index.html");
const REQUIRED_FIELDS = ["id", "title", "category", "tags", "platform", "size", "format", "level", "description", "url"];

function shanghaiDate() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function validate(config) {
  if (!Array.isArray(config.categories) || !config.categories.length) {
    throw new Error("site-config.json: categories 不能为空");
  }
  if (!Array.isArray(config.resources)) {
    throw new Error("site-config.json: resources 必须是数组");
  }

  const categoryIds = new Set(config.categories.map((category) => category.id));
  const resourceIds = new Set();
  const urls = new Set();
  for (const [index, resource] of config.resources.entries()) {
    for (const field of REQUIRED_FIELDS) {
      if (resource[field] === undefined || resource[field] === "") {
        throw new Error(`site-config.json: resources[${index}] 缺少 ${field}`);
      }
    }
    if (!categoryIds.has(resource.category)) {
      throw new Error(`site-config.json: ${resource.id} 使用了不存在的分类 ${resource.category}`);
    }
    if (!Array.isArray(resource.tags) || !resource.tags.length) {
      throw new Error(`site-config.json: ${resource.id} 至少需要一个标签`);
    }
    if (resourceIds.has(resource.id)) {
      throw new Error(`site-config.json: 资源 id 重复 ${resource.id}`);
    }
    if (urls.has(resource.url)) {
      throw new Error(`site-config.json: 重复链接已移除，请勿再次添加 ${resource.url}`);
    }
    let parsed;
    try {
      parsed = new URL(resource.url);
    } catch {
      throw new Error(`site-config.json: ${resource.id} 的 URL 不合法`);
    }
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error(`site-config.json: ${resource.id} 只允许 http/https 链接`);
    }
    if (resource.videoUrl) {
      let videoUrl;
      try {
        videoUrl = new URL(resource.videoUrl);
      } catch {
        throw new Error(`site-config.json: ${resource.id} 的 videoUrl 不合法`);
      }
      if (!["http:", "https:"].includes(videoUrl.protocol)) {
        throw new Error(`site-config.json: ${resource.id} 的 videoUrl 只允许 http/https 链接`);
      }
    }
    resourceIds.add(resource.id);
    urls.add(resource.url);
  }
}

async function main() {
  const rawConfig = await readFile(CONFIG_PATH, "utf8");
  const config = JSON.parse(rawConfig);
  validate(config);

  const data = {
    lastUpdated: shanghaiDate(),
    categories: config.categories,
    resources: config.resources.filter((resource) => !resource.hidden)
  };
  const output = `window.PAN_DATA = ${JSON.stringify(data, null, 2)};\n`;
  const buildId = createHash("sha256").update(output).digest("hex").slice(0, 12);

  await writeFile(OUTPUT_PATH, output, "utf8");
  const html = await readFile(INDEX_PATH, "utf8");
  const nextHtml = html.replace(/resources\.js(?:\?v=[^"']*)?/g, `resources.js?v=${buildId}`);
  if (nextHtml !== html) await writeFile(INDEX_PATH, nextHtml, "utf8");

  console.log(`built ${data.resources.length} visible resources, version ${buildId}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
