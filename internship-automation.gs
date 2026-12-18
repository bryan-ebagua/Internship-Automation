/**
 * AI-Powered Internship Application Automation
 *
 * Public / sanitized version.
 *
 * Required Script Properties:
 *   GEMINI_API_KEY
 *   MASTER_RESUME_DOC_ID
 *   RESUME_PROMPT_DOC_ID
 *   OUTPUT_FOLDER_ID
 *
 * No API keys, Google Drive IDs, Google Doc IDs, or personal
 * application data should be hard-coded into this file.
 */

const GEMINI_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite"
];


/**
 * Adds the automation menu whenever the spreadsheet is opened.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Internship Automation")
    .addItem(
      "Generate resume for selected row",
      "generateResumeForSelectedRow"
    )
    .addItem(
      "Test Gemini connection",
      "testGeminiConnection"
    )
    .addToUi();
}


/**
 * Tests whether the configured Gemini API key and model connection work.
 */
function testGeminiConnection() {
  const apiKey = getRequiredProperty_("GEMINI_API_KEY");

  const payload = {
    store: false,
    input: "Reply with exactly: Gemini connection successful."
  };

  const response = callGeminiWithFallback_(apiKey, payload);
  const output = extractInteractionText_(response);

  SpreadsheetApp.getUi().alert(output);
}


/**
 * Generates a tailored resume for the currently selected application row.
 */
function generateResumeForSelectedRow() {
  try {
    const sheet = SpreadsheetApp.getActiveSheet();
    const row = sheet.getActiveCell().getRow();

    const headerRow = findHeaderRow_(sheet);

    if (row <= headerRow) {
      throw new Error("Select a job/application row first.");
    }

    const headers = getHeaderMap_(sheet, headerRow);

    const requiredHeaders = [
      "Company",
      "Position",
      "Job Description",
      "Resume Submitted"
    ];

    requiredHeaders.forEach(header => {
      if (!headers[header]) {
        throw new Error(
          `Could not find the "${header}" column.`
        );
      }
    });

    const company = String(
      sheet
        .getRange(row, headers["Company"])
        .getDisplayValue()
    ).trim();

    const position = String(
      sheet
        .getRange(row, headers["Position"])
        .getDisplayValue()
    ).trim();

    const jobDescription = String(
      sheet
        .getRange(row, headers["Job Description"])
        .getDisplayValue()
    ).trim();

    if (!company) {
      throw new Error("The Company cell is empty.");
    }

    if (!position) {
      throw new Error("The Position cell is empty.");
    }

    if (!jobDescription) {
      throw new Error("The Job Description cell is empty.");
    }

    const masterResumeDocId =
      getRequiredProperty_("MASTER_RESUME_DOC_ID");

    const promptDocId =
      getRequiredProperty_("RESUME_PROMPT_DOC_ID");

    const outputFolderId =
      getRequiredProperty_("OUTPUT_FOLDER_ID");

    const apiKey =
      getRequiredProperty_("GEMINI_API_KEY");

    const masterResume =
      getGoogleDocText_(masterResumeDocId);

    const tailoringPrompt =
      getGoogleDocText_(promptDocId);

    const prompt = buildPrompt_(
      tailoringPrompt,
      masterResume,
      company,
      position,
      jobDescription
    );

    const result = requestTailoredResume_(
      apiKey,
      prompt
    );

    const files = createResumeFiles_(
      company,
      position,
      result.tailored_resume,
      outputFolderId
    );

    const resumeCell =
      sheet.getRange(
        row,
        headers["Resume Submitted"]
      );

    const note =
      `Google Doc:\n${files.docUrl}\n\n` +
      `PDF:\n${files.pdfUrl}`;

    resumeCell.setNote(note);

    const keywordText =
      result.keywords.join(", ");

    SpreadsheetApp.getUi().alert(
      "Resume generated successfully.\n\n" +
      `Company: ${company}\n` +
      `Position: ${position}\n\n` +
      `Keywords:\n${keywordText}\n\n` +
      `Why these choices:\n${result.strategic_advice}\n\n` +
      "The Google Doc and PDF links were added to the " +
      '"Resume Submitted" cell note.'
    );

  } catch (error) {
    SpreadsheetApp.getUi().alert(
      "Resume generation failed:\n\n" +
      error.message
    );
  }
}


