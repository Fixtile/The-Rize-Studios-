const grid = document.getElementById("appGrid");
const apps = Array.isArray(window.STUDIO_APPS) ? window.STUDIO_APPS : [];
document.getElementById("year").textContent = new Date().getFullYear();
document.getElementById("appCount").textContent = `${apps.length} ${apps.length === 1 ? "app" : "apps"}`;
if (!apps.length) {
  grid.innerHTML = '<div class="empty-state">Our apps will appear here soon. Check back for updates.</div>';
} else {
  grid.innerHTML = apps.map(app => {
    const action = app.downloadUrl
      ? `<a class="app-link" href="${escapeHtml(app.downloadUrl)}" target="_blank" rel="noopener">Download ↗</a>`
      : `<span class="app-link">${escapeHtml(app.status || "COMING SOON")}</span>`;
    return `<article class="app-card">
      <div class="app-top"><div class="app-icon">${escapeHtml(app.icon || "✦")}</div>
      <div><h3>${escapeHtml(app.name || "Untitled app")}</h3><span class="app-status">${escapeHtml(app.status || "AVAILABLE")}</span></div></div>
      <p>${escapeHtml(app.description || "")}</p>
      <div class="app-bottom"><span class="free-label">${escapeHtml(app.accessLabel || "FREE") } · ${escapeHtml(app.category || "APP")}</span>${action}</div>
    </article>`;
  }).join("");
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
const toggle = document.getElementById("menuToggle");
const nav = document.getElementById("mainNav");
toggle.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
});
nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false");
}));
