// Supported preset accounts and fallback when running locally.
const OWNER_USERNAME = "aryanrangra100";
const PRESET_ACCOUNTS = ["peutchad", "aryanrangra100"];
const DEFAULT_USERNAME = "peutchad";

const HERO_PROFILES = {
  aryanrangra100: {
    bio: "Aryan! Your dev at home",
    links: [
      { label: "LinkedIn", url: "https://www.linkedin.com/in/aryanrangra100" },
      { label: "X", url: "https://x.com/aryanrangra100" },
    ],
  },
};

const LANGUAGE_COLORS = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  Python: "#3572A5",
  HTML: "#e34c26",
  CSS: "#563d7c",
  Java: "#b07219",
  "C++": "#f34b7d",
  C: "#555555",
  "C#": "#178600",
  Go: "#00ADD8",
  Rust: "#dea584",
  Ruby: "#701516",
  PHP: "#4F5D95",
  Shell: "#89e051",
  Kotlin: "#A97BFF",
  Swift: "#F05138",
  Dart: "#00B4AB",
  Vue: "#41b883",
  Jupyter: "#DA5B0B",
};

const state = {
  username: "",
  ownerLoaded: false,
  profile: null,
  repos: [],
  cache: {},
  hatchedChicks: {},
};

const els = {
  pageLoader: document.getElementById("page-loader"),
  appContainer: document.getElementById("app-container"),
  accountToggle: document.getElementById("account-toggle"),
  themeToggle: document.getElementById("theme-toggle"),
  heroSection: document.getElementById("hero-section"),
  heroAvatar: document.getElementById("hero-avatar"),
  heroName: document.getElementById("hero-name"),
  heroBio: document.getElementById("hero-bio"),
  heroLinks: document.getElementById("hero-links"),
  profileSection: document.getElementById("profile-section"),
  avatar: document.getElementById("avatar"),
  displayName: document.getElementById("display-name"),
  profileLink: document.getElementById("profile-link"),
  statRepos: document.getElementById("stat-repos"),
  statStars: document.getElementById("stat-stars"),
  statFollowers: document.getElementById("stat-followers"),
  controlsSection: document.getElementById("controls-section"),
  searchInput: document.getElementById("search-input"),
  languageFilter: document.getElementById("language-filter"),
  sortSelect: document.getElementById("sort-select"),
  hideForks: document.getElementById("hide-forks"),
  statusBanner: document.getElementById("status-banner"),
  reposGrid: document.getElementById("repos-grid"),
  repoCountFooter: document.getElementById("repo-count-footer"),
};

function resolveAccount(value) {
  if (!value) return null;
  const v = value.trim().toLowerCase();
  if (v === "aryan" || v === "aryanrangra100") return "aryanrangra100";
  if (v === "peud" || v === "peut" || v === "peutchad") return "peutchad";
  return null;
}

function detectInitialUsername() {
  const params = new URLSearchParams(window.location.search);
  const queryAccount = resolveAccount(params.get("user"));
  if (queryAccount) return queryAccount;

  const host = window.location.hostname.toLowerCase();
  if (host.endsWith(".github.io")) {
    const subdomainAccount = resolveAccount(host.replace(".github.io", ""));
    if (subdomainAccount) return subdomainAccount;
  }

  const href = window.location.href.toLowerCase();
  const matchedPreset = PRESET_ACCOUNTS.find((acct) =>
    href.includes(acct.toLowerCase())
  );
  if (matchedPreset) return matchedPreset;

  return DEFAULT_USERNAME;
}

function updateAccountToggle(username) {
  if (!els.accountToggle) return;
  const normalized = username.toLowerCase();
  els.accountToggle.dataset.active = normalized;
  els.accountToggle.querySelectorAll(".toggle-option").forEach((btn) => {
    const isActive = btn.dataset.user.toLowerCase() === normalized;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });
}

function switchAccount(username) {
  const nextUser = resolveAccount(username);
  if (!nextUser || nextUser === state.username) return;
  const url = new URL(window.location.href);
  url.searchParams.set("user", nextUser);
  window.history.replaceState({}, "", url);
  loadGitHubProfile(nextUser);
}

