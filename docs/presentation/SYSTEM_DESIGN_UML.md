# LiveCode Arena System Design and UML Documentation

**Project:** LiveCode Arena  
**Primary language supported:** C++  
**System type:** School-managed programming practice and real-time coding competition platform  
**Prepared for:** Project defense and design explanation  
**Prepared:** June 2026  

---

## 1. Design Overview

LiveCode Arena is designed as a full-stack educational programming platform. Its purpose is to help students practice programming concepts, then test their understanding through live peer competition. The system is also designed for school or instructor management through an admin console.

The system has three major product areas:

1. **Practice Arena:** structured programming practice by curriculum level and concept.
2. **Compete/Arena:** live timed coding matches between peers or solo mode.
3. **Admin Console:** content, user, session, analytics, settings, and operations management.

The main technical design is:

- React/Vite frontend for learner and admin interfaces.
- Express backend for REST APIs, authentication, business rules, and admin operations.
- Socket.io for realtime lobby and arena communication.
- MySQL for persistent data.
- Redis/BullMQ for competitive submission queueing.
- Provider-based C++ execution through an isolated C++ runner, optional Piston, or controlled native C++ development mode.

---

## 2. Design Goals

| Goal | Design Response |
| --- | --- |
| Support structured programming learning | Curriculum levels, concepts, practice problems, progress tracking, recovery queue, concept mastery. |
| Support peer competition | Realtime lobby, challenges, match sessions, rounds, lives, timers, scoring, results. |
| Keep judging consistent | Shared execution provider abstraction and normalized result contract. |
| Separate practice from assessment | Practice gives richer feedback; Arena uses stricter competitive rules and secret tests. |
| Allow school management | Admin console for users, content, analytics, settings, audit logs, and operations. |
| Preserve fairness | Same arena problem for both players, one official submission per round, server-owned match state. |
| Improve reliability | Queue-based competitive submissions, idempotency keys, health checks, recovery endpoints. |
| Keep scope controlled | C++ is the supported production language; future languages can be added through the provider model. |

---

## 3. System Context Diagram

```mermaid
flowchart LR
    Student["Student / Player"]
    Admin["Admin / Instructor"]
    Browser["Web Browser"]
    API["LiveCode Arena API"]
    DB[("MySQL Database")]
    Redis[("Redis / BullMQ")]
    Runner["Isolated C++ Runner"]
    Piston["Optional Piston Provider"]

    Student --> Browser
    Admin --> Browser
    Browser -->|"REST API"| API
    Browser <-->|"Socket.io realtime"| API
    API --> DB
    API --> Redis
    Redis -->|"submission jobs"| API
    API -->|"execute C++"| Runner
    API -.->|"optional execute"| Piston
```

### Context Explanation

- Students interact with dashboard, practice, lobby, arena, notifications, and profile.
- Admins use the admin console to manage content and monitor the platform.
- The browser talks to the backend using HTTP and Socket.io.
- MySQL stores permanent system data.
- Redis/BullMQ manages asynchronous competitive submission work.
- The isolated C++ runner executes untrusted C++ away from the main API process.
- Piston remains an optional execution provider when authorized or self-hosted.

---

## 4. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Frontend["Frontend: React / Vite"]
        App["App Routes"]
        PlayerPages["Player Pages: Dashboard, Practice, Lobby, Arena, Profile"]
        AdminPages["Admin Pages: Users, Problems, Concepts, Sessions, Analytics, Settings"]
        CodeEditor["CodeEditor Wrapper: Monaco"]
        ApiClient["API Client: Axios"]
        SocketClient["Socket Context: Socket.io Client"]
    end

    subgraph Backend["Backend: Node.js / Express"]
        Routes["Routes"]
        Middleware["Auth, Admin, Validation, Rate Limit, Error Middleware"]
        Controllers["Controllers"]
        Services["Domain Services"]
        Models["Models / SQL Access"]
        SocketServer["Socket.io Handlers"]
        Queue["Submission Queue Integration"]
    end

    subgraph Execution["Execution Layer"]
        ExecRouter["executionEngineService"]
        PistonProvider["pistonProvider"]
        IsolatedProvider["isolatedCppProvider"]
        NativeProvider["nativeCppProvider"]
        CppRunner["Isolated C++ Runner Service"]
        PistonApi["Piston API"]
    end

    subgraph Persistence["Persistence and Infrastructure"]
        MySQL[("MySQL")]
        Redis[("Redis / BullMQ")]
    end

    App --> PlayerPages
    App --> AdminPages
    PlayerPages --> CodeEditor
    PlayerPages --> ApiClient
    PlayerPages --> SocketClient
    AdminPages --> ApiClient

    ApiClient --> Routes
    SocketClient --> SocketServer
    Routes --> Middleware
    Middleware --> Controllers
    Controllers --> Services
    Services --> Models
    Models --> MySQL
    Services --> ExecRouter
    Services --> Queue
    Queue --> Redis
    Queue --> Services
    SocketServer --> Services

    ExecRouter --> PistonProvider
    ExecRouter --> IsolatedProvider
    ExecRouter --> NativeProvider
    PistonProvider --> PistonApi
    IsolatedProvider --> CppRunner
