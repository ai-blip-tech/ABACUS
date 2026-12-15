const assetPath = "/site-language/assets";
const modelConfig = `beam-size: 4
normalize: 1.0
max-length-break: 256
mini-batch-words: 1024
workspace: 128
max-length-factor: 3
quiet: true
quiet-translation: true
gemm-precision: int8shiftAlphaAll
`;

const models = new Map();
let runtime;
let service;

function loadRuntime() {
  runtime ??= new Promise((resolve, reject) => {
    self.Module = {
      locateFile: name => `${assetPath}/${name}`,
      onRuntimeInitialized: resolve,
      onAbort: reject,
      print() {},
      printErr() {},
    };
    importScripts(`${assetPath}/bergamot-translator-worker.js`);
  });
  return runtime;
}

async function loadModel(pair) {
  if (models.has(pair)) return models.get(pair);
  const modelFiles = [
    [`model.${pair}.intgemm.alphas.bin.gz`, 256],
    [`lex.50.50.${pair}.s2t.bin.gz`, 64],
    [`vocab.${pair}.spm.gz`, 64],
  ];
  const model = Promise.all(modelFiles.map(async ([name, alignment]) => {
    const response = await fetch(`${assetPath}/${name}`);
    if (!response.ok || !response.body) throw new Error("Translation model unavailable");
    const buffer = await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    await loadRuntime();
    const memory = new self.Module.AlignedMemory(buffer.byteLength, alignment);
    memory.getByteArrayView().set(new Uint8Array(buffer));
    return memory;
  })).then(([weights, shortlist, vocab]) => {
    const vocabs = new self.Module.AlignedMemoryList();
    vocabs.push_back(vocab);
    try {
      return new self.Module.TranslationModel(modelConfig, weights, shortlist, vocabs, null);
    } finally {
      vocabs.delete();
    }
  });
  models.set(pair, model);
  model.catch(() => models.delete(pair));
  return model;
}

async function translate(language, texts) {
  const [english, italian] = await Promise.all([loadModel("ruen"), language === "it" ? loadModel("enit") : null]);
  service ??= new self.Module.BlockingService({ cacheSize: 1024 });
  const sources = new self.Module.VectorString();
  const options = new self.Module.VectorResponseOptions();
  let results;

  try {
    for (const text of texts) {
      sources.push_back(text);
      options.push_back({ html: false, alignment: false, qualityScores: false });
    }
    results = italian
      ? service.translateViaPivoting(english, italian, sources, options)
      : service.translate(english, sources, options);
    return Array.from({ length: results.size() }, (_, index) => {
      const result = results.get(index);
      try {
        return result.getTranslatedText();
      } finally {
        result.delete();
      }
    });
  } finally {
    results?.delete();
    sources.delete();
    options.delete();
  }
}

self.onmessage = async ({ data }) => {
  const { id, language, texts } = data;
  try {
    self.postMessage({ id, texts: await translate(language, texts) });
  } catch {
    self.postMessage({ id, error: true });
  }
};
