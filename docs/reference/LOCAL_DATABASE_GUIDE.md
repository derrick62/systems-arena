# Docker MySQL Guide for XAMPP Users

This project runs MySQL through Docker Compose instead of XAMPP. The goal is the same as the XAMPP workflow: start a local database, import the app schema, run the backend, and keep your data around between restarts.

The local database target is MySQL 8.4. The backend uses `mysql2` with strict-mode compatible queries and `DB_TIMEZONE=Z` so Docker MySQL timestamps are read consistently by Node.

## Mental Model

| XAMPP workflow | Docker Compose workflow |
| --- | --- |
| Open XAMPP Control Panel | Open a terminal in the project folder |
| Click Start next to MySQL | `docker compose up -d mysql phpmyadmin` |
| MySQL runs on `localhost:3306` | MySQL runs on `localhost:3307` |
| Data lives inside XAMPP's MySQL folder | Data lives in the Docker volume for the Compose MySQL service |
| Open phpMyAdmin from XAMPP | Open `http://localhost:8081` |
| Stop MySQL from Control Panel | `docker compose stop mysql phpmyadmin` |
| Delete/recreate databases in phpMyAdmin | Use phpMyAdmin or reset the Docker volume |

## First-Time Setup

1. Install and start Docker Desktop.
2. XAMPP MySQL may stay stopped or running; Docker publishes this project's MySQL on host port `3307` to avoid the usual `3306` conflict.
3. From the project root, start MySQL and phpMyAdmin:

```powershell
docker compose up -d mysql phpmyadmin
```

4. Check that the containers are running:

```powershell
docker compose ps
```

5. Open phpMyAdmin:

```text
http://localhost:8081
```

Use these credentials:

```text
Server: mysql
Username: root
Password: root
Database: live_code
```

## Loading the Project Database

For a fresh or existing local database, use the canonical installer from `backend/`:

```powershell
cd backend
npm run db:init
npm run db:migrate
npm run db:migrate -- verify
npm run db:verify
```

When the configured database is missing or empty, `db:init` installs both the complete schema and required seed data. When a complete database already exists, it skips both without changing existing data. It refuses to overwrite a partial schema.

The migration runner uses an advisory lock, a checksum ledger, and durable statement checkpoints. It skips fully applied migrations and resumes an interrupted migration after its last recorded statement. It fails with an actionable error if an active migration is missing, changed, out of sequence, or conflicts with a checkpoint.

If the database already has the baseline schema and you only need newer migrations, run the backend migration tool:

```powershell
cd backend
npm run db:migrate -- plan
npm run db:migrate -- dry-run
npm run db:migrate -- migrate
npm run db:migrate -- status
npm run db:verify
```

The current user-data normalization migration sequence is:

```text
production_v18_user_preferences.sql
production_v19_user_account_security.sql
production_v20_user_lifecycle.sql
production_v21_user_activity_summary.sql
production_v22_user_progress_summary.sql
production_v23_remove_legacy_user_columns.sql
```

These migrations create split user-domain tables, backfill them, then remove the old duplicated user-domain columns from `users`. The system still keeps `password`, `auth_version`, `is_admin`, `admin_role`, and `disabled_at` on `users`. See [Database Normalization](./DATABASE_NORMALIZATION.md) for the final ownership model.

If the schema already contains the migration changes but the `schema_migrations` ledger is empty, baseline the ledger instead of reapplying duplicate DDL:

```powershell
npm run db:migrate -- baseline
```

## Backend `.env`

The backend should keep using local connection values because Docker publishes MySQL to your machine on port `3307`:

```env
DB_HOST=localhost
DB_PORT=3307
DB_USER=root
DB_PASSWORD=root
DB_NAME=live_code
DB_TIMEZONE=Z
REDIS_HOST=localhost
ISOLATED_CPP_RUNNER_URL=http://localhost:4010
RUNNER_API_KEY=local-dev-runner-secret
```

That is the same idea as XAMPP: your app connects to `localhost`, and the database service answers there.

If you import data through XAMPP/phpMyAdmin on port `3306` while this `.env` still points to `3307`, the app will not see the XAMPP data. Use one database target at a time: either import the schema and seed into Docker MySQL on `3307`, or change `.env` to the XAMPP port/password and restart the backend.

## Daily Workflow

Because Docker Desktop is configured to start when Windows starts, and this project's containers use `restart: always`, the supporting services should start automatically with Docker Desktop.

The important wording is:

```text
Docker starts containers, not images.
```

An image is the downloaded template, such as `mysql:8.4`. A container is the running service created from that image, such as `livecode-mysql`.