```

---

## 5. Layered Architecture

```mermaid
flowchart TB
    UI["Presentation Layer\nReact pages, components, Monaco editor"]
    API["API Layer\nExpress routes, controllers, middleware"]
    Domain["Domain Layer\nPractice, match, reward, admin, analytics services"]
    Data["Data Access Layer\nModels, SQL queries, migrations"]
    Realtime["Realtime Layer\nSocket.io lobby and arena events"]
    Queue["Queue Layer\nBullMQ submission jobs"]
    Execution["Execution Layer\nProvider router, C++ runner, Piston provider"]
    Store["Storage Layer\nMySQL and Redis"]

    UI --> API
    UI <--> Realtime
    API --> Domain
    Realtime --> Domain
    Domain --> Data
    Domain --> Queue
    Domain --> Execution
    Data --> Store
    Queue --> Store
```

### Layer Responsibilities

| Layer | Responsibility |
| --- | --- |
| Presentation | User interface, route rendering, form submission, editor display, feedback display. |
| API | Request validation, authentication, authorization, response formatting. |
| Domain | Business rules for practice, matches, rounds, rewards, analytics, admin workflows. |
| Data Access | SQL reads/writes, model contracts, schema migration compatibility. |
| Realtime | Lobby presence, challenges, match rooms, disconnect/reconnect events. |
| Queue | Asynchronous competitive judging and progress recovery. |
| Execution | Compile/run code through selected provider and normalize judge results. |
| Storage | Durable records in MySQL; job and realtime infrastructure support in Redis. |

---

## 6. Use Case Diagram

```mermaid
flowchart LR
    Student["Actor: Student"]
    Admin["Actor: Admin / Instructor"]
    Runner["Actor: Execution Provider"]

    subgraph System["LiveCode Arena"]
        UCRegister(("Register / Login"))
        UCDashboard(("View Dashboard"))
        UCPractice(("Practice Concepts"))
        UCRun(("Run Code Preview"))
        UCSubmitPractice(("Submit Practice Solution"))
        UCRecover(("Review Recovery Practice"))
        UCLobby(("Join Lobby"))
        UCChallenge(("Challenge Peer"))
        UCArena(("Compete in Arena Match"))
        UCReview(("Review Match Results"))
        UCProfile(("Manage Profile and Security"))
        UCNotifications(("View Notifications"))

        UCAdminDash(("View Admin Dashboard"))
        UCUsers(("Manage Users"))
        UCContent(("Manage Concepts, Levels, Problems"))
        UCTests(("Manage Test Cases"))
        UCImport(("Bulk Import Problems"))
        UCAnalytics(("Review Analytics"))
        UCSessions(("Review Sessions"))
        UCSettings(("Manage Settings"))
        UCAudit(("Review Audit Logs"))
        UCOperations(("Check Operations Health"))

        UCExecute(("Compile and Execute Code"))
    end

    Student --> UCRegister
    Student --> UCDashboard
    Student --> UCPractice
    Student --> UCRun
    Student --> UCSubmitPractice
    Student --> UCRecover
    Student --> UCLobby
    Student --> UCChallenge
    Student --> UCArena
    Student --> UCReview
    Student --> UCProfile
    Student --> UCNotifications

    Admin --> UCAdminDash
    Admin --> UCUsers
    Admin --> UCContent
    Admin --> UCTests
    Admin --> UCImport
    Admin --> UCAnalytics
    Admin --> UCSessions
    Admin --> UCSettings
    Admin --> UCAudit
    Admin --> UCOperations

    UCSubmitPractice --> UCExecute
    UCRun --> UCExecute
    UCArena --> UCExecute
    Runner --> UCExecute
```

---

## 7. Core Functional Modules

```mermaid
flowchart TB
    Auth["Authentication and Account Module"]
    Practice["Practice Module"]
    Match["Match and Arena Module"]
    Submission["Submission Module"]
    Execution["Execution Module"]
    Reward["Reward and Progression Module"]
    Notification["Notification Module"]
    Admin["Admin Module"]
    Analytics["Analytics Module"]
    Operations["Operations and Health Module"]

    Auth --> Practice
    Auth --> Match
    Auth --> Admin
    Practice --> Execution
    Practice --> Reward
    Practice --> Analytics
    Match --> Submission
    Match --> Reward
    Match --> Notification
    Submission --> Execution
    Submission --> Match
    Admin --> Practice
    Admin --> Analytics
    Admin --> Operations
    Admin --> Notification
    Analytics --> Practice
    Analytics --> Match
