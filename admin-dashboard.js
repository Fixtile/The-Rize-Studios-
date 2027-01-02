const SUPABASE_URL = "https://ihflmgqeliguqsucsgkr.supabase.co";
const SUPABASE_KEY = "sb_publishable_EWL1mQ_0s1azA3CrOcGY3A_FVVdCFha";

const client = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const $ = id => document.getElementById(id);

let editingAppId = null;
let allApps = [];
let adminSessionCheck = null;
let editingCouponId = null;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[char]);
}

function safeImageUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function isAdminRecord() {
  return client.from("admin_users")
    .select("user_id")
    .eq("user_id", client.auth.getUser().then(({data}) => data.user?.id))
    .maybeSingle();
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
    const { error } = await client
      .from("admin_activity_logs")
      .insert([{
        action,
        app_name: appName,
        details
      }]);

    if (error) console.error("Activity log:", error.message);
  } catch (error) {
    console.error(error);
  }
}

function message(id, text, success = false) {
  const element = $(id);
  if (!element) return;
  element.textContent = text;
  element.style.color = success ? "#8ee6a0" : "#ffb6b6";
}

function showSection(sectionId) {
  document.querySelectorAll(".management-section").forEach(section => {
    section.hidden = section.id !== sectionId;
  });

  document.querySelectorAll(".admin-nav button").forEach(button => {
    button.classList.toggle("active", button.dataset.section === sectionId);
  });

  const loaders = {
    appsSection: loadApps,
    couponsSection: loadCoupons,
    customSection: loadCustomRequests,
    listingSection: loadListingRequests,
    paymentsSection: loadPayments,
    buyersSection: loadBuyers,
    ownershipSection: loadOwnership,
    logsSection: loadActivityLogs
  };

  if (loaders[sectionId]) loaders[sectionId]();
}

document.querySelectorAll(".admin-nav button").forEach(button => {
  button.addEventListener("click", () => showSection(button.dataset.section));
});

// ======================================
// APP MANAGEMENT
// ======================================

function resetAppForm() {
  editingAppId = null;
  $("newAppForm").reset();
  $("appIcon").value = "";
  $("appIconPreview").src = "";
  $("appIconPreview").hidden = true;
  $("appIconPlaceholder").hidden = false;
  $("appFormTitle").textContent = "Add New App";
  $("saveAppButton").textContent = "Save App";
  $("saveAppButton").disabled = false;
  $("priceField").hidden = true;
  message("formMessage", "");
  $("addAppForm").hidden = true;
}

function updateStats(apps) {
  $("totalApps").textContent = apps.length;
  $("availableApps").textContent =
    apps.filter(app => app.status === "AVAILABLE").length;
  $("comingSoonApps").textContent =
    apps.filter(app => app.status === "COMING SOON").length;
}

function renderApps(apps) {
  const list = $("adminAppList");

  if (!apps.length) {
    list.innerHTML = '<div class="empty-state">No matching apps found.</div>';
    return;
  }

  list.innerHTML = apps.map(app => {
    const icon = safeImageUrl(app.icon);
    const priceType = app.pricing_type || app.access_label || "FREE";
    const price = Number(app.price || 0);

    return `
      <article class="admin-app-card">
        <h3>
          ${icon
            ? `<img class="admin-app-icon" src="${escapeHtml(icon)}" alt="App icon">`
            : "✦"}
          ${escapeHtml(app.name)}
        </h3>
        <p>Category: ${escapeHtml(app.category || "APP")}</p>
        <p>Status: ${escapeHtml(app.status || "COMING SOON")}</p>
        <p>Pricing: ${escapeHtml(priceType)}
          ${priceType === "PAID" ? " - ₹" + price.toFixed(2) : ""}
        </p>
        <p>${escapeHtml(app.description || "")}</p>
        <div class="admin-actions">
          <button type="button" data-edit-id="${escapeHtml(app.id)}">Edit</button>
          <button type="button" class="delete-btn"
            data-delete-id="${escapeHtml(app.id)}">Delete</button>
        </div>
      </article>
    `;
  }).join("");

  list.querySelectorAll("[data-edit-id]").forEach(button => {
    button.addEventListener("click", () => openEditForm(button.dataset.editId));
  });

  list.querySelectorAll("[data-delete-id]").forEach(button => {
    button.addEventListener("click", () => deleteApp(button.dataset.deleteId));
  });
}

async function loadApps() {
  $("adminAppList").textContent = "Loading apps...";

  const { data, error } = await client
    .from("apps")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    $("adminAppList").textContent = "Unable to load apps.";
    console.error(error);
    return;
  }

  allApps = data || [];
  updateStats(allApps);
  filterApps();
}

