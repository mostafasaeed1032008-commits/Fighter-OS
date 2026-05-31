/**
 * media.js
 * ─────────────────────────────────────────────────────────────
 * Media system: URL normalisation, type detection, gallery rendering.
 *
 * Supported media types (auto-detected, no schema changes needed):
 *   • Local images       media/images/pushup.jpg
 *   • Local videos       media/videos/pushup.mp4
 *   • External images    https://example.com/image.jpg
 *   • YouTube embeds     https://www.youtube.com/embed/...
 *   • YouTube share      https://youtu.be/...
 *   • YouTube watch      https://www.youtube.com/watch?v=...
 *   • Google Drive       https://drive.google.com/file/d/.../view
 *   • Google Drive open  https://drive.google.com/open?id=...
 *   • Dropbox            https://www.dropbox.com/s/...
 *   • Cloudinary         https://res.cloudinary.com/...
 *   • GitHub raw         https://raw.githubusercontent.com/...
 */

const Media = (() => {

  // ── URL Normalisation ──────────────────────────────────────

  /**
   * Convert any Google Drive share/view URL into a direct-embed URL.
   * Supports:
   *   /file/d/{id}/view  → embed using /uc?export=view
   *   open?id={id}       → embed using /uc?export=view
   *   /d/{id}/           → embed using /uc?export=view
   */
  function normaliseGoogleDrive(url) {
    // /file/d/{id}/view or /file/d/{id}/preview
    let match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match) return `https://drive.google.com/uc?export=view&id=${match[1]}`;

    // open?id={id}
    match = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (match) return `https://drive.google.com/uc?export=view&id=${match[1]}`;

    // /d/{id}/ pattern (Docs/Sheets share links reused for Drive)
    match = url.match(/\/d\/([a-zA-Z0-9_-]+)\//);
    if (match) return `https://drive.google.com/uc?export=view&id=${match[1]}`;

    // Already a /uc?... link — return as-is
    return url;
  }

  /**
   * Convert any YouTube URL format into an embed URL.
   * Supports: watch?v=, youtu.be/, /embed/ (already correct).
   */
  function normaliseYouTube(url) {
    if (url.includes('/embed/')) return url;

    let match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    if (match) return `https://www.youtube.com/embed/${match[1]}`;

    return url;
  }

  /**
   * Convert a Dropbox share URL to a direct-view URL.
   * Replaces ?dl=0 with ?raw=1 for direct embedding.
   */
  function normaliseDropbox(url) {
    return url.replace('www.dropbox.com', 'dl.dropboxusercontent.com')
              .replace('?dl=0', '')
              .replace('?dl=1', '');
  }

  /**
   * Master URL normaliser. Detects the service and converts to embeddable URL.
   * Returns { url: string, type: 'image'|'video'|'youtube'|'unknown' }
   */
  function normaliseUrl(raw) {
    if (!raw || typeof raw !== 'string') return { url: '', type: 'unknown' };
    const url = raw.trim();

    if (isGoogleDriveUrl(url)) {
      return { url: normaliseGoogleDrive(url), type: 'image' };
    }
    if (isYouTubeUrl(url)) {
      return { url: normaliseYouTube(url), type: 'youtube' };
    }
    if (isDropboxUrl(url)) {
      return { url: normaliseDropbox(url), type: 'image' };
    }
    if (isVideoUrl(url)) {
      return { url, type: 'video' };
    }
    if (isImageUrl(url)) {
      return { url, type: 'image' };
    }

    // Fallback: try to serve as image
    return { url, type: 'image' };
  }

  // ── Type Detection ─────────────────────────────────────────

  function isGoogleDriveUrl(url) {
    return url.includes('drive.google.com');
  }

  function isYouTubeUrl(url) {
    return url.includes('youtube.com') || url.includes('youtu.be');
  }

  function isDropboxUrl(url) {
    return url.includes('dropbox.com') || url.includes('dropboxusercontent.com');
  }

  function isVideoUrl(url) {
    return /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url);
  }

  function isImageUrl(url) {
    return /\.(jpg|jpeg|png|gif|webp|svg|avif)(\?|$)/i.test(url)
      || url.includes('cloudinary.com')
      || url.includes('raw.githubusercontent.com')
      || url.includes('/uc?export=view');
  }

  // ── Gallery Rendering ──────────────────────────────────────

  /**
   * Render a full media gallery for an exercise.
   * @param {Object} mediaObj - exercise.media { thumbnail, images[], videos[] }
   * @returns {string} HTML string
   */
  function renderGallery(mediaObj) {
    if (!mediaObj) return '';

    const images = (mediaObj.images || []).filter(Boolean);
    const videos = (mediaObj.videos || []).filter(Boolean);

    if (!images.length && !videos.length) return '';

    let html = `<div class="media-section">`;

    if (images.length) {
      html += `<div class="media-label">Images</div>`;
      html += `<div class="media-gallery">`;
      images.forEach(src => { html += renderImageItem(src); });
      html += `</div>`;
    }

    if (videos.length) {
      html += `<div class="media-label" style="margin-top:14px">Videos</div>`;
      html += `<div class="media-gallery">`;
      videos.forEach(src => { html += renderVideoItem(src); });
      html += `</div>`;
    }

    html += `</div>`;
    return html;
  }

  /**
   * Render a single image item, handling all URL types.
   */
  function renderImageItem(raw) {
    const { url } = normaliseUrl(raw);
    return `<div class="media-thumb" onclick="Media.openLightbox('${escAttr(url)}','image')">
      <img
        src="${escAttr(url)}"
        alt="Exercise media"
        loading="lazy"
        onerror="this.closest('.media-thumb').classList.add('media-error')"
      >
      <div class="media-thumb-err">⚠ Failed to load</div>
    </div>`;
  }

  /**
   * Render a single video item — MP4, YouTube embed, or Google Drive video.
   */
  function renderVideoItem(raw) {
    const { url, type } = normaliseUrl(raw);

    if (type === 'youtube') {
      return `<div class="media-thumb media-thumb--video">
        <iframe
          src="${escAttr(url)}"
          frameborder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
          loading="lazy"
        ></iframe>
      </div>`;
    }

    // MP4 / local video
    return `<div class="media-thumb media-thumb--video">
      <video src="${escAttr(url)}" controls preload="metadata" style="width:100%;height:100%;object-fit:cover"></video>
    </div>`;
  }

  /**
   * Render just the thumbnail for an exercise card.
   * Falls back to a placeholder if no thumbnail.
   */
  function renderThumbnail(mediaObj, altText = 'Exercise') {
    const src = mediaObj?.thumbnail
      || (mediaObj?.images && mediaObj.images[0])
      || '';

    if (!src) return `<div class="ex-thumb-placeholder" aria-hidden="true">🥊</div>`;

    const { url } = normaliseUrl(src);
    return `<img
      src="${escAttr(url)}"
      alt="${escAttr(altText)}"
      loading="lazy"
      onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"
    ><div class="ex-thumb-placeholder" style="display:none" aria-hidden="true">🥊</div>`;
  }

  // ── Lightbox ───────────────────────────────────────────────

  function openLightbox(url, type) {
    const overlay = document.getElementById('lightbox');
    const inner   = document.getElementById('lightbox-inner');
    if (!overlay || !inner) return;

    if (type === 'image') {
      inner.innerHTML = `<img src="${escAttr(url)}" style="max-width:90vw;max-height:85vh;border-radius:8px">`;
    } else {
      inner.innerHTML = `<video src="${escAttr(url)}" controls autoplay style="max-width:90vw;max-height:85vh;border-radius:8px"></video>`;
    }
    overlay.classList.add('open');
  }

  function closeLightbox() {
    const overlay = document.getElementById('lightbox');
    if (overlay) overlay.classList.remove('open');
  }

  // ── Utility ────────────────────────────────────────────────

  function escAttr(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // ── Public API ────────────────────────────────────────────

  return {
    normaliseUrl,
    normaliseGoogleDrive,
    normaliseYouTube,
    isYouTubeUrl,
    isGoogleDriveUrl,
    isVideoUrl,
    isImageUrl,
    renderGallery,
    renderThumbnail,
    renderImageItem,
    renderVideoItem,
    openLightbox,
    closeLightbox,
  };

})();
