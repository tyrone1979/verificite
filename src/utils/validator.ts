import type { Reference, VerificationResult, VerificationStatus, ValidationReport } from '@/types/reference';
import * as crossref from './crossref';
import { calculateTitleSimilarity } from './crossref';
import * as openalex from './openalex';
import * as s2 from './semanticScholar';
import * as arxiv from './arxiv';
import { detectResearchUrl, detectPublisherUrl, detectConferenceUrl } from './urlVerifier';

export interface ValidatorOptions {
  useMultipleSources?: boolean;
  onProgress?: (current: number, total: number, result: VerificationResult) => void;
}

const DEFAULT_OPTIONS: ValidatorOptions = {
  useMultipleSources: true,
};

/**
 * 验证单个参考文献
 * 查询 CrossRef + OpenAlex + Semantic Scholar
 * 任一数据源确认存在即为 VERIFIED，否则为 SUSPICIOUS
 */
export async function verifyReference(
  ref: Reference,
  options: ValidatorOptions = {}
): Promise<VerificationResult> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const sources: { name: string; exists: boolean; error?: string; apiCallSuccess?: boolean; errorType?: string }[] = [];

  let crossrefResult: crossref.CrossRefResult | null = null;
  let openalexResult: openalex.OpenAlexResult | null = null;
  let s2Result: s2.S2Result | null = null;
  let arxivResult: arxiv.ArXivResult | null = null;

  // URL 检测
  const urlCheck = detectResearchUrl(ref.rawText);
  const publisherCheck = detectPublisherUrl(ref.rawText);
  const conferenceCheck = detectConferenceUrl(ref.rawText);

  // arXiv ID 检测
  const arxivId = arxiv.extractArXivId(ref.rawText) || arxiv.extractArXivId(ref.title);

  // 1. DOI 验证
  if (ref.doi) {
    // CrossRef DOI
    try {
      crossrefResult = await crossref.checkByDOI(ref.doi);
      if (crossrefResult.exists && crossrefResult.realAuthors && crossrefResult.realAuthors.length > 0) {
        crossrefResult.authorMatch = crossref.checkAuthorMatch(ref.author, crossrefResult.realAuthors);
      }
      // 验证 DOI 结果的 title 是否与输入匹配（防止 DOI 对应错误论文）
      if (crossrefResult.exists && crossrefResult.realTitle && crossrefResult.realTitle.length >= 5) {
        const sim = calculateTitleSimilarity(ref.title, crossrefResult.realTitle);
        if (sim < 0.5) {
          // DOI 返回了错误的论文（可能是 DOI 被重新分配或数据集 DOI）
          console.warn(`CrossRef DOI mismatch: input="${ref.title}" vs api="${crossrefResult.realTitle}" (sim=${sim.toFixed(2)})`);
          crossrefResult.exists = false;
          crossrefResult.errorType = 'invalid_doi';
        } else {
          crossrefResult.titleSimilarity = sim;
        }
      } else if (crossrefResult.exists) {
        crossrefResult.realTitle = ref.title;
        crossrefResult.titleSimilarity = 1.0;
      }
      sources.push({
        name: 'CrossRef(DOI)',
        exists: crossrefResult.exists,
        apiCallSuccess: crossrefResult.apiCallSuccess,
        errorType: crossrefResult.errorType,
      });
    } catch (e) {
      sources.push({ name: 'CrossRef(DOI)', exists: false, apiCallSuccess: false, errorType: 'exception' });
    }

    // OpenAlex DOI
    if (opts.useMultipleSources) {
      try {
        openalexResult = await openalex.checkByDOI(ref.doi);
        if (openalexResult.exists && openalexResult.realAuthors && openalexResult.realAuthors.length > 0) {
          openalexResult.authorMatch = openalex.checkAuthorMatch(ref.author, openalexResult.realAuthors);
        }
        if (openalexResult.exists && openalexResult.realTitle && openalexResult.realTitle.length >= 5) {
          const sim = calculateTitleSimilarity(ref.title, openalexResult.realTitle);
          if (sim < 0.5) {
            console.warn(`OpenAlex DOI mismatch: input="${ref.title}" vs api="${openalexResult.realTitle}" (sim=${sim.toFixed(2)})`);
            openalexResult.exists = false;
            openalexResult.errorType = 'invalid_doi';
          } else {
            openalexResult.titleSimilarity = sim;
          }
        } else if (openalexResult.exists) {
          openalexResult.realTitle = ref.title;
          openalexResult.titleSimilarity = 1.0;
        }
        sources.push({
          name: 'OpenAlex(DOI)',
          exists: openalexResult.exists,
          apiCallSuccess: openalexResult.apiCallSuccess,
          errorType: openalexResult.errorType,
        });
      } catch (e) {
        sources.push({ name: 'OpenAlex(DOI)', exists: false, apiCallSuccess: false, errorType: 'exception' });
      }
    }

    // Semantic Scholar DOI
    if (opts.useMultipleSources) {
      try {
        s2Result = await s2.checkByDOI(ref.doi);
        if (s2Result.exists && s2Result.realAuthors && s2Result.realAuthors.length > 0) {
          s2Result.authorMatch = crossref.checkAuthorMatch(ref.author, s2Result.realAuthors);
        }
        if (s2Result.exists && s2Result.realTitle && s2Result.realTitle.length >= 5) {
          const sim = calculateTitleSimilarity(ref.title, s2Result.realTitle);
          if (sim < 0.5) {
            console.warn(`S2 DOI mismatch: input="${ref.title}" vs api="${s2Result.realTitle}" (sim=${sim.toFixed(2)})`);
            s2Result.exists = false;
            s2Result.errorType = 'invalid_doi';
          } else {
            s2Result.titleSimilarity = sim;
          }
        } else if (s2Result.exists) {
          s2Result.realTitle = ref.title;
          s2Result.titleSimilarity = 1.0;
        }
        sources.push({
          name: 'SemanticScholar(DOI)',
          exists: s2Result.exists,
          apiCallSuccess: s2Result.apiCallSuccess,
          errorType: s2Result.errorType,
        });
      } catch (e) {
        sources.push({ name: 'SemanticScholar(DOI)', exists: false, apiCallSuccess: false, errorType: 'exception' });
      }
    }
  }

  // 2. arXiv ID 验证
  if (arxivId) {
    arxivResult = await arxiv.verifyArXivId(arxivId, ref.title);
    sources.push({ name: 'arXiv(ID)', exists: arxivResult.exists, apiCallSuccess: true, errorType: 'none' });
  }

  // 3. 标题+作者搜索（DOI 验证未通过时）
  if (!crossrefResult?.exists) {
    try {
      crossrefResult = await crossref.checkByTitleAndAuthor(ref.title, ref.author);
      sources.push({
        name: 'CrossRef(Title+Author)',
        exists: crossrefResult.exists,
        apiCallSuccess: crossrefResult.apiCallSuccess,
        errorType: crossrefResult.errorType,
      });
    } catch (e) {
      sources.push({ name: 'CrossRef(Title+Author)', exists: false, apiCallSuccess: false, errorType: 'exception' });
    }
  }

  if (opts.useMultipleSources && !openalexResult?.exists) {
    try {
      openalexResult = await openalex.checkByTitleAndAuthor(ref.title, ref.author);
      sources.push({
        name: 'OpenAlex(Title+Author)',
        exists: openalexResult.exists,
        apiCallSuccess: openalexResult.apiCallSuccess,
        errorType: openalexResult.errorType,
      });
    } catch (e) {
      sources.push({ name: 'OpenAlex(Title+Author)', exists: false, apiCallSuccess: false, errorType: 'exception' });
    }
  }

  if (opts.useMultipleSources && !s2Result?.exists) {
    try {
      s2Result = await s2.checkByTitleAndAuthor(ref.title, ref.author);
      sources.push({
        name: 'SemanticScholar(Title+Author)',
        exists: s2Result.exists,
        apiCallSuccess: s2Result.apiCallSuccess,
        errorType: s2Result.errorType,
      });
    } catch (e) {
      sources.push({ name: 'SemanticScholar(Title+Author)', exists: false, apiCallSuccess: false, errorType: 'exception' });
    }
  }

  // 4. 选择最佳结果（有任一数据源确认存在即为 VERIFIED）
  const best = selectBestResult(crossrefResult, openalexResult, s2Result, arxivResult);

  // 5. 判断状态：任一数据源确认存在 + 作者不强制不匹配 = VERIFIED
  const hasVerifiedSource = sources.some(s => s.exists);
  const authorMismatch = best.authorMatch === false;

  let status: VerificationStatus;
  if (hasVerifiedSource && !authorMismatch) {
    status = 'VERIFIED';
  } else {
    status = 'SUSPICIOUS';
  }

  return {
    reference: ref,
    status,
    sources: sources.map(s => ({ name: s.name, exists: s.exists, apiCallSuccess: s.apiCallSuccess, errorType: s.errorType, error: s.error })),
    realTitle: best.realTitle,
    realAuthors: best.realAuthors,
    realJournal: best.realJournal,
    realYear: best.realYear,
    doi: best.doi,
    url: publisherCheck.url || urlCheck.url || conferenceCheck.url || best.url,
    titleSimilarity: best.titleSimilarity,
    authorMatch: best.authorMatch,
  };
}

