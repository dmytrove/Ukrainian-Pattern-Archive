"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PenIcon as Pattern } from "lucide-react"

interface PatternDetectionSettingsProps {
  patternThreshold: number
  setPatternThreshold: (value: number) => void
}

export function PatternDetectionSettings({ patternThreshold, setPatternThreshold }: PatternDetectionSettingsProps) {
  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Pattern className="w-5 h-5" />
          Pattern Detection
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div>
            <Label htmlFor="threshold">Pattern Similarity Threshold</Label>
            <div className="flex items-center space-x-2">
              <Input
                id="threshold"
                type="number"
                min="0.1"
                max="1.0"
                step="0.1"
                value={patternThreshold}
                onChange={(e) => setPatternThreshold(Number.parseFloat(e.target.value) || 0.8)}
                className="bg-background border-input"
              />
              <span className="text-sm text-muted-foreground">({Math.round(patternThreshold * 100)}%)</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Lower values detect patterns with more typos/variations
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
