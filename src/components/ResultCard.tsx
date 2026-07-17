import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { VerificationResult } from '@/types/reference';
import {
  CheckCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Database,
  FileText,
  RefreshCw,
} from 'lucide-react';

interface ResultCardProps {
  result: VerificationResult;
  index: number;
  onReverify?: (reference: VerificationResult['reference']) => void;
  isReverifying?: boolean;
}

export function ResultCard({ result, index, onReverify, isReverifying }: ResultCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { reference, status, sources, realTitle, realAuthors, realJournal, realYear, doi, url, titleSimilarity, authorMatch } = result;

  const isVerified = status === 'VERIFIED';
  const statusLabel = isVerified ? '已验证 / Verified' : '存疑 / Suspicious';
  const StatusIcon = isVerified ? CheckCircle : AlertTriangle;
  const statusColor = isVerified ? 'text-green-600' : 'text-yellow-600';
  const borderColor = isVerified ? 'border-l-green-400' : 'border-l-yellow-400';
  const bgColor = isVerified ? 'bg-green-50' : 'bg-yellow-50';

  return (
    <Card className={`border-l-4 ${borderColor} shadow-sm hover:shadow-md transition-shadow`}>
      <CardContent className="p-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <span className="text-sm font-mono text-muted-foreground mt-0.5">#{index + 1}</span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <StatusIcon className={`w-4 h-4 ${statusColor}`} />
                <span className={`text-sm font-semibold ${statusColor}`}>{statusLabel}</span>
                {titleSimilarity !== undefined && titleSimilarity > 0 && (
                  <span className="text-xs text-muted-foreground">
                    Match {(titleSimilarity * 100).toFixed(0)}%
                  </span>
                )}
                {!isVerified && onReverify && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-6 px-2 text-xs ml-2"
                    onClick={() => onReverify(reference)}
                    disabled={isReverifying}
                  >
                    <RefreshCw className={`w-3 h-3 mr-1 ${isReverifying ? 'animate-spin' : ''}`} />
                    {isReverifying ? 'Re-verifying...' : 'Re-verify / 再次验证'}
                  </Button>
                )}
              </div>
              <p className="text-sm font-medium text-foreground leading-relaxed">{reference.title}</p>
              <p className="text-xs text-muted-foreground mt-1">{reference.author} · {reference.year || 'N/A'}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs shrink-0" onClick={() => setIsOpen(!isOpen)}>
            {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </Button>
        </div>

        {/* Details */}
        {isOpen && (
          <div className="mt-3 pt-3 border-t space-y-3 text-xs">
            {/* Data Source Verification */}
            <div>
              <h4 className="text-xs font-semibold text-foreground mb-2 flex items-center gap-1">
                <Database className="w-3 h-3" />
                数据源验证 / Source Verification
              </h4>
              <div className="space-y-1">
                {sources.map((source, i) => {
                  const isApiError = source.apiCallSuccess === false;
                  return (
                    <div key={i} className="flex items-center justify-between py-0.5">
                      <span className="text-muted-foreground">{source.name}</span>
                      <span className={source.exists ? 'text-green-600 font-medium' : isApiError ? 'text-red-500' : 'text-muted-foreground'}>
                        {source.exists ? '✓ Found' : isApiError ? `✗ ${source.errorType || 'Error'}` : '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Match Quality */}
            {(titleSimilarity !== undefined || authorMatch !== undefined) && (
              <div className={`${bgColor} p-3 rounded-lg space-y-2`}>
                <h4 className="text-xs font-semibold text-foreground mb-1">匹配质量 / Match Quality</h4>

                {titleSimilarity !== undefined && titleSimilarity > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-blue-700">标题相似度 / Title Similarity</span>
                    <span className="font-semibold text-blue-800">{(titleSimilarity * 100).toFixed(0)}%</span>
                  </div>
                )}

                {authorMatch !== undefined && (
                  <div className="flex items-center justify-between">
                    <span className="text-blue-700">作者匹配 / Authors</span>
                    <span className={authorMatch ? 'text-green-600 font-semibold' : 'text-red-600 font-semibold'}>
                      {authorMatch ? '✓ Match / 匹配' : '✗ Mismatch / 不匹配'}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Database Record */}
            {realTitle && (
              <div>
                <h4 className="text-xs font-semibold text-green-800 mb-1.5 flex items-center gap-1">
                  <Database className="w-3 h-3" />
                  数据库记录 / Database Record
                </h4>
                <div className="space-y-1 text-green-900">
                  <p><span className="font-medium">标题 / Title:</span> {realTitle}</p>
                  {realAuthors && realAuthors.length > 0 && (
                    <p>
                      <span className="font-medium">作者 / Authors:</span>{' '}
                      {realAuthors.slice(0, 5).join(', ')}
                      {realAuthors.length > 5 && ` +${realAuthors.length - 5} more`}
                      {authorMatch === false && (
                        <span className="text-red-600 ml-1">(differs from input / 与输入不同)</span>
                      )}
                    </p>
                  )}
                  {realJournal && <p><span className="font-medium">期刊 / Journal:</span> {realJournal}</p>}
                  {realYear && <p><span className="font-medium">年份 / Year:</span> {realYear}</p>}
                </div>
              </div>
            )}

            {/* Original Text */}
            <div>
              <h4 className="text-xs font-semibold text-gray-600 mb-1 flex items-center gap-1">
                <FileText className="w-3 h-3" />
                原始文本 / Original Text
              </h4>
              <p className="text-gray-500 break-all">{reference.rawText}</p>
            </div>

            {/* Action Buttons */}
            {(doi || url) && (
              <div className="flex gap-2 pt-1">
                {doi && (
                  <Button variant="outline" size="sm" className="h-7 text-xs" asChild>
                    <a href={`https://doi.org/${doi}`} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-3 h-3 mr-1" />
                      DOI
                    </a>
                  </Button>
                )}
                {url && (
                  <Button variant="outline" size="sm" className="h-7 text-xs" asChild>
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-3 h-3 mr-1" />
                      View / 查看
                    </a>
                  </Button>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