/**
 * 选择最佳数据源结果
 */
function selectBestResult(
  cr: crossref.CrossRefResult | null,
  oa: openalex.OpenAlexResult | null,
  s2r: s2.S2Result | null,
  ar: arxiv.ArXivResult | null,
) {
  const candidates = [
    { r: cr, t: 'cr' as const },
    { r: oa, t: 'oa' as const },
    { r: s2r, t: 's2' as const },
    { r: ar, t: 'ar' as const },
  ].filter(c => c.r?.exists);

  if (candidates.length === 0) {
    return { titleSimilarity: 0, authorMatch: undefined };
  }

  // 优先选有作者匹配的，其次选 titleSimilarity 最高的
  candidates.sort((a, b) => {
    const scoreA = (a.r!.authorMatch ? 100 : 0) + (a.r!.titleSimilarity || 0) * 100;
    const scoreB = (b.r!.authorMatch ? 100 : 0) + (b.r!.titleSimilarity || 0) * 100;
    return scoreB - scoreA;
  });

  const best = candidates[0].r!;
  const type = candidates[0].t;

  return {
    titleSimilarity: best.titleSimilarity || 0,
    authorMatch: best.authorMatch,
    realTitle: best.realTitle,
    realAuthors: best.realAuthors,
    realJournal: type === 'cr' ? (best as crossref.CrossRefResult).realJournal : undefined,
    realYear: best.realYear,
    doi: 'doi' in best ? (best as crossref.CrossRefResult | s2.S2Result).doi : undefined,
    url: 'url' in best && best.url ? best.url : undefined,
  };
}

