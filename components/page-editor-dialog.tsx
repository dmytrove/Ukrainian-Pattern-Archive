"use client"

import React, { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Save, X, FileImage, Book, Calendar, Hash, Ruler } from "lucide-react"
import type { PageInfo, BookInfo } from "@/types"

interface PageEditorDialogProps {
  page: PageInfo | null
  books: BookInfo[]
  isOpen: boolean
  onClose: () => void
  onSave: (updatedPage: PageInfo) => void
  onCreateBook?: (bookData: Omit<BookInfo, 'id' | 'createdAt' | 'lastModified'>) => Promise<BookInfo>
}

export function PageEditorDialog({ 
  page, 
  books, 
  isOpen, 
  onClose, 
  onSave, 
  onCreateBook 
}: PageEditorDialogProps) {
  const [editedPage, setEditedPage] = useState<PageInfo | null>(null)
  const [showNewBookForm, setShowNewBookForm] = useState(false)
  const [newBookData, setNewBookData] = useState({
    title: '',
    author: '',
    publisher: '',
    publishedYear: '',
    isbn: '',
    description: '',
    url: ''
  })

  // Initialize form when page changes
  useEffect(() => {
    if (page) {
      setEditedPage({ ...page })
    } else {
      setEditedPage(null)
    }
    setShowNewBookForm(false)
  }, [page])

  const handleSave = () => {
    if (!editedPage) return
    
    const updatedPage = {
      ...editedPage,
      lastModified: new Date()
    }
    
    onSave(updatedPage)
    onClose()
  }

  const handleCreateBook = async () => {
    if (!onCreateBook || !newBookData.title.trim()) return
    
    try {
      const bookData = {
        ...newBookData,
        publishedYear: newBookData.publishedYear ? parseInt(newBookData.publishedYear) : undefined
      }
      
      const newBook = await onCreateBook(bookData)
      
      // Assign the page to the new book
      if (editedPage) {
        setEditedPage({
          ...editedPage,
          bookId: newBook.id
        })
      }
      
      // Reset form
      setNewBookData({
        title: '',
        author: '',
        publisher: '',
        publishedYear: '',
        isbn: '',
        description: '',
        url: ''
      })
      setShowNewBookForm(false)
    } catch (error) {
      console.error('Failed to create book:', error)
    }
  }

  if (!editedPage) return null

  const selectedBook = editedPage.bookId ? books.find(b => b.id === editedPage.bookId) : undefined

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileImage className="w-5 h-5" />
            Edit Page: {editedPage.name}
          </DialogTitle>
        </DialogHeader>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Left Column - Page Details */}
          <div className="space-y-4">
            <Card>
              <CardContent className="p-4 space-y-4">
                <h3 className="font-medium flex items-center gap-2">
                  <FileImage className="w-4 h-4" />
                  Page Information
                </h3>
                
                <div className="space-y-3">
                  <div>
                    <Label htmlFor="pageName">Page Name</Label>
                    <Input
                      id="pageName"
                      value={editedPage.name}
                      onChange={(e) => setEditedPage({...editedPage, name: e.target.value})}
                      placeholder="Enter page name"
                    />
                  </div>

                  <div>
                    <Label htmlFor="pageNumber">Page Number</Label>
                    <Input
                      id="pageNumber"
                      type="number"
                      value={editedPage.pageNumber || ''}
                      onChange={(e) => setEditedPage({
                        ...editedPage, 
                        pageNumber: e.target.value ? parseInt(e.target.value) : undefined
                      })}
                      placeholder="Page number in book"
                    />
                  </div>

                  <div>
                    <Label htmlFor="detectedHeightMin">Detected Height Range</Label>
                    <div className="flex gap-2">
                      <Input
                        id="detectedHeightMin"
                        type="number"
                        value={editedPage.detectedHeight?.min || ''}
                        onChange={(e) => setEditedPage({
                          ...editedPage,
                          detectedHeight: {
                            min: parseInt(e.target.value) || 0,
                            max: editedPage.detectedHeight?.max || parseInt(e.target.value) || 0
                          }
                        })}
                        placeholder="Min height"
                      />
                      <span className="self-center">-</span>
                      <Input
                        type="number"
                        value={editedPage.detectedHeight?.max || ''}
                        onChange={(e) => setEditedPage({
                          ...editedPage,
                          detectedHeight: {
                            min: editedPage.detectedHeight?.min || parseInt(e.target.value) || 0,
                            max: parseInt(e.target.value) || 0
                          }
                        })}
                        placeholder="Max height"
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Book Assignment */}
            <Card>
              <CardContent className="p-4 space-y-4">
                <h3 className="font-medium flex items-center gap-2">
                  <Book className="w-4 h-4" />
                  Book Assignment
                </h3>

                {selectedBook && (
                  <div className="p-3 bg-muted/50 rounded border">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium">{selectedBook.title}</div>
                        {selectedBook.author && (
                          <div className="text-sm text-muted-foreground">by {selectedBook.author}</div>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditedPage({...editedPage, bookId: undefined})}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )}

                {!selectedBook && (
                  <div className="space-y-3">
                    <Select
                      value={editedPage.bookId || 'none'}
                      onValueChange={(value) => setEditedPage({...editedPage, bookId: value === 'none' ? undefined : value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select a book" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No book assigned</SelectItem>
                        {books.map(book => (
                          <SelectItem key={book.id} value={book.id}>
                            {book.title} {book.author && `by ${book.author}`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowNewBookForm(!showNewBookForm)}
                      className="w-full"
                    >
                      Create New Book
                    </Button>
                  </div>
                )}

                {/* New Book Form */}
                {showNewBookForm && (
                  <div className="space-y-3 p-3 border rounded bg-muted/20">
                    <div className="font-medium text-sm">Create New Book</div>
                    <div className="grid grid-cols-1 gap-3">
                      <Input
                        placeholder="Book title *"
                        value={newBookData.title}
                        onChange={(e) => setNewBookData({...newBookData, title: e.target.value})}
                      />
                      <Input
                        placeholder="Author"
                        value={newBookData.author}
                        onChange={(e) => setNewBookData({...newBookData, author: e.target.value})}
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          placeholder="Publisher"
                          value={newBookData.publisher}
                          onChange={(e) => setNewBookData({...newBookData, publisher: e.target.value})}
                        />
                        <Input
                          placeholder="Year"
                          type="number"
                          value={newBookData.publishedYear}
                          onChange={(e) => setNewBookData({...newBookData, publishedYear: e.target.value})}
                        />
                      </div>
                      <Input
                        placeholder="ISBN"
                        value={newBookData.isbn}
                        onChange={(e) => setNewBookData({...newBookData, isbn: e.target.value})}
                      />
                      <Input
                        placeholder="Source URL"
                        type="url"
                        value={newBookData.url || ''}
                        onChange={(e) => setNewBookData({...newBookData, url: e.target.value})}
                      />
                      <Textarea
                        placeholder="Description"
                        value={newBookData.description}
                        onChange={(e) => setNewBookData({...newBookData, description: e.target.value})}
                        rows={2}
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={handleCreateBook}
                          disabled={!newBookData.title.trim() || !onCreateBook}
                        >
                          Create Book
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setShowNewBookForm(false)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Preview and Stats */}
          <div className="space-y-4">
            {/* Image Preview */}
            <Card>
              <CardContent className="p-4">
                <h3 className="font-medium mb-3">Preview</h3>
                <div className="h-48 bg-muted rounded overflow-hidden border">
                  <img
                    src={editedPage.image?.src || editedPage.url || "/placeholder.svg"}
                    alt={editedPage.name}
                    className="w-full h-full object-contain"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Page Statistics */}
            <Card>
              <CardContent className="p-4 space-y-3">
                <h3 className="font-medium flex items-center gap-2">
                  <Hash className="w-4 h-4" />
                  Page Statistics
                </h3>
                
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">File:</span>
                    <span className="font-mono text-xs">{editedPage.filename}</span>
                  </div>
                  
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Size:</span>
                    <span>
                      {editedPage.image?.width && editedPage.image?.height 
                        ? `${editedPage.image.width} × ${editedPage.image.height}px`
                        : editedPage.dimensions 
                          ? `${editedPage.dimensions.width} × ${editedPage.dimensions.height}px`
                          : 'Unknown'
                      }
                    </span>
                  </div>

                  {editedPage.matrix && editedPage.matrix.length > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Matrix:</span>
                      <span>{editedPage.matrix[0]?.length} × {editedPage.matrix.length}</span>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Regions:</span>
                    <Badge variant="secondary" className="text-xs">
                      {editedPage.regions.length}
                    </Badge>
                  </div>

                  {editedPage.detectedGroupsCount !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Patterns:</span>
                      <Badge variant="secondary" className="text-xs">
                        {editedPage.detectedGroupsCount}
                      </Badge>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status:</span>
                    <Badge variant={editedPage.isScanned ? "default" : "outline"} className="text-xs">
                      {editedPage.isScanned ? "Scanned" : "Not Scanned"}
                    </Badge>
                  </div>

                  {editedPage.scanTimestamp && (
                    <div className="flex justify-between col-span-2">
                      <span className="text-muted-foreground">Scanned:</span>
                      <span className="text-xs">
                        {editedPage.scanTimestamp.toLocaleDateString()} {editedPage.scanTimestamp.toLocaleTimeString()}
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-2 pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave}>
            <Save className="w-4 h-4 mr-2" />
            Save Changes
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}