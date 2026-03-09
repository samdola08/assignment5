// API Base URL
const API_BASE = "https://phi-lab-server.vercel.app/api/v1/lab";

// State Management
let currentIssues = [];
let currentFilter = "all";
let isLoading = false;

// ==================== LOGIN PAGE FUNCTIONS ====================
document.addEventListener("DOMContentLoaded", () => {
  const path = window.location.pathname;

  if (path.includes("dashboard.html")) {
    checkAuth();
    initializeDashboard();
  } else {
    setupLoginForm();
  }
});

function setupLoginForm() {
  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    document.getElementById("username").value = "admin";
    document.getElementById("password").value = "admin123";
    loginForm.addEventListener("submit", handleLogin);
  }
}

function handleLogin(e) {
  e.preventDefault();

  const username = document.getElementById("username").value;
  const password = document.getElementById("password").value;
  const errorDiv = document.getElementById("loginError");

  if (username === "admin" && password === "admin123") {
    localStorage.setItem("isAuthenticated", "true");
    localStorage.setItem("loginTime", new Date().getTime());
    window.location.href = "dashboard.html";
  } else {
    errorDiv.textContent = "Invalid credentials! Use admin/admin123";
    errorDiv.style.display = "block";
  }
}

function checkAuth() {
  const isAuth = localStorage.getItem("isAuthenticated");
  const loginTime = localStorage.getItem("loginTime");
  const currentTime = new Date().getTime();

  if (!isAuth || !loginTime || currentTime - loginTime > 24 * 60 * 60 * 1000) {
    localStorage.removeItem("isAuthenticated");
    localStorage.removeItem("loginTime");
    window.location.href = "index.html";
  }
}

// ==================== DASHBOARD FUNCTIONS ====================
async function initializeDashboard() {
  setupEventListeners();
  await fetchIssues();
}

function setupEventListeners() {
  // Tab buttons
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      document.querySelectorAll(".tab-btn").forEach((b) => {
        b.classList.remove("active");
      });
      e.target.classList.add("active");
      currentFilter = e.target.dataset.status;
      filterAndDisplayIssues();
    });
  });

  // Search
  const searchBtn = document.getElementById("searchBtn");
  const searchInput = document.getElementById("searchInput");

  if (searchBtn) {
    searchBtn.addEventListener("click", performSearch);
  }

  if (searchInput) {
    searchInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") performSearch();
    });
  }


}

async function fetchIssues() {
  showLoading(true);
  try {
    const response = await fetch(`${API_BASE}/issues`);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data.data && Array.isArray(data.data)) {
      currentIssues = data.data;
    } else if (Array.isArray(data)) {
      currentIssues = data;
    } else {
      currentIssues = [];
    }

    filterAndDisplayIssues();
    updateStats();
  } catch (error) {
    console.error("Error fetching issues:", error);
    loadSampleData();
  } finally {
    showLoading(false);
  }
}

function filterAndDisplayIssues() {
  let filteredIssues = currentIssues;

  if (currentFilter !== "all") {
    filteredIssues = currentIssues.filter(
      (issue) =>
        issue.status &&
        issue.status.toLowerCase() === currentFilter.toLowerCase(),
    );
  }

  displayIssues(filteredIssues);
}