```

### Module Summary

| Module | Main Responsibilities |
| --- | --- |
| Authentication | Register, login, refresh tokens, logout, password reset, auth version invalidation. |
| Practice | Learning path, problem detail, practice submit, skip, progress, recovery. |
| Match and Arena | Match creation, problem selection, rounds, lives, timers, results. |
| Submission | One official submission per round, queueing, idempotency recovery, status recovery. |
| Execution | Provider routing, compile/run, result normalization. |
| Reward and Progression | XP, points, achievements, concept completion, ELO updates. |
| Notification | In-app challenge, match, reward, system, and account notifications. |
| Admin | Users, content, sessions, settings, imports, audit logs, step-up auth. |
| Analytics | Practice, engagement, decision, problem, reward, and arena analytics. |
| Operations | Health checks, queue status, provider readiness, worker visibility. |

---

## 8. Class Diagram: Domain Model

This diagram represents the main conceptual classes/entities used by the system. The implementation uses JavaScript services and MySQL tables rather than object-oriented entity classes, but this class diagram is useful for design defense.

```mermaid
classDiagram
    class User {
        +int userId
        +string username
        +string email
        +string passwordHash
        +bool isAdmin
        +string adminRole
        +int authVersion
        +datetime disabledAt
        +register()
        +login()
        +refreshSession()
    }

    class UserStats {
        +int userId
        +int elo
        +int wins
        +int losses
        +int draws
        +int totalXp
        +int currentLevel
        +updateAfterMatch()
        +addXp()
    }

    class CurriculumLevel {
        +int levelId
        +string name
        +int orderNum
        +string description
    }

    class Concept {
        +int conceptId
        +int levelId
        +string name
        +int orderNum
        +int readinessThresholdPercent
        +bool isPublished
        +calculateReadiness()
    }

    class Problem {
        +int problemId
        +int conceptId
        +string title
        +string description
        +string difficulty
        +string problemType
        +string problemFormat
        +int points
        +int xpReward
        +bool isAssessment
        +bool archived
        +checkReadiness()
    }

    class TestCase {
        +int testCaseId
        +int problemId
        +string inputData
        +string expectedOutput
        +bool isSecret
        +int orderNum
    }

    class PracticeProgress {
        +int userId
        +int problemId
        +string status
        +int attempts
        +int timeSpentSeconds
        +string lastSubmittedCode
        +string acceptedCode
        +markSolved()
        +markAttempted()
        +markSkipped()
    }

    class ConceptProgress {
        +int userId
        +int conceptId
        +int problemsAttempted
        +int problemsSolved
        +datetime completedAt
        +updateProgress()
    }

    class Session {
        +int sessionId
        +int player1Id
        +int player2Id
        +int winnerId
        +string status
        +int player1Lives
        +int player2Lives
        +string mode
        +createMatch()
        +endSession()
    }

    class Round {
        +int roundId
        +int sessionId
        +int problemId
        +int winnerId
        +int roundNumber
        +string status
        +datetime startTime
        +datetime readingEndTime
        +datetime endTime
        +getState()
        +endRound()
    }

    class Submission {
        +int submissionId
        +int userId
        +int roundId
        +int problemId
        +string code
        +string result
        +string idempotencyKey
        +json resultData
        +queue()
        +process()
    }

    class RewardEvent {
        +int eventId
        +int userId
        +string eventType
        +string eventKey
        +int xpDelta
        +int pointsDelta
        +recordOnce()
    }

    class Notification {
        +int notificationId
        +int userId
        +string type
        +string title
        +string message
        +bool read
        +markRead()
    }

    class AdminAuditLog {
        +int auditId
        +int adminUserId
        +string action
        +string category
        +string severity
        +string status
        +json metadata
        +record()
    }

    User "1" --> "1" UserStats
    User "1" --> "*" PracticeProgress
    User "1" --> "*" ConceptProgress
    User "1" --> "*" Session
    User "1" --> "*" Submission
    User "1" --> "*" RewardEvent
    User "1" --> "*" Notification
    User "1" --> "*" AdminAuditLog
    CurriculumLevel "1" --> "*" Concept
    Concept "1" --> "*" Problem
    Problem "1" --> "*" TestCase
    Problem "1" --> "*" PracticeProgress
    Concept "1" --> "*" ConceptProgress
    Session "1" --> "*" Round
    Round "1" --> "*" Submission
    Problem "1" --> "*" Submission
```

---

## 9. Class Diagram: Service Layer

```mermaid
classDiagram
    class AuthController {
        +registerUser()
        +loginUser()
        +refresh()
        +logout()
    }

    class PracticeController {
        +getLearningPath()
        +getProblems()
        +getProblemDetail()
        +submitSolution()
        +skipProblem()
        +getRecovery()
    }

    class MatchController {
        +createMatch()
        +getMatchState()
        +getActiveMatch()
        +forfeit()
        +getReview()
    }

    class SubmissionController {
        +submit()
        +getStatus()
    }

    class AdminController {
        +manageUsers()
        +manageContent()
        +manageSettings()
        +viewAnalytics()
        +viewAuditLogs()
    }

    class SessionService {
        +createSession()
        +startSession()
        +endSession()
        +updateLives()
    }

    class RoundService {
        +getRoundState()
        +startNextRound()
        +endRound()
    }

    class SubmissionService {
        +queueSubmission()
        +processSubmissionJob()
        +getSubmissionStatus()
        +validateSubmission()
    }

    class ExecutionEngineService {
        +run()
        +getProviderSequence()
        +isLanguageSupported()
        +normalizeLanguage()
    }

    class RewardService {
        +awardPracticeSolve()
        +awardConceptCompletion()
        +awardMatchCompletion()
        +awardAchievement()
    }

    class AuditService {
        +record()
        +list()
    }

    class AdminAnalyticsService {
        +getOverview()
        +getProblemAnalytics()
        +getPracticeAnalytics()
        +getDecisionAnalytics()
    }

    AuthController --> RewardService
    PracticeController --> ExecutionEngineService
    PracticeController --> RewardService
    MatchController --> SessionService
    MatchController --> RoundService
    SubmissionController --> SubmissionService
    SubmissionService --> ExecutionEngineService
    SubmissionService --> RoundService
    SubmissionService --> SessionService
    SessionService --> RoundService
    AdminController --> AuditService
    AdminController --> AdminAnalyticsService
