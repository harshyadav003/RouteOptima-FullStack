# OptiPath | Intelligent Route Optimization & Logistics Platform

**Plan smarter. Drive less. Deliver efficiently.**

[![React](https://img.shields.io/badge/React-Frontend-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Backend-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-REST_API-222222?logo=express)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)](https://www.mongodb.com/)
![Mappls](https://img.shields.io/badge/Mappls-Maps_%26_Routing-059669)
![Tests](https://img.shields.io/badge/Backend_tests-121%2F121_passing-16a34a)
![Build](https://img.shields.io/badge/Local_production_build-passing-16a34a)

OptiPath (repository: RouteOptima-FullStack) is a full-stack software engineering project that combines graph-based optimization, real road-network data, authentication and logistics workflows in a single interactive platform. It supports individual journey planning as well as business fleet allocation, dispatch and delivery scheduling.

> **Project status:** Local application tested; public production deployment and complete Mappls Web SDK authorization remain to be verified. The test results below describe the locally reported test runs, not a guarantee of live service availability.

## Contents

- [Problem and solution](#problem-and-solution)
- [Demo access](#demo-access)
- [Capabilities](#capabilities)
- [System architecture](#system-architecture)
- [Optimization engine](#optimization-engine)
- [Fleet, dispatch and scheduling](#fleet-dispatch-and-scheduling)
- [Authentication and security](#authentication-and-security)
- [API overview](#api-overview)
- [Technology stack and repository](#technology-stack-and-repository)
- [Local setup](#local-setup)
- [Testing and validation](#testing-and-validation)
- [Deployment and limitations](#deployment-and-limitations)

## Problem and solution

A route containing multiple stops is not necessarily efficient when visited in the order in which addresses are entered. For a delivery business, the problem becomes more complex when multiple vehicles, limited capacity, deadlines and changing delivery requirements are introduced.

OptiPath separates road-data acquisition from optimization. It obtains directed travel costs from a routing provider, computes an improved sequence using its own optimization engine, and renders the selected journey on an interactive map. This distinction matters: the mapping provider supplies road information; OptiPath determines the order in which stops should be visited.

| Challenge | OptiPath approach |
|---|---|
| Inefficient stop ordering | Distance- or duration-based optimization |
| Straight-line estimates that ignore roads | Road-network distance and duration matrices |
| Multiple vehicles and limited capacity | Constraint-aware fleet allocation and improvement |
| Delivery deadlines | Time-window scheduling with waiting and service durations |
| Completed or newly added deliveries | Dynamic replanning |
| Routes that cannot be served | Explicit unassigned deliveries and error reporting |

## Demo access

### Personal workspace — local demo

| Field | Value |
|---|---|
| Local URL | http://localhost:5173 |
| Account type | Personal |
| Suggested test email | `demo@example.com` |
| Suggested test password | `OptiPath@2026` |

**Setup required:** These are proposed disposable demonstration credentials, not a verified pre-seeded account. Register the personal account through the application's registration screen before attempting login. Use only synthetic test data. A fresh database will not automatically contain this account. Do not reuse these credentials for any private account, production administrator or real business data.

For business and driver demonstrations, create separate test users and use the application's available business onboarding and driver-management workflows. No verified business or driver credentials have been supplied; none are invented here.

### Suggested five-minute walkthrough

1. Sign in to the personal workspace and add a starting location plus two or more destinations using address search.
2. Optimize for minimum distance, then switch to minimum driving time and compare results.
3. Toggle one-way versus round-trip mode; examine numbered stops, road geometry and estimated travel time.
4. Save a sample route and demonstrate replanning with changed delivery requirements.
5. In a configured business workspace, assign sample orders to vehicles and inspect fleet and time-window results.

## Capabilities

| Personal workspace | Business workspace | Driver workspace |
|---|---|---|
| Multi-stop route planning | Fleet optimization | Assigned delivery workflows |
| Distance/time objectives | Capacity-aware allocation | Delivery status workflows |
| One-way and round-trip | Order and vehicle management | Driver-specific dashboard |
| Alternative routes | Dispatch management | Role-restricted access |
| Saved plans and replanning | Time-window scheduling | Delivery progress |

The personal planner accepts 2–25 locations, including the starting point. The interface includes Mappls maps, address search, numbered markers, route comparisons, hours/minutes formatting, dark/light themes, responsive layout rules and animated emerald borders in dark mode. Reduced-motion preferences are supported for the ambient animation.

## System architecture

```mermaid
flowchart TB
    subgraph UI["Presentation layer · React + Vite"]
        P[Personal workspace]
        B[Business workspace]
        D[Driver workspace]
        M[Mappls map rendering]
    end
    subgraph API["Application layer · Express"]
        G[REST API and request validation]
        A[Authentication / authorization]
        R[Route and fleet services]
        S[Plans / orders / dispatch services]
    end
    subgraph CORE["Optimization layer · JavaScript"]
        O[Objective cost matrix]
        H[Heuristic route planner]
        E[Held-Karp exact planner]
        F[Fleet and scheduling algorithms]
    end
    subgraph EXT["External services and persistence"]
        MP[Mappls REST APIs]
        DB[(MongoDB Atlas)]
        SDK[Mappls Web SDK]
    end
    P --> G
    B --> G
    D --> G
    G --> A
    A --> R
    A --> S
    R --> MP
    MP --> O
    O --> H
    O --> E
    O --> F
    H --> R
    E --> R
    F --> R
    S --> DB
    A --> DB
    R --> P
    R --> B
    P --> M
    B --> M
    M --> SDK
```

### End-to-end request lifecycle

```mermaid
sequenceDiagram
    actor User
    participant UI as React dashboard
    participant API as Express API
    participant Maps as Mappls REST
    participant Engine as Optimization engine
    User->>UI: Select locations and objective
    UI->>API: POST /api/routes/optimize
    API->>API: Authenticate and validate input
    API->>Maps: Request directed distance and duration matrix
    Maps-->>API: Pairwise road costs
    API->>Engine: Optimize selected cost matrix
    Engine-->>API: Stop order and objective cost
    opt Road geometry requested
        API->>Maps: Request geometry in selected stop order
        Maps-->>API: Road polyline and route metadata
    end
    API-->>UI: Route, metrics, stops and geometry
    UI-->>User: Map, comparison cards and journey sequence
```

Address search is a separate authenticated operation. Mappls autosuggest returns place information and an eLoc; the current resolver obtains road-snapped coordinates through the routing service. Those coordinates represent a road-accessible point and may differ from the exact POI entrance.

## Optimization engine

### Mathematical model

The locations form a directed weighted graph. Each matrix entry represents estimated road distance (meters) or duration (seconds) from location `i` to location `j`. Direction matters: the cost from A to B need not equal the cost from B to A.

For a route `r = [r0, r1, ..., rk]`, the objective is:

```text
Minimize C(r) = sum of c[r(i)][r(i+1)] for i = 0 ... k-1
```

The start is fixed. Every requested destination must appear once in the personal route. Round-trip mode adds the return to the starting location; one-way mode excludes it.

### Solver selection

```mermaid
flowchart TD
    A[Validated locations and objective] --> B[Build directed road-cost matrices]
    B --> C{Number of destinations}
    C -->|1 to 15| D[Nearest Neighbor + 2-opt candidate]
    C -->|16 to 24| E[Multi-start + Local Search heuristic]
    D --> F[Held-Karp exact verification]
    F --> G[Select lower-cost candidate]
    E --> H[Heuristic result]
    G --> I[Evaluate distance and duration separately]
    H --> I
    I --> J[Request optional road geometry]
    J --> K[Return metrics and ordered stops]
```

| Algorithm | Role | Complexity / trade-off |
|---|---|---|
| Nearest Neighbor | Construct a feasible initial sequence | Typically O(n²) time with a matrix |
| 2-opt | Improve candidate by reversing subsequences | O(n²) candidate pairs per pass; full directed-cost recomputation may add O(n) per candidate |
| Held-Karp dynamic programming | Exact small-instance route optimization | O(n² 2ⁿ) time, O(n 2ⁿ) space, for n destinations |
| Multi-start + local search | Improve larger instances within practical compute limits | Depends on starts, neighborhoods and search budget; no global guarantee |
| Backtracking | Recover feasible fleet allocations when greedy assignment fails | Worst-case exponential search; bounded search may be inconclusive |
| Inter-vehicle swap / relocation | Improve fleet routes while respecting constraints | Depends on candidate neighborhoods and evaluation cost |

The inspected backend uses exact verification for up to 15 destinations and advanced heuristics beyond that threshold. Exact optimality refers to the supplied cost matrix and modeled objective, not every possible road or future traffic condition. The test suite also checks open routes, asymmetric costs and preservation of requested stops.

### Result interpretation

```text
Distance savings (%) = 100 × (original distance − selected distance) / original distance
Objective savings (%) = 100 × (original cost − selected cost) / original cost
```

A zero baseline is handled without division by zero. Distance savings and time savings are separate: a faster route can be longer. Negative distance savings represent an increase, not an improvement. The UI displays durations in hours and minutes rather than very large decimal minute values. Road geometry is optional; a geometry failure does not have to invalidate a successful optimization.

## Fleet, dispatch and scheduling

```mermaid
flowchart LR
    A[Orders and vehicle capacities] --> B[Initial fleet allocation]
    B --> C{Allocation feasible?}
    C -->|No| D[Backtracking recovery]
    C -->|Yes| E[Optimize vehicle routes]
    D -->|Recovered| E
    D -->|Unresolved| U[Report unassigned orders / search limits]
    E --> F[Swap and relocation improvements]
    F --> G[Check capacities and stop preservation]
    G --> H[Review routes and dispatch]
    H --> I[Driver delivery workflow]
```

Fleet allocation is not merely a single traveling-salesperson problem: orders must be distributed across vehicles without exceeding their capacities. The engine can recover from some greedy allocation failures and improve vehicle routes through local moves. It distinguishes a proven infeasible capacity case from search-budget exhaustion.

Time-window scheduling considers vehicle shifts, customer deadlines, travel duration, waiting time, service duration, capacity and depot return. Unserviceable deliveries are reported explicitly rather than silently dropped. Replanning starts from the current location, excludes completed deliveries and can incorporate new ones.

## Authentication and security

```mermaid
sequenceDiagram
    actor U as User
    participant UI as Dashboard
    participant API as Express
    participant DB as MongoDB
    U->>UI: Register or sign in
    UI->>API: Submit credentials
    API->>DB: Store hash or retrieve account
    DB-->>API: Account record
    API->>API: Verify credentials and issue session
    API-->>UI: Authentication response / cookie
    UI->>API: Authenticated API request
    API->>API: Check session and applicable permissions
    API-->>UI: Authorized response or rejection
```

Implemented security mechanisms include password hashing with salts, JWT-based authentication, cookie parsing, role-based checks, CSRF middleware, Helmet, restricted CORS configuration, request-size limits and routing API rate limiting. The frontend API helper uses same-origin credentials and an `X-Requested-With` header. Automated tests cover password hashing and owner/driver authorization checks.

- Store private server credentials in environment variables; never commit `.env` files.
- Any `VITE_` value is included in the browser build. Use only a browser-authorized, appropriately restricted SDK key there.
- The reported Git audit found no tracked environment files or history entries for the checked environment paths. The limited credential-pattern scan found no matching tracked Google/MongoDB credentials; it is not an exhaustive secrets audit.
- Rotate any previously exposed credentials before public deployment. Zero reported dependency vulnerabilities is not a guarantee of application security.

## API overview

The following paths are router mount points or verified route endpoints from the backend source; nested CRUD methods are not presented as an exhaustive API contract.

| Method / base | Endpoint | Responsibility |
|---|---|---|
| GET | `/api/health` | Service health |
| POST | `/api/routes/optimize` | Optimize a personal route |
| POST | `/api/routes/alternatives` | Compare route alternatives |
| POST | `/api/locations/search/mappls` | Mappls address suggestions |
| POST | `/api/locations/search/resolve` | Resolve eLoc to road-snapped coordinates |
| Router | `/api/routes/replan` | Dynamic replanning |
| Router | `/api/fleet` | Fleet optimization |
| Router | `/api/fleet/time-windows` | Delivery scheduling |
| Router | `/api/auth` | Authentication |
| Router | `/api/plans` | Saved plans |
| Router | `/api/orders` | Orders |
| Router | `/api/vehicles` | Vehicles |
| Router | `/api/dispatch` | Dispatch management |
| Router | `/api/drivers` | Driver management |
| Router | `/api/deliveries` | Delivery workflows |

Example authenticated optimization request body (illustrative coordinates, not a measured route):

```json
{
  "locations": [
    { "name": "New Delhi", "lat": 28.6139, "lng": 77.2090 },
    { "name": "Agra", "lat": 27.1767, "lng": 78.0081 },
    { "name": "Jaipur", "lat": 26.9124, "lng": 75.7873 }
  ],
  "objective": "duration",
  "returnToDepot": false,
  "includeGeometry": true
}
```

The success response contains the selected route, ordered stops, original and selected distances, travel time in seconds, savings, algorithm metadata and optional geometry. Invalid requests, unavailable routing providers and geometry failures are handled separately.

## Technology stack and repository

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, React Router, CSS, Lucide, Recharts |
| API | Node.js, Express |
| Database | MongoDB Atlas, Mongoose |
| Mapping | Mappls Web SDK and REST services |
| Security | JWT, Helmet, cookie-parser, CORS, express-rate-limit |
| Testing | Node test runner, Supertest |

```text
RouteOptima-FullStack/
├── client/                React application and Vite build
│   ├── src/               Dashboards, maps, search, API helpers and CSS
│   ├── public/            Public assets
│   └── package.json
├── engine/                Optimization algorithms and route utilities
├── server/                Express API, routers and road-provider integration
├── tests/                 Automated unit and API tests
├── scripts/               Development and benchmarking utilities
├── .env.example           Server environment template
├── package.json
└── README.md
```

Google Maps and Leaflet runtime dependencies were removed during the Mappls migration. Legacy inactive CSS selectors may remain.

## Local setup

Prerequisites: a Node.js version compatible with the repository dependencies (Node 24 was used in local development), npm, a MongoDB connection and valid Mappls credentials.

```bash
git clone https://github.com/harshyadav003/RouteOptima-FullStack.git
cd RouteOptima-FullStack
npm ci
npm --prefix client ci
```

Create `.env` at the repository root:

```dotenv
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_server_secret
MAPPLS_API_KEY=your_server_authorized_mappls_key
```

Create `client/.env.local`:

```dotenv
VITE_MAPPLS_API_KEY=your_browser_authorized_mappls_key
```

Start two terminals from the repository root:

```bash
# Terminal 1 — backend
npm start
```

```bash
# Terminal 2 — frontend
npm --prefix client run dev
```

Open **http://localhost:5173**. Check **http://localhost:5000/api/health** for the API health response. Register a disposable demo user if the database has no test accounts. If MongoDB Atlas is unreachable, verify connectivity, DNS and the database network access configuration.

## Testing and validation

### Latest reported local results

| Validation | Result |
|---|---|
| Backend automated suite | **121 passed / 121 total** |
| Separate duration formatter assertions | **10 passed / 10 total** |
| Combined reported checks | **131 / 131 passed** |
| Frontend production build after dependency cleanup | Passed, 1.81 seconds |
| Backend production dependency audit | 0 reported vulnerabilities |
| Frontend production dependency audit | 0 reported vulnerabilities |
| Backend health endpoint | `status: ok` |

Results reported on December 15, 2026. These are local observations, not independently reproduced CI results. The 10 formatter checks were run separately and are not part of the 121-test backend suite.

```bash
npm test
npm --prefix client run build
npm audit --omit=dev
npm --prefix client audit --omit=dev
```

The root test command loads dotenv (`node -r dotenv/config --test`) so provider configuration is available. Keep test credentials private and use a dedicated test environment.

### What the tests validate

| Area | Representative coverage |
|---|---|
| Routing | Directed matrices, open/closed routes, stop ordering, invalid coordinates |
| Exact and heuristic solvers | Brute-force comparison on fixtures, baseline protection, lower-bound checks |
| Fleet | Capacity, stop preservation, infeasible allocations, swap and relocation |
| Scheduling | Deadlines, shifts, waiting time, service duration, depot return |
| Replanning | Completed stops excluded, new orders, current position |
| Authentication | Hashing, salt variation, invalid password, role restrictions |
| Provider handling | Unavailable routes, duplicate geometry, routing failure, geometry fallback |
| Duration formatting | 0, 30, 59, 60, 90, 120 minutes; long durations and invalid input |

### Example duration results

| Input | Display |
|---|---|
| 59 minutes | 59 min |
| 60 minutes | 1 hr |
| 90 minutes | 1 hr 30 min |
| 902.49 minutes | 15 hr 2 min |
| Invalid or missing input | N/A |

## Deployment and limitations

The frontend builds to `client/dist`. A production release needs a compatible Node/Express hosting configuration, MongoDB connectivity, secure environment variables, correct API routing and cookie/CORS configuration, and Mappls browser-domain authorization. The backend source supports `CLIENT_ORIGIN` for configuring allowed frontend origins; review the complete deployment configuration before publishing.

- Verify public login, saved plans, route requests, map rendering and browser console errors after deployment.
- Some Mappls Web SDK requests previously returned HTTP 401 and native dark map styles were unavailable. Dashboard dark mode is separate from base-map styling.
- Provider quotas and free usage are subject to provider terms; unlimited usage is not claimed.
- Estimated driving duration is not a live-traffic guarantee. Road-snapped search coordinates may differ from exact POI coordinates.
- Larger instances use heuristic optimization, not guaranteed global optimality.
- Mobile layout rules are implemented, but comprehensive cross-device testing remains pending.
- Do not publish a demo account with private data or elevated administrative privileges.

## Engineering highlights

This project demonstrates the separation of provider data, optimization logic and presentation; applying dynamic programming and heuristic search to directed graphs; handling real-world fleet constraints; preserving useful results during partial provider failures; and validating behavior through an automated test suite.

## Author

**Harsh Yadav** — Full-stack development and algorithmic optimization portfolio project.

[GitHub profile](https://github.com/harshyadav003) · [Project repository](https://github.com/harshyadav003/RouteOptima-FullStack)
