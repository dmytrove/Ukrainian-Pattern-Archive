"use client"

import { useState, useMemo } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { Zap, Clock, HardDrive, Cpu } from "lucide-react"

interface PerformanceMetric {
  name: string
  renderTime: number
  memoryUsage: number
  fps: number
  batteryImpact: 'low' | 'medium' | 'high'
  maxCells: number
}

const PERFORMANCE_DATA: PerformanceMetric[] = [
  {
    name: 'DOM (Original)',
    renderTime: 850,
    memoryUsage: 45,
    fps: 12,
    batteryImpact: 'high',
    maxCells: 5000
  },
  {
    name: 'DOM (Virtualized)',
    renderTime: 120,
    memoryUsage: 15,
    fps: 55,
    batteryImpact: 'medium',
    maxCells: 10000
  },
  {
    name: 'Canvas 2D',
    renderTime: 35,
    memoryUsage: 8,
    fps: 60,
    batteryImpact: 'low',
    maxCells: 100000
  },
  {
    name: 'WebGL',
    renderTime: 8,
    memoryUsage: 12,
    fps: 60,
    batteryImpact: 'low',
    maxCells: 1000000
  }
]

const MATRIX_SIZES = [
  { name: '50×50', cells: 2500 },
  { name: '100×100', cells: 10000 },
  { name: '200×200', cells: 40000 },
  { name: '500×500', cells: 250000 },
  { name: '1000×1000', cells: 1000000 }
]