```

---

## 10. Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--|| USER_STATS : has
    USERS ||--o{ REFRESH_TOKENS : owns
    USERS ||--o{ USER_PRACTICE_PROGRESS : records
    USERS ||--o{ USER_CONCEPT_PROGRESS : records
    USERS ||--o{ USER_REWARD_EVENTS : earns
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ ADMIN_AUDIT_LOGS : performs

    CURRICULUM_LEVELS ||--o{ CONCEPTS : contains
    CONCEPTS ||--o{ PROBLEMS : owns
    PROBLEMS ||--o{ TEST_CASES : has
    PROBLEMS ||--o{ PROBLEM_TAGS : classified_by
    TAGS ||--o{ PROBLEM_TAGS : maps_to

    USERS ||--o{ SESSIONS : player1
    USERS ||--o{ SESSIONS : player2
    CONCEPTS ||--o{ SESSIONS : selected_for
    SESSIONS ||--o{ SESSION_PROBLEMS : includes
    PROBLEMS ||--o{ SESSION_PROBLEMS : selected
    SESSIONS ||--o{ ROUNDS : contains
    PROBLEMS ||--o{ ROUNDS : used_in
    ROUNDS ||--o{ SUBMISSIONS : receives
    USERS ||--o{ SUBMISSIONS : submits
    PROBLEMS ||--o{ SUBMISSIONS : judged_against

    USERS {
        int user_id PK
        string username
        string email
        string password
        boolean is_admin
        string admin_role
        int auth_version
        datetime disabled_at
    }

    CONCEPTS {
        int concept_id PK
        int level_id FK
        string name
        int order_num
        int practice_problem_count
        int competitive_problem_count
        int readiness_threshold_percent
        boolean is_published
    }

    PROBLEMS {
        int problem_id PK
        int concept_id FK
        string title
        string difficulty
        string problem_type
        string problem_format
        int points
        int xp_reward
        datetime archived_at
    }

    TEST_CASES {
        int test_case_id PK
        int problem_id FK
        text input_data
        text expected_output
        boolean is_secret
    }

    SESSIONS {
        int session_id PK
        int player1_id FK
        int player2_id FK
        int winner_id FK
        string status
        int player1_lives
        int player2_lives
    }

    ROUNDS {
        int round_id PK
        int session_id FK
        int problem_id FK
        int winner_id FK
        int round_number
        string status
        datetime start_time
        datetime reading_end_time
        datetime end_time
    }

    SUBMISSIONS {
        int submission_id PK
        int user_id FK
        int round_id FK
        int problem_id FK
        text code
        string result
        string idempotency_key
        json result_data
    }
```

---

## 11. Sequence Diagram: Login and Session Refresh

```mermaid
sequenceDiagram
    actor User
    participant UI as React Frontend
    participant Auth as Auth Controller
    participant LoginSecurity as Login Security Service
    participant UserModel as User Models
    participant Refresh as Refresh Token Service
    participant DB as MySQL

    User->>UI: Enter credentials
    UI->>Auth: POST /auth/login
    Auth->>LoginSecurity: Check lockout state
    LoginSecurity->>DB: Read login security events
    DB-->>LoginSecurity: Lockout status
    Auth->>UserModel: Find user by email/username
    UserModel->>DB: Query user and auth state
    DB-->>UserModel: User record
    Auth->>Auth: Verify password with bcrypt
    Auth->>Refresh: Create refresh session
    Refresh->>DB: Store hashed refresh token
    Auth-->>UI: Access token + HttpOnly refresh cookie + user payload
    UI-->>User: Open dashboard
```

---

## 12. Sequence Diagram: Practice Submission

```mermaid
sequenceDiagram
    actor Student
    participant UI as Practice Arena UI
    participant Practice as Practice Controller
    participant Cache as Problem Execution Cache
    participant Exec as executionEngineService
    participant Provider as Execution Provider
    participant DB as MySQL
    participant Reward as Reward Service
    participant Activity as Activity Service

    Student->>UI: Write C++ solution
    Student->>UI: Click Submit
    UI->>Practice: POST /practice/submit
    Practice->>Practice: Validate auth, problemId, code, language
    Practice->>Cache: Load problem and execution metadata
    Cache->>DB: Query problem/test data if cache miss
    DB-->>Cache: Problem and test cases
    Practice->>Exec: run(code, problemId, language, userId)
    Exec->>Provider: Execute through configured provider
    Provider-->>Exec: Normalized judge result
    Exec-->>Practice: CORRECT / WRONG_ANSWER / error status
    Practice->>DB: Upsert user_practice_progress
    Practice->>DB: Update user_concept_progress
    alt Correct solution
        Practice->>Reward: Award practice solve and achievements
        Reward->>DB: Insert idempotent reward events
    end
    Practice->>Activity: Record practice event
    Activity->>DB: Insert activity event
    Practice-->>UI: Feedback, mastery, rewards, execution result
    UI-->>Student: Show feedback and next step
```

---

## 13. Sequence Diagram: Lobby Challenge and Match Creation

