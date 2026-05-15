import type { Reference, HeuristicScore } from '@/types/reference';

/**
 * 已知期刊名称列表 - 用于启发式检查
 */
const KNOWN_JOURNALS = [
  'nature', 'science', 'cell', 'ieee', 'acm', 'elsevier', 'springer',
  'lancet', 'nejm', 'jama', 'bmj', 'pnas',
  'neurips', 'icml', 'iclr', 'cvpr', 'iccv', 'eccv', 'acl', 'emnlp',
  'naacl', 'coling', 'aaai', 'ijcai', 'kdd', 'sigir', 'www',
  'journal of machine learning research', 'jmlr',
  'transactions on', 'proceedings of', 'conference on',
  'review', 'letters', 'communications', 'advances in',
  'arxiv', 'preprint',
  // MDPI 期刊
  'drones', 'algorithms', 'sensors', 'remote sensing', 'electronics',
  'entropy', 'information', 'mathematics', 'symmetry', 'applied sciences',
  'energies', 'future internet', 'machine learning and knowledge extraction',
  // 其他知名出版商期刊
  'plos', 'frontiers in', 'bmc', 'hindawi',
];

/**
 * 可疑模式列表
 */
const SUSPICIOUS_PATTERNS = [
  // 过于通用的标题模式
  /^\s*(a|an|the)\s+(study|research|investigation|analysis|review)\s+of\s+/i,
  // 全大写标题
  /^[A-Z\s]{20,}$/,
  // 包含明显占位符文本
  /xxx|placeholder|sample|test|dummy/i,
  // 年份在未来
  /(202[7-9]|203\d)/,
];

/**
 * 对无法通过 API 确认的文献进行启发式检查
 */
export function heuristicCheck(ref: Reference): HeuristicScore {
  let score = 0;
  const maxScore = 10;
  const details: string[] = [];

  // 1. 检查标题长度是否合理 (通常真实论文标题在 30-200 字符之间)
  const titleLength = ref.title.length;
  if (titleLength >= 15 && titleLength <= 200) {
    score += 1;
    details.push('标题长度合理');
  } else {
    details.push(titleLength < 15 ? '标题过短，可能不完整' : '标题过长，可能包含多余信息');
  }

  // 2. 检查标题是否包含专业术语或特定格式
  const hasAcademicTerms = /\b(using|via|based on|approach|method|algorithm|framework|model|system|analysis|evaluation|study|survey)\b/i.test(ref.title);
  if (hasAcademicTerms) {
    score += 1;
    details.push('标题包含学术术语');
  }

  // 3. 检查作者格式是否合理
  if (ref.author && ref.author !== 'Unknown') {
    // 检查是否包含合理的作者名格式
    const hasProperNameFormat = /[A-Z][a-z]+/.test(ref.author);
    if (hasProperNameFormat) {
      score += 1;
      details.push('作者格式合理');
    }

    // 检查是否包含 "et al." 或多位作者
    if (ref.author.includes('et al') || ref.author.includes(',')) {
      score += 0.5;
      details.push('包含多位作者标记');
    }
  }

  // 4. 检查年份是否合理
  if (ref.year) {
    const yearNum = parseInt(ref.year);
    const currentYear = new Date().getFullYear();
    if (yearNum >= 1950 && yearNum <= currentYear + 1) {
      score += 1;
      details.push('年份在合理范围内');
    } else {
      details.push('年份超出常见学术发表范围');
    }
  }

  // 5. 检查期刊/会议名称
  if (ref.journal) {
    const journalLower = ref.journal.toLowerCase();

    // 检查是否包含已知期刊名
    const hasKnownJournal = KNOWN_JOURNALS.some(j => journalLower.includes(j));
    if (hasKnownJournal) {
      score += 2;
      details.push('期刊/会议名称在已知列表中');
    } else {
      details.push('期刊/会议名称不在常见列表中');
    }

    // 检查期刊名称格式
    if (/^[A-Z][a-zA-Z\s&]+$/.test(ref.journal)) {
      score += 0.5;
      details.push('期刊名称格式规范');
    }
  }

  // 6. 检查卷期和页码格式
  if (ref.volume) {
    if (/^\d+$/.test(ref.volume) && parseInt(ref.volume) < 1000) {
      score += 0.5;
      details.push('卷号格式合理');
    }
  }

  if (ref.pages) {
    const pagePattern = /^\d+([\-–]\d+)?$/;
    if (pagePattern.test(ref.pages)) {
      score += 0.5;
      details.push('页码格式合理');
    }
  }

  // 7. 检查 DOI 格式
  if (ref.doi) {
    const doiPattern = /^10\.\d{4,}\/.+/;
    if (doiPattern.test(ref.doi)) {
      score += 3;
      details.push('DOI 格式正确');
    } else {
      details.push('DOI 格式不正确');
    }
  }

  // 8. 检查 URL 是否包含学术出版商域名
  const publisherDomains = [
    'doi.org', 'nature.com', 'science.org', 'cell.com', 'ieee.org',
    'acm.org', 'springer.com', 'sciencedirect.com', 'wiley.com',
    'mdpi.com', 'frontiersin.org', 'plos.org', 'arxiv.org',
    'bmj.com', 'nejm.org', 'jamanetwork.com', 'pnas.org',
    'thelancet.com', 'elsevier.com',
  ];
  const hasPublisherUrl = publisherDomains.some(d => ref.rawText.toLowerCase().includes(d));
  if (hasPublisherUrl) {
    score += 1;
    details.push('包含学术出版商链接');
  }

  // 8. 检查可疑模式
  const titleLower = ref.title.toLowerCase();
  for (const pattern of SUSPICIOUS_PATTERNS) {
    if (pattern.test(titleLower) || pattern.test(ref.rawText)) {
      score -= 2;
      details.push('匹配到可疑文本模式');
      break;
    }
  }

  // 8.5 检查 URL 是否包含学术会议/审稿平台域名
  const conferenceDomains = [
    'openreview.net', 'proceedings.neurips.cc', 'icml.cc', 'iclr.cc',
    'thecvf.com', 'aclweb.org', 'aaai.org', 'ijcai.org',
  ];
  const hasConferenceUrl = conferenceDomains.some(d => ref.rawText.toLowerCase().includes(d));
  if (hasConferenceUrl) {
    score += 2;
    details.push('包含学术会议/审稿平台链接');
  }

  // 8.6 检查是否为标准会议论文格式（如 "In Proceedings of..." / "In Conference..."）
  const hasConferenceFormat = /\bIn\s+(?:Proceedings\s+of\s+)?(?:the\s+)?(?:\d+(?:st|nd|rd|th)?\s+)?(?:International\s+)?(?:Conference|Workshop|Symposium)/i.test(ref.rawText);
  if (hasConferenceFormat) {
    score += 1;
    details.push('会议论文格式规范');
  }

  // 8.7 检查卷期页码是否完整（期刊论文的标准格式）
  if (ref.volume && ref.pages) {
    score += 1;
    details.push('卷期和页码信息完整');
  }

  // 8.8 检查是否包含 MDPI 等开放获取出版商标识
  const openAccessPublishers = ['mdpi', 'frontiers', 'hindawi', 'plos'];
  const hasOpenAccessPublisher = openAccessPublishers.some(p => 
    ref.rawText.toLowerCase().includes(p) || 
    (ref.journal && ref.journal.toLowerCase().includes(p))
  );
  if (hasOpenAccessPublisher) {
    score += 0.5;
    details.push('开放获取出版商论文');
  }

  // 确保分数在合理范围
  score = Math.max(0, Math.min(score, maxScore));
  const confidence = score / maxScore;

  return {
    score,
    maxScore,
    confidence,
    details,
  };
}

