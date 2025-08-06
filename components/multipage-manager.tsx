"use client"

import type React from "react"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { FileImage, Trash2, Download, Upload, Scan, Eye, Clock, Edit } from "lucide-react"
import type { PageInfo, BookInfo } from "@/types"
import { PageEditorDialog } from "./page-editor-dialog"

interface MultipageManagerProps {
  pages: PageInfo[]
  currentPageId: string | null
  onPagesChange: (pages: PageInfo[]) => void
  onCurrentPageChange: (pageId: string) => void
  onImageUpload: (files: FileList) => void
  onScanPage: (pageId: string) => void
  onScanAllPages: () => void
  isProcessing: boolean
  books?: BookInfo[]
  onCreateBook?: (bookData: Omit<BookInfo, 'id' | 'createdAt' | 'lastModified'>) => Promise<BookInfo>
}

export function MultipageManager({
  pages,
  currentPageId,
  onPagesChange,
  onCurrentPageChange,
  onImageUpload,
  onScanPage,
  onScanAllPages,
  isProcessing,
  books = [],
  onCreateBook,
}: MultipageManagerProps) {
  const [dragOver, setDragOver] = useState(false)
  const [editingPage, setEditingPage] = useState<PageInfo | null>(null)

  const parseHeightFromFilename = (filename: string): { min: number; max: number } | undefined => {
    // Match patterns like "Height_19" or "Height_17-18"
    const heightMatch = filename.match(/Height_(\d+)(?:-(\d+))?/i)
    if (heightMatch) {
      const min = Number.parseInt(heightMatch[1])
      const max = heightMatch[2] ? Number.parseInt(heightMatch[2]) : min
      return { min, max }
    }
    return undefined
  }

  const handleFileUpload = (files: FileList) => {
    const newPages: PageInfo[] = []

    Array.from(files).forEach((file) => {
      if (file.type.startsWith("image/")) {
        const img = new Image()
        img.onload = () => {
          const detectedHeight = parseHeightFromFilename(file.name)
          const newPage: PageInfo = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            name: file.name.replace(/\.[^/.]+$/, ""), // Remove extension
            filename: file.name,
            image: img,
            matrix: [],
            regions: [],
            detectedHeight,
          }

          newPages.push(newPage)

          // Update pages when all images are loaded
          if (newPages.length === files.length) {
            const updatedPages = [...pages, ...newPages]
            onPagesChange(updatedPages)

            // Select the first new page if no page is currently selected
            if (!currentPageId && updatedPages.length > 0) {
              onCurrentPageChange(newPages[0].id)
            }
          }
        }
        img.src = URL.createObjectURL(file)
      }
    })
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    if (e.dataTransfer.files) {
      handleFileUpload(e.dataTransfer.files)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
  }

  const deletePage = (pageId: string) => {
    const updatedPages = pages.filter((p) => p.id !== pageId)
    onPagesChange(updatedPages)

    if (currentPageId === pageId && updatedPages.length > 0) {
      onCurrentPageChange(updatedPages[0].id)
    } else if (updatedPages.length === 0) {
      onCurrentPageChange("")
    }
  }

  const updatePageName = (pageId: string, name: string) => {
    onPagesChange(pages.map((p) => (p.id === pageId ? { ...p, name } : p)))
  }

  const exportAllPages = () => {
    pages.forEach((page) => {
      if (!page.matrix || page.matrix.length === 0) return

      const csvContent = page.matrix.map((row) => row.join(",")).join("\n")
      const blob = new Blob([csvContent], { type: "text/csv" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `${page.name}-matrix.csv`
      a.click()
      URL.revokeObjectURL(url)
    })
  }

  const exportPage = (page: PageInfo) => {
    if (!page.matrix || page.matrix.length === 0) return

    const csvContent = page.matrix.map((row) => row.join(",")).join("\n")
    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${page.name}-matrix.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const getPageStatus = (page: PageInfo) => {
    if (!page.isScanned && (!page.matrix || page.matrix.length === 0)) {
      return { status: "pending", color: "text-muted-foreground" }
    }
    if (page.regions && page.regions.length > 0) {
      return { status: "regions", color: "text-blue-500" }
    }
    if (page.isScanned || (page.matrix && page.matrix.length > 0)) {
      return { status: "scanned", color: "text-green-500" }
    }
    return { status: "pending", color: "text-muted-foreground" }
  }

  const handlePageSave = (updatedPage: PageInfo) => {
    onPagesChange(pages.map(p => p.id === updatedPage.id ? updatedPage : p))
  }

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileImage className="w-5 h-5" />
            Pages ({pages.length})
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={exportAllPages} disabled={pages.length === 0}>
              <Download className="w-4 h-4 mr-2" />
              Export All
            </Button>
            <Button size="sm" variant="outline" onClick={onScanAllPages} disabled={pages.length === 0 || isProcessing}>
              <Scan className="w-4 h-4 mr-2" />
              {isProcessing ? "Scanning..." : "Scan All"}
            </Button>
            <label className="cursor-pointer">
              <Button size="sm" variant="outline" asChild>
                <span>
                  <Upload className="w-4 h-4 mr-2" />
                  Add Pages
                </span>
              </Button>
              <input
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
              />
            </label>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {pages.length === 0 ? (
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragOver ? "border-primary bg-primary/5" : "border-border"
            }`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
          >
            <FileImage className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground mb-2">No pages uploaded yet</p>
            <p className="text-sm text-muted-foreground mb-4">
              Drag and drop multiple images here or click "Add Pages" to upload
            </p>
            <p className="text-xs text-muted-foreground">
              Supports: JPG, PNG, GIF • Filename format: Page_010_Bands_Height_19.jpg (auto-detects pattern height)
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Summary Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-muted/20 rounded-lg">
              <div className="text-center">
                <div className="text-2xl font-bold">{pages.length}</div>
                <div className="text-sm text-muted-foreground">Total Pages</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-500">
                  {pages.filter((p) => p.isScanned || (p.matrix && p.matrix.length > 0)).length}
                </div>
                <div className="text-sm text-muted-foreground">Scanned</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-500">
                  {pages.filter((p) => p.regions && p.regions.length > 0).length}
                </div>
                <div className="text-sm text-muted-foreground">With Regions</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-500">{pages.filter((p) => p.detectedHeight).length}</div>
                <div className="text-sm text-muted-foreground">Auto-Height</div>
              </div>
            </div>

            {/* Pages Grid */}
            <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {pages.map((page) => {
                const isSelected = currentPageId === page.id
                const status = getPageStatus(page)

                return (
                  <Card
                    key={page.id}
                    className={`cursor-pointer transition-all hover:shadow-md ${
                      isSelected ? "ring-2 ring-primary bg-primary/5" : "bg-muted/10"
                    }`}
                    onClick={() => onCurrentPageChange(page.id)}
                  >
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <Input
                            value={page.name}
                            onChange={(e) => {
                              e.stopPropagation()
                              updatePageName(page.id, e.target.value)
                            }}
                            onClick={(e) => e.stopPropagation()}
                            className="font-medium text-sm h-8 border-none bg-transparent p-0 focus-visible:ring-1"
                          />
                        </div>
                        <div className="flex gap-1 ml-2">
                          {isSelected && <Eye className="w-4 h-4 text-primary" />}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation()
                              setEditingPage(page)
                            }}
                            className="h-6 w-6 p-0 hover:text-primary"
                            title="Edit page"
                          >
                            <Edit className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation()
                              deletePage(page.id)
                            }}
                            className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                            title="Delete page"
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {/* Image Preview */}
                      <div className="h-40 bg-muted rounded overflow-hidden border border-border">
                        <img
                          src={page.image?.src || page.url || "/placeholder.svg"}
                          alt={page.name}
                          className="w-full h-full object-contain"
                        />
                      </div>

                      {/* Page Info */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Status:</span>
                          <div className="flex items-center gap-1">
                            <div
                              className={`w-2 h-2 rounded-full ${
                                status.status === "pending"
                                  ? "bg-gray-400"
                                  : status.status === "scanned"
                                    ? "bg-green-400"
                                    : "bg-blue-400"
                              }`}
                            />
                            <span className={status.color}>
                              {status.status === "pending"
                                ? "Not Scanned"
                                : status.status === "scanned"
                                  ? "Scanned"
                                  : "With Regions"}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Size:</span>
                          <span>
                            {page.image?.width && page.image?.height 
                              ? `${page.image.width} × ${page.image.height}px`
                              : page.dimensions 
                                ? `${page.dimensions.width} × ${page.dimensions.height}px`
                                : 'Unknown size'
                            }
                          </span>
                        </div>

                        {page.matrix && page.matrix.length > 0 && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Matrix:</span>
                            <span>
                              {page.matrix[0]?.length} × {page.matrix.length}
                            </span>
                          </div>
                        )}

                        {page.regions && page.regions.length > 0 && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Regions:</span>
                            <Badge variant="secondary" className="text-xs h-4">
                              {page.regions.length}
                            </Badge>
                          </div>
                        )}

                        {page.bookId && (() => {
                          const book = books.find(b => b.id === page.bookId)
                          return book ? (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground">Book:</span>
                              <div className="flex flex-col text-right">
                                <span className="font-medium truncate max-w-24" title={book.title}>
                                  {book.title}
                                </span>
                                {book.author && (
                                  <span className="text-muted-foreground text-xs truncate max-w-24" title={book.author}>
                                    {book.author}
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : null
                        })()}

                        {page.pageNumber && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Page:</span>
                            <Badge variant="outline" className="text-xs h-4">
                              #{page.pageNumber}
                            </Badge>
                          </div>
                        )}

                        {page.detectedHeight && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Height:</span>
                            <Badge variant="outline" className="text-xs h-4">
                              {page.detectedHeight.min}
                              {page.detectedHeight.max !== page.detectedHeight.min && `-${page.detectedHeight.max}`}
                            </Badge>
                          </div>
                        )}

                        {page.scanTimestamp && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Scanned:</span>
                            <span className="text-xs">
                              {page.scanTimestamp.toLocaleDateString()} {page.scanTimestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        )}

                        {page.detectedGroupsCount && page.detectedGroupsCount > 0 && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Patterns:</span>
                            <Badge variant="secondary" className="text-xs h-4">
                              {page.detectedGroupsCount}
                            </Badge>
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2 pt-2 border-t border-border">
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            onScanPage(page.id)
                          }}
                          disabled={isProcessing}
                          className="flex-1 h-7 text-xs"
                        >
                          {isProcessing && currentPageId === page.id ? (
                            <>
                              <Clock className="w-3 h-3 mr-1 animate-spin" />
                              Scanning...
                            </>
                          ) : (
                            <>
                              <Scan className="w-3 h-3 mr-1" />
                              Scan
                            </>
                          )}
                        </Button>

                        {page.matrix && page.matrix.length > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation()
                              exportPage(page)
                            }}
                            className="h-7 px-2"
                          >
                            <Download className="w-3 h-3" />
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>

            {/* Drag and Drop Zone for Adding More */}
            <div
              className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
                dragOver ? "border-primary bg-primary/5" : "border-border bg-muted/10"
              }`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
            >
              <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm text-muted-foreground mb-2">Drop more images here to add them to your collection</p>
              <label className="cursor-pointer">
                <Button size="sm" variant="outline" asChild>
                  <span>
                    <Upload className="w-4 h-4 mr-2" />
                    Browse Files
                  </span>
                </Button>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
                />
              </label>
            </div>
          </div>
        )}
      </CardContent>

      {/* Page Editor Dialog */}
      <PageEditorDialog
        page={editingPage}
        books={books}
        isOpen={!!editingPage}
        onClose={() => setEditingPage(null)}
        onSave={handlePageSave}
        onCreateBook={onCreateBook}
      />
    </Card>
  )
}
