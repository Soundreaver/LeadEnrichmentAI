const logger = require('../../utils/logger');
const { scrapeCompanyWebsite } = require('../scrapers/companyWebsiteScraper');
const { scrapeGitHub } = require('../scrapers/githubScraper');
const { scrapeOpenCorporates } = require('../scrapers/opencorporatesScraper');
const { scrapeCrunchbase } = require('../scrapers/crunchbaseScraper');
const { scrapeAngelList } = require('../scrapers/angellistScraper');
const { enrichCompanyData } = require('../ai/geminiEnricher');
const { normalizeDomain, parseCompanyNameFromDomain } = require('../../utils/helpers');

/**
 * Aggregate company data from multiple sources
 * @param {string} query - Company name or domain
 * @returns {Promise<Object>} - Aggregated company data
 */
async function aggregateCompanyData(query) {
  const startTime = Date.now();
  const normalizedQuery = normalizeDomain(query) || query;
  
  logger.info(`Aggregating company data for: ${normalizedQuery}`);

  const sources = {
    website: null,
    crunchbase: null,
    github: null,
    angellist: null,
    opencorporates: null,
  };

  const sourceStatus = {};

  // Run scrapers in parallel for better performance
  const results = await Promise.allSettled([
    // Scrape company website
    scrapeCompanyWebsite(normalizedQuery).then(data => {
      sources.website = data;
      sourceStatus.website = data.success ? 'success' : 'failed';
      return data;
    }),
    
    // Scrape Crunchbase
    scrapeCrunchbase(normalizedQuery).then(data => {
      sources.crunchbase = data;
      sourceStatus.crunchbase = data.success ? 'success' : 'not_found';
      return data;
    }),
    
    // Scrape GitHub
    scrapeGitHub(normalizedQuery).then(data => {
      sources.github = data;
      sourceStatus.github = data.success ? 'success' : 'not_found';
      return data;
    }),
    
    // Scrape AngelList
    scrapeAngelList(normalizedQuery).then(data => {
      sources.angellist = data;
      sourceStatus.angellist = data.success ? 'success' : 'not_found';
      return data;
    }),
    
    // Scrape OpenCorporates
    scrapeOpenCorporates(normalizedQuery).then(data => {
      sources.opencorporates = data;
      sourceStatus.opencorporates = data.success ? 'success' : 'not_found';
      return data;
    }),
  ]);

  // Aggregate data with conflict resolution (prefer more reliable sources)
  const aggregated = {
    name: sources.website?.data?.name || 
          sources.crunchbase?.data?.name ||
          sources.github?.data?.name ||
          parseCompanyNameFromDomain(normalizedQuery),
    domain: normalizedQuery,
    description: sources.website?.data?.description || 
                 sources.crunchbase?.data?.description ||
                 sources.github?.data?.description ||
                 sources.angellist?.data?.description ||
                 null,
    industry: sources.crunchbase?.data?.industries?.[0] || 
              sources.angellist?.data?.markets?.[0] ||
              null,
    size: sources.crunchbase?.data?.employeeCount ||
          sources.angellist?.data?.size ||
          null,
    founded: sources.crunchbase?.data?.founded ||
             sources.opencorporates?.data?.incorporationDate ||
             null,
    location: {
      headquarters: sources.crunchbase?.data?.headquarters ||
                    sources.website?.data?.contact?.addresses?.[0] ||
                    sources.github?.data?.location ||
                    sources.angellist?.data?.location ||
                    sources.opencorporates?.data?.registeredAddress ||
                    null,
      offices: sources.website?.data?.contact?.addresses?.slice(1) || [],
    },
    socialMedia: {
      ...sources.website?.data?.socialMedia,
      github: sources.github?.data?.url || sources.website?.data?.socialMedia?.github,
      ...(sources.crunchbase?.data?.website && { 
        website: sources.crunchbase.data.website 
      }),
    },
    contact: {
      emails: sources.website?.data?.contact?.emails || [],
      phones: sources.website?.data?.contact?.phones || [],
      address: sources.website?.data?.contact?.addresses?.[0] ||
               sources.opencorporates?.data?.registeredAddress ||
               null,
    },
    team: sources.website?.data?.team || 
          sources.angellist?.data?.teamMembers || 
          [],
    technologies: {
      detected: [
        ...(sources.website?.data?.technologies || []),
        ...(sources.github?.data?.technologies || []),
      ],
      source: sources.github?.data?.technologies?.length > 0 ? 'github' : 'website',
    },
    funding: sources.crunchbase?.data ? {
      total: sources.crunchbase.data.funding?.total || null,
      lastRound: sources.crunchbase.data.funding?.lastRound || 
                 sources.angellist?.data?.fundingStage ||
                 null,
      valuation: sources.crunchbase.data.valuation || null,
      source: 'crunchbase',
    } : null,
    businessInfo: sources.opencorporates?.data ? {
      registeredName: sources.opencorporates.data.name || null,
      jurisdiction: sources.opencorporates.data.jurisdiction || null,
      registrationNumber: sources.opencorporates.data.companyNumber || null,
      source: 'opencorporates',
    } : null,
  };

  // Apply AI enrichment if enabled
  let finalData = aggregated;
  
  if (process.env.GEMINI_API_KEY) {
    try {
      logger.info(`Applying AI enrichment for ${normalizedQuery}`);
      finalData = await enrichCompanyData(aggregated, normalizedQuery);
    } catch (error) {
      logger.error(`AI enrichment failed: ${error.message}`);
      // Continue with non-enriched data
    }
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);

  return {
    success: Object.values(sourceStatus).some(status => status === 'success'),
    query: normalizedQuery,
    sources: sourceStatus,
    data: finalData,
    scrapedAt: new Date().toISOString(),
    scrapeDuration: `${duration}s`,
  };
}

