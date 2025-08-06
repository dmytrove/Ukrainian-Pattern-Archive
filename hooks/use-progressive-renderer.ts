"use client"

import { useCallback, useRef, useState, useEffect } from "react"
import { usePerformanceMonitor } from "./use-performance"

interface ProgressiveRenderOptions {
  chunkSize?: number
  maxRenderTime?: number
  priority?: 'performance' | 'quality'
}

interface RenderChunk {
  startRow: number
  endRow: number
  startCol: number
  endCol: number
  data: any[]
}

export function useProgressiveRenderer(options: ProgressiveRenderOptions = {}) {
  const {
    chunkSize = 1000,
    maxRenderTime = 16, // 60 FPS target
    priority = 'performance'
  } = options

  const { startOperation } = usePerformanceMonitor()
  const [renderProgress, setRenderProgress] = useState(0)
  const [isRendering, setIsRendering] = useState(false)
  const chunksRef = useRef<RenderChunk[]>([])
  const currentChunkRef = useRef(0)
  const abortControllerRef = useRef<AbortController | null>(null)

  // Object pool for memory optimization
  const objectPool = useRef({
    chunks: [] as RenderChunk[],
    arrays: [] as any[][],
    objects: [] as Record<string, any>[]
  })

  // Get object from pool or create new
  const getPooledObject = useCallback(<T>(type: 'chunk' | 'array' | 'object', factory: () => T): T => {
    const pool = objectPool.current
    
    switch (type) {
      case 'chunk':
        return (pool.chunks.pop() as T) || factory()
      case 'array':
        const array = pool.arrays.pop()
        if (array) {
          array.length = 0
          return array as T
        }
        return factory()
      case 'object':
        const obj = pool.objects.pop()
        if (obj) {
          Object.keys(obj).forEach(key => delete obj[key])
          return obj as T
        }
        return factory()
      default:
        return factory()
    }
  }, [])

  // Return object to pool
  const returnToPool = useCallback((obj: any, type: 'chunk' | 'array' | 'object') => {
    const pool = objectPool.current
    
    switch (type) {
      case 'chunk':
        if (pool.chunks.length < 100) pool.chunks.push(obj)
        break
      case 'array':
        if (pool.arrays.length < 100) pool.arrays.push(obj)
        break
      case 'object':
        if (pool.objects.length < 100) pool.objects.push(obj)
        break
    }
  }, [])

  // Split matrix into chunks for progressive rendering
  const createRenderChunks = useCallback((
    matrix: string[][],
    viewport?: { width: number; height: number; startRow: number; startCol: number }
  ): RenderChunk[] => {
    const chunks: RenderChunk[] = []
    const matrixHeight = matrix.length
    const matrixWidth = matrix[0]?.length || 0

    // Determine render area
    const startRow = viewport?.startRow || 0
    const endRow = viewport ? Math.min(viewport.startRow + viewport.height, matrixHeight) : matrixHeight
    const startCol = viewport?.startCol || 0
    const endCol = viewport ? Math.min(viewport.startCol + viewport.width, matrixWidth) : matrixWidth

    // Calculate optimal chunk size based on priority
    const effectiveChunkSize = priority === 'quality' ? chunkSize * 2 : chunkSize

    for (let row = startRow; row < endRow; row += Math.floor(Math.sqrt(effectiveChunkSize))) {
      for (let col = startCol; col < endCol; col += Math.floor(Math.sqrt(effectiveChunkSize))) {
        const chunkEndRow = Math.min(row + Math.floor(Math.sqrt(effectiveChunkSize)), endRow)
        const chunkEndCol = Math.min(col + Math.floor(Math.sqrt(effectiveChunkSize)), endCol)
        
        const chunkData = getPooledObject('array', () => [])
        
        for (let r = row; r < chunkEndRow; r++) {
          for (let c = col; c < chunkEndCol; c++) {
            if (matrix[r] && matrix[r][c]) {
              chunkData.push({
                row: r,
                col: c,
                symbol: matrix[r][c]
              })
            }
          }
        }

        if (chunkData.length > 0) {
          chunks.push(getPooledObject('chunk', () => ({
            startRow: row,
            endRow: chunkEndRow,
            startCol: col,
            endCol: chunkEndCol,
            data: chunkData
          })))
        } else {
          returnToPool(chunkData, 'array')
        }
      }
    }

    return chunks
  }, [chunkSize, priority, getPooledObject, returnToPool])

  // Progressive render function
  const renderProgressively = useCallback(async (
    matrix: string[][],
    renderer: (chunk: RenderChunk) => Promise<void> | void,
    viewport?: { width: number; height: number; startRow: number; startCol: number }
  ) => {
    // Cancel any existing render
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    
    const abortController = new AbortController()
    abortControllerRef.current = abortController

    const operation = startOperation('progressive-render')
    setIsRendering(true)
    setRenderProgress(0)

    try {
      // Create chunks
      chunksRef.current = createRenderChunks(matrix, viewport)
      currentChunkRef.current = 0
      const totalChunks = chunksRef.current.length

      if (totalChunks === 0) {
        setRenderProgress(100)
        setIsRendering(false)
        operation.end()
        return
      }

      // Render chunks progressively
      const renderNextChunk = async (): Promise<void> => {
        return new Promise((resolve) => {
          const renderBatch = async () => {
            const startTime = performance.now()
            
            while (currentChunkRef.current < totalChunks && 
                   performance.now() - startTime < maxRenderTime &&
                   !abortController.signal.aborted) {
              
              const chunk = chunksRef.current[currentChunkRef.current]
              await renderer(chunk)
              
              currentChunkRef.current++
              
              // Update progress
              const progress = (currentChunkRef.current / totalChunks) * 100
              setRenderProgress(progress)
            }

            if (currentChunkRef.current >= totalChunks || abortController.signal.aborted) {
              resolve()
            } else {
              // Schedule next batch
              requestAnimationFrame(() => renderBatch())
            }
          }

          renderBatch()
        })
      }

      await renderNextChunk()

      // Clean up chunks and return to pool
      chunksRef.current.forEach(chunk => {
        returnToPool(chunk.data, 'array')
        returnToPool(chunk, 'chunk')
      })
      chunksRef.current = []

      setRenderProgress(100)
    } catch (error) {
      if (!abortController.signal.aborted) {
        console.error('Progressive render error:', error)
      }
    } finally {
      setIsRendering(false)
      operation.end()
    }
  }, [createRenderChunks, maxRenderTime, startOperation, returnToPool])

  // Cancel current render
  const cancelRender = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
  }, [])

  // Adaptive chunk sizing based on performance
  const adaptiveChunkSize = useCallback((averageRenderTime: number) => {
    if (averageRenderTime > maxRenderTime * 1.5) {
      // Rendering too slow, reduce chunk size
      return Math.max(chunkSize * 0.8, 100)
    } else if (averageRenderTime < maxRenderTime * 0.5) {
      // Rendering fast, increase chunk size
      return Math.min(chunkSize * 1.2, 5000)
    }
    return chunkSize
  }, [chunkSize, maxRenderTime])

  // Clean up on unmount
  useEffect(() => {
    return () => {
      cancelRender()
      
      // Clean up object pools
      objectPool.current.chunks = []
      objectPool.current.arrays = []
      objectPool.current.objects = []
    }
  }, [cancelRender])

  return {
    renderProgressively,
    cancelRender,
    renderProgress,
    isRendering,
    adaptiveChunkSize,
    currentChunk: currentChunkRef.current,
    totalChunks: chunksRef.current.length
  }
}

