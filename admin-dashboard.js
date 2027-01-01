
const SUPABASE_URL = "https://ihflmgqeliguqsucsgkr.supabase.co";
const SUPABASE_KEY = "sb_publishable_EWL1mQ_0s1azA3CrOcGY3A_FVVdCFha";

const client = supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const appList = document.getElementById("adminAppList");
const totalApps = document.getElementById("totalApps");
const logoutButton = document.getElementById("logoutButton");
const addAppButton = document.getElementById("addAppButton");

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

async function checkAdmin() {
  const { data: { user }, error } = await client.auth.getUser();

  if (error || !user) {
    window.location.replace("admin.html");
    return false;
  }

  const { data: admin, error: adminError } = await client
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminError || !admin) {
    await client.auth.signOut();
    window.location.replace("admin.html");
    return false;
  }

  return true;
}

async function loadApps() {
  appList.textContent = "Loading apps...";

  const { data, error } = await client
    .from("apps")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    appList.textContent = "Unable to load apps. Please check database access.";
    totalApps.textContent = "—";
    return;
  }

  totalApps.textContent = data.length;

  if (!data.length) {
    appList.textContent = "No apps added yet.";
    return;
  }

  appList.innerHTML = data.map(app => `
    <article class="admin-app-card">
      <h3>${escapeHtml(app.icon || "✦")} ${escapeHtml(app.name)}</h3>
      <p>${escapeHtml(app.category || "APP")}</p>
      <p>Status: ${escapeHtml(app.status || "COMING SOON")}</p>
      <p>${escapeHtml(app.description || "")}</p>
    </article>
  `).join("");
}

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;

  const { error } = await client.auth.signOut();

  if (error) {
    alert("Logout failed. Please try again.");
    logoutButton.disabled = false;
    return;
  }

  window.location.replace("admin.html");
});

addAppButton.addEventListener("click", () => {
  alert("The Add New App form will be added in the next step.");
});

async function startDashboard() {
  const isAdmin = await checkAdmin();

  if (isAdmin) {
    await loadApps();
  }
}

startDashboard();
