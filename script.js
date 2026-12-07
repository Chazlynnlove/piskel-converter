const fileInput = document.getElementById("fileInput");
const scaleSelect = document.getElementById("scaleSelect");
const downloadBtn = document.getElementById("downloadBtn");
const statusText = document.getElementById("status");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

let parsedPiskel = null;
let spriteName = "sprite";

fileInput.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;

  try {
    const text = await file.text();
    const json = JSON.parse(text);

    if (!json.piskel || !Array.isArray(json.piskel.layers)) {
      throw new Error("Invalid .piskel file structure.");
    }

    parsedPiskel = json.piskel;
    spriteName = (parsedPiskel.name || file.name.replace(/\.piskel$/i, "")).trim();
    await renderSpriteSheet();
    downloadBtn.disabled = false;
  } catch (err) {
    statusText.textContent = `Error: ${err.message}`;
    downloadBtn.disabled = true;
  }
});

scaleSelect.addEventListener("change", () => {
  if (parsedPiskel) renderSpriteSheet();
});

downloadBtn.addEventListener("click", () => {
  const link = document.createElement("a");
  link.download = `${spriteName}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
});

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode layer image."));
    img.src = src;
  });
}

async function renderSpriteSheet() {
  const { width, height, layers } = parsedPiskel;
  const scale = parseInt(scaleSelect.value, 10) || 1;
  const decodedLayers = layers.map((layerStr) =>
    typeof layerStr === "string" ? JSON.parse(layerStr) : layerStr
  );

  const frameCount = Math.max(...decodedLayers.map((l) => l.frameCount || 1));

  // Set final output dimensions (all frames laid out horizontally)
  canvas.width = width * frameCount * scale;
  canvas.height = height * scale;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

  for (const layer of decodedLayers) {
    ctx.save();
    ctx.globalAlpha = layer.opacity !== undefined ? layer.opacity : 1;

    if (Array.isArray(layer.chunks)) {
      for (const chunk of layer.chunks) {
        if (!chunk.base64PNG || chunk.base64PNG === "data:,") continue;
        const img = await loadImage(chunk.base64PNG);

        for (let col = 0; col < chunk.layout.length; col++) {
          for (let row = 0; row < chunk.layout[col].length; row++) {
            const frameIndex = chunk.layout[col][row];
            if (frameIndex < 0) continue;

            ctx.drawImage(
              img,
              col * width,
              row * height,
              width,
              height,
              frameIndex * width * scale,
              0,
              width * scale,
              height * scale
            );
          }
        }
      }
    } else if (layer.base64PNG && layer.base64PNG !== "data:,") {
      // Fallback for legacy single-strip .piskel files
      const img = await loadImage(layer.base64PNG);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    }

    ctx.restore();
  }

  statusText.textContent = `Loaded "${spriteName}" (${width}x${height}px, ${frameCount} frame${frameCount > 1 ? "s" : ""})`;
}