/**
 * Requests structured resume output from Gemini.
 */
function requestTailoredResume_(apiKey, prompt) {
  const schema = {
    type: "object",

    properties: {
      keywords: {
        type: "array",
        items: {
          type: "string"
        },
        description:
          "The 5-7 most important ATS keywords " +
          "from the job description."
      },

      tailored_resume: {
        type: "string",
        description:
          "The complete tailored resume body in clean plaintext. " +
          "Do not include keyword analysis or strategic advice here. " +
          "Use bullet characters where appropriate. " +
          "Do not invent skills, experience, certifications, or metrics."
      },

      strategic_advice: {
        type: "string",
        description:
          "One or two sentences explaining why these " +
          "resume elements were emphasized."
      }
    },

    required: [
      "keywords",
      "tailored_resume",
      "strategic_advice"
    ]
  };

  const payload = {
    store: false,

    input: prompt,

    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: schema
    }
  };

  const response =
    callGeminiWithFallback_(apiKey, payload);

  const outputText =
    extractInteractionText_(response);

  let parsed;

  try {
    parsed = JSON.parse(outputText);
  } catch (error) {
    throw new Error(
      "Gemini returned something that could not be parsed as JSON."
    );
  }

  validateGeminiResult_(parsed);

  return parsed;
}


/**
 * Validates that Gemini returned the required fields.
 */
function validateGeminiResult_(result) {
  if (
    !result ||
    !Array.isArray(result.keywords) ||
    typeof result.tailored_resume !== "string" ||
    typeof result.strategic_advice !== "string"
  ) {
    throw new Error(
      "Gemini returned an unexpected response structure."
    );
  }
}


/**
 * Sends a request directly to the Gemini Interactions endpoint.
 *
 * Temporary HTTP 429 and 503 errors are retried with exponential backoff.
 */
