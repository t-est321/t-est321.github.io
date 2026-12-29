/* Small shared helpers and accessible navigation for local Site Hub programs. */
(function () {
  'use strict';
  if (window.ProgramSupport) return;
  const live = document.createElement('div');
  live.className = 'program-shell-live';
  live.id = 'programShellStatus';
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  live.setAttribute('aria-atomic', 'true');
  document.body.appendChild(live);
  let announceTimer = 0;
  function announce(message) {
    live.textContent = '';
    window.clearTimeout(announceTimer);
    announceTimer = window.setTimeout(function () { live.textContent = String(message || ''); }, 25);
  }
  function safeFilename(name, fallback) {
    const cleaned = String(name || fallback || 'download').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim();
    return (cleaned || fallback || 'download').slice(0, 120);
  }
  async function copyText(text) {
    const value = String(text == null ? '' : text);
    if (!value) throw new Error('There is nothing to copy.');
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function' && window.isSecureContext) {
      try { await navigator.clipboard.writeText(value); announce('Copied to clipboard.'); return true; } catch (error) { /* use the local fallback */ }
    }
    const active = document.activeElement;
    const selection = window.getSelection ? window.getSelection() : null;
    const previousSelection = selection && selection.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
    const field = document.createElement('textarea');
    field.value = value;
    field.setAttribute('readonly', '');
    field.setAttribute('aria-hidden', 'true');
    field.style.cssText = 'position:fixed;left:-10000px;top:0;opacity:0;pointer-events:none';
    document.body.appendChild(field);
    field.focus({ preventScroll: true });
    field.select();
    let copied = false;
    try { copied = Boolean(document.execCommand && document.execCommand('copy')); } catch (error) { copied = false; }
    field.remove();
    if (active && active.isConnected && typeof active.focus === 'function') active.focus({ preventScroll: true });
    if (previousSelection && selection) {
      try { selection.removeAllRanges(); selection.addRange(previousSelection); } catch (error) { /* selection may no longer be valid */ }
    }
    if (!copied) throw new Error('Clipboard access was blocked. Select the text and copy it manually.');
    announce('Copied to clipboard.');
    return true;
  }
  function downloadBlob(blob, filename) {
    if (!(blob instanceof Blob)) throw new TypeError('A downloadable Blob is required.');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeFilename(filename, 'download');
    link.rel = 'noopener';
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }
  async function readJsonFile(file, maximumBytes) {
    const limit = Number.isFinite(maximumBytes) && maximumBytes > 0 ? maximumBytes : 2 * 1024 * 1024;
    if (!file) throw new Error('Choose a file first.');
    if (file.size > limit) throw new Error('File is larger than the ' + Math.round(limit / 1024 / 1024) + ' MiB import limit.');
    const text = typeof file.text === 'function' ? await file.text() : await new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(reader.error || new Error('Could not read the selected file.')); };
      reader.readAsText(file);
    });
    return JSON.parse(text);
  }
  function readStoredJson(key, fallback) {
    try {
      const text = localStorage.getItem(String(key));
      return text == null ? fallback : JSON.parse(text);
    } catch (error) { return fallback; }
  }
  function writeStoredJson(key, value) {
    try { localStorage.setItem(String(key), JSON.stringify(value)); return true; }
    catch (error) { announce('Browser storage is unavailable or full. Export a backup before continuing.'); return false; }
  }
  function clampNumber(value, minimum, maximum, fallback) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.min(maximum, Math.max(minimum, number)) : fallback;
  }
  window.ProgramSupport = Object.freeze({
    announce: announce,
    copyText: copyText,
    downloadBlob: downloadBlob,
    readJsonFile: readJsonFile,
    readStoredJson: readStoredJson,
    writeStoredJson: writeStoredJson,
    clampNumber: clampNumber,
    safeFilename: safeFilename
  });
  const accent = document.querySelector('meta[name="theme-color"]');
  if (accent && /^#[0-9a-f]{6}$/i.test(accent.content)) document.documentElement.style.setProperty('--program-accent', accent.content);
  // No global floating toolbar: the ten standalone apps keep their original, app-specific headers.
  // Shared accessibility, file, announcement and error helpers remain available through ProgramSupport.
  window.addEventListener('error', function () {
    announce('A script error occurred. Please save or export recent work, then reload the page.');
  });
  window.addEventListener('unhandledrejection', function () {
    announce('An operation could not complete. Check the selected data and try again.');
  });
})();
