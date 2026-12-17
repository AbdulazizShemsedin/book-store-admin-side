import { createAdminHandlers } from './admin-handlers';
import { http, HttpResponse } from 'msw';
import { mockStore } from './store';
import {
  AdminSigninRequestBody,
  CreateAuthorRequestBody,
  CreateBookRequestBody,
  AddBookAssetRequestBody,
  AddBookTagRequestBody,
  UploadBookThumbnailRequestBody,
  CreateCategoryRequestBody,
  CreatePublisherRequestBody,
  InitBookUploadRequestBody,
  GetBookUploadPartURLRequestBody,
  CompleteBookUploadRequestBody,
} from '@/types/api';

/**
 * MSW 2 Network Handlers strictly following OpenAPI specifications.
 * Intercepts requests matching both localhost:8000 and relative paths.
 */
export const handlers = [
  ...createAdminHandlers(),
  ...['author', 'category'].flatMap(resource => {
    const path = `*/admin/api/${resource}/:id/names`;
    return [
      http.get(path, ({ params, request }) => {
        const query = new URL(request.url).searchParams;
        const page = Number(query.get('page') || 1);
        const size = Number(query.get('page_size') || 10);
        const search = query.get('search')?.toLowerCase() ?? '';
        const names = mockStore.getNames(resource + '/' + params.id)
          .filter(row => row.name.toLowerCase().includes(search));
        return HttpResponse.json({
          page, page_size: size, total: names.length,
          names: names.slice((page - 1) * size, page * size),
        });
      }),
      http.put(path + '/:language', async ({ params, request }) => {
        const body = await request.json() as { name: string };
        mockStore.setName(resource + '/' + params.id, String(params.language), body.name);
        return new HttpResponse(null, { status: 200 });
      }),
      http.delete(path + '/:language', ({ params }) => {
        mockStore.setName(resource + '/' + params.id, String(params.language));
        return new HttpResponse(null, { status: 200 });
      }),
    ];
  }),
  // ==========================================
  // AUTH
  // ==========================================
  http.post('*/api/auth/phone/signin', async () => {
    return HttpResponse.json({
      access_token: 'mock_jwt_token_for_local_development_only',
      token_type: 'Bearer',
      refresh_token: null,
    });
  }),

  http.post('*/admin/api/signin', async ({ request }) => {
    const scenario = mockStore.getScenario();
    if (scenario === 'SERVER_ERROR') {
      return HttpResponse.json({ title: 'Internal Server Error', status: 500 }, { status: 500 });
    }

    try {
      const body = (await request.json()) as AdminSigninRequestBody;
      if (!body?.email || !body?.password || body.password.length < 8) {
        return HttpResponse.json(
          {
            title: 'Unprocessable Entity',
            status: 422,
            errors: [{ location: 'body.password', message: 'Password must be at least 8 characters' }],
          },
          { status: 422 }
        );
      }
    } catch {
      return HttpResponse.json({ title: 'Bad Request', status: 400 }, { status: 400 });
    }

    return HttpResponse.json({
      token: 'mock_admin_jwt_token_for_local_development_only',
    });
  }),

  // ==========================================
  // AUTHORS
  // ==========================================
  http.get('*/admin/api/author', ({ request }) => {
    const scenario = mockStore.getScenario();
    if (scenario === 'SERVER_ERROR') {
      return HttpResponse.json(
        { title: 'Internal Server Error', detail: 'Simulated backend database error', status: 500 },
        { status: 500 }
      );
    }
    if (scenario === 'UNAUTHORIZED') {
      return HttpResponse.json(
        { title: 'Unauthorized', detail: 'Token has expired or is invalid', status: 401 },
        { status: 401 }
      );
    }

    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const pageSize = parseInt(url.searchParams.get('page_size') || '10', 10);
    const search = url.searchParams.get('search') || undefined;

    const data = mockStore.getAuthors({ page, pageSize, search });
    return HttpResponse.json(data);
  }),

  http.post('*/admin/api/author', async ({ request }) => {
    const scenario = mockStore.getScenario();
    if (scenario === 'SERVER_ERROR') {
      return HttpResponse.json(
        { title: 'Internal Server Error', status: 500 },
        { status: 500 }
      );
    }

    let body: CreateAuthorRequestBody;
    try {
      body = (await request.json()) as CreateAuthorRequestBody;
    } catch {
      return HttpResponse.json(
        { title: 'Bad Request', detail: 'Invalid JSON payload in request body', status: 400 },
        { status: 400 }
      );
    }

    if (!body?.name || body.name.trim().length === 0) {
      return HttpResponse.json(
        {
          title: 'Unprocessable Entity',
          status: 422,
          errors: [{ location: 'body.name', message: 'Name must be at least 1 character long' }],
        },
        { status: 422 }
      );
    }

    if (body.name.length > 128) {
      return HttpResponse.json(
        {
          title: 'Unprocessable Entity',
          status: 422,
          errors: [{ location: 'body.name', message: 'Name cannot exceed 128 characters' }],
        },
        { status: 422 }
      );
    }

    const created = mockStore.createAuthor(
      body.name,
      body.bio,
      body.nationality,
      body.photo_url
    );
    return HttpResponse.json(created, { status: 201 });
  }),

  http.post('*/admin/api/author/:id/avatar', async ({ params }) => {
    const authorId = params.id as string;
    mockStore.setAuthorAvatar(
      authorId,
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'
    );
    return new HttpResponse(null, { status: 201 });
  }),

  http.get('*/admin/api/author/:id', ({ params }) => {
    const author = mockStore.getAuthorById(params.id as string);
    if (!author) {
      return HttpResponse.json({ title: 'Not Found', status: 404 }, { status: 404 });
    }
    return HttpResponse.json(author);
  }),

  http.patch('*/admin/api/author/:id', async ({ params, request }) => {
    try {
      const body = (await request.json()) as any;
      const updated = mockStore.updateAuthor(params.id as string, body);
      if (!updated) {
        return HttpResponse.json({ title: 'Not Found', status: 404 }, { status: 404 });
      }
      return HttpResponse.json(updated);
    } catch (err: any) {
      return HttpResponse.json(
        { title: 'Bad Request', detail: err.message, status: 400 },
        { status: 400 }
      );
    }
  }),

  http.delete('*/admin/api/publisher/:id', ({ params }) => {
    const id = params.id as string;
    mockStore.deletePublisher(id);
    return new HttpResponse(null, { status: 204 });
  }),

  // PLANS
  http.get('*/admin/api/plan', ({ request }) => {
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const pageSize = parseInt(url.searchParams.get('page_size') || '10', 10);
    return HttpResponse.json(mockStore.getPlans({ page, pageSize }));
  }),

  http.get('*/admin/api/plan/:id', ({ params }) => {
    const plan = mockStore.getPlanById(params.id as string);
    if (!plan) {
      return HttpResponse.json({ title: 'Not Found', status: 404 }, { status: 404 });
    }
    return HttpResponse.json(plan);
  }),

  http.patch('*/admin/api/plan/:id', async ({ params, request }) => {
    try {
      const body = (await request.json()) as { price?: string; discount?: number };
      const updated = mockStore.updatePlan(params.id as string, body);
      if (!updated) {
        return HttpResponse.json({ title: 'Not Found', status: 404 }, { status: 404 });
      }
      return HttpResponse.json(updated);
    } catch (err: any) {
      return HttpResponse.json({ title: 'Bad Request', detail: err.message, status: 400 }, { status: 400 });
    }
  }),

  // ADVERTISEMENTS
  http.get('*/admin/api/advertisement', ({ request }) => {
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const pageSize = parseInt(url.searchParams.get('page_size') || '10', 10);
    return HttpResponse.json(mockStore.getAdvertisements({ page, pageSize }));
  }),

  http.post('*/admin/api/advertisement', async ({ request }) => {
    try {
      const body = (await request.json()) as any;
      if (!body?.message?.trim()) {
        return HttpResponse.json(
          {
            title: 'Unprocessable Entity',
            status: 422,
            errors: [{ location: 'body.message', message: 'Message is required' }],
          },
          { status: 422 }
        );
      }
      const created = mockStore.createAdvertisement(body);
      return HttpResponse.json(created, { status: 201 });
    } catch (err: any) {
      return HttpResponse.json({ title: 'Bad Request', detail: err.message, status: 400 }, { status: 400 });
    }
  }),

  http.put('*/admin/api/advertisement/:id/banner', async ({ params }) => {
    mockStore.uploadAdvertisementBanner(
      params.id as string,
      'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=600&q=80'
    );
    return new HttpResponse(null, { status: 200 });
  }),

  // ==========================================
  // BOOKS
  // ==========================================
  http.get('*/admin/api/book', ({ request }) => {
    const scenario = mockStore.getScenario();
    if (scenario === 'SERVER_ERROR') {
      return HttpResponse.json(
        { title: 'Internal Server Error', detail: 'Catalog service failed to respond', status: 500 },
        { status: 500 }
      );
    }
    if (scenario === 'UNAUTHORIZED') {
      return HttpResponse.json(
        { title: 'Unauthorized', status: 401 },
        { status: 401 }
      );
    }

    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const pageSize = parseInt(url.searchParams.get('page_size') || '10', 10);
    const search = url.searchParams.get('search') || undefined;
    const status = url.searchParams.get('status') || undefined;

    const data = mockStore.getBooks({ page, pageSize, search, status });
    return HttpResponse.json(data);
  }),

  http.post('*/admin/api/book', async ({ request }) => {
    const scenario = mockStore.getScenario();
    if (scenario === 'SERVER_ERROR') {
      return HttpResponse.json({ title: 'Server Error', status: 500 }, { status: 500 });
    }

    let body: CreateBookRequestBody;
    try {
      body = (await request.json()) as CreateBookRequestBody;
    } catch {
      return HttpResponse.json(
        { title: 'Bad Request', detail: 'Invalid JSON payload', status: 400 },
        { status: 400 }
      );
    }

    if (!body?.name || body.name.trim().length === 0) {
      return HttpResponse.json(
        {
          title: 'Unprocessable Entity',
          status: 422,
          errors: [{ location: 'body.name', message: 'Book name is required' }],
        },
        { status: 422 }
      );
    }

    const created = mockStore.createBook(body);

    return HttpResponse.json(created, { status: 201 });
  }),

  http.get('*/admin/api/book/:id', ({ params }) => {
    const id = params.id as string;
    const book = mockStore.getBookById(id);

    if (!book) {
      return HttpResponse.json(
        { title: 'Not Found', detail: `Book with id ${id} not found`, status: 404 },
        { status: 404 }
      );
    }

    return HttpResponse.json({
      ...mockStore.bookMetadata(id),
      id: book.id,
      name: book.name,
      description: book.description,
      author: book.author || null,
      author_id: (book as any).author_id || null,
      publisher: (book as any).publisher_id ? { id: (book as any).publisher_id, name: (book as any).publisher || "Tewba Publishing" } : ((book as any).publisher ? { id: "pub-default", name: (book as any).publisher } : null),
      publisher_id: (book as any).publisher_id || null,
      rating: book.rating || null,
      has_book: book.has_book,
      has_audio: book.has_audio,
      status: 'public',
      tags: book.tags || [],
      thumbnail: book.thumbnail || null,
      assets: {
        book: book.has_book ? `assets/${book.id}/manuscript.epub` : null,
        audio: book.has_audio ? `assets/${book.id}/audio.mp3` : null,
      },
      price: {
        book_only: '150.00',
        audio_only: '200.00',
        total: '300.00',
      },
    });
  }),

  http.patch('*/admin/api/book/:id', async ({ params, request }) => {
    const id = params.id as string;
    const body = (await request.json()) as any;
    const book = mockStore.getBookById(id);

    if (!book) {
      return HttpResponse.json(
        { title: 'Not Found', detail: `Book with id ${id} not found`, status: 404 },
        { status: 404 }
      );
    }

    mockStore.updateBookMetadata(id, body);
    if (body.name) book.name = body.name;
    if (body.description) book.description = body.description;
    if (body.publisher_id) {
      (book as any).publisher_id = body.publisher_id;
      const pub = mockStore.getPublisherById(body.publisher_id);
      if (pub) (book as any).publisher = pub.string;
    }

    return new HttpResponse(null, { status: 200 });
  }),

  http.get('*/api/book/:id', ({ params }) => {
    const id = params.id as string;
    const book = mockStore.getBookById(id);

    if (!book) {
      return HttpResponse.json(
        { title: 'Not Found', detail: `Book with id ${id} not found`, status: 404 },
        { status: 404 }
      );
    }

    return HttpResponse.json(book);
  }),

  http.post('*/admin/api/book/:id/asset', async ({ params, request }) => {
    const bookId = params.id as string;
    const body = (await request.json()) as AddBookAssetRequestBody;

    if (!body?.asset_type || !['book', 'audio'].includes(body.asset_type)) {
      return HttpResponse.json(
        {
          title: 'Unprocessable Entity',
          status: 422,
          errors: [{ location: 'body.asset_type', message: 'Asset type must be "book" or "audio"' }],
        },
        { status: 422 }
      );
    }

    const success = mockStore.attachAsset(bookId, body.asset_type);
    if (!success) {
      return HttpResponse.json({ title: 'Book Not Found', status: 404 }, { status: 404 });
    }

    return HttpResponse.json({
      key: `assets/${bookId}/${body.name || 'asset'}`,
      upload_id: `upload_${Date.now()}`,
      session_id: `sess_${Date.now()}`,
    });
  }),

  http.post('*/admin/api/book/:id/tag', async ({ params, request }) => {
    const bookId = params.id as string;
    const body = (await request.json()) as AddBookTagRequestBody;

    if (!body?.tag_id) {
      return HttpResponse.json(
        {
          title: 'Unprocessable Entity',
          status: 422,
          errors: [{ location: 'body.tag_id', message: 'tag_id UUID is required' }],
        },
        { status: 422 }
      );
    }

    const success = mockStore.attachTag(bookId, body.tag_id);
    if (!success) {
      return HttpResponse.json({ title: 'Book Not Found', status: 404 }, { status: 404 });
    }

    return new HttpResponse(null, { status: 200 });
  }),

  http.post('*/admin/api/book/:id/thumbnail', async ({ params, request }) => {
    const bookId = params.id as string;
    const body = (await request.json()) as UploadBookThumbnailRequestBody;

    if (!body?.content_type || !['image/jpeg', 'image/png', 'image/webp'].includes(body.content_type)) {
      return HttpResponse.json(
        {
          title: 'Unprocessable Entity',
          status: 422,
          errors: [{ location: 'body.content_type', message: 'Content type must be image/jpeg, image/png, or image/webp' }],
        },
        { status: 422 }
      );
    }

    mockStore.setBookThumbnail(
      bookId,
      'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&w=300&q=80'
    );

    return HttpResponse.json({
      key: `thumbnails/${bookId}/${body.name || 'cover'}`,
      upload_id: `thumb_upload_${Date.now()}`,
      session_id: `thumb_sess_${Date.now()}`,
    });
  }),

  // ==========================================
  // CATEGORIES
  // ==========================================
  http.post('*/admin/api/category', async ({ request }) => {
    const scenario = mockStore.getScenario();
    if (scenario === 'SERVER_ERROR') {
      return HttpResponse.json({ title: 'Server Error', status: 500 }, { status: 500 });
    }

    let body: CreateCategoryRequestBody;
    try {
      body = (await request.json()) as CreateCategoryRequestBody;
    } catch {
      return HttpResponse.json(
        { title: 'Bad Request', detail: 'Invalid JSON payload', status: 400 },
        { status: 400 }
      );
    }

    if (!body?.name || body.name.trim().length === 0) {
      return HttpResponse.json(
        {
          title: 'Unprocessable Entity',
          status: 422,
          errors: [{ location: 'body.name', message: 'Category name is required' }],
        },
        { status: 422 }
      );
    }

    const created = mockStore.createCategory(body.name, body.parent_id, body.color);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.post('*/api/category', async ({ request }) => {
    const url = new URL(request.url);
    // Explicit guard: admin create route handled separately above
    if (url.pathname.startsWith('/admin')) {
      return;
    }

    const scenario = mockStore.getScenario();
    if (scenario === 'SERVER_ERROR') {
      return HttpResponse.json(
        { title: 'Internal Server Error', status: 500 },
        { status: 500 }
      );
    }

    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const pageSize = parseInt(url.searchParams.get('page_size') || '50', 10);

    let parentId: string | undefined;
    try {
      const body = (await request.json()) as { parent_id?: string };
      parentId = body?.parent_id;
    } catch {
      // Empty body allowed
    }

    const data = mockStore.getCategories({ page, pageSize, parentId });
    return HttpResponse.json(data);
  }),

  http.get('*/admin/api/category', ({ request }) => {
    const scenario = mockStore.getScenario();
    if (scenario === 'SERVER_ERROR') {
      return HttpResponse.json({ title: 'Internal Server Error', status: 500 }, { status: 500 });
    }
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const pageSize = parseInt(url.searchParams.get('page_size') || '10', 10);
    const parentId = url.searchParams.get('parent_id') || undefined;

    const data = mockStore.getCategoriesAdmin({ page, pageSize, parentId, search: url.searchParams.get('search') || undefined });
    return HttpResponse.json(data);
  }),

  // ==========================================
  // PUBLISHERS
  // ==========================================
  http.get('*/admin/api/publisher', ({ request }) => {
    const scenario = mockStore.getScenario();
    if (scenario === 'SERVER_ERROR') {
      return HttpResponse.json({ title: 'Internal Server Error', status: 500 }, { status: 500 });
    }
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const pageSize = parseInt(url.searchParams.get('page_size') || '10', 10);
    const search = url.searchParams.get('search') || undefined;

    const data = mockStore.getPublishers({ page, pageSize, search });
    return HttpResponse.json(data);
  }),

  http.post('*/admin/api/publisher', async ({ request }) => {
    const scenario = mockStore.getScenario();
    if (scenario === 'SERVER_ERROR') {
      return HttpResponse.json({ title: 'Internal Server Error', status: 500 }, { status: 500 });
    }

    let body: CreatePublisherRequestBody;
    try {
      body = (await request.json()) as CreatePublisherRequestBody;
    } catch {
      return HttpResponse.json({ title: 'Bad Request', status: 400 }, { status: 400 });
    }

    if (!body?.name || body.name.trim().length === 0) {
      return HttpResponse.json(
        {
          title: 'Unprocessable Entity',
          status: 422,
          errors: [{ location: 'body.name', message: 'Publisher name is required' }],
        },
        { status: 422 }
      );
    }

    const created = mockStore.createPublisher(body.name);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.get('*/admin/api/publisher/:id', ({ params }) => {
    const pub = mockStore.getPublisherById(params.id as string);
    if (!pub) {
      return HttpResponse.json({ title: 'Not Found', status: 404 }, { status: 404 });
    }
    return HttpResponse.json(pub);
  }),

  http.patch('*/admin/api/publisher/:id', async ({ params, request }) => {
    try {
      const body = (await request.json()) as { name?: string };
      if (!body?.name?.trim()) {
        return HttpResponse.json(
          {
            title: 'Unprocessable Entity',
            status: 422,
            errors: [{ location: 'body.name', message: 'Publisher name is required' }],
          },
          { status: 422 }
        );
      }
      const updated = mockStore.updatePublisher(params.id as string, body.name);
      if (!updated) {
        return HttpResponse.json({ title: 'Not Found', status: 404 }, { status: 404 });
      }
      return HttpResponse.json(updated);
    } catch (err: any) {
      return HttpResponse.json(
        { title: 'Bad Request', detail: err.message, status: 400 },
        { status: 400 }
      );
    }
  }),

  http.get('*/admin/api/category/:id', ({ params }) => {
    const category = mockStore.getCategory(String(params.id));
    if (!category) return new HttpResponse(null, { status: 404 });
    const parent = mockStore.getCategory(category.parent_id || '');
    return HttpResponse.json({ ...category, parent_name: parent?.name ?? null });
  }),

  http.patch('*/admin/api/category/:id', async ({ params, request }) => {
    const id = params.id as string;
    try {
      const body = (await request.json()) as { name: string; parent_id?: string; clear_parent?: boolean };
      const updated = mockStore.updateCategory(id, body.name, body.clear_parent ? null : body.parent_id);
      return HttpResponse.json(updated, { status: 200 });
    } catch (err) {
      return HttpResponse.json(
        { title: 'Bad Request', detail: (err as Error).message, status: 400 },
        { status: 400 }
      );
    }
  }),

  http.delete('*/admin/api/category/:id', ({ params }) => {
    const id = params.id as string;
    mockStore.deleteCategory(id);
    return new HttpResponse(null, { status: 204 });
  }),

  http.delete('*/admin/api/author/:id', ({ params }) => {
    const id = params.id as string;
    mockStore.deleteAuthor(id);
    return new HttpResponse(null, { status: 204 });
  }),

  http.delete('*/admin/api/book/:id', ({ params }) => {
    const id = params.id as string;
    mockStore.deleteBook(id);
    return new HttpResponse(null, { status: 204 });
  }),

  // ==========================================
  // UPLOADS
  // ==========================================
  http.post('*/admin/api/upload/init', async ({ request }) => {
    let body: InitBookUploadRequestBody;
    try {
      body = (await request.json()) as InitBookUploadRequestBody;
    } catch {
      return HttpResponse.json(
        { title: 'Bad Request', detail: 'Invalid JSON payload', status: 400 },
        { status: 400 }
      );
    }

    const allowedContentTypes = [
      'application/epub+zip',
      'application/pdf',
      'audio/mpeg',
      'image/png',
      'image/jpeg',
      'image/webp',
    ];

    if (!body?.content_type || !allowedContentTypes.includes(body.content_type)) {
      return HttpResponse.json(
        {
          title: 'Unprocessable Entity',
          status: 422,
          errors: [{ location: 'body.content_type', message: 'Unsupported content_type' }],
        },
        { status: 422 }
      );
    }

    const sessionId = (body as any).session_id || `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const uploadId = `upload_${Date.now()}`;
    const key = `uploads/${sessionId}/asset`;

    return HttpResponse.json({
      key,
      session_id: sessionId,
      upload_id: uploadId,
    });
  }),

  http.post('*/admin/api/upload/get-part', async ({ request }) => {
    const body = (await request.json()) as GetBookUploadPartURLRequestBody;
    const partNumber = body?.part_number || 1;
    const key = body?.key || 'upload-asset';

    // Direct upload URL to mock chunk receiver
    const url = `/mock-upload-storage/${encodeURIComponent(key)}/${partNumber}`;
    return HttpResponse.json({ url });
  }),

  http.put('*/mock-upload-storage/:key/:part', ({ params }) => {
    const part = params.part as string;
    return new HttpResponse(null, {
      status: 200,
      headers: {
        ETag: `"mock-etag-part-${part}"`,
      },
    });
  }),

  http.post('*/admin/api/upload/complete', async ({ request }) => {
    const body = (await request.json()) as CompleteBookUploadRequestBody;
    if (!body?.session_id) {
      return HttpResponse.json(
        { title: 'Bad Request', detail: 'session_id is required', status: 400 },
        { status: 400 }
      );
    }

    return new HttpResponse(null, { status: 200 });
  }),
  // ==========================================
  // DASHBOARD
  // ==========================================
  http.get('*/admin/api/dashboard/stats', () => {
    const scenario = mockStore.getScenario();
    if (scenario === 'SERVER_ERROR') {
      return HttpResponse.json({ title: 'Internal Server Error', status: 500 }, { status: 500 });
    }
    const stats = mockStore.getDashboardStats();
    return HttpResponse.json(stats);
  }),

  http.get('*/admin/api/reports/revenue/summary', ({ request }) => {
    const { purchases, subscriptions } = reportRecords(request);
    const records = [...purchases, ...subscriptions];
    const revenue = (rows: typeof records) => rows.reduce((sum, row) => sum + Number(row.paid_price), 0).toFixed(2);
    const plans = new Map(subscriptions.map(row => [row.plan.id, row.plan.name]));
    return HttpResponse.json({
      total_transactions: records.length,
      total_revenue: revenue(records),
      subscriptions: {
        total_count: subscriptions.length,
        total_revenue: revenue(subscriptions),
        by_plan: Array.from(plans, ([plan_id, plan_name]) => {
          const rows = subscriptions.filter(row => row.plan.id === plan_id);
          return { plan_id, plan_name, count: rows.length, revenue: revenue(rows) };
        }),
      },
      purchases: {
        total_count: purchases.length,
        total_revenue: revenue(purchases),
        book_only_revenue: revenue(purchases.filter(row => row.type === 'book_only')),
        audio_only_revenue: revenue(purchases.filter(row => row.type === 'audio_only')),
        both_revenue: revenue(purchases.filter(row => row.type === 'both')),
        book_only_count: purchases.filter(row => row.type === 'book_only').length,
        audio_only_count: purchases.filter(row => row.type === 'audio_only').length,
        both_count: purchases.filter(row => row.type === 'both').length,
      },
    });
  }),

  http.get('*/admin/api/reports/revenue/graph', ({ request }) => {
    const { purchases, subscriptions } = reportRecords(request);
    const interval = new URL(request.url).searchParams.get('granularity');
    const days = new Map<string, { purchase: number; subscription: number }>();
    for (const row of [...purchases, ...subscriptions]) {
      const date = new Date(row.created_at);
      date.setHours(0, 0, 0, 0);
      if (interval === 'monthly' || interval === 'yearly') date.setDate(1);
      if (interval === 'yearly') date.setMonth(0);
      const key = date.toISOString();
      const amounts = days.get(key) ?? { purchase: 0, subscription: 0 };
      const kind = row.type === 'init' || row.type === 'renewal' ? 'subscription' : 'purchase';
      amounts[kind] += Number(row.paid_price);
      days.set(key, amounts);
    }
    return HttpResponse.json({
      points: Array.from(days.keys()).sort().map(bucket => ({
        bucket,
        purchase_revenue: days.get(bucket)!.purchase.toFixed(2),
        subscription_revenue: days.get(bucket)!.subscription.toFixed(2),
      })),
    });
  }),

  http.get('*/admin/api/reports/top-sellers', ({ request }) => {
    const { purchases } = reportRecords(request);
    const type = new URL(request.url).searchParams.get('type');
    const groups = new Map<string, typeof purchases>();
    for (const row of purchases) {
      if (row.type !== type) continue;
      const group = groups.get(row.plan.id) ?? [];
      group.push(row);
      groups.set(row.plan.id, group);
    }
    const sort = new URL(request.url).searchParams.get('sort_by') === 'revenue' ? 'total_revenue' : 'total_sales';
    const books = Array.from(groups, ([book_id, rows]) => ({
      book_id,
      book_name: rows[0].plan.name,
      author: null,
      book_only_sales: type === 'book_only' ? rows.length : 0,
      audio_only_sales: type === 'audio_only' ? rows.length : 0,
      both_sales: type === 'both' ? rows.length : 0,
      total_sales: rows.length,
      total_revenue: rows.reduce((sum, row) => sum + Number(row.paid_price), 0).toFixed(2),
    })).sort((a, b) => Number(b[sort]) - Number(a[sort]));
    return HttpResponse.json({ books: books.slice(0, 5) });
  }),

  http.get('*/admin/api/reports/records/purchase', ({ request }) => {
    const scenario = mockStore.getScenario();
    if (scenario === 'SERVER_ERROR') {
      return HttpResponse.json({ title: 'Internal Server Error', status: 500 }, { status: 500 });
    }
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const pageSize = parseInt(url.searchParams.get('page_size') || '50', 10);
    const period = url.searchParams.get('period') || undefined;
    const date_start = url.searchParams.get('date_start') || undefined;
    const date_end = url.searchParams.get('date_end') || undefined;
    const result = mockStore.getPurchaseRecords({ page, pageSize, period, date_start, date_end });
    return HttpResponse.json(result);
  }),

  http.get('*/admin/api/reports/records/subscription', ({ request }) => {
    const scenario = mockStore.getScenario();
    if (scenario === 'SERVER_ERROR') {
      return HttpResponse.json({ title: 'Internal Server Error', status: 500 }, { status: 500 });
    }
    const url = new URL(request.url);
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const pageSize = parseInt(url.searchParams.get('page_size') || '50', 10);
    const period = url.searchParams.get('period') || undefined;
    const date_start = url.searchParams.get('date_start') || undefined;
    const date_end = url.searchParams.get('date_end') || undefined;
    const result = mockStore.getSubscriptionRecords({ page, pageSize, period, date_start, date_end });
    return HttpResponse.json(result);
  }),
];
function reportRecords(request: Request) {
  const query = new URL(request.url).searchParams;
  const dates = {
    date_start: query.get('date_start') || undefined,
    date_end: query.get('date_end') || undefined,
  };
  return {
    purchases: mockStore.getPurchaseRecords(dates).records ?? [],
    subscriptions: mockStore.getSubscriptionRecords(dates).records ?? [],
  };
}
