// ===========================
// POLLWAVE — FRONTEND LOGIC
// ===========================

const API_BASE = "http://localhost:3000";

// Client ID to track duplicate votes per browser
const CLIENT_ID = (() => {
  let id = localStorage.getItem("pw_client_id");
  if (!id) {
    id = "cid_" + Math.random().toString(36).slice(2) + Date.now();
    localStorage.setItem("pw_client_id", id);
  }
  return id;
})();

// Track which polls this client has voted on
const votedPolls = JSON.parse(localStorage.getItem("pw_voted") || "{}");

function saveVoted() {
  localStorage.setItem("pw_voted", JSON.stringify(votedPolls));
}

// ===========================
// API HELPERS
// ===========================

async function apiGet(path) {
  const res = await fetch(API_BASE + path);
  if (!res.ok) throw new Error((await res.json()).error);
  return res.json();
}

async function apiPost(path, body) {
  const res = await fetch(API_BASE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

async function apiDelete(path) {
  const res = await fetch(API_BASE + path, { method: "DELETE" });
  if (!res.ok) throw new Error((await res.json()).error);
  return res.json();
}

// ===========================
// TOAST
// ===========================

let toastTimer;
function showToast(msg, type = "") {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.className = "toast show " + type;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.className = "toast"; }, 3000);
}

// ===========================
// OPTION FIELDS
// ===========================

const letters = ["A", "B", "C", "D"];

function getOptionCount() {
  return document.querySelectorAll(".option-input").length;
}

function addOption() {
  const list = document.getElementById("optionsList");
  const count = getOptionCount();
  if (count >= 4) { showToast("Maximum 4 options allowed", "error"); return; }
  const row = document.createElement("div");
  row.className = "option-row";
  row.innerHTML = `
    <span class="opt-num">${letters[count]}</span>
    <input type="text" class="option-input" placeholder="Option ${letters[count]}" maxlength="100" />
  `;
  list.appendChild(row);
  row.querySelector("input").focus();
}

function removeOption() {
  const list = document.getElementById("optionsList");
  const count = getOptionCount();
  if (count <= 2) { showToast("Minimum 2 options required", "error"); return; }
  list.removeChild(list.lastElementChild);
}

// ===========================
// CREATE POLL
// ===========================

async function createPoll() {
  const question = document.getElementById("questionInput").value.trim();
  const optionInputs = document.querySelectorAll(".option-input");
  const options = Array.from(optionInputs).map((i) => i.value.trim()).filter(Boolean);
  const errorEl = document.getElementById("createError");
  errorEl.textContent = "";

  if (!question) { errorEl.textContent = "Please enter a question."; return; }
  if (options.length < 2) { errorEl.textContent = "Please fill in at least 2 options."; return; }

  const btn = document.getElementById("createPollBtn");
  btn.textContent = "Launching…";
  btn.disabled = true;

  try {
    await apiPost("/polls", { question, options });
    showToast("Poll launched! 🎉", "success");
    // Reset form
    document.getElementById("questionInput").value = "";
    document.querySelectorAll(".option-input").forEach((inp) => (inp.value = ""));
    // Remove extra options
    const list = document.getElementById("optionsList");
    while (list.children.length > 2) list.removeChild(list.lastElementChild);
    loadPolls();
  } catch (err) {
    errorEl.textContent = err.message;
  } finally {
    btn.textContent = "Launch Poll →";
    btn.disabled = false;
  }
}

// ===========================
// VOTE
// ===========================

async function vote(pollId, optionIndex) {
  if (votedPolls[pollId] !== undefined) {
    showToast("You've already voted on this poll", "error");
    return;
  }
  try {
    const result = await apiPost(`/polls/${pollId}/vote`, { optionIndex, voterId: CLIENT_ID });
    votedPolls[pollId] = optionIndex;
    saveVoted();
    renderPollCard(result, true);
    showToast("Vote recorded! ✓", "success");
  } catch (err) {
    if (err.message.includes("already voted")) {
      votedPolls[pollId] = optionIndex;
      saveVoted();
    }
    showToast(err.message, "error");
  }
}

// ===========================
// DELETE POLL
// ===========================

