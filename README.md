# RouteOptima

An intelligent full-stack route optimization platform for individuals,
travellers, businesses, and delivery operators.

## Overview

RouteOptima combines road-network routing, optimization algorithms,
fleet management, and delivery workflows in a unified platform.

## Features

### Personal Workspace
- Multi-stop route planning
- Distance and travel-time optimization
- One-way and round-trip journeys
- Address search and interactive maps
- Save and reuse route plans

### Business Workspace
- Business analytics dashboard
- Order and vehicle management
- Driver account management
- Capacity-constrained fleet optimization
- Dispatch planning and confirmation
- Delivery tracking

### Driver Workspace
- Assigned delivery management
- Delivery status updates
- Dynamic route replanning
- Automatic vehicle release after completion

## Optimization Algorithms

- Nearest Neighbor
- 2-opt Local Search
- Held-Karp Dynamic Programming
- Multi-start Heuristic Optimization
- Capacitated Vehicle Routing
- Time-window Scheduling
- Dynamic Route Replanning

Exact optimization is available for supported smaller route instances.
Larger instances use heuristic optimization.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, React Router |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose |
| Authentication | JWT, scrypt |
| Maps | Leaflet, OpenStreetMap |
| Road Routing | OSRM |
| Geocoding | Photon |
| Analytics | Recharts |
| Testing | Node.js Test Runner, Supertest |

## Architecture

React Frontend
    |
Express REST API
    |
Routing Engine / Business Services
    |
MongoDB / External Road Routing Services

## Security

- Role-based access control
- Password hashing
- JWT expiration and validation
- Account-specific data isolation
- Authentication rate limiting
- Request size validation
- Transactional dispatch confirmation

## Testing

212 automated checks passed across nine test suites:

| Suite | Checks |
|---|---:|
| Routing algorithms and APIs | 121 |
| Business management | 14 |
| Dispatch | 12 |
| Driver management | 10 |
| Delivery lifecycle | 14 |
| Saved routes | 10 |
| Transactions | 10 |
| Authentication | 8 |
| Account separation | 13 |

These results reflect the verified development test runs.

## Performance

Route-level lazy loading reduced the initial JavaScript entry bundle
from 881.42 kB to 278.61 kB, approximately 68.4%.

## Local Installation

Prerequisites:
- Node.js
- npm
- MongoDB with transaction support

Install dependencies:

    npm install
    npm --prefix client install

Configure environment variables using .env.example.

Start backend:

    npm start

Start frontend in another terminal:

    npm --prefix client run dev

Frontend: http://localhost:5173
Backend: http://localhost:5000

## Run Core Tests

    npm test

## Production Build

    npm --prefix client run build

## Current Limitations

- Travel times are estimates without live traffic integration.
- Public routing and geocoding services have availability limitations.
- Large optimization problems use heuristics.
- Dispatch map lines represent stop sequence rather than road geometry.
- Driver replanning is advisory and does not modify the original dispatch.
- Production deployment requires additional security hardening.
- Session tokens are stored in sessionStorage in the development version.

## Project Status

Functional full-stack development project with verified routing,
authentication, business management, and delivery lifecycle workflows.

