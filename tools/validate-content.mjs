import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

function readJson(relativePath) {
  const path = resolve(root, relativePath);
  return JSON.parse(readFileSync(path, "utf8"));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function requireString(value, path) {
  assert(typeof value === "string" && value.trim().length > 0, `${path} harus berupa teks.`);
}

function requireStringArray(value, path) {
  assert(Array.isArray(value), `${path} harus berupa array.`);
  value.forEach((item, index) => requireString(item, `${path}[${index}]`));
}

function requireOptionalHttpsUrl(value, path) {
  if (value === undefined || value === "") return;
  requireString(value, path);
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${path} harus berupa URL yang valid.`);
  }
  assert(url.protocol === "https:", `${path} harus memakai HTTPS.`);
}

function validateUniqueIds(items, label) {
  const ids = new Set();
  items.forEach((item, index) => {
    requireString(item.id, `${label}[${index}].id`);
    assert(!ids.has(item.id), `${label}: id duplikat "${item.id}".`);
    ids.add(item.id);
  });
}

function validatePrompts(prompts) {
  assert(Array.isArray(prompts), "prompts.json harus berupa array.");
  assert(prompts.length > 0, "prompts.json tidak boleh kosong.");
  validateUniqueIds(prompts, "prompts");

  prompts.forEach((prompt, index) => {
    const path = `prompts[${index}]`;
    assert(/^prompt-[a-zA-Z0-9-]+$/.test(prompt.id), `${path}.id harus diawali "prompt-".`);
    assert(typeof prompt.featured === "boolean", `${path}.featured harus berupa boolean.`);
    ["category", "title", "summary", "prompt"]
      .forEach(key => requireString(prompt[key], `${path}.${key}`));
    requireStringArray(prompt.tags, `${path}.tags`);

    const withoutValidVariables = prompt.prompt.replace(/{{\s*[a-zA-Z0-9_]+\s*}}/g, "");
    assert(
      !withoutValidVariables.includes("{{") && !withoutValidVariables.includes("}}"),
      `${path}.prompt memiliki pasangan kurung atau nama variabel yang tidak valid.`
    );
  });
  assert(prompts.filter(prompt => prompt.featured).length === 4, "prompts.json harus memiliki tepat 4 item pilihan.");
}

function validateContexts(contexts) {
  assert(Array.isArray(contexts), "contexts.json harus berupa array.");
  assert(contexts.length > 0, "contexts.json tidak boleh kosong.");
  validateUniqueIds(contexts, "contexts");

  contexts.forEach((item, index) => {
    const path = `contexts[${index}]`;
    assert(/^context-[a-zA-Z0-9-]+$/.test(item.id), `${path}.id harus diawali "context-".`);
    assert(typeof item.featured === "boolean", `${path}.featured harus berupa boolean.`);
    ["type", "category", "title", "summary", "lang", "context"]
      .forEach(key => requireString(item[key], `${path}.${key}`));
    assert(
      ["Persona", "Workflow", "Guardrail", "Instruction"].includes(item.type),
      `${path}.type harus berupa Persona, Workflow, Guardrail, atau Instruction.`
    );
    requireStringArray(item.tags, `${path}.tags`);
    assert(
      /^[a-z]{2}(?:-[A-Z]{2})?$/.test(item.lang),
      `${path}.lang harus memakai kode bahasa seperti en atau id-ID.`
    );
  });
  assert(contexts.filter(item => item.featured).length === 4, "contexts.json harus memiliki tepat 4 item pilihan.");
}

function validateModelPodium(modelPodium) {
  assert(
    modelPodium && typeof modelPodium === "object" && !Array.isArray(modelPodium),
    "model-podium.json harus berupa objek."
  );
  ["title", "kicker", "updated", "intro", "instruction"]
    .forEach(key => requireString(modelPodium[key], `modelPodium.${key}`));
  assert(Array.isArray(modelPodium.models), "modelPodium.models harus berupa array.");
  assert(modelPodium.models.length >= 6, "modelPodium.models harus berisi sedikitnya enam keluarga model.");
  validateUniqueIds(modelPodium.models, "modelPodium.models");

  const names = new Set();
  const podiumRanks = [];
  let fieldCount = 0;
  const validIcons = new Set([
    "openai",
    "claude",
    "gemini",
    "grok",
    "deepseek",
    "kimi",
    "generic"
  ]);

  modelPodium.models.forEach((model, index) => {
    const path = `modelPodium.models[${index}]`;
    ["name", "provider", "icon", "accent", "placement", "summary", "sourceLabel", "sourceUrl"]
      .forEach(key => requireString(model[key], `${path}.${key}`));

    const normalizedName = model.name.trim().toLocaleLowerCase("id-ID");
    assert(!names.has(normalizedName), `${path}.name menduplikasi keluarga model "${model.name}".`);
    names.add(normalizedName);
    assert(validIcons.has(model.icon), `${path}.icon tidak didukung: "${model.icon}".`);
    assert(/^#[0-9a-f]{6}$/i.test(model.accent), `${path}.accent harus berupa warna hex enam digit.`);

    assert(["podium", "field"].includes(model.placement), `${path}.placement harus berupa podium atau field.`);
    if (model.placement === "podium") {
      assert(
        Number.isInteger(model.rank) && model.rank >= 1 && model.rank <= 3,
        `${path}.rank harus berupa peringkat podium 1, 2, atau 3.`
      );
      podiumRanks.push(model.rank);
    } else {
      assert(model.rank === null, `${path}.rank harus null untuk model di luar podium.`);
      fieldCount += 1;
    }

    requireStringArray(model.tags, `${path}.tags`);
    assert(model.tags.length >= 1 && model.tags.length <= 3, `${path}.tags harus berisi satu hingga tiga item.`);

    const sentenceCount = model.summary
      .split(/[.!?]+/)
      .map(sentence => sentence.trim())
      .filter(Boolean)
      .length;
    assert(sentenceCount >= 1 && sentenceCount <= 2, `${path}.summary harus berisi satu atau dua kalimat.`);

    const source = new URL(model.sourceUrl);
    assert(source.protocol === "https:", `${path}.sourceUrl harus memakai HTTPS.`);
  });

  assert(podiumRanks.length === 3, "Model Podium harus memiliki tepat tiga model utama.");
  assert(new Set(podiumRanks).size === 3, "Peringkat podium tidak boleh duplikat.");
  assert(
    [...podiumRanks].sort((a, b) => a - b).join(",") === "1,2,3",
    "Peringkat podium harus terdiri dari 1, 2, dan 3."
  );
  assert(fieldCount >= 3, "Model Podium harus memiliki sedikitnya tiga model penonton.");
}

function validateProfile(profile) {
  assert(profile && typeof profile === "object" && !Array.isArray(profile), "profile.json harus berupa objek.");
  ["name", "role", "description", "socialImage", "footerDescription"]
    .forEach(key => requireString(profile[key], `profile.${key}`));

  assert(profile.hero && typeof profile.hero === "object", "profile.hero harus berupa objek.");
  ["title", "accent", "lead"]
    .forEach(key => requireString(profile.hero[key], `profile.hero.${key}`));

  assert(Array.isArray(profile.contacts) && profile.contacts.length > 0, "profile.contacts tidak boleh kosong.");
  validateUniqueIds(profile.contacts, "profile.contacts");
  const validContactIcons = new Set(["mail", "whatsapp", "facebook"]);
  profile.contacts.forEach((contact, index) => {
    const path = `profile.contacts[${index}]`;
    ["label", "icon", "url"].forEach(key => requireString(contact[key], `${path}.${key}`));
    assert(typeof contact.external === "boolean", `${path}.external harus berupa boolean.`);
    assert(typeof contact.enabled === "boolean", `${path}.enabled harus berupa boolean.`);
    assert(validContactIcons.has(contact.icon), `${path}.icon tidak didukung: "${contact.icon}".`);

    let url;
    try {
      url = new URL(contact.url);
    } catch {
      throw new Error(`${path}.url harus berupa URL yang valid.`);
    }
    assert(["https:", "mailto:"].includes(url.protocol), `${path}.url harus memakai HTTPS atau mailto.`);
    if (contact.external) assert(url.protocol === "https:", `${path}.url eksternal harus memakai HTTPS.`);
    if (contact.id === "email") assert(url.protocol === "mailto:", `${path}.url email harus memakai mailto.`);

    if (contact.enabled && url.hostname === "wa.me") {
      assert(url.pathname.replaceAll("/", "").length > 0, `${path}.url WhatsApp harus memiliki nomor tujuan.`);
    }
    if (contact.enabled && /(^|\.)facebook\.com$/i.test(url.hostname)) {
      assert(url.pathname !== "/", `${path}.url Facebook harus menuju profil tertentu.`);
    }
  });
  assert(
    profile.contacts.some(contact => contact.id === "email" && contact.enabled),
    "profile.contacts harus memiliki kontak email aktif."
  );
  assert(
    !profile.socialImage.includes("..") && /\.(?:png|jpe?g|webp)$/i.test(profile.socialImage),
    "profile.socialImage harus berupa path gambar raster yang aman."
  );
  assert(existsSync(resolve(root, "static", profile.socialImage)), `Gambar sosial tidak ditemukan: ${profile.socialImage}.`);

  assert(Array.isArray(profile.expertise) && profile.expertise.length > 0, "profile.expertise tidak boleh kosong.");
  assert(profile.expertise.length <= 6, "profile.expertise maksimal berisi 6 keahlian sesuai orbit UI.");
  profile.expertise.forEach((expertise, index) => {
    const path = `profile.expertise[${index}]`;
    ["label", "accessibleLabel", "lang"]
      .forEach(key => requireString(expertise[key], `${path}.${key}`));
    assert(/^[a-z]{2}(?:-[A-Z]{2})?$/.test(expertise.lang), `${path}.lang harus berupa kode bahasa yang valid.`);
    assert(expertise.detail === undefined || typeof expertise.detail === "string", `${path}.detail harus berupa teks.`);
    assert(
      expertise.accessibleDetail === undefined || typeof expertise.accessibleDetail === "string",
      `${path}.accessibleDetail harus berupa teks.`
    );
  });
}

function validateNavigation(navigation) {
  assert(Array.isArray(navigation) && navigation.length > 0, "navigation.json tidak boleh kosong.");
  validateUniqueIds(navigation, "navigation");

  const targets = new Set();
  const orders = new Set();
  const mobileOrders = new Set();
  const validIcons = new Set(["home", "context", "prompt", "model", "bookmark", "drive"]);
  navigation.forEach((item, index) => {
    const path = `navigation[${index}]`;
    ["target", "desktopLabel", "mobileLabel", "icon"]
      .forEach(key => requireString(item[key], `${path}.${key}`));
    assert(validIcons.has(item.icon), `${path}.icon tidak didukung: "${item.icon}".`);
    const validTarget = item.target === "/"
      || item.target === `/${item.id}/`
      || item.target === `/#${item.id}`;
    assert(validTarget, `${path}.target harus berupa rute atau bagian yang sesuai dengan id.`);
    assert(!targets.has(item.target), `${path}.target duplikat: ${item.target}.`);
    targets.add(item.target);

    ["desktop", "mobile"].forEach(key => {
      assert(typeof item[key] === "boolean", `${path}.${key} harus berupa boolean.`);
    });
    assert(Number.isInteger(item.order) && item.order > 0, `${path}.order harus berupa bilangan bulat positif.`);
    assert(!orders.has(item.order), `${path}.order duplikat: ${item.order}.`);
    orders.add(item.order);
    if (item.mobile) {
      assert(Number.isInteger(item.mobileOrder) && item.mobileOrder > 0, `${path}.mobileOrder harus berupa bilangan bulat positif untuk menu mobile.`);
      assert(!mobileOrders.has(item.mobileOrder), `${path}.mobileOrder duplikat: ${item.mobileOrder}.`);
      mobileOrders.add(item.mobileOrder);
    }
  });

  assert(navigation.some(item => item.desktop), "navigation.json harus memiliki menu desktop.");
  assert(navigation.some(item => item.mobile), "navigation.json harus memiliki menu mobile.");
  assert(navigation.some(item => item.id === "ai-context"), "AI Context harus tersedia di navigasi utama.");
  assert(navigation.some(item => item.id === "model-podium"), "Model Podium harus tersedia di navigasi utama.");
  assert(navigation.some(item => item.id === "favorit"), "Favorit harus tersedia di navigasi utama.");
  const desktopNavigation = navigation.filter(item => item.desktop).sort((left, right) => left.order - right.order);
  const mobileNavigation = navigation.filter(item => item.mobile).sort((left, right) => left.mobileOrder - right.mobileOrder);
  assert(desktopNavigation.at(-1)?.id === "drive", "Drive harus menjadi menu desktop terakhir.");
  assert(mobileNavigation.at(-1)?.id === "drive", "Drive harus menjadi menu mobile terakhir.");
}

