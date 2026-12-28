# Tender Insight Hub

TenderIQ — Complete Frontend + Product Development Prompt

1. Project Overview

I am developing a college mini project called TenderIQ.

TenderIQ is an AI-Powered Tender Intelligence & Bid Decision Support Platform.

The purpose of the application is to help companies understand large and complicated government/business tender documents quickly.

A tender document can contain many pages of legal, technical, financial, eligibility, project, timeline and contractual information. TenderIQ should extract the important information and present it in a much smaller, understandable and business-focused format.

The system should also use AI to identify useful insights such as:

Tender summary

Important requirements

Eligibility requirements

Technical requirements

Financial information

Important dates

Important documents

Important clauses

Potential risks

Missing information

Bid preparation checklist

Business-relevant observations

Tender highlights

Overall tender understanding

The application should feel like a professional SaaS dashboard, not just a basic college CRUD application.

This is a college mini project, so prioritize:

Working functionality

Clean architecture

Professional UI

Easy demonstration

Good user experience

Clear AI-generated results

Easy future modification

Deployment readiness

I will make additional modifications later, so keep the code clean, modular and easy to understand.

2. IMPORTANT — EXISTING BACKEND

Do NOT rebuild the existing backend unnecessarily.

I already have a working FastAPI backend.

The existing backend is located separately and already contains the following functionality.

Existing technology

Python

FastAPI

SQLAlchemy

PostgreSQL

Alembic

Ollama

Qwen2.5:7b

PDF text extraction

REST APIs

Existing backend API

The backend currently provides:

Tenders

POST /tenders/

GET /tenders/

GET /tenders/{tender_id}

PUT /tenders/{tender_id}

DELETE /tenders/{tender_id}

Companies

GET /companies/

POST /companies/

GET /companies/{company_id}

PUT /companies/{company_id}

DELETE /companies/{company_id}

Tender Documents

GET /tenders/{tender_id}/documents

POST /tenders/{tender_id}/documents

GET /tenders/documents/{document_id}

DELETE /tenders/documents/{document_id}

AI Tender Analysis

POST /tenders/documents/{document_id}/analyze

The analysis endpoint already works with my local Ollama model.

The backend currently returns structured AI analysis containing information such as:

{
  "summary": "...",
  "key_requirements": [],
  "important_points": [],
  "risks": [],
  "missing_information": [],
  "bid_checklist": []
}


Use these existing APIs instead of creating duplicate mock functionality.

3. CURRENT AI SYSTEM

The backend currently uses:

Ollama + Qwen2.5:7b

The AI is running locally.

The current workflow is:

User uploads PDF
        ↓
FastAPI receives PDF
        ↓
PDF text extraction
        ↓
Extracted text stored in PostgreSQL
        ↓
AI analysis endpoint
        ↓
Ollama
        ↓
Qwen2.5:7b
        ↓
Structured tender analysis
        ↓
Stored in PostgreSQL
        ↓
Frontend displays result


Do not replace Ollama with a paid AI API.

The project intentionally uses a local AI model to avoid depending on limited/expensive cloud AI APIs.

The application should therefore be designed so that the AI backend URL can be configured using an environment variable.

For example:

VITE_API_BASE_URL=http://127.0.0.1:8000


When the backend is deployed later, this should be changed to the deployed backend URL.

4. FRONTEND TECHNOLOGY

Build the frontend using a modern production-style stack.

Preferred:

React

TypeScript

Tailwind CSS

shadcn/ui or similarly polished UI components

React Router

Responsive design

API service layer

Do not put API calls randomly throughout components.

Create a centralized API/service structure such as:

src/
├── components/
├── pages/
├── layouts/
├── services/
│   └── api.ts
├── hooks/
├── types/
├── utils/
├── routes/
└── ...


Keep the project easy for a student developer to understand and modify.

5. BRANDING

Application name:

TenderIQ

Subtitle:

AI-Powered Tender Intelligence & Bid Decision Support

The UI should communicate:

AI

business intelligence

tender analysis

professional document processing

decision support

Use a modern professional dashboard design.

Avoid making it look like a generic AI chatbot.

6. AUTHENTICATION

Create proper authentication screens.

Required pages:

Login

Fields:

Email

Password

Actions:

Login

Forgot password

Go to registration

Registration

Fields:

Full name

Company name

Email

Password

Confirm password

Actions:

Create account

Go to login

Optional profile information

After registration, the user should have a company profile.

The interface should be designed so authentication can later be connected to the backend authentication system.

IMPORTANT:

Do not break the existing TenderIQ backend architecture.

If authentication is not currently available in the backend, keep the authentication layer modular and clearly separated so it can be connected later.

Do not pretend that frontend-only authentication is secure production authentication.

For the college demonstration, it is acceptable to have a temporary/demo authentication mechanism if necessary, but structure the code so it can later be replaced with real backend authentication.

7. LANDING PAGE

Create a professional landing page.

Sections:

Hero

Heading:

Understand Tenders Faster with AI

Description:

TenderIQ extracts critical information from complex tender documents and transforms them into clear, actionable business insights.

Buttons:

Get Started

Login

Features

Show cards for:

AI Tender Analysis

Smart Information Extraction

Risk Identification

Bid Checklist

Tender Dashboard

PDF Reports

How It Works

Show:

Upload Tender
      ↓
Extract Information
      ↓
AI Analysis
      ↓
Business Insights
      ↓
Generate Report


Benefits

Explain how TenderIQ helps companies:

Reduce manual reading time

Quickly identify important requirements

Understand deadlines

Identify missing information

Identify potential risks

Prepare bids more efficiently

8. MAIN DASHBOARD

After login, create a professional dashboard.

Sidebar navigation:

Dashboard

Tenders

Upload Tender

Analysis

Reports

Companies

Profile

Settings

Logout

Top bar:

Search

Notifications

User profile

9. DASHBOARD HOME

Display useful statistics.

Cards:

Total Tenders

Number of tenders stored in backend.

Analyzed Tenders

Number of documents that have AI analysis.

Pending Analysis

Uploaded documents that have not yet been analyzed.

High Risk

Number of tenders where AI identified high-severity risks.

Also display:

Recent Tenders

Table containing:

Tender title

Tender ID

Company

Location

Estimated cost

Deadline

Status

Analysis status

Action

Actions:

View

Analyze

Report

10. TENDER LIST PAGE

Create a professional tender management page.

Display tenders in a table/card layout.

Columns:

Tender ID

Title

Company

Location

Cost

Bid deadline

Status

Analysis

Actions

Features:

Search

Filter

Sort

Pagination

View tender

Edit tender

Delete tender

Analyze tender

Use the existing backend APIs.

Do not use fake data after backend integration is completed.

11. CREATE TENDER PAGE

Create a form for:

Tender title

Description

Company

Tender/NIT number

Tender date

Project location

Project length

Project cost

Bid start date

Bid end date

Bid opening date

Submit using:

POST /tenders/

After successful creation, redirect to the tender details page.

12. UPLOAD TENDER PAGE

This is one of the most important screens.

Create a professional drag-and-drop PDF upload interface.

Show:

Upload Tender Document

Supported format:

PDF

Features:

Drag and drop

Browse file

File name

File size

Upload progress

Upload success

Upload error

After upload:

PDF uploaded successfully
↓
Text extracted
↓
Document saved
↓
Ready for AI analysis


Use the existing:

POST /tenders/{tender_id}/documents

Do not create a separate fake upload system.

13. TENDER DOCUMENT DETAILS

After uploading a document, display:

File name

Upload date

File type

Extracted text availability

Tender information

Analysis status

Buttons:

Analyze Tender

and

View Analysis

14. AI ANALYSIS PAGE

This is the core feature of TenderIQ.

When the user clicks:

Analyze Tender

call:

POST

/tenders/documents/{document_id}/analyze


Show a professional loading state.

Example:

Analyzing Tender...

Extracting requirements
Identifying important information
Evaluating risks
Preparing business insights

Please wait...


Do not make the loading screen unnecessarily slow or complicated.

After analysis is complete, display the structured AI response.

15. AI ANALYSIS OUTPUT

Do NOT simply display one large block of AI text.

Convert the structured analysis into visually understandable sections.

Main sections:

Tender Overview

Display:

Tender title

Tender number

Location

Department/authority

Project type

Estimated cost

Project duration

Bid deadline

Use information extracted by the existing backend whenever available.

16. EXECUTIVE SUMMARY

Display a clean summary card.

Example:

Executive Summary