/**
 * 批量验证
 */
export async function verifyReferences(
  refs: Reference[],
  options: ValidatorOptions = {}
): Promise<ValidationReport> {
  const results: VerificationResult[] = [];
  let verified = 0;
  let suspicious = 0;

  for (let i = 0; i < refs.length; i++) {
    const ref = refs[i];

    const pending: VerificationResult = {
      reference: ref,
      status: 'SUSPICIOUS',
      sources: [],
    };
    options.onProgress?.(i, refs.length, pending);

    try {
      const result = await verifyReference(ref, options);
      results.push(result);
      if (result.status === 'VERIFIED') verified++;
      else suspicious++;
      options.onProgress?.(i + 1, refs.length, result);
    } catch (error) {
      const errResult: VerificationResult = {
        reference: ref,
        status: 'SUSPICIOUS',
        sources: [{ name: 'Error', exists: false }],
      };
      results.push(errResult);
      suspicious++;
      options.onProgress?.(i + 1, refs.length, errResult);
    }

    if (i < refs.length - 1) {
      await new Promise(r => setTimeout(r, 200));
    }
  }

  return { total: refs.length, verified, suspicious, results };
}

/**
 * 生成文本报告
 */
export function generateReport(report: ValidationReport): string {
  const lines: string[] = [];
  lines.push('='.repeat(60));
  lines.push('           Reference Verification Report / 参考文献验证报告');
  lines.push('='.repeat(60));
  lines.push('');
  lines.push(`Total / 总计:     ${report.total}`);
  lines.push(`Verified / 已验证: ${report.verified}`);
  lines.push(`Suspicious / 存疑: ${report.suspicious}`);
  lines.push('');

  for (let i = 0; i < report.results.length; i++) {
    const r = report.results[i];
    const ref = r.reference;
    const icon = r.status === 'VERIFIED' ? '✅' : '⚠️';
    lines.push(`[${i + 1}] ${icon} ${ref.title}`);
    lines.push(`    Authors / 作者: ${ref.author}`);
    if (r.titleSimilarity !== undefined) {
      lines.push(`    Title Match / 标题匹配: ${(r.titleSimilarity * 100).toFixed(0)}%`);
    }
    if (r.authorMatch !== undefined) {
      lines.push(`    Author Match / 作者匹配: ${r.authorMatch ? 'Yes / 是' : 'No / 否'}`);
    }
    if (r.realTitle && r.realTitle !== ref.title) {
      lines.push(`    DB Title / 数据库标题: ${r.realTitle}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * 生成 JSON 报告
 */
export function generateJSONReport(report: ValidationReport): string {
  return JSON.stringify(report, null, 2);
}