function filterApps() {
  const query = $("appSearch").value.trim().toLowerCase();

  renderApps(allApps.filter(app =>
    String(app.name || "").toLowerCase().includes(query) ||
    String(app.category || "").toLowerCase().includes(query)
  ));
}

function openEditForm(id) {
  const app = allApps.find(item => String(item.id) === String(id));
  if (!app) return;

  editingAppId = app.id;

  $("appName").value = app.name || "";
  $("appCategory").value = app.category || "";
  $("appDescription").value = app.description || "";
  $("appIcon").value = app.icon || "";
  $("appStatus").value = app.status || "COMING SOON";
  $("appPricingType").value =
    app.pricing_type || app.access_label || "FREE";
  $("appPrice").value = app.price || 0;
  $("appDownload").value = app.download_url || "";

  $("priceField").hidden = $("appPricingType").value !== "PAID";

  const image = safeImageUrl(app.icon);
  $("appIconPreview").src = image;
  $("appIconPreview").hidden = !image;
  $("appIconPlaceholder").hidden = !!image;

  $("appFormTitle").textContent = "Edit App";
  $("saveAppButton").textContent = "Update App";
  $("addAppForm").hidden = false;
  $("addAppForm").scrollIntoView({behavior: "smooth"});
}

async function uploadAppIcon(file) {
  if (!file) return $("appIcon").value;

  const allowed = ["image/png", "image/jpeg", "image/webp", "image/gif"];

  if (!allowed.includes(file.type)) {
    throw new Error("Please select a PNG, JPG, WEBP or GIF image.");
  }

  if (file.size > 3 * 1024 * 1024) {
    throw new Error("App icon must be 3 MB or smaller.");
  }

  const extension = file.name.split(".").pop().toLowerCase();
  const filePath = `app-icons/${crypto.randomUUID()}.${extension}`;

  const { error } = await client.storage
    .from("app-icons")
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type
    });

  if (error) throw error;

  const { data } = client.storage
    .from("app-icons")
    .getPublicUrl(filePath);

  return data.publicUrl;
}

async function deleteApp(id) {
  const app = allApps.find(item => String(item.id) === String(id));
  if (!app) return;

  if (!confirm(`Delete "${app.name}"? This cannot be undone.`)) return;

  const { error } = await client.from("apps").delete().eq("id", id);

  if (error) {
    alert("Unable to delete app: " + error.message);
    return;
  }

  await logAdminActivity("DELETE_APP", app.name, "App deleted");
  await loadApps();
  alert("App deleted successfully.");
}

$("addAppButton").addEventListener("click", () => {
  resetAppForm();
  $("addAppForm").hidden = false;
  $("addAppForm").scrollIntoView({behavior: "smooth"});
});

$("cancelAppButton").addEventListener("click", resetAppForm);
$("appSearch").addEventListener("input", filterApps);

$("appPricingType").addEventListener("change", () => {
  const paid = $("appPricingType").value === "PAID";
  $("priceField").hidden = !paid;
  if (!paid) $("appPrice").value = "0";
});

$("appIconFile").addEventListener("change", () => {
  const file = $("appIconFile").files[0];
  if (!file) return;

  const preview = URL.createObjectURL(file);
  $("appIconPreview").src = preview;
  $("appIconPreview").hidden = false;
  $("appIconPlaceholder").hidden = true;
});

$("newAppForm").addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("saveAppButton");
  const wasEditing = editingAppId !== null;

  button.disabled = true;
  button.textContent = "Saving...";

  try {
    const pricingType = $("appPricingType").value;
    const price = pricingType === "PAID"
      ? Number($("appPrice").value)
      : 0;

    if (pricingType === "PAID" && (!Number.isFinite(price) || price <= 0)) {
      throw new Error("Enter a valid price for the paid app.");
    }

    const download = $("appDownload").value.trim();

    if (download && new URL(download).protocol !== "https:") {
      throw new Error("Download URL must use HTTPS.");
    }

    let iconUrl = $("appIcon").value.trim();
    const iconFile = $("appIconFile").files[0];

    if (iconFile) iconUrl = await uploadAppIcon(iconFile);

    const app = {
      name: $("appName").value.trim(),
      category: $("appCategory").value.trim(),
      description: $("appDescription").value.trim(),
      icon: iconUrl || "✦",
      status: $("appStatus").value,
      access_label: pricingType,
      pricing_type: pricingType,
      price,
      download_url: download || null
    };

    if (!app.name || !app.category || !app.description) {
      throw new Error("Please fill all required fields.");
    }

    let result;

    if (wasEditing) {
      result = await client.from("apps")
        .update(app)
        .eq("id", editingAppId)
        .select("id");
    } else {
      result = await client.from("apps")
        .insert([app])
        .select("id");
    }

    if (result.error) throw result.error;
    if (!result.data?.length) {
      throw new Error("No app was saved. Check database permissions.");
    }

    await logAdminActivity(
      wasEditing ? "EDIT_APP" : "ADD_APP",
      app.name,
      "App saved"
    );

    resetAppForm();
    await loadApps();
    alert(wasEditing ? "App updated successfully!" : "App added successfully!");

  } catch (error) {
    message("formMessage", error.message || "Unable to save app.");
  } finally {
    button.disabled = false;
    button.textContent = editingAppId ? "Update App" : "Save App";
  }
});

