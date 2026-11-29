import fs from 'node:fs';
import path from 'node:path';
import type { RenderJob } from '../types.js';

function escapeHtml(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function toPosixRelative(fromDir: string, targetFile: string): string {
  return path.relative(fromDir, targetFile).split(path.sep).join('/');
}

export function generateComparisonGallery(
  projectDir: string,
  projectName: string,
  jobs: RenderJob[],
): string {
  fs.mkdirSync(projectDir, { recursive: true });
  const galleryPath = path.join(projectDir, 'compare.html');

  const imageJobs = jobs.filter(
    (j) => j.type === 'image' && j.status === 'completed' && j.sourceViewportPath && j.outputPaths[0],
  );
  const videoJobs = jobs.filter((j) => j.type === 'video' && j.status === 'completed' && j.outputPaths[0]);

  const cardsHtml = imageJobs
    .map((job, idx) => {
      const beforeRel = toPosixRelative(projectDir, job.sourceViewportPath!);
      const afterRel = toPosixRelative(projectDir, job.outputPaths[0]);
      const title = escapeHtml(job.sceneName ?? `Scene ${idx + 1}`);
      const prompt = escapeHtml(job.prompt);
      const aspectCss = job.aspectRatio.replace(':', ' / ');

      return `
      <section class="card" data-kind="still">
        <header class="card-header">
          <div>
            <h2>${title}</h2>
            <span class="meta-path">${escapeHtml(afterRel)}</span>
          </div>
          <div class="header-actions">
            <span class="badge">${escapeHtml(job.aspectRatio)} · ${escapeHtml(job.downloadQuality)}</span>
            <button type="button" class="btn-mini" data-zoom="${escapeHtml(afterRel)}" data-title="${title}">Zoom</button>
          </div>
        </header>
        <div class="compare-stage" style="aspect-ratio: ${escapeHtml(aspectCss)};" data-slider>
          <img class="img-after" src="${escapeHtml(afterRel)}" alt="Rendered ${title}" />
          <div class="before-clip" style="width: 50%">
            <img class="img-before" src="${escapeHtml(beforeRel)}" alt="SketchUp Viewport ${title}" />
          </div>
          <input class="slider" type="range" min="0" max="100" value="50" aria-label="Before and after slider for ${title}" />
          <span class="tag tag-before">Before (Raw / SketchUp)</span>
          <span class="tag tag-after">After (Google Flow)</span>
        </div>
        <p class="prompt-text">${prompt}</p>
      </section>`;
    })
    .join('\n');

  const gridItemsHtml = imageJobs
    .map((job, idx) => {
      const afterRel = toPosixRelative(projectDir, job.outputPaths[0]);
      const title = escapeHtml(job.sceneName ?? `Scene ${idx + 1}`);
      const aspectCss = job.aspectRatio.replace(':', ' / ');
      return `
      <figure class="grid-thumb" data-zoom="${escapeHtml(afterRel)}" data-title="${title}">
        <div class="thumb-frame" style="aspect-ratio: ${escapeHtml(aspectCss)};">
          <img src="${escapeHtml(afterRel)}" alt="${title}" />
        </div>
        <figcaption>
          <span>${title}</span>
          <span class="badge">${escapeHtml(job.aspectRatio)}</span>
        </figcaption>
      </figure>`;
    })
    .join('\n');

  const videosHtml = videoJobs
    .map((job, idx) => {
      const videoRel = toPosixRelative(projectDir, job.outputPaths[0]);
      const title = escapeHtml(job.sceneName ?? `Video ${idx + 1}`);
      return `
      <section class="card" data-kind="video">
        <header class="card-header">
          <h2>${title} (Video)</h2>
          <span class="badge">${escapeHtml(job.aspectRatio)}</span>
        </header>
        <video controls playsinline class="video-player" src="${escapeHtml(videoRel)}"></video>
        <p class="prompt-text">${escapeHtml(job.prompt)}</p>
      </section>`;
    })
    .join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(projectName)} — SketchUp × Google Flow Client Review Portal</title>
  <style>
    :root { color-scheme: dark; --bg: #0d1016; --card: #161b24; --border: #273042; --text: #eef2f7; --muted: #94a3b8; --accent: #38bdf8; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, sans-serif; background: var(--bg); color: var(--text); padding: 28px; }
    .container { max-width: 1320px; margin: 0 auto; }
    .topbar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 24px; padding-bottom: 18px; border-bottom: 1px solid var(--border); }
    h1 { margin: 0 0 4px; font-size: 24px; }
    .subtitle { color: var(--muted); margin: 0; font-size: 13px; }
    .toolbar { display: flex; flex-wrap: wrap; gap: 8px; }
    .btn { background: var(--card); color: var(--text); border: 1px solid var(--border); border-radius: 8px; padding: 8px 14px; font-size: 13px; cursor: pointer; }
    .btn.active { background: rgba(56,189,248,0.16); border-color: var(--accent); color: var(--accent); font-weight: 600; }
    .btn-mini { background: transparent; color: var(--text); border: 1px solid var(--border); border-radius: 6px; padding: 4px 10px; font-size: 12px; cursor: pointer; }
    .grid-compare { display: grid; gap: 24px; }
    .grid-multiview { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 18px; }
    .hidden { display: none !important; }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 18px; }
    .card-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 12px; }
    .card-header h2 { margin: 0; font-size: 17px; }
    .meta-path { font-size: 11px; color: var(--muted); word-break: break-all; }
    .header-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .badge { font-size: 11px; color: var(--accent); background: rgba(56,189,248,0.12); padding: 4px 10px; border-radius: 999px; white-space: nowrap; }
    .compare-stage { position: relative; width: 100%; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 10px; background: #000; }
    .compare-stage img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
    .before-clip { position: absolute; inset: 0; overflow: hidden; border-right: 2px solid var(--accent); }
    .before-clip img { width: 100%; max-width: none; }
    .slider { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: ew-resize; margin: 0; }
    .tag { position: absolute; top: 12px; font-size: 11px; font-weight: 600; padding: 4px 8px; border-radius: 6px; background: rgba(0,0,0,0.68); }
    .tag-before { left: 12px; }
    .tag-after { right: 12px; }
    .grid-thumb { margin: 0; background: var(--card); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; cursor: zoom-in; }
    .thumb-frame { width: 100%; background: #000; overflow: hidden; }
    .thumb-frame img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .grid-thumb figcaption { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; font-size: 13px; font-weight: 500; }
    .video-player { width: 100%; border-radius: 10px; background: #000; }
    .prompt-text { color: var(--muted); font-size: 12px; line-height: 1.5; margin: 12px 0 0; }
    dialog.lightbox { background: rgba(10,12,18,0.94); border: 1px solid var(--border); border-radius: 14px; padding: 16px; max-width: 92vw; max-height: 92vh; color: var(--text); }
    dialog.lightbox::backdrop { background: rgba(0,0,0,0.8); }
    dialog.lightbox img { max-width: 88vw; max-height: 80vh; display: block; border-radius: 8px; }
    .lb-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
    @media print { .toolbar, .btn-mini, .slider { display: none !important; } body { background: #fff; color: #000; } .card { border-color: #ccc; break-inside: avoid; } }
  </style>
</head>
<body>
  <main class="container">
    <header class="topbar">
      <div>
        <h1>${escapeHtml(projectName)}</h1>
        <p class="subtitle">Client Review Portal · ${imageJobs.length} Stills · ${videoJobs.length} Videos</p>
      </div>
      <div class="toolbar">
        <button type="button" class="btn active" data-view="compare">Before / After Slider</button>
        <button type="button" class="btn" data-view="grid">Multi-View Sync Grid (${imageJobs.length})</button>
        <button type="button" class="btn" id="btnPrint">Print / PDF</button>
      </div>
    </header>

    <section id="compareView" class="grid-compare">
      ${cardsHtml || '<p class="subtitle">No completed still renders yet.</p>'}
      ${videosHtml}
    </section>

    <section id="gridView" class="grid-multiview hidden">
      ${gridItemsHtml || '<p class="subtitle">No completed still renders yet.</p>'}
    </section>
  </main>

  <dialog id="lightbox" class="lightbox">
    <div class="lb-head">
      <strong id="lbTitle"></strong>
      <button type="button" class="btn-mini" id="lbClose">Close</button>
    </div>
    <img id="lbImg" src="" alt="Preview" />
  </dialog>

  <script>
    document.querySelectorAll('[data-slider]').forEach((stage) => {
      const range = stage.querySelector('.slider');
      const clip = stage.querySelector('.before-clip');
      range.addEventListener('input', () => { clip.style.width = range.value + '%'; });
    });

    const compareView = document.getElementById('compareView');
    const gridView = document.getElementById('gridView');
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-view]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const mode = btn.getAttribute('data-view');
        compareView.classList.toggle('hidden', mode !== 'compare');
        gridView.classList.toggle('hidden', mode !== 'grid');
      });
    });

    document.getElementById('btnPrint').addEventListener('click', () => window.print());

    const lb = document.getElementById('lightbox');
    const lbImg = document.getElementById('lbImg');
    const lbTitle = document.getElementById('lbTitle');
    document.querySelectorAll('[data-zoom]').forEach((el) => {
      el.addEventListener('click', () => {
        lbImg.src = el.getAttribute('data-zoom');
        lbTitle.textContent = el.getAttribute('data-title') || '';
        lb.showModal();
      });
    });
    document.getElementById('lbClose').addEventListener('click', () => lb.close());
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
  </script>
</body>
</html>`;

  fs.writeFileSync(galleryPath, html, 'utf8');
  return galleryPath;
}
