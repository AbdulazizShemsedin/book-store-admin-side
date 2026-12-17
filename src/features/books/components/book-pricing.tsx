import type { Book } from '@/types/domain';

const labels = { bookOnly: 'Book', audioOnly: 'Audio', total: 'Bundle' } as const;

export function BookPricing({ book }: {
  book: Pick<Book, 'price' | 'discountedPrice' | 'discount' | 'publicationYear'>;
}) {
  const formats = (Object.keys(labels) as (keyof typeof labels)[]).filter(key => book.price?.[key]);
  if (!formats.length && !book.discount && !book.publicationYear) return null;

  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
      {book.publicationYear && <span>Published {book.publicationYear}</span>}
      {!!book.discount && <strong className="text-emerald-700 dark:text-emerald-300">{book.discount}% off</strong>}
      {formats.map(key => {
        const price = book.price?.[key];
        const sale = book.discountedPrice?.[key];
        return (
          <span key={key}>
            {labels[key]} {sale && sale !== price && <s>{price} </s>}
            <strong>{sale || price} ETB</strong>
          </span>
        );
      })}
    </div>
  );
}
