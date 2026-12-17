/**
 * Domain Models for TEWBA Admin.
 * These clean models isolate components from backend naming peculiarities
 * (e.g. author display name returned as "string") and support future backend fields.
 */

export interface Author {
  id: string;
  name: string;
  nationality?: string;
  worksCount?: number;
  status?: 'active' | 'inactive';
  bio?: string;
  photoUrl?: string;
}

export type BookFormat = 'EPUB' | 'PDF' | 'Audiobook' | 'Print';

export interface Book {
  publicationYear?: number | null;
  discount?: number | null;
  discountedPrice?: Book['price'];
  id: string;
  name: string;
  author?: string;
  authorId?: string;
  publisher?: string;
  publisherId?: string;
  status: 'Published' | 'Draft' | 'Review' | 'Archived' | string;
  pageCount?: number;
  description?: string;
  language?: string;
  tags?: string[];
  category?: string;
  categoryId?: string;
  subcategory?: string;
  subcategoryId?: string;
  hasAudiobook?: boolean;
  hasBook?: boolean;
  format?: 'EPUB' | 'PDF' | 'Both' | 'Audiobook' | string;
  narrator?: string;
  coverUrl?: string;
  thumbnail?: string | null;
  epubFileId?: string;
  audioFileId?: string;
  assets?: {
    book?: string | null;
    audio?: string | null;
  };
  price?: {
    bookOnly?: string | null;
    audioOnly?: string | null;
    total?: string | null;
  };
  series?: {
    id: string;
    name: string;
    position?: number;
  } | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Series {
  bookCount?: number;
  id: string;
  name: string;
  createdAt?: string;
  updatedAt?: string;
  booksCount?: number;
}

export interface SeriesBook {
  price?: Book['price'];
  discount?: number | null;
  discountedPrice?: Book['price'];
  id: string;
  name: string;
  position: number;
  author?: string | null;
  rating?: string | null;
  thumbnail?: string | null;
  owned?: boolean;
}

export interface Publisher {
  id: string;
  name: string;
  monogram: string;
  booksCount?: number;
  status?: 'Active' | 'Inactive';
}

export interface Category {
  id: string;
  name: string;
  parentId?: string | null;
  color?: string;
  subcategories?: Category[];
}

export interface Plan {
  id: string;
  name: string; // mapped from backend "string"
  price: string;
  discount?: number | null;
  discountedPrice?: string | null;
  requireSeats: boolean;
  minimumSeats: number;
  maximumSeats?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Advertisement {
  id: string;
  message: string;
  imageUrl: string;
  banner?: string | null;
  buttonLabel?: string | null;
  activeUntil?: string | null;
  status: 'active' | 'disabled';
  order: number; // 1, 2, 3...
  createdAt?: string;
  action?: {
    type: 'book_detail' | 'external_link' | 'subscription';
    bookId?: string;
    url?: string;
    planId?: string;
  };
}

export interface DailySalesDataPoint {
  date: string;
  purchaseRevenue: number;
  subscriptionRevenue: number;
}

export interface TransactionRecord {
  id: string; // e.g. TXN-01 or uuid
  title: string;
  category: string;
  formats: ('Book' | 'Audio')[];
  income: number;
  date?: string;
  userName?: string;
  userDeletedAt?: string | null;
  recordType?: 'purchase' | 'subscription';
}

export interface AdminAccount {
  id: string;
  name: string | null;
  role: string;
  email: string;
  avatar: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserProfile extends AdminAccount {
  pending_email: string | null;
}

export interface AdminRole {
  name: string;
  admin_count: number;
  created_at: string;
}
