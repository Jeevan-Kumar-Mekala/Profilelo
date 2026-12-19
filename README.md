# Profilelo

A fully database-driven, single-page developer portfolio built with **React**, **FastAPI**, and **MongoDB**. Every piece of content—profile details, education, skills, custom skill URLs, projects, certificates, and contact messages—is managed via RESTful CRUD endpoints with zero hardcoded data.

---

## Features

- **Zero Static Data:** All portfolio data is loaded, created, updated, and deleted directly from MongoDB (`profile`, `projects`, `certificates`, and `messages` collections).
- **Full CRUD Management:** In-page edit panels for profile info, education entries, skill categories/skills, projects (with category filters), and certificates.
- **Custom Skill URL Overrides:** Clicking any skill chip opens its custom URL stored in MongoDB, or automatically falls back to a GeeksforGeeks search URL.
- **Persistent Asset Uploads:**
  - Profile **Avatar** and **Resume** are stored under fixed filenames (`avatar.<ext>`, `resume.<ext>`) so they remain saved until replaced, with `?v=<timestamp>` cache-busting on the frontend.
  - **Project Screenshots** and **Certificate Attachments** upload directly to disk and link to each MongoDB record.
- **Frosted-Glass UI:** Full-width fluid layout using CSS `clamp()` typography, ambient mesh gradients, a sticky edge-to-edge glass navbar, and translucent glass cards, inputs, and file upload selectors.
- **Production Security:**
  - Token-based write protection (`X-Admin-Token`) using `hmac.compare_digest` on all mutation (`POST`/`PUT`/`DELETE`) and upload endpoints (leaving `GET` reads and `POST /api/contact` public).
  - Environment-driven `CORS_ORIGINS` and `REACT_APP_API_URL`.

---

## Tech Stack

- **Frontend:** React, CSS (Custom Properties, `clamp()`, Glassmorphism)
- **Backend:** FastAPI, Uvicorn, Pydantic, PyMongo, Python-Dotenv
- **Database:** MongoDB (Local or Atlas)

---

## Project Structure

```text
Protfolio/
├── backend/
│   ├── uploads/
│   │   ├── avatar/
│   │   ├── resume/
│   │   ├── projects/
│   │   └── certificates/
│   ├── .env.example
│   ├── database.py
│   ├── main.py
│   ├── models.py
│   ├── requirements.txt
│   └── seed.py
└── frontend/
    ├── .env.example
    ├── src/
    │   ├── App.css
    │   └── App.js
    └── package.json
