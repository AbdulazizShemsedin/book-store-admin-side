'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AdminShell } from '@/components/layout/admin-shell';
import { PageHeader } from '@/components/layout/page-header';
import { useBook, BOOKS_QUERY_KEY } from '@/features/books/hooks/use-books';
import { useCategories, useAllCategories } from '@/features/categories/hooks/use-categories';
import { usePublishers } from '@/features/publishers/hooks/use-publishers';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { booksApi } from '@/features/books/api/books-api';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Spinner } from '@/components/ui/spinner';
import { ErrorState } from '@/components/ui/error-state';
import {
  ArrowLeft,
  Check,
  Headphones,
  BookOpen,
  Image as ImageIcon,
  Folder,
  Plus,
  TreeStructure,
  Tag,
  CheckCircle,
  UploadSimple,
  PencilSimple,
  Books,
  Trash,
  LinkBreak,
  EyeSlash,
  Globe,
  X,
  Eye,
  DownloadSimple,
  FilePdf,
} from '@phosphor-icons/react';
import Link from 'next/link';
import { seriesApi } from '@/features/series/api/series-api';
import { AssignBookSeriesModal } from '@/features/series/components/assign-book-series-modal';
import {
  buildCategoryTree,
  flattenCategoryTree,
  resolveCategoryLineage,
} from '@/features/categories/utils/category-tree';
import { uploadBookThumbnail } from '@/lib/upload/multipart-upload';
import { cn } from '@/lib/utils/cn';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { EpubReaderModal } from '@/components/readers/epub-reader-modal';
import { PdfPreviewModal } from '@/components/readers/pdf-preview-modal';
import { resolveAssetUrl, getAssetFormat } from '@/lib/utils/asset-resolver';

