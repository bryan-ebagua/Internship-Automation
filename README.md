# AI-Powered Internship Application Automation

A Google Sheets + Google Apps Script workflow that automates part of the internship application process by generating job-specific resumes from a master resume and a job description.

The tool reads an application row from a Google Sheet, sends the job description and master resume to the Gemini API, generates a tailored resume, creates both Google Docs and PDF versions, saves them to Google Drive, and records the output links back in the application tracker.

## Why I Built This

Tailoring a resume for every internship can become repetitive and time-consuming. I built this project to automate the mechanical parts of that workflow while keeping the candidate's real experience as the only source of truth.

The system is designed to:

- reduce repetitive resume-editing work
- preserve factual accuracy
- identify important ATS keywords from each job description
- generate job-specific resume drafts
- export ready-to-review Google Doc and PDF files
- keep application materials organized inside the original tracker

## Workflow

```text
Google Sheets application tracker
            |
            v
      Google Apps Script
            |
            +------> Master Resume in Google Docs
            |
            +------> Resume Tailoring Prompt in Google Docs
            |
            v
         Gemini API
            |
            v
 Structured JSON response
   - ATS keywords
   - tailored resume
   - strategic advice
            |
            v
 Google Doc + PDF generated
            |
            v
 Saved to Google Drive
            |
            v
 Output links written back to the tracker
```

## Features

### Google Sheets integration

The project adds a custom **Internship Automation** menu to the spreadsheet so resume generation can be triggered directly from the selected application row.

### Job-specific resume generation

For the selected row, the script reads:

- Company
- Position
- Job Description
- Resume Submitted

It then combines the job description with a master resume and a reusable tailoring prompt.

### Guardrails against fabricated experience

The prompt explicitly instructs the model to treat the master resume as the only source of truth.

The model is told not to invent:

- skills
- experience
- certifications
- accomplishments
- metrics

### Structured AI output

The Gemini response is required to return structured JSON containing:

- 5-7 important ATS keywords
- a complete tailored resume
- short strategic guidance explaining what was emphasized

### API resilience

The script includes:

- HTTP error handling
- retry logic for temporary failures
- exponential backoff
- fallback between Gemini models
- response validation
- JSON parsing safeguards

### Automatic file generation

Each successful run creates:

1. A Google Doc containing the tailored resume
2. A PDF copy of the same resume

Both files are moved into a configured Google Drive folder.

### Tracker updates

The generated Google Doc and PDF URLs are stored in the note attached to the selected row's **Resume Submitted** cell.

## Tech Stack

- Google Apps Script
- JavaScript
- Google Sheets
- Google Docs
- Google Drive
- Gemini API
- JSON

## Required Spreadsheet Columns

The application tracker must contain the following headers:

| Column | Purpose |
|---|---|
| Company | Employer name |
| Position | Job title |
| Job Description | Full job description |
| Resume Submitted | Stores generated resume links in a cell note |

The script searches the first 10 rows of the spreadsheet for the header row.

## Setup

### 1. Create the Google Sheet

Create an internship or job application tracker containing the required columns above.

### 2. Open Apps Script

From Google Sheets:

**Extensions -> Apps Script**

Paste the contents of `internship-automation.gs` into the Apps Script editor.

### 3. Create a master resume Google Doc

Create a Google Doc containing the complete master resume that the model should use as its source of truth.

Copy the document ID from its URL.

### 4. Create a resume-tailoring prompt Google Doc

Create a separate Google Doc containing your reusable resume-tailoring instructions.

Copy the document ID from its URL.

### 5. Create an output folder

Create a Google Drive folder where generated resumes should be stored.

Copy the folder ID from its URL.

### 6. Configure Script Properties

In the Apps Script project, add the following Script Properties:

| Property | Description |
|---|---|
| `GEMINI_API_KEY` | Gemini API key |
| `MASTER_RESUME_DOC_ID` | Google Doc ID for the master resume |
| `RESUME_PROMPT_DOC_ID` | Google Doc ID for the tailoring prompt |
| `OUTPUT_FOLDER_ID` | Google Drive folder for generated resumes |

Do **not** hard-code these values in the source code.

### 7. Reload the spreadsheet

After saving the Apps Script project, reload the Google Sheet.

A new menu should appear:

**Internship Automation**

From there, select an application row and choose:

**Generate resume for selected row**

## Security

This public version intentionally contains no:

- API keys
- Google Drive IDs
- Google Doc IDs
- personal application records
- private resume content

Sensitive configuration is loaded from Google Apps Script's `PropertiesService`.

If you fork this project, do not commit secrets or private document IDs to source control.

## Error Handling

The project includes checks for:

- missing spreadsheet headers
- empty company names
- empty position names
- empty job descriptions
- missing Script Properties
- invalid Gemini responses
- malformed JSON
- rate-limit responses
- temporary Gemini service failures
- missing model output

Temporary HTTP `429` and `503` responses are retried using exponential backoff.

## Example Use Case

1. Add an internship to the tracker.
2. Paste the job description into the row.
3. Select that row.
4. Choose **Internship Automation -> Generate resume for selected row**.
5. The script sends the job description and master resume to Gemini.
6. Gemini returns a structured response.
7. The script creates Google Doc and PDF resume versions.
8. Links to both files are saved in the application row.

## Project Status

This project is actively being developed.

Possible future improvements include:

- automatic job-description ingestion
- cover-letter generation
- application-status automation
- duplicate-job detection
- resume-version history
- automated keyword scoring
- richer formatting for generated resumes
- Gmail integration for application follow-up
- analytics for application and interview conversion rates

## Repository Structure

```text
.
├── README.md
└── internship-automation.gs
```

## Demo

A short demo GIF or video can be added here showing:

1. selecting a job row
2. opening the custom menu
3. generating the resume
4. viewing the resulting Google Doc and PDF
5. seeing the generated links appear in the tracker

## Author

Built as a personal workflow automation project to make internship applications faster, more consistent, and easier to manage.