function displayIssues(issues) {
  const grid = document.getElementById("issuesGrid");

  if (!grid) return;

  if (!issues || issues.length === 0) {
    grid.innerHTML = '<div class="no-issues">No issues found</div>';
    return;
  }

  grid.innerHTML = issues
    .map((issue) => {
      const status = issue.status || "unknown";
      const borderColor =
        status.toLowerCase() === "open" ? "#10b981" : "#8b5cf6";

      const statusIcon =
        status.toLowerCase() === "open"
          ? '<i class="fa-regular fa-circle-check" style="color: #10b981; background-color: #9cddc7; padding: 8px; border-radius: 50%; font-size: 16px;"></i>'
          : '<i class="fa-regular fa-circle-check" style="color: #9975ef; background-color: #c5b7e8; padding: 8px; border-radius: 50%; font-size: 16px;"></i>';
      // Priority with different colors
      const priority = issue.priority || "low";
      let priorityClass = "";
      let priorityIcon = "";

      switch (priority.toLowerCase()) {
        case "high":
          priorityClass = "high";
          priorityIcon = '<i class="fa-solid fa-arrow-up"></i>';
          break;
        case "medium":
          priorityClass = "medium";
          priorityIcon = '<i class="fa-solid fa-minus"></i>';
          break;
        case "low":
          priorityClass = "low";
          priorityIcon = '<i class="fa-solid fa-arrow-down"></i>';
          break;
        default:
          priorityClass = "low";
          priorityIcon = '<i class="fa-regular fa-circle"></i>';
      }

      // Labels
      const labels = issue.labels || [];
      const labelElements = labels
        .map((label) => {
          const labelLower = label.toLowerCase();
          let labelClass = "default";
          let labelIcon = '<i class="fa-regular fa-circle"></i>';

          if (labelLower.includes("bug")) {
            labelClass = "bug";
            labelIcon = '<i class="fa-solid fa-bug"></i>';
          } else if (
            labelLower.includes("help wanted") ||
            labelLower.includes("help")
          ) {
            labelClass = "help-wanted";
            labelIcon = '<i class="fa-solid fa-hand"></i>';
          } else if (
            labelLower.includes("enhancement") ||
            labelLower.includes("feature")
          ) {
            labelClass = "enhancement";
            labelIcon = '<i class="fa-solid fa-star"></i>';
          } else if (labelLower.includes("documentation")) {
            labelClass = "documentation";
            labelIcon = '<i class="fa-solid fa-book"></i>';
          }

          return `<span class="label-badge ${labelClass}">${labelIcon} ${escapeHtml(label)}</span>`;
        })
        .join("");

      const formattedDate = issue.createdAt
        ? new Date(issue.createdAt).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
          })
        : "Unknown";

      return `
            <div onclick="openIssueModal(${issue.id})" class="issue-card" style="border-top-color: ${borderColor}">
                <div class="card-content">
                    <!-- Title Row with Status Icon and Priority Badge -->
                    <div class="title-row">
                        <div class="status-icon-wrapper">${statusIcon}</div>
                        <div class="priority-badge ${priorityClass}">
                            ${priorityIcon} <span>${escapeHtml(priority)}</span>
                        </div>
                    </div>
                    
                    <!-- Title -->
                    <h3 class="card-title">${escapeHtml(issue.title || "Untitled")}</h3>
                    
                    <!-- Description -->
                    <p class="card-description">${escapeHtml(issue.description || "No description")}</p>
                    
                    <!-- Labels Container -->
                    <div class="labels-container">
                        ${labelElements || '<span class="no-labels">No labels</span>'}
                    </div>
                    
                    <!-- Author Badge -->
                    <div class="author-badge">
                        <i class="fa-regular fa-user"></i>
                        <span>${escapeHtml(issue.author || "Unknown")}</span>
                    </div>
                    
                    <!-- Date Row -->
                    <div class="date-row">
                        <i class="fa-regular fa-calendar"></i>
                        <span class="date-text">${formattedDate}</span>
                    </div>
                </div>
            </div>
        `;
    })
    .join("");
}