function validateDrive(drive) {
  assert(drive && typeof drive === "object" && !Array.isArray(drive), "drive.json harus berupa objek.");
  ["rootId", "rootName"].forEach(key => requireString(drive[key], `drive.${key}`));
  requireOptionalHttpsUrl(drive.rootUrl, "drive.rootUrl");
  assert(Array.isArray(drive.items), "drive.items harus berupa array.");
  validateUniqueIds(drive.items, "drive.items");

  const folderIds = new Set([
    drive.rootId,
    ...drive.items.filter(item => item.kind === "folder").map(item => item.id)
  ]);
  assert(!drive.items.some(item => item.id === drive.rootId), "drive.rootId tidak boleh dipakai sebagai id item.");

  drive.items.forEach((item, index) => {
    const path = `drive.items[${index}]`;
    ["parentId", "name", "kind"].forEach(key => requireString(item[key], `${path}.${key}`));
    assert(["folder", "file"].includes(item.kind), `${path}.kind harus berupa folder atau file.`);
    assert(folderIds.has(item.parentId), `${path}.parentId tidak menunjuk folder yang valid.`);
    assert(item.parentId !== item.id, `${path} tidak boleh menjadi induknya sendiri.`);
    requireOptionalHttpsUrl(item.url, `${path}.url`);

    if (item.kind === "file") {
      requireString(item.mimeType, `${path}.mimeType`);
      assert(Number.isInteger(item.size) && item.size >= 0, `${path}.size harus berupa byte non-negatif.`);
    } else {
      assert(item.mimeType === undefined, `${path}.mimeType hanya digunakan untuk file.`);
      assert(item.size === undefined, `${path}.size hanya digunakan untuk file.`);
    }
  });
}

const prompts = readJson("src/lib/data/prompts.json");
const contexts = readJson("src/lib/data/contexts.json");
const drive = readJson("src/lib/data/drive.json");
const profile = readJson("src/lib/data/profile.json");
const navigation = readJson("src/lib/data/navigation.json");
const modelPodium = readJson("src/lib/data/model-podium.json");

validatePrompts(prompts);
validateContexts(contexts);
validateDrive(drive);
validateModelPodium(modelPodium);
validateProfile(profile);
validateNavigation(navigation);

console.log(
  `Konten valid: profil, ${navigation.length} navigasi, ${contexts.length} AI context, ${prompts.length} prompt, ${drive.items.length} item Drive, dan ${modelPodium.models.length} keluarga model AI.`
);