// ======================================
// COUPONS
// ======================================

function resetCouponForm() {
  editingCouponId = null;
  $("couponForm").reset();
  $("couponFormWrap").hidden = true;
  $("saveCouponButton").textContent = "Save Coupon";
  message("couponMessage", "");
}

$("showCouponForm").addEventListener("click", () => {
  resetCouponForm();
  $("couponFormWrap").hidden = false;
});

$("cancelCouponButton").addEventListener("click", resetCouponForm);

async function loadCoupons() {
  $("couponList").textContent = "Loading coupons...";

  const { data, error } = await client
    .from("coupons")
    .select("*")
    .order("created_at", {ascending: false});

  if (error) {
    $("couponList").textContent = "Unable to load coupons.";
    console.error(error);
    return;
  }

  const coupons = data || [];
  $("activeCouponCount").textContent =
    coupons.filter(item => item.is_active).length;

  if (!coupons.length) {
    $("couponList").innerHTML =
      '<div class="empty-state">No coupons created yet.</div>';
    return;
  }

  $("couponList").innerHTML = coupons.map(coupon => `
    <article class="data-card">
      <h3>${escapeHtml(coupon.code)}</h3>
      <p>Discount: ${escapeHtml(coupon.discount_percent)}%</p>
      <p>Status: ${coupon.is_active ? "ACTIVE" : "INACTIVE"}</p>
      <div class="admin-actions">
        <button type="button" data-toggle-coupon="${coupon.id}">
          ${coupon.is_active ? "Deactivate" : "Activate"}
        </button>
        <button type="button" class="delete-btn"
          data-delete-coupon="${coupon.id}">Delete</button>
      </div>
    </article>
  `).join("");

  $("couponList").querySelectorAll("[data-toggle-coupon]").forEach(button => {
    button.addEventListener("click", () => toggleCoupon(button.dataset.toggleCoupon));
  });

  $("couponList").querySelectorAll("[data-delete-coupon]").forEach(button => {
    button.addEventListener("click", () => deleteCoupon(button.dataset.deleteCoupon));
  });
}

$("couponForm").addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("saveCouponButton");
  button.disabled = true;

  try {
    const code = $("couponCode").value.trim().toUpperCase();
    const discount = Number($("couponDiscount").value);
    const active = $("couponActive").value === "true";

    if (!/^[A-Z0-9_-]{3,40}$/.test(code)) {
      throw new Error("Use 3-40 letters, numbers, _ or - for coupon code.");
    }

    if (!Number.isFinite(discount) || discount <= 0 || discount > 100) {
      throw new Error("Discount must be greater than 0 and at most 100%.");
    }

    const { error } = await client.from("coupons").insert([{
      code,
      discount_percent: discount,
      is_active: active
    }]);

    if (error) throw error;

    await logAdminActivity("CREATE_COUPON", code, `${discount}% discount`);
    resetCouponForm();
    await loadCoupons();
    alert("Coupon created successfully!");

  } catch (error) {
    message("couponMessage", error.message);
  } finally {
    button.disabled = false;
  }
});

async function toggleCoupon(id) {
  const { data, error } = await client
    .from("coupons").select("*").eq("id", id).single();

  if (error || !data) return alert("Unable to load coupon.");

  const { error: updateError } = await client
    .from("coupons")
    .update({is_active: !data.is_active})
    .eq("id", id);

  if (updateError) return alert(updateError.message);

  await logAdminActivity("UPDATE_COUPON", data.code, "Coupon status changed");
  await loadCoupons();
}

async function deleteCoupon(id) {
  if (!confirm("Delete this coupon?")) return;

  const { error } = await client.from("coupons").delete().eq("id", id);
  if (error) return alert(error.message);

  await logAdminActivity("DELETE_COUPON", "", "Coupon deleted");
  await loadCoupons();
}

// ======================================
// REQUEST MANAGEMENT
// ======================================

