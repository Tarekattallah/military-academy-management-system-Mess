import { useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import {
  TrendingUp,
  Activity,
  Warehouse,
  PieChart as PieChartIcon,
  BarChart3,
  BookOpen,
  UtensilsCrossed,
  Building2
} from 'lucide-react';

/**
 * ── 1. Donut / Pie Chart Component (Pure SVG + CSS) ──
 */
export function DonutPieChart({
  title,
  subtitle,
  icon: Icon = PieChartIcon,
  data = [], // [{ label, value, color, tone, icon }]
  centerValue,
  centerLabel = 'الإجمالي'
}) {
  const total = useMemo(() => {
    return data.reduce((acc, item) => acc + (Number(item.value) || 0), 0);
  }, [data]);

  // Compute SVG arc dash properties
  const radius = 68;
  const circumference = 2 * Math.PI * radius;

  const slices = useMemo(() => {
    if (total === 0) return [];
    let accumulatedAngle = 0;
    return data
      .filter((item) => Number(item.value) > 0)
      .map((item) => {
        const value = Number(item.value) || 0;
        const percentage = (value / total) * 100;
        const strokeDasharray = `${(percentage / 100) * circumference} ${circumference}`;
        const strokeDashoffset = -((accumulatedAngle / 100) * circumference);
        accumulatedAngle += percentage;

        return {
          ...item,
          percentage: percentage.toFixed(1),
          strokeDasharray,
          strokeDashoffset,
        };
      });
  }, [data, total, circumference]);

  return (
    <Card className="h-full flex flex-col justify-between">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="rounded-md bg-accent p-2 text-accent-foreground shrink-0">
              <Icon className="size-4" />
            </div>
            <div>
              <CardTitle>{title}</CardTitle>
              {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
            </div>
          </div>
          <Badge variant="outline" className="text-xs numeric">
            {total.toLocaleString('ar-EG')}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-center">
        {total === 0 ? (
          <div className="py-8">
            <EmptyState title="لا توجد بيانات مسجلة" description="لم يتم تسجيل أي قيم لهذه الفئة حتى الآن" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            {/* SVG Donut */}
            <div className="relative flex items-center justify-center">
              <svg className="size-48 -rotate-90 transform" viewBox="0 0 160 160">
                {/* Background Ring */}
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  className="stroke-muted/40"
                  strokeWidth="18"
                  fill="transparent"
                />
                {/* Data Slices */}
                {slices.map((slice, idx) => (
                  <circle
                    key={idx}
                    cx="80"
                    cy="80"
                    r={radius}
                    stroke={slice.color || '#3b82f6'}
                    strokeWidth="18"
                    strokeDasharray={slice.strokeDasharray}
                    strokeDashoffset={slice.strokeDashoffset}
                    strokeLinecap="round"
                    fill="transparent"
                    className="transition-all duration-700 ease-out hover:opacity-80"
                  />
                ))}
              </svg>

              {/* Center Text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none numeric">
                <span className="text-2xl numeric font-bold text-foreground">
                  {centerValue !== undefined ? centerValue : total.toLocaleString('ar-EG')}
                </span>
                <span className="text-xs text-muted-foreground font-medium">{centerLabel}</span>
              </div>
            </div>

            {/* Legend List */}
            <div className="space-y-2.5">
              {data.map((item, idx) => {
                const val = Number(item.value) || 0;
                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2 rounded-lg bg-muted/30 hover:bg-muted/60 transition-colors text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="size-3 rounded-full shrink-0"
                        style={{ backgroundColor: item.color || '#3b82f6' }}
                      />
                      <span className="font-medium text-foreground truncate">{item.label}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 numeric">
                      <span className="numeric font-bold text-foreground">{val.toLocaleString('ar-EG')}</span>
                      <span className="text-muted-foreground text-[10px] w-9 text-left numeric">
                        ({pct}%)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * ── 2. Column / Vertical Bar Chart Component ──
 */
export function VerticalBarChart({
  title,
  subtitle,
  icon: Icon = BarChart3,
  data = [], // [{ label, value, color, suffix }]
  valueSuffix = ''
}) {
  const maxVal = useMemo(() => {
    const max = Math.max(...data.map((d) => Number(d.value) || 0), 0);
    return max === 0 ? 1 : max;
  }, [data]);

  const hasData = data.some((d) => Number(d.value) > 0);

  return (
    <Card className="h-full flex flex-col justify-between">
      <CardHeader>
        <div className="flex items-center gap-2">
          <div className="rounded-md bg-accent p-2 text-accent-foreground shrink-0">
            <Icon className="size-4" />
          </div>
          <div>
            <CardTitle>{title}</CardTitle>
            {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-end">
        {!hasData ? (
          <div className="py-8">
            <EmptyState title="لا توجد حركات مسجلة" description="لم يتم تسجيل أي عمليات لهذه الفترة" />
          </div>
        ) : (
          <div className="pt-6">
            <div className="grid grid-flow-col auto-cols-fr gap-3 sm:gap-6 items-end h-48 border-b border-border/80 pb-2 px-2">
              {data.map((item, idx) => {
                const val = Number(item.value) || 0;
                const heightPct = Math.max((val / maxVal) * 100, val > 0 ? 8 : 2);

                return (
                  <div key={idx} className="flex flex-col items-center gap-2 h-full justify-end group">
                    {/* Top Value Tag */}
                    <span className="text-[11px] numeric font-bold text-foreground transition-transform group-hover:-translate-y-1">
                      {val.toLocaleString('ar-EG')}{valueSuffix ? ` ${valueSuffix}` : ''}
                    </span>

                    {/* Animated Bar Column */}
                    <div className="w-full max-w-[48px] bg-muted/40 rounded-t-lg overflow-hidden h-36 flex items-end">
                      <div
                        className="w-full rounded-t-md transition-all duration-700 ease-out group-hover:brightness-110"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: item.color || '#3b82f6',
                        }}
                      />
                    </div>

                    {/* Bottom Label */}
                    <span className="text-[11px] font-medium text-muted-foreground text-center line-clamp-2 h-8 flex items-center justify-center">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * ── 3. Horizontal Progress Bar List (Ranking / Top Items) ──
 */
export function HorizontalBarList({
  title,
  subtitle,
  icon: Icon = TrendingUp,
  data = [], // [{ label, subLabel, value, totalCost, color }]
  valueSuffix = '',
  costSuffix = 'ر.س'
}) {
  const maxVal = useMemo(() => {
    const max = Math.max(...data.map((d) => Number(d.value) || 0), 0);
    return max === 0 ? 1 : max;
  }, [data]);

  return (
    <Card className="h-full flex flex-col justify-between">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="rounded-md bg-accent p-2 text-accent-foreground shrink-0">
              <Icon className="size-4" />
            </div>
            <div>
              <CardTitle>{title}</CardTitle>
              {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
            </div>
          </div>
          <Badge variant="outline" className="text-xs">
            {data.length} عناصر
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {data.length === 0 ? (
          <div className="py-6">
            <EmptyState title="لا توجد بيانات متاحة" description="لم يتم تسجيل استهلاك أو هالك لأصناف حتى الآن" />
          </div>
        ) : (
          <div className="space-y-3.5">
            {data.map((item, idx) => {
              const val = Number(item.value) || 0;
              const pct = Math.round((val / maxVal) * 100);

              return (
                <div key={idx} className="space-y-1.5 bg-muted/20 p-2.5 rounded-xl border border-border/40">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="numeric text-muted-foreground font-bold text-[11px] w-4">
                          #{idx + 1}
                        </span>
                        <span className="font-semibold text-foreground truncate">{item.label}</span>
                        {item.subLabel && (
                          <span className="text-[10px] text-muted-foreground font-mono">
                            ({item.subLabel})
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 numeric">
                        <span className="numeric font-bold text-primary">
                          {val.toLocaleString('ar-EG')} {valueSuffix}
                        </span>
                        {item.totalCost !== undefined && (
                          <Badge variant="secondary" className="text-[10px] numeric">
                            {Number(item.totalCost).toLocaleString('ar-EG')} {costSuffix}
                          </Badge>
                        )}
                      </div>
                    </div>

                  {/* Horizontal Bar */}
                  <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700 ease-out"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: item.color || '#3b82f6',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * ── 4. Comparison Metric Gauge (Target vs Actual) ──
 */
export function ComparisonGaugeCard({
  title,
  subtitle,
  icon: Icon = Activity,
  planned,
  actual,
  rate,
  diffLabel,
  diffTone = 'success',
  plannedLabel = 'المخطط',
  actualLabel = 'الفعلي'
}) {
  const safeRate = Math.min(Math.max(Number(rate) || 0, 0), 100);

  return (
    <Card className="h-full flex flex-col justify-between">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="rounded-md bg-accent p-2 text-accent-foreground shrink-0">
              <Icon className="size-4" />
            </div>
            <div>
              <CardTitle>{title}</CardTitle>
              {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
            </div>
          </div>
          <Badge variant={diffTone} className="text-xs">
            {diffLabel}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Big percentage & bar */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="text-3xl numeric font-black text-foreground">{safeRate}%</span>
            <span className="text-xs text-muted-foreground font-medium">نسبة الإنجاز والمطابقة</span>
          </div>

          <div className="h-3 w-full bg-muted rounded-full overflow-hidden p-0.5 border border-border/50">
            <div
              className={`h-full rounded-full transition-all duration-700 ${
                safeRate >= 95
                  ? 'bg-emerald-500'
                  : safeRate >= 80
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${safeRate}%` }}
            />
          </div>
        </div>

        {/* Planned vs Actual stats grid */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="bg-muted/40 p-3 rounded-xl border border-border/50">
            <div className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <BookOpen className="size-3.5 text-indigo-500" />
              <span>{plannedLabel}</span>
            </div>
            <div className="text-xl numeric font-bold text-foreground mt-1">
              {Number(planned || 0).toLocaleString('ar-EG')}
            </div>
          </div>

          <div className="bg-muted/40 p-3 rounded-xl border border-border/50">
            <div className="text-xs font-medium text-muted-foreground flex items-center gap-1">
              <UtensilsCrossed className="size-3.5 text-emerald-500" />
              <span>{actualLabel}</span>
            </div>
            <div className="text-xl numeric font-bold text-foreground mt-1">
              {Number(actual || 0).toLocaleString('ar-EG')}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * ── 5. Warehouse Capacity & Stock Value Comparison Chart ──
 */
export function WarehouseStatsChart({ warehouses = [] }) {
  const maxQty = useMemo(() => {
    const max = Math.max(...warehouses.map((w) => Number(w.totalQuantity) || 0), 0);
    return max === 0 ? 1 : max;
  }, [warehouses]);

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="rounded-md bg-accent p-2 text-accent-foreground shrink-0">
              <Warehouse className="size-4" />
            </div>
            <div>
              <CardTitle>مقارنة المستودعات والمخزون</CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                توزيع الكميات الإجمالية وقيمة المخزون لكل مستودع
              </p>
            </div>
          </div>
          <Badge variant="outline" className="text-xs">
            {warehouses.length} مستودعات
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        {warehouses.length === 0 ? (
          <div className="py-6">
            <EmptyState title="لا توجد مستودعات" description="لم يتم العثور على مستودعات لعرضها" />
          </div>
        ) : (
          <div className="space-y-4">
            {warehouses.map((wh, idx) => {
              const qty = Number(wh.totalQuantity) || 0;
              const val = Number(wh.totalValue) || 0;
              const prods = Number(wh.totalProducts) || 0;
              const low = Number(wh.lowStockItems) || 0;
              const pct = Math.round((qty / maxQty) * 100);

              return (
                <div key={idx} className="bg-muted/30 p-3.5 rounded-xl border border-border/60 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Building2 className="size-4 text-primary" />
                      <span className="font-bold text-foreground text-sm">{wh.name}</span>
                      <span className="text-muted-foreground font-medium">({prods} منتج)</span>
                    </div>

                    <div className="flex items-center gap-3 numeric">
                      <span className="text-muted-foreground">
                        الكمية: <strong className="text-foreground numeric">{qty.toLocaleString('ar-EG')}</strong>
                      </span>
                      <span className="text-muted-foreground numeric">
                        القيمة: <strong className="text-emerald-600 numeric">{val.toLocaleString('ar-EG')} ر.س</strong>
                      </span>
                      {low > 0 && (
                        <Badge variant="destructive" className="text-[10px]">
                          {low} منخفض
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Visual Quantity Bar */}
                  <div className="h-2.5 w-full bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-700"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
