import {hydrateSampleStats, initCityMap} from "./landing.js";

const DEMO_CREDENTIALS = {
  id: "authority@city311.demo",
  password: "City311Demo!2026",
};
const REMEMBER_KEY = "city311_demo_authority_id";
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function initLogin() {
  const form = document.getElementById("login-form");
  const idInput = document.getElementById("authority-id");
  const pwInput = document.getElementById("authority-password");
  const toggleBtn = document.getElementById("toggle-password");
  const rememberCheck = document.getElementById("remember-me");
  const idError = document.getElementById("id-error");
  const pwError = document.getElementById("password-error");
  const authError = document.getElementById("login-error");
  const submitBtn = document.getElementById("login-submit");
  const submitLabel = document.getElementById("submit-label");
  const spinner = submitBtn?.querySelector(".btn-spinner");
  const successBox = document.getElementById("login-success");
  const fillDemoBtn = document.getElementById("fill-demo");

  if (!form || !idInput || !pwInput) return;

  try {
    const savedId = window.localStorage.getItem(REMEMBER_KEY);
    if (savedId) {
      idInput.value = savedId;
      if (rememberCheck) rememberCheck.checked = true;
    }
  } catch {
    // Storage unavailable in restricted browser contexts.
  }

  const clearFieldError = (input, errorEl) => {
    input.closest(".input-frame")?.classList.remove("is-invalid");
    if (errorEl) {
      errorEl.textContent = "";
      errorEl.hidden = true;
    }
  };

  const setFieldError = (input, errorEl, message) => {
    input.closest(".input-frame")?.classList.add("is-invalid");
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.hidden = false;
    }
  };

  const clearAuthError = () => {
    if (authError) {
      authError.textContent = "";
      authError.hidden = true;
    }
  };

  idInput.addEventListener("input", () => {
    clearFieldError(idInput, idError);
    clearAuthError();
  });
  pwInput.addEventListener("input", () => {
    clearFieldError(pwInput, pwError);
    clearAuthError();
  });

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      const showing = pwInput.type === "text";
      pwInput.type = showing ? "password" : "text";
      toggleBtn.textContent = showing ? "Show" : "Hide";
      toggleBtn.setAttribute("aria-pressed", String(!showing));
      toggleBtn.setAttribute("aria-label", showing ? "Show password" : "Hide password");
    });
  }

  if (fillDemoBtn) {
    fillDemoBtn.addEventListener("click", () => {
      idInput.value = DEMO_CREDENTIALS.id;
      pwInput.value = DEMO_CREDENTIALS.password;
      clearFieldError(idInput, idError);
      clearFieldError(pwInput, pwError);
      clearAuthError();
      idInput.focus();
    });
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    clearFieldError(idInput, idError);
    clearFieldError(pwInput, pwError);
    clearAuthError();

    const enteredId = idInput.value.trim();
    const enteredPw = pwInput.value;

    let valid = true;
    if (!enteredId) {
      setFieldError(idInput, idError, "Enter your Authority ID or email address.");
      valid = false;
    }
    if (!enteredPw) {
      setFieldError(pwInput, pwError, "Enter your password.");
      valid = false;
    }
    if (!valid) {
      if (!enteredId) idInput.focus();
      else pwInput.focus();
      return;
    }

    submitBtn.disabled = true;
    if (spinner) spinner.hidden = false;
    if (submitLabel) submitLabel.textContent = "Verifying demo session…";

    const verifyDelay = reducedMotion ? 40 : 380;
    const redirectDelay = reducedMotion ? 60 : 520;

    window.setTimeout(() => {
      const matchesDemo =
        enteredId.toLowerCase() === DEMO_CREDENTIALS.id.toLowerCase() &&
        enteredPw === DEMO_CREDENTIALS.password;

      if (!matchesDemo) {
        submitBtn.disabled = false;
        if (spinner) spinner.hidden = true;
        if (submitLabel) submitLabel.textContent = "Sign In";
        if (authError) {
          authError.textContent =
            "Invalid demo credentials. Check the Demo Access box below or click \"Use demo credentials\".";
          authError.hidden = false;
        }
        pwInput.focus();
        pwInput.select();
        return;
      }

      try {
        if (rememberCheck?.checked) {
          window.localStorage.setItem(REMEMBER_KEY, enteredId);
        } else {
          window.localStorage.removeItem(REMEMBER_KEY);
        }
      } catch {
        // Ignore storage errors cleanly.
      }

      form.hidden = true;
      if (successBox) successBox.hidden = false;
      window.setTimeout(() => {
        window.location.assign("dashboard.html");
      }, redirectDelay);
    }, verifyDelay);
  });
}

initCityMap();
hydrateSampleStats();
initLogin();
