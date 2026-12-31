// Pe pagina mobilă a unui film lasă vizibil doar playerul YouTube, cu comenzile și meniurile lui.
(() => {
  if (window.doarFilm || location.hostname !== "m.youtube.com") return;
  window.doarFilm = true;
  const css = `
    html, body { overflow: hidden !important; background: #000 !important; }
    ytm-mobile-topbar-renderer, ytm-pivot-bar-renderer, ytm-watch, ytm-miniplayer, .mobile-topbar-header { display: none !important; }
    #player-container-id { position: fixed !important; inset: 0 !important; width: 100% !important; height: 100% !important; padding: 0 !important; margin: 0 !important; transform: none !important; background: #000 !important; }
    #player-container-id > #player, #player-container-id #player-control-container, #player-container-id #movie_player,
    #player-container-id .html5-video-container { position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important; padding: 0 !important; margin: 0 !important; }
    #movie_player video.html5-main-video { left: 0 !important; top: 0 !important; width: 100% !important; height: 100% !important; object-fit: contain !important; }
    .ytp-pause-overlay, .ytp-cued-thumbnail-overlay, .ytp-endscreen-content, .ytp-ce-element, .ytp-fullscreen-grid, .ytp-suggestion-set, .ytp-autonav-endscreen,
    ytm-autonav-bar, player-autonav-toggle, [class*="player-middle-controls-prev-next"], .fullscreen-more-videos-endpoint, .fullscreen-recommendations-wrapper,
    .fullscreen-watch-next-entrypoint-wrapper { display: none !important; }`;
  let sunet = false;
  const aplica = () => {
    if (!document.documentElement) return;
    if (!document.getElementById("doar-film")) document.documentElement.append(Object.assign(document.createElement("style"), { id: "doar-film", textContent: css }));
    const p = document.getElementById("movie_player");
    if (!sunet && p && p.isMuted && p.getPlayerState() === 1) { sunet = true; p.unMute(); }   // YouTube pornește fără sunet
    document.querySelector('.ytwAutonavToggleButtonHost[aria-pressed="true"]')?.click();   // fără trecere automată la alt film
  };
  aplica();
  setInterval(aplica, 500);
})();
