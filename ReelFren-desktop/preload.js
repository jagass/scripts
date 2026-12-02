// Pune in pagina scripturile aplicatiei (redare HLS, filtru, reclame, ecran complet, tastatura)
// inainte de scripturile site-ului. Pe pagina de verificare Cloudflare aplicatia nu trimite nimic
// (vezi main.js), ca verificarea sa treaca normal.
const { ipcRenderer, webFrame } = require('electron');

const code = ipcRenderer.sendSync('rf:scripts');
if (code) webFrame.executeJavaScript(code).catch(() => {});

window.addEventListener('message', (e) => {
  if (e.source !== window || !e.data || typeof e.data.__rfOut !== 'string') return;
  const m = e.data.__rfOut;
  if (m === 'fs:enter') ipcRenderer.send('rf:fs', true);
  else if (m === 'fs:exit') ipcRenderer.send('rf:fs', false);
  else if (m.indexOf('click:') === 0) ipcRenderer.send('rf:click', m.slice(6));
  else if (m.indexOf('open:') === 0) ipcRenderer.send('rf:open', m.slice(5));
  else if (m === 'adblock:toggle') ipcRenderer.send('rf:adblock');
  else if (m === 'nav:back') ipcRenderer.send('rf:back');
  else if (m.indexOf('fd:') === 0) ipcRenderer.send('rf:fd', m); // FreeDrama: notificari filme noi // butonul "Inapoi" din pagina
  else if (m.indexOf('pg:') === 0 || m.indexOf('pe:') === 0) ipcRenderer.send('rf:pg', m); // progresul filmului (DramaFren)
  else if (m.indexOf('hub:') === 0) ipcRenderer.send('rf:hub', m); // DramaFren: filme gasite, comenzi din lista
});

// mesajele aplicatiei catre pagina (lista DramaFren)
ipcRenderer.on('rf:in', (e, m) => window.postMessage({ __rfIn: m }, '*'));