```mermaid
sequenceDiagram
    actor Player1
    actor Player2
    participant UI1 as Player1 Browser
    participant UI2 as Player2 Browser
    participant Socket as Socket.io Server
    participant Lobby as Lobby Service
    participant Matchmaking as Matchmaking Service
    participant Session as Session Service
    participant DB as MySQL

    Player1->>UI1: Join lobby
    UI1->>Socket: lobby:join
    Socket->>Lobby: Add Player1 presence
    Socket-->>UI1: lobby:players

    Player2->>UI2: Join lobby
    UI2->>Socket: lobby:join
    Socket->>Lobby: Add Player2 presence
    Socket-->>UI1: lobby:players
    Socket-->>UI2: lobby:players

    Player1->>UI1: Challenge Player2
    UI1->>Socket: lobby:challenge
    Socket->>Lobby: Validate challenge availability
    Socket-->>UI2: lobby:challenge_received

    Player2->>UI2: Accept challenge
    UI2->>Socket: lobby:challenge_response accepted
    Socket->>Matchmaking: createCompetitiveMatch(player1, player2, concept)
    Matchmaking->>Session: createSession()
    Session->>DB: Lock players, create session, select problems, create rounds
    DB-->>Session: Session and first round
    Session-->>Matchmaking: Created session
    Matchmaking->>Lobby: Remove players from lobby and mark in match
    Socket-->>UI1: match:start_countdown
    Socket-->>UI2: match:start_countdown
```

---

## 14. Sequence Diagram: Competitive Submission Queue

```mermaid
sequenceDiagram
    actor Player
    participant UI as Arena UI
    participant SubCtrl as Submission Controller
    participant SubSvc as Submission Service
    participant Queue as BullMQ Queue
    participant Worker as Submission Worker
    participant Exec as executionEngineService
    participant Provider as Execution Provider
    participant Round as Round Service
    participant DB as MySQL
    participant Socket as Socket.io

    Player->>UI: Click Submit in Arena
    UI->>SubCtrl: POST /submissions/submit
    SubCtrl->>SubSvc: queueSubmission()
    SubSvc->>DB: Check round, phase, problem, previous submission
    DB-->>SubSvc: Validation data
    SubSvc->>DB: Create submission row
    SubSvc->>Queue: Add submission job
    SubSvc->>Socket: Emit queued progress
    SubSvc-->>UI: status=queued, submissionId

    Queue->>Worker: Deliver job
    Worker->>SubSvc: processSubmissionJob()
    SubSvc->>Socket: Emit compiling/running/judging stages
    SubSvc->>Exec: run(code, problemId, language, userId)
    Exec->>Provider: Execute code
    Provider-->>Exec: Normalized result
    Exec-->>SubSvc: Execution result

    alt Correct
        SubSvc->>Round: endRound(roundId, userId)
        Round->>DB: Update round winner and lives
    else Wrong or error
        SubSvc->>Round: End round if all active players failed
    end

    SubSvc->>DB: Save result_data
    SubSvc->>Socket: Emit complete progress and match result events
    UI-->>Player: Show result and updated round/match state
```

---

## 15. Sequence Diagram: Execution Provider Routing

```mermaid
sequenceDiagram
    participant Caller as Practice or Submission Service
    participant Exec as executionEngineService
    participant Piston as pistonProvider
    participant Isolated as isolatedCppProvider
    participant Native as nativeCppProvider
    participant Runner as Isolated C++ Runner

    Caller->>Exec: run(code, problemId, language, userId, options)
    Exec->>Exec: Normalize language and validate support
    Exec->>Exec: Build provider sequence from config

    alt EXECUTION_ENGINE = isolated_cpp
        Exec->>Isolated: run(payload)
        Isolated->>Runner: POST /execute
        Runner-->>Isolated: Normalized C++ result
        Isolated-->>Exec: Result
    else EXECUTION_ENGINE = piston
        Exec->>Piston: run(payload)
        Piston-->>Exec: Result
    else EXECUTION_ENGINE = native_cpp
        Exec->>Native: run(payload)
        Native-->>Exec: Result
    else EXECUTION_ENGINE = auto
        Exec->>Piston: Try provider
        alt Provider unavailable
            Piston-->>Exec: SYSTEM_ERROR availability code
            Exec->>Isolated: Try next provider
            Isolated->>Runner: POST /execute
            Runner-->>Isolated: Result
            Isolated-->>Exec: Result
        else User-code failure
            Piston-->>Exec: WRONG_ANSWER / SYNTAX_ERROR / RUNTIME_ERROR
        end
    end

    Exec-->>Caller: Final normalized result with attempt metadata
```

---

## 16. Sequence Diagram: Admin Content Management

```mermaid
sequenceDiagram
    actor Admin
    participant UI as Admin Console
    participant AdminCtrl as Admin Content Controller
    participant StepUp as Admin Step-Up Middleware
    participant Content as Content Service / Controller Utils
    participant Cache as Reference Data Cache
    participant Audit as Audit Service
    participant DB as MySQL

    Admin->>UI: Create or edit problem/test case/concept
    UI->>AdminCtrl: POST/PUT admin route
    AdminCtrl->>StepUp: Validate admin privilege or step-up token if required
    StepUp-->>AdminCtrl: Authorized
    AdminCtrl->>Content: Validate payload and readiness rules
    Content->>DB: Insert/update content
    DB-->>Content: Saved entity
    Content->>Cache: Invalidate affected reference keys
    Content->>Audit: Record admin mutation
    Audit->>DB: Insert admin_audit_logs row
    AdminCtrl-->>UI: Saved response
    UI-->>Admin: Show updated content state
```

