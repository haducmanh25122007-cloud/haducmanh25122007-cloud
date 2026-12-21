import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const configPath = join(__dirname, 'config.json');
const outDir = join(__dirname, 'data');
const outPath = join(outDir, 'github.json');

const config = JSON.parse(readFileSync(configPath, 'utf8'));
const username = config.username;
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('No GITHUB_TOKEN provided. Skipping GitHub GraphQL fetch.');
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    pullRequests(states: [OPEN, CLOSED, MERGED]) {
      totalCount
    }
    issues(states: [OPEN, CLOSED]) {
      totalCount
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': `${username}-profile-cards`
  },
  body: JSON.stringify({ query, variables: { login: username } })
});

if (!res.ok) {
  const body = await res.text();
  throw new Error(`GitHub GraphQL error ${res.status}: ${body}`);
}

const json = await res.json();
if (json.errors && !json.data?.user) {
  throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
}

const user = json.data.user;
if (!user) {
  throw new Error(`User ${username} not found`);
}

const repos = user.repositories.nodes || [];
const stars = repos.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);

const langMap = new Map();
for (const repo of repos) {
  for (const edge of repo.languages?.edges || []) {
    const name = edge.node?.name;
    if (!name) continue;
    const prev = langMap.get(name) || { name, color: edge.node?.color || '#39d353', bytes: 0 };
    prev.bytes += edge.size || 0;
    langMap.set(name, prev);
  }
}

const totalBytes = Array.from(langMap.values()).reduce((s, l) => s + l.bytes, 0) || 1;
const languages = Array.from(langMap.values())
  .sort((a, b) => b.bytes - a.bytes)
  .map(l => ({
    name: l.name,
    color: l.color,
    bytes: l.bytes,
    percent: Number(((l.bytes / totalBytes) * 100).toFixed(2))
  }));

const weeks = user.contributionsCollection.contributionCalendar.weeks || [];
const allDays = weeks.flatMap(w => w.contributionDays || []).sort((a, b) => a.date.localeCompare(b.date));

let longest = { count: 0, start: null, end: null };
let runCount = 0;
let runStart = null;
for (const day of allDays) {
  if (day.contributionCount > 0) {
    if (runCount === 0) runStart = day.date;
    runCount++;
    if (runCount > longest.count) {
      longest = { count: runCount, start: runStart, end: day.date };
    }
  } else {
    runCount = 0;
    runStart = null;
  }
}

let current = { count: 0, start: null, end: null };
if (allDays.length > 0) {
  let idx = allDays.length - 1;
  if (allDays[idx].contributionCount === 0 && idx > 0 && allDays[idx - 1].contributionCount > 0) {
    idx--;
  }
  let end = null;
  let start = null;
  while (idx >= 0 && allDays[idx].contributionCount > 0) {
    if (!end) end = allDays[idx].date;
    start = allDays[idx].date;
    current.count++;
    idx--;
  }
  current.start = start;
  current.end = end;
}

const output = {
  fetchedAt: new Date().toISOString(),
  username: user.login,
  stats: {
    commits: (user.contributionsCollection.totalCommitContributions || 0) + (user.contributionsCollection.restrictedContributionsCount || 0),
    prs: user.pullRequests.totalCount || 0,
    issues: user.issues.totalCount || 0,
    stars,
    repos: user.repositories.totalCount || 0,
    followers: user.followers.totalCount || 0
  },
  languages,
  calendar: {
    totalContributions: user.contributionsCollection.contributionCalendar.totalContributions || 0,
    currentStreak: current,
    longestStreak: longest,
    weeks
  }
};

mkdirSync(outDir, { recursive: true });
writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n', 'utf8');
console.log(`Saved GitHub stats for ${username} to ${outPath}`);
