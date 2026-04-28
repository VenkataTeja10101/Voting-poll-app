const http = require("http");
const url = require("url");

// In-memory database
const db = { polls: [] };
let nextId = 1;

// Helper to generate unique IDs
function generateId() {
  return String(nextId++);
}

// Helper to send JSON response
function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(JSON.stringify(data));
}

// Helper to parse request body
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
  });
}

// Calculate results for a poll
function calcResults(poll) {
  const totalVotes = poll.options.reduce((sum, o) => sum + o.votes, 0);
  return {
    id: poll.id,
    question: poll.question,
    totalVotes,
    createdAt: poll.createdAt,
    options: poll.options.map((o) => ({
      text: o.text,
      votes: o.votes,
      percentage: totalVotes === 0 ? 0 : Math.round((o.votes / totalVotes) * 100),
    })),
  };
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // Handle CORS preflight
  if (method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    });
    return res.end();
  }

  try {
    // GET /polls - Get all polls
    if (method === "GET" && pathname === "/polls") {
      const polls = db.polls.map(calcResults);
      return sendJSON(res, 200, polls);
    }

    // POST /polls - Create a poll
    if (method === "POST" && pathname === "/polls") {
      const body = await parseBody(req);
      const { question, options } = body;

      if (!question || !question.trim()) {
        return sendJSON(res, 400, { error: "Question is required" });
      }
      if (!options || options.length < 2 || options.length > 4) {
        return sendJSON(res, 400, { error: "Provide 2 to 4 options" });
      }
      const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
      if (cleanOptions.length < 2) {
        return sendJSON(res, 400, { error: "Options cannot be empty" });
      }

      const poll = {
        id: generateId(),
        question: question.trim(),
        options: cleanOptions.map((text) => ({ text, votes: 0 })),
        voters: [], // track voted IPs / client IDs
        createdAt: new Date().toISOString(),
      };
      db.polls.push(poll);
      return sendJSON(res, 201, calcResults(poll));
    }

    // POST /polls/:id/vote - Vote on a poll
    const voteMatch = pathname.match(/^\/polls\/(\w+)\/vote$/);
    if (method === "POST" && voteMatch) {
      const poll = db.polls.find((p) => p.id === voteMatch[1]);
      if (!poll) return sendJSON(res, 404, { error: "Poll not found" });

      const body = await parseBody(req);
      const { optionIndex, voterId } = body;

      if (optionIndex === undefined || optionIndex < 0 || optionIndex >= poll.options.length) {
        return sendJSON(res, 400, { error: "Invalid option index" });
      }

      // Prevent duplicate voting
      const vid = voterId || req.socket.remoteAddress;
      const voterKey = `${poll.id}_${vid}`;
      if (poll.voters.includes(voterKey)) {
        return sendJSON(res, 409, { error: "You have already voted on this poll" });
      }

      poll.options[optionIndex].votes++;
      poll.voters.push(voterKey);
      return sendJSON(res, 200, calcResults(poll));
    }

    // DELETE /polls/:id - Delete a poll
    const deleteMatch = pathname.match(/^\/polls\/(\w+)$/);
    if (method === "DELETE" && deleteMatch) {
      const idx = db.polls.findIndex((p) => p.id === deleteMatch[1]);
      if (idx === -1) return sendJSON(res, 404, { error: "Poll not found" });
      db.polls.splice(idx, 1);
      return sendJSON(res, 200, { message: "Poll deleted successfully" });
    }

    // GET /polls/:id/results - Get poll results
    const resultsMatch = pathname.match(/^\/polls\/(\w+)\/results$/);
    if (method === "GET" && resultsMatch) {
      const poll = db.polls.find((p) => p.id === resultsMatch[1]);
      if (!poll) return sendJSON(res, 404, { error: "Poll not found" });
      return sendJSON(res, 200, calcResults(poll));
    }

    sendJSON(res, 404, { error: "Route not found" });
  } catch (err) {
    console.error(err);
    sendJSON(res, 500, { error: "Internal server error" });
  }
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`✅ Poll server running at http://localhost:${PORT}`);
});