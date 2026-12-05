<div align="center">

# AI Tender & Bid Management Copilot

**An enterprise-grade, AI-powered tender intelligence, compliance verification, risk analysis, and evidence-grounded bid generation platform.**

Built during my Software Engineering Internship at **RICOZ INNOVATION**

[![Live Demo](https://img.shields.io/badge/Live_App-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://tender-copilot-woad.vercel.app)
[![Backend API](https://img.shields.io/badge/API-Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)](https://tender-copilot-api-21uz.onrender.com/api/health)
[![AI Service](https://img.shields.io/badge/AI_Service-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://tender-copilot-ai.onrender.com/health)
[![License: ISC](https://img.shields.io/badge/License-ISC-blue?style=for-the-badge)](#)

</div>

---

## Overview

**AI Tender & Bid Management Copilot** streamlines the end-to-end B2B/government tender lifecycle. Instead of manually reading hundreds of pages of RFPs, teams can upload tender documents, extract structured requirements, assess contractual and delivery risks, verify compliance against their company profile, chat with documents using Retrieval-Augmented Generation (RAG) with page-level citations, and generate multi-section bid proposals grounded in verified evidence.

---

## Tech Stack

### Frontend
![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite_7-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Redux Toolkit](https://img.shields.io/badge/Redux_Toolkit-593D88?style=for-the-badge&logo=redux&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![React Router](https://img.shields.io/badge/React_Router-CA4245?style=for-the-badge&logo=react-router&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-5A29E4?style=for-the-badge&logo=axios&logoColor=white)

### Backend API
![Node.js](https://img.shields.io/badge/Node.js_20-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB_Atlas-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white)
![Mongoose](https://img.shields.io/badge/Mongoose-880000?style=for-the-badge&logo=mongoose&logoColor=white)

### AI Microservice & Vector Search
![Python](https://img.shields.io/badge/Python_3.11-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![ChromaDB](https://img.shields.io/badge/ChromaDB-FF6F00?style=for-the-badge&logo=databricks&logoColor=white)
![LangChain](https://img.shields.io/badge/LangChain-1C3C3C?style=for-the-badge&logo=langchain&logoColor=white)
![Groq](https://img.shields.io/badge/Groq_LLM-F55036?style=for-the-badge&logo=lightning&logoColor=white)

### DevOps & Deployment
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)
![Render](https://img.shields.io/badge/Render-46E3B7?style=for-the-badge&logo=render&logoColor=black)

---

## System Architecture

```mermaid
flowchart LR
    U[Browser / React SPA<br/>Vercel] -->|HTTPS + Bearer Token| API[Node.js + Express API<br/>Render]
    API -->|Mongoose ODM| DB[(MongoDB Atlas)]
    API -->|Local / Volume| FS[(Document Storage)]
    API -->|Internal / HTTPS + API Key| AI[Python FastAPI AI Service<br/>Render]
    AI -->|Vector Search| VDB[(ChromaDB)]
    AI -->|Chat Completions| LLM[Groq / OpenAI LLM]
```

- **Security Boundary**: The browser communicates **only** with the Node.js API. The Python AI service is never exposed directly to the frontend; every AI request is owner-scoped and validated by the Express API.

---

## Key Features

1. **Document Intelligence (`PyMuPDF` + `python-docx`)**
   - Multi-file PDF & DOCX upload with page-level text extraction, section classification, table extraction, and automatic requirement mining.
   - Optional OCR pipeline (`OCR_ENABLED`) for scanned documents.
2. **RAG-Powered AI Tender Chat (SSE Streaming)**
   - Hybrid lexical + vector retrieval via ChromaDB (`all-MiniLM-L6-v2` ONNX embeddings) with exact page-number citations.
   - Real-time Server-Sent Events (SSE) streaming responses.
3. **Automated Risk Assessment**
   - Rule-based + LLM-enriched risk detection across contractual, financial, timeline, and technical categories with versioned history.
4. **Compliance Matrix & Gap Analysis**
   - Evaluates extracted tender requirements against the bidder's **Company Knowledge** profile (`compliant`, `partial`, `non-compliant`) with quoted evidence.
5. **Evidence-Grounded Bid Generation**
   - Generates multi-section bid proposals grounded in tender requirements, compliance status, and company capabilities, with section-level editing, version snapshots, and PDF export.
6. **Role-Based Access & Admin Console**
   - Local scrypt-hashed authentication, session tokens, owner-scoped resources, rate limiting, and an `/admin` dashboard for user and activity oversight.

---

## Repository Structure

```text
.
├── client/                 # React 19 + Vite + Tailwind CSS frontend
│   ├── public/favicon.svg  # Custom Tender Copilot favicon
│   ├── src/                # Pages, Redux store, components, API client
│   └── vercel.json         # Vercel SPA rewrite configuration
├── server/                 # Node.js + Express 5 REST & SSE API
│   ├── src/
│   │   ├── config/         # Environment & MongoDB connection
│   │   ├── middleware/     # Auth, rate-limiting, DB guards
│   │   ├── models/         # Mongoose schemas
│   │   ├── routes/         # REST & SSE endpoints
│   │   └── services/       # Business logic & AI service clients
│   └── Dockerfile
├── ai-service/             # Python 3.11 + FastAPI AI microservice
│   ├── app/                # FastAPI routes & config
│   ├── rag/                # Chunking, embeddings, ChromaDB, LLM
│   ├── risk/               # Risk detectors & scoring engine
│   ├── compliance/         # Compliance classifier & evaluator
│   ├── bid/                # Grounded bid section generator
│   └── Dockerfile
├── docker-compose.yml      # Local multi-container orchestration
└── render.yaml             # Render Blueprint for server & ai-service
```

---

## Quick Start (Local Development)

### Option 1: Docker Compose (Recommended)
1. Copy `docker.env.example` to `.env` in the root directory and add your `GROQ_API_KEY`.
2. Start MongoDB, the AI service, and the Node API:
   ```bash
   docker compose up --build
   ```
3. Start the frontend:
   ```bash
   cd client
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

### Option 2: Manual Setup
- **AI Service**:
  ```bash
  cd ai-service
  pip install -r requirements.txt
  uvicorn main:app --reload --port 8000
  ```
- **Backend Server**:
  ```bash
  cd server
  npm install
  npm run dev
  ```
- **Frontend Client**:
  ```bash
  cd client
  npm install
  npm run dev
  ```

---

## Production Deployment

- **Frontend (`client/`)**: Deployed on **Vercel** with `VITE_API_BASE_URL` pointing to the Render API (`/api`).
- **Backend (`server/`) & AI Service (`ai-service/`)**: Deployed as Docker Web Services on **Render** (`render.yaml` Blueprint or manual Docker services).
- **Database**: Hosted on **MongoDB Atlas**.

---

## Internship Acknowledgment

This project was designed, built, and deployed as my first internship project at **RICOZ INNOVATION**, covering full-stack architecture, AI/RAG pipelines, containerization, and cloud deployment.

---

<div align="center">
  Built with ❤️ during Internship at <strong>RICOZ INNOVATION</strong>
</div>