function escapeHtml(text) {
  if (!text) return "";
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function updateStats() {
  const issueCountEl = document.getElementById("issueCount");
  const openCountEl = document.getElementById("openCount");
  const closedCountEl = document.getElementById("closedCount");

  if (issueCountEl) {
    issueCountEl.textContent = currentIssues.length;
  }

  if (openCountEl) {
    openCountEl.textContent = currentIssues.filter(
      (i) => i.status && i.status.toLowerCase() === "open",
    ).length;
  }

  if (closedCountEl) {
    closedCountEl.textContent = currentIssues.filter(
      (i) => i.status && i.status.toLowerCase() === "closed",
    ).length;
  }
}

async function performSearch() {
  const searchInput = document.getElementById("searchInput");
  if (!searchInput) return;

  const searchTerm = searchInput.value.trim();

  if (!searchTerm) {
    await fetchIssues();
    return;
  }

  showLoading(true);
  try {
    const response = await fetch(
      `${API_BASE}/issues/search?q=${encodeURIComponent(searchTerm)}`,
    );

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();

    if (data.data && Array.isArray(data.data)) {
      currentIssues = data.data;
    } else if (Array.isArray(data)) {
      currentIssues = data;
    } else {
      currentIssues = currentIssues.filter(
        (issue) =>
          (issue.title &&
            issue.title.toLowerCase().includes(searchTerm.toLowerCase())) ||
          (issue.description &&
            issue.description.toLowerCase().includes(searchTerm.toLowerCase())),
      );
    }

    filterAndDisplayIssues();
    updateStats();
  } catch (error) {
    console.error("Error searching issues:", error);

    currentIssues = currentIssues.filter(
      (issue) =>
        (issue.title &&
          issue.title.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (issue.description &&
          issue.description.toLowerCase().includes(searchTerm.toLowerCase())),
    );

    filterAndDisplayIssues();
    updateStats();
  } finally {
    showLoading(false);
  }
}

async function openIssueModal(issueId) {
  showLoading(true);
  try {
    const response = await fetch(`${API_BASE}/issue/${issueId}`);

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    const issue = data.data || data;

    if (!issue || !issue.id) {
      throw new Error("No issue data found");
    }

    showIssueModal(issue);
  } catch (error) {
    console.error("Error fetching issue details:", error);

    const localIssue = currentIssues.find((i) => i.id === issueId);
    if (localIssue) {
      showIssueModal(localIssue);
    } else {
      alert("Failed to load issue details");
    }
  } finally {
    showLoading(false);
  }
}

function showIssueModal(issue) {
  document.getElementById("modalTitle").textContent =
    issue.title || "Issue Details";

  const createdDate = issue.createdAt
    ? new Date(issue.createdAt).toLocaleString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Unknown";

  const updatedDate = issue.updatedAt
    ? new Date(issue.updatedAt).toLocaleString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Unknown";
  const labels = issue.labels || [];
  const labelElements = labels
    .map((label) => {
      const labelLower = label.toLowerCase();
      let icon = '<i class="fa-regular fa-circle"></i>';

      if (labelLower.includes("bug")) icon = '<i class="fa-solid fa-bug"></i>';
      else if (labelLower.includes("help"))
        icon = '<i class="fa-solid fa-hand"></i>';
      else if (labelLower.includes("enhancement"))
        icon = '<i class="fa-solid fa-star"></i>';
      else if (labelLower.includes("documentation"))
        icon = '<i class="fa-solid fa-book"></i>';

      return `<span class="modal-label-badge">${icon} ${escapeHtml(label)}</span>`;
    })
    .join("");

const modalContent = document.getElementById("modalContent");

modalContent.innerHTML = `
<div class="modal-section">

<div class="modal-grid">

<div class="modal-value">
<div class="status-pill ${issue.status === "open" ? "open" : "closed"}">
${escapeHtml(issue.status || "Unknown")}
</div>
</div>

<div class="modal-value">
Opened by ${escapeHtml(issue.author || "Unknown")}
</div>

<div class="date-item">
<span class="date-value">
${createdDate}
</span>
</div>

</div>

<div class="modal-labels">
${labelElements || '<span class="no-labels">No labels</span>'}
</div>

<p class="modal-description">
${escapeHtml(issue.description || "No description")}
</p>

<div class="modal-grid">

<div>
<div class="modal-label">Assignee</div>
<div class="modal-value">
<i class="fa-regular fa-user"></i>
${escapeHtml(issue.assignee || "Unassigned")}
</div>
</div>

<div>
  <div class="modal-label">Priority</div>
  <div class="modal-priority-badge ${(issue.priority || "low").toLowerCase()}">
    ${getPriorityIcon(issue.priority)}
    ${escapeHtml(issue.priority || "Not set")}
  </div>
</div>

</div>

<div class="modal-footer">
<button class="modal-btn modal-btn-secondary" onclick="closeModal()">
Close
</button>
</div>

</div>
`;

  document.getElementById("issueModal").classList.remove("hidden");
}

function getPriorityIcon(priority) {
  const p = (priority || "low").toLowerCase();
  switch (p) {
    case "high":
      return '<i class="fa-solid fa-arrow-up" style="color: #ef4444;"></i>';
    case "medium":
      return '<i class="fa-solid fa-minus" style="color: #eab308;"></i>';
    case "low":
      return '<i class="fa-solid fa-arrow-down" style="color: #6b7280;"></i>';
    default:
      return '<i class="fa-regular fa-circle" style="color: #6b7280;"></i>';
  }
}

function closeModal() {
  const modal = document.getElementById("issueModal");
  if (modal) {
    modal.classList.add("hidden");
  }
}

function showLoading(show) {
  const spinner = document.getElementById("loadingSpinner");
  if (spinner) {
    if (show) {
      spinner.classList.remove("hidden");
    } else {
      spinner.classList.add("hidden");
    }
  }
}

function logout() {
  localStorage.removeItem("isAuthenticated");
  localStorage.removeItem("loginTime");
  window.location.href = "index.html";
}

window.onclick = function (event) {
  const modal = document.getElementById("issueModal");
  if (event.target === modal) {
    closeModal();
  }
};

window.openIssueModal = openIssueModal;
window.closeModal = closeModal;
window.logout = logout;