---

## 17. Activity Diagram: Practice-to-Competition Learning Loop

```mermaid
flowchart TB
    Start([Learner logs in])
    Dashboard["View dashboard and next action"]
    LearningPath["Open practice learning path"]
    Concept["Choose unlocked concept"]
    Problem["Solve practice problem"]
    Submit["Submit solution"]
    Judge{"Correct?"}
    Progress["Update practice and concept progress"]
    Recovery["Add recovery guidance if skipped/failed"]
    Ready{"Concept readiness high enough?"}
    Lobby["Enter lobby"]
    Match["Compete in arena match"]
    Review["Review match result"]
    Recommend["Recommend next practice or competition step"]

    Start --> Dashboard
    Dashboard --> LearningPath
    LearningPath --> Concept
    Concept --> Problem
    Problem --> Submit
    Submit --> Judge
    Judge -- "Yes" --> Progress
    Judge -- "No" --> Recovery
    Recovery --> Problem
    Progress --> Ready
    Ready -- "No" --> LearningPath
    Ready -- "Yes" --> Lobby
    Lobby --> Match
    Match --> Review
    Review --> Recommend
    Recommend --> Dashboard
```

---

## 18. State Diagram: Round Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Waiting
    Waiting --> Reading: Round starts
    Reading --> Coding: reading_end_time reached
    Coding --> Ended: correct submission
    Coding --> Ended: all players failed
    Coding --> Ended: timer expired
    Coding --> Ended: forfeit or force end
    Ended --> [*]
```

### Round State Rules

| State | Meaning |
| --- | --- |
| Waiting | Round exists but has not started yet. |
| Reading | Player may read the problem but cannot run or submit. |
| Coding | Player may run preview and submit one official attempt. |
| Ended | Round is closed; no new official submissions are accepted. |

---

## 19. State Diagram: Match Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Created
    Created --> Active: first round starts
    Active --> Active: next round starts
    Active --> Completed: player reaches 0 lives
    Active --> Completed: no rounds remain
    Active --> Completed: player forfeits
    Active --> Completed: admin force ends
    Completed --> [*]
```

---

## 20. State Diagram: Submission Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Accepted
    Accepted --> Queued
    Queued --> Compiling
    Compiling --> Running
    Running --> Judging
    Judging --> Correct
    Judging --> WrongAnswer
    Judging --> SyntaxError
    Judging --> RuntimeError
    Judging --> TimeLimitExceeded
    Judging --> SystemError
    Correct --> Stored
    WrongAnswer --> Stored
    SyntaxError --> Stored
    RuntimeError --> Stored
    TimeLimitExceeded --> Stored
    SystemError --> Stored
    Stored --> [*]
```

---

## 21. Component Diagram: Backend

```mermaid
flowchart LR
    Routes["Route Modules"]
    AuthMW["Auth Middleware"]
    AdminMW["Admin Middleware"]
    RateLimit["Rate Limit Middleware"]
    Controllers["Controllers"]
    Services["Services"]
    Models["Models"]
    SocketHandlers["Socket Handlers"]
    Queue["Submission Queue"]
    Worker["Submission Worker"]
    Execution["Execution Providers"]
    DB[("MySQL")]
    Redis[("Redis")]

    Routes --> AuthMW
    Routes --> AdminMW
    Routes --> RateLimit
    AuthMW --> Controllers
    AdminMW --> Controllers
    RateLimit --> Controllers
    Controllers --> Services
    Services --> Models
    Models --> DB
    Services --> Queue
    Queue --> Redis
    Worker --> Queue
    Worker --> Services
    Services --> Execution
    SocketHandlers --> Services
```

---

## 22. Component Diagram: Frontend

```mermaid
flowchart TB
    App["App.jsx Router"]
    AuthContext["AuthContext"]
    SocketContext["SocketContext"]
    NotificationContext["NotificationContext"]
    ApiService["services/api.js"]
    PlayerRoutes["Player Routes"]
    AdminRoutes["Admin Routes"]
    SharedComponents["Shared Components"]
    Monaco["CodeEditor / Monaco"]

    App --> AuthContext
    App --> SocketContext
    App --> NotificationContext
    App --> PlayerRoutes
    App --> AdminRoutes
    PlayerRoutes --> SharedComponents
    AdminRoutes --> SharedComponents
    PlayerRoutes --> Monaco
    AuthContext --> ApiService
    NotificationContext --> ApiService
    PlayerRoutes --> ApiService
    AdminRoutes --> ApiService
    SocketContext --> PlayerRoutes