function initTheme() {
  const saved = localStorage.getItem("gh_portfolio_theme") || "dark";
  document.documentElement.setAttribute("data-theme", saved);
  els.themeToggle.textContent = saved === "dark" ? "☀️" : "🌙";
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("gh_portfolio_theme", next);
  els.themeToggle.textContent = next === "dark" ? "☀️" : "🌙";
}

function setStatus(message, isError = false) {
  if (!message) {
    els.statusBanner.classList.add("hidden");
    return;
  }
  els.statusBanner.textContent = message;
  els.statusBanner.classList.toggle("error", isError);
  els.statusBanner.classList.remove("hidden");
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(isoString) {
  const date = new Date(isoString);
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

async function fetchAllPublicRepos(username) {
  const repos = [];
  let page = 1;
  const perPage = 100;

  while (true) {
    const res = await fetchWithTimeout(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?type=public&sort=updated&per_page=${perPage}&page=${page}`
    );

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || `GitHub API error (${res.status})`);
    }

    const batch = await res.json();
    repos.push(...batch);
    if (batch.length < perPage) break;
    page += 1;
  }

  return repos;
}

async function loadOwnerHero() {
  if (state.ownerLoaded) return;
  try {
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(OWNER_USERNAME)}`
    );
    if (!res.ok) return;
    const ownerProfile = await res.json();
    renderHero(ownerProfile);
  } catch {
    // Hero stays hidden if owner profile cannot be fetched.
  }
}

async function loadGitHubProfile(username) {
  state.username = username;
  updateAccountToggle(username);

  const cacheKey = username.toLowerCase();
  if (state.cache[cacheKey]) {
    const { profile, repos } = state.cache[cacheKey];
    state.profile = profile;
    state.repos = repos;
    renderProfile(profile, repos);
    populateLanguageFilter(repos);
    renderRepos();
    setStatus("");
    return;
  }

  if (!state.profile) {
    els.displayName.textContent = "Loading...";
    els.profileLink.textContent = `@${username}`;
    els.profileLink.href = `https://github.com/${encodeURIComponent(username)}`;
    setStatus(`Loading public repositories for @${username}...`);
  }

  try {
    const profileRes = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}`
    );
    if (!profileRes.ok) {
      const errData = await profileRes.json().catch(() => ({}));
      throw new Error(errData.message || `User "${username}" not found.`);
    }

    const profile = await profileRes.json();
    const repos = await fetchAllPublicRepos(username);

    state.cache[cacheKey] = { profile, repos };
    state.profile = profile;
    state.repos = repos;

    if (!state.ownerLoaded && profile.login.toLowerCase() === OWNER_USERNAME) {
      renderHero(profile);
    }

    renderProfile(profile, repos);
    populateLanguageFilter(repos);
    renderRepos();

    setStatus("");
  } catch (err) {
    els.reposGrid.innerHTML = "";
    setStatus(`Could not load @${username}: ${err.message}`, true);
    els.repoCountFooter.textContent = "";
  }
}

function renderHero(profile) {
  const name = profile.name || profile.login;
  const loginKey = profile.login.toLowerCase();
  const heroOverride = HERO_PROFILES[loginKey] || {};

  document.title = `${name} — GitHub Portfolio`;

  els.heroAvatar.src = profile.avatar_url;
  els.heroAvatar.alt = `${profile.login}'s avatar`;
  els.heroName.textContent = name;

  const bioText = heroOverride.bio || profile.bio || "";
  els.heroBio.textContent = bioText;
  els.heroBio.classList.toggle("hidden", !bioText);

  const links = heroOverride.links || [];
  const heroLinks = links.map(
    (link) =>
      `<a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)}</a>`
  );
  if (links.length === 0) {
    if (profile.blog) {
      const blogUrl = profile.blog.startsWith("http") ? profile.blog : `https://${profile.blog}`;
      const label = blogUrl.toLowerCase().includes("linkedin") ? "LinkedIn" : "Website";
      heroLinks.push(
        `<a href="${escapeHtml(blogUrl)}" target="_blank" rel="noopener noreferrer">${label}</a>`
      );
    }
    if (profile.twitter_username) {
      heroLinks.push(
        `<a href="https://x.com/${encodeURIComponent(profile.twitter_username)}" target="_blank" rel="noopener noreferrer">X</a>`
      );
    }
  }
  els.heroLinks.innerHTML = heroLinks.join("");
  els.heroLinks.classList.toggle("hidden", heroLinks.length === 0);
  els.heroSection.classList.remove("hidden");
  state.ownerLoaded = true;
}

function renderProfile(profile, repos) {
  const name = profile.name || profile.login;

  els.avatar.src = profile.avatar_url;
  els.avatar.alt = `${profile.login}'s avatar`;
  els.displayName.textContent = name;
  els.profileLink.textContent = `@${profile.login}`;
  els.profileLink.href = profile.html_url;

  const totalStars = repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  els.statRepos.textContent = profile.public_repos ?? repos.length;
  els.statStars.textContent = totalStars.toLocaleString();
  els.statFollowers.textContent = (profile.followers ?? 0).toLocaleString();
}

function populateLanguageFilter(repos) {
  const languages = Array.from(
    new Set(repos.map((r) => r.language).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  els.languageFilter.innerHTML =
    `<option value="all">All Languages</option>` +
    languages.map((lang) => `<option value="${escapeHtml(lang)}">${escapeHtml(lang)}</option>`).join("");
}

function getFilteredRepos() {
  const query = els.searchInput.value.trim().toLowerCase();
  const lang = els.languageFilter.value;
  const sort = els.sortSelect.value;
  const hideForks = els.hideForks.checked;

  let list = state.repos.filter((repo) => {
    if (hideForks && repo.fork) return false;
    if (lang !== "all" && repo.language !== lang) return false;
    if (query) {
      const haystack = [
        repo.name,
        repo.description || "",
        ...(repo.topics || []),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  list.sort((a, b) => {
    if (sort === "stars") return b.stargazers_count - a.stargazers_count;
    if (sort === "forks") return b.forks_count - a.forks_count;
    if (sort === "name") return a.name.localeCompare(b.name);
    return new Date(b.updated_at) - new Date(a.updated_at);
  });

  return list;
}

function renderRepos() {
  const repos = getFilteredRepos();
  els.repoCountFooter.textContent = `Showing ${repos.length} of ${state.repos.length} public repositories`;

  if (repos.length === 0) {
    els.reposGrid.innerHTML = "";
    setStatus("No repositories match your current filters.");
    return;
  }

  setStatus("");
  els.reposGrid.innerHTML = repos
    .map((repo) => {
      const langColor = LANGUAGE_COLORS[repo.language] || "#8b949e";
      const topicsHtml = (repo.topics || [])
        .slice(0, 5)
        .map((t) => `<span class="topic">${escapeHtml(t)}</span>`)
        .join("");

      const badge = repo.archived
        ? `<span class="badge">Archived</span>`
        : repo.fork
          ? `<span class="badge">Fork</span>`
          : "";

      const homepageLink = repo.homepage
        ? `<a href="${escapeHtml(repo.homepage.startsWith("http") ? repo.homepage : `https://${repo.homepage}`)}" target="_blank" rel="noopener noreferrer">Live Demo ↗</a>`
        : "";

      const chickData = getHatchedChick(repo.full_name);
      const chickHtml = chickData ? buildChickHtml(chickData.color, chickData.digit) : "";

      return `
        <article class="repo-card" data-repo="${escapeHtml(repo.full_name)}">
          ${chickHtml}
          <div>
            <div class="repo-header">
              <h2 class="repo-title">
                <a href="${escapeHtml(repo.html_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(repo.name)}</a>
              </h2>
              ${badge}
            </div>
            <p class="repo-desc">${escapeHtml(repo.description || "No description provided.")}</p>
            ${topicsHtml ? `<div class="topics">${topicsHtml}</div>` : ""}
          </div>
          <div class="repo-footer">
            ${
              repo.language
                ? `<span class="lang-item"><span class="lang-dot" style="background:${langColor}"></span>${escapeHtml(repo.language)}</span>`
                : ""
            }
            <span>★ ${repo.stargazers_count}</span>
            <span>⑂ ${repo.forks_count}</span>
            <span>Updated ${formatDate(repo.updated_at)}</span>
            <div class="repo-links">${homepageLink}</div>
          </div>
        </article>
      `;
    })
    .join("");
}

// Event listeners
els.themeToggle.addEventListener("click", toggleTheme);

els.accountToggle.addEventListener("click", (e) => {
  const btn = e.target.closest(".toggle-option");
  if (!btn || !btn.dataset.user) return;
  switchAccount(btn.dataset.user);
});

[els.searchInput, els.languageFilter, els.sortSelect, els.hideForks].forEach((el) => {
  el.addEventListener("input", renderRepos);
  el.addEventListener("change", renderRepos);
});

// Easter eggs
function showEasterToast(text) {
  const toast = document.createElement("div");
  toast.className = "easter-toast";
  toast.textContent = text;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 2700);
}

function launchRocket() {
  const rocket = document.createElement("div");
  rocket.className = "easter-rocket";
  rocket.textContent = "🚀";
  document.body.appendChild(rocket);
  showEasterToast("🚀 Rocketmen! To the moon!");
  setTimeout(() => rocket.remove(), 2200);
}

function launchConfetti() {
  const symbols = ["✨", "🎉", "⭐", "💎", "🔥"];
  showEasterToast("✨ Konami code unlocked!");
  for (let i = 0; i < 28; i += 1) {
    const piece = document.createElement("div");
    piece.className = "easter-confetti";
    piece.textContent = symbols[i % symbols.length];
    piece.style.left = `${Math.random() * 100}vw`;
    piece.style.setProperty("--fall-duration", `${1.7 + Math.random() * 1.4}s`);
    piece.style.animationDelay = `${Math.random() * 0.45}s`;
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 3600);
  }
}

function triggerMatrixMode() {
  document.body.classList.add("matrix-mode");
  showEasterToast("🕶️ Wake up, Neo...");
  clearTimeout(window.__matrixTimer);
  window.__matrixTimer = setTimeout(() => {
    document.body.classList.remove("matrix-mode");
  }, 5000);
}

function launchUfo() {
  const ufo = document.createElement("div");
  ufo.className = "easter-ufo";
  ufo.textContent = "🛸";
  document.body.appendChild(ufo);
  showEasterToast("🛸 They are inspecting your repos...");
  setTimeout(() => ufo.remove(), 3300);
}

function triggerBarrelRoll() {
  document.body.classList.remove("barrel-roll");
  void document.body.offsetWidth;
  document.body.classList.add("barrel-roll");
  showEasterToast("🌀 Do a barrel roll!");
  setTimeout(() => document.body.classList.remove("barrel-roll"), 1050);
}

function triggerPartyMode() {
  document.body.classList.add("party-mode");
  launchConfetti();
  showEasterToast("🪩 Party mode!");
  clearTimeout(window.__partyTimer);
  window.__partyTimer = setTimeout(() => {
    document.body.classList.remove("party-mode");
  }, 4500);
}

const KONAMI_SEQUENCE = [
  "arrowup",
  "arrowup",
  "arrowdown",
  "arrowdown",
  "arrowleft",
  "arrowright",
  "arrowleft",
  "arrowright",
  "b",
  "a",
];
let keyHistory = [];
let typedBuffer = "";

document.addEventListener("keydown", (e) => {
  const tag = e.target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

  const key = e.key.toLowerCase();
  keyHistory.push(key);
  if (keyHistory.length > KONAMI_SEQUENCE.length) {
    keyHistory.shift();
  }
  if (
    keyHistory.length === KONAMI_SEQUENCE.length &&
    KONAMI_SEQUENCE.every((k, idx) => k === keyHistory[idx])
  ) {
    keyHistory = [];
    launchConfetti();
  }

  if (key.length === 1 && /[a-z]/.test(key)) {
    typedBuffer = (typedBuffer + key).slice(-16);
    if (typedBuffer.endsWith("rocketmen") || typedBuffer.endsWith("rocketman")) {
      typedBuffer = "";
      launchRocket();
    } else if (typedBuffer.endsWith("matrix")) {
      typedBuffer = "";
      triggerMatrixMode();
    } else if (typedBuffer.endsWith("ufo") || typedBuffer.endsWith("aliens")) {
      typedBuffer = "";
      launchUfo();
    } else if (typedBuffer.endsWith("barrelroll")) {
      typedBuffer = "";
      triggerBarrelRoll();
    } else if (typedBuffer.endsWith("party") || typedBuffer.endsWith("disco")) {
      typedBuffer = "";
      triggerPartyMode();
    }
  }

  if (key.length === 1 && /[0-9]/.test(key)) {
    handleDigitSpam(key);
  }
});

const greetingPill = document.querySelector(".greeting-pill");
if (greetingPill) {
  const greetings = ["hi its me", "still me 👋", "built with ☕", "peud or aryan?"];
  let greetingIdx = 0;
  let clickCount = 0;
  let clickTimer = null;

  greetingPill.addEventListener("click", () => {
    clickCount += 1;
    clearTimeout(clickTimer);
    clickTimer = setTimeout(() => {
      clickCount = 0;
    }, 500);

    if (clickCount >= 3) {
      clickCount = 0;
      greetingIdx = (greetingIdx + 1) % greetings.length;
      greetingPill.textContent = greetings[greetingIdx];
    }
  });
}

const ghIcon = document.querySelector(".gh-icon");
if (ghIcon) {
  let iconClicks = 0;
  let iconTimer = null;
  ghIcon.addEventListener("click", () => {
    iconClicks += 1;
    clearTimeout(iconTimer);
    iconTimer = setTimeout(() => {
      iconClicks = 0;
    }, 900);
    if (iconClicks >= 5) {
      iconClicks = 0;
      showEasterToast("🤫 Try: rocketmen, ufo, matrix, party, barrelroll");
    }
  });
}

const CHICK_COLORS = {
  1: "#facc15",
  2: "#38bdf8",
  3: "#f472b6",
  4: "#4ade80",
  5: "#fb923c",
  6: "#a78bfa",
  7: "#f87171",
  8: "#2dd4bf",
  9: "#e879f9",
  0: "#cbd5e1",
};

function getHatchedChick(repoFullName) {
  return state.hatchedChicks[repoFullName] || null;
}

function saveHatchedChick(repoFullName, digit, color) {
  state.hatchedChicks[repoFullName] = { digit, color };
}

function buildChickHtml(color, digit) {
  return `
    <div class="repo-chick" title="Chick #${escapeHtml(digit)} (click to peep!)" aria-label="Hatched chick #${escapeHtml(digit)}">
      <svg viewBox="0 0 64 64" width="34" height="34">
        <ellipse cx="32" cy="40" rx="18" ry="16" fill="${escapeHtml(color)}" />
        <circle cx="32" cy="22" r="13" fill="${escapeHtml(color)}" />
        <ellipse cx="20" cy="40" rx="6" ry="9" transform="rotate(-15 20 40)" fill="${escapeHtml(color)}" opacity="0.85" />
        <ellipse cx="44" cy="40" rx="6" ry="9" transform="rotate(15 44 40)" fill="${escapeHtml(color)}" opacity="0.85" />
        <circle cx="27" cy="20" r="2.2" fill="#111827" />
        <circle cx="37" cy="20" r="2.2" fill="#111827" />
        <polygon points="32,24 28,28 36,28" fill="#f97316" />
        <path d="M25 54 L23 59 M25 54 L27 59 M39 54 L37 59 M39 54 L41 59" stroke="#f97316" stroke-width="2.5" stroke-linecap="round" />
      </svg>
    </div>
  `;
}

let spamDigit = null;
let spamCount = 0;
let spamResetTimer = null;

function handleDigitSpam(digit) {
  if (spamDigit !== digit) {
    spamDigit = digit;
    spamCount = 1;
  } else {
    spamCount += 1;
  }

  clearTimeout(spamResetTimer);
  spamResetTimer = setTimeout(() => {
    spamDigit = null;
    spamCount = 0;
  }, 2000);

  if (spamCount < 15) return;

  spamDigit = null;
  spamCount = 0;

  const index = digit === "0" ? 9 : Number(digit) - 1;
  const cards = els.reposGrid.querySelectorAll(".repo-card");
  const targetCard = cards[index];
  if (!targetCard) {
    showEasterToast(`🥚 No repo #${digit} visible right now!`);
    return;
  }

  hatchRepoEgg(targetCard, digit);
}

function hatchRepoEgg(cardEl, digit) {
  const repoFullName = cardEl.dataset.repo;
  if (!repoFullName) return;

  if (cardEl.dataset.hatching === "true" || getHatchedChick(repoFullName)) {
    showEasterToast(`🐥 Repo #${digit} already hatched!`);
    return;
  }

  cardEl.dataset.hatching = "true";
  const color = CHICK_COLORS[digit] || "#facc15";

  cardEl.classList.add("card-cracking");

  const crackSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  crackSvg.setAttribute("class", "repo-crack");
  crackSvg.setAttribute("viewBox", "0 0 200 24");
  crackSvg.setAttribute("preserveAspectRatio", "none");
  crackSvg.innerHTML = `<polyline points="0,12 28,6 52,18 82,4 104,16 132,5 160,19 200,10" fill="none" stroke="#f8fafc" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />`;
  cardEl.appendChild(crackSvg);

  const eggEl = document.createElement("div");
  eggEl.className = "egg-drop";
  eggEl.textContent = "🥚";
  cardEl.appendChild(eggEl);

  setTimeout(() => {
    saveHatchedChick(repoFullName, digit, color);
    cardEl.insertAdjacentHTML("afterbegin", buildChickHtml(color, digit));
    showEasterToast(`🐣 A #${digit} chick hatched!`);
  }, 1500);

  setTimeout(() => {
    cardEl.classList.remove("card-cracking");
    crackSvg.remove();
    eggEl.remove();
    delete cardEl.dataset.hatching;
  }, 1700);
}

els.reposGrid.addEventListener("click", (e) => {
  const chick = e.target.closest(".repo-chick");
  if (!chick) return;
  showEasterToast("🐥 Peep peep!");
});

function preloadImage(url) {
  return new Promise((resolve) => {
    if (!url) {
      resolve();
      return;
    }
    const done = (() => {
      let settled = false;
      return () => {
        if (settled) return;
        settled = true;
        resolve();
      };
    })();
    const timer = setTimeout(done, 4000);
    const img = new Image();
    img.onload = () => {
      clearTimeout(timer);
      done();
    };
    img.onerror = () => {
      clearTimeout(timer);
      done();
    };
    img.src = url;
  });
}

async function fetchWithTimeout(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAccountBundle(username) {
  const profileRes = await fetchWithTimeout(
    `https://api.github.com/users/${encodeURIComponent(username)}`
  );
  if (!profileRes.ok) {
    const errData = await profileRes.json().catch(() => ({}));
    throw new Error(errData.message || `User "${username}" not found.`);
  }
  const profile = await profileRes.json();
  const repos = await fetchAllPublicRepos(username);
  await preloadImage(profile.avatar_url);
  return { profile, repos };
}

async function initApp() {
  initTheme();
  const initialUser = detectInitialUsername();
  state.username = initialUser;
  updateAccountToggle(initialUser);

  try {
    const results = await Promise.allSettled(
      PRESET_ACCOUNTS.map(async (acct) => {
        const bundle = await fetchAccountBundle(acct);
        state.cache[acct.toLowerCase()] = bundle;
        return { acct, bundle };
      })
    );

    const ownerEntry = state.cache[OWNER_USERNAME];
    if (ownerEntry) {
      renderHero(ownerEntry.profile);
    }

    const initialKey = initialUser.toLowerCase();
    const initialEntry = state.cache[initialKey];
    if (initialEntry) {
      state.profile = initialEntry.profile;
      state.repos = initialEntry.repos;
      renderProfile(initialEntry.profile, initialEntry.repos);
      populateLanguageFilter(initialEntry.repos);
      renderRepos();
      setStatus("");
    } else {
      const failed = results.find((r) => r.status === "rejected");
      const msg = failed?.reason?.message || "Failed to load GitHub data.";
      setStatus(`Could not load @${initialUser}: ${msg}`, true);
      els.repoCountFooter.textContent = "";
    }
  } catch (err) {
    setStatus(`Could not load GitHub data: ${err.message}`, true);
    els.repoCountFooter.textContent = "";
  } finally {
    if (els.pageLoader) els.pageLoader.remove();
    if (els.appContainer) els.appContainer.classList.remove("page-loading");
  }
}

// Initialize
initApp();
