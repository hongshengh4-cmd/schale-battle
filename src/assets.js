// Static files resolve against the page so repository subpaths work without configuration.
function studentImage(key, type) {
  return `./assets/${type}/${key}.webp`;
}

// Mirror matches need independent Three.js rigs, but can share an in-flight download.
const studentModel = (() => {
  const pending = new Map();
  async function download(key) {
    const url = `./assets/models/${key}.glb.gz`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error(`${key} 模型请求失败 (HTTP ${response.status})`);
      let bytes = await response.arrayBuffer();
      // Some hosts send Content-Encoding: gzip for .gz files, in which case fetch
      // has already decoded the response. Only inflate actual gzip data.
      const magic = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 2));
      if (magic[0] === 0x1f && magic[1] === 0x8b) {
        if (!window.DecompressionStream) throw new Error('此浏览器不支持解压角色模型');
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        bytes = await new Response(stream).arrayBuffer();
      }
      const header = new DataView(bytes);
      if (bytes.byteLength < 20 || header.getUint32(0, true) !== 0x46546c67 ||
          header.getUint32(4, true) !== 2 || header.getUint32(8, true) !== bytes.byteLength) {
        throw new Error(`${key} 模型内容不完整，请检查站点资源`);
      }
      return bytes;
    } finally {
      clearTimeout(timeout);
    }
  }
  return key => {
    if (!pending.has(key)) pending.set(key, download(key).finally(() => pending.delete(key)));
    return pending.get(key);
  };
})();
