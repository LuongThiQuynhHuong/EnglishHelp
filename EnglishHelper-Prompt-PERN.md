# English Helper — Project Requirements

## 1. Overview
Build **English Helper**, a traditional backend-driven PERN web application for learning, storing, searching, and reviewing English vocabulary. This is a learning/reference project for the PERN stack. React Native mobile development is deferred to a future phase. The initial scope is strictly WebApp and Backend; do not scaffold, install dependencies for, or implement a MobileApp. Follow modern industry practices with clean, modular, strongly typed, maintainable, beginner-friendly architecture. The project will be developed and maintained using AI coding agents.

## 2. Project Structure
Create two independent projects in one repository:

```text
EnglishHelper/
├── AGENTS.md
├── CLAUDE.md
├── WebApp/
│   └── AI/
│       ├── Rules/
│       └── Features/
└── Backend/
    └── AI/
        ├── Rules/
        └── Features/
```

Use conventional production-quality folder structures appropriate to each technology.
- `AGENTS.md`: Primary agent instructions and documentation index.
- `CLAUDE.md`: Claude-specific instructions referencing shared rules.
- `AI/Rules/`: Architecture, coding, UI, database, testing, security, and code review standards.
- `AI/Features/`: Feature requirements, business rules, implementation decisions, and status.

Keep documentation modular; avoid duplication. Agents should read only relevant rule and feature files.

## 3. Technology Stack

### WebApp
- React + TypeScript + Vite
- Refine: data provider; defer authentication, access-control, and audit-log provider implementation unless explicitly required
- Ant Design, Zod, i18n

### Backend
- Node.js + Express + TypeScript
- Prisma ORM + PostgreSQL
- REST API, request validation, centralized error handling

Choose actively maintained, compatible libraries. Briefly document each major dependency's purpose and selection rationale. Avoid unnecessary dependencies and premature abstraction.

### Application Architecture
- Use a traditional backend-driven PERN architecture. The WebApp communicates with the Backend through REST APIs; PostgreSQL is the single source of truth for structured application data.
- Implement vocabulary CRUD, search, review selection, scoring, statistics, settings, and JSON import/export through the backend. Keep transient UI and review session state in the frontend. Validate submissions and calculate authoritative review results on the backend.
- Store images in a backend-managed persistent local directory and store their references in PostgreSQL. Validate uploads and manage image lifecycle safely.
- Use globally unique IDs and UTC timestamps. Keep REST APIs reusable by future clients without premature abstractions.
- The backend and database must be running for core functionality. Display localized error and retry feedback when the API is unavailable; do not silently switch storage sources.

### Local Development and Testing
- Both projects must be independently runnable locally. Provide setup commands, example environment files, Prisma migrations, a health endpoint, and optional development seed data.
- Support local PostgreSQL, optionally using Docker Compose or an existing PostgreSQL instance.
- Configure API URLs, ports, database connections, and development CORS through environment configuration. Restrict unauthenticated development API access to trusted local environments.
- Once dependencies are installed, the locally running application must not require internet or cloud services for core functionality. External dictionary websites require internet access.

### Out of Scope for Initial Development
- IndexedDB, offline-first functionality, Service Workers, PWA functionality, and alternative browser database storage.
- Automatic synchronization, multi-device synchronization, and conflict resolution.
- React Native mobile application, authentication, authorization, and cloud deployment.
- Do not implement or scaffold these features unless explicitly requested. JSON import/export remains available for manual backup and restore.

## 4. Architecture and Coding Standards
- Enable strict TypeScript; avoid `any`.
- Organize code by feature and responsibility; keep components and functions small and focused.
- Separate UI, state, business logic, and persistence.
- Use consistent naming and folder conventions; reuse existing components, services, and utilities.
- Centralize configuration, business constants, URLs, and design tokens.
- Avoid magic values and hardcoded user-facing strings.
- Handle errors explicitly with localized messages and useful development logs.
- Comment non-obvious concepts and architectural decisions, including Hooks, navigation, state, repositories, i18n, import/export, and review algorithms. Explain why, not obvious implementation details.
- Keep business logic independently testable; avoid overengineering.

```text
Frontend: UI → Hooks/State → API Services → REST API
Backend: Routes/Controllers → Services → Repositories/Prisma → PostgreSQL
```

UI components must not directly access databases, file systems, or complex business logic.

## 5. Vocabulary Management
Implement vocabulary CRUD, list, detail, and search.

```ts
interface Vocabulary {
  id: string;
  word: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  image: string | null;
  createdAt: string;
  updatedAt: string;
  reviewCount: number;
  correctCount: number;
  incorrectCount: number;
  lastReviewedAt: string | null;
}
```

Initialize review counters to zero. Allow users to enter/edit the English word, Vietnamese meaning, English meaning, and optional demonstration image selected from the device. Upload images to backend-managed persistent storage and abstract image handling for future online search or cloud storage.

### Dictionary Lookup
Provide Oxford Learner's Dictionaries and Cambridge Dictionary links. Centralize dictionary URLs and URL-generation logic in a reusable service. Open encoded word URLs in a browser; do not scrape websites.

### Search and Detail
Search by English word, Vietnamese meaning, or English meaning. Display all vocabulary information, image, date added, and review statistics. Actions: Edit, Delete, Oxford Dictionary, Cambridge Dictionary. Require confirmation before deletion.

## 6. Review System
Implement four modes using a dedicated review-selection service.

| Mode | Selection logic |
|---|---|
| By Group | Sort by creation date ascending and dynamically divide into groups |
| Random | Select N unique random words |
| Most Mistaken | Sort by `incorrectCount DESC`, then least recently reviewed |
| Newest | Sort by `createdAt DESC` |

