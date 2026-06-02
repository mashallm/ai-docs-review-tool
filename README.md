# AI Powered Documents Review Tool

An internal document review and approval system powered by the Claude API. Teams use it to propose, review, and track changes to internal documents — with AI-generated change previews, risk analysis, and a full audit trail.

---

## Screenshot

> _Add screenshots of the login page, submit form, reviewer dashboard, and change log here._

---

## Features

- **AI-assisted document change previews** — Claude generates a suggested document update, plain-English summary, and risk checklist from a plain-text description of the change
- **Iterative AI revision** — requesters can ask Claude to revise its suggestion before submitting (e.g. "make it shorter", "add a compliance note")
- **Multi-reviewer approval workflow** — requests require a minimum of 2 reviewers; status updates automatically as decisions come in
- **Role-based access** — Admin, Document Owner, Reviewer, and Employee roles with enforced server-side permissions
- **Revision history & timeline** — every decision and event is timestamped and displayed on the request detail page
- **Change log** — a permanent, filterable audit trail of every change that was approved and applied
- **Document registry** — searchable, filterable table of all tracked documents with status, owner, version, and type
- **Claude API integration** — uses `claude-sonnet-4-5` for structured JSON output; supports manual editing and multi-round revision

---

## Tech Stack

| Layer       | Technology                  |
|-------------|------------------------------|
| Runtime     | Node.js                      |
| Framework   | Express 5                    |
| AI          | Claude API (Anthropic SDK)   |
| Auth        | Session-based (express-session) |
| Frontend    | Vanilla JS, HTML, CSS        |
| Data store  | JSON files (file-based)      |

---

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/mashalmalik/ai-docs-review-tool.git
cd ai-docs-review-tool
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up environment variables

Copy the example env file and fill in your values:

```bash
cp .env.example .env
```

Open `.env` and set:

```
ANTHROPIC_API_KEY=sk-ant-your-key-here
SESSION_SECRET=some-long-random-string
PORT=3000
```

- **`ANTHROPIC_API_KEY`** — required for Claude AI previews. Get one at [console.anthropic.com](https://console.anthropic.com).
- **`SESSION_SECRET`** — any long random string used to sign session cookies.
- **`PORT`** — optional, defaults to `3000`.

### 4. Run the app

```bash
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser. On first launch, sample data is automatically copied from `data/sample/` into `data/`.

---

## Environment Variables

| Variable            | Required | Description                                      |
|---------------------|----------|--------------------------------------------------|
| `ANTHROPIC_API_KEY` | Yes*     | Claude API key. *App runs without it but AI features are disabled. |
| `SESSION_SECRET`    | Yes      | Secret for signing session cookies               |
| `PORT`              | No       | Server port (default: `3000`)                    |

---

## Customizing for Your Organization

### Team members

Edit `data/sample/team.json` (before first launch) or `data/team.json` (after):

```json
[
  { "name": "Your Name", "email": "you@company.com", "roles": ["Admin", "Document Owner"] },
  { "name": "Reviewer One", "email": "r1@company.com", "roles": ["Reviewer"] }
]
```

Available roles: `Admin`, `Document Owner`, `Reviewer`, `Employee`.

### Folders and documents

Edit `data/sample/folders.json` to define your folder structure and the documents in each folder.

Edit `data/sample/documents.json` to add metadata (version, owner, status, link) for each document.

Admins can also add folders at runtime from the **Admin Settings** page.

### Resetting to sample data

To reset the app back to the sample dataset, delete the files in `data/` (not `data/sample/`) and restart the server.

---

## Approval Workflow

1. **Submit** — any team member submits a change request, selects a document, describes the change, and optionally generates a Claude AI preview.
2. **Assign reviewers** — the requester selects at least 2 reviewers (cannot select themselves).
3. **Review** — assigned reviewers see the request on their Reviewer Dashboard. They can Approve, Request Changes, or Reject.
4. **Auto-status** — once 2 reviewers approve, the request moves to `Approved`. Any rejection immediately moves it to `Rejected`.
5. **Apply** — an Admin or Document Owner clicks "Apply Approved Change" to finalize. This is the only step that touches the actual document — all previous steps are planning and approval only.
6. **Change log** — applied changes are automatically logged with a full audit trail.

---

## Project Structure

```
ai-docs-review-tool/
├── server.js              # Express app entry point
├── startup.js             # Bootstraps data files on first launch
├── api/
│   └── claude.js          # Claude API routes (preview + revise)
├── routes/
│   ├── auth.js            # Login / logout / session
│   ├── requests.js        # Request CRUD, decisions, apply, admin
│   └── submit.js          # Submit form + folder/team data endpoints
├── middleware/
│   └── authMiddleware.js  # Session-based route protection
├── views/                 # HTML pages (server-rendered)
├── public/
│   ├── css/styles.css
│   └── js/                # Client-side JS per page
└── data/
    ├── sample/            # Seed data (committed to git)
    └── *.json             # Live data (gitignored, bootstrapped at runtime)
```

---

## License

MIT © 2026 Mashal Malik