// Hook for progressive matrix processing
export function useProgressiveMatrixProcessor() {
  const { renderProgressively, ...rest } = useProgressiveRenderer({
    chunkSize: 2000,
    maxRenderTime: 8, // Shorter time for processing
    priority: 'performance'
  })

  const processMatrixProgressively = useCallback(async (
    matrix: string[][],
    processor: (cells: Array<{row: number, col: number, symbol: string}>) => Promise<void> | void
  ) => {
    await renderProgressively(matrix, async (chunk) => {
      await processor(chunk.data)
    })
  }, [renderProgressively])

  return {
    processMatrixProgressively,
    ...rest
  }
}

// Memory usage tracker
export function useMemoryTracker() {
  const [memoryUsage, setMemoryUsage] = useState(0)
  const intervalRef = useRef<NodeJS.Timeout>()

  useEffect(() => {
    const updateMemoryUsage = () => {
      if (performance.memory) {
        setMemoryUsage(performance.memory.usedJSHeapSize)
      }
    }

    updateMemoryUsage()
    intervalRef.current = setInterval(updateMemoryUsage, 1000)

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [])

  const formatMemory = useCallback((bytes: number) => {
    const mb = bytes / (1024 * 1024)
    return `${mb.toFixed(1)} MB`
  }, [])

  return {
    memoryUsage,
    formattedMemoryUsage: formatMemory(memoryUsage),
    isMemoryAvailable: 'memory' in performance
  }
}