```

---

## 23. Deployment Diagram

```mermaid
flowchart TB
    subgraph Client["Client Device"]
        Browser["Browser running React SPA"]
    end

    subgraph WebService["Backend Web Service"]
        NodeApi["Node.js / Express API"]
        SocketIo["Socket.io Server"]
        SubmissionWorker["Submission Worker"]
    end

    subgraph DataServices["Data Services"]
        MySQL[("MySQL Database")]
        Redis[("Redis")]
    end

    subgraph ExecutionService["Execution Service"]
        CppRunner["Isolated C++ Runner Container"]
    end

    subgraph OptionalProvider["Optional External/Self-hosted Provider"]
        Piston["Piston API"]
    end

    Browser -->|"HTTPS REST"| NodeApi
    Browser <-->|"WebSocket / Socket.io"| SocketIo
    NodeApi --> MySQL
    NodeApi --> Redis
    SubmissionWorker --> Redis
    SubmissionWorker --> MySQL
    NodeApi --> CppRunner
    SubmissionWorker --> CppRunner
    NodeApi -.-> Piston
    SubmissionWorker -.-> Piston
```

---

## 24. Security Design

```mermaid
flowchart TB
    Request["Incoming Request"]
    RateLimit["Rate Limit Check"]
    Auth["JWT Auth Middleware"]
    AuthVersion["Auth Version Check"]
    RoleCheck["Admin / Role Permission Check"]
    StepUp["Step-Up Password Confirmation"]
    Controller["Controller Action"]
    Audit["Audit Sensitive Admin Mutation"]
    Response["Response"]

    Request --> RateLimit
    RateLimit --> Auth
    Auth --> AuthVersion
    AuthVersion --> RoleCheck
    RoleCheck --> StepUp
    StepUp --> Controller
    Controller --> Audit
    Audit --> Response
```

### Security Controls

| Control | Purpose |
| --- | --- |
| Password hashing | Store password hashes instead of plain passwords. |
| JWT access tokens | Protect API routes and Socket.io connections. |
| Refresh tokens | Maintain sessions without long-lived access tokens. |
| Auth version | Invalidate stale sessions after role/status/security changes. |
| Admin roles | Limit access to sensitive admin areas. |
| Step-up authentication | Require password confirmation for sensitive admin actions. |
| Audit logs | Record sensitive admin mutations. |
| Rate limits | Reduce abuse of auth, submission, and execution routes. |
| Runner separation | Keep untrusted code execution away from the main API process. |

---

## 25. Execution Design

```mermaid
flowchart TB
    Caller["Practice Submit / Preview / Competitive Worker"]
    Validate["Validate language and provider config"]
    Sequence["Build provider sequence"]
    ProviderChoice{"Provider selected"}
    Piston["Piston Provider"]
    Isolated["Isolated C++ Provider"]
    Native["Native C++ Provider"]
    Normalize["Normalize execution result"]
    Return["Return result to caller"]

    Caller --> Validate
    Validate --> Sequence
    Sequence --> ProviderChoice
    ProviderChoice --> Piston
    ProviderChoice --> Isolated
    ProviderChoice --> Native
    Piston --> Normalize
    Isolated --> Normalize
    Native --> Normalize
    Normalize --> Return
```

### Execution Result Contract

| Status | Meaning |
| --- | --- |
| `CORRECT` | All judged tests passed. |
| `WRONG_ANSWER` | Output did not match expected output. |
| `SYNTAX_ERROR` | Compilation failed. |
| `RUNTIME_ERROR` | Program crashed or exited incorrectly. |
| `TIME_LIMIT_EXCEEDED` | Program exceeded the configured run time. |
| `OUTPUT_LIMIT_EXCEEDED` | Program produced too much output. |
| `UNSUPPORTED_LANGUAGE` | Language is not enabled for gameplay. |
| `SYSTEM_ERROR` | Provider/platform failure. |

---

## 26. Admin Design

```mermaid
flowchart TB
    Admin["Admin User"]
    Console["Admin Console"]
    Dashboard["Admin Dashboard"]
    Content["Content Management"]
    Users["User Management"]
    Sessions["Session Review"]
    Analytics["Analytics"]
    Settings["Settings"]
    Operations["Operations"]
    AuditLogs["Audit Logs"]
    DB[("MySQL")]

    Admin --> Console
    Console --> Dashboard
    Console --> Content
    Console --> Users
    Console --> Sessions
    Console --> Analytics
    Console --> Settings
    Console --> Operations
    Console --> AuditLogs

    Content --> DB
    Users --> DB
    Sessions --> DB
    Analytics --> DB
    Settings --> DB
    AuditLogs --> DB
```

### Admin Contribution To The System

The admin design is central to the project's school-managed identity. It makes LiveCode Arena more than a personal code runner by allowing an institution to:

- create and maintain curriculum structure
- review and improve problem quality
- add visible and secret test cases
- monitor learner progress and weak areas
- inspect match sessions
- manage accounts and roles
- adjust game settings
- audit sensitive actions
- check system readiness

---

## 27. Data Flow Diagram: Practice Submission

```mermaid
flowchart LR
    Student["Student"]
    UI["Practice UI"]
    API["Practice API"]
    DB[("Problems, Tests, Progress")]
    Exec["Execution Engine"]
    Runner["C++ Runner"]
    Rewards[("Reward Events")]

    Student -->|"code + problemId"| UI
    UI -->|"POST /practice/submit"| API
    API -->|"load problem/tests"| DB
    API -->|"execute code"| Exec
    Exec --> Runner
    Runner -->|"judge result"| Exec
    Exec --> API
    API -->|"update progress"| DB
    API -->|"award if correct"| Rewards
    API -->|"feedback"| UI
    UI --> Student