A short 3–5 sentence explanation of the tender.

The goal is that a company employee can understand the tender without reading the entire PDF.

17. KEY REQUIREMENTS

Display requirements in categorized cards.

Categories:

Eligibility Requirements

Technical Requirements

Financial Requirements

Document Requirements

Use bullet points.

Important:

Do not invent requirements.

If information is unavailable:

Not identified

18. IMPORTANT POINTS

Display the most important facts that a company should know before bidding.

Examples:

Important deadline

Submission method

Project scale

Contract type

Important submission requirements

Special conditions

Use visually distinct cards.

19. RISK INSIGHTS

Create a professional risk section.

Each risk should contain:

Risk

Severity

Reason

Severity:

Low

Medium

High

Critical

Example:

Risk:
Authority may reject bids without assigning a reason.

Severity:
Medium

Reason:
The tender explicitly gives the authority discretion to reject bids.


IMPORTANT:

AI must not invent risks.

If no reliable risk is identified:

No significant risk identified from the available tender information.

20. MISSING INFORMATION

This is an important TenderIQ feature.

Show information that was expected/useful but could not be identified from the document.

Examples:

Eligibility criteria

EMD

Tender fee

Experience requirement

Technical specifications

Financial qualification

Performance security

Clearly label:

Not identified in the extracted tender information

Do not claim that the original tender does not contain these requirements.

21. BID PREPARATION CHECKLIST

Create an interactive checklist.

Example:

☐ Verify eligibility requirements

☐ Prepare required documents

☐ Check bid submission deadline

☐ Review technical requirements

☐ Review financial requirements

☐ Check EMD/security requirements

☐ Review important contractual clauses

☐ Complete online submission

Allow the user to mark items as completed.

22. TENDER TIMELINE

Create a visual timeline.

Possible events:

Publication date

Bid start

Pre-bid meeting

Bid submission deadline

Bid opening

Project start

Project completion

Use actual extracted dates when available.

Do not invent dates.

23. PROJECT / FINANCIAL INFORMATION

Create a section containing cards such as:

Estimated Project Cost

Project Length

Project Duration

Contract Type

Payment Terms

EMD

Tender Fee

Performance Security

When information is unavailable, display:

Not identified

24. TECHNICAL REQUIREMENTS

Create a dedicated section for:

Scope of work

Technical specifications

Standards

Deliverables

Work description

Project requirements

Use expandable cards if the content is large.

25. ELIGIBILITY CRITERIA

Create a dedicated section.

Display:

Financial criteria

Experience requirements

Certifications

Blacklisting conditions

Required documents

Consortium requirements

Again, never invent missing information.

26. CONTRACT INFORMATION

Display:

Contract type

Warranty

SLA

Liquidated damages

Termination conditions

Payment terms

Performance security

27. CONTACT INFORMATION

Display:

Contact person

Email

Phone

Office address

Issuing authority

28. AI BID DECISION SUPPORT

Add a section called:

Bid Decision Insights

This should help a company understand whether the tender deserves further evaluation.

Possible indicators:

Opportunity

Potentially suitable

Complexity

Low / Medium / High

Risk Level

Low / Medium / High

Information Completeness

Low / Medium / High

Recommended Action

For example:

Review eligibility and financial qualification before proceeding.

IMPORTANT:

This should be presented as AI decision support, not as a guaranteed business decision.

Do not make unsupported claims such as:

"Definitely bid."

Instead use:

Suitable for further evaluation

Requires further review

High attention required

Insufficient information for decision

29. REPORT GENERATION

This is a major feature I want included.

The user should be able to click:

Generate PDF Report

The application should generate a professional tender analysis report.

The report should NOT copy the sample report exactly.

The sample is only a reference for the level of information and professional presentation I want.

The generated report should have its own TenderIQ design.

Possible structure:

Page 1

TenderIQ logo

Tender Document Analysis Report

Tender information

Executive summary

Financial information

Timeline

Page 2

Technical requirements

Eligibility criteria

Important documents

Evaluation information

Contract information

Page 3

Risk insights

Missing information

Bid checklist

AI decision support

Summary and highlights

The number of pages should automatically adapt depending on the content.

Do not force exactly 3 pages.

30. REPORT DESIGN

The PDF should look professional enough to demonstrate to a company or college evaluator.

