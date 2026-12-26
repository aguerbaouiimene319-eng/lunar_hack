# Smartini: AI-Powered Smart Business Suite

> An AI platform that helps small and medium businesses understand their customers, communicate with them and make better sales decisions.

Built for **Lunar Hack 2.0** (11–12 April 2026), organized by ATIA Club FST, Faculté des Sciences de Tunis.

## Problem

SMEs often lack accessible tools to use their data, automate marketing and engage customers. AI can close this gap, but integrating it is hard for teams without advanced technical skills.

## Our Solution

Smartini is a platform for **PME**. It lets a business owner checks its sells, products and market demand to forecast any updates so to make an earlier decision with no technical expertise.

## Features

<!-- Keep only the pillars and features you actually built (minimum 2 pillars). -->

### Smart Analytics Dashboard
- Real-time KPIs: daily revenue, conversion rate, average basket
- AI-generated insights from sales and customer data
- Charts comparing most viewed and most purchased products
- Actionable recommendations, such as following up with inactive VIP customers

### Sales Intelligence Agent
- Conversational agent that engages visitors and qualifies their needs (goal, sector, budget)
- Personalized recommendations and pitches based on the prospect's profile
- Follow-up by appointment booking, contact request or email summary

### Marketing AI Assistant
- Content generation from a simple request, e.g. "Promote my new sourdough bread on Instagram"
- Visuals and ready-to-publish captions
- Three tones: professional, fun, storytelling
- Suggested hashtags and posting time

## Architecture

```mermaid
flowchart LR
    U[Business owner / Customer] --> F[Frontend]
    F --> B[Backend API]
    B --> D[(Database)]
    B --> L[LLM API]
    B --> I[Image generation API]
    B --> A[Automation, e.g. n8n]
```

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | [e.g. React] |
| Backend | [e.g. FastAPI] |
| Database | [e.g. PostgreSQL] |
| LLM | [provider and model] |
| Image generation | [provider and model] |
| Automation | [e.g. n8n] |

## Getting Started

### Prerequisites
- [Runtime and version, e.g. Python or Node.js]
- [Database]
- API key for [LLM provider]

### Installation

```bash
git clone https://github.com/[username]/[repository].git
cd [repository]
[command to install dependencies]
```

### Configuration

Copy `.env.example` to `.env` and fill in your values:

```env
LLM_API_KEY=your_key_here
DATABASE_URL=your_database_url
```

Never commit your `.env` file.

### Run

```bash
[command to start the backend]
[command to start the frontend]
```

Then open `http://localhost:[port]`.

## Project Structure

```
[repository]/
├── frontend/        # User interface
├── backend/         # API and AI logic
├── data/            # Sample data for the demo
├── docs/            # User manual and pitch deck
├── .env.example
└── README.md
```



## Team

| Name | Role | GitHub |
|---|---|---|
| [Name] | [Role] | [@username](https://github.com/username) |

**Team name:** [Team name]