export default function BookDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const bookId = typeof params?.id === 'string' ? params.id : '';

  const { data: book, isLoading, isError, error, refetch } = useBook(bookId);
  const { data: allCategoriesData } = useAllCategories();
  const { data: categoriesData } = useCategories({ pageSize: 100 });
  const allCategories = React.useMemo(() => {
    return allCategoriesData && allCategoriesData.length > 0
      ? allCategoriesData
      : (categoriesData?.categories || []);
  }, [allCategoriesData, categoriesData?.categories]);

  const { data: publishersData } = usePublishers({ pageSize: 100 });
  const publishers = React.useMemo(() => publishersData?.publishers || [], [publishersData?.publishers]);

  const displayPublisher = React.useMemo(() => {
    if (typeof book?.publisher === 'object' && book?.publisher !== null) {
      return (book.publisher as any).name || '—';
    }
    if (typeof book?.publisher === 'string' && book.publisher !== '—') return book.publisher;
    if (book?.publisherId) {
      const match = publishers.find((p) => p.id === book.publisherId);
      if (match) return match.name;
    }
    return typeof book?.publisher === 'string' ? book.publisher : '—';
  }, [book?.publisher, book?.publisherId, publishers]);

  const queryClient = useQueryClient();
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const isPublic = book?.status?.toLowerCase() === 'public' || book?.status?.toLowerCase() === 'published';

  const handleToggleStatus = async () => {
    if (!book) return;
    const nextStatus = isPublic ? 'private' : 'public';
    try {
      setIsUpdatingStatus(true);
      await booksApi.update(book.id, { status: nextStatus });
      await refetch();
      queryClient.invalidateQueries({ queryKey: [BOOKS_QUERY_KEY] });
      setSuccessMessage(
        nextStatus === 'public'
          ? 'Book successfully published to customer storefront!'
          : 'Book changed to Private (hidden from customer storefront).'
      );
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: unknown) {
      toast.error(
        err instanceof Error && err.message ? err.message : 'Failed to update publication status.'
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const [selectedTagId, setSelectedTagId] = useState('');
  const [isAttachingTag, setIsAttachingTag] = useState(false);
  const [isAssignSeriesModalOpen, setIsAssignSeriesModalOpen] = useState(false);
  const [isRemovingFromSeries, setIsRemovingFromSeries] = useState(false);
  const [seriesActionError, setSeriesActionError] = useState<string | null>(null);
  const [tagError, setTagError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Readers and Audio Player
  const [isEpubReaderOpen, setIsEpubReaderOpen] = useState(false);
  const [isPdfPreviewOpen, setIsPdfPreviewOpen] = useState(false);
  const [showAudioPlayer, setShowAudioPlayer] = useState(false);

  const manuscriptUrl = resolveAssetUrl(book?.assets?.book);
  const manuscriptFormat = getAssetFormat(book?.assets?.book);
  const audioUrl = resolveAssetUrl(book?.assets?.audio);

  // Cover image upload state with cancellation support
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [uploadCoverError, setUploadCoverError] = useState<string | null>(null);
  const coverInputRef = React.useRef<HTMLInputElement | null>(null);
  const coverAbortRef = React.useRef<AbortController | null>(null);

  const handleCancelCoverUpload = () => {
    if (coverAbortRef.current) {
      coverAbortRef.current.abort();
      coverAbortRef.current = null;
    }
    setIsUploadingCover(false);
    setUploadCoverError('Cover upload cancelled.');
    if (coverInputRef.current) {
      coverInputRef.current.value = '';
    }
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !bookId) return;

    if (!file.type.startsWith('image/')) {
      setUploadCoverError('Please select a valid image file (PNG, JPG, or WEBP)');
      return;
    }

    const controller = new AbortController();
    coverAbortRef.current = controller;

    try {
      setIsUploadingCover(true);
      setUploadCoverError(null);
      await uploadBookThumbnail(bookId, file, { signal: controller.signal });
      await refetch();
      setSuccessMessage('Cover image updated successfully!');
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: any) {
      if (controller.signal.aborted) {
        setUploadCoverError('Cover image upload cancelled.');
      } else {
        setUploadCoverError(err?.message || 'Failed to upload cover image. Please try again.');
      }
    } finally {
      setIsUploadingCover(false);
      coverAbortRef.current = null;
      if (coverInputRef.current) {
        coverInputRef.current.value = '';
      }
    }
  };

  const categoryTree = React.useMemo(() => buildCategoryTree(allCategories), [allCategories]);
  const flatCategoryNodes = React.useMemo(() => flattenCategoryTree(categoryTree), [categoryTree]);

  const attachedTags = React.useMemo(() => book?.tags || [], [book?.tags]);

  const categorySelectOptions = React.useMemo(() => {
    return flatCategoryNodes.map((node) => {
      const isAlreadyAttached = attachedTags.some(
        (t) => t.toLowerCase() === node.name.toLowerCase()
      );
      const levelLabel = node.depth === 1 ? 'Master Category' : `Level ${node.depth}`;
      const badge = isAlreadyAttached ? '✓ Attached' : levelLabel;

      return {
        value: node.id,
        label: node.name,
        sublabel: node.depth > 1 ? node.fullPath : undefined,
        badge,
        disabled: isAlreadyAttached,
      };
    });
  }, [flatCategoryNodes, attachedTags]);

  const selectedNode = flatCategoryNodes.find((n) => n.id === selectedTagId);

  const handleAttachCategory = async () => {
    if (!selectedTagId || !book) return;

    const targetCategory = allCategories.find((c) => c.id === selectedTagId);
    if (!targetCategory) return;

    const lineageIds = resolveCategoryLineage([selectedTagId], allCategories);

    try {
      setIsAttachingTag(true);
      setTagError(null);
      setSuccessMessage(null);

      for (const id of lineageIds) {
        await booksApi.attachTag(book.id, id);
      }

      await refetch();
      setSelectedTagId('');
      setSuccessMessage(`Successfully attached "${targetCategory.name}" and hierarchy to book.`);
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: any) {
      setTagError(err?.message || 'Failed to attach category to book. Please try again.');
    } finally {
      setIsAttachingTag(false);
    }
  };

  if (isLoading) {
    return (
      <AdminShell>
        <div className="py-24 flex flex-col items-center justify-center">
          <Spinner size="lg" />
          <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">Loading book record...</p>
          <p className="text-xs text-slate-400 dark:text-slate-500">Querying /admin/api/book/{bookId}</p>
        </div>
      </AdminShell>
    );
  }

  if (isError || !book) {
    return (
      <AdminShell>
        <ErrorState
          title="Book not found"
          message={error?.message || 'The requested book record does not exist or could not be loaded.'}
          onRetry={refetch}
        />
      </AdminShell>
    );
  }



  return (
    <AdminShell>
      <PageHeader
        breadcrumbs={[
          { label: 'Books', href: '/books' },
          { label: book.name },
        ]}
        title={book.name}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={() => router.push('/books')}
            >
              Back to Catalog
            </Button>

            {/* 1-Click Status Toggle */}
            {isPublic ? (
              <Button
                variant="secondary"
                size="sm"
                isLoading={isUpdatingStatus}
                leftIcon={<EyeSlash className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" weight="bold" />}
                onClick={handleToggleStatus}
                className="border-amber-300/80 dark:border-amber-700/80 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/50 hover:border-amber-400 font-semibold"
                title="Make this book private (hide from storefront)"
              >
                Make Private
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                isLoading={isUpdatingStatus}
                leftIcon={<Globe className="w-3.5 h-3.5" weight="bold" />}
                onClick={handleToggleStatus}
                className="bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-semibold shadow-xs"
                title="Publish this book to the customer storefront"
              >
                Publish to Storefront
              </Button>
            )}

            <Button
              variant="secondary"
              size="sm"
              leftIcon={<PencilSimple className="w-3.5 h-3.5" />}
              onClick={() => router.push(`/books/${book.id}/edit`)}
            >
              Edit Book
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left Column (2 spans): Primary Book Metadata & Assets */}
        <div className="lg:col-span-2 space-y-6 min-w-0">
          {/* Identity Card */}
          <Card>
            <CardHeader title="Book Overview" />
            <CardContent>
              <div className="flex flex-col sm:flex-row gap-6">
                {/* Cover Thumbnail with Interactive Upload Overlay */}
                <div className="flex flex-col items-center gap-2">
                  <div
                    onClick={() => coverInputRef.current?.click()}
                    className={cn(
                      'w-36 h-48 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center flex-shrink-0 shadow-sm relative group cursor-pointer transition-all',
                      isUploadingCover && 'pointer-events-none opacity-80'
                    )}
                    title={book.thumbnail ? 'Click to replace cover image' : 'Click to upload cover image'}
                  >
                    {book.thumbnail ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={book.thumbnail}
                          alt={book.name}
                          className="w-full h-full object-cover transition-transform group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white p-2 text-center">
                          <UploadSimple className="w-5 h-5 mb-1" />
                          <span className="text-[11px] font-semibold">Replace Cover</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 group-hover:text-[#1e4634] dark:group-hover:text-emerald-400 p-3 text-center transition-colors">
                        <ImageIcon className="w-10 h-10 mb-2 stroke-1" />
                        <span className="text-xs font-semibold">Upload Cover</span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 group-hover:text-slate-500 mt-0.5">PNG, JPG, WEBP</span>
                      </div>
                    )}

                    {isUploadingCover && (
                      <div className="absolute inset-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs flex flex-col items-center justify-center p-3 text-center z-20 space-y-2 pointer-events-auto">
                        <Spinner size="md" />
                        <span className="text-xs font-semibold text-[#1e4634] dark:text-emerald-400">Uploading cover...</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCancelCoverUpload();
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:text-red-700 dark:text-red-400 px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/60 hover:bg-red-100 dark:hover:bg-red-900/60 transition-colors shadow-2xs"
                        >
                          <X className="w-3 h-3" weight="bold" />
                          <span>Cancel</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleUploadCover}
                  />

                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    isLoading={isUploadingCover}
                    onClick={() => coverInputRef.current?.click()}
                    leftIcon={<UploadSimple className="w-3.5 h-3.5" />}
                    className="text-xs h-7 px-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium"
                  >
                    {book.thumbnail ? 'Replace Cover' : 'Upload Cover'}
                  </Button>

                  {uploadCoverError && (
                    <p className="text-[11px] text-red-600 dark:text-red-400 font-medium text-center max-w-[144px]">
                      {uploadCoverError}
                    </p>
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 space-y-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/60">
                      {book.language || 'English'}
                    </span>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-2">{book.name}</h2>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                    <div>
                      <span className="text-slate-400 dark:text-slate-500 block text-[11px]">Author</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{book.author || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 dark:text-slate-500 block text-[11px]">Publisher</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{displayPublisher}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 dark:text-slate-500 block text-[11px]">Status</span>
                      <span
                        className={cn(
                          'inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold capitalize mt-0.5',
                          book.status?.toLowerCase() === 'public' || book.status?.toLowerCase() === 'published'
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                            : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                        )}
                      >
                        {book.status || 'Active'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 dark:text-slate-500 block text-[11px]">Master Language</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{book.language || 'English'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 dark:text-slate-500 block text-[11px]">Digital Book</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {book.hasAudiobook ? 'Has Audio Track' : 'Standard'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 dark:text-slate-500 block text-[11px]">Series / Volume</span>
                      {book.series ? (
                        <Link
                          href={`/series/${book.series.id}`}
                          className="font-semibold text-[#1e4634] dark:text-emerald-400 hover:underline flex items-center gap-1 mt-0.5"
                        >
                          <Books className="w-3.5 h-3.5" weight="bold" />
                          <span className="truncate">{book.series.name}</span>
                        </Link>
                      ) : (
                        <span className="font-medium text-slate-400 dark:text-slate-500">
                          Standalone
                        </span>
                      )}
                    </div>

                    {book.price && (book.price.bookOnly || book.price.audioOnly || book.price.total) && (
                      <div className="col-span-2 sm:col-span-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap gap-5 text-xs">
                        {book.price.bookOnly && (
                          <div>
                            <span className="text-slate-400 dark:text-slate-500 block text-[11px]">Book Price</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{book.price.bookOnly} ETB</span>
                          </div>
                        )}
                        {book.price.audioOnly && (
                          <div>
                            <span className="text-slate-400 dark:text-slate-500 block text-[11px]">Audio Price</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{book.price.audioOnly} ETB</span>
                          </div>
                        )}
                        {book.price.total && (
                          <div>
                            <span className="text-slate-400 dark:text-slate-500 block text-[11px]">Bundle Total</span>
                            <span className="font-semibold text-emerald-800 dark:text-emerald-400">{book.price.total} ETB</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Description Card */}
          <Card>
            <CardHeader title="Description / Synopsis" />
            <CardContent>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                {book.description || 'No description provided for this title.'}
              </p>
            </CardContent>
          </Card>

          {/* Real Assets Card */}
          <Card>
            <CardHeader title="Digital Media Assets" />
            <CardContent className="space-y-4">
              {/* Asset 1: Manuscript (EPUB or PDF) */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0',
                      manuscriptFormat === 'pdf'
                        ? 'bg-rose-100/80 dark:bg-rose-950/60 text-rose-800 dark:text-rose-400'
                        : 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-400'
                    )}
                  >
                    {manuscriptFormat === 'pdf' ? (
                      <FilePdf className="w-5 h-5" weight="fill" />
                    ) : (
                      <BookOpen className="w-5 h-5" weight="fill" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {manuscriptFormat === 'pdf'
                          ? 'Digital Document (PDF)'
                          : manuscriptFormat === 'epub'
                          ? 'Digital E-Book (EPUB)'
                          : 'Digital Manuscript'}
                      </p>
                      {manuscriptFormat !== 'unknown' && (
                        <span
                          className={cn(
                            'px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border',
                            manuscriptFormat === 'pdf'
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-900'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900'
                          )}
                        >
                          {manuscriptFormat}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {manuscriptFormat === 'pdf'
                        ? 'Fixed-layout document manuscript for print and desktop'
                        : 'Reflowable manuscript for mobile, tablet, and e-reader devices'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center flex-wrap">
                  {book.assets?.book && manuscriptUrl ? (
                    <>
                      {manuscriptFormat === 'pdf' ? (
                        <button
                          type="button"
                          onClick={() => setIsPdfPreviewOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors shadow-2xs"
                        >
                          <Eye className="w-3.5 h-3.5" weight="bold" />
                          <span>Preview PDF</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsEpubReaderOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors shadow-2xs"
                        >
                          <BookOpen className="w-3.5 h-3.5" weight="bold" />
                          <span>Read EPUB</span>
                        </button>
                      )}

                      <a
                        href={manuscriptUrl}
                        download={`${book.name}.${manuscriptFormat !== 'unknown' ? manuscriptFormat : 'epub'}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-white/[0.06] hover:bg-slate-100 dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 transition-colors shadow-2xs"
                        title="Download manuscript directly"
                      >
                        <DownloadSimple className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">Download</span>
                      </a>
                    </>
                  ) : (
                    <Badge variant="default" size="sm">
                      Not Attached
                    </Badge>
                  )}
                </div>
              </div>

              {/* Asset 2: Audiobook Master */}
              <div className="flex flex-col p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-indigo-100/80 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-400 flex items-center justify-center flex-shrink-0">
                      <Headphones className="w-5 h-5" weight="fill" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        Audiobook Master (MP3 / Narration)
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        High-fidelity narration audio stream for mobile listening
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center flex-wrap">
                    {book.assets?.audio && audioUrl ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setShowAudioPlayer(!showAudioPlayer)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors shadow-2xs"
                        >
                          <Headphones className="w-3.5 h-3.5" weight="bold" />
                          <span>{showAudioPlayer ? 'Hide Player' : 'Listen Sample'}</span>
                        </button>
                        <a
                          href={audioUrl}
                          download={`${book.name}.mp3`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-white/[0.06] hover:bg-slate-100 dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 transition-colors shadow-2xs"
                          title="Download audio stream"
                        >
                          <DownloadSimple className="w-3.5 h-3.5" />
                          <span className="hidden md:inline">Download</span>
                        </a>
                      </>
                    ) : (
                      <Badge variant={book.hasAudiobook ? 'info' : 'default'} size="sm">
                        {book.hasAudiobook ? 'Configured (No Stream)' : 'Not Configured'}
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Inline HTML5 Audio Player */}
                {showAudioPlayer && audioUrl && (
                  <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 animate-in fade-in duration-200">
                    <audio controls className="w-full h-9 rounded-lg" src={audioUrl}>
                      Your browser does not support the audio element.
                    </audio>
                  </div>
                )}
              </div>

              {/* Asset 3: Storefront Thumbnail */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-blue-100/80 dark:bg-blue-950/60 text-blue-800 dark:text-blue-400 flex items-center justify-center flex-shrink-0">
                    <ImageIcon className="w-5 h-5" weight="fill" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Storefront Cover Image
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Catalog thumbnail for mobile discovery feeds
                    </p>
                    {uploadCoverError && (
                      <p className="text-[11px] text-red-600 dark:text-red-400 font-medium mt-1">{uploadCoverError}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    variant={book.thumbnail ? 'success' : 'default'}
                    size="sm"
                  >
                    {book.thumbnail ? 'Uploaded' : 'No Cover'}
                  </Badge>

                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleUploadCover}
                  />

                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    isLoading={isUploadingCover}
                    onClick={() => coverInputRef.current?.click()}
                    leftIcon={<UploadSimple className="w-3.5 h-3.5" />}
                    className="text-xs h-8 px-2.5 font-medium"
                  >
                    {book.thumbnail ? 'Replace Cover' : 'Upload Cover'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column (1 span): Categories & Attached Tags */}
        <div className="space-y-6 min-w-0">
          {/* Series & Volume Card */}
          <Card>
            <CardHeader
              title={
                <div className="flex items-center gap-1.5">
                  <Books className="w-4 h-4 text-[#1e4634] dark:text-emerald-400" />
                  <span>Series Membership</span>
                </div>
              }
              action={
                book.series ? (
                  <Badge variant="success" size="sm">
                    In Series
                  </Badge>
                ) : (
                  <Badge variant="default" size="sm">
                    Standalone
                  </Badge>
                )
              }
            />
            <CardContent className="space-y-3">
              {seriesActionError && (
                <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300 font-medium">
                  {seriesActionError}
                </div>
              )}

              {book.series ? (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-slate-50/80 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 uppercase tracking-wider font-semibold block">
                      Parent Series
                    </span>
                    <Link
                      href={`/series/${book.series.id}`}
                      className="text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-[#1e4634] dark:hover:text-emerald-400 flex items-center gap-1.5"
                    >
                      <Books className="w-4 h-4 text-[#1e4634] dark:text-emerald-400" weight="bold" />
                      <span>{book.series.name}</span>
                    </Link>
                    <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 block truncate">
                      ID: {book.series.id}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <Link href={`/series/${book.series.id}`} className="flex-1">
                      <Button size="sm" variant="secondary" className="w-full text-xs">
                        Manage in Series
                      </Button>
                    </Link>

                    <Button
                      size="sm"
                      variant="ghost"
                      isLoading={isRemovingFromSeries}
                      onClick={async () => {
                        if (!book.series) return;
                        if (!confirm(`Remove "${book.name}" from "${book.series.name}"?`)) return;
                        setIsRemovingFromSeries(true);
                        setSeriesActionError(null);
                        try {
                          await seriesApi.removeBook(book.series.id, book.id);
                          await refetch();
                        } catch (err: any) {
                          setSeriesActionError(err?.message || 'Failed to remove from series.');
                        } finally {
                          setIsRemovingFromSeries(false);
                        }
                      }}
                      leftIcon={<LinkBreak className="w-3.5 h-3.5 text-red-500" />}
                      className="text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 px-2.5"
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    This book is not currently assigned to any serialized volume set.
                  </p>
                  <Button
                    size="sm"
                    onClick={() => setIsAssignSeriesModalOpen(true)}
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                    className="w-full bg-[#1e4634] hover:bg-[#153426] text-white text-xs"
                  >
                    Assign to Series
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Categories Card */}
          <Card className="overflow-visible relative z-20">
            <CardHeader
              title={
                <div className="flex items-center gap-1.5">
                  <TreeStructure className="w-4 h-4 text-[#1e4634] dark:text-emerald-400" />
                  <span>Attached Categories</span>
                </div>
              }
              action={
                <span className="text-[11px] font-semibold text-[#1e4634] dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/60">
                  {attachedTags.length} attached
                </span>
              }
            />
            <CardContent className="space-y-4 overflow-visible">
              {/* Attached Category Badges */}
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
                  Categories linked to this book on the backend:
                </p>
                {attachedTags.length === 0 ? (
                  <div className="p-4 bg-slate-50/80 dark:bg-slate-900/40 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-center space-y-1">
                    <Folder className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto" />
                    <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">No categories attached yet</p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      Attach this book to catalog categories to make it discoverable on mobile feeds.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-w-full">
                    {attachedTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 shadow-2xs max-w-full"
                      >
                        <Folder className="w-3.5 h-3.5 text-[#1e4634] dark:text-emerald-400 flex-shrink-0" weight="fill" />
                        <span className="truncate">{tag}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Attach Existing Category */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 block">
                    Attach Taxonomy Category
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Select a section or subcategory from the catalog hierarchy.
                  </p>
                </div>

                {tagError && (
                  <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300 font-medium">
                    {tagError}
                  </div>
                )}

                {successMessage && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-xs text-emerald-800 dark:text-emerald-300 font-medium flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" weight="fill" />
                    <span>{successMessage}</span>
                  </div>
                )}

                <div className="space-y-2.5">
                  <SearchableSelect
                    value={selectedTagId}
                    onChange={setSelectedTagId}
                    options={categorySelectOptions}
                    placeholder="Select category to attach..."
                    searchPlaceholder="Search category name or path..."
                    emptyText="No matching categories found."
                  />

                  <Button
                    type="button"
                    size="sm"
                    onClick={handleAttachCategory}
                    isLoading={isAttachingTag}
                    disabled={!selectedTagId}
                    leftIcon={<Plus className="w-3.5 h-3.5" weight="bold" />}
                    className="w-full bg-[#1e4634] hover:bg-[#153426] dark:bg-[#1b4332] dark:hover:bg-[#245842] text-white h-9 px-3 text-xs font-semibold rounded-xl shadow-xs transition-all"
                  >
                    Attach Category
                  </Button>

                  {/* Lineage Info Pill */}
                  {selectedNode && selectedNode.depth > 1 && (
                    <div className="p-2.5 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-800/60 rounded-xl text-[11px] text-emerald-900 dark:text-emerald-300 flex items-start gap-2">
                      <TreeStructure className="w-3.5 h-3.5 text-[#1e4634] dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                      <span className="leading-snug break-words">
                        Path: <strong>{selectedNode.fullPath}</strong> (will automatically link parent levels)
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* System Record Card */}
          <Card>
            <CardHeader title="Catalog System Info" />
            <CardContent className="space-y-3 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/60">
                <span className="text-slate-500 dark:text-slate-400">Record ID</span>
                <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">{book.id}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800/60">
                <span className="text-slate-500 dark:text-slate-400">Catalog Publication</span>
                <span className="font-medium text-emerald-800 dark:text-emerald-400">{book.status || 'Active'}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500 dark:text-slate-400">Language Standard</span>
                <span className="font-medium text-slate-800 dark:text-slate-200">{book.language || 'English'}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      <AssignBookSeriesModal
        isOpen={isAssignSeriesModalOpen}
        onClose={() => setIsAssignSeriesModalOpen(false)}
        bookId={book.id}
        bookName={book.name}
        onSuccess={() => refetch()}
      />

      {/* In-Browser EPUB Reader Modal (Solution 2) */}
      {manuscriptUrl && (
        <EpubReaderModal
          isOpen={isEpubReaderOpen}
          onClose={() => setIsEpubReaderOpen(false)}
          url={manuscriptUrl}
          bookTitle={book.name}
          onSwitchToPdf={() => {
            setIsEpubReaderOpen(false);
            setIsPdfPreviewOpen(true);
          }}
        />
      )}

      {/* PDF Document Preview Modal */}
      {manuscriptUrl && (
        <PdfPreviewModal
          isOpen={isPdfPreviewOpen}
          onClose={() => setIsPdfPreviewOpen(false)}
          url={manuscriptUrl}
          bookTitle={book.name}
        />
      )}
    </AdminShell>
  );
}
