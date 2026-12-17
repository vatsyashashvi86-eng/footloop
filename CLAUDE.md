Markdown
# Footloop Project Rules

- **Goal:** Build Footloop, an online sneaker and sports shoe store with per-size inventory (UK 6–11).
- **Tech Stack:** Keep the architecture simple, clean, and easy to deploy publicly.
- **Database Integrity:** Never allow a size with `0` stock to be added to a cart. Decrement size stock atomically when an order is placed.
- **Security:** Store all API keys and database secrets in `.env`. Never hardcode secrets in code or commit `.env` to Git.
- **Workflow:** Follow `PLAN.md` one phase at a time. Wait for my confirmation before moving to the next phase.
