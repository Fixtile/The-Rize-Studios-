
const SUPABASE_URL = "https://ihflmgqeliguqsucsgkr.supabase.co";
const SUPABASE_KEY = "sb_publishable_EWL1mQ_0s1azA3CrOcGY3A_FVVdCFha";

const client = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const appList = document.getElementById("adminAppList");
const totalApps = document.getElementById("totalApps");
const logoutButton = document.getElementById("logoutButton");
const addAppButton = document.getElementById("addAppButton");

const addAppForm = document.getElementById("addAppForm");
const newAppForm = document.getElementById("newAppForm");
const cancelAppButton = document.getElementById("cancelAppButton");
const saveAppButton = document.getElementById("saveAppButton");
const formMessage = document.getElementById("formMessage");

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
    appList.textContent = "Unable to load apps.";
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
      <p>${escapeHtml(app.access_label || "FREE")}</p>
    </article>
  `).join("");
}

addAppButton.addEventListener("click", () => {
  addAppForm.hidden = false;
  formMessage.textContent = "";
});

cancelAppButton.addEventListener("click", () => {
  addAppForm.hidden = true;
  newAppForm.reset();
  formMessage.textContent = "";
});

newAppForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  saveAppButton.disabled = true;
  saveAppButton.textContent = "Saving...";
  formMessage.textContent = "";

  const app = {
    name: document.getElementById("appName").value.trim(),
    category: document.getElementById("appCategory").value.trim(),
    description: document.getElementById("appDescription").value.trim(),
    icon: document.getElementById("appIcon").value.trim() || "✦",
    status: document.getElementById("appStatus").value,
    access_label: document.getElementById("appAccess").value,
    download_url: document.getElementById("appDownload").value.trim() || null
  };

  try {
    if (!app.name || !app.category || !app.description) {
      throw new Error("Please fill all required fields.");
    }

    if (app.download_url) {
      const url = new URL(app.download_url);

      if (url.protocol !== "https:") {
        throw new Error("Download URL must use HTTPS.");
      }
    }

    const { error } = await client
      .from("apps")
      .insert([app]);

    if (error) throw error;

    formMessage.textContent = "App added successfully!";
    formMessage.style.color = "#8ee6a0";

    newAppForm.reset();
    addAppForm.hidden = true;

    await loadApps();

  } catch (error) {
    formMessage.textContent = error.message || "Unable to save app.";
    formMessage.style.color = "#ffb6b6";
  } finally {
    saveAppButton.disabled = false;
    saveAppButton.textContent = "Save App";
  }
});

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

async function startDashboard() {
  const isAdmin = await checkAdmin();

  if (isAdmin) {
    await loadApps();
  }
}

startDashboard();
