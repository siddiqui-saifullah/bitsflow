# BitsFlow AI Backend (`0.5 vCPU / 512 MB RAM` Ready)

A lean, stateless Node.js + TypeScript AI microservice built to run separately from the Vercel frontend (`D:\BitsFlow`).
Handles:
- `POST /api/ai/remove-background` — Neural foreground cutout via ONNX Runtime + Sharp (`Cache-Control: no-store`, zero disk storage of user uploads).
- `POST /api/ai/remove-watermark` — Multi-scale Telea diffusion / optional ONNX inpainting for cleaning watermarks, dates, stamps, and blemishes.
- `POST /api/ai/ocr` — Scanned PDF/document text extraction via single-worker Tesseract + Sharp grayscale normalization.
- `GET /health` & `GET /api/ai/capabilities` — Queue depth, model tier, and RSS memory telemetry.

## Why it runs smoothly on `0.5 vCPU / 512 MB RAM`
1. **Single-Lane Bounded Queue (`MAX_CONCURRENT_AI_JOBS=1`)**: Prevents concurrent ONNX inferences from thrashing half a CPU core or causing OOM crashes. Excess requests get `503 Retry-After`, triggering seamless automatic browser fallback on the frontend.
2. **Quantized Lightweight Default (`u2netp.onnx`, ~4.7 MB)**: Fits comfortably inside a 512 MB container (`--max-old-space-size=420`, `OMP_NUM_THREADS=1`).
3. **Input Clamping (`sharp`)**: Auto-orients EXIF and scales inputs down to `<= 1024px` before tensor creation, keeping per-image latency low.
4. **Idle Worker Reclamation**: Tesseract OCR workers automatically terminate after 2 minutes of inactivity.

---

## Best Free Hosting Options (Deploy Frontend on Vercel + Backend Separately)

| Platform | Free Compute | RAM | Cold Start / Limits | Best For |
| --- | --- | --- | --- | --- |
| **Hugging Face Spaces (Docker)** | **2 vCPU** | **16 GB RAM** | Free forever, sleeps after 48h inactivity (fast wake) | **Best overall free AI tier** (`BG_MODEL_TIER=medium` fits easily!) |
| **Google Cloud Run** | **Up to 2 vCPU** | **Up to 2 GB** | Free tier: 2M requests + 360k GB-sec/month, scales to zero | Production speed + custom domain (`api.bitsflow.in`) |
| **Koyeb / Render Free** | **0.1–0.5 vCPU** | **512 MB RAM** | Sleeps after ~15m inactivity on Render | Works cleanly with `BG_MODEL_TIER=small` |
| **Oracle Cloud Always Free** | **4 ARM OCPUs** | **24 GB RAM** | Zero sleep (always on) | Permanent zero-sleep VPS if you verify card |

### Quick Deploy Steps
1. **Deploy `backend/` Docker container** to Hugging Face Spaces (`sdk: docker`, port `7860`) or Render/Koyeb/Cloud Run.
2. **Set backend env vars**:
   ```env
   ALLOWED_ORIGINS=https://bitsflow.in,https://www.bitsflow.in
   BG_MODEL_TIER=small
   TRUST_PROXY=true
   ```
   *(On Hugging Face 16 GB or Cloud Run 1+ GB, you can optionally upgrade `BG_MODEL_TIER=medium` for RMBG-1.4 quantized high-res cutouts.)*
3. **Connect Vercel Frontend**:
   Add `VITE_AI_API_URL=https://your-backend-url` in Vercel Project Settings -> Environment Variables and redeploy.
   - If `VITE_AI_API_URL` is omitted or the backend is asleep/busy, BitsFlow **automatically falls back** to 100% local in-browser processing.