Use:

Clean typography

Section headers

Tables

Cards

Risk severity indicators

Timeline

Page numbers

TenderIQ branding

Generated date

Tender/document ID

Use:

Not identified

when information is unavailable.

Do NOT invent information.

Include a small disclaimer:

"This report summarizes information identified from the uploaded tender document and AI analysis. Missing information does not necessarily mean that the requirement is absent from the original tender."

31. REPORT ACTIONS

On the analysis page provide:

Generate Report

Download PDF

Print Report

View Report

Reports should be associated with the specific tender/document.

32. REPORT HISTORY

Create a Reports page.

Display:

Report ID

Tender

Document

Generated date

Analysis status

View

Download

33. COMPANY MANAGEMENT

Use the existing company APIs.

Company page should allow:

View companies

Create company

Edit company

Delete company

View associated tenders

34. PROFILE PAGE

Create a user profile page.

Fields:

Name

Email

Company

Role

Allow profile editing.

35. SETTINGS PAGE

Include:

Account settings

Theme

Notification preferences

AI information

API/backend connection status

Display:

AI Engine: Ollama + Qwen2.5:7b

This is useful for demonstrating the local AI architecture during the college project presentation.

36. RESPONSIVE DESIGN

The application must work on:

Desktop

Laptop

Tablet

Mobile

Desktop dashboard should be the primary focus because this is a business-oriented application.

37. API INTEGRATION

Create a centralized API client.

Example:

src/services/api.ts


The backend URL must come from:

VITE_API_BASE_URL


Do not hardcode:

http://127.0.0.1:8000


throughout the application.

Create reusable API functions for:

createTender()

getTenders()

getTender()

updateTender()

deleteTender()

getCompanies()

createCompany()

updateCompany()

deleteCompany()

uploadDocument()

getDocuments()

getDocument()

deleteDocument()

analyzeDocument()

38. ERROR HANDLING

Handle:

Backend unavailable

Upload failure

Invalid PDF

API 404

API 422

AI analysis failure

Timeout

Empty extracted text

Display understandable messages.

Example:

Unable to analyze this document. Please check that the PDF contains readable text and try again.

Do not expose raw Python stack traces to users.

39. AI LOADING EXPERIENCE

AI analysis can take some time because Qwen2.5:7b is running locally.

Create a good loading experience.

Example stages:

✓ Document received

✓ Text extracted

● Analyzing tender requirements

○ Identifying risks

○ Preparing business insights

○ Building report


The UI should not appear frozen.

40. PERFORMANCE

Performance is very important.

Tender documents can be large.

The system should avoid sending unnecessary duplicate requests.

Do not repeatedly analyze the same document unless the user explicitly requests re-analysis.

Use the stored analysis result when available.

Use lazy loading where appropriate.

Keep frontend interactions fast.

The AI analysis itself should be optimized around the existing local Ollama setup.

Do not introduce unnecessary cloud AI services.

41. IMPORTANT AI SAFETY / ACCURACY RULES

TenderIQ must never silently invent tender information.

If something is not found:

Not identified


or:

Not available in the extracted tender information


Risks should be based on actual tender information or clearly labeled as an AI inference.

AI-generated business recommendations should be presented as decision support, not guaranteed decisions.

42. SAMPLE REPORT REFERENCE

I have a sample Tender Document Analysis Report.

Use it ONLY as inspiration for:

Amount of information

Section organization

Professional presentation

Business-oriented summary

Risk analysis

Important points

Tender highlights

DO NOT copy the exact design.

DO NOT reproduce the exact wording.

DO NOT force the same fields if they are unavailable.

TenderIQ should have its own professional UI and report design.

43. CURRENT BACKEND STATUS

Assume that the backend work has already been completed up to the following level:

FastAPI
   ↓
PostgreSQL
   ↓
Companies
Tenders
Tender Documents
Tender Analysis
   ↓
PDF extraction
   ↓
Ollama
   ↓
Qwen2.5:7b
   ↓
Structured AI Analysis


Existing backend analysis has already been tested successfully.

Example analysis result:

{
  "summary": "...",
  "key_requirements": [],
  "important_points": [],
  "risks": [],
  "missing_information": [],
  "bid_checklist": []
}


Therefore, focus primarily on building the frontend/product experience and integration, rather than recreating backend functionality.

