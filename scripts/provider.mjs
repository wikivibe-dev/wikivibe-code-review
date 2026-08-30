import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export class GitHubProvider {
  constructor({ gh = 'gh', env = process.env, retries = 3 } = {}) { this.gh = gh; this.env = env; this.retries = retries; }
  async request(endpoint, { method = 'GET', fields = {}, headers = [] } = {}) {
    for (let attempt = 0; ; attempt += 1) { const args = ['api', endpoint, '--method', method, ...headers.flatMap((h) => ['-H', h])]; for (const [key, value] of Object.entries(fields)) args.push('-f', `${key}=${value}`); try { const { stdout } = await execFileAsync(this.gh, args, { env: this.env, maxBuffer: 50 * 1024 * 1024 }); return stdout.trim() ? JSON.parse(stdout) : null; } catch (error) { if (attempt >= this.retries || !/429|rate limit|timed out|ECONNRESET/i.test(`${error.stderr ?? ''} ${error.message}`)) throw new Error(`GitHub API request failed (${endpoint}): ${error.stderr?.trim() || error.message}`, { cause: error }); await sleep(2 ** attempt * 1000); } }
  }
  async paged(endpoint) { const args = ['api', `${endpoint}${endpoint.includes('?') ? '&' : '?'}per_page=100`, '--paginate', '--slurp']; try { const { stdout } = await execFileAsync(this.gh, args, { env: this.env, maxBuffer: 50 * 1024 * 1024 }); const parsed = JSON.parse(stdout); return Array.isArray(parsed) ? parsed.flat() : []; } catch (error) { throw new Error(`GitHub API request failed (${endpoint}): ${error.stderr?.trim() || error.message}`, { cause: error }); } }
  async getFiles(owner, repo, number) { return this.paged(`/repos/${owner}/${repo}/pulls/${number}/files`); }
  async getDiff(owner, repo, number) { const { stdout } = await execFileAsync(this.gh, ['api', `/repos/${owner}/${repo}/pulls/${number}`, '-H', 'Accept: application/vnd.github.diff'], { env: this.env, maxBuffer: 100 * 1024 * 1024 }); return stdout; }
  async getCommits(owner, repo, number) { return this.paged(`/repos/${owner}/${repo}/pulls/${number}/commits`); }
  async getReviews(owner, repo, number) { return this.paged(`/repos/${owner}/${repo}/pulls/${number}/reviews`); }
  async getReviewComments(owner, repo, number) { return this.paged(`/repos/${owner}/${repo}/pulls/${number}/comments`); }
  async getMe() { return this.request('/user'); }
  async createPendingReview(owner, repo, number, body = '') { return this.request(`/repos/${owner}/${repo}/pulls/${number}/reviews`, { method: 'POST', fields: { body, event: 'PENDING' } }); }
  async addPendingComment(owner, repo, number, reviewId, body, commitId, path, line, side = 'RIGHT', startLine, startSide) { const fields = { body, commit_id: commitId, pull_request_review_id: String(reviewId), path, line: String(line), side }; if (startLine) { fields.start_line = String(startLine); fields.start_side = startSide ?? side; } return this.request(`/repos/${owner}/${repo}/pulls/${number}/comments`, { method: 'POST', fields }); }
  async submitReview(owner, repo, number, reviewId, event, body = '') { return this.request(`/repos/${owner}/${repo}/pulls/${number}/reviews/${reviewId}`, { method: 'PUT', fields: { event, body } }); }
  async deletePendingReview(owner, repo, number, reviewId) { return this.request(`/repos/${owner}/${repo}/pulls/${number}/reviews/${reviewId}`, { method: 'DELETE' }); }
  async getReviewThreads(owner, repo, number) { const query = 'query($owner:String!,$repo:String!,$number:Int!){repository(owner:$owner,name:$repo){pullRequest(number:$number){reviewThreads(first:100){nodes{id isResolved isOutdated comments(first:1){nodes{databaseId body path line side author{login}}}}}}}}'; const { stdout } = await execFileAsync(this.gh, ['api', 'graphql', '-f', `query=${query}`, '-f', `owner=${owner}`, '-f', `repo=${repo}`, '-F', `number=${number}`], { env: this.env, maxBuffer: 50 * 1024 * 1024 }); return JSON.parse(stdout).data?.repository?.pullRequest?.reviewThreads?.nodes ?? []; }
  async getFiles(owner, repo, number) { return this.paged(`/repos/${owner}/${repo}/pulls/${number}/files`); }
  async getDiff(owner, repo, number) { const { stdout } = await execFileAsync(this.gh, ['api', `/repos/${owner}/${repo}/pulls/${number}`, '-H', 'Accept: application/vnd.github.diff'], { env: this.env, maxBuffer: 100 * 1024 * 1024 }); return stdout; }
  async getCommits(owner, repo, number) { return this.paged(`/repos/${owner}/${repo}/pulls/${number}/commits`); }
  async getReviews(owner, repo, number) { return this.paged(`/repos/${owner}/${repo}/pulls/${number}/reviews`); }
  async getReviewComments(owner, repo, number) { return this.paged(`/repos/${owner}/${repo}/pulls/${number}/comments`); }
  async getMe() { return this.request('/user'); }
  async createPendingReview(owner, repo, number, body = '') { return this.request(`/repos/${owner}/${repo}/pulls/${number}/reviews`, { method: 'POST', fields: { body, event: 'PENDING' } }); }
  async addPendingComment(owner, repo, number, reviewId, body, commitId, path, line, side = 'RIGHT', startLine, startSide) { const fields = { body, commit_id: commitId, path, line: String(line), side }; if (startLine) { fields.start_line = String(startLine); fields.start_side = startSide ?? side; } return this.request(`/repos/${owner}/${repo}/pulls/${number}/reviews/${reviewId}/comments`, { method: 'POST', fields }); }
  async submitReview(owner, repo, number, reviewId, event, body = '') { return this.request(`/repos/${owner}/${repo}/pulls/${number}/reviews/${reviewId}/events`, { method: 'POST', fields: { event, body } }); }
}
export function createGitHubProvider(options) { return new GitHubProvider(options); }