function callGeminiRaw_(apiKey, payload) {
  const url =
    "https://generativelanguage.googleapis.com/v1beta/interactions";

  const options = {
    method: "post",
    contentType: "application/json",

    headers: {
      "x-goog-api-key": apiKey
    },

    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  const maxAttempts = 4;

  for (
    let attempt = 1;
    attempt <= maxAttempts;
    attempt++
  ) {
    const response =
      UrlFetchApp.fetch(url, options);

    const status =
      response.getResponseCode();

    const text =
      response.getContentText();

    if (status >= 200 && status < 300) {
      return JSON.parse(text);
    }

    if (
      (status === 503 || status === 429) &&
      attempt < maxAttempts
    ) {
      const delay =
        Math.pow(2, attempt) * 1000;

      Utilities.sleep(delay);

      continue;
    }

    throw new Error(
      `Gemini API returned HTTP ${status}:\n${text}`
    );
  }

  throw new Error(
    "Gemini failed after multiple retry attempts."
  );
}


/**
 * Extracts text output from the Gemini response.
 */
function extractInteractionText_(response) {
  if (!response.steps) {
    throw new Error(
      "Gemini response did not contain any output steps."
    );
  }

  const textParts = [];

  response.steps.forEach(step => {
    if (
      step.type === "model_output" &&
      Array.isArray(step.content)
    ) {
      step.content.forEach(part => {
        if (
          part.type === "text" &&
          typeof part.text === "string"
        ) {
          textParts.push(part.text);
        }
      });
    }
  });

  if (!textParts.length) {
    throw new Error(
      "Could not find text output in Gemini's response."
    );
  }

  return textParts.join("\n");
}


/**
 * Builds the final model prompt.
 */
function buildPrompt_(
  tailoringPrompt,
  masterResume,
  company,
  position,
  jobDescription
) {
  return `
${tailoringPrompt}

IMPORTANT AUTOMATION INSTRUCTIONS:

The master resume below is the ONLY source of truth for the
candidate's experience, projects, education, technologies,
certifications, accomplishments, and metrics.

Never invent or infer a skill merely because it appears in the
job description.

Do not include personal contact information in your response.

TARGET COMPANY:
${company}

TARGET JOB TITLE:
${position}

JOB DESCRIPTION:
${jobDescription}

MASTER RESUME:
${masterResume}
`;
}


/**
 * Creates both a Google Doc and PDF version of the generated resume.
 */
function createResumeFiles_(
  company,
  position,
  resumeText,
  outputFolderId
) {
  const folder =
    DriveApp.getFolderById(outputFolderId);

  const safeCompany =
    sanitizeFilename_(company);

  const safePosition =
    sanitizeFilename_(position);

  const baseName =
    `${safeCompany} - ${safePosition} - Resume`;

  const doc =
    DocumentApp.create(baseName);

  const body =
    doc.getBody();

  body.setMarginTop(36);
  body.setMarginBottom(36);
  body.setMarginLeft(36);
  body.setMarginRight(36);

  body.setText(resumeText);

  const text =
    body.editAsText();

  text.setFontFamily("Arial");
  text.setFontSize(10);

  doc.saveAndClose();

  const docFile =
    DriveApp.getFileById(doc.getId());

  docFile.moveTo(folder);

  const docUrl =
    docFile.getUrl();

  const pdfBlob =
    DocumentApp
      .openById(doc.getId())
      .getAs("application/pdf")
      .setName(baseName + ".pdf");

  const pdfFile =
    folder.createFile(pdfBlob);

  const pdfUrl =
    pdfFile.getUrl();

  return {
    docUrl: docUrl,
    pdfUrl: pdfUrl
  };
}


/**
 * Searches the first 10 rows for the expected tracker headers.
 */
function findHeaderRow_(sheet) {
  const maxRowsToCheck =
    Math.min(sheet.getLastRow(), 10);

  const maxColumns =
    sheet.getLastColumn();

  for (
    let row = 1;
    row <= maxRowsToCheck;
    row++
  ) {
    const values =
      sheet
        .getRange(
          row,
          1,
          1,
          maxColumns
        )
        .getDisplayValues()[0]
        .map(
          value => String(value).trim()
        );

    if (
      values.includes("Company") &&
      values.includes("Position") &&
      values.includes("Job Description")
    ) {
      return row;
    }
  }

  throw new Error(
    'Could not find the tracker header row.'
  );
}


/**
 * Maps header names to spreadsheet column indexes.
 */
function getHeaderMap_(sheet, headerRow) {
  const headers =
    sheet
      .getRange(
        headerRow,
        1,
        1,
        sheet.getLastColumn()
      )
      .getDisplayValues()[0];

  const map = {};

  headers.forEach((header, index) => {
    const normalized =
      String(header).trim();

    if (normalized) {
      map[normalized] = index + 1;
    }
  });

  return map;
}


/**
 * Reads all body text from a Google Doc.
 */
function getGoogleDocText_(docId) {
  const doc =
    DocumentApp.openById(docId);

  return doc
    .getBody()
    .getText();
}


/**
 * Attempts each configured Gemini model until one succeeds.
 *
 * Model fallback is only used for temporary 429 or 503 errors.
 */
function callGeminiWithFallback_(
  apiKey,
  payload
) {
  let lastError = null;

  for (const model of GEMINI_MODELS) {
    try {
      const modelPayload = {
        ...payload,
        model: model
      };

      return callGeminiRaw_(
        apiKey,
        modelPayload
      );

    } catch (error) {
      lastError = error;

      const message =
        String(error.message);

      if (
        !message.includes("HTTP 503") &&
        !message.includes("HTTP 429")
      ) {
        throw error;
      }

      console.log(
        `${model} unavailable. Trying fallback model.`
      );
    }
  }

  throw new Error(
    "All Gemini models failed.\n\n" +
    lastError.message
  );
}


/**
 * Removes characters that are unsafe in filenames.
 */
function sanitizeFilename_(value) {
  return String(value)
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}


/**
 * Retrieves a required Apps Script property.
 */
function getRequiredProperty_(name) {
  const value =
    PropertiesService
      .getScriptProperties()
      .getProperty(name);

  if (!value) {
    throw new Error(
      `Missing Apps Script property: ${name}`
    );
  }

  return value;
}