44. DO NOT DO THESE THINGS

Do NOT:

Replace Ollama with OpenAI

Require Claude API

Require Gemini API

Require a paid AI API

Rebuild my existing FastAPI backend

Create duplicate tender APIs

Create fake tender data after backend integration

Hardcode AI responses

Invent tender requirements

Invent risks

Copy the sample report exactly

Make the application look like a chatbot

Create unnecessary complicated features that slow down the project

45. DEVELOPMENT APPROACH

Build the project in logical stages.

Stage 1

Create:

Landing page

Login

Registration

Dashboard layout

Sidebar

Navigation

Stage 2

Connect:

Companies

Tenders

Tender details

Tender creation

Tender editing

Stage 3

Connect:

PDF upload

Document management

Extracted text

Stage 4

Connect:

AI analysis

Structured results

Risk insights

Missing information

Bid checklist

Stage 5

Build:

Professional report page

PDF generation

Report history

Stage 6

Polish:

Responsive UI

Loading states

Error handling

Empty states

Animations

Dashboard statistics

Final UI consistency

46. DEPLOYMENT

The final application must be deployment-ready.

Frontend should be structured for deployment on platforms such as:

Vercel

Netlify

Backend can later be deployed separately.

IMPORTANT:

The frontend cannot directly access my local computer's:

http://127.0.0.1:8000


after deployment.

Therefore, create:

VITE_API_BASE_URL=


and make the API URL configurable.

During local development:

VITE_API_BASE_URL=http://127.0.0.1:8000


Later I will replace it with the deployed FastAPI backend URL.

Make sure CORS-related integration is considered.

47. LOCAL DEVELOPMENT

The expected local architecture is:

Browser
   │
   ▼
Lovable/React Frontend
   │
   ▼
FastAPI Backend :8000
   │
   ├── PostgreSQL
   │
   └── Ollama :11434
          │
          ▼
      Qwen2.5:7b


The frontend should work correctly with this setup.

48. FINAL USER WORKFLOW

The complete user workflow should be:

Landing Page
      ↓
Register / Login
      ↓
Dashboard
      ↓
Create / Select Tender
      ↓
Upload PDF
      ↓
PDF Text Extraction
      ↓
Document Stored
      ↓
Analyze Tender
      ↓
Ollama + Qwen2.5:7b
      ↓
Structured AI Analysis
      ↓
Tender Dashboard
      ↓
Executive Summary
      ↓
Requirements
      ↓
Timeline
      ↓
Financial Information
      ↓
Technical Information
      ↓
Eligibility
      ↓
Risks
      ↓
Missing Information
      ↓
Bid Checklist
      ↓
AI Decision Support
      ↓
Generate PDF Report
      ↓
View / Download Report


49. FINAL QUALITY EXPECTATION

Build this as a complete, polished college mini-project, not merely a UI prototype.

The final product should demonstrate:

Frontend

Professional React dashboard

Backend

Existing FastAPI APIs

Database

Existing PostgreSQL database

AI

Local Ollama + Qwen2.5:7b

Document Processing

PDF extraction

Intelligence

Structured tender analysis

Decision Support

Risk + missing information + bid checklist

Reporting

Professional generated PDF tender analysis report

Deployment

Frontend deployment ready with configurable backend URL

50. VERY IMPORTANT FINAL INSTRUCTION

Before changing anything, inspect the existing project structure and integrate with the existing backend APIs.

Do not assume that functionality is missing simply because it is not implemented in the frontend.

Where backend functionality already exists, use it.

Where something is genuinely missing, create the frontend structure so I can connect/implement it later.

Keep components reusable and code readable because I am a final-year AI & Data Science student and will continue modifying this project after the initial Lovable implementation.

The main goal is:

Upload a real tender PDF → extract its information → analyze it using local Ollama/Qwen2.5 → present understandable business insights → identify risks and missing information → help the company prepare for bidding → generate a professional TenderIQ PDF report.

This is the core product.

Build the frontend around this workflow and make the overall application look professional, fast, understandable and suitable for a college project demonstration.  i will atach a sample report pdf notexcatly like that i willlater modifu hwo twht pdf looks hsoukd look like for nwo u keep te code to genrate exaclty like thsi

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/eaede070-8913-43a8-920a-ed91668b6143).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
