const axios = require('axios');
const cheerio = require('cheerio');
const logger = require('../../utils/logger');
const { normalizeDomain, cleanText } = require('../../utils/helpers');
const config = require('../../config');

/**
 * Scrape OpenCorporates for business registration data
 * @param {string} companyName - Company name
 * @returns {Promise<Object>} - Business registration data
 */
async function scrapeOpenCorporates(companyName) {
  const startTime = Date.now();
  
  try {
    // Search for the company
    const searchUrl = `https://opencorporates.com/companies?q=${encodeURIComponent(companyName)}`;
    
    logger.info(`Scraping OpenCorporates: ${searchUrl}`);

    const response = await axios.get(searchUrl, {
      timeout: config.scraping.requestTimeout,
      headers: {
        'User-Agent': config.scraping.userAgent,
        'Accept': 'text/html,application/xhtml+xml',
      },
    });

    const $ = cheerio.load(response.data);

    // Get the first search result
    const firstResult = $('.company_search_result').first();
    
    if (firstResult.length === 0) {
      return {
        success: false,
        error: 'Company not found',
      };
    }

    // Extract company URL
    const companyLink = firstResult.find('a.company_search_result_name').attr('href');
    
    if (!companyLink) {
      return {
        success: false,
        error: 'No company link found',
      };
    }

    // Get full company page
    const companyUrl = `https://opencorporates.com${companyLink}`;
    const companyResponse = await axios.get(companyUrl, {
      timeout: config.scraping.requestTimeout,
      headers: {
        'User-Agent': config.scraping.userAgent,
        'Accept': 'text/html,application/xhtml+xml',
      },
    });

    const $page = cheerio.load(companyResponse.data);

    const data = {
      url: companyUrl,
      name: $page('h1.wrapping_heading').text().trim() || 
            $page('.company_name').text().trim(),
      registeredName: null,
      companyNumber: null,
      jurisdiction: null,
      incorporationDate: null,
      companyType: null,
      status: null,
      registeredAddress: null,
      officers: [],
    };

    // Extract company details from the attributes table
    $page('.attributes dt').each((i, elem) => {
      const label = $page(elem).text().trim().toLowerCase();
      const value = $page(elem).next('dd').text().trim();

      if (label.includes('company number') || label.includes('registration number')) {
        data.companyNumber = value;
      } else if (label.includes('jurisdiction')) {
        data.jurisdiction = value;
      } else if (label.includes('incorporation') || label.includes('registered')) {
        data.incorporationDate = value;
      } else if (label.includes('company type')) {
        data.companyType = value;
      } else if (label.includes('status')) {
        data.status = value;
      } else if (label.includes('registered address') || label.includes('address')) {
        data.registeredAddress = cleanText(value);
      }
    });

    // Extract officers/directors
    $page('.officer').each((i, elem) => {
      const $officer = $page(elem);
      const name = $officer.find('.officer_name').text().trim();
      const position = $officer.find('.position').text().trim();
      
      if (name) {
        data.officers.push({
          name,
          position,
        });
      }
    });

    // Limit officers to top 10
    data.officers = data.officers.slice(0, 10);

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    return {
      success: true,
      data,
      duration: `${duration}s`,
    };

  } catch (error) {
    logger.error(`Error scraping OpenCorporates for ${companyName}:`, error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Search OpenCorporates and get basic info
 * @param {string} companyName - Company name
 * @returns {Promise<Object|null>} - Basic company info or null
 */
async function searchOpenCorporates(companyName) {
  try {
    const searchUrl = `https://opencorporates.com/companies?q=${encodeURIComponent(companyName)}`;
    
    const response = await axios.get(searchUrl, {
      timeout: config.scraping.requestTimeout,
      headers: {
        'User-Agent': config.scraping.userAgent,
      },
    });

    const $ = cheerio.load(response.data);
    const firstResult = $('.company_search_result').first();
    
    if (firstResult.length === 0) {
      return null;
    }

    return {
      name: firstResult.find('.company_search_result_name').text().trim(),
      jurisdiction: firstResult.find('.jurisdiction').text().trim(),
      companyNumber: firstResult.find('.company_number').text().trim(),
      status: firstResult.find('.status').text().trim(),
    };

  } catch (error) {
    logger.debug(`OpenCorporates search error for ${companyName}: ${error.message}`);
    return null;
  }
}

module.exports = {
  scrapeOpenCorporates,
  searchOpenCorporates,
};
