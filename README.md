# GatewayLab · Payment gateway sandbox and merchant portal

[![Java 21](https://img.shields.io/badge/Java-21-orange.svg)](https://www.oracle.com/java/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.x-brightgreen.svg)](https://spring.io/projects/spring-boot)
[![React](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.x-blue.svg)](https://www.typescriptlang.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-blue.svg)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-Cache%20%26%20Limiter-red.svg)](https://redis.io/)
[![Docker](https://img.shields.io/badge/Docker-Ready-blue.svg)](https://www.docker.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

> **💡 Why this project?**
> Built to understand how modern, production-grade payment gateways like Razorpay handle multi-rail payment routing, Redis-backed idempotency, partial refunds, settlement ledgers, PCI-inspired card tokenization, transactional outbox event publishing, and fault tolerance under network chaos.

---

## 📍 Table of Contents
- [App Showcase & UI](#-app-showcase--merchant-portal-ui)
- [Project Scale & Overview](#-project-scale--structure-overview)
- [Technology Stack](#️-technology-stack-breakdown)
- [Key Architecture Decisions](#-key-architecture-decisions)
- [Engineering Challenges & Solutions](#-engineering-challenges--solutions)
- [System Architecture & Diagrams](#️-system-architecture--diagrams)
- [Repository Directory Structure](#-repository-directory-structure)
- [Cloud Deployment & Environment Variables](#-cloud-deployment--environment-variables)
- [Key Technical Learnings](#-key-technical-learnings)
- [Testing Strategy](#-testing-strategy)
- [Quick Start & Local Execution](#-quick-start--local-execution)

---

## 📸 App Showcase & Merchant Portal UI

The public checkout runs a local sample. For the complete walkthrough, start the API and its dependencies, then create a merchant workspace.

1. Open **API keys** and generate a **Test** key.
2. In **Orders**, create a ₹2,400 order with a receipt such as `STUDIO-1042`. Open checkout from that receipt.
3. Choose **UPI** and **Immediate decline**. Submit, switch to **Standard authorization**, and try again. The simulated bank resolves a standard attempt asynchronously.
4. Open **View order** to compare the attempts. Open a captured payment and issue a ₹400 refund. In **Refunds**, follow the payment ID back to the original order.
5. Open **Operations** to inspect the signed webhook records. Run a settlement to see the gross amount, refunds, fees, GST, and net amount for eligible payments.

Card checkout also supports vault tokens. Save a test card during checkout to reuse its masked details on another order.

---

## 📊 Project Scale & Structure Overview

| Metric Category | Scope & Design |
| :--- | :--- |
| **Backend Endpoints** | Merchant authentication, API keys, orders, payments, refunds, vault tokens, settlements, and webhooks |
| **Backend Architecture** | 45+ Domain Entities & DTOs \| 15+ Core Services \| 5 Modular Packages |
| **Frontend UI** | Responsive merchant workspace \| Type-Safe Axios Client \| Tailwind CSS |
| **Idempotency Strategy** | In-Memory / Redis Lock checking `X-Idempotency-Key` headers |
| **Rate Limiting** | Fixed Window, Sliding Window, and Token Bucket limiters backed by Redis |
| **Data Protection** | AES-256-GCM Encryption for tokenized card storage |

---

## 🛠️ Technology Stack Breakdown

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Backend Core** | Java 21 / Spring Boot 3.x | Core REST API, Dependency Injection, JPA Auditing |
| **Database** | PostgreSQL 16 | Persistent storage for Orders, Payments, Refunds, and Audit Logs |
| **Cache & Limits** | Redis | Rate Limiting, Idempotency Key Store, API Key Caching |
| **Security** | Spring Security 6 + JWT + AES-256 | Role-Based Access Control, API Secret Hashing, Card Tokenization |
| **Frontend UI** | React 19 + TypeScript + Vite | Merchant dashboard, order register, and checkout simulator |
| **Styling** | Tailwind CSS 3.x | Modern responsive layout, dark-mode glassmorphism |
| **Build & Deploy** | Maven / Docker Compose | Containerized local stack for DB & Redis |

---

## 🧠 Key Architecture Decisions

- **Modular Monolith over Microservices**: Selected a modular monolith structure to minimize operational deployment overhead while preserving clean module boundaries (`common`, `merchant`, `payment`, `operations`, `vault`).
- **Redis over In-Memory Cache**: Used Redis for rate limiting and idempotency locks to enable stateless, horizontally scalable API instances.
- **Outbox Pattern over Synchronous Webhooks**: Decouples payment transaction commits from external network I/O, preventing merchant endpoint failures from blocking payment execution.
- **UUIDs over Sequential IDs**: Prevents enumeration attacks and eliminates ID collision risks across distributed database environments.
- **Deterministic State Machine over Enum Updates**: Enforces strict, legal state transitions with mandatory audit logging, preventing invalid status jumps and double-capture bugs.

---

## 💡 Engineering Challenges & Solutions

### 1. Preventing Duplicate Payments via Redis Idempotency
- **Problem**: Network retries or rapid double-clicks can cause duplicate payment processing on the backend.
- **Solution**: Implemented `RedisIdempotencyStore` and `IdempotencyFilter`. Incoming requests carrying `X-Idempotency-Key` lock the transaction context in Redis, returning cached responses for duplicate calls and raising `IdempotencyConflictException` for concurrent executions.

### 2. Reliable Webhook Delivery via Transactional Outbox Pattern
- **Problem**: Dispatching HTTP webhooks directly inside database transactions causes slow response times and risks lost events if the DB commits but network calls fail.
- **Solution**: Implemented the **Transactional Outbox Pattern** (`OutboxEvent` and `OutboxPublisherService`). Payment state changes write outbox events in the same DB transaction. An asynchronous worker polls the outbox, signs payloads with HMAC-SHA256, and dispatches webhooks with exponential backoff.

### 3. Preventing Double-Captures with Payment State Machine
- **Problem**: Invalid status transitions (e.g. attempting to capture an already refunded or failed payment) break ledger accounting.
- **Solution**: Designed a deterministic `PaymentStateMachine` enforcing valid transitions (`CREATED` ➔ `INITIATED` ➔ `PROCESSING` ➔ `CAPTURED` / `FAILED` / `REFUNDED` / `SETTLED`). Illegal jumps trigger `InvalidStateTransitionException` and write audit trails to `PaymentTransitionLog`.

### 4. PCI-Inspired Secure Card Vault Tokenization
- **Problem**: Storing raw credit card numbers in primary databases violates security standards.
- **Solution**: Built `VaultServiceImpl` using AES-256-GCM encryption. Raw card numbers are tokenized (`tok_card_...`), masked (`4111****1111`), and stored securely in `VaultCard`, ensuring application databases only deal with non-sensitive tokens.

### 5. Resilient Event Handling & Dead Letter Queue (DLQ)
- **Problem**: Merchant endpoints may be down or timing out, causing infinite retry loops.
- **Solution**: Configured an exponential backoff retry mechanism. Webhooks exceeding max retries are automatically routed to `DlqEvent` for manual inspection and replay via the Developer Portal.

---

## 🏗️ System Architecture & Diagrams

### 1. Component Architecture
```mermaid
graph TD
    Client[React Frontend / Merchant App] -->|HTTPS / REST| Gateway[Spring Security & API Gateway]
    Gateway -->|JWT / API Key| AuthFilter[Auth & Security Filter]
    AuthFilter -->|Check Limits| Redis[(Redis Cache & Fixed-Window Rate Limiter)]
    
    AuthFilter -->|Valid Request| Router[Payment Gateway Router]
    
    Router -->|Card Rail| CardAdapter[Card Payment Adapter]
    Router -->|UPI Rail| UPIAdapter[UPI Payment Adapter]
    Router -->|NetBanking Rail| NBAdapter[NetBanking Adapter]
    
    CardAdapter -->|Tokenize| Vault[AES-256 Card Vault Service]
    Vault --> DB[(PostgreSQL Database)]
    
    CardAdapter & UPIAdapter & NBAdapter -->|State Update| StateMachine[Payment State Machine]
    StateMachine -->|Log Transition| DB
    StateMachine -->|Outbox Pattern| Outbox[Outbox Event Store]
    
    Outbox -->|Async Dispatch| WebhookEngine[Webhook Dispatch Engine]
    WebhookEngine -->|Signed Payload| MerchantEndpoint[Merchant Webhook URL]
    WebhookEngine -->|Max Retries Exceeded| DLQ[Dead Letter Queue / DLQ Log]
```

### 2. Payment Execution Sequence Diagram
```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant UI as React Frontend
    participant API as Spring Boot API
    participant Router as Gateway Router
    participant Engine as Payment State Machine
    participant DB as PostgreSQL
    participant WH as Webhook Engine

    Customer->>UI: Select Payment Method (Card / UPI / NetBanking)
    UI->>API: POST /api/v1/payments/initiate (X-Idempotency-Key)
    API->>API: Verify Idempotency & Rate Limit (Redis)
    API->>Router: Route Request via Strategy Pattern
    Router->>Engine: Transition State: CREATED -> INITIATED
    Engine->>DB: Save Payment & Log Transition
    Router->>Engine: Process Bank Callback / Chaos Simulation
    Engine->>DB: Update State: INITIATED -> CAPTURED
    Engine->>DB: Persist Outbox Event
    API-->>UI: 200 OK (Payment Response)
    WH->>DB: Poll Outbox Event
    WH->>Customer: Dispatch Signed HMAC Webhook Event
```

---

## 📁 Repository Directory Structure

```text
razorpay-clone/
├── Backend/                               # Spring Boot REST API
│   ├── src/main/java/com/dev/razorpay/
│   │   ├── common/                        # Audit, Redis Cache, Rate Limiting, Idempotency
│   │   ├── merchant/                      # Auth, JWT, API Key Management, Merchant Entity
│   │   ├── payment/                       # Strategy Rails, State Machine, Adapters, Simulator
│   │   ├── operations/                    # Webhooks, Settlements, DLQ Event Management
│   │   └── vault/                         # Card Vault, AES-256 Encryption, Tokenization
│   ├── src/main/resources/
│   │   └── application.yaml               # Environment Configuration
│   ├── docker-compose.yml                 # PostgreSQL & Redis Stack
│   └── pom.xml                            # Dependencies
│
├── Frontend/                              # React 19 + Vite + Tailwind App
│   ├── src/
│   │   ├── components/                    # Checkout Modal, Refund Modal, Header, Sidebar
│   │   ├── pages/                         # Dashboard, Payments, API Keys, Webhooks, Operations
│   │   ├── services/                      # Axios API client & Vault Store
│   │   └── types/                         # DTO interfaces
│   ├── package.json
│   └── vite.config.ts
│
├── docs/images/                           # UI Screenshot Assets
└── README.md                              # Main Monorepo Documentation
```

---

## ☁️ Cloud Deployment & Environment Variables

### Recommended 100% Free Hosting Stack

| Component | Cloud Provider | Free Tier Specification |
| :--- | :--- | :--- |
| **PostgreSQL Database** | [Neon.tech](https://neon.tech) | 0.5 GB Free Serverless Postgres |
| **Redis Cache** | [Upstash.com](https://upstash.com) | Free Serverless Redis |
| **Spring Boot Backend** | [Render.com](https://render.com) | Free Web Service (Docker / Maven) |
| **React Frontend** | [Vercel.com](https://vercel.com) | Free Static Hosting |

### Backend Environment Variables (`Render.com`)

| Variable Key | Description | Example / Production Value |
| :--- | :--- | :--- |
| `DB_URL` | PostgreSQL JDBC URL | `jdbc:postgresql://ep-xxx.neon.tech/neondb?sslmode=require` |
| `DB_USER` | Database Username | `neondb_owner` |
| `DB_PASS` | Database Password | `YourNeonPassword123` |
| `REDIS_HOST` | Upstash Redis Hostname | `ep-xxx.upstash.io` |
| `REDIS_PORT` | Redis Port | `6379` |
| `REDIS_PASSWORD` | Upstash Redis Password | `YourUpstashPassword` |
| `JWT_SECRET_KEY` | JWT Signing Key (Base64) | `404E635266556A586E3272357538782F413F4428472B4B6250655368566D5971` |
| `VAULT_MASTER_KEY` | Card Vault Master Key (Base64) | `MDEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MDE=` |

### Frontend Environment Variables (`Vercel.com`)

| Variable Key | Description | Example / Production Value |
| :--- | :--- | :--- |
| `PUBLIC_API_BASE_URL` | Public live backend API URL (not a secret) | `https://razorpay-backend.onrender.com` |

---

## 🚀 Key Technical Learnings

- **Building Idempotent Financial APIs**: Designing thread-safe idempotency stores using Redis key locking to handle network retries gracefully.
- **Event-Driven Resilience**: Leveraging the Transactional Outbox pattern and Dead Letter Queues to guarantee event delivery without blocking client threads.
- **Card Security & Tokenization**: Implementing AES-256-GCM encryption workflows to tokenize sensitive payload fields before persistence.
- **Clean Architecture & Design Patterns**: Applying Strategy, Router, State Machine, and DDD patterns to maintain low coupling across payment modules.

---

## 🧪 Testing Strategy

The backend includes isolated unit and integration test coverage:
- **Unit Tests (`JUnit 5` + `Mockito`)**:
  - `PaymentStateMachineTest`: Validates valid vs illegal state transitions (`CREATED` ➔ `CAPTURED`, rejecting `FAILED` ➔ `CAPTURED`).
  - `RefundServiceImplTest`: Validates partial refund calculations and asserts `BusinessRuleViolationException` when refund amount exceeds captured payment.
  - `RazorpayApplicationTests`: Verifies Spring Boot application context startup.
  
---

## ⚡ Quick Start & Local Execution

Run each block from the repository root in a separate terminal.

### 1. Start Infrastructure (PostgreSQL & Redis)
```bash
cd Backend
docker compose up -d
```

### 2. Launch Backend API
```bash
cd Backend
./mvnw spring-boot:run
```
> Server runs on `http://localhost:8080`

### 3. Launch Frontend Portal
```bash
cd Frontend
npm install
npm run dev
```
> Web Portal runs on `http://localhost:3000`

---

## 📜 License
This project is open-source under the **MIT License**.
