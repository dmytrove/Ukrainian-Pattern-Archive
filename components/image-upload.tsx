"use client"

import type React from "react"

import { useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Upload } from "lucide-react"

interface ImageUploadProps {
  onImageUpload: (event: React.ChangeEvent<HTMLInputElement>) => void
  image: HTMLImageElement | null
}

export function ImageUpload({ onImageUpload, image }: ImageUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="w-5 h-5" />
          Upload Image
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div>
            <Input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={onImageUpload}
              className="cursor-pointer bg-background border-input"
            />
          </div>
          {image && (
            <div className="text-sm text-muted-foreground">
              Image loaded: {image.width} × {image.height} pixels
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
