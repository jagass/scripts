// Pe pagina unui film lasă vizibil doar playerul YouTube. Restul site-ului (pagina de cont, conectarea) rămâne neschimbat.
(() => {
  if (location.hostname !== "www.youtube.com" || window.top !== window) return;
  const css = `
    html.doar-film, html.doar-film body { overflow: hidden !important; background: #000 !important; }
    html.doar-film #masthead-container, html.doar-film #secondary, html.doar-film #below,
    html.doar-film #comments, html.doar-film #guide, html.doar-film #fixed-side-menu, html.doar-film tp-yt-app-drawer,
    html.doar-film ytd-miniplayer { display: none !important; }
    html.doar-film #movie_player { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; z-index: 2000 !important; border-radius: 0 !important; background: #000 !important; }
    html.doar-film #movie_player .html5-video-container { width: 100% !important; height: 100% !important; }
    html.doar-film #movie_player video.html5-main-video { left: 0 !important; top: 0 !important; width: 100% !important; height: 100% !important; object-fit: contain !important; }
    /* sugestiile de alte filme din interiorul playerului */
    html.doar-film #movie_player :is(.ytp-endscreen-content, .ytp-fullscreen-grid, .ytp-ce-element, .ytp-pause-overlay, .ytp-autonav-endscreen, .ytp-suggestion-set, .ytp-next-button, .ytp-prev-button, .ytp-miniplayer-button, .ytp-size-button, .ytp-autonav-toggle) { display: none !important; }`;
  const aplica = () => {
    const r = document.documentElement;
    if (!r) return;
    if (!document.getElementById("doar-film-css")) r.append(Object.assign(document.createElement("style"), { id: "doar-film-css", textContent: css }));
    const film = location.pathname === "/watch";
    if (r.classList.contains("doar-film") !== film) { r.classList.toggle("doar-film", film); dispatchEvent(new Event("resize")); }
    if (film) document.querySelector('.ytp-autonav-toggle-button[aria-checked="true"]')?.click();   // fără trecere automată la alt film
  };
  aplica();
  document.addEventListener("DOMContentLoaded", aplica);
  document.addEventListener("yt-navigate-finish", aplica);
  setInterval(aplica, 1000);
})();
