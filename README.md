# PollWave — Voting/Poll App

A live polling application where users can create polls, vote on options, and see real-time results with percentage bars.

## Tech Stack

| Layer    | Technology             |
|----------|------------------------|
| Backend  | Node.js (built-in `http` module, no frameworks) |
| Frontend | Vanilla HTML, CSS, JavaScript |
| Database | In-memory (no external DB required) |

## Features

- ✅ Create a poll with a question and 2–4 options
- ✅ Vote on a poll by clicking an option button
- ✅ Results update immediately after voting (percentages + vote counts)
- ✅ Visual progress bars for vote distribution
- ✅ View all polls in a list
- ✅ Delete a poll
- ✅ Duplicate vote prevention (localStorage + server-side ID tracking)
- ✅ Total vote count shown per poll

## Project Structure

```
project/
├── frontend/
│   ├── index.html    # Main HTML page
│   ├── style.css     # Styles
│   └── app.js        # Frontend JavaScript
├── backend/
│   └── server.js     # Node.js HTTP server
└── README.md
```

## Setup & Run Instructions

### Prerequisites
- [Node.js](https://nodejs.org/) v14 or higher installed on your machine

### Step 1 — Start the Backend Server

Open a terminal and run:

```bash
cd project/backend
node server.js
```

You should see:
```
✅ Poll server running at http://localhost:3000
```

### Step 2 — Open the Frontend

Open a **second terminal** (keep the backend running):

```bash
cd project/frontend
# Open index.html in your browser
```

**Option A (simplest):** Double-click `index.html` to open in your browser.

**Option B (recommended):** Use a simple static file server:
```bash
npx serve .
# Then open http://localhost:3000 shown in terminal
```

Or with Python:
```bash
python3 -m http.server 8080
# Then open http://localhost:8080
```

The app will be live and connected to the backend automatically.

## API Endpoints

| Method | Endpoint            | Description        | Request Body                        |
|--------|---------------------|--------------------|-------------------------------------|
| GET    | /polls              | Get all polls      | —                                   |
| POST   | /polls              | Create a poll      | `{ question, options: [string] }`   |
| POST   | /polls/:id/vote     | Vote on a poll     | `{ optionIndex, voterId }`          |
| DELETE | /polls/:id          | Delete a poll      | —                                   |
| GET    | /polls/:id/results  | Get poll results   | —                                   |

## Notes

- Poll data is stored **in-memory**, meaning it resets when the server restarts.
- Duplicate vote prevention uses a combination of browser `localStorage` (client ID) and server-side tracking.