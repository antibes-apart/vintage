'use strict';

const BUSINESS_AGENT_URL = 'https://chatgpt.com/b/cookandcollect-eu';

function renderBusinessAgentNavItem() {
  return `<li data-cc-business-agent><a href="${BUSINESS_AGENT_URL}">ChatGPT</a></li>`;
}

module.exports = {BUSINESS_AGENT_URL, renderBusinessAgentNavItem};
