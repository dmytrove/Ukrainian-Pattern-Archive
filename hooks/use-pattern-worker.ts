"use client"

import { useRef, useCallback, useEffect } from "react"
import type { DetectedGroup, ColorPalette } from "@/types"

interface WorkerRequest {
  id: string
  resolve: (value: any) => void
  reject: (error: Error) => void
}

export function usePatternWorker() {
  const workerRef = useRef<Worker | null>(null)
  const requestsRef = useRef<Map<string, WorkerRequest>>(new Map())

  useEffect(() => {
    // Initialize worker
    if (typeof Worker !== "undefined") {
      workerRef.current = new Worker("/pattern-detection.worker.js")
      
      workerRef.current.onmessage = (event) => {
        const { type, data, error } = event.data
        
        if (type === "ERROR") {
          console.error("Worker error:", error)
          return
        }

        const requestId = data?.requestId
        if (!requestId) return

        const request = requestsRef.current.get(requestId)
        if (!request) return

        requestsRef.current.delete(requestId)

        switch (type) {
          case "DETECT_GROUPS_COMPLETE":
            request.resolve(data.groups)
            break
          case "FIND_MINIMAL_PATTERN_COMPLETE":
            request.resolve(data.pattern)
            break
          case "PROCESS_MATRIX_COMPLETE":
            request.resolve(data.matrix)
            break
          default:
            request.reject(new Error(`Unknown response type: ${type}`))
        }
      }

      workerRef.current.onerror = (error) => {
        console.error("Worker error:", error)
        // Reject all pending requests
        requestsRef.current.forEach((request) => {
          request.reject(new Error("Worker error"))
        })
        requestsRef.current.clear()
      }
    }

    return () => {
      if (workerRef.current) {
        workerRef.current.terminate()
        workerRef.current = null
      }
      requestsRef.current.clear()
    }
  }, [])

  const sendWorkerMessage = useCallback((type: string, data: any): Promise<any> => {
    return new Promise((resolve, reject) => {
      if (!workerRef.current) {
        reject(new Error("Worker not available"))
        return
      }

      const requestId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      
      requestsRef.current.set(requestId, { id: requestId, resolve, reject })
      
      workerRef.current.postMessage({
        type,
        data: { ...data, requestId }
      })

      // Timeout after 30 seconds
      setTimeout(() => {
        const request = requestsRef.current.get(requestId)
        if (request) {
          requestsRef.current.delete(requestId)
          request.reject(new Error("Worker request timeout"))
        }
      }, 30000)
    })
  }, [])

  const detectGroups = useCallback(async (matrix: string[][], patternThreshold: number): Promise<DetectedGroup[]> => {
    try {
      return await sendWorkerMessage("DETECT_GROUPS", { matrix, patternThreshold })
    } catch (error) {
      console.error("Error detecting groups:", error)
      // Fallback to main thread if worker fails
      return []
    }
  }, [sendWorkerMessage])

  const findMinimalPattern = useCallback(async (
    groupMatrix: string[][], 
    threshold: number, 
    minHeight?: number, 
    maxHeight?: number
  ) => {
    try {
      return await sendWorkerMessage("FIND_MINIMAL_PATTERN", { 
        groupMatrix, 
        threshold, 
        minHeight, 
        maxHeight 
      })
    } catch (error) {
      console.error("Error finding minimal pattern:", error)
      return null
    }
  }, [sendWorkerMessage])

  const processMatrix = useCallback(async (
    imageData: ImageData, 
    gridSize: { width: number; height: number }, 
    palette: ColorPalette
  ): Promise<string[][]> => {
    try {
      return await sendWorkerMessage("PROCESS_MATRIX", { 
        imageData: {
          data: Array.from(imageData.data),
          width: imageData.width,
          height: imageData.height
        }, 
        gridSize, 
        palette 
      })
    } catch (error) {
      console.error("Error processing matrix:", error)
      return []
    }
  }, [sendWorkerMessage])

  const isWorkerAvailable = useCallback(() => {
    return workerRef.current !== null && typeof Worker !== "undefined"
  }, [])

  return {
    detectGroups,
    findMinimalPattern,
    processMatrix,
    isWorkerAvailable
  }
}