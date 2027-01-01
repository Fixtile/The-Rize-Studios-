
const SUPABASE_URL = "https://ihflmgqeliguqsucsgkr.supabase.co";
const SUPABASE_KEY = "sb_publishable_EWL1mQ_0s1azA3CrOcGY3A_FVVdCFha";

const client = supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const form = document.getElementById("loginForm");
const button = document.getElementById("loginButton");
const message = document.getElementById("message");

document.getElementById("year").textContent =
  new Date().getFullYear();

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  button.disabled = true;
  button.textContent = "Checking...";
  message.textContent = "";

  try {
    const { data, error } = await client.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    const user = data.user;

    const { data: admin, error: adminError } = await client
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (adminError || !admin) {
      await client.auth.signOut();
      throw new Error("You are not authorized as an admin.");
    }

    window.location.href = "admin-dashboard.html";

  } catch (error) {
    message.textContent = error.message || "Login failed.";
  } finally {
    button.disabled = false;
    button.textContent = "Sign In";
  }
});
