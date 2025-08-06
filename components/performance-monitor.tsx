"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Activity, Clock, HardDrive, Trash2 } from "lucide-react"
import { usePerformanceMonitor, useMemoryMonitor } from "@/hooks/use-performance"

export function PerformanceMonitor() {
  const [isVisible, setIsVisible] = useState(false)
  const { currentMetrics, clearMetrics } = usePerformanceMonitor()
  const { memoryInfo, formatBytes, isMemoryAvailable } = useMemoryMonitor()

  if (!isVisible) {
    return (
      <div className="fixed bottom-4 right-4 z-50">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsVisible(true)}
          className="bg-background/80 backdrop-blur-sm"
        >
          <Activity className="w-4 h-4" />
        </Button>
      </div>
    )
  }

  const memoryUsagePercent = memoryInfo 
    ? (memoryInfo.used / memoryInfo.total) * 100 
    : 0

  return (
    <div className="fixed bottom-4 right-4 z-50 w-80">
      <Card className="bg-background/90 backdrop-blur-sm border-muted">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <Activity className="w-4 h-4" />
              Performance Monitor
            </CardTitle>
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={clearMetrics}
                className="h-6 w-6 p-0"
              >
                <Trash2 className="w-3 h-3" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsVisible(false)}
                className="h-6 w-6 p-0"
              >
                ×
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {/* Operations */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Operations
              </span>
              <Badge variant="secondary" className="text-xs">
                {currentMetrics.operationCount}
              </Badge>
            </div>
            {currentMetrics.operationCount > 0 && (
              <div className="text-muted-foreground">
                Avg: {currentMetrics.averageOperationTime.toFixed(1)}ms
              </div>
            )}
          </div>

          {/* Memory Usage */}
          {isMemoryAvailable && memoryInfo && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <HardDrive className="w-3 h-3" />
                  Memory
                </span>
                <span className="text-muted-foreground">
                  {formatBytes(memoryInfo.used)}
                </span>
              </div>
              <Progress value={memoryUsagePercent} className="h-1" />
              <div className="text-muted-foreground">
                {memoryUsagePercent.toFixed(1)}% of {formatBytes(memoryInfo.total)}
              </div>
            </div>
          )}

          {/* Slow Operations */}
          {currentMetrics.slowOperations.length > 0 && (
            <div className="space-y-1">
              <span className="text-orange-600 dark:text-orange-400">
                Slow Operations ({currentMetrics.slowOperations.length})
              </span>
              <div className="space-y-1 max-h-20 overflow-y-auto">
                {currentMetrics.slowOperations.slice(0, 3).map((op, index) => (
                  <div key={index} className="flex justify-between text-muted-foreground">
                    <span className="truncate">{op.name}</span>
                    <span>{op.duration.toFixed(1)}ms</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Development Info */}
          {process.env.NODE_ENV === 'development' && (
            <div className="pt-2 border-t border-border text-muted-foreground">
              <div>Development Mode</div>
              <div>Next.js 15.4.5</div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}