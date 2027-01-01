const SUPABASE_URL = "https://ihflmgqeliguqsucsgkr.supabase.co";
const SUPABASE_KEY = "sb_publishable_EWL1mQ_0s1azA3CrOcGY3A_FVVdCFha";

const client = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const appList = document.getElementById("adminAppList");
const totalApps = document.getElementById("totalApps");
const availableApps = document.getElementById("availableApps");
const comingSoonApps = document.getElementById("comingSoonApps");

const logoutButton = document.getElementById("logoutButton");
const addAppButton = document.getElementById("addAppButton");
const addAppForm = document.getElementById("addAppForm");
const newAppForm = document.getElementById("newAppForm");
const cancelAppButton = document.getElementById("cancelAppButton");
const saveAppButton = document.getElementById("saveAppButton");
const formMessage = document.getElementById("formMessage");
const appFormTitle = document.getElementById("appFormTitle");
const appSearch = document.getElementById("appSearch");

let editingAppId = null;
let allApps = [];
let adminSessionCheck = null;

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

async function logAdminActivity(action, appName = "", details = "") {
  try {
    const { data: { user }, error } = await client.auth.getUser();

    if (error || !user) return;

    const { error: logError } = await client
      .from("admin_activity_logs")
      .insert([{
        action: action,
        app_name: appName,
        details: details
      }]);

    if (logError) {
      console.error("Activity log error:", logError.message);
    }
  } catch (error) {
    console.error("Activity logging failed:", error);
  }
}

function showMessage(message, success = false) {
  formMessage.textContent = message;
  formMessage.style.color = success ? "#8ee6a0" : "#ffb6b6";
}

function resetForm() {
  editingAppId = null;
  newAppForm.reset();
  appFormTitle.textContent = "Add New App";
  saveAppButton.textContent = "Save App";
  formMessage.textContent = "";
  addAppForm.hidden = true;
}

function updateStats(apps) {
  totalApps.textContent = apps.length;

  availableApps.textContent = apps.filter(
    app => app.status === "AVAILABLE"
  ).length;

  comingSoonApps.textContent = apps.filter(
    app => app.status === "COMING SOON"
  ).length;
}

function renderApps(apps) {
  if (!apps.length) {
    appList.innerHTML = '<div class="empty-state">No matching apps found.</div>';
    return;
  }

  appList.innerHTML = apps.map(app => `
    <article class="admin-app-card">
      <h3>${escapeHtml(app.icon || "✦")} ${escapeHtml(app.name)}</h3>
      <p>Category: ${escapeHtml(app.category || "APP")}</p>
      <p>Status: ${escapeHtml(app.status || "COMING SOON")}</p>
      <p>${escapeHtml(app.description || "")}</p>
      <p>Access: ${escapeHtml(app.access_label || "FREE")}</p>
      <div class="admin-actions">
        <button type="button" data-edit-id="${escapeHtml(app.id)}">Edit</button>
        <button type="button" class="delete-btn" data-delete-id="${escapeHtml(app.id)}">Delete</button>
      </div>
    </article>
  `).join("");

  appList.querySelectorAll("[data-edit-id]").forEach(button => {
    button.addEventListener("click", () => {
      openEditForm(button.dataset.editId);
    });
  });

  appList.querySelectorAll("[data-delete-id]").forEach(button => {
    button.addEventListener("click", () => {
      deleteApp(button.dataset.deleteId);
    });
  });
}

async function loadApps() {
  appList.textContent = "Loading apps...";

  const { data, error } = await client
    .from("apps")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    appList.textContent = "Unable to load apps.";
    console.error("Load error:", error.message);
    return;
  }

  allApps = data || [];
  updateStats(allApps);
  filterApps();
}

function filterApps() {
  const query = appSearch.value.trim().toLowerCase();

  const filtered = allApps.filter(app =>
    String(app.name || "").toLowerCase().includes(query) ||
    String(app.category || "").toLowerCase().includes(query)
  );

  renderApps(filtered);
}

