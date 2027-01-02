const client = supabase.createClient(
  "https://ihflmgqeliguqsucsgkr.supabase.co",
  "sb_publishable_EWL1mQ_0s1azA3CrOcGY3A_FVVdCFha"
);
const $ = id => document.getElementById(id);
const escapeHtml = v => String(v ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const isUrl = v => /^https:\/\//i.test(v || "");
const REQUEST_STATUS = ["PENDING_PAYMENT", "SUBMITTED", "IN_REVIEW", "APPROVED", "REJECTED", "COMPLETED"];
let adminSessionCheck = null;
let apps = [];
let editingId = null;

async function checkAdmin() {
  const { data } = await client.auth.getSession();
  if (data.session) {
    const { data: admin } = await client.from("admin_users").select("user_id")
      .eq("user_id", data.session.user.id).maybeSingle();
    if (admin) return true;
    await client.auth.signOut();
  }
  window.location.replace("admin.html");
  return false;
}

function showSection(id) {
  document.querySelectorAll(".management-section").forEach(s => s.hidden = s.id !== id);
  document.querySelectorAll(".admin-nav button").forEach(b => b.classList.toggle("active", b.dataset.section === id));
}
document.querySelectorAll(".admin-nav button").forEach(b => b.onclick = () => showSection(b.dataset.section));

async function loadList(boxId, table, render) {
  const box = $(boxId);
  const { data, error } = await client.from(table).select("*").order("created_at", { ascending: false });
  if (error) { box.textContent = "Unable to load: " + error.message; return []; }
  box.innerHTML = data.length ? data.map(render).join("") : '<div class="empty-state">Nothing here yet.</div>';
  return data;
}

// Apps
const logActivity = (action, app_name) => client.from("admin_activity_logs").insert({ action, app_name }).then(loadActivityLogs);

function renderApps() {
  const q = $("appSearch").value.toLowerCase();
  const list = apps.filter(a => `${a.name} ${a.category}`.toLowerCase().includes(q));
  $("adminAppList").innerHTML = list.map(a => `
    <article class="admin-app-card">
      <h3>${escapeHtml(a.name)}</h3>
      <p>${escapeHtml(a.category)} | ${escapeHtml(a.status)} | ${a.pricing_type === "PAID" ? "₹" + escapeHtml(a.price) : "FREE"}</p>
      <div class="admin-actions">
        <button data-edit="${a.id}">Edit</button>
        <button data-delete="${a.id}">Delete</button>
      </div>
    </article>`).join("") || '<div class="empty-state">No apps found.</div>';
}

async function loadApps() {
  const { data, error } = await client.from("apps").select("*").order("created_at", { ascending: false });
  if (error) { $("adminAppList").textContent = "Unable to load apps: " + error.message; return; }
  apps = data;
  $("totalApps").textContent = data.length;
  $("availableApps").textContent = data.filter(a => a.status === "AVAILABLE").length;
  $("comingSoonApps").textContent = data.filter(a => a.status === "COMING SOON").length;
  renderApps();
}

function setIcon(url) {
  $("appIcon").value = url || "";
  $("appIconPreview").hidden = !isUrl(url);
  $("appIconPreview").src = isUrl(url) ? url : "";
  $("appIconPlaceholder").hidden = isUrl(url);
}

function openForm(app) {
  editingId = app?.id ?? null;
  $("newAppForm").reset();
  $("appFormTitle").textContent = app ? "Edit App" : "Add New App";
  $("appName").value = app?.name || "";
  $("appCategory").value = app?.category || "";
  $("appDescription").value = app?.description || "";
  $("appStatus").value = app?.status || "COMING SOON";
  $("appPricingType").value = app?.pricing_type || "FREE";
  $("appPrice").value = app?.price || "";
  $("appDownload").value = app?.download_url || "";
  $("priceField").hidden = $("appPricingType").value !== "PAID";
  $("appPrice").disabled = $("priceField").hidden;
  setIcon(app?.icon);
  $("formMessage").textContent = "";
  $("addAppForm").hidden = false;
}

$("addAppButton").onclick = () => openForm();
$("cancelAppButton").onclick = () => $("addAppForm").hidden = true;
$("appSearch").oninput = renderApps;
$("appPricingType").onchange = () => {
  $("priceField").hidden = $("appPricingType").value !== "PAID";
  $("appPrice").disabled = $("priceField").hidden;
};

$("newAppForm").onsubmit = async event => {
  event.preventDefault();
  const button = $("saveAppButton");
  button.disabled = true;
  try {
    const file = $("appIconFile").files[0];
    if (file) {
      const path = `${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error } = await client.storage.from("app-icons").upload(path, file);
      if (error) throw error;
      setIcon(client.storage.from("app-icons").getPublicUrl(path).data.publicUrl);
    }
    const paid = $("appPricingType").value === "PAID";
    const row = {
      name: $("appName").value.trim(),
      category: $("appCategory").value.trim(),
      description: $("appDescription").value.trim(),
      icon: $("appIcon").value || null,
      status: $("appStatus").value,
      pricing_type: paid ? "PAID" : "FREE",
      price: paid ? Number($("appPrice").value) : 0,
      access_label: paid ? "PAID" : "FREE",
      download_url: paid ? null : $("appDownload").value.trim() || null
    };
    const query = editingId ? client.from("apps").update(row).eq("id", editingId) : client.from("apps").insert(row);
    const { error } = await query;
    if (error) throw error;
    await logActivity(editingId ? "App updated" : "App added", row.name);
    $("addAppForm").hidden = true;
    await loadApps();
  } catch (error) {
    $("formMessage").textContent = error.message;
  } finally {
    button.disabled = false;
  }
};

$("adminAppList").onclick = async event => {
  const { edit, delete: del } = event.target.dataset;
  const app = apps.find(a => String(a.id) === (edit || del));
  if (!app) return;
  if (edit) return openForm(app);
  // second tap confirms
  if (!event.target.dataset.sure) { event.target.dataset.sure = 1; event.target.textContent = "Tap again to delete"; return; }
  const { error } = await client.from("apps").delete().eq("id", app.id);
  if (error) return alert(error.message);
  await logActivity("App deleted", app.name);
  loadApps();
};

// Coupons
async function loadCoupons() {
  const data = await loadList("couponList", "coupons", c => `
    <article class="data-card">
      <h3>${escapeHtml(c.code)} (${escapeHtml(c.discount_percent)}%)</h3>
      <button data-id="${c.id}" data-active="${c.is_active}">${c.is_active ? "Deactivate" : "Activate"}</button>
    </article>`);
  $("activeCouponCount").textContent = data.filter(c => c.is_active).length;
}
$("showCouponForm").onclick = () => $("couponFormWrap").hidden = false;
$("cancelCouponButton").onclick = () => $("couponFormWrap").hidden = true;
$("couponForm").onsubmit = async event => {
  event.preventDefault();
  const { error } = await client.from("coupons").insert({
    code: $("couponCode").value.trim().toUpperCase(),
    discount_percent: Number($("couponDiscount").value),
    is_active: $("couponActive").value === "true"
  });
  $("couponMessage").textContent = error ? error.message : "Coupon saved.";
  if (!error) { $("couponForm").reset(); loadCoupons(); }
};
$("couponList").onclick = async event => {
  const { id, active } = event.target.dataset;
  if (!id) return;
  const { error } = await client.from("coupons").update({ is_active: active !== "true" }).eq("id", id);
  if (error) return alert(error.message);
  loadCoupons();
};

// Requests
async function loadRequests(boxId, countId, table, title, details) {
  const data = await loadList(boxId, table, r => `
    <article class="data-card">
      <h3>${escapeHtml(title(r))}</h3>
      <p>${escapeHtml(details(r))}</p>
      <p>Email: ${escapeHtml(r.contact_email)}</p>
      <p>Amount: ₹${escapeHtml(r.final_amount)} | Payment: ${escapeHtml(r.payment_status)}</p>
      <select data-table="${table}" data-id="${r.id}">
        ${REQUEST_STATUS.map(s => `<option ${s === r.request_status ? "selected" : ""}>${s}</option>`).join("")}
      </select>
    </article>`);
  $(countId).textContent = data.length;
}
const loadCustomRequests = () => loadRequests("customRequestList", "customRequestCount", "customization_requests",
  r => `${r.customer_name} (${r.category})`, r => r.customization_details);
const loadListingRequests = () => loadRequests("listingRequestList", "listingRequestCount", "listing_requests",
  r => `${r.app_name} (${r.category})`, r => `${r.description} | Features: ${r.features}`);
document.addEventListener("change", async event => {
  const { table, id } = event.target.dataset;
  if (!table) return;
  const { error } = await client.from(table).update({ request_status: event.target.value }).eq("id", id);
  if (error) alert(error.message);
});

const loadPayments = () => loadList("paymentList", "payment_records", p => `
  <article class="data-card">
    <h3>₹${escapeHtml(p.amount)} | ${escapeHtml(p.payment_status)}</h3>
    <p>${escapeHtml(p.item_type)} | ${escapeHtml(p.customer_email)}</p>
  </article>`);

async function loadBuyers() {
  $("buyerList").textContent = "Loading buyers...";

  const { data, error } = await client
    .from("buyers")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("buyerList").textContent = "Unable to load buyers.";
    console.error("Buyers:", error);
    return;
  }

  if (!data?.length) {
    $("buyerList").innerHTML =
      '<div class="empty-state">No buyers found.</div>';
    return;
  }

  $("buyerList").innerHTML = data.map(buyer => `
    <article class="data-card">
      <h3>${escapeHtml(buyer.email || "Buyer")}</h3>
      <p>User ID: ${escapeHtml(buyer.user_id)}</p>
      <p>Created: ${escapeHtml(
        new Date(buyer.created_at).toLocaleString()
      )}</p>
    </article>
  `).join("");
}

// ======================================
// APP OWNERSHIP
// ======================================

async function loadOwnership() {
  $("ownershipList").textContent = "Loading ownership records...";

  const { data, error } = await client
    .from("app_ownership")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("ownershipList").textContent =
      "Unable to load ownership records.";
    console.error("Ownership:", error);
    return;
  }

  if (!data?.length) {
    $("ownershipList").innerHTML =
      '<div class="empty-state">No ownership records found.</div>';
    return;
  }

  $("ownershipList").innerHTML = data.map(item => `
    <article class="data-card">
      <h3>App ID: ${escapeHtml(item.app_id)}</h3>
      <p>Buyer ID: ${escapeHtml(item.buyer_user_id)}</p>
      <p>Payment ID: ${escapeHtml(item.payment_id)}</p>
      <p>Status: ${escapeHtml(item.ownership_status)}</p>
      <p>Created: ${escapeHtml(
        new Date(item.created_at).toLocaleString()
      )}</p>
    </article>
  `).join("");
}

// ======================================
// ACTIVITY LOGS
// ======================================

async function loadActivityLogs() {
  $("activityLogList").textContent = "Loading activity logs...";

  const { data, error } = await client
    .from("admin_activity_logs")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("activityLogList").textContent =
      "Unable to load activity logs.";
    console.error("Activity logs:", error);
    return;
  }

  if (!data?.length) {
    $("activityLogList").innerHTML =
      '<div class="empty-state">No activity logs found.</div>';
    return;
  }

  $("activityLogList").innerHTML = data.map(log => `
    <article class="data-card">
      <h3>${escapeHtml(log.action)}</h3>
      <p>App: ${escapeHtml(log.app_name || "N/A")}</p>
      <p>Details: ${escapeHtml(log.details || "")}</p>
      <p>Date: ${escapeHtml(
        new Date(log.created_at).toLocaleString()
      )}</p>
    </article>
  `).join("");
}

// ======================================
// LOGOUT
// ======================================

$("logoutButton").addEventListener("click", async () => {
  const button = $("logoutButton");
  button.disabled = true;

  if (adminSessionCheck) {
    clearInterval(adminSessionCheck);
  }

  const { error } = await client.auth.signOut();

  if (error) {
    console.error("Logout:", error);
    button.disabled = false;
    alert("Logout failed. Please try again.");
    return;
  }

  window.location.replace("admin.html");
});

// ======================================
// DASHBOARD STARTUP
// ======================================

async function startDashboard() {
  try {
    console.log("DASHBOARD STARTED");
    const authorized = await checkAdmin();
    console.log("ADMIN CHECK RESULT:", authorized);

    if (!authorized) return;

    // Show dashboard only after admin verification.
    document.body.style.visibility = "visible";

    showSection("appsSection");

    await Promise.allSettled([
      loadApps(),
      loadCoupons(),
      loadCustomRequests(),
      loadListingRequests(),
      loadPayments(),
      loadBuyers(),
      loadOwnership(),
      loadActivityLogs()
    ]);

    // Monitor authentication session.
    adminSessionCheck = setInterval(async () => {
      try {
        const { data, error } = await client.auth.getSession();

        if (error || !data.session) {
          clearInterval(adminSessionCheck);
          window.location.replace("admin.html");
        }
      } catch (error) {
        console.error("Session check:", error);
      }
    }, 60000);

  } catch (error) {
    console.error("Dashboard startup error:", error);
    document.body.style.visibility = "visible";
    alert("Dashboard could not start. Check the browser console.");
  }
}

startDashboard();
