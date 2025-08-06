"use client"

import { useMemo, useState, useCallback, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Settings, Zap, Monitor, Cpu } from "lucide-react"
import { VirtualizedMatrix } from "./virtualized-matrix"
import { CanvasMatrixRenderer } from "./canvas-matrix-renderer"
import { WebGLMatrixRenderer } from "./webgl-matrix-renderer"
import { usePerformanceMonitor } from "@/hooks/use-performance"

interface ColorPalette {
  name: string
  colors: { name: string; hex: string; symbol: string }[]
}

interface OptimizedMatrixRendererProps {
  matrix: string[][]
  selectedPalette: ColorPalette
  showGridLines: boolean
  className?: string
}

type RenderMode = 'auto' | 'dom' | 'canvas' | 'webgl'

interface PerformanceTier {
  mode: RenderMode
  name: string
  description: string
  icon: React.ReactNode
  maxCells: number
  color: string
}

const PERFORMANCE_TIERS: PerformanceTier[] = [
  {
    mode: 'dom',
    name: 'DOM (Virtualized)',
    description: 'DOM-based rendering with virtualization',
    icon: <Monitor className="w-4 h-4" />,
    maxCells: 10000,
    color: 'bg-blue-500'
  },
  {
    mode: 'canvas',
    name: 'Canvas 2D',
    description: 'Hardware-accelerated 2D canvas rendering',
    icon: <Cpu className="w-4 h-4" />,
    maxCells: 100000,
    color: 'bg-green-500'
  },
  {
    mode: 'webgl',
    name: 'WebGL',
    description: 'GPU-accelerated WebGL rendering',
    icon: <Zap className="w-4 h-4" />,
    maxCells: Infinity,
    color: 'bg-purple-500'
  }
]

export function OptimizedMatrixRenderer({
  matrix,
  selectedPalette,
  showGridLines,
  className
}: OptimizedMatrixRendererProps) {
  const [renderMode, setRenderMode] = useState<RenderMode>('auto')
  const [showSettings, setShowSettings] = useState(false)
  const [forceMode, setForceMode] = useState(false)
  const { currentMetrics } = usePerformanceMonitor()

  const matrixStats = useMemo(() => {
    const width = matrix[0]?.length || 0
    const height = matrix.length
    const totalCells = width * height
    const uniqueColors = new Set(matrix.flat()).size
    
    return {
      width,
      height,
      totalCells,
      uniqueColors,
      memoryEstimate: totalCells * 4 // bytes per cell (rough estimate)
    }
  }, [matrix])

  // Auto-select optimal rendering mode
  const optimalMode = useMemo((): RenderMode => {
    if (forceMode && renderMode !== 'auto') return renderMode
    
    const { totalCells } = matrixStats
    
    // Check WebGL support
    const canvas = document.createElement('canvas')
    const supportsWebGL = !!(
      canvas.getContext('webgl2') || 
      canvas.getContext('webgl') || 
      canvas.getContext('experimental-webgl')
    )
    
    // Performance-based selection - prefer WebGL2 by default
    if (supportsWebGL) {
      return 'webgl'
    } else if (totalCells > 5000) {
      return 'canvas'
    } else {
      return 'dom'
    }
  }, [matrixStats, renderMode, forceMode])

  // Get current tier info
  const currentTier = useMemo(() => {
    return PERFORMANCE_TIERS.find(tier => tier.mode === optimalMode) || PERFORMANCE_TIERS[0]
  }, [optimalMode])

  // Performance recommendations
  const recommendations = useMemo(() => {
    const { totalCells } = matrixStats
    const recs: string[] = []
    
    if (totalCells > 100000) {
      recs.push('Consider using WebGL renderer for best performance')
    }
    if (totalCells > 10000 && optimalMode === 'dom') {
      recs.push('Canvas renderer recommended for this matrix size')
    }
    if (currentMetrics.slowOperations.length > 0) {
      recs.push('Slow operations detected - try a faster renderer')
    }
    
    return recs
  }, [matrixStats, optimalMode, currentMetrics])

  const formatBytes = useCallback((bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`
  }, [])

  const renderComponent = () => {
    switch (optimalMode) {
      case 'webgl':
        return (
          <WebGLMatrixRenderer
            matrix={matrix}
            selectedPalette={selectedPalette}
            showGridLines={showGridLines}
          />
        )
      case 'canvas':
        return (
          <CanvasMatrixRenderer
            matrix={matrix}
            selectedPalette={selectedPalette}
            showGridLines={showGridLines}
          />
        )
      case 'dom':
      default:
        return (
          <VirtualizedMatrix
            matrix={matrix}
            selectedPalette={selectedPalette}
            showGridLines={showGridLines}
          />
        )
    }
  }

  if (matrix.length === 0) return null

  return (
    <div className="space-y-4">
      {/* Performance Dashboard */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${currentTier.color}`} />
              <CardTitle className="text-base">
                Matrix Renderer - {currentTier.name}
              </CardTitle>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSettings(!showSettings)}
            >
              <Settings className="w-4 h-4" />
            </Button>
          </div>
          <div className="text-sm text-muted-foreground">
            {currentTier.description}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Stats Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold">{matrixStats.totalCells.toLocaleString()}</div>
              <div className="text-xs text-muted-foreground">Total Cells</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{matrixStats.width}×{matrixStats.height}</div>
              <div className="text-xs text-muted-foreground">Dimensions</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{matrixStats.uniqueColors}</div>
              <div className="text-xs text-muted-foreground">Colors</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">{formatBytes(matrixStats.memoryEstimate)}</div>
              <div className="text-xs text-muted-foreground">Est. Memory</div>
            </div>
          </div>

          {/* Recommendations */}
          {recommendations.length > 0 && (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Performance Recommendations:</Label>
              <ul className="space-y-1">
                {recommendations.map((rec, index) => (
                  <li key={index} className="text-xs text-muted-foreground flex items-center gap-2">
                    <div className="w-1 h-1 bg-yellow-500 rounded-full" />
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Settings Panel */}
          {showSettings && (
            <div className="border-t border-border pt-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Render Mode</Label>
                  <Select
                    value={renderMode}
                    onValueChange={(value: RenderMode) => setRenderMode(value)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select render mode" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto (Recommended)</SelectItem>
                      <SelectItem value="dom">DOM Virtualized</SelectItem>
                      <SelectItem value="canvas">Canvas 2D</SelectItem>
                      <SelectItem value="webgl">WebGL</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex items-center space-x-2 pt-6">
                  <Switch
                    checked={forceMode}
                    onCheckedChange={setForceMode}
                    disabled={renderMode === 'auto'}
                  />
                  <Label>Force Selected Mode</Label>
                </div>
              </div>

              {/* Performance Tiers */}
              <div className="space-y-2">
                <Label>Performance Tiers</Label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  {PERFORMANCE_TIERS.map((tier) => (
                    <div 
                      key={tier.mode}
                      className={`p-3 rounded border text-sm ${
                        tier.mode === optimalMode 
                          ? 'border-primary bg-primary/5' 
                          : 'border-border'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        {tier.icon}
                        <span className="font-medium">{tier.name}</span>
                        {tier.mode === optimalMode && (
                          <Badge variant="secondary" className="text-xs">Active</Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Up to {tier.maxCells === Infinity ? '∞' : tier.maxCells.toLocaleString()} cells
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Render the matrix */}
      {renderComponent()}
    </div>
  )
}