/**
 * Aggregate person data from multiple sources
 * @param {string} name - Person name
 * @param {string} companyDomain - Company domain
 * @returns {Promise<Object>} - Aggregated person data
 */
async function aggregatePersonData(name, companyDomain) {
  const startTime = Date.now();
  const normalizedDomain = normalizeDomain(companyDomain);
  
  logger.info(`Aggregating person data for: ${name} at ${normalizedDomain}`);

  const sources = {
    companyWebsite: null,
  };

  const sourceStatus = {};

  // Scrape company website for team information
  try {
    const websiteData = await scrapeCompanyWebsite(normalizedDomain);
    sources.companyWebsite = websiteData;
    sourceStatus.companyWebsite = websiteData.success ? 'success' : 'failed';
  } catch (error) {
    logger.error(`Failed to scrape company website: ${error.message}`);
    sourceStatus.companyWebsite = 'error';
  }

  // Find the person in team members
  let personData = null;
  if (sources.companyWebsite?.data?.team) {
    const nameLower = name.toLowerCase();
    personData = sources.companyWebsite.data.team.find(member => 
      member.name.toLowerCase().includes(nameLower) || 
      nameLower.includes(member.name.toLowerCase())
    );
  }

  // Generate possible emails
  const possibleEmails = [];
  if (personData?.possibleEmails) {
    possibleEmails.push(...personData.possibleEmails);
  } else {
    // Generate from name parts
    const nameParts = name.split(' ');
    if (nameParts.length >= 2) {
      const firstName = nameParts[0].toLowerCase();
      const lastName = nameParts[nameParts.length - 1].toLowerCase();
      possibleEmails.push(
        `${firstName}.${lastName}@${normalizedDomain}`,
        `${firstName}@${normalizedDomain}`,
        `${firstName}${lastName}@${normalizedDomain}`,
        `${firstName[0]}${lastName}@${normalizedDomain}`
      );
    }
  }

  const aggregated = {
    name: personData?.name || name,
    email: personData?.email || null,
    possibleEmails: possibleEmails.slice(0, 5),
    position: personData?.title || null,
    company: {
      name: sources.companyWebsite?.data?.name || null,
      domain: normalizedDomain,
    },
    bio: personData?.bio || null,
    image: personData?.image || null,
    socialMedia: personData?.social || {},
  };

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);

  return {
    success: Object.values(sourceStatus).some(status => status === 'success'),
    query: { name, company: normalizedDomain },
    sources: sourceStatus,
    data: aggregated,
    scrapedAt: new Date().toISOString(),
    scrapeDuration: `${duration}s`,
  };
}

/**
 * Enrich domain with additional information
 * @param {string} domain - Domain to enrich
 * @returns {Promise<Object>} - Enriched domain data
 */
async function enrichDomain(domain) {
  const startTime = Date.now();
  const normalizedDomain = normalizeDomain(domain);
  
  logger.info(`Enriching domain: ${normalizedDomain}`);

  // This is essentially the same as aggregateCompanyData
  // but with a different response format
  const result = await aggregateCompanyData(normalizedDomain);
  
  const duration = ((Date.now() - startTime) / 1000).toFixed(2);

  return {
    success: result.success,
    domain: normalizedDomain,
    data: {
      ...result.data,
      isActive: result.success,
      lastChecked: new Date().toISOString(),
    },
    sources: result.sources,
    scrapedAt: result.scrapedAt,
    scrapeDuration: `${duration}s`,
  };
}

/**
 * Merge data from multiple sources with conflict resolution
 * @param {Array<Object>} sources - Array of data sources
 * @param {string} field - Field to merge
 * @returns {*} - Merged data
 */
function mergeField(sources, field) {
  // Priority: most recent, most complete data
  for (const source of sources) {
    if (source?.[field]) {
      return source[field];
    }
  }
  return null;
}

/**
 * Merge arrays from multiple sources
 * @param {Array<Array>} arrays - Arrays to merge
 * @returns {Array} - Merged and deduplicated array
 */
function mergeArrays(...arrays) {
  const merged = [];
  const seen = new Set();

  for (const arr of arrays) {
    if (!Array.isArray(arr)) continue;
    
    for (const item of arr) {
      const key = typeof item === 'object' ? JSON.stringify(item) : item;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    }
  }

  return merged;
}

module.exports = {
  aggregateCompanyData,
  aggregatePersonData,
  enrichDomain,
  mergeField,
  mergeArrays,
};
