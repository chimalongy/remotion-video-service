import express from "express";
import { bundle } from "@remotion/bundler";
import { getCompositions, renderMedia } from "@remotion/renderer";
import path from "path";
import { fileURLToPath } from "url";
import cors from "cors";
import fs from "fs";
import dotenv from "dotenv";
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(cors());

// ── Supabase client (dynamic import) ─────────────────────────────────────────
const supabase = await (async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY // Use service key so uploads bypass RLS
  );
})();

const BUCKET = process.env.SUPABASE_BUCKET;

// Ensure output directory exists
const outDir = path.join(__dirname, "out");
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

const entry = path.join(__dirname, "src/index.ts");
let bundleLocation;

// ─────────────────────────────────────────────
// POST /generate-video
// ─────────────────────────────────────────────
app.post("/generate-video", async (req, res) => {
  let outputLocation = null; // track for cleanup

  try {
    console.log("Video generation triggered");

    const {
      scene_frame_upload_destination,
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

    // ── Build inputProps ─────────────────────────────────────────────────────
    const inputProps = {
      slides,
      backgroundColor,
      fps,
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
    const filename = `output-${Date.now()}-${Math.floor(Math.random() * 1000)}.mp4`;
    outputLocation = path.join(outDir, filename);

    await renderMedia({
      composition,
      serveUrl: bundleLocation,
      codec: "h264",
      outputLocation,
      inputProps,
    });

    console.log("Video rendered successfully:", filename);

    // ── Upload to Supabase Storage ───────────────────────────────────────────
    const fileBuffer = fs.readFileSync(outputLocation);
    const storagePath = scene_frame_upload_destination; // folder structure inside the bucket

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, fileBuffer, {
        contentType: "video/mp4",
        upsert: true, // overwrite if file already exists
      });

    if (uploadError) {
      console.error("Supabase upload error:", uploadError);
      return res.status(500).json({
        success: false,
        error: `Failed to upload video to Supabase: ${uploadError.message}`,
      });
    }

    // ── Get public URL ───────────────────────────────────────────────────────
    const { data, error: urlError } = supabase.storage
      .from(BUCKET)
      .getPublicUrl(storagePath);

    if (urlError) {
      console.error("Supabase getPublicUrl error:", urlError);
      return res.status(500).json({
        success: false,
        error: `Failed to get public URL: ${urlError.message}`,
      });
    }

    const publicUrl = data.publicUrl;
    console.log("Video uploaded to Supabase:", publicUrl);

    // ── Delete local file ────────────────────────────────────────────────────
    fs.unlinkSync(outputLocation);
    console.log("Local file deleted:", filename);

    return res.json({
      success: true,
      videoUrl: publicUrl,
    });
  } catch (err) {
    console.error("Video generation error:", err);

    // Clean up local file on error too
    if (outputLocation && fs.existsSync(outputLocation)) {
      fs.unlinkSync(outputLocation);
    }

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