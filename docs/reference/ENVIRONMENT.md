# Environment reference

The backend reads configuration from `backend/.env`; use `.env.example` as the complete local template.

Core groups are application (`NODE_ENV`, `PORT`, origins and public URLs), MySQL connection/pool settings, access and refresh token secrets/lifetimes, optional Redis/Socket.IO adapter settings, rate limits, logging, email delivery, and owner bootstrap controls.

Production secrets must come from the deployment platform. Do not commit `.env`. Startup should fail fast when required production values are missing or unsafe.
