
const SUPABASE_URL = "https://ihflmgqeliguqsucsgkr.supabase.co";
const SUPABASE_KEY = "sb_publishable_EWL1mQ_0s1azA3CrOcGY3A_FVVdCFha";

const client = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const grid = document.getElementById("appGrid");
const appCount = document.getElementById("appCount");
const year = document.getElementById("year");

year.textContent = new Date().getFullYear();

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

async function loadPublicApps() {
  grid.innerHTML = '<div class="empty-state">Loading apps...</div>';

  const { data, error } = await client
    .from("apps")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    grid.innerHTML = '<div class="empty-state">Unable to load apps. Please try again later.</div>';
    appCount.textContent = "Apps";
    console.error("App loading error:", error.message);
    return;
  }

  appCount.textContent = `${data.length} ${data.length === 1 ? "app" : "apps"}`;

  if (!data.length) {
    grid.innerHTML = '<div class="empty-state">Our apps will appear here soon. Check back for updates.</div>';
    return;
  }

  grid.innerHTML = data.map(app => {
    const paid = app.pricing_type === "PAID";
    const action = !paid && app.status === "AVAILABLE" && /^https:\/\//i.test(app.download_url || "")
      ? `<a class="app-link" href="${escapeHtml(app.download_url)}" target="_blank" rel="noopener noreferrer">Download ↗</a>`
      : paid && app.status === "AVAILABLE"
      ? `<a class="app-link" href="mailto:therizestudios@gmail.com?subject=${encodeURIComponent("Buy " + app.name)}">Buy Now (email us)</a>`
      : `<span class="app-link">${escapeHtml(app.status || "COMING SOON")}</span>`;

    return `
      <article class="app-card">
        <div class="app-top">
          <div class="app-icon">${/^https:\/\//i.test(app.icon || "") ? `<img src="${escapeHtml(app.icon)}" alt="" width="55" height="55">` : escapeHtml(app.icon || "✦")}</div>
          <div>
            <h3>${escapeHtml(app.name || "Untitled app")}</h3>
            <span class="app-status">${escapeHtml(app.status || "AVAILABLE")}</span>
          </div>
        </div>
        <p>${escapeHtml(app.description || "")}</p>
        <div class="app-bottom">
          <span class="free-label">${paid ? "₹" + escapeHtml(app.price) : "FREE"} · ${escapeHtml(app.category || "APP")}</span>
          ${action}
        </div>
      </article>
    `;
  }).join("");
}

loadPublicApps();

const toggle = document.getElementById("menuToggle");
const nav = document.getElementById("mainNav");

toggle.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  toggle.setAttribute("aria-expanded", String(open));
});

nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  nav.classList.remove("open");
  toggle.setAttribute("aria-expanded", "false");
}));
