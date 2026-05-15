import { Card, CardContent } from '@/components/ui/card';
import { CheckCircle, AlertTriangle } from 'lucide-react';
import type { ValidationReport } from '@/types/reference';

interface StatsPanelProps {
  report: ValidationReport | null;
}

export function StatsPanel({ report }: StatsPanelProps) {
  if (!report) return null;

  const { total, verified, suspicious } = report;

  const stats = [
    {
      label: '已验证 / Verified',
      value: verified,
      icon: CheckCircle,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
      borderColor: 'border-green-200',
    },
    {
      label: '存疑 / Suspicious',
      value: suspicious,
      icon: AlertTriangle,
      color: 'text-yellow-600',
      bgColor: 'bg-yellow-50',
      borderColor: 'border-yellow-200',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3">
      {stats.map((stat, i) => {
        const Icon = stat.icon;
        const percentage = total > 0 ? Math.round((stat.value / total) * 100) : 0;

        return (
          <Card key={i} className={`${stat.borderColor} border`}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                  <Icon className={`w-4 h-4 ${stat.color}`} />
                </div>
                <span className="text-xs text-muted-foreground">{percentage}%</span>
              </div>
              <div className={`text-2xl font-bold ${stat.color}`}>{stat.value}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{stat.label}</div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
