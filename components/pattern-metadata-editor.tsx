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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { 
  Save, 
  X, 
  Plus, 
  Tag, 
  Edit3, 
  Sparkles, 
  Hash,
  Calendar,
  FileImage,
  Wand2
} from "lucide-react"

interface PatternLibraryItem {
  id: string
  name: string
  pattern: string[][]
  width: number
  height: number
  tags: string[]
  createdAt: Date
  alternativeNames?: string[]
  aiGenerated?: boolean
}

interface PatternMetadataEditorProps {
  isOpen: boolean
  onClose: () => void
  pattern: PatternLibraryItem | null
  onSave: (metadata: {
    name: string
    tags: string[]
    alternativeNames: string[]
  }) => void
  onOpenAiNaming?: () => void
}

export function PatternMetadataEditor({
  isOpen,
  onClose,
  pattern,
  onSave,
  onOpenAiNaming
}: PatternMetadataEditorProps) {
  const [name, setName] = useState("")
  const [tags, setTags] = useState<string[]>([])
  const [alternativeNames, setAlternativeNames] = useState<string[]>([])
  const [newTag, setNewTag] = useState("")
  const [newAltName, setNewAltName] = useState("")

  // Reset form when pattern changes
  useEffect(() => {
    if (pattern) {
      setName(pattern.name)
      setTags([...pattern.tags])
      setAlternativeNames([...(pattern.alternativeNames || [])])
      setNewTag("")
      setNewAltName("")
    }
  }, [pattern])

  const handleSave = () => {
    if (!name.trim()) return

    onSave({
      name: name.trim(),
      tags: tags.filter(tag => tag.trim()),
      alternativeNames: alternativeNames.filter(name => name.trim())
    })
    onClose()
  }

  const addTag = () => {
    if (newTag.trim() && !tags.includes(newTag.trim())) {
      setTags([...tags, newTag.trim()])
      setNewTag("")
    }
  }

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove))
  }

  const addAlternativeName = () => {
    if (newAltName.trim() && !alternativeNames.includes(newAltName.trim())) {
      setAlternativeNames([...alternativeNames, newAltName.trim()])
      setNewAltName("")
    }
  }

  const removeAlternativeName = (nameToRemove: string) => {
    setAlternativeNames(alternativeNames.filter(name => name !== nameToRemove))
  }

  const handleKeyPress = (e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      action()
    }
  }

  if (!pattern) return null

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] overflow-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit3 className="w-5 h-5" />
            Edit Pattern Metadata
          </DialogTitle>
          <DialogDescription>
            Update the name, tags, and alternative names for this pattern
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Pattern Info */}
          <Card className="border-muted">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm flex items-center gap-2">
                <FileImage className="w-4 h-4" />
                Pattern Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Dimensions:</span>
                <span className="font-medium">{pattern.width} × {pattern.height} cells</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Created:</span>
                <span className="font-medium">{pattern.createdAt.toLocaleDateString()}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Type:</span>
                <div className="flex items-center gap-2">
                  {pattern.aiGenerated && (
                    <Badge variant="secondary" className="text-xs">
                      <Sparkles className="w-3 h-3 mr-1" />
                      AI Named
                    </Badge>
                  )}
                  <span className="font-medium">
                    {pattern.width === pattern.height ? 'Square' : 
                     pattern.width > pattern.height ? 'Horizontal' : 'Vertical'}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Pattern Name */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label htmlFor="pattern-name" className="text-sm font-medium">
                Pattern Name
              </Label>
              {onOpenAiNaming && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onOpenAiNaming}
                  className="text-xs"
                >
                  <Wand2 className="w-3 h-3 mr-1" />
                  AI Suggest
                </Button>
              )}
            </div>
            <Input
              id="pattern-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter pattern name..."
              className="text-base"
            />
          </div>

          <Separator />

          {/* Tags */}
          <div className="space-y-3">
            <Label className="text-sm font-medium flex items-center gap-2">
              <Tag className="w-4 h-4" />
              Tags
            </Label>
            
            {/* Add Tag Input */}
            <div className="flex gap-2">
              <Input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyPress={(e) => handleKeyPress(e, addTag)}
                placeholder="Add a tag..."
                className="flex-1"
              />
              <Button onClick={addTag} size="sm" disabled={!newTag.trim()}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>

            {/* Current Tags */}
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {tags.map((tag, index) => (
                  <Badge 
                    key={index} 
                    variant="secondary" 
                    className="flex items-center gap-1 pr-1"
                  >
                    {tag}
                    <button
                      onClick={() => removeTag(tag)}
                      className="ml-1 hover:bg-red-100 rounded-full p-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <Separator />

          {/* Alternative Names */}
          <div className="space-y-3">
            <Label className="text-sm font-medium flex items-center gap-2">
              <Hash className="w-4 h-4" />
              Alternative Names
            </Label>
            <p className="text-xs text-muted-foreground">
              Other names this pattern might be known by (e.g., regional variations, translations)
            </p>
            
            {/* Add Alternative Name Input */}
            <div className="flex gap-2">
              <Input
                value={newAltName}
                onChange={(e) => setNewAltName(e.target.value)}
                onKeyPress={(e) => handleKeyPress(e, addAlternativeName)}
                placeholder="Add alternative name..."
                className="flex-1"
              />
              <Button onClick={addAlternativeName} size="sm" disabled={!newAltName.trim()}>
                <Plus className="w-4 h-4" />
              </Button>
            </div>

            {/* Current Alternative Names */}
            {alternativeNames.length > 0 && (
              <div className="space-y-2">
                {alternativeNames.map((altName, index) => (
                  <div 
                    key={index} 
                    className="flex items-center justify-between bg-muted/50 rounded-md px-3 py-2"
                  >
                    <span className="text-sm">{altName}</span>
                    <button
                      onClick={() => removeAlternativeName(altName)}
                      className="text-red-500 hover:text-red-700 p-1"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!name.trim()}>
            <Save className="w-4 h-4 mr-2" />
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}