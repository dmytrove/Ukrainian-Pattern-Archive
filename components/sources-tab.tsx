"use client"

import React, { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Book, Plus, Edit, Trash2, Calendar, User, Building2, Hash, FileImage, Save, X } from "lucide-react"
import type { BookInfo } from "@/types"
import { getDatabase } from "@/lib/database"

interface SourcesTabProps {
  books: BookInfo[]
  onBooksChange: (books: BookInfo[]) => void
}

export function SourcesTab({ books, onBooksChange }: SourcesTabProps) {
  const [editingBook, setEditingBook] = useState<BookInfo | null>(null)
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false)
  const [newBookData, setNewBookData] = useState({
    title: '',
    author: '',
    publisher: '',
    publishedYear: '',
    isbn: '',
    description: '',
    url: ''
  })

  const handleCreateBook = () => {
    if (!newBookData.title.trim()) return

    const db = getDatabase()
    const bookData = {
      ...newBookData,
      publishedYear: newBookData.publishedYear ? parseInt(newBookData.publishedYear) : undefined
    }
    
    const newBook = db.saveBook(bookData)
    onBooksChange([...books, newBook])
    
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
    setIsCreateDialogOpen(false)
  }

  const handleUpdateBook = () => {
    if (!editingBook) return

    const db = getDatabase()
    const success = db.updateBook(editingBook.id, {
      title: editingBook.title,
      author: editingBook.author,
      publisher: editingBook.publisher,
      publishedYear: editingBook.publishedYear,
      isbn: editingBook.isbn,
      description: editingBook.description,
      url: editingBook.url
    })

    if (success) {
      const updatedBooks = books.map(b => b.id === editingBook.id ? editingBook : b)
      onBooksChange(updatedBooks)
    }
    
    setEditingBook(null)
  }

  const handleDeleteBook = (bookId: string) => {
    if (!confirm('Are you sure you want to delete this book? This will remove the book reference from all associated pages.')) {
      return
    }

    const db = getDatabase()
    db.deleteBook(bookId)
    
    const updatedBooks = books.filter(b => b.id !== bookId)
    onBooksChange(updatedBooks)
  }

  const getBookStats = (bookId: string) => {
    const db = getDatabase()
    const pages = db.getPagesForBook(bookId)
    const scannedPages = pages.filter(p => p.isScanned).length
    const totalPatterns = db.getPatterns().filter(p => {
      const pageIds = pages.map(page => page.id)
      return pageIds.includes(p.sourcePageId)
    }).length

    return {
      totalPages: pages.length,
      scannedPages,
      totalPatterns
    }
  }

  return (
    <Card className="bg-card border-border">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Book className="w-5 h-5" />
            Sources ({books.length})
          </div>
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" variant="outline">
                <Plus className="w-4 h-4 mr-2" />
                Add Source
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Book className="w-5 h-5" />
                  Add New Source
                </DialogTitle>
              </DialogHeader>
              
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="title">Title *</Label>
                    <Input
                      id="title"
                      value={newBookData.title}
                      onChange={(e) => setNewBookData({...newBookData, title: e.target.value})}
                      placeholder="Book title"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="author">Author</Label>
                    <Input
                      id="author"
                      value={newBookData.author}
                      onChange={(e) => setNewBookData({...newBookData, author: e.target.value})}
                      placeholder="Author name"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="publisher">Publisher</Label>
                    <Input
                      id="publisher"
                      value={newBookData.publisher}
                      onChange={(e) => setNewBookData({...newBookData, publisher: e.target.value})}
                      placeholder="Publisher name"
                    />
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="year">Published Year</Label>
                    <Input
                      id="year"
                      type="number"
                      value={newBookData.publishedYear}
                      onChange={(e) => setNewBookData({...newBookData, publishedYear: e.target.value})}
                      placeholder="Year"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="isbn">ISBN</Label>
                    <Input
                      id="isbn"
                      value={newBookData.isbn}
                      onChange={(e) => setNewBookData({...newBookData, isbn: e.target.value})}
                      placeholder="ISBN number"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="url">URL</Label>
                    <Input
                      id="url"
                      type="url"
                      value={newBookData.url}
                      onChange={(e) => setNewBookData({...newBookData, url: e.target.value})}
                      placeholder="Archive.org or other source URL"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={newBookData.description}
                      onChange={(e) => setNewBookData({...newBookData, description: e.target.value})}
                      placeholder="Book description"
                      rows={2}
                    />
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateBook} disabled={!newBookData.title.trim()}>
                  <Save className="w-4 h-4 mr-2" />
                  Create Source
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </CardTitle>
      </CardHeader>
      
      <CardContent>
        {books.length === 0 ? (
          <div className="text-center py-12">
            <Book className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-muted-foreground mb-2">No sources added yet</p>
            <p className="text-sm text-muted-foreground mb-4">
              Add books and publications as sources to organize your pattern pages
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {books.map((book) => {
              const stats = getBookStats(book.id)
              
              return (
                <Card key={book.id} className="bg-muted/10 hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium text-sm leading-tight mb-1 truncate" title={book.title}>
                          {book.title}
                        </h3>
                        {book.author && (
                          <p className="text-xs text-muted-foreground truncate" title={book.author}>
                            by {book.author}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-1 ml-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditingBook(book)}
                          className="h-6 w-6 p-0"
                          title="Edit book"
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteBook(book.id)}
                          className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                          title="Delete book"
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  
                  <CardContent className="space-y-3">
                    {/* Book Details */}
                    <div className="space-y-2 text-xs">
                      {book.publisher && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Publisher:</span>
                          <span className="truncate max-w-32" title={book.publisher}>{book.publisher}</span>
                        </div>
                      )}
                      
                      {book.publishedYear && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Year:</span>
                          <Badge variant="outline" className="text-xs h-4">
                            {book.publishedYear}
                          </Badge>
                        </div>
                      )}
                      
                      {book.isbn && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">ISBN:</span>
                          <span className="font-mono text-xs truncate max-w-24" title={book.isbn}>
                            {book.isbn}
                          </span>
                        </div>
                      )}
                      
                      {book.url && (
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Source:</span>
                          <a 
                            href={book.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-blue-500 hover:text-blue-700 text-xs truncate max-w-24 underline"
                            title={book.url}
                            onClick={(e) => e.stopPropagation()}
                          >
                            Link
                          </a>
                        </div>
                      )}
                    </div>
                    
                    {/* Statistics */}
                    <div className="pt-2 border-t border-border">
                      <div className="grid grid-cols-3 gap-2 text-center text-xs">
                        <div>
                          <div className="font-bold text-blue-500">{stats.totalPages}</div>
                          <div className="text-muted-foreground">Pages</div>
                        </div>
                        <div>
                          <div className="font-bold text-green-500">{stats.scannedPages}</div>
                          <div className="text-muted-foreground">Scanned</div>
                        </div>
                        <div>
                          <div className="font-bold text-orange-500">{stats.totalPatterns}</div>
                          <div className="text-muted-foreground">Patterns</div>
                        </div>
                      </div>
                    </div>
                    
                    {book.description && (
                      <div className="pt-2 border-t border-border">
                        <p className="text-xs text-muted-foreground line-clamp-3" title={book.description}>
                          {book.description}
                        </p>
                      </div>
                    )}
                    
                    {/* Timestamps */}
                    <div className="pt-2 border-t border-border text-xs text-muted-foreground">
                      <div className="flex justify-between">
                        <span>Added:</span>
                        <span>{book.createdAt.toLocaleDateString()}</span>
                      </div>
                      {book.lastModified.getTime() !== book.createdAt.getTime() && (
                        <div className="flex justify-between">
                          <span>Modified:</span>
                          <span>{book.lastModified.toLocaleDateString()}</span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </CardContent>

      {/* Edit Book Dialog */}
      {editingBook && (
        <Dialog open={!!editingBook} onOpenChange={() => setEditingBook(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Book className="w-5 h-5" />
                Edit Source: {editingBook.title}
              </DialogTitle>
            </DialogHeader>
            
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="editTitle">Title *</Label>
                  <Input
                    id="editTitle"
                    value={editingBook.title}
                    onChange={(e) => setEditingBook({...editingBook, title: e.target.value})}
                    placeholder="Book title"
                  />
                </div>
                
                <div>
                  <Label htmlFor="editAuthor">Author</Label>
                  <Input
                    id="editAuthor"
                    value={editingBook.author || ''}
                    onChange={(e) => setEditingBook({...editingBook, author: e.target.value})}
                    placeholder="Author name"
                  />
                </div>
                
                <div>
                  <Label htmlFor="editPublisher">Publisher</Label>
                  <Input
                    id="editPublisher"
                    value={editingBook.publisher || ''}
                    onChange={(e) => setEditingBook({...editingBook, publisher: e.target.value})}
                    placeholder="Publisher name"
                  />
                </div>
              </div>
              
              <div className="space-y-4">
                <div>
                  <Label htmlFor="editYear">Published Year</Label>
                  <Input
                    id="editYear"
                    type="number"
                    value={editingBook.publishedYear || ''}
                    onChange={(e) => setEditingBook({...editingBook, publishedYear: e.target.value ? parseInt(e.target.value) : undefined})}
                    placeholder="Year"
                  />
                </div>
                
                <div>
                  <Label htmlFor="editIsbn">ISBN</Label>
                  <Input
                    id="editIsbn"
                    value={editingBook.isbn || ''}
                    onChange={(e) => setEditingBook({...editingBook, isbn: e.target.value})}
                    placeholder="ISBN number"
                  />
                </div>
                
                <div>
                  <Label htmlFor="editUrl">URL</Label>
                  <Input
                    id="editUrl"
                    type="url"
                    value={editingBook.url || ''}
                    onChange={(e) => setEditingBook({...editingBook, url: e.target.value})}
                    placeholder="Archive.org or other source URL"
                  />
                </div>
                
                <div>
                  <Label htmlFor="editDescription">Description</Label>
                  <Textarea
                    id="editDescription"
                    value={editingBook.description || ''}
                    onChange={(e) => setEditingBook({...editingBook, description: e.target.value})}
                    placeholder="Book description"
                    rows={2}
                  />
                </div>
              </div>
            </div>
            
            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button variant="outline" onClick={() => setEditingBook(null)}>
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
              <Button onClick={handleUpdateBook} disabled={!editingBook.title.trim()}>
                <Save className="w-4 h-4 mr-2" />
                Save Changes
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  )
}