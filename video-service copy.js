import express from "express";
import { bundle } from "@remotion/bundler";
import { getCompositions, renderMedia } from "@remotion/renderer";
import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(cors());

// Ensure output directory exists
const outDir = path.join(__dirname, "out");
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

// Serve output files statically
app.use("/out", express.static(outDir));

const entry = path.join(__dirname, "src/index.ts");
let bundleLocation;

// ─────────────────────────────────────────────
// POST /generate-video
// ─────────────────────────────────────────────
app.post("/generate-video", async (req, res) => {
  try {
    console.log("Video generation triggered");

    const {
      slides,
      audioUrl,
      assContent,
      audioDuration,
      backgroundColor = "black",
      fps = 30,
    } = req.body;

    console.log("Received slides:", JSON.stringify(slides, null, 2));
    console.log("Audio URL:", audioUrl);
    console.log("Audio duration:", audioDuration);
    console.log("ASS content length:", assContent?.length ?? 0);

    if (!bundleLocation) {
      return res.status(500).json({
        success: false,
        error: "Server not fully initialized: Bundle not ready",
      });
    }

    // ── Validate slides ──────────────────────────────────────────────────────
    if (!slides || !Array.isArray(slides) || slides.length === 0) {
      return res.status(400).json({
        success: false,
        error: "No slides provided or slides is invalid",
      });
    }

    for (let i = 0; i < slides.length; i++) {
      const slide = slides[i];
      if (!slide.image || typeof slide.duration !== "number") {
        return res.status(400).json({
          success: false,
          error: `Slide at index ${i} is missing required fields (image, duration)`,
        });
      }
    }

    // ── Build inputProps — everything VideoTemplate needs ────────────────────
    const inputProps = {
      slides,
      backgroundColor,
      fps,
      // Pass through optional audio/subtitle data
      audioUrl: audioUrl ?? null,
      assContent: assContent ?? null,
      audioDuration: audioDuration ?? null,
    };

    // ── Get compositions ─────────────────────────────────────────────────────
    const compositions = await getCompositions(bundleLocation, { inputProps });

    console.log(
      "Available compositions:",
      compositions.map((c) => c.id)
    );

    const composition = compositions.find((c) => c.id === "DynamicVideo");

    if (!composition) {
      return res.status(500).json({
        success: false,
        error: "Composition 'DynamicVideo' not found in bundle",
      });
    }

    console.log(
      "Composition found:",
      composition.id,
      "| durationInFrames:",
      composition.durationInFrames
    );

    // ── Render ───────────────────────────────────────────────────────────────
    const filename = `output-${Date.now()}-${Math.floor(
      Math.random() * 1000
    )}.mp4`;
    const outputLocation = path.join(outDir, filename);

    await renderMedia({
      composition,
      serveUrl: bundleLocation,
      codec: "h264",
      outputLocation,
      inputProps,
    });

    console.log("Video rendered successfully:", filename);

    return res.json({
      success: true,
      videoUrl: `http://localhost:5000/out/${filename}`,
    });
  } catch (err) {
    console.error("Video generation error:", err);
    return res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});

// ─────────────────────────────────────────────
// Bundle Remotion project on startup
// ─────────────────────────────────────────────
(async () => {
  try {
    console.log("Bundling Remotion project...");
    bundleLocation = await bundle({ entryPoint: entry });
    console.log("Bundle ready at:", bundleLocation);

    app.listen(5000, () =>
      console.log("Video service running on http://localhost:5000")
    );
  } catch (err) {
    console.error("Failed to bundle Remotion project at startup:", err);
    process.exit(1);
  }
})();
