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

const PORT = 5000;
const NGROK_API = "http://127.0.0.1:4040/api";
const TUNNEL_NAME = "video-service";

const app = express();
app.use(express.json());
app.use(cors());

// ── Supabase client (dynamic import) ─────────────────────────
const supabase = await (async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_KEY
  );
})();

const BUCKET = process.env.SUPABASE_BUCKET;

// ── Ensure output directory exists ───────────────────────────
const outDir = path.join(__dirname, "out");
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);

// ── Remotion entry ───────────────────────────────────────────
const entry = path.join(__dirname, "src/index.ts");
let bundleLocation;

// ─────────────────────────────────────────────
// GET /
// ─────────────────────────────────────────────
app.get("/", (req, res) => {
  res.json({ status: "video server running" });
});

// ─────────────────────────────────────────────
// POST /generate-video
// ─────────────────────────────────────────────
app.post("/generate-video", async (req, res) => {
  let outputLocation = null;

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

    if (!bundleLocation) {
      return res.status(500).json({
        success: false,
        error: "Server not ready: bundle not initialized",
      });
    }

    if (!slides || !Array.isArray(slides) || slides.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Slides missing or invalid",
      });
    }

    for (let i = 0; i < slides.length; i++) {
      if (!slides[i].image || typeof slides[i].duration !== "number") {
        return res.status(400).json({
          success: false,
          error: `Slide ${i} missing image or duration`,
        });
      }
    }

    const inputProps = {
      slides,
      backgroundColor,
      fps,
      audioUrl: audioUrl ?? null,
      assContent: assContent ?? null,
      audioDuration: audioDuration ?? null,
    };

    const compositions = await getCompositions(bundleLocation, { inputProps });

    const composition = compositions.find((c) => c.id === "DynamicVideo");

    if (!composition) {
      return res.status(500).json({
        success: false,
        error: "Composition 'DynamicVideo' not found",
      });
    }

    const filename = `output-${Date.now()}-${Math.floor(Math.random() * 1000)}.mp4`;
    outputLocation = path.join(outDir, filename);

    await renderMedia({
      composition,
      serveUrl: bundleLocation,
      codec: "h264",
      outputLocation,
      inputProps,
    });

    console.log("Video rendered:", filename);

    // ── Upload to Supabase ─────────────────────
    const fileBuffer = fs.readFileSync(outputLocation);
    const storagePath = scene_frame_upload_destination;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, fileBuffer, {
        contentType: "video/mp4",
        upsert: true,
      });

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage
      .from(BUCKET)
      .getPublicUrl(storagePath);

    const publicUrl = data.publicUrl;

    fs.unlinkSync(outputLocation);

    return res.json({
      success: true,
      videoUrl: publicUrl,
    });
  } catch (err) {
    console.error("Video generation error:", err);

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
// Start ngrok tunnel (via agent API directly)
// ─────────────────────────────────────────────
async function startNgrok() {
  try {
    // Delete existing tunnel if it exists (ignore errors if it doesn't)
    await fetch(`${NGROK_API}/tunnels/${TUNNEL_NAME}`, {
      method: "DELETE",
    }).catch(() => {});

    // Small delay to let ngrok clean up
    await new Promise((r) => setTimeout(r, 500));

    // Create a fresh tunnel
    const res = await fetch(`${NGROK_API}/tunnels`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: TUNNEL_NAME,
        proto: "http",
        addr: String(PORT),
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data?.details?.err || data?.msg || "Unknown ngrok error");
    }

    const url = data.public_url;
    console.log("🌍 Public URL:", url);
    console.log("🎬 Generate video endpoint:", `${url}/generate-video`);
  } catch (err) {
    console.error("Ngrok failed:", err.message);
  }
}

// ─────────────────────────────────────────────
// Start server
// ─────────────────────────────────────────────
(async () => {
  try {
    console.log("Bundling Remotion project...");

    bundleLocation = await bundle({
      entryPoint: entry,
    });

    console.log("Bundle ready");

    app.listen(PORT, async () => {
      console.log(`Video service running on http://localhost:${PORT}`);

      await startNgrok();
    });
  } catch (err) {
    console.error("Failed to start server:", err);
    process.exit(1);
  }
})(); 

// ─────────────────────────────────────────────
// Graceful shutdown
// ─────────────────────────────────────────────
process.on("SIGINT", async () => {
  console.log("Shutting down...");

  await fetch(`${NGROK_API}/tunnels/${TUNNEL_NAME}`, {
    method: "DELETE",
  }).catch(() => {});

  process.exit();
}); 