async function deletePoll(pollId) {
  if (!confirm("Delete this poll? This cannot be undone.")) return;
  try {
    await apiDelete(`/polls/${pollId}`);
    const card = document.getElementById("poll-" + pollId);
    if (card) {
      card.style.opacity = "0";
      card.style.transform = "scale(0.95)";
      card.style.transition = "opacity 0.25s, transform 0.25s";
      setTimeout(() => { card.remove(); checkEmpty(); }, 250);
    }
    showToast("Poll deleted", "");
  } catch (err) {
    showToast(err.message, "error");
  }
}

// ===========================
// RENDER
// ===========================

function renderPollCard(poll, replace = false) {
  const container = document.getElementById("pollsContainer");
  const hasVoted = votedPolls[poll.id] !== undefined;

  // Build options HTML
  let optionsHTML = "";
  if (hasVoted) {
    // Results view
    const maxVotes = Math.max(...poll.options.map((o) => o.votes));
    optionsHTML = `<div class="poll-results">`;
    poll.options.forEach((opt, i) => {
      const isWinner = opt.votes === maxVotes && maxVotes > 0;
      const isMyVote = votedPolls[poll.id] === i;
      optionsHTML += `
        <div class="result-item ${isWinner ? "winner" : ""}">
          <div class="result-label">
            <span class="result-text">
              <span class="opt-letter">${letters[i]}</span>
              ${escapeHtml(opt.text)} ${isMyVote ? "✓" : ""}
            </span>
            <span class="result-stats">
              <span class="result-pct">${opt.percentage}%</span>
              <span class="result-count">${opt.votes}v</span>
            </span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width: ${opt.percentage}%"></div>
          </div>
        </div>`;
    });
    optionsHTML += `</div>
      <div class="voted-badge">✔ You voted</div>`;
  } else {
    // Voting view
    optionsHTML = `<div class="poll-options">`;
    poll.options.forEach((opt, i) => {
      optionsHTML += `
        <button class="vote-btn" onclick="vote('${poll.id}', ${i})">
          <span class="opt-letter">${letters[i]}</span>
          ${escapeHtml(opt.text)}
        </button>`;
    });
    optionsHTML += `</div>`;
  }

  const cardHTML = `
    <div class="poll-card" id="poll-${poll.id}">
      <div class="poll-header">
        <div class="poll-question">${escapeHtml(poll.question)}</div>
        <div class="poll-meta">
          <span class="total-votes">${poll.totalVotes} vote${poll.totalVotes !== 1 ? "s" : ""}</span>
          <button class="btn-delete" onclick="deletePoll('${poll.id}')" title="Delete poll">✕</button>
        </div>
      </div>
      ${optionsHTML}
    </div>`;

  if (replace) {
    const existing = document.getElementById("poll-" + poll.id);
    if (existing) {
      existing.outerHTML = cardHTML;
      return;
    }
  }

  // Prepend new card
  const emptyState = container.querySelector(".empty-state");
  if (emptyState) emptyState.remove();

  const wrapper = document.createElement("div");
  wrapper.innerHTML = cardHTML;
  container.insertBefore(wrapper.firstElementChild, container.firstChild);
}

function checkEmpty() {
  const container = document.getElementById("pollsContainer");
  if (container.children.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">◎</span>
        <p>No polls yet. Create your first one!</p>
      </div>`;
  }
}

function escapeHtml(str) {
  const d = document.createElement("div");
  d.appendChild(document.createTextNode(str));
  return d.innerHTML;
}

// ===========================
// LOAD ALL POLLS
// ===========================

async function loadPolls() {
  try {
    const polls = await apiGet("/polls");
    const container = document.getElementById("pollsContainer");
    container.innerHTML = "";
    if (polls.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">◎</span>
          <p>No polls yet. Create your first one!</p>
        </div>`;
      return;
    }
    // Render newest first (already sorted from API insert order)
    polls.reverse().forEach((poll) => renderPollCard(poll));
  } catch (err) {
    showToast("Could not connect to server. Is it running?", "error");
  }
}

// ===========================
// EVENTS
// ===========================

document.getElementById("addOptionBtn").addEventListener("click", addOption);
document.getElementById("removeOptionBtn").addEventListener("click", removeOption);
document.getElementById("createPollBtn").addEventListener("click", createPoll);

// Allow Enter key in question field
document.getElementById("questionInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") createPoll();
});

// ===========================
// INIT
// ===========================
loadPolls();
