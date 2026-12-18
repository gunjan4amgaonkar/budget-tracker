# Budget Tracker

Upload your bank statements (PDF, CSV or Excel), see where your money went across **all your accounts**, and set monthly budgets.

- **Backend:** Django + Django REST Framework, JWT login, SQLite locally / PostgreSQL in production
- **Frontend:** React + Vite + Tailwind + Recharts
- **Phase 2 (later):** Android app that reads bank SMS and sends transactions to the same API (`POST /api/transactions/bulk/` is already there)

## What works now

- Register / log in
- Accounts (bank, cash, wallet, card). Every transaction belongs to one account
- Upload statements: CSV (HDFC-, SBI-style and Amount + Dr/Cr layouts), Excel `.xlsx`, PDF (with table lines, without table lines, password protected)
- Re-uploading the same statement does not create duplicates
- Money moved between your own accounts is detected and not counted as spending
- Automatic categories from keywords (Swiggy, Zomato, Uber, ...). Change one and the app learns it for similar payments
- Dashboard: spent / income / saved, category pie chart, spending by day, per-account table, biggest expenses
- Monthly budgets per category with progress bars
- Add cash expenses by hand

## Run it on your computer

You need Python 3.11+ and Node 20+. Open **two** terminals.

**Terminal 1: backend**

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python manage.py makemigrations tracker
python manage.py migrate
python manage.py runserver
```

**Terminal 2: frontend**

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173, create an account, add an account (for example "SBI Savings") on the Accounts page and upload a file from the `samples` folder to try it.

## Tests

```powershell
cd backend
python manage.py test tracker
```

`test_parsing.py` checks the statement reader against the files in `samples/`. `test_api.py` runs the whole flow (register, upload, duplicates, transfers, budgets).
To make new sample files: `python scripts/make_samples.py`.

## Deploy (free tiers)

**Backend on Render** (Web Service, root directory `backend`)

- Build command: `pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate`
- Start command: `gunicorn config.wsgi`
- Environment variables:
  - `DEBUG` = `0`
  - `SECRET_KEY` = a long random string
  - `DATABASE_URL` = your Neon (PostgreSQL) connection string
  - `CORS_ALLOWED_ORIGINS` = your Vercel URL, for example `https://your-app.vercel.app`
  - `CSRF_TRUSTED_ORIGINS` = the same Vercel URL (only needed for the Django admin)

**Frontend on Vercel** (root directory `frontend`)

- Framework preset: Vite
- Environment variable: `VITE_API_URL` = your Render URL, for example `https://your-backend.onrender.com`

## API in one glance

| Endpoint | What it does |
|---|---|
| `POST /api/auth/register/`, `/login/`, `/refresh/` | Sign up / log in / refresh token |
| `/api/accounts/`, `/api/categories/` | List, add, edit, delete |
| `/api/transactions/` | List (filters: `month`, `account`, `category`, `type`, `search`), add, edit, delete |
| `POST /api/import/` | Upload a statement (`file`, `account`, optional `password`) |
| `POST /api/transactions/bulk/` | Send transactions as JSON (for the future SMS app) |
| `GET /api/summary/?month=2026-12&account=1` | Dashboard numbers |
| `/api/budgets/`, `GET /api/budgets/status/?month=` | Budgets and progress |

## Known limits (next things to improve)

- PDF layouts differ a lot between banks. Test with your real statements and tell me which bank fails
- Scanned (image) PDFs are not supported
- The same payment seen in both a bank statement and a PhonePe export is not matched yet
- Old `.xls` files must be saved as `.xlsx` or CSV first

## Deploying on Render

The repo includes `render.yaml`. In Render choose New > Blueprint and pick this repo; it creates one web service
(Django serves the built React app) and a Postgres database.

Manual setup instead:

- Build: `pip install -r backend/requirements.txt && cd frontend && npm install && npm run build && cd ../backend && python manage.py collectstatic --noinput && python manage.py makemigrations tracker --noinput && python manage.py migrate --noinput`
- Start: `cd backend && gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 1 --threads 4 --timeout 120`
- Environment: `PYTHON_VERSION=3.12.8`, `NODE_VERSION=20.18.0`, `DEBUG=0`, `SECRET_KEY=<long random text>`, `DATABASE_URL=<Postgres internal URL>`

Without `DATABASE_URL` the app uses SQLite on Render's temporary disk, so data is lost on every redeploy or restart.