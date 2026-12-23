<div align="center">

# ✦ 𝑹𝑰𝑪𝑶𝒁 𝑰𝑵𝑵𝑶𝑽𝑨𝑻𝑰𝑶𝑵 — 𝑰𝑵𝑫𝑼𝑺𝑻𝑹𝒀 𝑰𝑵𝑻𝑬𝑹𝑵𝑺𝑯𝑰𝑷 🚀

My First Industry-Level Software Development Project

💻 Full-Stack Development • MERN Stack • AI/ML Integration • RAG & LLMs

⚙️ Real-World Problem Solving • System Design • API Development • Database Architecture

🧠 AI-Assisted Engineering • Testing & Debugging • Production Deployment

🌱 Learning | Building | Innovating | Growing

A journey from academic knowledge to professional software engineering.

# BidQuiver (AI Tender & Bid Management Copilot)

**From Tender Discovery to Winning Proposals — an AI-powered tender intelligence, compliance verification, risk analysis, and evidence-grounded bid generation platform.**

[![Live App](https://img.shields.io/badge/Live_App-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://www.bidquiver.cv/)
[![Backend API](https://img.shields.io/badge/API-Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://tender-copilot-api-21uz.onrender.com/api/health)
[![AI Service](https://img.shields.io/badge/AI_Service-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://tender-copilot-ai.onrender.com/health)
[![MongoDB](https://img.shields.io/badge/Database-MongoDB_Atlas-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white)](#)
[![Docker](https://img.shields.io/badge/Containerized-Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)](#)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue?style=for-the-badge)](#)

</div>

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Tech Stack](#tech-stack)
3. [System Architecture & Security Boundary](#system-architecture--security-boundary)
4. [Core Platform Capabilities](#core-platform-capabilities)
   - [Document Intelligence Pipeline](#1-document-intelligence-pipeline)
   - [Hybrid RAG & Streaming AI Chat](#2-hybrid-rag--streaming-ai-chat)
   - [Automated Risk Assessment Engine](#3-automated-risk-assessment-engine)
   - [Compliance Matrix & Gap Analysis](#4-compliance-matrix--gap-analysis)
   - [Evidence-Grounded Bid Generation](#5-evidence-grounded-bid-generation)
   - [Role-Based Auth & Admin Console](#6-role-based-auth--admin-console)
5. [Repository Structure](#repository-structure)
6. [API Reference Overview](#api-reference-overview)
7. [Environment Variables Reference](#environment-variables-reference)
8. [Local Development Setup](#local-development-setup)
9. [Production Cloud Deployment (Vercel + Render + Atlas)](#production-cloud-deployment-vercel--render--atlas)
10. [Internship Journey & Engineering Takeaways](#internship-journey--engineering-takeaways)

---

## Executive Summary

**AI Tender & Bid Management Copilot** is my **first industry-level software engineering project**, designed, architected, and deployed during my internship at **RICOZ INNOVATION**.

In enterprise procurement and government contracting, bid teams routinely spend days manually reading 100+ page Request for Proposal (RFP) documents, cross-checking eligibility criteria, identifying hidden contractual penalties, and drafting compliant proposals. This platform automates that workflow end-to-end:

- **Ingests** multi-format tender documents (`PDF`, `DOCX`) with page-level text, section, table, and requirement extraction.
- **Indexes** document chunks into **ChromaDB** using local ONNX embeddings (`all-MiniLM-L6-v2`) or OpenAI embeddings for fast hybrid retrieval.
- **Answers** complex tender questions in real time via **Server-Sent Events (SSE)** with verifiable page-number citations.
- **Evaluates** contractual, financial, timeline, and technical risks using deterministic detectors + grounded LLM enrichment.
- **Verifies** compliance against the bidder's **Company Knowledge** profile (`compliant`, `partial`, `non-compliant`).
- **Generates** multi-section, evidence-grounded bid drafts with inline editing, version history, and PDF export.

---

## Tech Stack

### Frontend (`client/`)
![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite_7-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Redux Toolkit](https://img.shields.io/badge/Redux_Toolkit-593D88?style=for-the-badge&logo=redux&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_3-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router_7-CA4245?style=for-the-badge&logo=react-router&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-5A29E4?style=for-the-badge&logo=axios&logoColor=white)
![Lucide Icons](https://img.shields.io/badge/Lucide_Icons-F56565?style=for-the-badge&logo=lucide&logoColor=white)

### Backend API (`server/`)
![Node.js](https://img.shields.io/badge/Node.js_20-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white)
![Mongoose](https://img.shields.io/badge/Mongoose_9-880000?style=for-the-badge&logo=mongoose&logoColor=white)
![Helmet](https://img.shields.io/badge/Helmet_Security-000000?style=for-the-badge&logo=helmet&logoColor=white)
![PDFKit](https://img.shields.io/badge/PDFKit-E34F26?style=for-the-badge&logo=adobeacrobatreader&logoColor=white)

### AI Microservice (`ai-service/`)
![Python](https://img.shields.io/badge/Python_3.11-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Pydantic](https://img.shields.io/badge/Pydantic_v2-E92063?style=for-the-badge&logo=pydantic&logoColor=white)
![PyMuPDF](https://img.shields.io/badge/PyMuPDF-3776AB?style=for-the-badge&logo=python&logoColor=white)
![ChromaDB](https://img.shields.io/badge/ChromaDB-FF6F00?style=for-the-badge&logo=databricks&logoColor=white)
![LangChain](https://img.shields.io/badge/LangChain-1C3C3C?style=for-the-badge&logo=langchain&logoColor=white)
![Groq](https://img.shields.io/badge/Groq_LLM-F55036?style=for-the-badge&logo=lightning&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI_Compatible-412991?style=for-the-badge&logo=openai&logoColor=white)

### Infrastructure & Cloud
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)
![Render](https://img.shields.io/badge/Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)

---

## System Architecture & Security Boundary

```mermaid
flowchart TB
    subgraph ClientTier ["Frontend Tier (Vercel)"]
        SPA["React 19 + Vite SPA<br/>Redux Toolkit + Tailwind CSS"]
    end

    subgraph ApiTier ["API Gateway & Business Tier (Render)"]
        API["Node.js + Express 5 API<br/>Auth, Rate Limiting, Owner Scoping"]
        FS["Document Storage<br/>(/app/storage/documents)"]
        DB[("MongoDB Atlas<br/>Users, Tenders, Pages, Versions")]
    end

    subgraph AiTier ["AI Microservice Tier (Render)"]
        FAST["Python 3.11 + FastAPI<br/>Parser, RAG, Risk, Compliance, Bid"]
        VDB[("ChromaDB<br/>Vector Index (/app/chroma_db)")]
        LLM["Groq / OpenAI LLM API"]
    end

    SPA -->|"HTTPS + Bearer Token (REST & SSE)"| API
    API -->|"Mongoose ODM"| DB
    API -->|"Multer Stream"| FS
    API -->|"Internal / HTTPS + x-internal-api-key"| FAST
    FAST -->|"ONNX / OpenAI / Hash Embeddings"| VDB
    FAST -->|"Grounded Prompts"| LLM
```

### Architectural Principles
1. **Strict Service Isolation**: The browser **never** communicates directly with the Python AI service. All requests pass through the Node.js API, which enforces authentication, rate limits, and owner-scoped access.
2. **Owner-Scoped Vector Retrieval**: Every ChromaDB record stores `owner`, `tenderId`, `documentId`, `pageNumber`, and `sectionType` metadata so retrieval is strictly isolated per user/tender.
3. **Graceful Degradation**:
   - Deterministic rule engines for **Risk** and **Compliance** run first, so core assessments succeed even if an external LLM is rate-limited.
   - **Bid Generation** validates LLM-polished sections against source evidence; rejected outputs fall back to deterministic grounded text.

---

## Core Platform Capabilities

### 1. Document Intelligence Pipeline
- Supports **PDF** (`PyMuPDF`) and **DOCX** (`python-docx`) uploads up to configurable size/file limits (`UPLOAD_MAX_MB`, `UPLOAD_MAX_FILES`).
- Extracts:
  - **Page-level text** with character/word counts and scanned-page detection.
  - **Structured sections** (`executive_summary`, `scope_of_work`, `eligibility_criteria`, `technical_specifications`, `financial_requirements`, `submission_requirements`, `important_deadlines`, `terms_and_conditions`, `penalty_clauses`, `payment_terms`, `warranty_requirements`, `evaluation_criteria`, `annexes`).
  - **Tables** and **Requirements** with mandatory/optional classification.
- Optional **OCR** support (`OCR_ENABLED=true`) when Tesseract is available.

### 2. Hybrid RAG & Streaming AI Chat
- Splits extracted pages into overlapping chunks (`CHUNK_SIZE=1000`, `CHUNK_OVERLAP=150`).
- Supports three embedding providers:
  - `local`: Chroma's bundled `all-MiniLM-L6-v2` ONNX model (zero API key required).
  - `openai`: OpenAI-compatible embeddings API.
  - `hash`: Deterministic lexical hashed embeddings (offline/low-memory fallback).
- Combines vector similarity with lexical candidate scoring (`RAG_HYBRID=true`) and streams answers to the browser over **SSE** (`/api/chat/conversations/:id/messages/stream`) with clickable page citations.

### 3. Automated Risk Assessment Engine
- Scans tender clauses across financial, legal, delivery, timeline, and technical categories.
- Flags short submission windows (`RISK_SHORT_SUBMISSION_DAYS=21`), uncapped liabilities, penalty clauses, and missing topics.
- Retains versioned assessment snapshots (`RISK_MAX_VERSIONS=20`) and supports PDF report export.

### 4. Compliance Matrix & Gap Analysis
- Evaluates every extracted tender requirement against the bidder's **Company Knowledge** profile and capability documents.
- Classifies each requirement (`compliant`, `partial`, `non-compliant`, `needs_review`) with exact clause quotes and evidence links.

### 5. Evidence-Grounded Bid Generation
- Generates structured multi-section bid proposals grounded in tender requirements, compliance findings, and company knowledge.
- Supports section-by-section editing, approval-gated workflows, version history (`BID_MAX_VERSIONS=20`), and PDF export via `PDFKit`.

### 6. Role-Based Auth & Admin Console
- Local email/password authentication using Node's `crypto.scrypt` password hashing and HMAC-signed session tokens (`AUTH_SESSION_SECRET`).
- Provision the first trusted administrator by assigning the stored role after independently verifying account ownership. `ADMIN_EMAILS` reserves addresses against registration. Only development test identities use it for automatic promotion.
- Dedicated `/admin` console for user management and system activity auditing.

---

## Repository Structure

```text
AI Tender & Bid Management Copilot/
├── client/                         # React 19 + Vite + Tailwind CSS SPA
│   ├── public/
│   │   └── favicon.svg             # Custom Tender Copilot favicon
│   ├── src/
│   │   ├── components/             # UI primitives, marketing, bid, risk, compliance, chat
│   │   │   └── BrandMark.jsx       # Shared Tender Copilot logo mark
│   │   ├── features/               # Redux slices & AuthProvider
│   │   ├── hooks/                  # useApi, useAuth, etc.
│   │   ├── layouts/                # MarketingLayout, AuthLayout, AppShell
│   │   ├── pages/                  # Dashboard, Tenders, Chat, CompanyKnowledge, Admin
│   │   ├── routes/                 # Route definitions & auth guards
│   │   └── services/               # Axios client (api.js) & SSE chat-stream.js
│   ├── .env.example
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vercel.json                 # Vercel SPA rewrite rules
│   └── vite.config.js
│
├── server/                         # Node.js + Express 5 API
│   ├── src/
│   │   ├── config/                 # env.js, db.js
│   │   ├── middleware/             # auth, rate-limit, require-db, upload
│   │   ├── models/                 # Mongoose schemas (User, Tender, Document, Risk, Bid, etc.)
│   │   ├── routes/                 # REST & SSE route handlers
│   │   ├── services/               # Business logic, storage, AI service HTTP clients
│   │   ├── utils/                  # http-error, async-handler
│   │   ├── app.js                  # Express app, Helmet, CORS, routes
│   │   └── index.js                # Server bootstrap & graceful shutdown
│   ├── test/                       # API integration test suites (phase4 - phase9)
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
│
├── ai-service/                     # Python 3.11 + FastAPI AI Microservice
│   ├── app/
│   │   ├── routes/                 # documents, rag, risk, compliance, bid
│   │   ├── config.py               # Environment configuration
│   │   └── ocr.py                  # Optional Tesseract OCR integration
│   ├── rag/                        # chunking, embeddings, indexing, retrieval, vector_store, llm
│   ├── risk/                       # detectors, engine, report, risk_llm, scoring, taxonomy
│   ├── compliance/                 # classifier, engine, evaluator, report, scoring, taxonomy
│   ├── bid/                        # section generator & grounding
│   ├── tests/                      # Pytest suites for extraction, RAG, risk, compliance, bid
│   ├── .env.example
│   ├── Dockerfile
│   ├── main.py                     # FastAPI app & /health endpoint
│   └── requirements.txt
│
├── docker-compose.yml              # Local orchestration (mongo, ai-service, server)
├── docker.env.example              # Root Docker Compose env template
├── render.yaml                     # Render Blueprint for server & ai-service
└── README.md
```

---

## API Reference Overview

All browser requests target `/api/*` on the Node.js server:

| Domain | Base Path | Key Capabilities |
| :--- | :--- | :--- |
| **Health** | `/api/health` | Reports API status, MongoDB connection, and AI service reachability |
| **Auth** | `/api/auth` | Register, login, logout, and `/me` session hydration |
| **Tenders** | `/api/tenders` | CRUD for tenders, counts, and tender-level summaries |
| **Documents** | `/api/documents` | Multipart upload, extraction status, pages, sections, requirements |
| **AI Chat (RAG)** | `/api/chat` | Conversations, semantic search, and SSE streaming answers |
| **Risk** | `/api/risk-assessments`, `/api/risks` | Run risk assessment, list versions, update findings, export PDF |
| **Compliance** | `/api/compliance-assessments` | Run compliance evaluation against company profile, export PDF |
| **Company Knowledge** | `/api/company-profiles` | Manage company profiles and capability documents |
| **Bid Generation** | `/api/bid-generations`, `/api/bid-sections` | Generate bid drafts, edit sections, approve, export PDF |
| **Dashboard & Admin** | `/api/dashboard`, `/api/admin` | Workspace analytics, user management, and activity logs |

---

## Environment Variables Reference

### Frontend (`client/`)
| Variable | Description | Example |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Backend API base URL (unset locally for Vite proxy) | `https://tender-copilot-api-21uz.onrender.com/api` |
| `VITE_APP_NAME` | Application display name | `AI Tender & Bid Management Copilot` |

### Backend API (`server/`)
| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `NODE_ENV` | Runtime environment | `production` |
| `PORT` | HTTP listening port | `5000` (Render sets dynamically) |
| `CLIENT_URL` | Allowed CORS origin(s), comma-separated | `https://www.bidquiver.cv/` |
| `MONGODB_URI` | MongoDB / Atlas connection string | `mongodb+srv://...` |
| `AI_SERVICE_URL` | Internal or HTTPS URL of FastAPI service | `https://tender-copilot-ai.onrender.com` |
| `AI_SERVICE_API_KEY` | Optional shared secret (`x-internal-api-key`) | `""` |
| `AUTH_SESSION_SECRET` | Secret for signing session tokens | `<long-random-string>` |
| `ADMIN_EMAILS` | Reserved administrator emails | `admin@example.test` |
| `STORAGE_PROVIDER` | Document storage backend | `local` |
| `STORAGE_LOCAL_DIR` | Directory for uploaded files | `/app/storage/documents` |

### AI Service (`ai-service/`)
| Variable | Description | Default / Example |
| :--- | :--- | :--- |
| `LLM_PROVIDER` | Active LLM provider (`groq` or `openai`) | `groq` |
| `GROQ_API_KEY` | Groq API key | `gsk_...` |
| `GROQ_MODEL` | Groq chat completion model | `llama-3.3-70b-versatile` |
| `EMBEDDING_PROVIDER` | Embedding backend (`local`, `openai`, `hash`) | `local` |
| `CHROMA_PERSIST_DIR` | ChromaDB persistence directory | `/app/chroma_db` |
| `OCR_ENABLED` | Enable Tesseract OCR for scanned PDFs | `false` |

---

## Local Development Setup

For the Android project, build commands, signing configuration and device test checklist, see [ANDROID.md](ANDROID.md).

### Option 1: Docker Compose (Recommended)
1. Copy `docker.env.example` to `.env` in the project root and set `GROQ_API_KEY` and `AUTH_SESSION_SECRET`.
2. Start MongoDB, `ai-service`, and `server`:
   ```bash
   docker compose up --build
   ```
3. Start the Vite frontend in a separate terminal:
   ```bash
   cd client
   npm install
   npm run dev
   ```
4. Open `http://localhost:5173`.

### Option 2: Manual Multi-Terminal Setup
1. **AI Service**:
   ```bash
   cd ai-service
   python -m venv .venv
   # Activate venv, then:
   pip install -r requirements.txt
   uvicorn main:app --reload --port 8000
   ```
2. **Backend Server**:
   ```bash
   cd server
   npm install
   npm run dev
   ```
3. **Frontend Client**:
   ```bash
   cd client
   npm install
   npm run dev
   ```

---

## Production Cloud Deployment (Vercel + Render + Atlas)

This project is deployed across three cloud platforms:

1. **Database — MongoDB Atlas**
   - Provisioned an M0 cluster with database user credentials and network access (`0.0.0.0/0`) for Render.
2. **AI Service — Render (`tender-copilot-ai`)**
   - Deployed from `./ai-service/Dockerfile` listening dynamically on `$PORT`.
3. **Backend API — Render (`tender-copilot-api`)**
   - Deployed from `./server/Dockerfile`, connected to MongoDB Atlas (`MONGODB_URI`), `tender-copilot-ai` (`AI_SERVICE_URL`), and Vercel (`CLIENT_URL`).
4. **Frontend — Vercel (`client/`)**
   - Deployed with Root Directory `client`, `npm run build` → `dist`, SPA rewrites via `client/vercel.json`, and `VITE_API_BASE_URL` pointing to the Render API.

---

## Internship Journey & Engineering Takeaways

Building **AI Tender & Bid Management Copilot** at **RICOZ INNOVATION** was my first experience taking an industry-level, multi-service AI product from architecture to live cloud deployment. Key engineering milestones included:

- Designing a **clean security boundary** between a React SPA, a Node.js API gateway, and a Python FastAPI AI microservice.
- Implementing **hybrid RAG** (vector + lexical search) with strict owner/document isolation and real-time SSE streaming.
- Handling **production deployment realities**: dynamic container `$PORT` binding, multi-origin CORS normalization, SPA route rewrites, cold-start timeouts, and memory-aware embedding strategies.

---

<div align="center">

**Built with dedication during my Software Engineering Internship at RICOZ INNOVATION**

</div>