function openEditForm(id) {
  const app = allApps.find(item => String(item.id) === String(id));
  if (!app) return;

  editingAppId = app.id;

  document.getElementById("appName").value = app.name || "";
  document.getElementById("appCategory").value = app.category || "";
  document.getElementById("appDescription").value = app.description || "";
  document.getElementById("appIcon").value = app.icon || "";
  document.getElementById("appStatus").value = app.status || "COMING SOON";
  document.getElementById("appAccess").value = app.access_label || "FREE";
  document.getElementById("appDownload").value = app.download_url || "";

  appFormTitle.textContent = "Edit App";
  saveAppButton.textContent = "Update App";
  formMessage.textContent = "";

  addAppForm.hidden = false;
  addAppForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteApp(id) {
  const app = allApps.find(item => String(item.id) === String(id));
  if (!app) return;

  const confirmed = confirm(
    `Are you sure you want to delete "${app.name}"? This cannot be undone.`
  );

  if (!confirmed) return;

  const { error } = await client
    .from("apps")
    .delete()
    .eq("id", id);

  if (error) {
    alert("Unable to delete app: " + error.message);
    return;
  }

  await logAdminActivity("DELETE_APP", app.name, "App deleted");
  await loadApps();

  alert("App deleted successfully.");
}

addAppButton.addEventListener("click", () => {
  resetForm();
  appFormTitle.textContent = "Add New App";
  addAppForm.hidden = false;
  addAppForm.scrollIntoView({ behavior: "smooth", block: "start" });
});

cancelAppButton.addEventListener("click", resetForm);

appSearch.addEventListener("input", filterApps);

newAppForm.addEventListener("submit", async event => {
  event.preventDefault();

  const wasEditing = editingAppId !== null;

  saveAppButton.disabled = true;
  saveAppButton.textContent = wasEditing ? "Updating..." : "Saving...";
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

    let result;

    if (wasEditing) {
      result = await client
        .from("apps")
        .update(app)
        .eq("id", editingAppId)
        .select("id");
    } else {
      result = await client
        .from("apps")
        .insert([app])
        .select("id");
    }

    if (result.error) throw result.error;

    if (!result.data || result.data.length === 0) {
      throw new Error("No app was changed. Check admin database permissions.");
    }

    await logAdminActivity(
      wasEditing ? "EDIT_APP" : "ADD_APP",
      app.name,
      wasEditing ? "App updated" : "App added"
    );

    const successMessage = wasEditing
      ? "App updated successfully!"
      : "App added successfully!";

    await loadApps();
    resetForm();
    alert(successMessage);

  } catch (error) {
    showMessage(error.message || "Unable to save app.");
  } finally {
    saveAppButton.disabled = false;
    saveAppButton.textContent = "Save App";
  }
});

logoutButton.addEventListener("click", async () => {
  logoutButton.disabled = true;

  await logAdminActivity("LOGOUT", "", "Admin logged out");

  const { error } = await client.auth.signOut();

  if (error) {
    alert("Logout failed. Please try again.");
    logoutButton.disabled = false;
    return;
  }

  window.location.replace("admin.html");
});

function startSessionMonitoring() {
  if (adminSessionCheck) {
    clearInterval(adminSessionCheck);
  }

  adminSessionCheck = setInterval(async () => {
    const isAdmin = await checkAdmin();

    if (!isAdmin) {
      clearInterval(adminSessionCheck);
      adminSessionCheck = null;
    }
  }, 60000);
}

window.addEventListener("pagehide", () => {
  if (adminSessionCheck) {
    clearInterval(adminSessionCheck);
  }
});

async function startDashboard() {
  const isAdmin = await checkAdmin();

  if (isAdmin) {
    document.body.style.visibility = "visible";
    startSessionMonitoring();
    await loadApps();
  }
}

startDashboard();
