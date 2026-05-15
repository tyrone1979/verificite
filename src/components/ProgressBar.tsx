import { Progress } from '@/components/ui/progress';
import { Loader2 } from 'lucide-react';

interface ProgressBarProps {
  current: number;
  total: number;
  label?: string;
}

export function ProgressBar({ current, total, label }: ProgressBarProps) {
  const percentage = total > 0 ? (current / total) * 100 : 0;
  const isComplete = current >= total;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-2">
          {!isComplete && <Loader2 className="w-4 h-4 animate-spin text-blue-500" />}
          <span className="text-muted-foreground">
            {label || `Verifying / 验证中: ${current}/${total}`}
          </span>
        </div>
        <span className="text-muted-foreground font-mono">
          {Math.round(percentage)}%
        </span>
      </div>
      <Progress value={percentage} className="h-2" />
    </div>
  );
}
