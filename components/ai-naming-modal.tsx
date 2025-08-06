"use client"

import { useState, useEffect } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Sparkles, Bot, User, Wand2, Copy, Check, X, RefreshCw, Eye, FileText, Image, Hash, Palette } from "lucide-react"

interface AiNamingResult {
  primary: string
  alternatives: string[]
}

interface PatternInfo {
  id: string
  name: string
  width: number
  height: number
  pattern: string[][]
}

interface AiNamingModalProps {
  isOpen: boolean
  onClose: () => void
  pattern: PatternInfo | null
  onApplyName: (name: string, alternatives: string[]) => void
  onGenerateNames: (pattern: PatternInfo) => Promise<AiNamingResult | null>
  onGeneratePreview?: (pattern: PatternInfo) => Promise<{
    prompt: string
    imageUrl: string
    patternData: string
    colorLegend: string
  } | null>
}

export function AiNamingModal({
  isOpen,
  onClose,
  pattern,
  onApplyName,
  onGenerateNames,
  onGeneratePreview
}: AiNamingModalProps) {
  const [suggestions, setSuggestions] = useState<AiNamingResult | null>(null)
  const [selectedName, setSelectedName] = useState<string>("")
  const [customName, setCustomName] = useState("")
  const [useCustom, setUseCustom] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)
  const [showPreview, setShowPreview] = useState(false)
  const [previewData, setPreviewData] = useState<{
    prompt: string
    imageUrl: string
    patternData: string
    colorLegend: string
  } | null>(null)

  // Reset state when dialog opens
  useEffect(() => {
    if (isOpen && pattern) {
      setSuggestions(null)
      setSelectedName("")
      setCustomName("")
      setUseCustom(false)
      setError(null)
      setCopiedIndex(null)
      setShowPreview(false)
      setPreviewData(null)
      
      // Auto-generate names when opening
      generateNames()
    }
  }, [isOpen, pattern])

  const generateNames = async () => {
    if (!pattern) return

    setIsGenerating(true)
    setError(null)
    
    try {
      const result = await onGenerateNames(pattern)
      if (result) {
        setSuggestions(result)
        setSelectedName(result.primary)
      } else {
        setError("Failed to generate name suggestions")
      }
    } catch (err) {
      setError("Error generating names: " + (err as Error).message)
    } finally {
      setIsGenerating(false)
    }
  }

  const handleApply = () => {
    const nameToUse = useCustom ? customName.trim() : selectedName
    if (!nameToUse) return

    const alternatives = suggestions ? 
      [suggestions.primary, ...suggestions.alternatives].filter(name => name !== nameToUse) : 
      []
    
    onApplyName(nameToUse, alternatives)
    onClose()
  }

  const generatePreview = async () => {
    if (!pattern || !onGeneratePreview) return

    try {
      const preview = await onGeneratePreview(pattern)
      if (preview) {
        setPreviewData(preview)
        setShowPreview(true)
      }
    } catch (err) {
      console.error('Failed to generate preview:', err)
    }
  }

  const copyToClipboard = async (text: string, index: number) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedIndex(index)
      setTimeout(() => setCopiedIndex(null), 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  if (!pattern) return null

  const allSuggestions = suggestions ? [suggestions.primary, ...suggestions.alternatives] : []

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-500" />
            AI Pattern Naming Assistant
          </DialogTitle>
          <DialogDescription>
            Get intelligent name suggestions for "{pattern.name}" ({pattern.width}×{pattern.height})
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Current Pattern Info */}
          <Card className="border-muted">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <User className="w-4 h-4" />
                Current Pattern
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{pattern.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {pattern.width} × {pattern.height} cells
                  </p>
                </div>
                <div className="flex gap-2">
                  {onGeneratePreview && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={generatePreview}
                      disabled={isGenerating}
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      Preview Query
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={generateNames}
                    disabled={isGenerating}
                  >
                    <RefreshCw className={`w-4 h-4 mr-2 ${isGenerating ? 'animate-spin' : ''}`} />
                    {isGenerating ? 'Generating...' : 'Regenerate'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Error Display */}
          {error && (
            <Card className="border-red-200 bg-red-50">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 text-red-700">
                  <X className="w-4 h-4" />
                  <p className="text-sm">{error}</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Preview Section */}
          {showPreview && previewData && (
            <Card className="border-blue-200">
              <CardHeader>
                <CardTitle className="text-sm flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-blue-500" />
                    Query Preview
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowPreview(false)}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* System Prompt */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    <Label className="text-sm font-medium">System Prompt</Label>
                  </div>
                  <div className="bg-muted rounded p-3 max-h-32 overflow-y-auto">
                    <pre className="text-xs whitespace-pre-wrap">{previewData.prompt}</pre>
                  </div>
                </div>

                {/* Pattern Data */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Hash className="w-4 h-4" />
                    <Label className="text-sm font-medium">Pattern Data</Label>
                  </div>
                  <div className="bg-muted rounded p-3 max-h-32 overflow-y-auto">
                    <pre className="text-xs font-mono">{previewData.patternData}</pre>
                  </div>
                </div>

                {/* Color Legend */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4" />
                    <Label className="text-sm font-medium">Color Legend</Label>
                  </div>
                  <div className="bg-muted rounded p-3">
                    <p className="text-xs">{previewData.colorLegend}</p>
                  </div>
                </div>

                {/* Pattern Image */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Image className="w-4 h-4" />
                    <Label className="text-sm font-medium">Generated Image</Label>
                  </div>
                  <div className="bg-muted rounded p-3 flex justify-center">
                    <img 
                      src={previewData.imageUrl} 
                      alt="Pattern preview" 
                      className="max-w-full max-h-48 object-contain border rounded"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Loading State */}
          {isGenerating && (
            <Card className="border-blue-200 bg-blue-50">
              <CardContent className="pt-6">
                <div className="flex items-center gap-2 text-blue-700">
                  <Bot className="w-4 h-4 animate-pulse" />
                  <p className="text-sm">AI is analyzing your pattern and generating Ukrainian names...</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* AI Suggestions */}
          {suggestions && !isGenerating && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Bot className="w-4 h-4 text-blue-500" />
                  AI Suggestions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <RadioGroup 
                  value={useCustom ? "" : selectedName} 
                  onValueChange={(value) => {
                    setSelectedName(value)
                    setUseCustom(false)
                  }}
                >
                  {allSuggestions.map((name, index) => (
                    <div key={index} className="flex items-center justify-between group">
                      <div className="flex items-center space-x-2 flex-1">
                        <RadioGroupItem value={name} id={`suggestion-${index}`} />
                        <Label 
                          htmlFor={`suggestion-${index}`} 
                          className="flex-1 cursor-pointer py-2"
                        >
                          <span className="font-medium">{name}</span>
                          {index === 0 && (
                            <Badge variant="secondary" className="ml-2 text-xs">
                              <Wand2 className="w-3 h-3 mr-1" />
                              Recommended
                            </Badge>
                          )}
                        </Label>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => copyToClipboard(name, index)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        {copiedIndex === index ? (
                          <Check className="w-3 h-3 text-green-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </Button>
                    </div>
                  ))}
                </RadioGroup>
              </CardContent>
            </Card>
          )}

          {/* Custom Name Input */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <User className="w-4 h-4 text-green-500" />
                Custom Name
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2">
                <Checkbox 
                  checked={useCustom}
                  onCheckedChange={(checked) => setUseCustom(!!checked)}
                  id="custom-option"
                />
                <Label 
                  htmlFor="custom-option" 
                  className="cursor-pointer"
                >
                  Use your own name
                </Label>
              </div>
              <Textarea
                placeholder="Enter your custom pattern name..."
                value={customName}
                onChange={(e) => {
                  setCustomName(e.target.value)
                  setUseCustom(true)
                }}
                onFocus={() => setUseCustom(true)}
                className="min-h-[80px]"
              />
              {customName && (
                <p className="text-xs text-muted-foreground">
                  Preview: <span className="font-medium">{customName}</span>
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            onClick={handleApply}
            disabled={useCustom ? !customName.trim() : !selectedName}
            className="min-w-[100px]"
          >
            <Sparkles className="w-4 h-4 mr-2" />
            Apply Name
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}