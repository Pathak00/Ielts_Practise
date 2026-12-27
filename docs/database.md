# Database design

PostgreSQL database **`IeltsSystem`**, accessed through **Prisma 7** (`prisma/schema.prisma`).
The diagrams below use Mermaid: they render on GitHub, and in VS Code with the Markdown Preview Mermaid Support extension.

## How it fits together

```mermaid
flowchart LR
  B[Browser] -- "cookie: ielts_session" --> P[proxy.ts<br/>cookie present?]
  P -- no --> L[/login, /signup/]
  P -- yes --> N[Next.js pages, server actions, API routes]
  N --> A[lib/auth.ts<br/>who is signed in?]
  N --> D[lib/data.ts, vocab, mock, tracker,<br/>settings]
  A --> PR[(Prisma Client)]
  D -- "every query: where userId = uid" --> PR
  PR --> PG[(PostgreSQL<br/>IeltsSystem)]
  N -. "practice questions (shared by all users)" .-> C[content/*.json]
  N -. "photos and recordings" .-> F[data/users/&lt;id&gt;/uploads/]
```

- **Shared by everyone:** the practice questions, answers and model answers (JSON files in `content/`). They are not in the database.
- **Private to each user:** everything in the database except `users` and `sessions` carries `user_id`. Every query filters on it (`tests/user-scope.test.ts` fails if one does not), and deleting a user deletes all their rows (`ON DELETE CASCADE`).

## Entity–relationship diagram

```mermaid
erDiagram
  users ||--o{ sessions : "signs in with"
  users ||--o{ settings : "has"
  users ||--o{ attempts : "makes"
  users ||--o{ question_results : "owns"
  users ||--o{ mistakes : "owns"
  users ||--o{ vocab : "studies"
  users ||--o{ activity : "logs"
  users ||--o{ mocks : "takes"
  users ||--o{ content_usage : "has used"
  users ||--o{ coach_sessions : "Think mode (removed, data kept)"
  mocks |o--o{ attempts : "groups (mock_id)"
  attempts ||--o{ question_results : "is scored by"
  attempts |o--o{ mistakes : "produces (attempt_id)"

  users {
    int id PK
    text email UK "lower-case"
    text pass_hash "scrypt, salted"
    text created_at
  }
  sessions {
    text token_hash PK "SHA-256 of the cookie"
    int user_id FK
    text expires_at "30 days"
    text created_at
  }
  settings {
    int user_id PK,FK
    text key PK "examDate, targetBand, planStart, ..."
    text value "JSON"
  }
  attempts {
    int id PK
    int user_id FK
    text section "listening | reading | writing | speaking"
    text kind "official | drill | mock | test | coached"
    text source
    text title
    text content_id "question id, e.g. T2-14"
    int raw
    int total
    real band
    bool approx
    bool estimate
    jsonb details "answers, marks, photo/audio paths"
    int duration_sec
    int mock_id FK "nullable"
    text created_at
  }
  question_results {
    int id PK
    int user_id FK
    int attempt_id FK
    text section
    text q_type
    int q_num
    bool correct
    text my_answer
    text correct_answer
    text reason
    text created_at
  }
  mistakes {
    int id PK
    int user_id FK
    text section
    text q_type
    text my_answer
    text correct_answer
    text reason
    text note
    text source
    int attempt_id FK "nullable"
    int reviewed
    text created_at
  }
  vocab {
    int user_id PK,FK
    text id PK "bank id or U-<word>"
    text word
    text meaning
    jsonb collocations
    text example
    text topic
    text origin "bank | upgrade"
    real ef "spaced repetition"
    int interval
    int reps
    text due "null = not started"
    text last_reviewed
    text created_at
  }
  activity {
    int id PK
    int user_id FK
    text date "YYYY-MM-DD, Kathmandu"
    text section
    real minutes
    text slot "day | night"
    text created_at
  }
  mocks {
    int id PK
    int user_id FK
    text type "full | mini"
    text status "in_progress | done"
    jsonb state "chosen questions"
    text created_at
    text finished_at
  }
  content_usage {
    int id PK
    int user_id FK
    text content_id
    text kind
    text used_at
  }
  coach_sessions {
    int id PK
    int user_id FK
    text content_id
    int task "1 or 2"
    text status "open | done"
    int attempt_id "set when finished"
    jsonb state "sentences, level, timer"
    int logged_sec
    text created_at
    text updated_at
  }
```

## Tables at a glance

| Table | One row is… | Key | Deleted when |
|---|---|---|---|
| `users` | an account (email + hashed password) | `id` | — |
| `sessions` | one signed-in browser | `token_hash` | the user signs out, the 30 days run out, or the user is deleted |
| `settings` | one setting of one user | (`user_id`, `key`) | the user is deleted |
| `attempts` | one scored test or task | `id` | the user deletes it (Listening/Reading), or the user is deleted |
| `question_results` | one answered question of an attempt | `id` | its attempt is deleted |
| `mistakes` | one wrong answer or writing/speaking error | `id` | its attempt is deleted (Listening/Reading) or the user is deleted |
| `vocab` | one vocabulary card of one user | (`user_id`, `id`) | the user is deleted |
| `activity` | minutes studied in one sitting | `id` | the user is deleted |
| `mocks` | one mock test | `id` | the user is deleted (its attempts keep their scores, `mock_id` becomes empty) |
| `content_usage` | "this user used this question on this date" | `id` | the user is deleted |
| `coach_sessions` | one Think-mode answer (feature removed Dec 2026; rows kept, read-only via export) | `id` | the user is deleted |

## Design notes

- **Why one database with `user_id`, not one database per user:** one connection pool serves everyone, backups are one `pg_dump`, and it is the standard design that hosting providers expect. Indexes start with `user_id`, so each person's queries stay fast as the number of users grows.
- **Dates are ISO-8601 text** (as in the original app), so they sort and compare correctly as strings.
- **JSON columns (`jsonb`)** hold data whose shape depends on the section, such as a Writing attempt's tasks and marks.
- **Photos and recordings** are files in `data/users/<id>/uploads/<attempt id>/`. The database stores only their paths, and `/api/uploads` serves files from the signed-in user's own folder only.
- **Changing the schema:** edit `prisma/schema.prisma`, then run `npm run db:migrate` (creates a migration in `prisma/migrations/` and applies it). Browse the data with `npm run db:studio`.
