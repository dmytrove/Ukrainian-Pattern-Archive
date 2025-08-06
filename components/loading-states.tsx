"use client"

import { Loader2, Image, Grid, Zap } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg"
  className?: string
}

export function LoadingSpinner({ size = "md", className }: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: "w-4 h-4",
    md: "w-6 h-6", 
    lg: "w-8 h-8"
  }

  return (
    <Loader2 className={`animate-spin ${sizeClasses[size]} ${className}`} />
  )
}

interface ProcessingIndicatorProps {
  stage: "uploading" | "processing" | "detecting" | "complete"
  progress?: number
  message?: string
}

export function ProcessingIndicator({ stage, progress, message }: ProcessingIndicatorProps) {
  const stages = [
    { key: "uploading", label: "Uploading Image", icon: Image },
    { key: "processing", label: "Processing Matrix", icon: Grid },
    { key: "detecting", label: "Detecting Patterns", icon: Zap },
    { key: "complete", label: "Complete", icon: null }
  ]

  const currentStageIndex = stages.findIndex(s => s.key === stage)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LoadingSpinner size="sm" />
          Processing Pattern
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {progress !== undefined && (
          <div className="space-y-2">
            <Progress value={progress} className="w-full" />
            <p className="text-sm text-muted-foreground text-center">
              {Math.round(progress)}% complete
            </p>
          </div>
        )}

        <div className="space-y-3">
          {stages.slice(0, -1).map((stageInfo, index) => {
            const Icon = stageInfo.icon!
            const isActive = index === currentStageIndex
            const isComplete = index < currentStageIndex
            
            return (
              <div key={stageInfo.key} className="flex items-center gap-3">
                <div className={`
                  flex items-center justify-center w-8 h-8 rounded-full border-2
                  ${isComplete ? "bg-green-100 border-green-500 text-green-700 dark:bg-green-900 dark:border-green-400 dark:text-green-300" :
                    isActive ? "bg-blue-100 border-blue-500 text-blue-700 dark:bg-blue-900 dark:border-blue-400 dark:text-blue-300" :
                    "bg-gray-100 border-gray-300 text-gray-500 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-400"}
                `}>
                  {isActive ? (
                    <LoadingSpinner size="sm" />
                  ) : (
                    <Icon className="w-4 h-4" />
                  )}
                </div>
                <span className={`
                  text-sm font-medium
                  ${isComplete ? "text-green-700 dark:text-green-300" :
                    isActive ? "text-blue-700 dark:text-blue-300" :
                    "text-gray-500 dark:text-gray-400"}
                `}>
                  {stageInfo.label}
                </span>
              </div>
            )
          })}
        </div>

        {message && (
          <p className="text-sm text-muted-foreground mt-4 p-3 bg-muted rounded">
            {message}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export function MatrixPreviewSkeleton() {
  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <Skeleton className="h-6 w-32" />
      </CardHeader>
      <CardContent className="space-y-4">
        <Skeleton className="h-4 w-48" />
        
        <div className="border border-border rounded p-2 bg-muted/20">
          <div className="grid grid-cols-20 gap-0.5 max-w-md mx-auto">
            {Array.from({ length: 100 }, (_, i) => (
              <Skeleton key={i} className="aspect-square" />
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center gap-1">
              <Skeleton className="w-3 h-3 rounded-sm" />
              <Skeleton className="h-3 w-3" />
              <Skeleton className="h-3 w-12" />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

export function PatternGridSkeleton() {
  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: 6 }, (_, i) => (
        <Card key={i} className="bg-card border-border">
          <CardHeader className="pb-3">
            <div className="flex justify-between items-center">
              <Skeleton className="h-5 w-16" />
              <Skeleton className="h-5 w-12 rounded-full" />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Skeleton className="h-4 w-20 mb-2" />
              <Skeleton className="h-20 w-full" />
            </div>
            
            <div>
              <Skeleton className="h-4 w-24 mb-2" />
              <Skeleton className="h-16 w-full" />
            </div>

            <div className="flex gap-2">
              <Skeleton className="h-8 flex-1" />
              <Skeleton className="h-8 flex-1" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export function PageGridSkeleton() {
  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {Array.from({ length: 8 }, (_, i) => (
        <Card key={i} className="bg-card border-border">
          <CardHeader className="pb-2">
            <Skeleton className="h-4 w-full" />
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="aspect-[4/3] w-full" />
            <div className="space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-16" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-7 flex-1" />
              <Skeleton className="h-7 w-16" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

interface InlineLoadingProps {
  message?: string
  size?: "sm" | "md" | "lg"
}

export function InlineLoading({ message = "Loading...", size = "md" }: InlineLoadingProps) {
  return (
    <div className="flex items-center justify-center gap-2 p-4">
      <LoadingSpinner size={size} />
      <span className="text-sm text-muted-foreground">{message}</span>
    </div>
  )
}

export function FullPageLoading({ message = "Loading application..." }: { message?: string }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-4">
        <LoadingSpinner size="lg" />
        <p className="text-lg font-medium">{message}</p>
        <p className="text-sm text-muted-foreground">
          Please wait while we set things up
        </p>
      </div>
    </div>
  )
}