async function loadRequestTable(table, elementId, countId, type) {
  const element = $(elementId);
  element.textContent = "Loading requests...";

  const { data, error } = await client
    .from(table)
    .select("*")
    .order("created_at", {ascending: false});

  if (error) {
    element.textContent = "Unable to load requests.";
    console.error(error);
    return;
  }

  const requests = data || [];
  $(countId).textContent = requests.length;

  if (!requests.length) {
    element.innerHTML = '<div class="empty-state">No requests found.</div>';
    return;
  }

  element.innerHTML = requests.map(item => {
    const name = type === "custom"
      ? item.customer_name
      : item.app_name;

    const description = type === "custom"
      ? item.customization_details
      : item.description;

    const image = safeImageUrl(item.icon_url);
    const paid = item.payment_status === "PAID";

    return `
      <article class="data-card">
        <h3>${escapeHtml(name)}</h3>
        ${image ? `<img class="admin-app-icon" src="${escapeHtml(image)}" alt="Request icon">` : ""}
        <p>Category: ${escapeHtml(item.category)}</p>
        <p>${escapeHtml(description)}</p>
        ${type === "listing" ? `<p>Features: ${escapeHtml(item.features)}</p>` : ""}
        <p>Amount: ₹${escapeHtml(item.final_amount)}</p>
        <p>Payment: <span class="status-label">${escapeHtml(item.payment_status)}</span></p>
        <p>Request: <span class="status-label">${escapeHtml(item.request_status)}</span></p>
        <p>Submitted: ${escapeHtml(new Date(item.created_at).toLocaleString())}</p>
        <div class="admin-actions">
          ${paid ? `
            <button class="approve-btn" data-request-action="APPROVED"
              data-request-id="${escapeHtml(item.id)}">Approve</button>
            <button class="reject-btn" data-request-action="REJECTED"
              data-request-id="${escapeHtml(item.id)}">Reject</button>
            <button data-request-action="IN_REVIEW"
              data-request-id="${escapeHtml(item.id)}">In Review</button>
            <button data-request-action="COMPLETED"
              data-request-id="${escapeHtml(item.id)}">Completed</button>
          ` : `<span class="status-label">Waiting for verified payment</span>`}
        </div>
      </article>
    `;
  }).join("");

  element.querySelectorAll("[data-request-action]").forEach(button => {
    button.addEventListener("click", () => updateRequestStatus(
      table,
      button.dataset.requestId,
      button.dataset.requestAction,
      type
    ));
  });
}

function loadCustomRequests() {
  return loadRequestTable(
    "customization_requests",
    "customRequestList",
    "customRequestCount",
    "custom"
  );
}

function loadListingRequests() {
  return loadRequestTable(
    "listing_requests",
    "listingRequestList",
    "listingRequestCount",
    "listing"
  );
}

async function updateRequestStatus(table, id, status, type) {
  if (!confirm(`Change request status to ${status}?`)) return;

  const { data: request, error: readError } = await client
    .from(table)
    .select("*")
    .eq("id", id)
    .single();

  if (readError || !request) {
    return alert("Unable to find request.");
  }

  if (request.payment_status !== "PAID") {
    return alert("Only payment-verified requests can be processed.");
  }

  const { error } = await client
    .from(table)
    .update({request_status: status})
    .eq("id", id);

  if (error) return alert("Unable to update: " + error.message);

  await logAdminActivity(
    type === "custom" ? "CUSTOM_REQUEST_UPDATE" : "LISTING_REQUEST_UPDATE",
    type === "custom" ? request.customer_name : request.app_name,
    status
  );

  if (type === "custom") await loadCustomRequests();
  else await loadListingRequests();
}

// ======================================
// PAYMENT RECORDS
// ======================================

async function loadPayments() {
  $("paymentList").textContent = "Loading payments...";

  const { data, error } = await client
    .from("payment_records")
    .select("*")
    .order("created_at", {ascending: false});

  if (error) {
    $("paymentList").textContent = "Unable to load payment records.";
    console.error(error);
    return;
  }

  if (!data?.length) {
    $("paymentList").innerHTML =
      '<div class="empty-state">No payment records found.</div>';
    return;
  }

  $("paymentList").innerHTML = data.map(item => `
    <article class="data-card">
      <h3>${escapeHtml(item.item_type)}</h3>
      <p>Customer: ${escapeHtml(item.customer_email || "Not available")}</p>
      <p>Amount: ₹${escapeHtml(item.amount)}</p>
      <p>Coupon: ${escapeHtml(item.coupon_code || "None")}</p>
      <p>Status: <span class="status-label">${escapeHtml(item.payment_status)}</span></p>
      <p>Payment Reference: ${escapeHtml(item.provider_payment_id || "Pending")}</p>
      <p>Date: ${escapeHtml(new Date(item.created_at).toLocaleString())}</p>
    </article>
  `).join("");
}

// ======================================
// BUYERS
// ======================================

async function loadBuyers() {
  $("buyerList").textContent = "Loading buyers..
