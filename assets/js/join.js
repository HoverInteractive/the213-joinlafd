/* Join the LAFD on THE 213 — recruiting site script */

// ▶ Is the LAFD taking applications? true = open, false = closed (the form is hidden).
//   Keep this in step with the LAFD card on the213.org/apply.html (data-open).
const HIRING = false;

// ▶ Same Discord invite as the main site.
const DISCORD_INVITE = "https://discord.gg/the213";

const LOCAL = location.hostname === "localhost" || location.hostname === "127.0.0.1";
const APPLY_ENDPOINT = LOCAL ? "http://localhost:8213/apply" : "https://apply.the213.org/apply";

document.querySelectorAll("[data-discord]").forEach((a) => {
  a.href = DISCORD_INVITE;
  a.target = "_blank";
  a.rel = "noopener";
});

// When testing on this PC, links to the other sites go to their local copies.
if (LOCAL) {
  const local = {
    "https://the213.org": "http://localhost:5213",
    "https://lafd.the213.org": "http://localhost:5218",
  };
  document.querySelectorAll("a[href^='https://']").forEach((a) => {
    for (const [live, dev] of Object.entries(local)) {
      if (a.href.startsWith(live)) a.href = dev + a.href.slice(live.length);
    }
  });
}

// Open or closed
const form = document.getElementById("lafd-form"); // only on the front page
if (form && !HIRING) {
  document.querySelector("[data-hiring-title]").textContent = "Applications closed";
  document.querySelector(".apply-closed").hidden = false;
  document.querySelector("[data-gate]").hidden = true;
}

// Mobile menu
const btn = document.querySelector(".menu-btn");
const menu = document.querySelector(".menu");
btn.addEventListener("click", () => {
  const open = menu.classList.toggle("is-open");
  btn.setAttribute("aria-expanded", String(open));
});
menu.addEventListener("click", (e) => {
  if (e.target.closest("a")) {
    menu.classList.remove("is-open");
    btn.setAttribute("aria-expanded", "false");
  }
});

// Sending the application to the Discord bot
const ERRORS = {
  login: "Your login expired. Copy your answers, reload the page and log in again.",
  not_in_server: "You're not in our Discord anymore. Join it again first.",
  pending: "You already have an LAFD application waiting for review. You'll hear back on Discord.",
  already_accepted: "You're already in the LAFD.",
  closed: "Applications are closed right now.",
  not_ready: "Applications aren't ready yet. Try again later.",
  rate_limited: "Too many attempts. Try again in an hour.",
  length: "One of your answers is too long or too short.",
};

// Makes a form work: character counters, checks and sending. extra is sent along, errors adds or replaces messages.
function applicationForm(form, extra, errors = {}) {
  const texts = { ...ERRORS, ...errors };
  form.querySelectorAll("[data-count-for]").forEach((out) => {
    const field = form.elements[out.dataset.countFor];
    const min = Number(field.minLength) || 0;
    const draw = () => {
      out.textContent = `${field.value.length} / ${min} characters minimum`;
      out.classList.toggle("is-ok", field.value.length >= min);
    };
    field.addEventListener("input", draw);
    draw();
  });

  const msg = form.querySelector(".msg");
  const say = (text, kind) => { msg.textContent = text; msg.dataset.kind = kind || ""; };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    form.classList.add("was-checked");
    const bad = [...form.elements].find((el) => el.willValidate && !el.checkValidity());
    if (bad) {
      say("Some answers are missing or too short. Check the highlighted fields.", "error");
      bad.focus();
      return;
    }

    const data = Object.fromEntries(new FormData(form));
    data.rules = form.elements.rules.checked;
    Object.assign(data, extra);
    const button = form.querySelector(".btn");
    button.disabled = true;
    say("Sending…");
    try {
      const res = await fetch(APPLY_ENDPOINT, {
        method: "POST",
        credentials: "include", // the Discord login
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) {
        say(texts[out.error] || "Something went wrong on our side. Try again in a few minutes.", "error");
        return;
      }
      form.innerHTML = `<div class="done"><h3>Application received.</h3><p>Staff will review it and the bot will message you on Discord with the result.</p></div>`;
    } catch {
      say("Couldn't reach our server. Try again in a few minutes.", "error");
    } finally {
      button.disabled = false;
    }
  });
}

// Shows the form to people who logged in with Discord, and a login button to everyone else. back = where the login returns to.
async function loginGate(form, back) {
  const box = document.querySelector("[data-gate]");
  const button = box.querySelector("[data-login]");
  const gate = (text, label) => {
    box.querySelector(".gate-text").textContent = text;
    button.hidden = !label;
    button.textContent = label || "";
  };
  document.querySelectorAll("[data-login]").forEach((a) => (a.href = `${APPLY_ENDPOINT}/login?${back}`));

  let res, me;
  try {
    res = await fetch(`${APPLY_ENDPOINT}/me`, { credentials: "include" });
    me = await res.json();
  } catch {
    return gate("Couldn't reach our server. Try again in a few minutes.");
  }
  if (res.status === 401) {
    return gate(new URLSearchParams(location.search).get("login") ? "The Discord login didn't work. Try again." : "Log in to fill in the application.", "Log in with Discord");
  }
  if (!res.ok) return gate("Something went wrong on our side. Try again in a few minutes.");
  if (!me.member) return gate(`You're logged in as ${me.name}, but that account isn't in our Discord. Join it first, then reload this page.`, "Use another account");

  const img = form.querySelector(".signed-in img");
  if (me.avatar) { img.src = me.avatar; img.hidden = false; }
  form.querySelector(".signed-in b").textContent = me.name;
  box.hidden = true;
  form.hidden = false;
}
if (form) {
  applicationForm(form, { type: "lafd" });
  if (HIRING) loginGate(form, "to=lafd-join");
}

document.querySelectorAll("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
