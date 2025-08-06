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
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Sparkles, Edit2 } from "lucide-react"

interface AiNameSuggestion {
  primary: string
  alternatives: string[]
}

interface AiNameSelectionDialogProps {
  isOpen: boolean
  onClose: () => void
  suggestions: AiNameSuggestion | null
  currentName: string
  onSelectName: (name: string) => void
}

export function AiNameSelectionDialog({
  isOpen,
  onClose,
  suggestions,
  currentName,
  onSelectName
}: AiNameSelectionDialogProps) {
  const [selectedName, setSelectedName] = useState<string>("")
  const [customName, setCustomName] = useState("")
  const [useCustom, setUseCustom] = useState(false)

  // Reset when dialog opens
  useEffect(() => {
    if (isOpen && suggestions) {
      setSelectedName(suggestions.primary)
      setCustomName("")
      setUseCustom(false)
    }
  }, [isOpen, suggestions])

  const handleConfirm = () => {
    const nameToUse = useCustom ? customName : selectedName
    if (nameToUse && nameToUse.trim()) {
      onSelectName(nameToUse.trim())
      onClose()
    }
  }

  if (!suggestions) return null

  const allSuggestions = [suggestions.primary, ...suggestions.alternatives]

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-500" />
            AI Pattern Name Suggestions
          </DialogTitle>
          <DialogDescription>
            Choose a name for your pattern from AI suggestions or enter your own
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium">Current name</Label>
            <div className="text-sm text-muted-foreground bg-muted px-3 py-2 rounded">
              {currentName}
            </div>
          </div>

          <div className="space-y-3">
            <Label className="text-sm font-medium">AI Suggestions</Label>
            <RadioGroup 
              value={useCustom ? "" : selectedName} 
              onValueChange={(value) => {
                setSelectedName(value)
                setUseCustom(false)
              }}
            >
              {allSuggestions.map((name, index) => (
                <div key={index} className="flex items-center space-x-2">
                  <RadioGroupItem value={name} id={`name-${index}`} />
                  <Label 
                    htmlFor={`name-${index}`} 
                    className="flex-1 cursor-pointer py-2"
                  >
                    <span className="font-medium">{name}</span>
                    {index === 0 && (
                      <span className="ml-2 text-xs text-muted-foreground">(recommended)</span>
                    )}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-2">
              <RadioGroupItem 
                checked={useCustom}
                onClick={() => setUseCustom(true)}
                id="custom-name"
              />
              <Label 
                htmlFor="custom-name" 
                className="flex items-center gap-2 cursor-pointer"
              >
                <Edit2 className="w-4 h-4" />
                Use custom name
              </Label>
            </div>
            <Input
              placeholder="Enter custom name..."
              value={customName}
              onChange={(e) => {
                setCustomName(e.target.value)
                setUseCustom(true)
              }}
              onFocus={() => setUseCustom(true)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Keep Current
          </Button>
          <Button 
            onClick={handleConfirm}
            disabled={useCustom ? !customName.trim() : !selectedName}
          >
            Apply Name
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}