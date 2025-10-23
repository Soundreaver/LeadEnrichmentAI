const axios = require('axios');
const cheerio = require('cheerio');
const logger = require('../../utils/logger');
const { sleep, normalizeDomain } = require('../../utils/helpers');
const config = require('../../config');

/**
 * Scrape GitHub organization page
 * @param {string} companyName - Company name or domain
 * @returns {Promise<Object>} - GitHub data
 */
async function scrapeGitHub(companyName) {
  const startTime = Date.now();
  
  try {
    // Normalize company name for GitHub URL
    const orgName = companyName.toLowerCase().replace(/\.(com|io|net|org)$/, '');
    const githubUrl = `https://github.com/${orgName}`;
    
    logger.info(`Scraping GitHub: ${githubUrl}`);

    const response = await axios.get(githubUrl, {
      timeout: config.scraping.requestTimeout,
      headers: {
        'User-Agent': config.scraping.userAgent,
        'Accept': 'text/html,application/xhtml+xml',
      },
      validateStatus: (status) => status === 200 || status === 404,
    });

    if (response.status === 404) {
      return {
        success: false,
        error: 'Organization not found',
        url: githubUrl,
      };
    }

    const $ = cheerio.load(response.data);

    // Extract organization data
    const data = {
      url: githubUrl,
      name: $('h1[itemprop="name"]').text().trim() || 
            $('.h1.lh-condensed').text().trim() ||
            orgName,
      description: $('div[data-repository-hovercards-enabled] p').first().text().trim() ||
                   $('.markdown-body p').first().text().trim(),
      website: $('a[itemprop="url"]').attr('href') || null,
      location: $('[itemprop="location"]').text().trim() || null,
      email: $('[itemprop="email"]').text().trim() || null,
    };

    // Extract repository count
    const repoText = $('a[data-tab-item="repositories"] span').text().trim();
    data.repositories = parseInt(repoText) || 0;

    // Extract people/member count
    const peopleText = $('a[data-tab-item="people"] span').text().trim();
    data.members = parseInt(peopleText) || 0;

    // Try to get popular repositories and detect technologies
    const technologies = new Set();
    const repos = [];

    $('div[data-filterable-for="your-repos-filter"] li').slice(0, 10).each((i, elem) => {
      const $repo = $(elem);
      const repoName = $repo.find('a[itemprop="name codeRepository"]').text().trim();
      const repoDesc = $repo.find('p[itemprop="description"]').text().trim();
      const repoLang = $repo.find('[itemprop="programmingLanguage"]').text().trim();
      
      if (repoName) {
        repos.push({
          name: repoName,
          description: repoDesc,
          language: repoLang,
        });
      }

      if (repoLang) {
        technologies.add(repoLang);
      }
    });

    // Also check pinned repositories
    $('.pinned-item-list-item').each((i, elem) => {
      const $repo = $(elem);
      const lang = $repo.find('[itemprop="programmingLanguage"]').text().trim();
      if (lang) technologies.add(lang);
    });

    data.technologies = Array.from(technologies);
    data.topRepositories = repos;

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    return {
      success: true,
      data,
      duration: `${duration}s`,
    };

  } catch (error) {
    logger.error(`Error scraping GitHub for ${companyName}:`, error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Get GitHub API data (no authentication, limited)
 * @param {string} orgName - Organization name
 * @returns {Promise<Object>} - GitHub API data
 */
async function getGitHubApiData(orgName) {
  try {
    const apiUrl = `https://api.github.com/orgs/${orgName}`;
    
    const response = await axios.get(apiUrl, {
      timeout: config.scraping.requestTimeout,
      headers: {
        'User-Agent': config.scraping.userAgent,
        'Accept': 'application/vnd.github.v3+json',
      },
      validateStatus: (status) => status === 200 || status === 404,
    });

    if (response.status === 404) {
      return null;
    }

    const data = response.data;

    return {
      name: data.name || data.login,
      description: data.description,
      website: data.blog,
      location: data.location,
      email: data.email,
      publicRepos: data.public_repos,
      followers: data.followers,
      following: data.following,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
      twitter: data.twitter_username,
    };

  } catch (error) {
    logger.debug(`GitHub API error for ${orgName}: ${error.message}`);
    return null;
  }
}

module.exports = {
  scrapeGitHub,
  getGitHubApiData,
};
