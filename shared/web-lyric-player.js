/* Shared YouTube clock: no guessed elapsed-time counter and no automatic play. */
(function (root) {
  'use strict';
  let apiPromise;
  function api() {
    if (root.YT?.Player) return Promise.resolve(root.YT);
    if (!apiPromise) apiPromise = new Promise((resolve, reject) => {
      const previous = root.onYouTubeIframeAPIReady;
      const timeout = setTimeout(() => reject(new Error('YouTube did not load. Lyrics remain readable.')), 15000);
      root.onYouTubeIframeAPIReady = () => {
        clearTimeout(timeout);
        try { previous?.(); } finally { resolve(root.YT); }
      };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.onerror = () => { clearTimeout(timeout); reject(new Error('YouTube could not load.')); };
      document.head.append(script);
    }).catch(error => { apiPromise = null; throw error; });
    return apiPromise;
  }
  function cueAt(cues, time) {
    if (!Number.isFinite(time)) return null;
    for (let i = cues.length - 1; i >= 0; i--) {
      const cue = cues[i];
      if (Number.isFinite(cue.start) && Number.isFinite(cue.end) && cue.start <= time) return cue;
    }
    return null;
  }
  async function connect(iframe, onTime, onError = () => {}) {
    const YT = await api();
    const src = new URL(iframe.src, location.href);
    src.searchParams.set('enablejsapi', '1');
    src.searchParams.set('origin', location.origin);
    src.searchParams.set('playsinline', '1');
    iframe.loading = 'eager';
    if (iframe.src !== src.href) iframe.src = src.href;
    // YouTube renames the frame "YouTube video player"; the page's own title says which video it is.
    const title = iframe.title;
    const keepTitle = () => { if (title) iframe.title = title; };
    let player, timer, pendingSeek = null, pendingPlay = false, ready = false, destroyed = false, failed = false;
    function seek(time, play = false) {
      if (destroyed || failed || !Number.isFinite(time)) return;
      if (!ready) { pendingSeek = { time, play }; return; }
      player.seekTo(time, true);
      if (play) player.playVideo();
      tick();
    }
    function tick() {
      if (ready && !document.hidden) onTime(player.getCurrentTime(), player.getPlayerState());
    }
    let readyTimeout;
    function fail(error) {
      if (failed || destroyed) return;
      failed = true; ready = false;
      clearTimeout(readyTimeout); clearInterval(timer);
      onError(error);
    }
    player = new YT.Player(iframe, { events: {
      onReady() {
        if (failed || destroyed) return;
        clearTimeout(readyTimeout);
        ready = true;
        keepTitle();
        if (pendingSeek) { const request = pendingSeek; pendingSeek = null; seek(request.time, request.play); }
        else if (pendingPlay) player.playVideo();
        pendingPlay = false;
        tick(); timer = setInterval(tick, 200);
      },
      onStateChange: tick,
      onError(event) {
        const reasons = {100:'The video is unavailable or private.', 101:'The owner does not allow embedded playback.',
          150:'The owner does not allow embedded playback.', 153:'YouTube did not receive a valid player referrer.'};
        fail(new Error((reasons[event.data] || 'This YouTube video cannot be played here.') + ` (YouTube ${event.data})`));
      },
    } });
    keepTitle();
    readyTimeout = setTimeout(() => {
      if (!ready) fail(new Error('YouTube did not respond. Press Play to retry.'));
    }, 20000);
    const visibility = () => tick();
    // A cached page resumes this same player and its clock when navigating Back.
    const pageHide = event => { if (!event.persisted) destroy(); };
    document.addEventListener('visibilitychange', visibility);
    const destroy = () => {
      if (destroyed) return;
      destroyed = true; ready = false; clearTimeout(readyTimeout); clearInterval(timer); document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pageHide); player.destroy();
    };
    window.addEventListener('pagehide', pageHide);
    return { time: () => ready ? player.getCurrentTime() : null,
      duration: () => ready ? player.getDuration() : null,
      seek, destroy,
      // Play when paused or ended, pause when playing. Before the player is ready, play once it is.
      toggle() {
        if (destroyed || failed) return;
        if (!ready) { pendingPlay = true; return; }
        if (player.getPlayerState() === 1) player.pauseVideo(); else player.playVideo();
      },
      // Through the API: once a player is connected, YouTube ignores raw postMessage commands.
      pause: () => { if (ready && !destroyed) player.pauseVideo(); } };
  }
  const exports = { cueAt, connect };
  if (typeof module !== 'undefined') module.exports = exports;
  root.TliLyricPlayer = exports;
})(typeof window !== 'undefined' ? window : globalThis);
