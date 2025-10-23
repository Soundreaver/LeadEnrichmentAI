const { cleanText, isLikelyPersonName } = require('../../utils/helpers');
const { extractEmails, generatePossibleEmails } = require('../extractors/emailExtractor');

/**
 * Extract member information from a team card element
 * @param {Object} $ - Cheerio object
 * @param {Object} $elem - Cheerio element
 * @returns {Object|null} - Member information
 */
function extractMemberInfo($, $elem) {
  const member = {
    name: null,
    title: null,
    bio: null,
    image: null,
    email: null,
    social: {},
    possibleEmails: [],
  };

  // Extract name - try multiple selectors
  const nameSelectors = [
    '[class*="name"]',
    'h2', 'h3', 'h4',
  ];

  for (const selector of nameSelectors) {
    const nameElem = $elem.find(selector).first();
    if (nameElem.length) {
      const nameText = cleanText(nameElem.text());
      if (nameText && nameText.length > 0 && nameText.length < 50 && isLikelyPersonName(nameText)) {
        member.name = nameText;
        break;
      }
    }
  }

  // If no name found, skip
  if (!member.name) {
    return null;
  }

  // Extract title/role
  const titleSelectors = [
    '[class*="title"]',
    '[class*="role"]',
    '[class*="position"]',
    'p',
  ];

  for (const selector of titleSelectors) {
    const titleElem = $elem.find(selector).first();
    if (titleElem.length) {
      const titleText = cleanText(titleElem.text());
      if (titleText && titleText !== member.name && titleText.length < 100) {
        member.title = titleText;
        break;
      }
    }
  }

  // Extract bio
  const bioSelectors = [
    '[class*="bio"]',
    '[class*="description"]',
  ];

  for (const selector of bioSelectors) {
    const bioElem = $elem.find(selector).first();
    if (bioElem.length) {
      const bioText = cleanText(bioElem.text());
      if (bioText && bioText !== member.name && bioText !== member.title && bioText.length > 20) {
        member.bio = bioText.substring(0, 500);
        break;
      }
    }
  }

  // Extract image
  const imgElem = $elem.find('img').first();
  if (imgElem.length) {
    member.image = imgElem.attr('src') || imgElem.attr('data-src');
  }

  // Extract email
  const elemHtml = $elem.html();
  const emails = extractEmails(elemHtml);
  if (emails.length > 0) {
    member.email = emails[0];
  }

  // Extract social links
  $elem.find('a[href]').each((i, link) => {
    const href = $(link).attr('href');
    if (!href) return;

    if (href.includes('linkedin.com')) {
      member.social.linkedin = href;
    } else if (href.includes('twitter.com') || href.includes('x.com')) {
      member.social.twitter = href;
    } else if (href.includes('github.com')) {
      member.social.github = href;
    }
  });

  return member;
}

/**
 * Parse team members from HTML
 * @param {Object} $ - Cheerio object
 * @param {string} domain - Company domain for email generation
 * @returns {Array<Object>} - Team members
 */
function parseTeamMembers($, domain) {
  const team = [];
  const seen = new Set();

  // Common selectors for team member sections
  const selectors = [
    '.team-member',
    '.employee-card',
    '.person-card',
    '.staff-member',
    '[class*="team-member"]',
    '[class*="team-card"]',
  ];

  for (const selector of selectors) {
    $(selector).each((i, elem) => {
      const member = extractMemberInfo($, $(elem));
      
      // Validate that this is actually a person
      if (member && member.name && !seen.has(member.name.toLowerCase())) {
        seen.add(member.name.toLowerCase());
        
        // Generate possible emails if we have a domain
        if (domain) {
          member.possibleEmails = generatePossibleEmails(member.name, domain);
        }
        
        team.push(member);
      }
    });

    // If we found team members with this selector, stop
    if (team.length > 0) {
      break;
    }
  }

  return team.slice(0, 20); // Limit to 20 team members
}

module.exports = {
  parseTeamMembers,
  extractMemberInfo,
};
