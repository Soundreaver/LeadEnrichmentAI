const { GoogleGenerativeAI } = require('@google/generative-ai');
const logger = require('../../utils/logger');
const config = require('../../config');

let genAI = null;
let model = null;

/**
 * Initialize Gemini AI
 */
function initializeGemini() {
  const apiKey = process.env.GEMINI_API_KEY;
  
  if (!apiKey) {
    logger.warn('GEMINI_API_KEY not set. AI enrichment disabled.');
    return false;
  }

  try {
    genAI = new GoogleGenerativeAI(apiKey);
    model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    logger.info('Gemini AI initialized successfully');
    return true;
  } catch (error) {
    logger.error('Failed to initialize Gemini:', error);
    return false;
  }
}

/**
 * Enrich company data using Gemini AI
 * @param {Object} scrapedData - Raw scraped data
 * @param {string} companyDomain - Company domain
 * @returns {Promise<Object>} - Enriched data
 */
async function enrichCompanyData(scrapedData, companyDomain) {
  if (!model) {
    const initialized = initializeGemini();
    if (!initialized) {
      return scrapedData; // Return as-is if AI not available
    }
  }

  try {
    const prompt = `You are a business intelligence assistant. I have scraped data about a company from their website and other public sources, but some information is missing or messy.

Company Domain: ${companyDomain}

Current Data (may be incomplete or messy):
${JSON.stringify(scrapedData, null, 2)}

Please help me:
1. Clean up the company name (remove any navigation text, logos, or extra characters)
2. Fill in missing information (industry, company size, founding year, team members like Founder or CEO or CTO, etc.) based on what you know about this company
3. Provide a clean, professional company description
4. Identify the industry/sector
5. Estimate company size (e.g., "1-10", "11-50", "51-200", "201-500", "501-1000", "1000+")
6. Provide founding year if known
7. Clean up and validate any other data

Return ONLY a valid JSON object with this exact structure (no markdown, no code blocks):
{
  "name": "clean company name",
  "description": "clean professional description",
  "industry": "industry name",
  "team": [
    {
      "name": "Person Name",
      "role": "Role (e.g., Founder, CEO, CTO)",
      "linkedIn": "LinkedIn URL or null",
      "email": "email address or null"
    }
  ],
  }
  "size": "size range",
  "founded": "year or null",
  "confidence": "high/medium/low"
}`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    
    // Extract JSON from response (in case AI wrapped it in markdown)
    let jsonText = text.trim();
    
    // Remove markdown code blocks if present
    jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    
    // Parse the response
    const enrichedData = JSON.parse(jsonText);
    
    logger.info(`AI enrichment successful for ${companyDomain}`);
    
    return {
      ...scrapedData,
      name: enrichedData.name || scrapedData.name,
      description: enrichedData.description || scrapedData.description,
      industry: enrichedData.industry || scrapedData.industry,
      team: enrichedData.team && enrichedData.team.length > 0 ? enrichedData.team : scrapedData.team,
      size: enrichedData.size || scrapedData.size,
      founded: enrichedData.founded || scrapedData.founded,
      aiEnriched: true,
      aiConfidence: enrichedData.confidence || 'unknown',
    };
    
  } catch (error) {
    logger.error(`AI enrichment failed for ${companyDomain}:`, error);
    // Return original data if AI fails
    return {
      ...scrapedData,
      aiEnriched: false,
      aiError: error.message,
    };
  }
}

module.exports = {
  initializeGemini,
  enrichCompanyData,
};
