// 参考文献相关类型定义

export interface Reference {
  id: string;
  author: string;
  year: string;
  title: string;
  journal?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  doi?: string;
  rawText: string;
}

export interface VerificationSource {
  name: string;
  exists: boolean;
  url?: string;
  error?: string;
  /** API 调用是否成功（即使未找到匹配） */
  apiCallSuccess?: boolean;
  /** 错误分类: network|cors|timeout|rate_limit|server_error|unknown */
  errorType?: string;
}

export type VerificationStatus = 'VERIFIED' | 'SUSPICIOUS';

export interface VerificationResult {
  reference: Reference;
  status: VerificationStatus;
  sources: VerificationSource[];
  realTitle?: string;
  realAuthors?: string[];
  realJournal?: string;
  realYear?: string;
  doi?: string;
  url?: string;
  /** 标题相似度 (0-1) */
  titleSimilarity?: number;
  /** 作者是否匹配 (true=匹配, false=不匹配, undefined=无法比较) */
  authorMatch?: boolean | undefined;
}

export interface ValidationReport {
  total: number;
  verified: number;
  suspicious: number;
  results: VerificationResult[];
}

export interface HeuristicScore {
  score: number;
  maxScore: number;
  confidence: number;
  details: string[];
}
