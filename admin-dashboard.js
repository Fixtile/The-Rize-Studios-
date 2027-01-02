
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