```

---

## 28. Data Flow Diagram: Competitive Submission

```mermaid
flowchart LR
    Player["Player"]
    Arena["Arena UI"]
    API["Submission API"]
    DB[("Submissions / Rounds / Sessions")]
    Queue[("BullMQ Queue")]
    Worker["Submission Worker"]
    Exec["Execution Engine"]
    Runner["C++ Runner"]
    Socket["Socket.io"]

    Player --> Arena
    Arena -->|"POST /submissions/submit"| API
    API -->|"validate and create row"| DB
    API -->|"queue job"| Queue
    API -->|"queued response"| Arena
    Queue --> Worker
    Worker --> Exec
    Exec --> Runner
    Runner --> Exec
    Exec --> Worker
    Worker -->|"save result"| DB
    Worker -->|"progress/result events"| Socket
    Socket --> Arena
```

---

## 29. Design Decisions That Shaped The Current System

| Decision | Reason | Result |
| --- | --- | --- |
| C++-first support | Keeps content, runner, tests, and UI reliable for the academic scope. | Stronger single-language workflow with future provider-based expansion possible. |
| Monaco editor | Provides a mature browser coding experience. | Avoids building a code editor from scratch. |
| Provider-based execution | Allows Piston, isolated runner, or native development runner behind one interface. | Backend code does not depend on one execution technology. |
| Separate isolated C++ runner | Keeps code execution away from the main API process. | Better separation and deployability than direct backend execution. |
| Queue competitive submissions | Official arena judging can outlive HTTP request timing and emit progress stages. | More reliable competitive judging and recovery. |
| Practice synchronous submit | Practice needs immediate educational feedback. | Simpler learner experience for practice. |
| One official submit per round | Keeps arena fair and pressure-based. | Distinguishes preview Run from official Submit. |
| Visible and secret tests | Balances learner trust and assessment integrity. | Practice can teach; Arena can assess. |
| Admin audit logging | Sensitive school-managed changes need accountability. | Admin actions can be reviewed later. |
| Soft archive for problems | Preserve history while hiding bad content from active flows. | Safer content maintenance. |

---

## 30. Traceability: Objectives To Design Features

| Project Objective | Design Feature |
| --- | --- |
| Help students practice programming | Practice learning path, concepts, problems, hints, feedback, progress. |
| Let students compete with peers | Lobby, challenges, sessions, rounds, timers, lives, match results. |
| Automatically evaluate code | Execution providers, C++ runner, visible/secret tests, normalized statuses. |
| Allow school management | Admin console, roles, content CRUD, analytics, settings, audit logs. |
| Monitor learning and system state | Dashboard, analytics, operations health, notifications, activity events. |
| Encourage progression | XP, achievements, ELO, concept readiness, recovery recommendations. |
| Keep assessment fair | Same problem per round, one official submit, server-owned state, hidden tests. |

---

## 31. Important Implementation References

| Design Area | Main Files |
| --- | --- |
| Architecture | `docs/ARCHITECTURE.md` |
| API contract | `docs/API.md` |
| Execution design | `docs/EXECUTION.md` |
| Game rules | `docs/product/GAME_RULES.md` |
| Admin guide | `docs/product/ADMIN_GUIDE.md` |
| Backend routes | `backend/routes/` |
| Backend controllers | `backend/controllers/` |
| Backend services | `backend/services/` |
| Socket events | `backend/socket/socketHandler.js` |
| Queue and worker | `backend/queues/submissionQueue.js`, `backend/workers/submissionWorker.js` |
| Execution providers | `backend/execution_engine/providers/` |
| Isolated C++ runner | `cpp-runner-service/` |
| Shared execution helpers | `shared/execution/` |
| Database schema | `backend/config/db_versions/working_version/livecode v6.sql` |
| Frontend routes/pages | `frontend/src/pages/` |
| Shared editor | `frontend/src/components/CodeEditor/CodeEditor.jsx` |
| Admin frontend | `frontend/src/pages/admin/`, `frontend/src/components/admin/` |

---

## 32. Design Limitations And Future Work

This design is strong for an academic prototype and controlled deployment, but the following remain important future improvements:

- Broader load testing for API, Socket.io, Redis, MySQL, and execution providers.
- Stronger container restrictions for the isolated runner: memory, CPU, process, filesystem, and network limits.
- External monitoring, alerting, and backup restore drills.
- More end-to-end browser testing for multi-client arena behavior.
- Full multi-language support only after UI, content, harnesses, tests, and admin tooling are ready.
- Multi-instance Socket.io validation with the Redis adapter.
- More advanced plagiarism detection and instructor review tools.

---

## 33. Final Design Summary

LiveCode Arena's design contribution is the integration of a structured programming practice system, realtime arena competition, automated C++ judging, learner progression, and admin-managed educational operations into one coherent platform.

The system uses established technologies such as React, Express, Socket.io, MySQL, Redis/BullMQ, Monaco, and optional Piston, but the project-specific design is found in:

- the practice-to-competition learning loop
- the arena match and round rules
- the database model for learners, concepts, problems, progress, sessions, rounds, and submissions
- the execution-provider abstraction
- the isolated C++ runner integration
- the admin console and audit model
- the reward, analytics, and recovery systems

This is the design that has shaped the system into its current working form.