- Default group size: 30, configurable in Settings.
- Calculate groups dynamically; do not persist group assignments.
- Allow predefined quantities (10, 20, 30) and custom quantities.
- Validate quantities against available vocabulary.
- Use deterministic tie-breaking where applicable.
- Do not treat new vocabulary as incorrectly answered.
- Keep selection and scoring extensible for future spaced repetition.

### Review Session
Display Vietnamese meaning, English meaning, optional image, answer input, Previous, Next, Skip, Submit, and progress indicator. Hide the English word until submission. Allow users to navigate freely, change answers, skip questions, and revisit skipped questions. Keep answers in session state until final submission.

### Review Results
Display total questions, correct answers, incorrect answers, skipped/unanswered questions, percentage score, and incorrect answers with correct word, submitted answer, and both meanings.

Normalize answers using a reusable helper: trim whitespace and compare case-insensitively.

Update statistics only upon successful submission:

```text
Correct:   correctCount += 1
Incorrect: incorrectCount += 1
Answered:  reviewCount += 1
Answered:  lastReviewedAt = current timestamp
```

Skipped questions remain unanswered and do not modify vocabulary statistics. Calculate percentage as correct answers divided by total questions. Persist statistics atomically and prevent duplicate submission from incrementing counters twice.

## 7. Settings and Internationalization
Support English (default) and Vietnamese. All user-facing strings, validation messages, and notifications must use translation keys, e.g. `t('vocabulary.addWord')`. Persist language and review group size settings through the backend. Design translation resources to support additional languages.

### JSON Export
Export vocabulary records, review statistics, and associated images in a restorable, versioned format.

```json
{
  "version": 1,
  "exportedAt": "ISO-8601 timestamp",
  "vocabularies": []
}
```

Ensure exported images remain restorable across devices rather than relying solely on device-specific paths.

### JSON Import
- Validate JSON structure, schema version, and record fields.
- Safely handle malformed files and invalid records.
- Detect and skip duplicates using documented matching rules.
- Preserve valid review statistics.
- Display imported, duplicate, and invalid record counts.
- Never crash or corrupt existing data on invalid input.

## 8. UI/UX and Theme
Create a modern, minimal, responsive, accessible, consistent UI. Centralize design tokens:

```text
Primary:   #9ACD32
Secondary: #889682
White:     #FFFFFF
Text:      #000000
```

Also centralize typography, spacing, dimensions, border radius, and shadows. Use appropriate contrast, loading states, empty states, validation feedback, and confirmation dialogs. Do not hardcode theme values inside components.

### Main Navigation
Home, Vocabulary, Review, Search, Settings.

Home dashboard: total vocabulary, reviewed/unreviewed words, most mistaken words, recently added words, and Quick Start Review. Keep it simple. Explain significant navigation changes before implementation.

## 9. Testing
Add unit tests for dynamic review grouping, random selection without duplicates, most-mistaken selection and tie-breaking, newest-word selection, answer normalization, review scoring and statistics, skipped questions, duplicate review submission, import schema validation, and duplicate import handling.

Test business logic independently of UI and storage implementations. Update tests whenever business rules change. Add backend integration tests for REST endpoints and PostgreSQL persistence. Verify WebApp connectivity to the local backend, API error handling when the backend is stopped, persistence after restart, and core operations without internet while local services are running.

## 10. AI Agent Documentation
Create `AGENTS.md`, `CLAUDE.md`, and project-specific documentation under `AI/Rules/` and `AI/Features/`.

Document project purpose, technology stack, architecture, folder structure, coding/naming conventions, theme, i18n, database/repository patterns, models, business rules, review algorithms, import/export schema, testing requirements, install/run/build/lint/type-check/test commands, architectural decisions, and dependency rationale. Include local backend and PostgreSQL setup, environment configuration, browser connectivity, API configuration, and local integration testing instructions.

Keep documentation synchronized with implementation. Update relevant feature documentation when requirements or business logic change; update agent instructions when architectural standards change.

## 11. Development Workflow
Implement incrementally:
1. Repository structure, architecture, agent documentation, and dependencies.
2. TypeScript, linting, testing, theme, i18n, and navigation.
3. Models, PostgreSQL schemas, repositories, and functional local backend foundation (PostgreSQL, Prisma migrations, health endpoint, and REST API setup).
4. Vocabulary CRUD, list, detail, and search through the backend REST API; integrate the WebApp with the API.
5. Image management and dictionary lookup.
6. Review engine and unit tests.
7. Review UI, results, and statistics.
8. Settings and JSON import/export.
9. Integration testing, UI refinement, and documentation.

After each phase, run applicable builds, type checks, linting, and tests; fix errors before proceeding; update feature documentation; summarize changes, test results, decisions, and remaining issues. Do not leave broken placeholder implementations.

## 12. Agent Execution Instructions
Before coding:
1. Inspect the existing repository.
2. Identify relevant agent instructions.
3. Propose architecture, folder structures, dependencies, and implementation phases.
4. Identify conflicting requirements and decisions requiring clarification.

During implementation:
- Read only files relevant to the current task.
- Make focused changes; preserve existing working functionality.
- Avoid unrelated refactoring and duplicated functionality.
- Do not introduce dependencies without justification.
- Do not claim tests passed unless executed successfully.
- Ask for clarification when a decision materially affects architecture or business rules.

Start with the WebApp and Backend architecture and Phase 1 only. Do not create a MobileApp directory or implement mobile functionality in any initial phase. Present the proposed structure and implementation plan for approval before generating application code.
