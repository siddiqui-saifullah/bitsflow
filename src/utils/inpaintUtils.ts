/**
 * Browser-side fallback multi-scale Telea diffusion inpainting over raw RGBA bytes.
 * Mirrors the backend diffusion engine when Cloud AI is unavailable or in On-Device mode.
 */
export function inpaintRgbaLocal(
  rgbaInput: Uint8ClampedArray,
  maskInput: Uint8Array,
  width: number,
  height: number,
): Uint8ClampedArray {
  const total = width * height;
  const out = new Uint8ClampedArray(rgbaInput);
  if (total === 0 || maskInput.length < total) return out;

  const toFill = new Uint8Array(total);
  let holeCount = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (maskInput[idx] > 80) {
        toFill[idx] = 1;
        holeCount++;
        continue;
      }
      if (
        (x > 0 && maskInput[idx - 1] > 128) ||
        (x + 1 < width && maskInput[idx + 1] > 128) ||
        (y > 0 && maskInput[idx - width] > 128) ||
        (y + 1 < height && maskInput[idx + width] > 128)
      ) {
        toFill[idx] = 1;
        holeCount++;
      }
    }
  }
  if (holeCount === 0) return out;

  const solveRecursive = (
    buf: Uint8ClampedArray,
    holeMask: Uint8Array,
    w: number,
    h: number,
    depth: number,
  ): void => {
    const n = w * h;
    const hasCoarseSeed = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (holeMask[i] === 1) {
        buf[i * 4] = 0;
        buf[i * 4 + 1] = 0;
        buf[i * 4 + 2] = 0;
        buf[i * 4 + 3] = 0;
      }
    }

    if (depth < 3 && w >= 24 && h >= 24) {
      const cw = Math.max(1, Math.floor(w / 2));
      const ch = Math.max(1, Math.floor(h / 2));
      const cBuf = new Uint8ClampedArray(cw * ch * 4);
      const cHole = new Uint8Array(cw * ch);

      for (let cy = 0; cy < ch; cy++) {
        for (let cx = 0; cx < cw; cx++) {
          let rSum = 0;
          let gSum = 0;
          let bSum = 0;
          let known = 0;
          for (let dy = 0; dy < 2; dy++) {
            for (let dx = 0; dx < 2; dx++) {
              const sx = Math.min(w - 1, cx * 2 + dx);
              const sy = Math.min(h - 1, cy * 2 + dy);
              const sIdx = sy * w + sx;
              if (holeMask[sIdx] === 0) {
                rSum += buf[sIdx * 4];
                gSum += buf[sIdx * 4 + 1];
                bSum += buf[sIdx * 4 + 2];
                known++;
              }
            }
          }
          const cIdx = cy * cw + cx;
          if (known > 0) {
            cBuf[cIdx * 4] = Math.round(rSum / known);
            cBuf[cIdx * 4 + 1] = Math.round(gSum / known);
            cBuf[cIdx * 4 + 2] = Math.round(bSum / known);
            cBuf[cIdx * 4 + 3] = 255;
            cHole[cIdx] = 0;
          } else {
            cHole[cIdx] = 1;
          }
        }
      }

      solveRecursive(cBuf, cHole, cw, ch, depth + 1);

      for (let y = 0; y < h; y++) {
        const cy = Math.min(ch - 1, Math.floor(y / 2));
        for (let x = 0; x < w; x++) {
          const idx = y * w + x;
          if (holeMask[idx] === 1) {
            const cx = Math.min(cw - 1, Math.floor(x / 2));
            const cOff = (cy * cw + cx) * 4;
            if (cBuf[cOff + 3] === 255) {
              buf[idx * 4] = cBuf[cOff];
              buf[idx * 4 + 1] = cBuf[cOff + 1];
              buf[idx * 4 + 2] = cBuf[cOff + 2];
              buf[idx * 4 + 3] = 255;
              hasCoarseSeed[idx] = 1;
            }
          }
        }
      }
    }

    const knownState = new Uint8Array(n);
    for (let i = 0; i < n; i++) knownState[i] = holeMask[i] === 0 ? 1 : 0;

    const dx8 = [-1, 0, 1, -1, 1, -1, 0, 1];
    const dy8 = [-1, -1, -1, 0, 0, 1, 1, 1];
    const wt8 = [0.707, 1, 0.707, 1, 1, 0.707, 1, 0.707];

    let frontier: number[] = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (knownState[idx] === 1) continue;
        for (let k = 0; k < 8; k++) {
          const nx = x + dx8[k];
          const ny = y + dy8[k];
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && knownState[ny * w + nx] === 1) {
            frontier.push(idx);
            break;
          }
        }
      }
    }

    const inQueue = new Uint8Array(n);
    for (const idx of frontier) inQueue[idx] = 1;

    while (frontier.length > 0) {
      const nextFrontier: number[] = [];
      for (const idx of frontier) {
        const x = idx % w;
        const y = (idx - x) / w;
        let rW = 0;
        let gW = 0;
        let bW = 0;
        let wSum = 0;

        for (let k = 0; k < 8; k++) {
          const nx = x + dx8[k];
          const ny = y + dy8[k];
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const nIdx = ny * w + nx;
          if (knownState[nIdx] === 1) {
            const weight = wt8[k];
            rW += buf[nIdx * 4] * weight;
            gW += buf[nIdx * 4 + 1] * weight;
            bW += buf[nIdx * 4 + 2] * weight;
            wSum += weight;
          } else if (inQueue[nIdx] === 0) {
            inQueue[nIdx] = 1;
            nextFrontier.push(nIdx);
          }
        }

        if (wSum > 0) {
          const off = idx * 4;
          const priorMix = hasCoarseSeed[idx] === 1 ? 0.22 : 0;
          buf[off] = Math.round((rW / wSum) * (1 - priorMix) + buf[off] * priorMix);
          buf[off + 1] = Math.round((gW / wSum) * (1 - priorMix) + buf[off + 1] * priorMix);
          buf[off + 2] = Math.round((bW / wSum) * (1 - priorMix) + buf[off + 2] * priorMix);
          buf[off + 3] = 255;
        }
        knownState[idx] = 1;
      }
      frontier = nextFrontier;
    }

    const passes = depth === 0 ? 5 : 3;
    const temp = new Uint8ClampedArray(buf);
    for (let p = 0; p < passes; p++) {
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          if (holeMask[idx] === 0) continue;
          const l = (idx - 1) * 4;
          const r = (idx + 1) * 4;
          const u = (idx - w) * 4;
          const d = (idx + w) * 4;
          const off = idx * 4;
          temp[off] = Math.round((buf[l] + buf[r] + buf[u] + buf[d]) * 0.25);
          temp[off + 1] = Math.round((buf[l + 1] + buf[r + 1] + buf[u + 1] + buf[d + 1]) * 0.25);
          temp[off + 2] = Math.round((buf[l + 2] + buf[r + 2] + buf[u + 2] + buf[d + 2]) * 0.25);
        }
      }
      for (let i = 0; i < n; i++) {
        if (holeMask[i] === 1) {
          const off = i * 4;
          buf[off] = temp[off];
          buf[off + 1] = temp[off + 1];
          buf[off + 2] = temp[off + 2];
        }
      }
    }
  };

  solveRecursive(out, toFill, width, height, 0);
  return out;
}
