
# TenderIQ – AI-Powered Tender Intelligence and Bid Decision Support System

TenderIQ is an AI-powered tender document analysis and bid decision support platform designed to help businesses understand tender requirements, evaluate eligibility, identify risks, and make informed bidding decisions.

The platform combines PDF document processing, information extraction, AI-assisted analysis, company matching, and suitability scoring to support informed bidding decisions.

## Key Features

- **Tender Document Upload:** Upload PDF tender documents up to 50 MB.
- **Information Extraction:** Extract tender details, eligibility criteria, financial requirements, and submission deadlines.
- **AI-Assisted Analysis:** Analyze tender documents using the locally hosted Ollama model.
- **Risk Identification:** Identify potential contractual risks and important tender conditions.
- **Missing Information Detection:** Highlight missing or insufficient tender information.
- **Company Matching:** Compare tender requirements with registered company information.
- **Suitability Scoring:** Evaluate tender suitability using a weighted scoring approach.
- **Bid Decision Support:** Provide insights to support bid/no-bid decisions.
- **Tender Comparison:** Compare tender information and analysis results.
- **PDF Reports:** Generate downloadable tender analysis reports.

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, TanStack Start |
| UI | Tailwind CSS, Radix UI |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| ORM | SQLAlchemy |
| Database Migrations | Alembic |
| AI Integration | Ollama, Qwen 2.5 7B |
| PDF Processing | PyMuPDF, pypdf |
| OCR | Tesseract, pytesseract, pdf2image |

## System Architecture

```text
                  USER
                    |
                    v
        React + TypeScript Frontend
                    |
                    v
              FastAPI Backend
                    |
          +---------+---------+
          |                   |
          v                   v
      PostgreSQL        PDF Processing
                              |
                              v
                       Text Extraction
                              |
                              v
                         AI Analysis
                              |
                              v
                       Ollama Model
                              |
                              v
                    Analysis Results
                              |
                              v
                       User Dashboard
```

## Project Structure

```text
TenderIQ/
├── ai/
├── assets/
├── backend/
│   ├── alembic/
│   ├── app/
│   ├── requirements.txt
│   └── requirements-dev.txt
├── database/
├── docs/
├── frontend/
│   ├── src/
│   ├── package.json
│   └── .env.example
├── sample_ouput_screeshots/
├── test/
├── .gitignore
└── README.md
```

## Application Screenshots

The following screenshots showcase the TenderIQ application interface and workflows.

![TenderIQ Screenshot 1](sample_ouput_screeshots/output_1.png)

![TenderIQ Screenshot 2](sample_ouput_screeshots/output_2.png)

![TenderIQ Screenshot 3](sample_ouput_screeshots/output_3.png)

![TenderIQ Screenshot 4](sample_ouput_screeshots/output_4.png)

![TenderIQ Screenshot 5](sample_ouput_screeshots/output_5.png)

![TenderIQ Screenshot 6](sample_ouput_screeshots/output_6.png)

![TenderIQ Screenshot 7](sample_ouput_screeshots/output_7.png)

![TenderIQ Screenshot 8](sample_ouput_screeshots/output_8.png)

![TenderIQ Screenshot 9](sample_ouput_screeshots/output_9.png)

![TenderIQ Screenshot 10](sample_ouput_screeshots/output_10.png)

![TenderIQ Screenshot 11](sample_ouput_screeshots/output_11.png)

![TenderIQ Screenshot 12](sample_ouput_screeshots/output_12.png)

## Installation and Setup

### Prerequisites

- Python 3.10 or compatible version
- Node.js and npm
- PostgreSQL
- Ollama
- Git
- Tesseract OCR
- Poppler for PDF-to-image OCR processing

### 1. Clone the Repository

```bash
git clone YOUR_PUBLIC_REPOSITORY_URL
cd TenderIQ
```

Replace `YOUR_PUBLIC_REPOSITORY_URL` with your new GitHub repository URL.

### 2. Backend Setup

```powershell
cd backend

python -m venv .venv

.\.venv\Scripts\Activate.ps1

pip install -r requirements.txt

pip install -r requirements-dev.txt
```

### 3. Database Configuration

Create a PostgreSQL database named `tenderiq_db`.

From the backend directory, create your local environment file:

```powershell
Copy-Item .env.example .env
```

Configure the database connection in `backend/.env`:

```env
DATABASE_URL=postgresql+psycopg2://postgres:your_password@localhost:5432/tenderiq_db
```

Replace the example credentials with your own PostgreSQL credentials.

**Important:** Never commit your actual `.env` file or database credentials to GitHub.

### 4. Run Database Migrations

From the backend directory:

```powershell
alembic upgrade head
```

### 5. Start the Backend Server

```powershell
python -m uvicorn app.main:app --app-dir .\alembic --reload
```

Backend API: http://127.0.0.1:8000

API documentation: http://127.0.0.1:8000/docs

Health check: http://127.0.0.1:8000/health

### 6. Configure Ollama

Download the required model:

```bash
ollama pull qwen2.5:7b
```

TenderIQ currently connects to Ollama at `http://localhost:11434`.

Ensure Ollama is running before using AI-assisted analysis.

### 7. Frontend Setup

Open another terminal from the project root:

```powershell
cd frontend

npm ci

Copy-Item .env.example .env

npm run dev
```

Configure `frontend/.env`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Open the frontend URL displayed in the terminal.

## Running Backend Tests

From the backend directory:

```powershell
python -m pytest tests -v
```

The current backend test suite has successfully passed 25 tests.

## Frontend Production Build

From the frontend directory:

```bash
npm run build
```

## Deployment Considerations

- The current AI integration depends on a locally running Ollama instance.
- Cloud hosting requires a separately configured AI inference service for online AI analysis.
- Uploaded PDF documents currently use backend filesystem storage. Persistent or external storage is required for reliable cloud deployment.
- PostgreSQL must be configured separately for the production environment.
- OCR functionality requires system-level dependencies.
- Production CORS settings must allow the deployed frontend origin.

Cloud deployment and production storage configuration are not yet completed.

## Security

- Never upload `.env` files or database credentials.
- Do not commit private documents, database backups, or virtual environments.
- Use `.env.example` to document required environment variables.
- Configure secure environment variables for production deployments.

## Project Status

TenderIQ has been tested locally.

- Backend: 25 tests passed.
- Frontend: Production build successful.
- Local application: Tested.
- Cloud deployment: Pending.

## Author

**Kishore B.**

B.Tech – Artificial Intelligence and Data Science

GitHub: [kishoreb023](https://github.com/kishoreb023)

LinkedIn: [Kishore B.](https://www.linkedin.com/in/kishore-b-2457692a3/)

---

Developed as an AI-powered tender intelligence and bid decision support project.
