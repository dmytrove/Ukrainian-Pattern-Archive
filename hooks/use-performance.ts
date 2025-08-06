"use client"

import { useCallback, useRef, useEffect, useState } from "react"

export interface PerformanceMetrics {
  renderTime: number
  memoryUsage?: number
  operationCount: number
  averageOperationTime: number
  slowOperations: { name: string; duration: number; timestamp: number }[]
}

interface PerformanceEntry {
  name: string
  startTime: number
  duration?: number
}

export function usePerformanceMonitor() {
  const metricsRef = useRef<Map<string, PerformanceEntry[]>>(new Map())
  const [currentMetrics, setCurrentMetrics] = useState<PerformanceMetrics>({
    renderTime: 0,
    operationCount: 0,
    averageOperationTime: 0,
    slowOperations: []
  })

  const startOperation = useCallback((name: string) => {
    const startTime = performance.now()
    const operations = metricsRef.current.get(name) || []
    operations.push({ name, startTime })
    metricsRef.current.set(name, operations)
    
    return {
      end: () => {
        const endTime = performance.now()
        const duration = endTime - startTime
        
        // Update the operation with duration
        const operation = operations[operations.length - 1]
        if (operation && operation.startTime === startTime) {
          operation.duration = duration
        }

        // Update metrics
        updateMetrics()
        
        return duration
      }
    }
  }, [])

  const updateMetrics = useCallback(() => {
    const allOperations: PerformanceEntry[] = []
    metricsRef.current.forEach(operations => {
      allOperations.push(...operations.filter(op => op.duration !== undefined))
    })

    if (allOperations.length === 0) return

    const totalDuration = allOperations.reduce((sum, op) => sum + (op.duration || 0), 0)
    const averageTime = totalDuration / allOperations.length
    
    // Find slow operations (> 100ms)
    const slowOps = allOperations
      .filter(op => (op.duration || 0) > 100)
      .map(op => ({
        name: op.name,
        duration: op.duration || 0,
        timestamp: op.startTime
      }))
      .sort((a, b) => b.duration - a.duration)
      .slice(0, 10) // Keep only top 10 slowest

    const metrics: PerformanceMetrics = {
      renderTime: totalDuration,
      operationCount: allOperations.length,
      averageOperationTime: averageTime,
      slowOperations: slowOps
    }

    // Add memory usage if available
    if ('memory' in performance) {
      const memory = (performance as any).memory
      metrics.memoryUsage = memory.usedJSHeapSize
    }

    setCurrentMetrics(metrics)
  }, [])

  const clearMetrics = useCallback(() => {
    metricsRef.current.clear()
    setCurrentMetrics({
      renderTime: 0,
      operationCount: 0,
      averageOperationTime: 0,
      slowOperations: []
    })
  }, [])

  // Cleanup old metrics (keep only last 1000 operations)
  useEffect(() => {
    const cleanup = () => {
      metricsRef.current.forEach((operations, key) => {
        if (operations.length > 1000) {
          metricsRef.current.set(key, operations.slice(-1000))
        }
      })
    }

    const interval = setInterval(cleanup, 30000) // Cleanup every 30 seconds
    return () => clearInterval(interval)
  }, [])

  return {
    startOperation,
    currentMetrics,
    clearMetrics
  }
}

// Hook for measuring React component render times
export function useRenderPerformance(componentName: string) {
  const renderStartRef = useRef<number>(0)
  const { startOperation } = usePerformanceMonitor()

  useEffect(() => {
    renderStartRef.current = performance.now()
  })

  useEffect(() => {
    const renderTime = performance.now() - renderStartRef.current
    if (renderTime > 0) {
      const operation = startOperation(`${componentName}-render`)
      setTimeout(() => operation.end(), 0)
    }
  })
}

// Hook for measuring async operations
export function useAsyncPerformance() {
  const { startOperation } = usePerformanceMonitor()

  const measureAsync = useCallback(async <T>(
    name: string,
    asyncOperation: () => Promise<T>
  ): Promise<T> => {
    const operation = startOperation(name)
    try {
      const result = await asyncOperation()
      operation.end()
      return result
    } catch (error) {
      operation.end()
      throw error
    }
  }, [startOperation])

  return { measureAsync }
}

// Hook for measuring memory usage
export function useMemoryMonitor() {
  const [memoryInfo, setMemoryInfo] = useState<{
    used: number
    total: number
    limit: number
  } | null>(null)

  useEffect(() => {
    const updateMemoryInfo = () => {
      if ('memory' in performance) {
        const memory = (performance as any).memory
        setMemoryInfo({
          used: memory.usedJSHeapSize,
          total: memory.totalJSHeapSize,
          limit: memory.jsHeapSizeLimit
        })
      }
    }

    updateMemoryInfo()
    const interval = setInterval(updateMemoryInfo, 5000) // Update every 5 seconds
    
    return () => clearInterval(interval)
  }, [])

  const formatBytes = useCallback((bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }, [])

  return {
    memoryInfo,
    formatBytes,
    isMemoryAvailable: 'memory' in performance
  }
}

// Performance debugging utilities
export function usePerformanceProfiler() {
  const profileRef = useRef<{ [key: string]: number[] }>({})

  const profile = useCallback((name: string, fn: () => void) => {
    const start = performance.now()
    fn()
    const end = performance.now()
    const duration = end - start

    if (!profileRef.current[name]) {
      profileRef.current[name] = []
    }
    profileRef.current[name].push(duration)

    // Keep only last 100 measurements
    if (profileRef.current[name].length > 100) {
      profileRef.current[name] = profileRef.current[name].slice(-100)
    }

    return duration
  }, [])

  const getProfileStats = useCallback((name: string) => {
    const measurements = profileRef.current[name] || []
    if (measurements.length === 0) return null

    const sum = measurements.reduce((a, b) => a + b, 0)
    const avg = sum / measurements.length
    const min = Math.min(...measurements)
    const max = Math.max(...measurements)

    return { avg, min, max, count: measurements.length }
  }, [])

  const getAllProfileStats = useCallback(() => {
    const stats: { [key: string]: any } = {}
    Object.keys(profileRef.current).forEach(name => {
      stats[name] = getProfileStats(name)
    })
    return stats
  }, [getProfileStats])

  return {
    profile,
    getProfileStats,
    getAllProfileStats
  }
}