export function PerformanceComparison() {
  const [selectedSize, setSelectedSize] = useState(MATRIX_SIZES[1])

  const compatibilityData = useMemo(() => {
    return PERFORMANCE_DATA.map(metric => ({
      ...metric,
      compatible: selectedSize.cells <= metric.maxCells,
      estimatedTime: selectedSize.cells <= metric.maxCells 
        ? (metric.renderTime * (selectedSize.cells / 10000))
        : Infinity
    }))
  }, [selectedSize])

  const chartData = useMemo(() => {
    return compatibilityData
      .filter(d => d.compatible)
      .map(metric => ({
        name: metric.name,
        'Render Time (ms)': Math.round(metric.estimatedTime),
        'Memory (MB)': metric.memoryUsage,
        'FPS': metric.fps
      }))
  }, [compatibilityData])

  const getBatteryColor = (impact: string) => {
    switch (impact) {
      case 'low': return 'bg-green-500'
      case 'medium': return 'bg-yellow-500'
      case 'high': return 'bg-red-500'
      default: return 'bg-gray-500'
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="w-5 h-5" />
          Performance Comparison
        </CardTitle>
        <div className="text-sm text-muted-foreground">
          Compare rendering performance across different matrix sizes and rendering modes
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="charts">Charts</TabsTrigger>
            <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold mb-4">Matrix Size</h3>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                {MATRIX_SIZES.map((size) => (
                  <Button
                    key={size.name}
                    variant={selectedSize.name === size.name ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedSize(size)}
                    className="flex flex-col h-auto py-2"
                  >
                    <span className="font-mono">{size.name}</span>
                    <span className="text-xs opacity-70">
                      {size.cells.toLocaleString()} cells
                    </span>
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid gap-4">
              <h3 className="text-lg font-semibold">Performance Metrics</h3>
              {compatibilityData.map((metric) => (
                <div
                  key={metric.name}
                  className={`p-4 rounded-lg border ${
                    metric.compatible ? 'border-border' : 'border-red-200 bg-red-50 dark:bg-red-950/20'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold">{metric.name}</h4>
                      {!metric.compatible && (
                        <Badge variant="destructive" className="text-xs">
                          Not Compatible
                        </Badge>
                      )}
                    </div>
                    <div className={`w-3 h-3 rounded-full ${getBatteryColor(metric.batteryImpact)}`} />
                  </div>

                  {metric.compatible ? (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="text-center">
                        <div className="flex items-center justify-center gap-1 mb-1">
                          <Clock className="w-4 h-4" />
                          <span className="text-sm font-medium">Render Time</span>
                        </div>
                        <div className="text-2xl font-bold">
                          {Math.round(metric.estimatedTime)}
                          <span className="text-sm font-normal text-muted-foreground">ms</span>
                        </div>
                        <Progress 
                          value={Math.min((metric.estimatedTime / 100) * 10, 100)} 
                          className="h-1 mt-1"
                        />
                      </div>

                      <div className="text-center">
                        <div className="flex items-center justify-center gap-1 mb-1">
                          <HardDrive className="w-4 h-4" />
                          <span className="text-sm font-medium">Memory</span>
                        </div>
                        <div className="text-2xl font-bold">
                          {metric.memoryUsage}
                          <span className="text-sm font-normal text-muted-foreground">MB</span>
                        </div>
                        <Progress 
                          value={(metric.memoryUsage / 50) * 100} 
                          className="h-1 mt-1"
                        />
                      </div>

                      <div className="text-center">
                        <div className="flex items-center justify-center gap-1 mb-1">
                          <Cpu className="w-4 h-4" />
                          <span className="text-sm font-medium">FPS</span>
                        </div>
                        <div className="text-2xl font-bold">
                          {metric.fps}
                          <span className="text-sm font-normal text-muted-foreground">fps</span>
                        </div>
                        <Progress 
                          value={(metric.fps / 60) * 100} 
                          className="h-1 mt-1"
                        />
                      </div>

                      <div className="text-center">
                        <div className="flex items-center justify-center gap-1 mb-1">
                          <span className="text-sm font-medium">Max Cells</span>
                        </div>
                        <div className="text-lg font-bold">
                          {metric.maxCells === 1000000 ? '1M+' : metric.maxCells.toLocaleString()}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Battery: {metric.batteryImpact}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-4">
                      <p className="text-muted-foreground">
                        Cannot handle {selectedSize.cells.toLocaleString()} cells
                        (max: {metric.maxCells.toLocaleString()})
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="charts" className="space-y-6">
            <div className="h-80 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="Render Time (ms)" fill="#8884d8" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="h-48">
                <h4 className="text-sm font-semibold mb-2">Memory Usage</h4>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="Memory (MB)" fill="#82ca9d" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="h-48">
                <h4 className="text-sm font-semibold mb-2">Frame Rate</h4>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="FPS" fill="#ffc658" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="recommendations" className="space-y-4">
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Performance Recommendations</h3>
              
              <div className="grid gap-4">
                <Card className="border-green-200 bg-green-50 dark:bg-green-950/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base text-green-800 dark:text-green-200">
                      ✅ Best Choice for {selectedSize.name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {(() => {
                      const best = compatibilityData
                        .filter(d => d.compatible)
                        .sort((a, b) => a.estimatedTime - b.estimatedTime)[0]
                      
                      return best ? (
                        <div>
                          <p className="font-semibold">{best.name}</p>
                          <p className="text-sm text-muted-foreground">
                            Estimated render time: {Math.round(best.estimatedTime)}ms
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Memory usage: {best.memoryUsage}MB, Battery impact: {best.batteryImpact}
                          </p>
                        </div>
                      ) : (
                        <p>No compatible renderer for this size</p>
                      )
                    })()}
                  </CardContent>
                </Card>

                <div className="space-y-3">
                  <h4 className="font-semibold">General Guidelines:</h4>
                  <ul className="space-y-2 text-sm">
                    <li className="flex gap-2">
                      <span className="text-green-600">•</span>
                      Use <strong>DOM Virtualized</strong> for small patterns (&lt;10k cells) with rich interactions
                    </li>
                    <li className="flex gap-2">
                      <span className="text-blue-600">•</span>
                      Use <strong>Canvas 2D</strong> for medium patterns (10k-100k cells) with good performance
                    </li>
                    <li className="flex gap-2">
                      <span className="text-purple-600">•</span>
                      Use <strong>WebGL</strong> for large patterns (&gt;100k cells) requiring maximum performance
                    </li>
                    <li className="flex gap-2">
                      <span className="text-orange-600">•</span>
                      Enable <strong>Auto mode</strong> to automatically select the best renderer
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}