/**
 * 根据启发式评分判断状态
 */
export function getStatusFromHeuristic(heuristic: HeuristicScore): 'REAL' | 'SUSPICIOUS' | 'FAKE' {
  if (heuristic.confidence >= 0.6) {
    return 'REAL';
  } else if (heuristic.confidence >= 0.3) {
    return 'SUSPICIOUS';
  } else {
    return 'FAKE';
  }
}

/**
 * 快速启发式检查（用于初步筛选）
 */
export function quickHeuristicCheck(ref: Reference): { score: number; flags: string[] } {
  const flags: string[] = [];
  let score = 0;

  // 标题长度检查
  if (ref.title.length < 10) {
    flags.push('标题过短');
    score -= 1;
  } else if (ref.title.length > 250) {
    flags.push('标题过长');
    score -= 1;
  } else {
    score += 1;
  }

  // 作者检查
  if (!ref.author || ref.author === 'Unknown') {
    flags.push('缺少作者信息');
    score -= 1;
  } else {
    score += 1;
  }

  // 年份检查
  if (ref.year) {
    const year = parseInt(ref.year);
    const currentYear = new Date().getFullYear();
    if (year < 1900 || year > currentYear + 2) {
      flags.push('年份异常');
      score -= 2;
    } else {
      score += 1;
    }
  } else {
    flags.push('缺少年份');
    score -= 1;
  }

  // 期刊检查
  if (ref.journal) {
    const journalLower = ref.journal.toLowerCase();
    const hasKnown = KNOWN_JOURNALS.some(j => journalLower.includes(j));
    if (hasKnown) {
      score += 2;
    } else {
      score += 0.5;
    }
  }

  // DOI 检查
  if (ref.doi) {
    if (/^10\.\d{4,}\/.+/.test(ref.doi)) {
      score += 2;
    }
  }

  return { score, flags };
}
