# Tender Copilot | A UI/UX guide in 8 steps

[Open the app](https://tender-copilot-woad.vercel.app) · [View the code](https://github.com/sangamsingh18/tender-copilot/tree/adc46f3) · [Setup and API guide](https://github.com/sangamsingh18/tender-copilot/blob/adc46f3/README.md)

## 1. Understand the problem

A **tender** is a buyer's request for work. A **bid** is a company's proposal explaining how it will do the work, what it will charge and why it qualifies.

Imagine a buyer asks for a valid ISO 27001 certificate. The team needs to find the exact rule in a long document, check the company's records and include proof in the proposal. Missing one detail could put the bid at risk.

Tender Copilot helps the team find those rules, check evidence, spot risks and draft a bid. People review and approve the final version.

## 2. Start on the dashboard

After login, **Overview** shows active tenders, bids in progress and pending reviews. Open **Tenders** to continue an existing tender or create one. **My bids** shows proposals across tenders.

**Design goal** — A new user should know where to start. A returning user should see what needs attention. *Screen khulte hi next step clear hona chahiye.*

## 3. Create a tender, then upload files

In **New tender**, enter a title. You can also add the buyer, reference number, deadline and estimated value. Saving opens the **Documents** tab. Upload up to 5 PDF or DOCX files at a time, up to 25 MB each.

**Design suggestion** — Tell users upfront that files come next. Show a status for each file so they can tell when the upload finishes and when the text is ready. If processing fails, explain what happened and offer a retry.

## 4. Make the tender easy to explore

**Tender Details** is the main workspace. Its seven tabs answer different questions.

| Tab | What the user wants to know |
| --- | --- |
| Overview | Who is the buyer and when is the bid due? |
| Documents | Which files are ready to read? |
| Requirements | What does the buyer ask for? |
| Compliance | Which conditions can we prove we meet? |
| Risk analysis | Which terms could cause problems? |
| AI search | Where does the document mention a specific rule? |
| Generated bid | Where can I edit and review the proposal? |

**Design suggestion** — Keep the tender title and deadline visible as users switch tabs. On mobile, make it easy to find all seven tabs.

## 5. Match each requirement with company evidence

**Company knowledge** stores the company's profile, past projects, certificates and supporting files. **Compliance** compares that information with the buyer's requirements.

| Status | Meaning |
| --- | --- |
| Compliant | The evidence shows we meet the requirement. |
| Partially compliant | We meet part of it. |
| Non-compliant | The available information shows we do not meet it. |
| Not verifiable | There is too little evidence to decide. |

**Design suggestion** — For the ISO example, show the rule, certificate, expiry date and result together. If the certificate is missing, help the user add proof. *Proof nahi mila aur requirement fail hui, dono alag baatein hain.* Use text labels alongside colors.

## 6. Help users check AI answers

In **Risk analysis**, review terms that could affect the bid. In chat, ask “What is the penalty for late delivery?” Open the cited document and page to check the original clause.

**Design suggestion** — Put the source close to the answer. Make it clear when the AI cannot find enough information. Users should be able to check a claim without losing their place.

## 7. Turn the draft into a reviewed bid

Open **Generated bid** to create a draft. Edit the sections, check the numbers and send it for review. An authorized reviewer can approve the bid. Approval locks the sections in that version. Exporting a file and submitting it to the buyer are separate steps.

**Design suggestion** — Show the current status near the main action. Before approval, explain what will be locked. After export, make it clear that the user still needs to submit the bid.

## 8. Find the right files and start designing

The React interface sends requests through Axios to the Node.js and Express backend. The backend stores records in MongoDB and calls the Python FastAPI service for document analysis. For chat, the system uses ChromaDB to find relevant passages before the AI answers. This is called retrieval-augmented generation (RAG).

The frontend uses Vite to run and build the app, React Router for navigation, Redux Toolkit for shared data, Tailwind CSS for styling and Lucide for icons.

Most design work starts in [client/src](https://github.com/sangamsingh18/tender-copilot/tree/adc46f3/client/src). Paths below start there unless marked as project root.

| What you want to change | Where to look |
| --- | --- |
| Routes and navigation | `App.jsx`, `config/nav.js`, `layouts/DashboardLayout.jsx`, `components/shell/` |
| Colors, themes and reusable controls | `index.css`, `theme/ThemeProvider.jsx`, `components/ui/` |
| Landing page, login and dashboard | `pages/marketing/`, `pages/LoginPage.jsx`, `pages/DashboardPage.jsx` |
| New tender form and seven tabs | `pages/UploadTenderPage.jsx`, `pages/TenderDetailsPage.jsx` |
| File upload, extracted text and requirements | `components/document/DocumentUploader.jsx`, `components/document/ExtractedTextViewer.jsx`, `components/document/TenderRequirementsPanel.jsx` |
| Company records, compliance and risk | `pages/CompanyKnowledgePage.jsx`, `components/compliance/`, `components/risk/` |
| Chat, sources and API calls | `pages/ChatPage.jsx`, `services/chat-stream.js`, `services/api.js` |
| Proposal editor and pricing | `components/bid/BidWorkspace.jsx`, `components/bid/BidSectionEditor.jsx`, `components/bid/BidFinancialBuilder.jsx` |
| Backend and AI services (project root) | `server/src/app.js`, `server/src/routes/`, `ai-service/main.py`, `ai-service/app/routes/` |

**Suggested first design task** — Build a clickable desktop and mobile prototype for one sample tender. Start with **New tender → Documents → Compliance → Generated bid**. Reuse the existing buttons, tabs and badges. Ask a teammate to retry a failed upload, identify a missing certificate and explain whether the bid is ready to submit.
