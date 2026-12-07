// Set your GitHub username here as a fallback when running locally
// or on a custom domain. When hosted on <username>.github.io, the
// username is detected automatically from the URL.
const DEFAULT_USERNAME = "octocat";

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
  profile: null,
  repos: [],
};

const els = {
  topbarTitle: document.getElementById("topbar-title"),
  userForm: document.getElementById("user-form"),
  usernameInput: document.getElementById("username-input"),
  themeToggle: document.getElementById("theme-toggle"),
  profileSection: document.getElementById("profile-section"),
  avatar: document.getElementById("avatar"),
  displayName: document.getElementById("display-name"),
  profileLink: document.getElementById("profile-link"),
  bio: document.getElementById("bio"),
  profileMeta: document.getElementById("profile-meta"),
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

function detectInitialUsername() {
  const params = new URLSearchParams(window.location.search);
  const queryUser = params.get("user")?.trim();
  if (queryUser) return queryUser;

  const host = window.location.hostname.toLowerCase();
  if (host.endsWith(".github.io")) {
    const subdomain = host.replace(".github.io", "");
    if (subdomain && subdomain !== "www") return subdomain;
  }

  return DEFAULT_USERNAME;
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
    const res = await fetch(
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

async function loadGitHubProfile(username) {
  state.username = username;
  els.usernameInput.value = username;
  els.reposGrid.innerHTML = "";
  els.profileSection.classList.add("hidden");
  els.controlsSection.classList.add("hidden");
  setStatus(`Loading public repositories for @${username}...`);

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

    state.profile = profile;
    state.repos = repos;

    renderProfile(profile, repos);
    populateLanguageFilter(repos);
    renderRepos();

    els.profileSection.classList.remove("hidden");
    els.controlsSection.classList.remove("hidden");
    setStatus("");
  } catch (err) {
    setStatus(`Could not load @${username}: ${err.message}`, true);
    els.repoCountFooter.textContent = "";
  }
}

function renderProfile(profile, repos) {
  const name = profile.name || profile.login;
  document.title = `${name} — GitHub Portfolio`;
  els.topbarTitle.textContent = `${name}`;

  els.avatar.src = profile.avatar_url;
  els.avatar.alt = `${profile.login}'s avatar`;
  els.displayName.textContent = name;
  els.profileLink.textContent = `@${profile.login}`;
  els.profileLink.href = profile.html_url;
  els.bio.textContent = profile.bio || "";
  els.bio.classList.toggle("hidden", !profile.bio);

  const metaParts = [];
  if (profile.location) metaParts.push(`<span>📍 ${escapeHtml(profile.location)}</span>`);
  if (profile.company) metaParts.push(`<span>🏢 ${escapeHtml(profile.company)}</span>`);
  if (profile.blog) {
    const url = profile.blog.startsWith("http") ? profile.blog : `https://${profile.blog}`;
    metaParts.push(
      `<span>🔗 <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(profile.blog)}</a></span>`
    );
  }
  els.profileMeta.innerHTML = metaParts.join("");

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

      return `
        <article class="repo-card">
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

els.userForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const nextUser = els.usernameInput.value.trim();
  if (!nextUser) return;
  const url = new URL(window.location.href);
  url.searchParams.set("user", nextUser);
  window.history.replaceState({}, "", url);
  loadGitHubProfile(nextUser);
});

[els.searchInput, els.languageFilter, els.sortSelect, els.hideForks].forEach((el) => {
  el.addEventListener("input", renderRepos);
  el.addEventListener("change", renderRepos);
});

// Initialize
initTheme();
loadGitHubProfile(detectInitialUsername());
