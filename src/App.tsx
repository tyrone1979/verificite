import { useState, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Toaster, toast } from 'sonner';
import {
  Shield,
  FileSearch,
  RotateCcw,
  Download,
  ClipboardCopy,
  BookMarked,
  Sparkles,
  Info,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';
import { extractReferences, validateFormat, listSupportedFormats } from '@/utils/parser';
import type { FormatValidationResult } from '@/utils/parser';
import { verifyReferences, generateReport, generateJSONReport } from '@/utils/validator';
import type { ValidationReport, VerificationResult } from '@/types/reference';
import { verifyReference } from '@/utils/validator';
import { ResultCard } from '@/components/ResultCard';
import { StatsPanel } from '@/components/StatsPanel';
import { ProgressBar } from '@/components/ProgressBar';

// Sample text with real and fabricated references / 示例文本
const SAMPLE_TEXT = `[1] Vaswani, A., Shazeer, N., Parmar, N., Uszkoreit, J., Jones, L., Gomez, A. N., Kaiser, L., & Polosukhin, I. (2017). Attention is all you need. Advances in Neural Information Processing Systems, 30, 5998-6008.

[2] Devlin, J., Chang, M. W., Lee, K., & Toutanova, K. (2019). BERT: Pre-training of deep bidirectional transformers for language understanding. Proceedings of NAACL-HLT, 4171-4186.

[3] Brown, T. B., Mann, B., Ryder, N., et al. (2020). Language models are few-shot learners. Advances in Neural Information Processing Systems, 33, 1877-1901.

[4] Chen, X., & Wang, Y. (2023). A comprehensive study of artificial intelligence hallucination detection methods. Journal of AI Research, 45(3), 234-256.

[5] Li, M., Zhang, H., Liu, J., & Smith, K. (2022). Deep semantic analysis for large language model verification. IEEE Transactions on Computational Intelligence, 18(4), 567-589.

[6] Johnson, R., Lee, S., & Park, T. (2024). Neural network approaches to automated fact-checking in academic literature. Nature Machine Intelligence, 6(2), 112-128.

[7] He, K., Zhang, X., Ren, S., & Sun, J. (2016). Deep residual learning for image recognition. Proceedings of the IEEE Conference on Computer Vision and Pattern Recognition, 770-778.

[8] Zhang, Y., et al. (2023). Multi-modal transformer architectures for cross-domain knowledge verification. International Journal of Computer Vision, 145(8), 2015-2034.`;



export default function App() {
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [activeTab, setActiveTab] = useState('input');
  const [formatResult, setFormatResult] = useState<FormatValidationResult | null>(null);
  const [showFormats, setShowFormats] = useState(false);
  const [reverifyingId, setReverifyingId] = useState<string | null>(null);

  const handleProgress = useCallback((current: number, total: number) => {
    setProgress({ current, total });
  }, []);

  // Re-verify a single suspicious reference
  const handleReverify = useCallback(async (ref: VerificationResult['reference']) => {
    setReverifyingId(ref.id);
    try {
      const result = await verifyReference(ref, {
        useMultipleSources: true,
        onProgress: handleProgress,
      });

      // Update the result in the report
      setReport(prev => {
        if (!prev) return prev;
        const idx = prev.results.findIndex(r => r.reference.id === ref.id);
        if (idx === -1) return prev;

        const newResults = [...prev.results];
        newResults[idx] = result;

        // Recount stats
        const verified = newResults.filter(r => r.status === 'VERIFIED').length;
        const suspicious = newResults.filter(r => r.status === 'SUSPICIOUS').length;

        return { ...prev, results: newResults, verified, suspicious };
      });

      if (result.status === 'VERIFIED') {
        toast.success('Re-verified / 再次验证通过');
      } else {
        toast.info('Still suspicious / 仍存疑');
      }
    } catch (error) {
      console.error('Re-verify error:', error);
      toast.error('Re-verify failed / 再次验证失败');
    } finally {
      setReverifyingId(null);
    }
  }, [handleProgress]);

  const handleVerify = async () => {
    if (!inputText.trim()) {
      toast.error('请输入参考文献 / Please input references');
      return;
    }

    // Format validation / 格式校验
    const fmtResult = validateFormat(inputText);
    setFormatResult(fmtResult);
    if (!fmtResult.valid) {
      toast.error('格式校验未通过 / Format validation failed');
      setReport(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setReport(null);
    setProgress({ current: 0, total: 0 });

    try {
      const references = extractReferences(inputText, true); // Skip internal format validation / 跳过内部格式校验

      if (references.length === 0) {
        toast.warning('未能识别参考文献，请检查格式 / No references found, check format');
        setIsLoading(false);
        return;
      }

      toast.success(`识别到 ${references.length} 条参考文献 / Found ${references.length} references, verifying...`);
      setProgress({ current: 0, total: references.length });

      const result = await verifyReferences(references, {
        useMultipleSources: true,
        onProgress: handleProgress,
      });

      setReport(result);
      setActiveTab('results');

      const verifiedCount = result.verified;
      const suspiciousCount = result.suspicious;
      if (suspiciousCount > 0) {
        toast.warning(`验证完成 / ${suspiciousCount} references need review`);
      } else if (verifiedCount > 0) {
        toast.success(`验证完成 / ${verifiedCount} references verified`);
      } else {
        toast.info('验证完成，但未找到明确的匹配结果 / Verification complete, no clear matches found');
      }
    } catch (error) {
      console.error('Verification error / 验证出错:', error);
      toast.error('验证出错，请检查网络 / Verification error, check network');
    } finally {
      setIsLoading(false);
      setProgress({ current: 0, total: 0 });
    }
  };

  const handleLoadSample = () => {
    setInputText(SAMPLE_TEXT);
    setReport(null);
    toast.info('已加载示例文本 / Sample text loaded');
  };

  const handleClear = () => {
    setInputText('');
    setReport(null);
    toast.info('已清空 / Cleared');
  };

  const handleExportText = () => {
    if (!report) return;
    const textReport = generateReport(report);
    const blob = new Blob([textReport], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'reference-verification-report.txt';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('报告已导出 / Report exported');
  };

  const handleExportJSON = () => {
    if (!report) return;
    const jsonReport = generateJSONReport(report);
    const blob = new Blob([jsonReport], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'reference-verification-report.json';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('JSON 已导出 / JSON exported');
  };

  const handleCopy = () => {
    if (!report) return;
    navigator.clipboard.writeText(generateReport(report));
    toast.success('已复制 / Copied to clipboard');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <Toaster position="top-right" richColors />

      {/* 头部 */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-600 rounded-lg">
                <Shield className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">参考文献验证工具 / Reference Verifier</h1>
                <p className="text-xs text-muted-foreground">多数据源验证 / Multi-Source (CrossRef, OpenAlex & Semantic Scholar)</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                <Sparkles className="w-3 h-3 mr-1" />
                自动检测虚假引用 / Auto-Detect Fake Citations
              </Badge>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-4 pb-6">
        <div className="space-y-6">
            {/* 说明提示 */}
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                  <div className="text-sm text-blue-800 space-y-1">
                    <p className="font-medium">使用说明 / Instructions</p>
                    <p>粘贴包含参考文献的文本，工具会自动提取并验证每条文献的真实性。/ Paste text containing references; the tool auto-extracts and verifies each citation.</p>
                    <p className="text-xs text-blue-600">
                      支持格式 / Supported: APA / MLA / IEEE / GB-T 7714 / Numbered / Nature / Springer / ACM etc.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="input" className="text-sm">
                  <FileSearch className="w-4 h-4 mr-2" />
                  输入文本 / Input
                </TabsTrigger>
                <TabsTrigger value="results" disabled={!report} className="text-sm">
                  <BookMarked className="w-4 h-4 mr-2" />
                  验证结果 / Results
                  {report && (
                    <Badge variant="secondary" className="ml-2 text-xs">
                      {report.total}
                    </Badge>
                  )}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="input" className="space-y-4 mt-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center justify-between">
                      <span>参考文献文本 / Reference Text</span>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={handleLoadSample} disabled={isLoading}>
                          <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                          加载示例 / Sample
                        </Button>
                        <Button variant="outline" size="sm" onClick={handleClear} disabled={isLoading}>
                          <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                          清空 / Clear
                        </Button>
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Textarea
                      placeholder="粘贴参考文献文本 / Paste reference text here..."
                      className="min-h-[300px] font-mono text-sm resize-none"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      disabled={isLoading}
                    />

                    {isLoading && progress.total > 0 && (
                      <ProgressBar
                        current={progress.current}
                        total={progress.total}
                        label='验证中... / Verifying...'
                      />
                    )}

                    <div className="flex flex-wrap gap-3">
                      <Button
                        onClick={handleVerify}
                        disabled={isLoading || !inputText.trim()}
                        className="flex-1 sm:flex-none"
                      >
                        {isLoading ? (
                          <>
                            <Shield className="w-4 h-4 mr-2 animate-spin" />
                            验证中... / Verifying...
                          </>
                        ) : (
                          <>
                            <Shield className="w-4 h-4 mr-2" />
                            完整验证 / Full Verify
                          </>
                        )}
                      </Button>

                    </div>

                    {/* 格式校验错误提示 */}
                    {formatResult && !formatResult.valid && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-3 mt-2">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                          <div className="text-xs text-red-700">
                            <p className="font-semibold mb-1">格式校验未通过 / Format Validation Failed</p>
                            <pre className="whitespace-pre-wrap text-red-600 leading-relaxed">{formatResult.error}</pre>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 支持的格式列表 */}
                    {showFormats && (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 mt-2">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-xs font-semibold text-slate-700">支持的格式 / Supported Formats</p>
                          <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => setShowFormats(false)}>
                            收起 / Hide
                          </Button>
                        </div>
                        <div className="space-y-2 max-h-[300px] overflow-y-auto">
                          {listSupportedFormats().map((fmt) => (
                            <div key={fmt.format} className="text-xs">
                              <p className="font-medium text-slate-800">{fmt.name}</p>
                              <p className="text-slate-500 font-mono bg-white px-2 py-1 rounded mt-0.5 border border-slate-100">{fmt.example}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">
                        <span className="font-medium">验证 / Verify</span>: CrossRef + OpenAlex + Semantic Scholar APIs
                      </p>
                      <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => setShowFormats(!showFormats)}>
                        <BookOpen className="w-3.5 h-3.5 mr-1" />
                        {showFormats ? '收起 / Hide' : '查看格式 / Show Formats'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="results" className="space-y-4 mt-4">
                {report && (
                  <>
                    <StatsPanel report={report} />

                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={handleExportText}>
                        <Download className="w-3.5 h-3.5 mr-1.5" />
                        导出报告 / Export
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleExportJSON}>
                        <Download className="w-3.5 h-3.5 mr-1.5" />
                        导出 JSON / JSON
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleCopy}>
                        <ClipboardCopy className="w-3.5 h-3.5 mr-1.5" />
                        复制报告 / Copy
                      </Button>
                    </div>

                    <Separator />

                    <div className="space-y-3">
                      {report.results.map((result, index) => (
                        <ResultCard
                          key={result.reference.id}
                          result={result}
                          index={index}
                          onReverify={handleReverify}
                          isReverifying={reverifyingId === result.reference.id}
                        />
                      ))}
                    </div>

                    {report.total === 0 && (
                      <Card className="p-8 text-center">
                        <p className="text-muted-foreground">未识别到参考文献 / No references detected, check input format</p>
                      </Card>
                    )}
                  </>
                )}
              </TabsContent>
            </Tabs>

            <footer className="text-center text-xs text-muted-foreground py-6 space-y-2">
              <p>Powered by CrossRef, OpenAlex &amp; Semantic Scholar APIs / 基于 CrossRef, OpenAlex 和 Semantic Scholar 学术数据库</p>
              <p>验证结果仅供参考，建议对"存疑"结果人工复核 / Results for reference; manually review SUSPICIOUS items</p>
            </footer>
          </div>
      </main>
    </div>
  );
}
