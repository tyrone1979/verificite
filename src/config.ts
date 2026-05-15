// API Configuration / API 配置
// Edit this file to change API credentials / 修改此文件以更改 API 凭据

export const CONFIG = {
  // CrossRef & OpenAlex polite pool email / 礼貌池邮箱
  // Using a shared email helps API providers track usage and prioritize requests
  EMAIL: 'tyrone197913@hotmail.com',

  // Semantic Scholar API Key / S2 API 密钥
  // Get your own key at: https://www.semanticscholar.org/product/api
  S2_API_KEY: 's2k-V3tc7qRiHxkdJEYc56n3AEKbfPf2n4jEM6NqCwWW',

  // User-Agent string for API requests / User-Agent 请求头
  get USER_AGENT() {
    return `ReferenceVerifier/1.0 (mailto:${this.EMAIL})`;
  },
} as const;