Your daily workflow used to be:

```text
1. Start XAMPP.
2. Start MySQL from the XAMPP Control Panel.
3. Confirm MySQL is running.
4. Start the backend.
5. Start the frontend.
6. Use the MySQL shell when database work is needed.
```

Your daily workflow now is:

```text
1. Start your computer.
2. Docker Desktop starts automatically.
3. Docker starts the project containers automatically.
4. Confirm containers are running if you want to check.
5. Start the backend.
6. Start the frontend.
7. Use the MySQL shell through Docker when database work is needed.
```

Most days, you do not need to manually start MySQL anymore. You only start the app code.

Check the project containers:

```powershell
cd C:\Users\DERRICK\Desktop\livecode-arena_
docker compose ps
```

You should see these containers:

```text
livecode-mysql
livecode-redis
livecode-isolated-cpp-runner
livecode-phpmyadmin
```

If they are not running, start them manually:

```powershell
cd C:\Users\DERRICK\Desktop\livecode-arena_
docker compose up -d mysql redis phpmyadmin isolated-cpp-runner
```

Start the backend:

```powershell
cd C:\Users\DERRICK\Desktop\livecode-arena_\backend
npm run dev
```

Start the frontend:

```powershell
cd C:\Users\DERRICK\Desktop\livecode-arena_\frontend
npm start
```

Open phpMyAdmin:

```text
http://localhost:8081
```

For normal daily work, you can leave the Docker containers alone and shut down Windows normally. The next time Docker Desktop starts, the containers should come back up automatically.

If you intentionally want to stop the project containers for the current session:

```powershell
cd C:\Users\DERRICK\Desktop\livecode-arena_
docker compose stop
```

Stopping containers does not delete the database. Your MySQL data stays in the Docker volume.

Avoid this for normal daily shutdown:

```powershell
docker compose down -v
```

That deletes the MySQL Docker volume. It is the Docker equivalent of wiping your local XAMPP MySQL data folder.

## Common Operations

View logs:

```powershell
docker compose logs -f mysql
```

Open a MySQL shell:

```powershell
cd C:\Users\DERRICK\Desktop\livecode-arena_
docker compose exec mysql mysql -uroot -proot live_code
```

This replaces the old XAMPP-style command:

```powershell
mysql -u root -p
```

Once you are inside the MySQL shell, the SQL commands are the same as before:

```sql
SHOW DATABASES;
USE live_code;
SHOW TABLES;
DESCRIBE users;
SELECT * FROM users;
DROP TABLE some_table;
```

The only thing that changed is the doorway into MySQL. Before, your terminal connected to the MySQL service installed by XAMPP. Now, your terminal enters the MySQL client inside the Docker container.

Open a shell without selecting a database first:

```powershell
cd C:\Users\DERRICK\Desktop\livecode-arena_
docker compose exec mysql mysql -uroot -proot
```

Then choose the database inside MySQL:

```sql
USE live_code;
```

Create a backup:

```powershell
cd C:\Users\DERRICK\Desktop\livecode-arena_
docker compose exec -T mysql mysqldump -uroot -proot live_code > live_code_backup.sql
```

Restore a backup:

```powershell
cd C:\Users\DERRICK\Desktop\livecode-arena_
Get-Content -Raw live_code_backup.sql | docker compose exec -T mysql mysql -uroot -proot live_code
```

Reset the local database completely:

```powershell
cd C:\Users\DERRICK\Desktop\livecode-arena_
docker compose down -v
docker compose up -d mysql phpmyadmin
Get-Content -Raw "backend/config/db_versions/working_version/livecode v6.sql" | docker compose exec -T mysql mysql -uroot -proot live_code
Get-Content -Raw "backend/config/db_versions/working_version/seed v7.sql" | docker compose exec -T mysql mysql -uroot -proot live_code
```

Be careful with `docker compose down -v`: it deletes the MySQL volume, which is the Docker equivalent of wiping your local XAMPP database files.

## Compatibility Checks

After database, migration, or SQL changes, run these from `backend/`:

```powershell
npm run lint
npm test -- --runInBand --coverage=false
npm run smoke:production
npm run e2e:arena
npm run curriculum:audit:v7
```

These checks cover syntax, backend regressions, MySQL readiness, the arena match flow, and a clean-database curriculum import/audit on MySQL 8.4.

## Port Conflicts

If Docker says port `3307` is already in use, another local service is already using this project's chosen MySQL host port. Stop that service or choose another host port in `docker-compose.yml`, then match `DB_PORT` in `backend/.env`.

```powershell
docker compose up -d mysql phpmyadmin
```
